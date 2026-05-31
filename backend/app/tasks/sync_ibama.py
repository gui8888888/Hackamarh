"""
Rotina Assíncrona de Processamento em Lote (Batch Processing).

Garante a consistência final (Eventual Consistency) do compliance ESG do sistema.
Varre periodicamente toda a base de imóveis rurais cadastrados para buscar 
novos embargos ou autos de infração que tenham sido lavrados pelos órgãos 
ambientais (IBAMA) após o cadastro inicial da propriedade.
"""
from app.core.celery_app import celery_app
from app.core.database import SessionLocal
from app.models.imovel import Imovel
from app.models.licenca import Licenca
from app.services.ibama_service import buscar_autos_por_car, buscar_embargos_por_car


@celery_app.task(name="app.tasks.sync_ibama.sincronizar_embargos")
def sincronizar_embargos():
    """
    Sincroniza passivos ambientais (IBAMA via CKAN) para toda a base de clientes.
    """
    db = SessionLocal()
    try:
        # FIXME: Gargalo de Memória e Transação Longa.
        # Carregar todos os imóveis (`.all()`) de uma vez consome muita RAM. 
        # Além disso, o `db.commit()` está no final da função. Se houver erro no 
        # imóvel 9.999, tudo será revertido (rollback). Pós-MVP, implementar 
        # processamento em blocos (Chunking/Pagination) com `.yield_per(100)` 
        # e commits parciais para proteger a transação.
        imoveis = db.query(Imovel).all()
        total_novos = 0

        # FIXME: Padrão Anti-Escalabilidade (N+1 de Rede e Ausência de Fan-Out).
        # Fazer chamadas HTTP bloqueantes (`buscar_embargos_por_car`) dentro de um loop
        # gigante multiplicará o tempo de resposta pelo número de clientes. 
        # Para produção, esta task principal deve atuar apenas como "Orquestradora", 
        # enfileirando (Fan-Out) sub-tasks individuais no Celery para cada imóvel,
        # permitindo que o processamento da rede ocorra em paralelo e respeitando 
        # estratégias de Rate Limit (evitando banimento do IP pelo IBAMA).
        for imovel in imoveis:
            registros = buscar_embargos_por_car(imovel.codigo_car)
            registros += buscar_autos_por_car(imovel.codigo_car)

            for r in registros:
                numero = r.get("numero_documento", "")
                if numero:
                    # TODO: N+1 de Banco de Dados.
                    # Fazer `db.query().first()` para cada licença de cada imóvel destrói 
                    # a performance da pipeline de dados. 
                    # Substituir por `INSERT ... ON CONFLICT DO NOTHING` (Bulk Upsert) nativo
                    # do banco para delegar essa verificação de unicidade ao PostGIS.
                    ja_existe = db.query(Licenca).filter(
                        Licenca.imovel_id == imovel.id,
                        Licenca.numero_documento == numero,
                        Licenca.fonte == r["fonte"],
                    ).first()
                    
                    if ja_existe:
                        continue

                db.add(Licenca(
                    imovel_id=imovel.id,
                    **{k: v for k, v in r.items() if k != "geom"},
                ))
                total_novos += 1

        db.commit()
        return {"sincronizados": total_novos}
        
    except Exception as e:
        db.rollback()
        raise e
    finally:
        db.close()
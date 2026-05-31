"""
Task Celery semanal: sincroniza embargos e autos do IBAMA para todos os imóveis cadastrados.
"""
from app.core.celery_app import celery_app
from app.core.database import SessionLocal
from app.models.imovel import Imovel
from app.models.licenca import Licenca
from app.services.ibama_service import buscar_autos_por_car, buscar_embargos_por_car


@celery_app.task(name="app.tasks.sync_ibama.sincronizar_embargos")
def sincronizar_embargos():
    """Sincroniza embargos e autos de infração do IBAMA via CKAN."""
    db = SessionLocal()
    try:
        imoveis = db.query(Imovel).all()
        total_novos = 0

        for imovel in imoveis:
            registros = buscar_embargos_por_car(imovel.codigo_car)
            registros += buscar_autos_por_car(imovel.codigo_car)

            for r in registros:
                numero = r.get("numero_documento", "")
                if numero:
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

import { useState } from 'react'
import { useAlertas } from '../hooks/useAlertas'
import { useImoveis } from '../hooks/useImovel'
import AlertBadge from '../components/AlertBadge'
import AlertCard from '../components/AlertCard'
import Semaforo from '../components/Semaforo'

export default function Dashboard() {
  const { imoveis, loading: loadingImoveis } = useImoveis()
  const { alertas, nao_lidos, loading: loadingAlertas, marcarLido } = useAlertas()
  const [abaSelecionada, setAbaSelecionada] = useState('imoveis')

  if (loadingImoveis) {
    return <div style={{ padding: 32, textAlign: 'center', color: '#6b7280' }}>Carregando...</div>
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 16px' }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24, color: '#1f2937' }}>
        Minhas Propriedades
      </h1>

      {/* Abas */}
      <div style={{ display: 'flex', gap: 4, borderBottom: '2px solid #e5e7eb', marginBottom: 24 }}>
        {[
          { id: 'imoveis', label: 'Imóveis' },
          { id: 'alertas', label: 'Alertas' },
        ].map(aba => (
          <button
            key={aba.id}
            onClick={() => setAbaSelecionada(aba.id)}
            style={{
              padding: '8px 20px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontWeight: abaSelecionada === aba.id ? 700 : 400,
              color: abaSelecionada === aba.id ? '#16a34a' : '#6b7280',
              borderBottom: abaSelecionada === aba.id ? '2px solid #16a34a' : '2px solid transparent',
              marginBottom: -2,
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {aba.label}
            {aba.id === 'alertas' && <AlertBadge count={nao_lidos} />}
          </button>
        ))}
      </div>

      {/* Aba Imóveis */}
      {abaSelecionada === 'imoveis' && (
        <div>
          {imoveis.length === 0 ? (
            <div style={{
              padding: 40,
              textAlign: 'center',
              background: '#f9fafb',
              borderRadius: 12,
              border: '2px dashed #d1fae5',
            }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🌿</div>
              <div style={{ fontWeight: 600, color: '#374151', marginBottom: 8 }}>
                Nenhuma propriedade cadastrada
              </div>
              <div style={{ color: '#6b7280', fontSize: 14 }}>
                Vincule sua propriedade usando o Código CAR para começar o monitoramento.
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 16 }}>
              {imoveis.map(imovel => (
                <ImovelCard key={imovel.id} imovel={imovel} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Aba Alertas */}
      {abaSelecionada === 'alertas' && (
        <div>
          {loadingAlertas ? (
            <div style={{ textAlign: 'center', color: '#6b7280', padding: 32 }}>Carregando alertas...</div>
          ) : alertas.length === 0 ? (
            <div style={{
              padding: 40,
              textAlign: 'center',
              background: '#f0fdf4',
              borderRadius: 12,
              border: '2px dashed #bbf7d0',
            }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
              <div style={{ fontWeight: 600, color: '#15803d' }}>Nenhum alerta ativo</div>
            </div>
          ) : (
            alertas.map(alerta => (
              <AlertCard key={alerta.id} alerta={alerta} onMarcarLido={marcarLido} />
            ))
          )}
        </div>
      )}
    </div>
  )
}

function ImovelCard({ imovel }) {
  const STATUS_LABEL = {
    regular: 'Regular',
    em_reg: 'Em Regularização',
    irregular: 'Irregular',
  }
  const STATUS_COLOR = {
    regular: '#16a34a',
    em_reg: '#ca8a04',
    irregular: '#dc2626',
  }
  const cor = STATUS_COLOR[imovel.status_regularizacao] ?? '#6b7280'

  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e5e7eb',
      borderRadius: 12,
      padding: '20px 24px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: 16, color: '#1f2937' }}>
          {imovel.nome ?? `CAR: ${imovel.codigo_car.slice(-12)}`}
        </div>
        <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
          Área total: {Number(imovel.area_total_ha).toLocaleString('pt-BR')} ha
        </div>
        <div style={{ marginTop: 6 }}>
          <span style={{
            fontSize: 12,
            fontWeight: 600,
            color: cor,
            background: `${cor}18`,
            borderRadius: 20,
            padding: '2px 10px',
          }}>
            {STATUS_LABEL[imovel.status_regularizacao] ?? imovel.status_regularizacao}
          </span>
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <a
          href={`/propriedade/${imovel.id}`}
          style={{
            display: 'inline-block',
            padding: '8px 16px',
            background: '#16a34a',
            color: '#fff',
            borderRadius: 8,
            textDecoration: 'none',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Ver no mapa →
        </a>
      </div>
    </div>
  )
}

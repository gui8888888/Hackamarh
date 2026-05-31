import Semaforo from './Semaforo'

const RESUMO_COR = {
  regular: '#15803d',
  em_reg: '#b45309',
  irregular: '#b91c1c',
}

export default function StatusRegularizacao({ status, resumo, totalEmbargos, totalAutos, totalAlertas }) {
  if (!status) return null

  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e5e7eb',
      borderRadius: 12,
      padding: '20px 24px',
      marginBottom: 20,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
        <Semaforo status={status} tamanho="lg" mostrarLabel />
        <div>
          <div style={{ fontWeight: 700, fontSize: 16, color: '#1f2937' }}>
            Status de Regularização
          </div>
          <div style={{ fontSize: 13, color: RESUMO_COR[status] ?? '#6b7280', marginTop: 4 }}>
            {resumo}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Contador valor={totalEmbargos} label="Embargos ativos" cor="#dc2626" />
        <Contador valor={totalAutos} label="Autos de infração" cor="#ea580c" />
        <Contador valor={totalAlertas} label="Alertas não lidos" cor="#ca8a04" />
      </div>
    </div>
  )
}

function Contador({ valor, label, cor }) {
  return (
    <div style={{
      flex: 1,
      minWidth: 110,
      background: valor > 0 ? `${cor}12` : '#f9fafb',
      border: `1px solid ${valor > 0 ? cor : '#e5e7eb'}`,
      borderRadius: 8,
      padding: '10px 14px',
      textAlign: 'center',
    }}>
      <div style={{ fontSize: 24, fontWeight: 700, color: valor > 0 ? cor : '#374151' }}>{valor}</div>
      <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>{label}</div>
    </div>
  )
}

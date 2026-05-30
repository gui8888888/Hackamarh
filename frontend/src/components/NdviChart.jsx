import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function corNdvi(valor) {
  if (valor >= 0.6) return '#22c55e'
  if (valor >= 0.3) return '#eab308'
  return '#ef4444'
}

function TooltipCustom({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const val = payload[0].value
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e5e7eb',
      borderRadius: 6,
      padding: '8px 12px',
      fontSize: 13,
    }}>
      <div style={{ color: '#6b7280', marginBottom: 2 }}>{label}</div>
      <div style={{ fontWeight: 700, color: corNdvi(val) }}>
        NDVI: {val?.toFixed(4)}
      </div>
    </div>
  )
}

export default function NdviChart({ dados, altura = 220 }) {
  if (!dados?.length) {
    return (
      <div style={{ height: altura, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af' }}>
        Sem dados de NDVI disponíveis
      </div>
    )
  }

  const formatados = dados.map(d => ({
    mes: new Date(d.data_referencia).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
    ndvi: Number(d.ndvi_medio),
  }))

  return (
    <ResponsiveContainer width="100%" height={altura}>
      <LineChart data={formatados} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
        <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} tickCount={6} />
        <Tooltip content={<TooltipCustom />} />
        <ReferenceLine y={0.6} stroke="#22c55e" strokeDasharray="4 4" label={{ value: '0.6', fontSize: 10, fill: '#22c55e' }} />
        <ReferenceLine y={0.3} stroke="#ef4444" strokeDasharray="4 4" label={{ value: '0.3', fontSize: 10, fill: '#ef4444' }} />
        <Line
          type="monotone"
          dataKey="ndvi"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={{ r: 3, fill: '#3b82f6' }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

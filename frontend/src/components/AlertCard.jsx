const SEVERIDADE_STYLE = {
  critica: { borda: '#ef4444', fundo: '#fef2f2', icone: '🔴' },
  alta:    { borda: '#f97316', fundo: '#fff7ed', icone: '🟠' },
  media:   { borda: '#eab308', fundo: '#fefce8', icone: '🟡' },
  baixa:   { borda: '#6b7280', fundo: '#f9fafb', icone: '⚪' },
}

const TIPO_LABEL = {
  ndvi:  'NDVI Declinante',
  foco:  'Foco de Calor',
  prazo: 'Prazo Vencendo',
  desmat: 'Desmatamento',
}

export default function AlertCard({ alerta, onMarcarLido }) {
  const style = SEVERIDADE_STYLE[alerta.severidade] ?? SEVERIDADE_STYLE.baixa

  return (
    <div
      style={{
        border: `2px solid ${style.borda}`,
        backgroundColor: style.fundo,
        borderRadius: 8,
        padding: '12px 16px',
        marginBottom: 8,
        opacity: alerta.lido ? 0.6 : 1,
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <span style={{ fontSize: 20 }}>{style.icone}</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: style.borda, textTransform: 'uppercase' }}>
              {TIPO_LABEL[alerta.tipo] ?? alerta.tipo}
            </span>
            <span style={{ fontSize: 11, color: '#9ca3af' }}>
              {new Date(alerta.criado_em).toLocaleDateString('pt-BR')}
            </span>
          </div>
          <div style={{ fontWeight: 600, marginTop: 2 }}>{alerta.titulo}</div>
          {alerta.descricao && (
            <div style={{ fontSize: 13, color: '#4b5563', marginTop: 4 }}>{alerta.descricao}</div>
          )}
        </div>
      </div>
      {!alerta.lido && onMarcarLido && (
        <button
          onClick={() => onMarcarLido(alerta.id)}
          style={{
            marginTop: 8,
            fontSize: 12,
            color: '#6b7280',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          Marcar como lido
        </button>
      )}
    </div>
  )
}

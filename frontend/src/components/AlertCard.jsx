const SEVERIDADE_STYLE = {
  critica: { borda: '#8e5534', fundo: '#fdf4ee', icone: '🔴' },
  alta:    { borda: '#dc2626', fundo: '#fef2f2', icone: '🟠' },
  media:   { borda: '#ca8a04', fundo: '#fffbeb', icone: '🟡' },
  baixa:   { borda: '#9ca3af', fundo: '#f9fafb', icone: '⚪' },
}

const TIPO_LABEL = {
  ndvi:   'NDVI Declinante',
  foco:   'Foco de Calor',
  prazo:  'Prazo Vencendo',
  desmat: 'Desmatamento',
}

export default function AlertCard({ alerta, onMarcarLido }) {
  const style = SEVERIDADE_STYLE[alerta.severidade] ?? SEVERIDADE_STYLE.baixa

  return (
    <div
      className="rounded-2xl mb-3 transition-all"
      style={{
        border: `2px solid ${style.borda}`,
        backgroundColor: style.fundo,
        padding: '12px 16px',
        opacity: alerta.lido ? 0.5 : 1,
      }}
    >
      <div className="flex items-start gap-3">
        <span style={{ fontSize: 18, flexShrink: 0 }}>{style.icone}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: style.borda }}>
              {TIPO_LABEL[alerta.tipo] ?? alerta.tipo}
            </span>
            <span className="text-[11px]" style={{ color: '#9ca3af' }}>
              {new Date(alerta.criado_em).toLocaleDateString('pt-BR')}
            </span>
          </div>
          <p className="font-semibold text-sm mt-0.5" style={{ color: '#414242' }}>{alerta.titulo}</p>
          {alerta.descricao && (
            <p className="text-xs mt-1 leading-relaxed" style={{ color: '#6b7280' }}>{alerta.descricao}</p>
          )}
          {!alerta.lido && onMarcarLido && (
            <button
              onClick={() => onMarcarLido(alerta.id)}
              className="text-xs mt-2 underline"
              style={{ color: '#8e5534' }}
            >
              Marcar como lido
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

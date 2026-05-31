const TIPO_CONFIG = {
  embargo:  { cor: '#dc2626', icone: '🚫', label: 'Embargo' },
  auto:     { cor: '#ea580c', icone: '📋', label: 'Auto de Infração' },
  asv:      { cor: '#2563eb', icone: '📄', label: 'Autorização (ASV)' },
  prad:     { cor: '#16a34a', icone: '🌱', label: 'PRAD' },
  ndvi:     { cor: '#7c3aed', icone: '📉', label: 'NDVI' },
  foco:     { cor: '#dc2626', icone: '🔥', label: 'Foco de Calor' },
  prazo:    { cor: '#ca8a04', icone: '⏰', label: 'Prazo' },
  desmat:   { cor: '#b45309', icone: '🪵', label: 'Desmatamento' },
}

export default function Timeline({ eventos = [] }) {
  if (eventos.length === 0) {
    return (
      <div style={{ padding: '32px 0', textAlign: 'center', color: '#9ca3af' }}>
        Nenhum evento registrado para esta propriedade.
      </div>
    )
  }

  return (
    <div style={{ position: 'relative' }}>
      {/* Linha vertical */}
      <div style={{
        position: 'absolute',
        left: 19,
        top: 0,
        bottom: 0,
        width: 2,
        background: '#e5e7eb',
        zIndex: 0,
      }} />

      {eventos.map((ev, i) => {
        const cfg = TIPO_CONFIG[ev.tipo] ?? { cor: '#6b7280', icone: '📌', label: ev.tipo }
        return (
          <div key={i} style={{ display: 'flex', gap: 16, marginBottom: 20, position: 'relative', zIndex: 1 }}>
            {/* Ícone */}
            <div style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: `${cfg.cor}18`,
              border: `2px solid ${cfg.cor}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
              flexShrink: 0,
            }}>
              {cfg.icone}
            </div>
            {/* Conteúdo */}
            <div style={{
              flex: 1,
              background: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: 8,
              padding: '10px 14px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 600, color: cfg.cor, textTransform: 'uppercase' }}>
                    {cfg.label}
                  </span>
                  <div style={{ fontWeight: 600, fontSize: 14, color: '#1f2937', marginTop: 2 }}>
                    {ev.titulo}
                  </div>
                  {ev.descricao && (
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>{ev.descricao}</div>
                  )}
                </div>
                <span style={{ fontSize: 11, color: '#9ca3af', whiteSpace: 'nowrap', marginLeft: 8 }}>
                  {new Date(ev.data).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

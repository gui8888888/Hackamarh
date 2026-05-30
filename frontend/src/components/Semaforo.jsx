const CONFIG = {
  verde:    { cor: '#22c55e', label: 'Regular',  descricao: 'NDVI > 0.6 — Vegetação em bom estado' },
  amarelo:  { cor: '#eab308', label: 'Atenção',  descricao: 'NDVI 0.3–0.6 — Recuperação em andamento' },
  vermelho: { cor: '#ef4444', label: 'Irregular', descricao: 'NDVI < 0.3 — Área degradada' },
}

export default function Semaforo({ status, tamanho = 'md', mostrarLabel = true }) {
  const cfg = CONFIG[status] ?? CONFIG.vermelho
  const size = tamanho === 'lg' ? 48 : tamanho === 'sm' ? 16 : 28

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div
        title={cfg.descricao}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          backgroundColor: cfg.cor,
          boxShadow: `0 0 8px ${cfg.cor}88`,
          flexShrink: 0,
        }}
      />
      {mostrarLabel && (
        <div>
          <div style={{ fontWeight: 600, color: cfg.cor }}>{cfg.label}</div>
          {tamanho === 'lg' && (
            <div style={{ fontSize: 12, color: '#6b7280' }}>{cfg.descricao}</div>
          )}
        </div>
      )}
    </div>
  )
}

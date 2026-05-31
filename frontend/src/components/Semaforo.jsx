const CONFIG = {
  verde:    { cor: '#16a34a', label: 'Regular',   glow: '#16a34a40' },
  amarelo:  { cor: '#ca8a04', label: 'Atenção',   glow: '#ca8a0440' },
  vermelho: { cor: '#dc2626', label: 'Irregular', glow: '#dc262640' },
}

const TAMANHO = {
  sm: { bola: 10, texto: 11 },
  md: { bola: 28, texto: 13 },
  lg: { bola: 40, texto: 15 },
}

export default function Semaforo({ status = 'vermelho', tamanho = 'md', mostrarLabel = true }) {
  const cfg = CONFIG[status] ?? CONFIG.vermelho
  const tam = TAMANHO[tamanho] ?? TAMANHO.md

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div
        style={{
          width: tam.bola,
          height: tam.bola,
          borderRadius: '50%',
          background: cfg.cor,
          boxShadow: `0 0 10px ${cfg.glow}`,
          flexShrink: 0,
        }}
      />
      {mostrarLabel && (
        <span style={{ fontSize: tam.texto, fontWeight: 700, color: cfg.cor }}>
          {cfg.label}
        </span>
      )}
    </div>
  )
}

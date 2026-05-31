import { useState, useEffect, useRef } from 'react'
import Navbar from '../components/Navbar'
import Icon from '../icons'
import api from '../api/client'

const TO_CENTER = [-10.25, -48.33]
const TO_ZOOM = 7
const TO_MAX_BOUNDS = [[-13.7, -51.0], [-4.9, -45.5]]

const CAMADA_CONFIG = {
  embargos: { label: 'Embargos IBAMA', color: '#c4452f', icon: 'alertTriangle' },
  focos:    { label: 'Focos de calor 48h', color: '#f97316', icon: 'flame' },
  deter:    { label: 'Desmatamento DETER', color: '#9b2dca', icon: 'alert' },
  sistema:  { label: 'Cadastradas no sistema', color: '#43a1b1', icon: 'map' },
}

function StatCard({ icon, label, value, sub, color, loading }) {
  return (
    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid var(--line)', boxShadow: 'var(--shadow)', padding: '18px 22px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
      <div style={{ width: 46, height: 46, borderRadius: 12, background: `${color}18`, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={22} stroke={color}/>
      </div>
      <div style={{ minWidth: 0 }}>
        {loading
          ? <div style={{ width: 64, height: 28, background: '#f0f0f0', borderRadius: 6, marginBottom: 4 }}/>
          : <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--ink)', lineHeight: 1 }}>{value ?? '–'}</div>
        }
        <div style={{ fontSize: 13, color: 'var(--ink-soft)', marginTop: 3, fontWeight: 500 }}>{label}</div>
        {sub && <div style={{ fontSize: 11.5, color: color, fontWeight: 600, marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  )
}

function BarChart({ data, color }) {
  if (!data || !data.length) return <div style={{ color: 'var(--ink-faint)', fontSize: 13, padding: '12px 0' }}>Sem dados</div>
  const max = Math.max(...data.map(d => d.total))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {data.map(d => (
        <div key={d.municipio} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 130, fontSize: 12, color: 'var(--ink-soft)', textAlign: 'right', flexShrink: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {d.municipio}
          </div>
          <div style={{ flex: 1, height: 18, background: '#f3f4f6', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: `${(d.total / max) * 100}%`, height: '100%', background: color, borderRadius: 4, transition: 'width .4s' }}/>
          </div>
          <div style={{ width: 36, fontSize: 12, fontWeight: 600, color: 'var(--ink)', textAlign: 'right', flexShrink: 0 }}>{d.total}</div>
        </div>
      ))}
    </div>
  )
}

export default function TransparenciaPage({ lang, setLang, t, onGoHome, onLogin, onLogout }) {
  const mapElRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)
  const deterLayerRef = useRef(null)

  const [resumo, setResumo] = useState(null)
  const [loadingResumo, setLoadingResumo] = useState(true)
  const [camadaAtiva, setCamadaAtiva] = useState('embargos')
  const [loadingMapa, setLoadingMapa] = useState(false)
  const [erros, setErros] = useState({})

  // Carrega resumo uma vez
  useEffect(() => {
    api.get('/transparencia/resumo')
      .then(r => setResumo(r.data))
      .catch(() => setErros(e => ({ ...e, resumo: true })))
      .finally(() => setLoadingResumo(false))
  }, [])

  // Inicializa mapa
  useEffect(() => {
    if (!window.L || !mapElRef.current || mapRef.current) return
    const L = window.L
    const map = L.map(mapElRef.current, {
      zoomControl: false,
      attributionControl: false,
      maxBounds: TO_MAX_BOUNDS,
      maxBoundsViscosity: 0.85,
    })
    mapRef.current = map
    map.setView(TO_CENTER, TO_ZOOM)
    L.control.zoom({ position: 'topright' }).addTo(map)

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18 }).addTo(map)

    // WMS SICAR - todos os imóveis do TO como camada base leve
    L.tileLayer.wms('https://geoserver.car.gov.br/geoserver/sicar/wms', {
      layers: 'sicar:sicar_imoveis_to',
      format: 'image/png',
      transparent: true,
      opacity: 0.18,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    setTimeout(() => map.invalidateSize(), 200)
    window.addEventListener('resize', () => map.invalidateSize())

    // Contorno do estado do Tocantins via IBGE
    fetch('https://servicodados.ibge.gov.br/api/v3/malhas/estados/17?formato=application/vnd.geo%2Bjson&qualidade=minima')
      .then(r => r.json())
      .then(geojson => {
        if (!mapRef.current) return
        const boundary = L.geoJSON(geojson, {
          style: { color: '#c8f035', weight: 3, opacity: 1, fill: false },
        }).addTo(mapRef.current)
        L.geoJSON(geojson, {
          style: { color: '#fff', weight: 7, opacity: 0.15, fill: false },
        }).addTo(mapRef.current)
        mapRef.current.fitBounds(boundary.getBounds(), { padding: [20, 20] })
      })
      .catch(() => {})

    // Camada WMS DETER Cerrado — Tocantins é Cerrado, não Amazônia
    const deterWms = L.tileLayer.wms('https://terrabrasilis.dpi.inpe.br/geoserver/deter-cerrado/wms', {
      layers: 'deter-cerrado:deter_public',
      format: 'image/png',
      transparent: true,
      opacity: 0.8,
    })
    deterLayerRef.current = deterWms

    return () => { map.remove(); mapRef.current = null }
  }, [])

  // Carrega camada ao trocar
  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    const L = window.L
    if (!map || !group || !L) return

    group.clearLayers()

    // Remove ou adiciona DETER WMS conforme camada ativa
    if (deterLayerRef.current) {
      if (camadaAtiva === 'deter') {
        if (!map.hasLayer(deterLayerRef.current)) deterLayerRef.current.addTo(map)
        setLoadingMapa(false)
        return
      } else {
        map.removeLayer(deterLayerRef.current)
      }
    }

    setLoadingMapa(true)

    api.get(`/transparencia/geojson?camada=${camadaAtiva}`)
      .then(r => {
        const features = r.data.features || []
        const cfg = CAMADA_CONFIG[camadaAtiva]

        features.forEach(f => {
          const [lng, lat] = f.geometry.coordinates
          const props = f.properties

          const icon = L.divIcon({
            html: `<div style="width:10px;height:10px;border-radius:50%;background:${cfg.color};border:2px solid rgba(255,255,255,.8);box-shadow:0 1px 3px rgba(0,0,0,.5)"></div>`,
            className: '',
            iconSize: [10, 10],
            iconAnchor: [5, 5],
          })

          let popup = ''
          if (camadaAtiva === 'embargos') {
            popup = `<b>Embargo IBAMA</b><br>${props.municipio || ''}<br><span style="color:#c4452f;font-weight:600">${props.status || 'Lavrado'}</span>`
          } else if (camadaAtiva === 'focos') {
            popup = `<b>🔥 Foco de calor</b><br>${props.data ? new Date(props.data).toLocaleDateString('pt-BR') : 'Recente'}`
          } else {
            popup = `<b>Propriedade cadastrada</b><br>Área: ${props.area_ha?.toFixed(1)} ha<br>Status: ${props.status}`
          }

          L.marker([lat, lng], { icon })
            .bindPopup(`<div style="font-family:inherit;font-size:13px;min-width:160px">${popup}</div>`)
            .addTo(group)
        })
      })
      .catch(() => setErros(e => ({ ...e, [camadaAtiva]: true })))
      .finally(() => setLoadingMapa(false))
  }, [camadaAtiva])

  const s = resumo
  const numFmt = n => n != null ? n.toLocaleString('pt-BR') : null
  const areaFmt = n => n != null ? `${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} ha` : null

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      <Navbar mode="public" lang={lang} setLang={setLang} t={t} onLogin={onLogin} onGoHome={onGoHome} onLogout={onLogout}/>

      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, var(--teal), #1a6b77)', padding: 'clamp(24px,4vw,40px) clamp(16px,4vw,32px)' }}>
        <div style={{ maxWidth: 'var(--maxw)', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Icon name="globe" size={18} stroke="rgba(255,255,255,.7)"/>
            <span style={{ color: 'rgba(255,255,255,.7)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em' }}>Portal da Transparência Ambiental</span>
          </div>
          <h1 style={{ color: '#fff', fontSize: 'clamp(22px,3vw,36px)', fontWeight: 700, margin: '0 0 8px' }}>
            Situação Ambiental — Tocantins
          </h1>
          <p style={{ color: 'rgba(255,255,255,.75)', fontSize: 14.5, margin: 0, maxWidth: 620 }}>
            Dados públicos em tempo real: SICAR/CAR, IBAMA e INPE. Nenhum dado pessoal de proprietários é exposto (LGPD).
          </p>
          <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
            {[
              { label: 'SICAR / CAR', icon: 'map' },
              { label: 'IBAMA / SIFISC', icon: 'shield' },
              { label: 'INPE Queimadas', icon: 'flame' },
            ].map(src => (
              <span key={src.label} style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'rgba(255,255,255,.6)', fontSize: 12, fontWeight: 500 }}>
                <Icon name={src.icon} size={13} stroke="rgba(255,255,255,.6)"/> {src.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 'var(--maxw)', margin: '0 auto', width: '100%', padding: 'clamp(20px,3vw,32px) clamp(16px,4vw,32px)', flex: 1 }}>

        {/* Cards de KPIs reais */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, marginBottom: 28 }}>
          <StatCard icon="map" label="Imóveis no SICAR/TO" color="var(--teal)"
            value={numFmt(s?.sicar?.total_imoveis)} sub={areaFmt(s?.sicar?.area_total_ha)} loading={loadingResumo}/>
          <StatCard icon="alertTriangle" label="Embargos IBAMA/TO" color="#c4452f"
            value={numFmt(s?.ibama_embargos?.total)} sub={s?.ibama_embargos?.ativos != null ? `${numFmt(s.ibama_embargos.ativos)} ativos` : null} loading={loadingResumo}/>
          <StatCard icon="flame" label="Focos de calor (48h)" color="#f97316"
            value={numFmt(s?.focos_calor?.total_48h)} sub="INPE Queimadas" loading={loadingResumo}/>
          <StatCard icon="fileCheck" label="Cadastradas no sistema" color="#5aa83a"
            value={numFmt(s?.sistema?.propriedades_cadastradas)} sub="Com monitoramento PRAD" loading={loadingResumo}/>
        </div>

        {/* Mapa + painel lateral */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,.65fr)', gap: 20, alignItems: 'start' }}>

          {/* Mapa */}
          <div>
            {/* Seletor de camada */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              {Object.entries(CAMADA_CONFIG).map(([key, cfg]) => {
                const ativa = camadaAtiva === key
                return (
                  <button key={key} onClick={() => setCamadaAtiva(key)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                      border: `1.5px solid ${ativa ? cfg.color : 'var(--line)'}`,
                      background: ativa ? cfg.color : '#fff',
                      color: ativa ? '#fff' : 'var(--ink-soft)',
                      transition: 'all .15s',
                    }}>
                    <Icon name={cfg.icon} size={14} stroke={ativa ? '#fff' : cfg.color}/>
                    {cfg.label}
                    {loadingMapa && ativa && <span style={{ opacity: 0.7, fontSize: 11 }}>…</span>}
                  </button>
                )
              })}
            </div>

            <div style={{ borderRadius: 16, overflow: 'hidden', border: '1px solid var(--line)', boxShadow: 'var(--shadow)', height: 500, position: 'relative', background: '#0d1117' }}>
              <div ref={mapElRef} style={{ position: 'absolute', inset: 0 }}/>

              {/* Legenda */}
              <div style={{ position: 'absolute', bottom: 14, left: 14, zIndex: 500, background: 'rgba(255,255,255,.96)', backdropFilter: 'blur(6px)', borderRadius: 12, border: '1px solid var(--line)', padding: '10px 14px', boxShadow: 'var(--shadow)' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>Legenda</div>
                {Object.entries(CAMADA_CONFIG).map(([key, cfg]) => (
                  <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: camadaAtiva === key ? 'var(--ink)' : 'var(--ink-faint)', fontWeight: camadaAtiva === key ? 600 : 400, marginBottom: 4 }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: cfg.color, flexShrink: 0, opacity: camadaAtiva === key ? 1 : 0.3 }}/>
                    {cfg.label}
                  </div>
                ))}
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 10.5, color: 'var(--ink-faint)' }}>
                  Camada base: SICAR/WMS
                </div>
              </div>
            </div>
          </div>

          {/* Painel lateral */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Condições SICAR */}
            <div style={{ background: '#fff', borderRadius: 14, border: '1px solid var(--line)', boxShadow: 'var(--shadow)', padding: '18px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Icon name="fileCheck" size={16} stroke="var(--teal)"/>
                <span style={{ fontWeight: 700, fontSize: 14 }}>Situação SICAR</span>
                <span style={{ fontSize: 11, color: 'var(--ink-faint)', marginLeft: 'auto' }}>amostra 1000</span>
              </div>
              {loadingResumo ? (
                <div style={{ color: 'var(--ink-faint)', fontSize: 13 }}>Carregando...</div>
              ) : s?.sicar?.condicoes ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {Object.entries(s.sicar.condicoes)
                    .sort((a, b) => b[1] - a[1])
                    .map(([cond, n]) => {
                      const total = Object.values(s.sicar.condicoes).reduce((a, b) => a + b, 0)
                      const pct = Math.round((n / total) * 100)
                      const color = cond.includes('conformidade') ? '#5aa83a' : cond.includes('regularização') ? '#d99a2b' : '#43a1b1'
                      return (
                        <div key={cond}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ink-soft)', marginBottom: 3 }}>
                            <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cond}</span>
                            <span style={{ fontWeight: 700, color: 'var(--ink)', flexShrink: 0, marginLeft: 6 }}>{pct}%</span>
                          </div>
                          <div style={{ height: 6, background: '#f0f0f0', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 3 }}/>
                          </div>
                        </div>
                      )
                    })}
                </div>
              ) : (
                <div style={{ color: 'var(--ink-faint)', fontSize: 13 }}>Indisponível</div>
              )}
            </div>

            {/* Top municípios embargados */}
            <div style={{ background: '#fff', borderRadius: 14, border: '1px solid var(--line)', boxShadow: 'var(--shadow)', padding: '18px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Icon name="alertTriangle" size={16} stroke="#c4452f"/>
                <span style={{ fontWeight: 700, fontSize: 14 }}>Top municípios — Embargos</span>
              </div>
              {loadingResumo
                ? <div style={{ color: 'var(--ink-faint)', fontSize: 13 }}>Carregando...</div>
                : <BarChart data={s?.ibama_embargos?.top_municipios?.slice(0, 8)} color="#c4452f"/>
              }
            </div>
          </div>
        </div>

        {/* Nota LGPD */}
        <div style={{ marginTop: 20, padding: '12px 18px', background: 'rgba(67,161,177,.07)', borderRadius: 10, border: '1px solid rgba(67,161,177,.2)', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <Icon name="shield" size={15} stroke="var(--teal)" style={{ flexShrink: 0, marginTop: 1 }}/>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-soft)', lineHeight: 1.55 }}>
            <b style={{ color: 'var(--teal)' }}>Dados públicos (LGPD Art. 7º, §4º):</b> Este portal utiliza exclusivamente registros públicos obrigatórios — CAR (Lei 12.651/2012), embargos IBAMA e focos INPE. Nenhum dado pessoal de proprietários é exibido ou armazenado.
          </p>
        </div>
      </div>
    </div>
  )
}

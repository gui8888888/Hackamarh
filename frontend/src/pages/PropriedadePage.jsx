import { useRef, useState, useEffect } from 'react'
import Navbar from '../components/Navbar'
import MapView from '../components/MapView'
import NdviChart from '../components/NdviChart'
import { Btn, Card, StatusBadge, StatusDot, STATUS_COLOR } from '../components/ui'
import Icon from '../icons'
import api from '../api/client'

function SectionCard({ title, icon, children, accent, action }) {
  return (
    <Card pad={0} style={{ borderColor: accent ? "var(--terra)" : "var(--line)", borderWidth: accent ? 1.5 : 1, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "16px 20px", borderBottom: "1px solid var(--line)", background: accent ? "var(--terra-tint)" : "transparent" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Icon name={icon} size={19} stroke={accent ? "var(--terra)" : "var(--teal)"}/>
          <h3 style={{ fontSize: 16.5 }}>{title}</h3>
        </div>
        {action}
      </div>
      <div style={{ padding: 20 }}>{children}</div>
    </Card>
  )
}

function ReportsModal({ property, evidencias, t, onClose }) {
  const [items, setItems] = useState(evidencias || [])
  const [drag, setDrag] = useState(false)
  const [exporting, setExporting] = useState(false)
  const fileRef = useRef(null)

  function addFiles(files) {
    const arr = Array.from(files).slice(0, 6)
    const next = arr.map((f, i) => ({
      id: "n" + Date.now() + i,
      date: new Date().toLocaleDateString("pt-BR"),
      coord: `-10.${1700 + Math.floor(Math.random() * 200)}, -48.${8600 + Math.floor(Math.random() * 400)}`,
      url: URL.createObjectURL(f),
      label: f.name.replace(/\.[^.]+$/, "").slice(0, 18),
      fresh: true,
    }))
    setItems(s => [...next, ...s])
  }

  function exportPdf() {
    setExporting(true)
    const token = localStorage.getItem("access_token")
    if (token && token !== "demo-token") {
      window.open(`/api/v1/imoveis/${property.id}/relatorio`, "_blank")
    }
    setTimeout(() => setExporting(false), 1600)
  }

  return (
    <div onMouseDown={onClose} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(43,52,52,.55)", backdropFilter: "blur(5px)", display: "flex", justifyContent: "flex-end" }} className="anim-fade-in">
      <div onMouseDown={e => e.stopPropagation()} style={{ width: "min(560px,100%)", height: "100%", background: "var(--bg)", boxShadow: "var(--shadow-lg)", display: "flex", flexDirection: "column", animation: "slideInRight .35s cubic-bezier(.2,.8,.3,1) both" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, padding: "24px 26px 20px", background: "#fff", borderBottom: "1px solid var(--line)" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Icon name="file" size={22} stroke="var(--terra)"/>
              <h2 style={{ fontSize: 22 }}>{t("reports.title")}</h2>
            </div>
            <p style={{ color: "var(--ink-soft)", fontSize: 13.5, marginTop: 8, lineHeight: 1.5, maxWidth: 440 }}>{t("reports.subtitle")}</p>
          </div>
          <button onClick={onClose} aria-label={t("common.close")} className="focusable"
            style={{ width: 38, height: 38, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--bg)", border: "1px solid var(--line)", color: "var(--ink-soft)", flexShrink: 0 }}>
            <Icon name="x" size={19}/>
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "22px 26px" }}>
          <div onClick={() => fileRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={e => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }}
            style={{ cursor: "pointer", border: `2px dashed ${drag ? "var(--teal)" : "var(--line-strong)"}`, background: drag ? "rgba(67,161,177,.06)" : "var(--surface)", borderRadius: 16, padding: "32px 20px", textAlign: "center", transition: "all .18s" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--terra-tint)", display: "grid", placeItems: "center", margin: "0 auto 14px" }}>
              <Icon name="upload" size={26} stroke="var(--terra)"/>
            </div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{t("reports.upload_title")}</div>
            <div style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 7, maxWidth: 360, marginInline: "auto" }}>{t("reports.upload_sub")}</div>
            <div style={{ marginTop: 16, display: "flex", justifyContent: "center" }}>
              <Btn variant="outlineTeal" size="sm" icon="image">{t("reports.upload_btn")}</Btn>
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={e => addFiles(e.target.files)}/>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "26px 0 14px" }}>
            <h3 style={{ fontSize: 16 }}>{t("reports.gallery")}</h3>
            <span style={{ fontSize: 12.5, color: "var(--ink-faint)", fontWeight: 600 }}>{items.length} {t("reports.photos_count")}</span>
          </div>
          {items.length === 0 && (
            <div style={{ textAlign: "center", color: "var(--ink-faint)", padding: "32px 0", fontSize: 14 }}>
              <Icon name="image" size={32} stroke="var(--ink-faint)" style={{ margin: "0 auto 10px" }}/>
              Nenhuma evidência registrada ainda.
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 14 }}>
            {items.map(it => (
              <div key={it.id} className={it.fresh ? "anim-fade-up" : ""} style={{ borderRadius: 14, overflow: "hidden", background: "#fff", border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ position: "relative", height: 110, background: it.foto_url ? `center/cover url(${it.foto_url})` : it.url ? `center/cover url(${it.url})` : "linear-gradient(135deg,#43a1b155,#a3de3655)" }}>
                  {!it.foto_url && !it.url && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", opacity: 0.6 }}><Icon name="image" size={26} stroke="#fff"/></div>}
                  <span style={{ position: "absolute", top: 8, left: 8, display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 10.5, fontWeight: 600, padding: "3px 7px", borderRadius: 999 }}>
                    <Icon name="mapPin" size={11} stroke="#a3de36"/> {t("reports.geo")}
                  </span>
                  {it.fresh && <span style={{ position: "absolute", top: 8, right: 8, background: "var(--lime)", color: "#23420a", fontSize: 10, fontWeight: 700, padding: "3px 7px", borderRadius: 999 }}>{t("reports.added")}</span>}
                </div>
                <div style={{ padding: "9px 11px" }}>
                  <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.label || it.observacao || "Evidência"}</div>
                  <div style={{ fontSize: 10.5, color: "var(--ink-faint)", fontFamily: "monospace", marginTop: 3 }}>{it.coord || (it.latitude ? `${it.latitude}, ${it.longitude}` : "")}</div>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>{it.date || (it.data_foto ? new Date(it.data_foto).toLocaleDateString("pt-BR") : "")}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ padding: "16px 26px", background: "#fff", borderTop: "1px solid var(--line)" }}>
          <Btn variant="primary" size="lg" full icon={exporting ? undefined : "download"} onClick={exportPdf} disabled={exporting}>
            {exporting ? <><Icon name="clock" size={20} className="spin"/> {t("reports.exporting")}</> : t("reports.export")}
          </Btn>
        </div>
      </div>
    </div>
  )
}

function semaforo(ndvi) {
  if (ndvi >= 0.6) return "ok"
  if (ndvi >= 0.3) return "warn"
  return "danger"
}

function outerPolygon(geom) {
  if (!geom?.coordinates) return []
  const c = geom.coordinates
  if (geom.type === 'Polygon') return c
  if (geom.type === 'MultiPolygon') return c[0] || []
  return []
}

function centroidFromRings(rings) {
  if (!rings?.length || !rings[0]?.length) return null
  const ring = rings[0]
  const sum = ring.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0])
  return [sum[1] / ring.length, sum[0] / ring.length] // [lat, lon]
}

export default function PropriedadePage({ t, lang, setLang, propertyFromState, onBack, onGoHome, onLogout, onTransparencia }) {
  const [showReports, setShowReports] = useState(false)
  const [layers, setLayers] = useState({ sat: true, app: true, rl: true, prad: true, fire: false })

  // Dados da API
  const [mapa, setMapa] = useState(null)
  const [pradAreas, setPradAreas] = useState([])
  const [ndviSeries, setNdviSeries] = useState([])
  const [alerts, setAlerts] = useState([])
  const [timeline, setTimeline] = useState([])
  const [licenses, setLicenses] = useState([])
  const [evidencias, setEvidencias] = useState([])

  const property = propertyFromState || {}
  const imovelId = property.id

  useEffect(() => {
    if (!imovelId) return
    const token = localStorage.getItem("access_token")
    if (!token || token === "demo-token") return

    api.get(`/imoveis/${imovelId}/mapa`).then(r => setMapa(r.data)).catch(() => {})
    api.get(`/imoveis/${imovelId}/prad`).then(r => setPradAreas(r.data)).catch(() => {})
    api.get(`/alertas?imovel_id=${imovelId}`).then(r => setAlerts(Array.isArray(r.data) ? r.data : r.data?.alertas || [])).catch(() => {})
    api.get(`/imoveis/${imovelId}/licencas`).then(r => setLicenses(r.data?.licencas || [])).catch(() => {})
    api.get(`/imoveis/${imovelId}/timeline`).then(r => setTimeline(r.data)).catch(() => {})
  }, [imovelId])

  useEffect(() => {
    if (!pradAreas.length) return
    const token = localStorage.getItem("access_token")
    if (!token || token === "demo-token") return

    // NDVI do primeiro PRAD com dados
    pradAreas.forEach(p => {
      api.get(`/prad/${p.id}/ndvi`).then(r => {
        if (r.data?.length) setNdviSeries(prev => prev.length ? prev : r.data)
      }).catch(() => {})
    })

    // Evidências do primeiro PRAD
    api.get(`/prad/${pradAreas[0].id}/evidencias`).then(r => setEvidencias(r.data || [])).catch(() => {})
  }, [pradAreas])

  const _t = t || (k => k)

  // Constrói geo a partir dos dados da API
  const perimeterRings = mapa ? outerPolygon(mapa.perimetro) : []
  const appRings = mapa ? outerPolygon(mapa.app) : []
  const rlRings = mapa ? outerPolygon(mapa.reserva_legal) : []
  const mapCenter = centroidFromRings(perimeterRings) || [-10.25, -48.33]
  const mapZoom = perimeterRings.length ? 13 : 8

  const geo = {
    perimetro: perimeterRings,
    app: appRings,
    rl: rlRings,
    prad: pradAreas.map(a => ({
      id: a.id,
      name: a.nome,
      status: a.status_semaforo,
      recovery: Math.round((a.ndvi_atual || 0) * 100),
      // geom_geojson é Polygon → coordinates[0] é o anel externo em [lon,lat]
      geom: a.geom_geojson?.coordinates ? [a.geom_geojson.coordinates[0]] : undefined,
    })),
  }

  // Key muda quando os dados chegam, forçando remount do MapView
  const mapKey = `${imovelId}-${perimeterRings.length}-${pradAreas.length}`

  const ndviData = ndviSeries.map(n => ({ month: n.data_referencia?.slice(0, 7) || "", value: Number(n.ndvi_medio) }))

  const ndviCurrent = property.ndviCurrent ?? (ndviData.length ? ndviData[ndviData.length - 1].value : 0)
  const ndviTrend = property.ndviTrend ?? (ndviData.length >= 2 ? ndviData[ndviData.length - 1].value - ndviData[ndviData.length - 2].value : 0)

  const ndviDisplay = ndviData.length ? ndviData : (property.ndvi || [])

  const areaDisplay = property.area_total_ha ? `${Number(property.area_total_ha).toFixed(1)} ${_t("common.hectares")}` : "–"
  const meta = [
    { icon: "ruler",    label: _t("prop.area_label"), value: areaDisplay },
    { icon: "leaf",     label: _t("prop.biome"),      value: "Cerrado" },
    { icon: "calendar", label: _t("prop.deadline"),   value: "Dez 2026" },
  ]

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <Navbar mode="logged" lang={lang} setLang={setLang} t={_t} onGoHome={onGoHome} onLogout={onLogout} onTransparencia={onTransparencia}/>

      <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(20px,3vw,32px) clamp(16px,4vw,32px) 64px" }}>
        <button onClick={() => onBack?.()}
          style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 18 }}>
          <Icon name="chevronLeft" size={18}/> {_t("dash.my_props")}
        </button>

        <div className="anim-fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-start", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <StatusDot status={property.status || semaforo(ndviCurrent)} size={14} pulse/>
              <h1 style={{ fontSize: "clamp(24px,3vw,34px)" }}>{property.name || property.nome || "Propriedade"}</h1>
              <StatusBadge status={property.status || semaforo(ndviCurrent)} t={_t}/>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--ink-soft)", fontSize: 15, marginTop: 10 }}>
              <Icon name="mapPin" size={16} stroke="var(--terra)"/> {property.municipio || property.nome || "Tocantins"}
              {property.codigo_car && <>
                <span style={{ color: "var(--line-strong)", margin: "0 4px" }}>•</span>
                <span style={{ fontFamily: "monospace", fontSize: 12.5, color: "var(--ink-faint)" }}>{property.codigo_car.slice(0, 17)}…</span>
              </>}
            </div>
          </div>
          <Btn variant="terra" size="md" icon="file" onClick={() => setShowReports(true)}>{_t("prop.reports_btn")}</Btn>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 22 }}>
          {meta.map(m => (
            <div key={m.label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12 }}>
              <Icon name={m.icon} size={18} stroke="var(--terra)"/>
              <div>
                <div style={{ fontSize: 11.5, color: "var(--ink-faint)", fontWeight: 500 }}>{m.label}</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{m.value}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="prop-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.35fr) minmax(0,1fr)", gap: 22, alignItems: "start" }}>
          
          <div className="map-col" style={{ position: "sticky", top: 88, height: "min(74vh,720px)", borderRadius: "var(--radius)", boxShadow: "var(--shadow)", overflow: "hidden" }}>
            <MapView
              key={mapKey}
              property={{ id: imovelId, name: property.nome || property.codigo_car, center: mapCenter, zoom: mapZoom }}
              geo={geo}
              layers={layers}
              setLayers={setLayers}
              t={_t}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <SectionCard title={_t("prop.ndvi_title")} icon="chart">
              <div style={{ display: "flex", gap: 18, marginBottom: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--ink-faint)", fontWeight: 500 }}>{_t("prop.ndvi_current")}</div>
                  <div style={{ fontSize: 30, fontWeight: 700, color: ndviCurrent < 0.6 ? "var(--warn)" : "var(--ok)" }}>{ndviCurrent.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--ink-faint)", fontWeight: 500 }}>{_t("prop.ndvi_trend")}</div>
                  <div style={{ fontSize: 30, fontWeight: 700, color: ndviTrend < 0 ? "var(--danger)" : "var(--ok)", display: "flex", alignItems: "center", gap: 5 }}>
                    <Icon name={ndviTrend < 0 ? "trendDown" : "trendUp"} size={24} stroke={ndviTrend < 0 ? "var(--danger)" : "var(--ok)"}/>
                    {ndviTrend > 0 ? "+" : ""}{ndviTrend.toFixed(2)}
                  </div>
                </div>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--ink-faint)", marginBottom: 8 }}>{_t("prop.ndvi_sub")}</p>
              {ndviDisplay.length ? <NdviChart data={ndviDisplay} height={220}/> : (
                <div style={{ height: 220, display: "grid", placeItems: "center", color: "var(--ink-faint)", fontSize: 13 }}>
                  <div style={{ textAlign: "center" }}><Icon name="chart" size={32} stroke="var(--ink-faint)" style={{ margin: "0 auto 8px" }}/><br/>Dados NDVI disponíveis após conectar ao backend.</div>
                </div>
              )}
            </SectionCard>

            <SectionCard title={_t("prop.prad_areas")} icon="sprout">
              {pradAreas.length ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {pradAreas.map(a => (
                    <div key={a.id}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
                          <StatusDot status={a.status_semaforo || "warn"} size={10}/> {a.nome}
                        </span>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: STATUS_COLOR[a.status_semaforo || "warn"]?.text }}>{a.ndvi_atual ? Math.round(a.ndvi_atual * 100) : 0}%</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 999, background: "var(--bg)", overflow: "hidden" }}>
                        <div style={{ width: `${a.ndvi_atual ? Math.round(a.ndvi_atual * 100) : 0}%`, height: "100%", borderRadius: 999, background: STATUS_COLOR[a.status_semaforo || "warn"]?.dot, transition: "width 1s ease" }}/>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: "center", color: "var(--ink-faint)", padding: "16px 0", fontSize: 14 }}>
                  <Icon name="sprout" size={28} stroke="var(--ink-faint)" style={{ margin: "0 auto 8px" }}/>
                  <div>Nenhuma área PRAD cadastrada.</div>
                </div>
              )}
            </SectionCard>

            <SectionCard title={_t("prop.alerts_title")} icon="alert" accent
              action={alerts.length ? <span style={{ background: "var(--danger)", color: "#fff", fontSize: 12, fontWeight: 700, borderRadius: 999, padding: "3px 10px" }}>{alerts.length} {_t("common.active")}</span> : null}>
              {alerts.length ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {alerts.map(a => {
                    const level = a.severidade === "critica" || a.severidade === "alta" ? "danger" : "warn"
                    const c = STATUS_COLOR[level]
                    return (
                      <div key={a.id} style={{ display: "flex", gap: 13, padding: 13, borderRadius: 12, background: c.bg }}>
                        <div style={{ width: 38, height: 38, borderRadius: 10, background: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
                          <Icon name={a.tipo === "foco" ? "flame" : a.tipo === "prazo" ? "calendar" : "trendDown"} size={20} stroke={c.dot}/>
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.3 }}>{a.titulo}</div>
                          <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 3 }}>{a.descricao} • {new Date(a.criado_em).toLocaleDateString("pt-BR")}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ok)", fontWeight: 500, fontSize: 14.5 }}>
                  <Icon name="check" size={20} stroke="var(--ok)"/> {_t("prop.alerts_none")}
                </div>
              )}
            </SectionCard>

            <SectionCard title={_t("prop.timeline_title")} icon="clock">
              {timeline.length ? (
                <div style={{ position: "relative", paddingLeft: 8 }}>
                  {timeline.map((ev, i) => {
                    const last = i === timeline.length - 1
                    return (
                      <div key={ev.id || i} style={{ display: "flex", gap: 16, paddingBottom: last ? 0 : 22, position: "relative" }}>
                        {!last && <span style={{ position: "absolute", left: 8, top: 20, bottom: 0, width: 2, background: "var(--line)" }}/>}
                        <span style={{ width: 18, height: 18, borderRadius: "50%", background: "var(--teal)", border: "3px solid var(--teal)", flexShrink: 0, zIndex: 1 }}/>
                        <div style={{ marginTop: -2 }}>
                          <div style={{ fontSize: 14.5, fontWeight: 600 }}>{ev.titulo || ev.title}</div>
                          <div style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 2 }}>{ev.data ? new Date(ev.data).toLocaleDateString("pt-BR") : ev.date}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div style={{ textAlign: "center", color: "var(--ink-faint)", padding: "16px 0", fontSize: 14 }}>Nenhum evento registrado.</div>
              )}
            </SectionCard>

            <SectionCard title={_t("prop.licenses")} icon="fileCheck">
              {licenses.length ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {licenses.map((l, i) => (
                    <div key={l.id || i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "11px 0", borderBottom: i < licenses.length - 1 ? "1px solid var(--line)" : "none" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                        <StatusDot status={l.status === "ativo" ? "ok" : l.status === "vencido" ? "danger" : "warn"} size={11}/>
                        <span style={{ fontSize: 14.5, fontWeight: 500 }}>{l.tipo?.toUpperCase()} {l.numero_documento ? `— ${l.numero_documento}` : ""}</span>
                      </div>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--ink-soft)", whiteSpace: "nowrap" }}>{l.data_emissao ? new Date(l.data_emissao).toLocaleDateString("pt-BR") : ""}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: "center", color: "var(--ink-faint)", padding: "16px 0", fontSize: 14 }}>Nenhuma licença encontrada.</div>
              )}
            </SectionCard>
          </div>
        </div>
      </div>

      {showReports && <ReportsModal property={property} evidencias={evidencias} t={_t} onClose={() => setShowReports(false)}/>}
    </div>
  )
}
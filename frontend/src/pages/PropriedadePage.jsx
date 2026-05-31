import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import MapView from '../components/MapView'
import NdviChart from '../components/NdviChart'
import { Btn, Card, StatusBadge, StatusDot, STATUS_COLOR } from '../components/ui'
import Icon from '../icons'
import { PROPERTIES, GEO, ALERTS, TIMELINE, LICENSES, EVIDENCE } from '../data'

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

function ReportsModal({ property, t, onClose }) {
  const base = EVIDENCE[property.id] || EVIDENCE.saojoao
  const [items, setItems] = useState(base)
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
    // Tenta baixar PDF real se houver token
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
          {/* Dropzone */}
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

          {/* Gallery */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "26px 0 14px" }}>
            <h3 style={{ fontSize: 16 }}>{t("reports.gallery")}</h3>
            <span style={{ fontSize: 12.5, color: "var(--ink-faint)", fontWeight: 600 }}>{items.length} {t("reports.photos_count")}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 14 }}>
            {items.map(it => (
              <div key={it.id} className={it.fresh ? "anim-fade-up" : ""} style={{ borderRadius: 14, overflow: "hidden", background: "#fff", border: "1px solid var(--line)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ position: "relative", height: 110, background: it.url ? `center/cover url(${it.url})` : `linear-gradient(135deg, ${it.tone}, ${it.tone}cc)` }}>
                  {!it.url && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", opacity: 0.6 }}><Icon name="image" size={26} stroke="#fff"/></div>}
                  <span style={{ position: "absolute", top: 8, left: 8, display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 10.5, fontWeight: 600, padding: "3px 7px", borderRadius: 999 }}>
                    <Icon name="mapPin" size={11} stroke="#a3de36"/> {t("reports.geo")}
                  </span>
                  {it.fresh && <span style={{ position: "absolute", top: 8, right: 8, background: "var(--lime)", color: "#23420a", fontSize: 10, fontWeight: 700, padding: "3px 7px", borderRadius: 999 }}>{t("reports.added")}</span>}
                </div>
                <div style={{ padding: "9px 11px" }}>
                  <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.label}</div>
                  <div style={{ fontSize: 10.5, color: "var(--ink-faint)", fontFamily: "monospace", marginTop: 3 }}>{it.coord}</div>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>{it.date}</div>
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

export default function PropriedadePage({ t, lang, setLang, propertyFromState, onBack }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [layers, setLayers] = useState({ app: true, rl: true, prad: true, fire: true, sat: true })
  const [showReports, setShowReports] = useState(false)

  const property = propertyFromState || PROPERTIES.find(p => p.id === id) || PROPERTIES[0]
  const geo = GEO[property.id] || GEO.saojoao
  const alerts = ALERTS[property.id] || []
  const timeline = TIMELINE[property.id] || TIMELINE.saojoao
  const licenses = LICENSES[property.id] || LICENSES.saojoao

  const _t = t || (k => k)

  const meta = [
    { icon: "ruler",    label: _t("prop.area_label"), value: `${property.area} ${_t("common.hectares")}` },
    { icon: "leaf",     label: _t("prop.biome"),      value: property.biome },
    { icon: "calendar", label: _t("prop.deadline"),   value: "Dez 2026" },
  ]

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <Navbar mode="logged" lang={lang} setLang={setLang} t={_t}/>

      <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(20px,3vw,32px) clamp(16px,4vw,32px) 64px" }}>
        {/* Back button */}
        <button onClick={() => onBack ? onBack() : navigate("/dashboard")}
          style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 18 }}>
          <Icon name="chevronLeft" size={18}/> {_t("dash.my_props")}
        </button>

        {/* Header */}
        <div className="anim-fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-start", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <StatusDot status={property.status} size={14} pulse/>
              <h1 style={{ fontSize: "clamp(24px,3vw,34px)" }}>{property.name}</h1>
              <StatusBadge status={property.status} t={_t}/>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--ink-soft)", fontSize: 15, marginTop: 10 }}>
              <Icon name="mapPin" size={16} stroke="var(--terra)"/> {property.municipality}
              <span style={{ color: "var(--line-strong)", margin: "0 4px" }}>•</span>
              <span style={{ fontFamily: "monospace", fontSize: 12.5, color: "var(--ink-faint)" }}>{property.car.slice(0, 17)}…</span>
            </div>
          </div>
          <Btn variant="terra" size="md" icon="file" onClick={() => setShowReports(true)}>{_t("prop.reports_btn")}</Btn>
        </div>

        {/* Meta chips */}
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

        {/* Split layout */}
        <div className="prop-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.35fr) minmax(0,1fr)", gap: 22, alignItems: "start" }}>
          {/* MAP */}
          <div className="map-col" style={{ position: "sticky", top: 88, height: "min(74vh,720px)", borderRadius: "var(--radius)", boxShadow: "var(--shadow)" }}>
            <MapView property={property} geo={geo} layers={layers} setLayers={setLayers} t={_t}/>
          </div>

          {/* DATA PANEL */}
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {/* NDVI */}
            <SectionCard title={_t("prop.ndvi_title")} icon="chart">
              <div style={{ display: "flex", gap: 18, marginBottom: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--ink-faint)", fontWeight: 500 }}>{_t("prop.ndvi_current")}</div>
                  <div style={{ fontSize: 30, fontWeight: 700, color: property.ndviCurrent < 0.6 ? "var(--warn)" : "var(--ok)" }}>{property.ndviCurrent.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--ink-faint)", fontWeight: 500 }}>{_t("prop.ndvi_trend")}</div>
                  <div style={{ fontSize: 30, fontWeight: 700, color: property.ndviTrend < 0 ? "var(--danger)" : "var(--ok)", display: "flex", alignItems: "center", gap: 5 }}>
                    <Icon name={property.ndviTrend < 0 ? "trendDown" : "trendUp"} size={24} stroke={property.ndviTrend < 0 ? "var(--danger)" : "var(--ok)"}/>
                    {property.ndviTrend > 0 ? "+" : ""}{property.ndviTrend.toFixed(2)}
                  </div>
                </div>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--ink-faint)", marginBottom: 8 }}>{_t("prop.ndvi_sub")}</p>
              <NdviChart data={property.ndvi} height={220}/>
            </SectionCard>

            {/* PRAD areas */}
            <SectionCard title={_t("prop.prad_areas")} icon="sprout">
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {geo.prad.map(a => (
                  <div key={a.id}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
                        <StatusDot status={a.status} size={10}/> {a.name}
                      </span>
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: STATUS_COLOR[a.status].text }}>{a.recovery}%</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 999, background: "var(--bg)", overflow: "hidden" }}>
                      <div style={{ width: `${a.recovery}%`, height: "100%", borderRadius: 999, background: STATUS_COLOR[a.status].dot, transition: "width 1s ease" }}/>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* ALERTS */}
            <SectionCard title={_t("prop.alerts_title")} icon="alert" accent
              action={alerts.length ? <span style={{ background: "var(--danger)", color: "#fff", fontSize: 12, fontWeight: 700, borderRadius: 999, padding: "3px 10px" }}>{alerts.length} {_t("common.active")}</span> : null}>
              {alerts.length ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {alerts.map(a => {
                    const c = STATUS_COLOR[a.level] || STATUS_COLOR.neutral
                    return (
                      <div key={a.id} style={{ display: "flex", gap: 13, padding: 13, borderRadius: 12, background: c.bg }}>
                        <div style={{ width: 38, height: 38, borderRadius: 10, background: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
                          <Icon name={a.type === "fire" ? "flame" : a.type === "deadline" ? "calendar" : "trendDown"} size={20} stroke={c.dot}/>
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.3 }}>{_t("alertTypes." + a.type)}</div>
                          <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 3 }}>{a.area} • {a.date}</div>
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

            {/* TIMELINE */}
            <SectionCard title={_t("prop.timeline_title")} icon="clock">
              <div style={{ position: "relative", paddingLeft: 8 }}>
                {timeline.map((ev, i) => {
                  const c = STATUS_COLOR[ev.level] || STATUS_COLOR.neutral
                  const last = i === timeline.length - 1
                  return (
                    <div key={ev.key} style={{ display: "flex", gap: 16, paddingBottom: last ? 0 : 22, position: "relative" }}>
                      {!last && <span style={{ position: "absolute", left: 8, top: 20, bottom: 0, width: 2, background: "var(--line)" }}/>}
                      <span style={{ width: 18, height: 18, borderRadius: "50%", background: ev.state === "future" ? "#fff" : c.dot, border: `3px solid ${ev.state === "future" ? "var(--line-strong)" : c.dot}`, flexShrink: 0, zIndex: 1, boxShadow: ev.state === "current" ? `0 0 0 4px ${c.bg}` : "none" }}/>
                      <div style={{ marginTop: -2 }}>
                        <div style={{ fontSize: 14.5, fontWeight: ev.state === "current" ? 700 : 600, color: ev.state === "future" ? "var(--ink-faint)" : "var(--ink)" }}>
                          {_t("timeline." + ev.key)}
                          {ev.state === "current" && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: "var(--teal)", background: "rgba(67,161,177,.12)", padding: "2px 8px", borderRadius: 999 }}>atual</span>}
                        </div>
                        <div style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 2 }}>{ev.date}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </SectionCard>

            {/* LICENSES */}
            <SectionCard title={_t("prop.licenses")} icon="fileCheck">
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {licenses.map((l, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "11px 0", borderBottom: i < licenses.length - 1 ? "1px solid var(--line)" : "none" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                      <StatusDot status={l.status} size={11}/>
                      <span style={{ fontSize: 14.5, fontWeight: 500 }}>{l.name}</span>
                    </div>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: STATUS_COLOR[l.status].text, whiteSpace: "nowrap" }}>{l.detail}</span>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </div>
      </div>

      {showReports && <ReportsModal property={property} t={_t} onClose={() => setShowReports(false)}/>}
    </div>
  )
}

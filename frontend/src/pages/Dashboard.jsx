import { useState } from 'react'
import Navbar from '../components/Navbar'
import { Btn, Card, Field, KpiCard, StatusBadge, StatusDot, STATUS_COLOR } from '../components/ui'
import Icon from '../icons'
import { PROPERTIES, NEW_PROPERTY } from '../data'

function MiniStat({ label, value, trend, danger }) {
  return (
    <div style={{ flex: 1, background: "var(--bg)", borderRadius: 10, padding: "9px 10px", textAlign: "center" }}>
      <div style={{ fontSize: 17, fontWeight: 700, color: danger ? "var(--danger)" : "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
        {value}
        {trend != null && <Icon name={trend < 0 ? "trendDown" : "trendUp"} size={14} stroke={trend < 0 ? "var(--warn)" : "var(--ok)"}/>}
      </div>
      <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 3, fontWeight: 500, textTransform: "capitalize" }}>{label}</div>
    </div>
  )
}

function PropertyCard({ p, t, onOpen, delay }) {
  return (
    <Card hover pad={0} className="anim-fade-up" style={{ overflow: "hidden", display: "flex", flexDirection: "column", animationDelay: delay }}>
      {/* mini map banner */}
      <div style={{ position: "relative", height: 116, background: "linear-gradient(120deg,#3f5e3a,#7e8a4a)", overflow: "hidden" }}>
        <svg viewBox="0 0 400 120" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0 }}>
          <path d="M-20,30 C90,70 140,60 220,90 C300,118 340,110 420,120" stroke="#43a1b1" strokeWidth="14" fill="none" opacity="0.5"/>
          <polygon points="30,20 360,12 380,100 60,108" fill="none" stroke="#a3de36" strokeWidth="2.5"/>
          <polygon points="220,30 300,26 312,70 232,78" fill={STATUS_COLOR[p.status].dot} fillOpacity="0.55" stroke={STATUS_COLOR[p.status].dot} strokeWidth="2"/>
        </svg>
        <span style={{ position: "absolute", top: 12, right: 12 }}><StatusBadge status={p.status} t={t} size="sm"/></span>
      </div>
      <div style={{ padding: 20, display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <StatusDot status={p.status} size={12} pulse/>
          <h3 style={{ fontSize: 19, lineHeight: 1.15 }}>{p.name}</h3>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--ink-soft)", fontSize: 14, marginTop: 7 }}>
          <Icon name="mapPin" size={15} stroke="var(--terra)"/> {p.municipality}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <MiniStat label={t("prop.area_label")} value={`${p.area} ${t("common.hectares")}`}/>
          <MiniStat label="NDVI" value={p.ndviCurrent.toFixed(2)} trend={p.ndviTrend}/>
          <MiniStat label={t("dash.kpi_alerts").split(" ")[0]} value={p.alerts} danger={p.alerts > 0}/>
        </div>
        <div style={{ flex: 1 }}/>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
          <span style={{ fontSize: 12, color: "var(--ink-faint)" }}>{t("dash.last_update")} {p.lastUpdate}</span>
          <Btn variant="teal" size="sm" iconRight="arrowRight" onClick={() => onOpen(p)}>{t("dash.open_map")}</Btn>
        </div>
      </div>
    </Card>
  )
}

function LinkPropertyModal({ t, onClose, onConfirm }) {
  const np = NEW_PROPERTY
  const [step, setStep] = useState("form")
  const [car, setCar] = useState("")

  function search() { setStep("searching"); setTimeout(() => setStep("preview"), 1400) }
  function confirm() { setStep("confirming"); setTimeout(() => { onConfirm(); setStep("done") }, 1200) }

  return (
    <div onMouseDown={onClose} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(43,52,52,.55)", backdropFilter: "blur(5px)", display: "grid", placeItems: "center", padding: 18 }} className="anim-fade-in">
      <div onMouseDown={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 480, background: "#fff", borderRadius: 22, boxShadow: "var(--shadow-lg)", overflow: "hidden", animation: "scaleIn .32s cubic-bezier(.2,.8,.3,1) both" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, padding: "22px 24px 18px", borderBottom: "1px solid var(--line)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 44, height: 44, borderRadius: 12, background: "var(--terra-tint)", display: "grid", placeItems: "center" }}><Icon name="mapPin" size={23} stroke="var(--terra)"/></span>
            <h2 style={{ fontSize: 20 }}>{t("link.title")}</h2>
          </div>
          <button onClick={onClose} className="focusable" style={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--bg)", border: "1px solid var(--line)", flexShrink: 0 }}><Icon name="x" size={18}/></button>
        </div>

        <div style={{ padding: "20px 24px 26px" }}>
          {(step === "form" || step === "searching") && (
            <>
              <p style={{ color: "var(--ink-soft)", fontSize: 14, margin: "0 0 20px", lineHeight: 1.5 }}>{t("link.sub")}</p>
              <label style={{ display: "block" }}>
                <span style={{ display: "block", fontWeight: 600, fontSize: 14, marginBottom: 8, color: "var(--ink)" }}>{t("link.car_label")}</span>
                <input value={car} onChange={e => setCar(e.target.value.toUpperCase())} placeholder={t("link.car_ph")}
                  onKeyDown={e => e.key === "Enter" && step === "form" && search()}
                  style={{ width: "100%", padding: "0 16px", height: 56, borderRadius: 14, border: "2px solid var(--line-strong)", fontSize: 15, background: "#fff", color: "var(--ink)", outline: "none" }}/>
                <span style={{ display: "block", fontSize: 12.5, color: "var(--ink-faint)", marginTop: 7 }}>{t("link.car_help")}</span>
              </label>
              <Btn variant="primary" size="lg" full icon={step === "searching" ? undefined : "search"} onClick={search} disabled={step === "searching"} style={{ marginTop: 22 }}>
                {step === "searching" ? <><Icon name="clock" size={20} className="spin"/> {t("link.searching")}</> : t("link.search")}
              </Btn>
            </>
          )}

          {(step === "preview" || step === "confirming") && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--ok)", fontWeight: 600, fontSize: 14, marginBottom: 14 }}>
                <Icon name="check" size={20} stroke="var(--ok)" strokeWidth={2.5}/> {t("link.found")}
              </div>
              <div style={{ border: "1px solid var(--line)", borderRadius: 16, overflow: "hidden" }}>
                <div style={{ position: "relative", height: 100, background: "linear-gradient(120deg,#3f5e3a,#7e8a4a)" }}>
                  <svg viewBox="0 0 460 100" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
                    <polygon points="40,18 410,10 432,88 70,94" fill="none" stroke="#a3de36" strokeWidth="3"/>
                  </svg>
                  <span style={{ position: "absolute", top: 10, left: 10, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 999, display: "flex", alignItems: "center", gap: 5 }}>
                    <Icon name="satellite" size={12} stroke="#a3de36"/> {t("link.detected")}
                  </span>
                </div>
                <div style={{ padding: 16 }}>
                  <h3 style={{ fontSize: 18 }}>Fazenda Paraíso</h3>
                  <p style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 6 }}>Palmas / TO · 520 ha · Cerrado</p>
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                <Btn variant="outline" size="md" onClick={() => setStep("form")} disabled={step === "confirming"}>{t("common.back")}</Btn>
                <Btn variant="primary" size="md" full icon={step === "confirming" ? undefined : "plus"} onClick={confirm} disabled={step === "confirming"}>
                  {step === "confirming" ? <><Icon name="clock" size={19} className="spin"/> {t("link.confirming")}</> : t("link.confirm")}
                </Btn>
              </div>
            </>
          )}

          {step === "done" && (
            <div style={{ textAlign: "center", padding: "14px 4px 6px" }}>
              <div style={{ width: 76, height: 76, borderRadius: "50%", background: "var(--ok-bg)", display: "grid", placeItems: "center", margin: "0 auto 18px" }}>
                <Icon name="check" size={40} stroke="var(--ok)" strokeWidth={2.5}/>
              </div>
              <h2 style={{ fontSize: 23 }}>{t("link.done")}</h2>
              <p style={{ color: "var(--ink-soft)", fontSize: 14.5, margin: "12px auto 24px", maxWidth: 360, lineHeight: 1.5 }}>{t("link.done_sub")}</p>
              <Btn variant="primary" size="lg" full icon="arrowRight" style={{ flexDirection: "row-reverse" }} onClick={onClose}>{t("link.go_panel")}</Btn>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Dashboard({ t, lang, setLang, onOpen, properties, setProperties, onGoHome, onLogout }) {
  const [filter, setFilter] = useState("all")
  const [showLink, setShowLink] = useState(false)
  const props = properties || PROPERTIES

  const regular = props.filter(p => p.status === "ok").length
  const totalAlerts = props.reduce((s, p) => s + p.alerts, 0)
  const totalArea = props.reduce((s, p) => s + p.area, 0)
  const totalPrad = props.reduce((s, p) => s + p.pradArea, 0)

  const filters = [
    { k: "all", l: t("dash.filter_all") }, { k: "ok", l: t("dash.filter_ok") },
    { k: "warn", l: t("dash.filter_warn") }, { k: "danger", l: t("dash.filter_danger") },
  ]
  const shown = props.filter(p => filter === "all" || p.status === filter)

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <Navbar mode="logged" lang={lang} setLang={setLang} t={t} onGoHome={onGoHome} onLogout={onLogout}/>

      <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(24px,4vw,40px) clamp(16px,4vw,32px) 64px" }}>
        {/* Header */}
        <div className="anim-fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between", marginBottom: 22 }}>
          <div>
            <h1 style={{ fontSize: "clamp(26px,3vw,36px)" }}>{t("dash.greeting")}, {t("roles.owner.who")} 👋</h1>
            <p style={{ color: "var(--ink-soft)", fontSize: 16, marginTop: 8 }}>{t("roles.owner.greetingSub")}</p>
          </div>
          <Btn variant="outlineTeal" size="md" icon="plus" onClick={() => setShowLink(true)}>{t("dash.add_prop")}</Btn>
        </div>

        {/* Context banner */}
        <div className="anim-fade-up" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: "var(--radius)", background: "rgba(142,196,36,.14)", marginBottom: 22 }}>
          <span style={{ width: 38, height: 38, borderRadius: 10, background: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
            <Icon name="sprout" size={20} stroke="var(--lime-dark)"/>
          </span>
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--ink)" }}>{t("roles.owner.name")}</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>{t("roles.owner.desc")}</div>
          </div>
        </div>

        {/* KPIs */}
        <div className="anim-fade-up" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16, marginBottom: 36 }}>
          <KpiCard icon="shield" value={regular} sub={`/ ${props.length}`} label={t("dash.kpi_regular")} tone="lime"/>
          <KpiCard icon="bell" value={totalAlerts} label={t("dash.kpi_alerts")} tone="danger"/>
          <KpiCard icon="map" value={totalArea.toLocaleString("pt-BR")} sub={t("common.hectares")} label={t("dash.kpi_area")} tone="teal"/>
          <KpiCard icon="sprout" value={totalPrad} sub={t("common.hectares")} label={t("dash.kpi_prad")} tone="terra"/>
        </div>

        {/* Filter + title */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h2 style={{ fontSize: 22 }}>{t("roles.owner.dashTitle")}</h2>
          <div style={{ display: "flex", gap: 6, background: "var(--surface)", padding: 5, borderRadius: 999, border: "1px solid var(--line)" }}>
            {filters.map(f => (
              <button key={f.k} onClick={() => setFilter(f.k)} className="focusable"
                style={{ display: "flex", alignItems: "center", gap: 7, padding: "8px 15px", borderRadius: 999, fontSize: 13.5, fontWeight: 600, transition: "all .18s", color: filter === f.k ? "#fff" : "var(--ink-soft)", background: filter === f.k ? "var(--teal)" : "transparent" }}>
                {f.k !== "all" && <span style={{ width: 8, height: 8, borderRadius: "50%", background: filter === f.k ? "#fff" : STATUS_COLOR[f.k]?.dot }}/>}
                {f.l}
              </button>
            ))}
          </div>
        </div>

        {/* Cards */}
        {shown.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(310px,1fr))", gap: 22 }}>
            {shown.map((p, i) => <PropertyCard key={p.id} p={p} t={t} onOpen={onOpen} delay={`${i * 0.06}s`}/>)}
          </div>
        ) : (
          <Card pad={48} style={{ textAlign: "center", color: "var(--ink-faint)" }}>
            <Icon name="search" size={34} stroke="var(--ink-faint)" style={{ margin: "0 auto 12px" }}/>
            {t("dash.no_results")}
          </Card>
        )}
      </div>

      {showLink && <LinkPropertyModal t={t} onClose={() => setShowLink(false)} onConfirm={() => setShowLink(false)}/>}
    </div>
  )
}

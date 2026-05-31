import { useState, useEffect } from 'react'
import Navbar from '../components/Navbar'
import { Btn, Card, KpiCard, StatusBadge, StatusDot, STATUS_COLOR } from '../components/ui'
import Icon from '../icons'
import api from '../api/client'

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

function semaforo(ndvi) {
  if (!ndvi) return "warn"
  if (ndvi >= 0.6) return "ok"
  if (ndvi >= 0.3) return "warn"
  return "danger"
}

function PropertyCard({ p, t, onOpen, delay }) {
  const status = p.status_regularizacao === "regular" ? "ok" : p.status_regularizacao === "irregular" ? "danger" : "warn"
  const ndvi = p.ndvi_atual || 0
  const alerts = p.total_alertas || 0

  return (
    <Card hover pad={0} className="anim-fade-up" style={{ overflow: "hidden", display: "flex", flexDirection: "column", animationDelay: delay }}>
      <div style={{ position: "relative", height: 116, overflow: "hidden" }}>
        {/* Nova imagem substituindo o mapa SVG no card do Dashboard */}
        <img 
          src="/propriedade_preview.png" 
          alt="Preview da propriedade" 
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} 
        />
        <span style={{ position: "absolute", top: 12, right: 12 }}><StatusBadge status={status} t={t} size="sm"/></span>
      </div>
      <div style={{ padding: 20, display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <StatusDot status={status} size={12} pulse/>
          <h3 style={{ fontSize: 19, lineHeight: 1.15 }}>{p.nome || p.codigo_car}</h3>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--ink-soft)", fontSize: 14, marginTop: 7 }}>
          <Icon name="mapPin" size={15} stroke="var(--terra)"/> {p.nome || p.municipio_ibge}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <MiniStat label={t("prop.area_label")} value={`${p.area_total_ha ? Number(p.area_total_ha).toFixed(0) : "–"} ${t("common.hectares")}`}/>
          <MiniStat label="NDVI" value={ndvi ? ndvi.toFixed(2) : "–"} trend={null}/>
          <MiniStat label={t("dash.kpi_alerts").split(" ")[0]} value={alerts} danger={alerts > 0}/>
        </div>
        <div style={{ flex: 1 }}/>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
          <span style={{ fontSize: 12, color: "var(--ink-faint)" }}>{t("dash.last_update")} {p.importado_em ? new Date(p.importado_em).toLocaleDateString("pt-BR") : "–"}</span>
          <Btn variant="teal" size="sm" iconRight="arrowRight" onClick={() => onOpen(p)}>{t("dash.open_map")}</Btn>
        </div>
      </div>
    </Card>
  )
}

function LinkPropertyModal({ t, onClose, onConfirm }) {
  const [step, setStep] = useState("form")
  const [car, setCar] = useState("")
  const [error, setError] = useState("")
  const [imovelCriado, setImovelCriado] = useState(null)

  async function search() {
    if (!car.trim()) return
    setStep("searching")
    setError("")
    try {
      const token = localStorage.getItem("access_token")
      if (!token || token === "demo-token") {
        setTimeout(() => setStep("preview"), 1400)
        return
      }
      const resp = await api.post("/imoveis", { codigo_car: car.trim() })
      setImovelCriado(resp.data)
      setStep("preview")
    } catch (e) {
      setError(e.response?.data?.detail || "Erro ao buscar propriedade.")
      setStep("form")
    }
  }

  function confirm() {
    setStep("confirming")
    setTimeout(() => { onConfirm(imovelCriado); setStep("done") }, 900)
  }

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
              {error && <div style={{ color: "var(--danger)", fontSize: 13.5, marginBottom: 14, padding: "10px 14px", borderRadius: 10, background: "var(--danger-bg)" }}>{error}</div>}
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
                <div style={{ position: "relative", height: 100, overflow: "hidden" }}>
                  
                  {/* Nova imagem substituindo a faixa SVG no Modal */}
                  <img 
                    src="/propriedade_preview.png" 
                    alt="Área detectada" 
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} 
                  />

                  <span style={{ position: "absolute", top: 10, left: 10, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 999, display: "flex", alignItems: "center", gap: 5 }}>
                    <Icon name="satellite" size={12} stroke="#a3de36"/> {t("link.detected")}
                  </span>
                </div>
                <div style={{ padding: 16 }}>
                  <h3 style={{ fontSize: 18 }}>{car}</h3>
                  <p style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 6 }}>Tocantins · Importado do CAR/SICAR</p>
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

export default function Dashboard({ t, lang, setLang, onOpen, onGoHome, onLogout, onTransparencia }) {
  const [filter, setFilter] = useState("all")
  const [showLink, setShowLink] = useState(false)
  const [imoveis, setImoveis] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem("access_token")
    if (!token || token === "demo-token") { setLoading(false); return }
    api.get("/imoveis")
      .then(r => setImoveis(r.data || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  function handleConfirmLink(imovelCriado) {
    setShowLink(false)
    if (imovelCriado) {
      setImoveis(prev => [imovelCriado, ...prev.filter(p => p.id !== imovelCriado.id)])
    } else {
      // fallback: re-fetch
      const token = localStorage.getItem("access_token")
      if (!token || token === "demo-token") return
      api.get("/imoveis").then(r => setImoveis(r.data || [])).catch(() => {})
    }
  }

  const regular = imoveis.filter(p => p.status_regularizacao === "regular").length
  const totalAlerts = imoveis.reduce((s, p) => s + (p.total_alertas || 0), 0)
  const totalArea = imoveis.reduce((s, p) => s + Number(p.area_total_ha || 0), 0)
  const totalPrad = imoveis.reduce((s, p) => s + Number(p.total_prad_ha || 0), 0)

  const statusMap = (p) => p.status_regularizacao === "regular" ? "ok" : p.status_regularizacao === "irregular" ? "danger" : "warn"
  const filters = [
    { k: "all", l: t("dash.filter_all") }, { k: "ok", l: t("dash.filter_ok") },
    { k: "warn", l: t("dash.filter_warn") }, { k: "danger", l: t("dash.filter_danger") },
  ]
  const shown = imoveis.filter(p => filter === "all" || statusMap(p) === filter)

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <Navbar mode="logged" lang={lang} setLang={setLang} t={t} onGoHome={onGoHome} onLogout={onLogout} onTransparencia={onTransparencia}/>

      <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(24px,4vw,40px) clamp(16px,4vw,32px) 64px" }}>
        <div className="anim-fade-up" style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between", marginBottom: 22 }}>
          <div>
            <h1 style={{ fontSize: "clamp(26px,3vw,36px)" }}>{t("dash.greeting")} 👋</h1>
            <p style={{ color: "var(--ink-soft)", fontSize: 16, marginTop: 8 }}>{t("roles.owner.greetingSub")}</p>
          </div>
          <Btn variant="outlineTeal" size="md" icon="plus" onClick={() => setShowLink(true)}>{t("dash.add_prop")}</Btn>
        </div>

        <div className="anim-fade-up" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16, marginBottom: 36 }}>
          <KpiCard icon="shield" value={regular} sub={`/ ${imoveis.length}`} label={t("dash.kpi_regular")} tone="lime"/>
          <KpiCard icon="bell" value={totalAlerts} label={t("dash.kpi_alerts")} tone="danger"/>
          <KpiCard icon="map" value={totalArea.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} sub={t("common.hectares")} label={t("dash.kpi_area")} tone="teal"/>
          <KpiCard icon="sprout" value={totalPrad.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} sub={t("common.hectares")} label={t("dash.kpi_prad")} tone="terra"/>
        </div>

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

        {loading ? (
          <div style={{ textAlign: "center", padding: "64px 0", color: "var(--ink-faint)" }}>
            <Icon name="clock" size={34} stroke="var(--ink-faint)" className="spin" style={{ margin: "0 auto 14px" }}/>
            <div>Carregando propriedades…</div>
          </div>
        ) : shown.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(310px,1fr))", gap: 22 }}>
            {shown.map((p, i) => <PropertyCard key={p.id} p={p} t={t} onOpen={onOpen} delay={`${i * 0.06}s`}/>)}
          </div>
        ) : (
          <Card pad={48} style={{ textAlign: "center", color: "var(--ink-faint)" }}>
            <Icon name="mapPin" size={40} stroke="var(--ink-faint)" style={{ margin: "0 auto 16px" }}/>
            <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Nenhuma propriedade vinculada</div>
            <p style={{ fontSize: 14.5, marginBottom: 24 }}>Vincule seu código CAR para começar o monitoramento.</p>
            <Btn variant="primary" size="md" icon="plus" onClick={() => setShowLink(true)}>{t("dash.add_prop")}</Btn>
          </Card>
        )}
      </div>

      {showLink && <LinkPropertyModal t={t} onClose={() => setShowLink(false)} onConfirm={handleConfirmLink}/>}
    </div>
  )
}
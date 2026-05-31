import { useState } from 'react'
import Icon from '../icons'
import { Btn, Field } from '../components/ui'

function maskDoc(v) {
  const d = v.replace(/\D/g, "").slice(0, 14)
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2")
  }
  return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d{1,2})$/, "$1-$2")
}

function RoleSelector({ role, setRole, t }) {
  const ROLE_META = [
    { id: "owner", icon: "sprout" },
    { id: "provider", icon: "fileCheck" },
  ]
  return (
    <div>
      <span style={{ display: "block", fontWeight: 600, fontSize: 14, marginBottom: 10, color: "var(--ink)" }}>{t("roles.select")}</span>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
        {ROLE_META.map(r => {
          const active = role === r.id
          return (
            <button key={r.id} onClick={() => setRole(r.id)} className="focusable"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 7, padding: "13px 6px", borderRadius: 13, textAlign: "center", transition: "all .16s", border: `2px solid ${active ? "var(--teal)" : "var(--line-strong)"}`, background: active ? "rgba(67,161,177,.08)" : "#fff" }}>
              <span style={{ width: 38, height: 38, borderRadius: 10, display: "grid", placeItems: "center", background: active ? "var(--teal)" : "var(--bg)", transition: "background .16s" }}>
                <Icon name={r.icon} size={20} stroke={active ? "#fff" : "var(--terra)"}/>
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.15, color: active ? "var(--teal)" : "var(--ink)" }}>{t("roles." + r.id + ".short")}</span>
            </button>
          )
        })}
      </div>
      <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 10, lineHeight: 1.45 }}>{t("roles." + role + ".desc")}</p>
    </div>
  )
}

export default function LoginPage({ t, onClose, onSuccess }) {
  const [mode, setMode] = useState("login")
  const [role, setRole] = useState("owner")
  const [doc, setDoc] = useState("024.815.330-08")
  const [pass, setPass] = useState("regenera2026")
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [car, setCar] = useState("")

  const close = onClose || (() => {})
  const success = onSuccess || (() => {})

  async function submit() {
    setLoading(true)
    setTimeout(() => {
      localStorage.setItem("access_token", "demo-token")
      localStorage.setItem("usuario", JSON.stringify({ nome: "Guilherme", email: "demo@regenera.to" }))
      setLoading(false)
      success()
    }, 1100)
  }

  return (
    <div onMouseDown={close}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(43,52,52,.55)", backdropFilter: "blur(5px)", display: "grid", placeItems: "center", padding: 18, overflowY: "auto" }}
      className="anim-fade-in">
      <div onMouseDown={e => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 460, background: "#fff", borderRadius: 24, boxShadow: "var(--shadow-lg)", overflow: "hidden", animation: "scaleIn .35s cubic-bezier(.2,.8,.3,1) both" }}>
        {/* header */}
        <div style={{ position: "relative", background: "var(--bg)", padding: "32px 32px 26px", textAlign: "center", borderBottom: "1px solid var(--line)" }}>
          <button onClick={close} aria-label="Fechar" className="focusable"
            style={{ position: "absolute", top: 16, right: 16, width: 38, height: 38, borderRadius: "50%", display: "grid", placeItems: "center", background: "#fff", border: "1px solid var(--line)", color: "var(--ink-soft)" }}>
            <Icon name="x" size={19}/>
          </button>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}>
            <img src="/flower.png" alt="Regenera" style={{ width: 64, height: 64 }}/>
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "var(--teal)", letterSpacing: "-.02em" }}>Regenera</div>
        </div>

        <div style={{ padding: "28px 32px 32px" }}>
          {mode === "login" ? (
            <>
              <h2 style={{ fontSize: 24, textAlign: "center" }}>{t("auth.title")}</h2>
              <p style={{ textAlign: "center", color: "var(--ink-soft)", fontSize: 14.5, margin: "10px 0 22px", lineHeight: 1.5 }}>{t("auth.subtitle")}</p>
              <div style={{ marginBottom: 20 }}>
                <RoleSelector role={role} setRole={setRole} t={t}/>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <Field label={t("auth.doc_label")} icon="user" value={doc} onChange={e => setDoc(maskDoc(e.target.value))} placeholder={t("auth.doc_ph")}/>
                <Field label={t("auth.pass_label")} icon="lock" type={show ? "text" : "password"} value={pass} onChange={e => setPass(e.target.value)} placeholder={t("auth.pass_ph")}
                  onKeyDown={e => e.key === "Enter" && submit()}
                  rightSlot={<button onClick={() => setShow(s => !s)} className="focusable" style={{ display: "grid", placeItems: "center", padding: 4 }}><Icon name={show ? "eyeOff" : "eye"} size={19} stroke="var(--ink-faint)"/></button>}/>
                <Btn variant="primary" size="lg" full onClick={submit} disabled={loading} icon={loading ? undefined : "arrowRight"} style={{ flexDirection: "row-reverse", marginTop: 4 }}>
                  {loading ? <><Icon name="clock" size={20} className="spin"/> {t("auth.entering")}</> : t("auth.enter")}
                </Btn>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "22px 0", color: "var(--ink-faint)", fontSize: 13 }}>
                <span style={{ flex: 1, height: 1, background: "var(--line)" }}/>{t("auth.or")}<span style={{ flex: 1, height: 1, background: "var(--line)" }}/>
              </div>
              <Btn variant="outline" size="md" full icon="sparkle" onClick={submit}>{t("auth.demo")}</Btn>
              <button onClick={() => setMode("car")} style={{ display: "block", width: "100%", textAlign: "center", marginTop: 18, fontSize: 14.5, fontWeight: 600, color: "var(--terra)" }}>{t("auth.first_access")}</button>
            </>
          ) : (
            <>
              <button onClick={() => setMode("login")} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 14 }}>
                <Icon name="chevronLeft" size={17}/> {t("common.back")}
              </button>
              <h2 style={{ fontSize: 24 }}>{t("auth.car_title")}</h2>
              <p style={{ color: "var(--ink-soft)", fontSize: 14.5, margin: "10px 0 24px", lineHeight: 1.5 }}>{t("auth.car_sub")}</p>
              <Field label={t("auth.car_label")} icon="fileCheck" value={car} onChange={e => setCar(e.target.value.toUpperCase())} placeholder={t("auth.car_ph")} help={t("auth.car_help")} autoFocus/>
              <Btn variant="primary" size="lg" full onClick={submit} disabled={loading} icon={loading ? undefined : "arrowRight"} style={{ flexDirection: "row-reverse", marginTop: 22 }}>
                {loading ? <><Icon name="clock" size={20} className="spin"/> {t("auth.car_validating")}</> : t("auth.car_validate")}
              </Btn>
            </>
          )}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 22, color: "var(--ink-faint)", fontSize: 12.5 }}>
            <Icon name="lock" size={14} stroke="var(--ink-faint)"/> {t("auth.secure")}
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from '../icons'
import { Btn, Logo } from './ui'
import { useAuth } from '../hooks/useAuth'
import { langs, DICT } from '../i18n'
import { NOTIFICATIONS } from '../data'

/* ---------- Flag SVGs ---------- */
const FLAG_SVG = {
  br: <svg viewBox="0 0 28 20" width="100%" height="100%"><rect width="28" height="20" fill="#1E9B45"/><polygon points="14,2.4 25.4,10 14,17.6 2.6,10" fill="#F2D526"/><circle cx="14" cy="10" r="4.3" fill="#243E8C"/><path d="M9.9 9.2 A5 5 0 0 1 18.1 11.0" fill="none" stroke="#fff" strokeWidth="0.9"/></svg>,
  us: <svg viewBox="0 0 28 20" width="100%" height="100%"><rect width="28" height="20" fill="#fff"/>{[0,2,4,6,8,10,12].map(i=><rect key={i} y={i*(20/13)} width="28" height={20/13} fill="#B22234"/>)}<rect width="12.2" height={20/13*7} fill="#3C3B6E"/>{[...Array(3)].map((_,r)=>[...Array(4)].map((_,c)=><circle key={r+"-"+c} cx={1.6+c*3} cy={1.5+r*3} r="0.7" fill="#fff"/>))}</svg>,
  es: <svg viewBox="0 0 28 20" width="100%" height="100%"><rect width="28" height="20" fill="#C60B1E"/><rect y="5" width="28" height="10" fill="#FFC400"/><rect x="5.5" y="8" width="3.2" height="4.2" rx="0.5" fill="#C60B1E" opacity="0.85"/></svg>,
}
const LANG_FLAG = { pt: "br", en: "us", es: "es" }

function Flag({ code, w = 26 }) {
  const h = (w * 20) / 28
  return (
    <span style={{ width: w, height: h, borderRadius: 4, overflow: "hidden", display: "block", flexShrink: 0, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.12)", filter: "saturate(.82) brightness(.97)" }}>
      {FLAG_SVG[code]}
    </span>
  )
}

function FlagToggle({ lang, setLang }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ position: "relative" }}>
      <button onClick={() => setOpen(o => !o)} className="focusable" aria-label="Idioma"
        style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 9px 6px 7px", borderRadius: 999, background: open ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.30)", transition: "background .18s" }}>
        <Flag code={LANG_FLAG[lang]} w={24} />
        <Icon name="chevronDown" size={15} stroke="rgba(255,255,255,.85)" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 1 }} />
          <div className="anim-fade-up" style={{ position: "absolute", right: 0, top: "calc(100% + 9px)", zIndex: 2, minWidth: 184, background: "#fff", borderRadius: 14, border: "1px solid var(--line)", boxShadow: "var(--shadow-lg)", padding: 7 }}>
            {langs.map(l => {
              const active = l === lang
              return (
                <button key={l} onClick={() => { setLang(l); setOpen(false) }}
                  style={{ display: "flex", alignItems: "center", gap: 11, width: "100%", padding: "9px 11px", borderRadius: 9, background: active ? "rgba(67,161,177,.10)" : "transparent", transition: "background .15s" }}>
                  <Flag code={LANG_FLAG[l]} w={26} />
                  <span style={{ flex: 1, textAlign: "left", fontSize: 14, fontWeight: active ? 700 : 500, color: active ? "var(--teal)" : "var(--ink)" }}>{DICT[l]._name}</span>
                  {active && <Icon name="check" size={16} stroke="var(--teal)" strokeWidth={2.5} />}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

const NOTIF_ICON = { fire: "flame", ndvi: "trendDown", deadline: "calendar", recovery: "sprout", doc: "fileCheck", system: "info" }

function NotificationBell({ t, lang }) {
  const [open, setOpen] = useState(false)
  const [notifs, setNotifs] = useState(NOTIFICATIONS)
  const unread = notifs.filter(n => !n.read).length
  function markAll() { setNotifs(list => list.map(n => ({ ...n, read: true }))) }
  function readOne(id) { setNotifs(list => list.map(n => n.id === id ? { ...n, read: true } : n)) }
  const { STATUS_COLOR } = { STATUS_COLOR: { danger: { dot: "var(--danger)", bg: "var(--danger-bg)" }, warn: { dot: "var(--warn)", bg: "var(--warn-bg)" }, ok: { dot: "var(--ok)", bg: "var(--ok-bg)" } } }

  return (
    <div style={{ position: "relative" }}>
      <button title={t("nav.notifications")} className="focusable" onClick={() => setOpen(o => !o)}
        style={{ position: "relative", width: 42, height: 42, borderRadius: "50%", display: "grid", placeItems: "center", background: open ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.12)", transition: "background .18s" }}>
        <Icon name="bell" size={21} stroke="#fff" />
        {unread > 0 && <span style={{ position: "absolute", top: 5, right: 4, minWidth: 18, height: 18, padding: "0 4px", borderRadius: 999, background: "var(--terra)", color: "#fff", fontSize: 10.5, fontWeight: 700, display: "grid", placeItems: "center", border: "2px solid var(--teal)" }}>{unread}</span>}
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 1 }} />
          <div className="anim-fade-up" style={{ position: "absolute", right: 0, top: "calc(100% + 10px)", zIndex: 2, width: "min(372px,calc(100vw - 28px))", background: "#fff", borderRadius: 16, border: "1px solid var(--line)", boxShadow: "var(--shadow-lg)", overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "15px 18px", borderBottom: "1px solid var(--line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <h3 style={{ fontSize: 16 }}>{t("notif.title")}</h3>
                {unread > 0 && <span style={{ background: "var(--terra)", color: "#fff", fontSize: 11, fontWeight: 700, borderRadius: 999, padding: "2px 8px" }}>{unread} {t("notif.unread")}</span>}
              </div>
              {unread > 0 && <button onClick={markAll} style={{ fontSize: 12.5, fontWeight: 600, color: "var(--teal)" }}>{t("notif.mark_all")}</button>}
            </div>
            <div style={{ maxHeight: 388, overflowY: "auto" }}>
              {notifs.map(n => {
                const levelColors = { danger: { dot: "var(--danger)", bg: "var(--danger-bg)" }, warn: { dot: "var(--warn)", bg: "var(--warn-bg)" }, ok: { dot: "var(--ok)", bg: "var(--ok-bg)" } }
                const c = levelColors[n.level] || { dot: "var(--ink-faint)", bg: "#eee" }
                return (
                  <button key={n.id} onClick={() => readOne(n.id)}
                    style={{ display: "flex", gap: 12, width: "100%", textAlign: "left", padding: "13px 18px", borderBottom: "1px solid var(--line)", background: n.read ? "transparent" : "rgba(67,161,177,.045)", transition: "background .15s", alignItems: "flex-start" }}>
                    <span style={{ width: 38, height: 38, borderRadius: 10, background: c.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                      <Icon name={NOTIF_ICON[n.type] || "info"} size={19} stroke={c.dot} />
                    </span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: "var(--ink)", lineHeight: 1.3 }}>{t("notif.items." + n.key)}</span>
                      <span style={{ display: "block", fontSize: 12.5, color: "var(--ink-soft)", marginTop: 2 }}>{n.prop}</span>
                      <span style={{ display: "block", fontSize: 11.5, color: "var(--ink-faint)", marginTop: 3 }}>{n.time[lang] || n.time.pt}</span>
                    </span>
                    {!n.read && <span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--terra)", flexShrink: 0, marginTop: 5 }} />}
                  </button>
                )
              })}
            </div>
            <div style={{ padding: 10, borderTop: "1px solid var(--line)" }}>
              <button onClick={() => setOpen(false)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, width: "100%", padding: 10, borderRadius: 10, fontSize: 13.5, fontWeight: 600, color: "var(--teal)", background: "var(--bg)" }}>
                {t("notif.view_all")} <Icon name="arrowRight" size={16} stroke="var(--teal)" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default function Navbar({ mode = "public", lang, setLang, t, onLogin }) {
  const { autenticado, logout, usuario } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const loggedIn = autenticado || mode === "logged"
  const u = usuario || { name: "Guilherme", fullName: "Guilherme Andrade", initials: "GA" }
  const initials = u.nome ? u.nome.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase() : "GA"

  return (
    <header style={{ position: "sticky", top: 0, zIndex: 200, height: "var(--nav-h)", background: "var(--teal)", borderBottom: "1px solid rgba(255,255,255,.12)", boxShadow: "0 2px 12px rgba(43,103,114,.18)" }}>
      <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", height: "100%", padding: "0 clamp(16px,4vw,32px)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <button onClick={() => navigate(loggedIn ? "/dashboard" : "/")} className="focusable" style={{ display: "flex", alignItems: "center" }} aria-label="Regenera — início">
          <Logo variant="navbar" height={30} />
        </button>

        {!loggedIn ? (
          <div style={{ display: "flex", alignItems: "center", gap: "clamp(10px,2vw,18px)" }}>
            <FlagToggle lang={lang} setLang={setLang} />
            <Btn variant="whiteOnTeal" size="sm" icon="user" onClick={onLogin}>{t("nav.login")}</Btn>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "clamp(8px,1.5vw,14px)" }}>
            <FlagToggle lang={lang} setLang={setLang} />
            <NotificationBell t={t} lang={lang} />
            <div style={{ position: "relative" }}>
              <button className="focusable" onClick={() => setMenuOpen(o => !o)}
                style={{ display: "flex", alignItems: "center", gap: 9, padding: "5px 6px 5px 5px", borderRadius: 999, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.25)" }}>
                <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--lime)", color: "#23420a", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 14 }}>{initials}</span>
                <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.1, paddingRight: 4 }} className="hide-sm">
                  <span style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>{u.nome || "Guilherme"}</span>
                </span>
                <Icon name="chevronDown" size={16} stroke="rgba(255,255,255,.85)" style={{ marginRight: 4 }} />
              </button>
              {menuOpen && (
                <>
                  <div onClick={() => setMenuOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 1 }} />
                  <div className="anim-fade-up" style={{ position: "absolute", right: 0, top: "calc(100% + 10px)", zIndex: 2, minWidth: 230, background: "#fff", borderRadius: 14, border: "1px solid var(--line)", boxShadow: "var(--shadow-lg)", padding: 8 }}>
                    <div style={{ padding: "8px 12px 12px", borderBottom: "1px solid var(--line)", marginBottom: 6 }}>
                      <div style={{ fontWeight: 700, fontSize: 14.5 }}>{u.nome || "Guilherme Andrade"}</div>
                    </div>
                    <MenuItem icon="logout" label="Sair" danger onClick={() => { setMenuOpen(false); logout(); navigate("/") }} />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

function MenuItem({ icon, label, onClick, danger }) {
  const [h, setH] = useState(false)
  return (
    <button onClick={onClick} onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{ display: "flex", alignItems: "center", gap: 11, width: "100%", padding: "10px 12px", borderRadius: 9, fontSize: 14, fontWeight: 500, color: danger ? "var(--danger)" : "var(--ink)", background: h ? (danger ? "var(--danger-bg)" : "rgba(65,66,66,.05)") : "transparent", transition: "background .15s" }}>
      <Icon name={icon} size={18} stroke={danger ? "var(--danger)" : "var(--terra)"} />
      {label}
    </button>
  )
}

import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icons'
import { Btn, Logo } from './ui'
import { useAuth } from '../hooks/useAuth'
import { langs } from '../i18n'
import api from '../api/client'

const FLAG_SVG = {
  br: <svg viewBox="0 0 28 20" width="100%" height="100%"><rect width="28" height="20" fill="#1E9B45"/><polygon points="14,2.4 25.4,10 14,17.6 2.6,10" fill="#F2D526"/><circle cx="14" cy="10" r="4.3" fill="#243E8C"/><path d="M9.9 9.2 A5 5 0 0 1 18.1 11.0" fill="none" stroke="#fff" strokeWidth="0.9"/></svg>,
  us: <svg viewBox="0 0 28 20" width="100%" height="100%"><rect width="28" height="20" fill="#B22234"/><rect y="1.54" width="28" height="1.54" fill="#fff"/><rect y="4.62" width="28" height="1.54" fill="#fff"/><rect y="7.69" width="28" height="1.54" fill="#fff"/><rect y="10.77" width="28" height="1.54" fill="#fff"/><rect y="13.85" width="28" height="1.54" fill="#fff"/><rect y="16.92" width="28" height="1.54" fill="#fff"/><rect width="11.2" height="10.77" fill="#3C3B6E"/><circle cx="1.8" cy="1.4" r="0.7" fill="#fff"/><circle cx="3.6" cy="1.4" r="0.7" fill="#fff"/><circle cx="5.4" cy="1.4" r="0.7" fill="#fff"/><circle cx="7.2" cy="1.4" r="0.7" fill="#fff"/><circle cx="2.7" cy="2.8" r="0.7" fill="#fff"/><circle cx="4.5" cy="2.8" r="0.7" fill="#fff"/><circle cx="6.3" cy="2.8" r="0.7" fill="#fff"/><circle cx="1.8" cy="4.2" r="0.7" fill="#fff"/><circle cx="3.6" cy="4.2" r="0.7" fill="#fff"/><circle cx="5.4" cy="4.2" r="0.7" fill="#fff"/><circle cx="7.2" cy="4.2" r="0.7" fill="#fff"/><circle cx="2.7" cy="5.6" r="0.7" fill="#fff"/><circle cx="4.5" cy="5.6" r="0.7" fill="#fff"/><circle cx="6.3" cy="5.6" r="0.7" fill="#fff"/><circle cx="1.8" cy="7.0" r="0.7" fill="#fff"/><circle cx="3.6" cy="7.0" r="0.7" fill="#fff"/><circle cx="5.4" cy="7.0" r="0.7" fill="#fff"/><circle cx="7.2" cy="7.0" r="0.7" fill="#fff"/><circle cx="2.7" cy="8.4" r="0.7" fill="#fff"/><circle cx="4.5" cy="8.4" r="0.7" fill="#fff"/><circle cx="6.3" cy="8.4" r="0.7" fill="#fff"/></svg>,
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

// Renderiza dropdown via portal no body, escapando qualquer stacking context
function DropdownPortal({ anchorRef, open, onClose, children, minWidth = 130, align = "right" }) {
  const [pos, setPos] = useState({ top: 0, left: 0, right: 0 })

  useEffect(() => {
    if (!open || !anchorRef.current) return
    const rect = anchorRef.current.getBoundingClientRect()
    setPos({
      top: rect.bottom + 8,
      right: align === "right" ? window.innerWidth - rect.right : undefined,
      left: align === "left" ? rect.left : undefined,
    })
  }, [open, anchorRef, align])

  if (!open) return null

  return createPortal(
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 9998 }}/>
      <div className="anim-fade-up" style={{
        position: "fixed",
        top: pos.top,
        right: pos.right,
        left: pos.left,
        zIndex: 9999,
        minWidth,
        background: "#fff",
        borderRadius: 14,
        border: "1px solid var(--line)",
        boxShadow: "0 8px 32px rgba(0,0,0,.18)",
        overflow: "hidden",
      }}>
        {children}
      </div>
    </>,
    document.body
  )
}

function FlagToggle({ lang, setLang }) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef(null)
  return (
    <div style={{ position: "relative" }}>
      <button ref={btnRef} onClick={() => setOpen(o => !o)} className="focusable" aria-label="Idioma"
        style={{ display: "flex", alignItems: "center", gap: 7, padding: "6px 10px", borderRadius: 999, background: open ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.12)", transition: "background .18s" }}>
        <Flag code={LANG_FLAG[lang] || "br"} w={22}/>
        <Icon name="chevronDown" size={14} stroke="rgba(255,255,255,.85)"/>
      </button>
      <DropdownPortal anchorRef={btnRef} open={open} onClose={() => setOpen(false)} minWidth={130}>
        {langs.map(l => (
          <button key={l.code} onClick={() => { setLang(l.code); setOpen(false) }}
            style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", fontSize: 14, fontWeight: lang === l.code ? 700 : 500, color: lang === l.code ? "var(--teal)" : "var(--ink)", background: lang === l.code ? "rgba(67,161,177,.07)" : "transparent" }}>
            <Flag code={LANG_FLAG[l.code]} w={20}/> {l.label}
          </button>
        ))}
      </DropdownPortal>
    </div>
  )
}

const NOTIF_ICON = { ndvi: "trendDown", foco: "flame", prazo: "calendar", desmat: "alert" }
const LEVEL_COLOR = {
  critica: { dot: "var(--danger)", bg: "var(--danger-bg)" },
  alta:    { dot: "var(--danger)", bg: "var(--danger-bg)" },
  media:   { dot: "var(--warn)",   bg: "var(--warn-bg)"   },
  baixa:   { dot: "var(--ok)",     bg: "var(--ok-bg)"     },
}

function NotificationBell({ t }) {
  const [open, setOpen] = useState(false)
  const [notifs, setNotifs] = useState([])
  const btnRef = useRef(null)

  useEffect(() => {
    const token = localStorage.getItem("access_token")
    if (!token || token === "demo-token") return
    api.get("/alertas?apenas_nao_lidos=false").then(r => setNotifs(Array.isArray(r.data) ? r.data : r.data?.alertas || [])).catch(() => {})
  }, [])

  const unread = notifs.filter(n => !n.lido).length

  function markOne(id) {
    api.patch(`/alertas/${id}/lido`).catch(() => {})
    setNotifs(list => list.map(n => n.id === id ? { ...n, lido: true } : n))
  }
  function markAll() {
    notifs.filter(n => !n.lido).forEach(n => api.patch(`/alertas/${n.id}/lido`).catch(() => {}))
    setNotifs(list => list.map(n => ({ ...n, lido: true })))
  }

  return (
    <div style={{ position: "relative" }}>
      <button ref={btnRef} title={t("nav.notifications")} className="focusable" onClick={() => setOpen(o => !o)}
        style={{ position: "relative", width: 42, height: 42, borderRadius: "50%", display: "grid", placeItems: "center", background: open ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.12)", transition: "background .18s" }}>
        <Icon name="bell" size={21} stroke="#fff"/>
        {unread > 0 && <span style={{ position: "absolute", top: 5, right: 4, minWidth: 18, height: 18, padding: "0 4px", borderRadius: 999, background: "var(--terra)", color: "#fff", fontSize: 10.5, fontWeight: 700, display: "grid", placeItems: "center", border: "2px solid var(--teal)" }}>{unread}</span>}
      </button>
      <DropdownPortal anchorRef={btnRef} open={open} onClose={() => setOpen(false)} minWidth={372}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "15px 18px", borderBottom: "1px solid var(--line)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <h3 style={{ fontSize: 16 }}>{t("notif.title")}</h3>
            {unread > 0 && <span style={{ background: "var(--terra)", color: "#fff", fontSize: 11, fontWeight: 700, borderRadius: 999, padding: "2px 8px" }}>{unread} {t("notif.unread")}</span>}
          </div>
          {unread > 0 && <button onClick={markAll} style={{ fontSize: 12.5, fontWeight: 600, color: "var(--teal)" }}>{t("notif.mark_all")}</button>}
        </div>
        <div style={{ maxHeight: 388, overflowY: "auto" }}>
          {notifs.length === 0 && (
            <div style={{ padding: "28px 18px", textAlign: "center", color: "var(--ink-faint)", fontSize: 14 }}>
              <Icon name="bell" size={28} stroke="var(--ink-faint)" style={{ margin: "0 auto 10px" }}/>
              <div>Nenhum alerta</div>
            </div>
          )}
          {notifs.map(n => {
            const c = LEVEL_COLOR[n.severidade] || LEVEL_COLOR.baixa
            return (
              <button key={n.id} onClick={() => markOne(n.id)}
                style={{ display: "flex", gap: 12, width: "100%", textAlign: "left", padding: "13px 18px", borderBottom: "1px solid var(--line)", background: n.lido ? "transparent" : "rgba(67,161,177,.045)", transition: "background .15s", alignItems: "flex-start" }}>
                <span style={{ width: 38, height: 38, borderRadius: 10, background: c.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <Icon name={NOTIF_ICON[n.tipo] || "bell"} size={19} stroke={c.dot}/>
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: "var(--ink)", lineHeight: 1.3 }}>{n.titulo}</span>
                  <span style={{ display: "block", fontSize: 12.5, color: "var(--ink-soft)", marginTop: 2 }}>{n.descricao}</span>
                  <span style={{ display: "block", fontSize: 11.5, color: "var(--ink-faint)", marginTop: 3 }}>{new Date(n.criado_em).toLocaleDateString("pt-BR")}</span>
                </span>
                {!n.lido && <span style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--terra)", flexShrink: 0, marginTop: 5 }}/>}
              </button>
            )
          })}
        </div>
        <div style={{ padding: 10, borderTop: "1px solid var(--line)" }}>
          <button onClick={() => setOpen(false)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, width: "100%", padding: 10, borderRadius: 10, fontSize: 13.5, fontWeight: 600, color: "var(--teal)", background: "var(--bg)" }}>
            {t("notif.view_all")} <Icon name="arrowRight" size={16} stroke="var(--teal)"/>
          </button>
        </div>
      </DropdownPortal>
    </div>
  )
}

function MenuItem({ icon, label, onClick, danger }) {
  const [h, setH] = useState(false)
  return (
    <button onClick={onClick} onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{ display: "flex", alignItems: "center", gap: 11, width: "100%", padding: "10px 12px", borderRadius: 9, fontSize: 14, fontWeight: 500, color: danger ? "var(--danger)" : "var(--ink)", background: h ? (danger ? "var(--danger-bg)" : "rgba(65,66,66,.05)") : "transparent", transition: "background .15s" }}>
      <Icon name={icon} size={18} stroke={danger ? "var(--danger)" : "var(--terra)"}/>
      {label}
    </button>
  )
}

export default function Navbar({ mode = "public", lang, setLang, t, onLogin, onGoHome, onLogout, onTransparencia }) {
  const { autenticado, logout, usuario } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const loggedIn = autenticado || mode === "logged"
  const u = usuario || {}
  const initials = u.nome ? u.nome.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase() : "RG"

  return (
    <header style={{ position: "sticky", top: 0, zIndex: 200, height: "var(--nav-h)", background: "var(--teal)", borderBottom: "1px solid rgba(255,255,255,.12)", boxShadow: "0 2px 12px rgba(43,103,114,.18)" }}>
      <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", height: "100%", padding: "0 clamp(16px,4vw,32px)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <button onClick={() => onGoHome?.()} className="focusable" style={{ display: "flex", alignItems: "center" }} aria-label="Regenera — início">
          <Logo variant="navbar" height={30}/>
        </button>

        {!loggedIn ? (
          <div style={{ display: "flex", alignItems: "center", gap: "clamp(8px,1.5vw,14px)" }}>
            <FlagToggle lang={lang} setLang={setLang}/>
            {onTransparencia && (
              <button onClick={onTransparencia} title="Portal da Transparência" className="focusable"
                style={{ width: 42, height: 42, borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(255,255,255,.13)", transition: "background .18s" }}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,.22)"}
                onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,.13)"}>
                <Icon name="globe" size={21} stroke="#fff"/>
              </button>
            )}
            <Btn variant="whiteOnTeal" size="sm" icon="user" onClick={onLogin}>{t("nav.login")}</Btn>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "clamp(8px,1.5vw,14px)" }}>
            <FlagToggle lang={lang} setLang={setLang}/>
            {onTransparencia && (
              <button onClick={onTransparencia} title="Portal da Transparência" className="focusable"
                style={{ width: 42, height: 42, borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(255,255,255,.13)", transition: "background .18s" }}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,.22)"}
                onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,.13)"}>
                <Icon name="globe" size={21} stroke="#fff"/>
              </button>
            )}
            <NotificationBell t={t}/>
            <div style={{ position: "relative" }}>
              <button ref={menuBtnRef} className="focusable" onClick={() => setMenuOpen(o => !o)}
                style={{ display: "flex", alignItems: "center", gap: 9, padding: "5px 6px 5px 5px", borderRadius: 999, background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.25)" }}>
                <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--lime)", color: "#23420a", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 14 }}>{initials}</span>
                <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.1, paddingRight: 4 }} className="hide-sm">
                  <span style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>{u.nome || "Usuário"}</span>
                </span>
                <Icon name="chevronDown" size={16} stroke="rgba(255,255,255,.85)" style={{ marginRight: 4 }}/>
              </button>
              <DropdownPortal anchorRef={menuBtnRef} open={menuOpen} onClose={() => setMenuOpen(false)} minWidth={230}>
                <div style={{ padding: "8px 12px 12px", borderBottom: "1px solid var(--line)", marginBottom: 6 }}>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{u.nome || "Usuário"}</div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-faint)", marginTop: 2 }}>{u.email || ""}</div>
                </div>
                <MenuItem icon="logout" label="Sair" danger onClick={() => { setMenuOpen(false); logout(); onLogout?.() }}/>
              </DropdownPortal>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

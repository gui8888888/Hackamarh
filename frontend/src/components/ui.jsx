import { useState } from 'react'
import Icon from '../icons'

/* ---------- Btn ---------- */
export function Btn({ variant = "primary", size = "md", icon, iconRight, full, children, style = {}, ...rest }) {
  const sizes = {
    sm: { padding: "8px 14px", fontSize: 13.5, gap: 7, h: 38 },
    md: { padding: "11px 20px", fontSize: 15, gap: 9, h: 46 },
    lg: { padding: "16px 30px", fontSize: 18, gap: 11, h: 60 },
    xl: { padding: "19px 38px", fontSize: 20, gap: 12, h: 68 },
  }[size] || { padding: "11px 20px", fontSize: 15, gap: 9, h: 46 }

  const variants = {
    primary:     { background: "var(--lime)", color: "#fff", boxShadow: "0 6px 18px rgba(142,196,36,.32)", border: "1px solid transparent" },
    teal:        { background: "var(--teal)", color: "#fff", border: "1px solid transparent", boxShadow: "0 4px 12px rgba(67,161,177,.22)" },
    outline:     { background: "transparent", color: "var(--ink)", border: "1.5px solid var(--line-strong)" },
    outlineTeal: { background: "transparent", color: "var(--teal)", border: "1.5px solid var(--teal)" },
    ghost:       { background: "transparent", color: "var(--ink-soft)", border: "1px solid transparent" },
    whiteOnTeal: { background: "rgba(255,255,255,.14)", color: "#fff", border: "1.5px solid rgba(255,255,255,.55)" },
    terra:       { background: "var(--terra)", color: "#fff", border: "1px solid transparent" },
  }[variant] || {}

  const hoverFx = {
    primary:     { background: "var(--lime-dark)", transform: "translateY(-1px)" },
    teal:        { background: "var(--teal-dark)", transform: "translateY(-1px)" },
    outline:     { background: "#fff", borderColor: "var(--ink-faint)" },
    outlineTeal: { background: "rgba(67,161,177,.08)" },
    ghost:       { background: "rgba(65,66,66,.06)", color: "var(--ink)" },
    whiteOnTeal: { background: "rgba(255,255,255,.24)" },
    terra:       { background: "#7a4729", transform: "translateY(-1px)" },
  }[variant] || {}

  const [hover, setHover] = useState(false)
  const iconSize = size === "xl" ? 24 : size === "lg" ? 22 : size === "sm" ? 17 : 19

  return (
    <button {...rest} className={"focusable " + (rest.className || "")}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: sizes.gap,
        padding: sizes.padding, fontSize: sizes.fontSize, fontWeight: 600, borderRadius: 999,
        width: full ? "100%" : undefined, minHeight: sizes.h, lineHeight: 1.1,
        transition: "all .2s cubic-bezier(.2,.7,.3,1)", whiteSpace: "nowrap",
        ...variants, ...(hover ? hoverFx : {}), ...style,
      }}>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
      {iconRight && <Icon name={iconRight} size={iconSize} />}
    </button>
  )
}

/* ---------- Card ---------- */
export function Card({ children, style = {}, pad = 22, hover = false, className = "", ...rest }) {
  const [h, setH] = useState(false)
  return (
    <div {...rest} className={className}
      onMouseEnter={e => { setH(true); rest.onMouseEnter?.(e) }}
      onMouseLeave={e => { setH(false); rest.onMouseLeave?.(e) }}
      style={{
        background: "var(--surface)", borderRadius: "var(--radius)", border: "1px solid var(--line)",
        boxShadow: hover && h ? "var(--shadow-lg)" : "var(--shadow-sm)", padding: pad,
        transition: "box-shadow .25s ease, transform .25s ease, border-color .25s ease",
        transform: hover && h ? "translateY(-3px)" : "none",
        borderColor: hover && h ? "var(--line-strong)" : "var(--line)",
        ...style,
      }}>
      {children}
    </div>
  )
}

/* ---------- Eyebrow ---------- */
export function Eyebrow({ children, color = "var(--terra)" }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 9, color, fontWeight: 600, fontSize: 13.5, letterSpacing: ".08em", textTransform: "uppercase" }}>
      <span style={{ width: 22, height: 2, background: color, borderRadius: 2 }} />
      {children}
    </div>
  )
}

/* ---------- Status ---------- */
export const STATUS_COLOR = {
  ok:      { dot: "var(--ok)",      bg: "var(--ok-bg)",      text: "#3c7a26" },
  warn:    { dot: "var(--warn)",    bg: "var(--warn-bg)",    text: "#9a6a12" },
  danger:  { dot: "var(--danger)", bg: "var(--danger-bg)", text: "#9c3322" },
  neutral: { dot: "var(--ink-faint)", bg: "#eee",          text: "var(--ink-soft)" },
}

export function statusLabel(status, t) {
  return { ok: t("common.regular"), warn: t("common.attention"), danger: t("common.irregular") }[status] || ""
}

export function StatusDot({ status, size = 12, pulse = false }) {
  const c = STATUS_COLOR[status] || STATUS_COLOR.neutral
  return (
    <span style={{
      width: size, height: size, borderRadius: "50%", background: c.dot, display: "inline-block", flexShrink: 0,
      boxShadow: `0 0 0 3px ${c.bg}`, animation: pulse && status === "danger" ? "pulseRing 2s infinite" : undefined,
    }} />
  )
}

export function StatusBadge({ status, t, size = "md" }) {
  const c = STATUS_COLOR[status] || STATUS_COLOR.neutral
  const pad = size === "sm" ? "4px 9px 4px 8px" : "6px 13px 6px 10px"
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 7, padding: pad, borderRadius: 999,
      background: c.bg, color: c.text, fontWeight: 600, fontSize: size === "sm" ? 12 : 13.5,
    }}>
      <StatusDot status={status} size={size === "sm" ? 8 : 10} />
      {statusLabel(status, t)}
    </span>
  )
}

/* ---------- Field ---------- */
export function Field({ label, icon, type = "text", value, onChange, placeholder, help, rightSlot, autoFocus, onKeyDown, error }) {
  const [focus, setFocus] = useState(false)
  return (
    <label style={{ display: "block" }}>
      {label && <span style={{ display: "block", fontWeight: 600, fontSize: 14, marginBottom: 8, color: "var(--ink)" }}>{label}</span>}
      <div style={{
        display: "flex", alignItems: "center", gap: 11, padding: "0 16px", height: 56,
        background: "#fff", borderRadius: 14,
        border: `2px solid ${error ? "var(--danger)" : focus ? "var(--teal)" : "var(--line-strong)"}`,
        boxShadow: focus ? "0 0 0 4px rgba(67,161,177,.14)" : "none", transition: "all .18s",
      }}>
        {icon && <Icon name={icon} size={20} stroke={focus ? "var(--teal)" : "var(--ink-faint)"} />}
        <input type={type} value={value} onChange={onChange} placeholder={placeholder} autoFocus={autoFocus} onKeyDown={onKeyDown}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={{ flex: 1, border: "none", outline: "none", background: "transparent", fontSize: 16, fontWeight: 500, color: "var(--ink)", minWidth: 0 }} />
        {rightSlot}
      </div>
      {help && <span style={{ display: "block", fontSize: 12.5, color: "var(--ink-faint)", marginTop: 7 }}>{help}</span>}
    </label>
  )
}

/* ---------- Logo ---------- */
export function Logo({ variant = "navbar", height = 30 }) {
  if (variant === "navbar") {
    return (
      <img src="/logo_navbar.png" alt="Regenera" draggable="false"
        style={{ height, width: "auto", filter: "brightness(0) invert(1)", display: "block" }} />
    )
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: height * 0.32 }}>
      <img src="/flower.png" alt="" draggable="false" style={{ height, width: height, display: "block" }} />
      <span style={{ fontWeight: 700, fontSize: height * 0.78, color: "var(--teal)", letterSpacing: "-.02em", lineHeight: 1 }}>
        Regenera
      </span>
    </div>
  )
}

/* ---------- KpiCard ---------- */
export function KpiCard({ icon, value, label, tone = "teal", sub }) {
  const tones = {
    teal:   { bg: "rgba(67,161,177,.12)",  fg: "var(--teal)" },
    lime:   { bg: "rgba(142,196,36,.16)", fg: "var(--lime-dark)" },
    terra:  { bg: "var(--terra-tint)",    fg: "var(--terra)" },
    danger: { bg: "var(--danger-bg)",     fg: "var(--danger)" },
  }[tone] || { bg: "rgba(67,161,177,.12)", fg: "var(--teal)" }
  return (
    <Card pad={20} style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ width: 50, height: 50, borderRadius: 14, background: tones.bg, display: "grid", placeItems: "center", flexShrink: 0 }}>
        <Icon name={icon} size={25} stroke={tones.fg}/>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 27, fontWeight: 700, lineHeight: 1, letterSpacing: "-.02em" }}>
          {value}<span style={{ fontSize: 14, fontWeight: 600, color: "var(--ink-faint)", marginLeft: 5 }}>{sub}</span>
        </div>
        <div style={{ fontSize: 13.5, color: "var(--ink-soft)", marginTop: 6, fontWeight: 500 }}>{label}</div>
      </div>
    </Card>
  )
}

/* ---------- Toggle switch ---------- */
export function Toggle({ on, color = "var(--teal)" }) {
  return (
    <span style={{ width: 34, height: 19, borderRadius: 999, background: on ? color : "var(--line-strong)", position: "relative", transition: "background .2s", flexShrink: 0 }}>
      <span style={{ position: "absolute", top: 2, left: on ? 17 : 2, width: 15, height: 15, borderRadius: "50%", background: "#fff", transition: "left .2s", boxShadow: "0 1px 2px rgba(0,0,0,.25)" }} />
    </span>
  )
}

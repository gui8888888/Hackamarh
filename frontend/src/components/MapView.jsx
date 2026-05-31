import { useEffect, useRef } from 'react'
import Icon from '../icons'
import { Toggle } from './ui'

const PRAD_FILL = { ok: "#5aa83a", warn: "#d99a2b", danger: "#c4452f", verde: "#5aa83a", amarelo: "#d99a2b", vermelho: "#c4452f" }

// Centro padrão do Tocantins
const TO_CENTER = [-10.25, -48.33]
const TO_ZOOM = 8

function validRing(coords) {
  if (!Array.isArray(coords) || coords.length < 3) return false
  return coords.every(c => Array.isArray(c) && c.length >= 2 && !isNaN(c[0]) && !isNaN(c[1]))
}

// Converte GeoJSON [lng, lat] → Leaflet [lat, lng]
function geoToLeaflet(ring) {
  if (!Array.isArray(ring)) return []
  return ring.map(c => [c[1], c[0]])
}

export default function MapView({ property, geo, layers, setLayers, t }) {
  const elRef = useRef(null)
  const mapRef = useRef(null)
  const lyrRef = useRef({})

  useEffect(() => {
    if (!window.L || !elRef.current || mapRef.current) return
    const L = window.L

    const center = property?.center || TO_CENTER
    const zoom = property?.zoom || TO_ZOOM

    const map = L.map(elRef.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false })
    mapRef.current = map
    map.setView(center, zoom)
    L.control.zoom({ position: "topright" }).addTo(map)
    map.on("click", () => map.scrollWheelZoom.enable())
    map.on("mouseout", () => map.scrollWheelZoom.disable())

    const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 }).addTo(map)
    const light = L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", { maxZoom: 20 })
    lyrRef.current.sat = sat
    lyrRef.current.light = light

    // Polígono do perímetro (suporta geo.boundary [Leaflet] ou geo.perimetro [GeoJSON])
    const boundaryRaw = geo?.boundary || (geo?.perimetro ? geoToLeaflet(geo.perimetro[0] || geo.perimetro) : [])
    if (validRing(boundaryRaw)) {
      lyrRef.current.boundary = L.polygon(boundaryRaw, { color: "#a3de36", weight: 3.5, opacity: 0.95, fill: false })
        .addTo(map).bindTooltip(property?.name || property?.nome || "Imóvel", { className: "regen-tooltip", sticky: true })
    }

    // APP
    const appRaw = geo?.app ? (validRing(geo.app) ? geo.app : geoToLeaflet((geo.app[0] || geo.app))) : []
    if (validRing(appRaw)) {
      lyrRef.current.app = L.polygon(appRaw, { color: "#43a1b1", weight: 2, fillColor: "#43a1b1", fillOpacity: 0.40 })
        .bindTooltip("APP", { className: "regen-tooltip" })
    } else {
      lyrRef.current.app = L.layerGroup()
    }

    // Reserva Legal
    const rlRaw = geo?.rl ? (validRing(geo.rl) ? geo.rl : geoToLeaflet((geo.rl[0] || geo.rl))) : []
    if (validRing(rlRaw)) {
      lyrRef.current.rl = L.polygon(rlRaw, { color: "#2f6b3a", weight: 2, fillColor: "#3c8a4a", fillOpacity: 0.35, dashArray: "6 5" })
        .bindTooltip("Reserva Legal", { className: "regen-tooltip" })
    } else {
      lyrRef.current.rl = L.layerGroup()
    }

    // PRAD areas
    const pradItems = (geo?.prad || []).filter(a => validRing(a.ring) || (a.geom && Array.isArray(a.geom)))
    lyrRef.current.prad = L.layerGroup(pradItems.map(a => {
      const ring = a.ring || geoToLeaflet(a.geom?.[0] || [])
      if (!validRing(ring)) return L.layerGroup()
      const color = PRAD_FILL[a.status] || PRAD_FILL.warn
      return L.polygon(ring, { color, weight: 2.5, fillColor: color, fillOpacity: 0.55 })
        .bindTooltip(`${a.name || a.nome || "PRAD"}<br><b>Recuperação: ${a.recovery ?? "–"}%</b>`, { className: "regen-tooltip" })
    }))

    // Focos de calor
    lyrRef.current.fire = L.layerGroup((geo?.fire || []).map(f => {
      if (!f.pos || !Array.isArray(f.pos)) return L.layerGroup()
      const html = `<div class="fire-pin"><div class="fire-pulse"></div><div class="fire-dot">🔥</div></div>`
      const icon = L.divIcon({ html, className: "fire-divicon", iconSize: [34, 34], iconAnchor: [17, 17] })
      return L.marker(f.pos, { icon }).bindTooltip(`${f.label || "Foco"} · ${f.dist || ""}`, { className: "regen-tooltip" })
    }))

    setTimeout(() => map.invalidateSize(), 200)
    const onR = () => map.invalidateSize()
    window.addEventListener("resize", onR)
    return () => { window.removeEventListener("resize", onR); map.remove(); mapRef.current = null }
  }, [property?.id]) // eslint-disable-line

  useEffect(() => {
    const map = mapRef.current, L2 = lyrRef.current
    if (!map) return
    const set = (layer, on) => {
      if (!layer) return
      if (on) { if (!map.hasLayer(layer)) layer.addTo(map) }
      else { if (map.hasLayer(layer)) map.removeLayer(layer) }
    }
    if (layers.sat) { set(L2.light, false); set(L2.sat, true) } else { set(L2.sat, false); set(L2.light, true) }
    set(L2.app, layers.app)
    set(L2.rl, layers.rl)
    set(L2.prad, layers.prad)
    set(L2.fire, layers.fire)
  }, [layers])

  const toggles = [
    { key: "app",  icon: "droplet",   label: t ? t("prop.layer_app")  : "APP",            color: "#43a1b1" },
    { key: "rl",   icon: "trees",     label: t ? t("prop.layer_rl")   : "Reserva Legal",  color: "#3c8a4a" },
    { key: "prad", icon: "sprout",    label: t ? t("prop.layer_prad") : "PRAD",           color: "var(--terra)" },
    { key: "fire", icon: "flame",     label: t ? t("prop.layer_fire") : "Focos de calor", color: "var(--danger)" },
    { key: "sat",  icon: "satellite", label: t ? t("prop.layer_sat")  : "Satélite",       color: "var(--ink)" },
  ]

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={elRef} style={{ position: "absolute", inset: 0, borderRadius: "var(--radius)", overflow: "hidden" }}/>

      <div style={{ position: "absolute", top: 14, left: 14, zIndex: 500, background: "rgba(255,255,255,.96)", backdropFilter: "blur(6px)", borderRadius: 13, border: "1px solid var(--line)", boxShadow: "var(--shadow)", padding: 10, width: 196 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "2px 4px 9px", color: "var(--ink)", fontWeight: 700, fontSize: 13, borderBottom: "1px solid var(--line)", marginBottom: 7 }}>
          <Icon name="layers" size={16} stroke="var(--terra)"/> {t ? t("prop.layers") : "Camadas"}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {toggles.map(tg => (
            <button key={tg.key} onClick={() => setLayers(s => ({ ...s, [tg.key]: !s[tg.key] }))}
              style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 7px", borderRadius: 8, fontSize: 13, fontWeight: 500, color: "var(--ink)", background: "transparent", transition: "background .15s" }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(65,66,66,.05)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <Icon name={tg.icon} size={16} stroke={tg.color}/>
              <span style={{ flex: 1, textAlign: "left" }}>{tg.label}</span>
              <Toggle on={layers[tg.key]} color={tg.color}/>
            </button>
          ))}
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 14, left: 14, zIndex: 500, background: "rgba(255,255,255,.96)", backdropFilter: "blur(6px)", borderRadius: 12, border: "1px solid var(--line)", boxShadow: "var(--shadow)", padding: "9px 13px", display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: "var(--ink)", textTransform: "uppercase", letterSpacing: ".04em" }}>{t ? t("prop.recovery") : "Recuperação"}</span>
        {[["Alta", "#5aa83a"], ["Média", "#d99a2b"], ["Baixa", "#c4452f"]].map(([label, color]) => (
          <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 500, color: "var(--ink-soft)" }}>
            <span style={{ width: 11, height: 11, borderRadius: 3, background: color, opacity: 0.7, border: `1.5px solid ${color}`}}/> {label}
          </span>
        ))}
      </div>
    </div>
  )
}

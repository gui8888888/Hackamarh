import { useLayoutEffect, useRef, useState } from 'react'

export default function NdviChart({ data, height = 240, threshold = 0.6 }) {
  const wrapRef = useRef(null)
  const [w, setW] = useState(0)
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    const measure = () => { if (wrapRef.current) setW(wrapRef.current.offsetWidth) }
    measure()
    const ro = new ResizeObserver(measure)
    if (wrapRef.current) ro.observe(wrapRef.current)
    const id = setTimeout(measure, 300)
    return () => { ro.disconnect(); clearTimeout(id) }
  }, [])

  if (!data?.length) return <div ref={wrapRef} style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink-faint)", fontSize: 13 }}>Sem dados NDVI</div>
  if (w < 40) return <div ref={wrapRef} style={{ width: "100%", height }}/>

  const padL = 38, padR = 16, padT = 16, padB = 30
  const innerW = Math.max(10, w - padL - padR)
  const innerH = height - padT - padB
  const yMin = 0.2, yMax = 0.85
  const x = i => padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW)
  const y = v => padT + (1 - (v - yMin) / (yMax - yMin)) * innerH

  const pts = data.map((d, i) => [x(i), y(d.value)])

  function smooth(points) {
    if (points.length < 2) return ""
    let d = `M ${points[0][0]} ${points[0][1]}`
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i]
      const p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] || p2
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6
      d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`
    }
    return d
  }

  const linePath = smooth(pts)
  const areaPath = linePath + ` L ${pts[pts.length - 1][0]} ${y(yMin)} L ${pts[0][0]} ${y(yMin)} Z`
  const yticks = [0.2, 0.4, 0.6, 0.8]
  const lineLen = 1600

  function onMove(e) {
    const rect = e.currentTarget.getBoundingClientRect()
    const mx = e.clientX - rect.left
    let best = 0, bd = Infinity
    pts.forEach((p, i) => { const dist = Math.abs(p[0] - mx); if (dist < bd) { bd = dist; best = i } })
    setHover(best)
  }

  return (
    <div ref={wrapRef} style={{ width: "100%", position: "relative" }}>
      <svg width={w} height={height} style={{ display: "block", overflow: "visible" }}>
        <defs>
          <linearGradient id="ndviArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--lime)" stopOpacity="0.30"/>
            <stop offset="100%" stopColor="var(--teal)" stopOpacity="0.02"/>
          </linearGradient>
        </defs>
        {yticks.map(tick => (
          <g key={tick}>
            <line x1={padL} y1={y(tick)} x2={w - padR} y2={y(tick)} stroke="var(--line)" strokeWidth="1" strokeDasharray={tick === threshold ? "0" : "3 4"}/>
            <text x={padL - 9} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="var(--ink-faint)" fontWeight="500">{tick.toFixed(1)}</text>
          </g>
        ))}
        <text x={w - padR} y={y(threshold) - 7} textAnchor="end" fontSize="10.5" fill="var(--ok)" fontWeight="600">meta saudável 0.6</text>
        <path d={areaPath} fill="url(#ndviArea)"/>
        <path d={linePath} fill="none" stroke="var(--teal)" strokeWidth="3" strokeLinecap="round"
          style={{ strokeDasharray: lineLen, strokeDashoffset: 0, animation: "drawLine 1.2s ease forwards", "--len": lineLen }}/>
        {data.map((d, i) => (
          <text key={i} x={x(i)} y={height - 9} textAnchor="middle" fontSize="11"
            fontWeight={i === data.length - 1 ? 700 : 500}
            fill={i === data.length - 1 ? "var(--ink)" : "var(--ink-faint)"}>{d.month}</text>
        ))}
        {pts.map((p, i) => {
          const below = data[i].value < threshold
          const col = below ? "var(--danger)" : "var(--teal)"
          const big = hover === i || i === data.length - 1
          return <circle key={i} cx={p[0]} cy={p[1]} r={big ? 5.5 : 3.5} fill="#fff" stroke={col} strokeWidth={big ? 3 : 2.5}/>
        })}
        {hover != null && <line x1={pts[hover][0]} y1={padT} x2={pts[hover][0]} y2={padT + innerH} stroke="var(--ink-faint)" strokeWidth="1" strokeDasharray="3 3"/>}
        <rect x={0} y={0} width={w} height={height} fill="transparent" onMouseMove={onMove} onMouseLeave={() => setHover(null)}/>
      </svg>
      {hover != null && (
        <div style={{ position: "absolute", left: Math.min(Math.max(pts[hover][0] - 50, 0), w - 100), top: 0, pointerEvents: "none", background: "var(--ink)", color: "#fff", padding: "6px 10px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, boxShadow: "var(--shadow)" }}>
          {data[hover].month} · <span style={{ color: data[hover].value < threshold ? "#ffb3a6" : "#c8ef8a" }}>NDVI {data[hover].value.toFixed(2)}</span>
        </div>
      )}
    </div>
  )
}

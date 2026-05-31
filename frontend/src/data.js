// Regenera — mock data (Tocantins). Realistic fictional data.

const MONTHS_PT = ["Jun","Jul","Ago","Set","Out","Nov","Dez","Jan","Fev","Mar","Abr","Mai"]
const MONTHS_EN = ["Jun","Jul","Aug","Sep","Oct","Nov","Dec","Jan","Feb","Mar","Apr","May"]
const MONTHS_ES = ["Jun","Jul","Ago","Sep","Oct","Nov","Dic","Ene","Feb","Mar","Abr","May"]

const ndviSaoJoao    = [0.58,0.61,0.63,0.66,0.64,0.67,0.69,0.66,0.62,0.57,0.52,0.49]
const ndviBoaEsperanca = [0.61,0.63,0.64,0.66,0.68,0.70,0.71,0.72,0.72,0.73,0.74,0.75]
const ndviSerraAzul  = [0.49,0.47,0.45,0.44,0.42,0.40,0.39,0.37,0.36,0.35,0.33,0.31]

function series(vals, lang="pt") {
  const months = lang === "en" ? MONTHS_EN : lang === "es" ? MONTHS_ES : MONTHS_PT
  return vals.map((v, i) => ({ month: months[i], value: v }))
}

export const PROPERTIES = [
  {
    id: "saojoao",
    name: "Fazenda São João",
    municipality: "Paraíso do Tocantins / TO",
    biome: "Cerrado",
    car: "TO-1716109-A3F2.8C41.0DE9.7B22.1A6F.9C0D.E4B8.2F11",
    status: "warn",
    area: 842,
    pradArea: 96,
    alerts: 2,
    owner: "Guilherme Andrade",
    ndviCurrent: 0.49,
    ndviTrend: -0.13,
    lastUpdate: "28/05/2026",
    center: [-10.1762, -48.8820],
    zoom: 14,
    ndvi: series(ndviSaoJoao),
  },
  {
    id: "boaesperanca",
    name: "Sítio Boa Esperança",
    municipality: "Porto Nacional / TO",
    biome: "Cerrado",
    car: "TO-1718204-7C19.4D80.AA23.1F67.90BC.3E45.D8A1.66F2",
    status: "ok",
    area: 318,
    pradArea: 41,
    alerts: 0,
    owner: "Maria Sales Quinta",
    ndviCurrent: 0.75,
    ndviTrend: 0.06,
    lastUpdate: "28/05/2026",
    center: [-10.7025, -48.4170],
    zoom: 14,
    ndvi: series(ndviBoaEsperanca),
  },
  {
    id: "serraazul",
    name: "Fazenda Serra Azul",
    municipality: "Luzimangues, Porto Nacional / TO",
    biome: "Cerrado / Mata Ciliar",
    car: "TO-1718204-12BD.66A0.E4F9.0C37.88D1.5B2E.A93F.7041",
    status: "danger",
    area: 1240,
    pradArea: 173,
    alerts: 3,
    owner: "Antônio Braga",
    ndviCurrent: 0.31,
    ndviTrend: -0.18,
    lastUpdate: "28/05/2026",
    center: [-10.8520, -48.3050],
    zoom: 13,
    ndvi: series(ndviSerraAzul),
  },
]

export const USER = {
  name: "Guilherme",
  fullName: "Guilherme Andrade",
  initials: "GA",
  doc: "024.815.330-08",
}

export const GEO = {
  saojoao: {
    boundary: [[-10.168,-48.896],[-10.165,-48.870],[-10.183,-48.862],[-10.190,-48.880]],
    app: [[-10.169,-48.892],[-10.170,-48.882],[-10.175,-48.881],[-10.174,-48.891]],
    rl: [[-10.172,-48.889],[-10.172,-48.876],[-10.179,-48.876],[-10.179,-48.889]],
    prad: [
      { id:"p1", name:"Talhão A", status:"warn", recovery:62, area:38, ring:[[-10.174,-48.887],[-10.174,-48.880],[-10.178,-48.880],[-10.178,-48.887]] },
      { id:"p2", name:"Talhão B", status:"danger", recovery:28, area:22, ring:[[-10.180,-48.884],[-10.180,-48.877],[-10.184,-48.877],[-10.184,-48.884]] },
      { id:"p3", name:"Talhão C", status:"ok", recovery:81, area:36, ring:[[-10.171,-48.875],[-10.171,-48.869],[-10.175,-48.869],[-10.175,-48.875]] },
    ],
    fire: [
      { pos:[-10.162,-48.875], label:"Foco AQUA", dist:"1.8 km" },
    ],
  },
  boaesperanca: {
    boundary: [[-10.698,-48.428],[-10.695,-48.408],[-10.710,-48.402],[-10.714,-48.422]],
    app: [[-10.700,-48.424],[-10.700,-48.415],[-10.705,-48.415],[-10.705,-48.424]],
    rl: [[-10.702,-48.420],[-10.702,-48.410],[-10.708,-48.410],[-10.708,-48.420]],
    prad: [
      { id:"p1", name:"APP Ribeirinha", status:"ok", recovery:88, area:41, ring:[[-10.703,-48.418],[-10.703,-48.412],[-10.706,-48.412],[-10.706,-48.418]] },
    ],
    fire: [],
  },
  serraazul: {
    boundary: [[-10.844,-48.320],[-10.840,-48.292],[-10.862,-48.285],[-10.866,-48.314]],
    app: [[-10.846,-48.315],[-10.846,-48.305],[-10.852,-48.305],[-10.852,-48.315]],
    rl: [[-10.850,-48.312],[-10.850,-48.298],[-10.858,-48.298],[-10.858,-48.312]],
    prad: [
      { id:"p1", name:"Área Norte", status:"danger", recovery:18, area:85, ring:[[-10.845,-48.310],[-10.845,-48.300],[-10.850,-48.300],[-10.850,-48.310]] },
      { id:"p2", name:"Área Sul", status:"danger", recovery:22, area:88, ring:[[-10.855,-48.308],[-10.855,-48.298],[-10.860,-48.298],[-10.860,-48.308]] },
    ],
    fire: [
      { pos:[-10.838,-48.298], label:"Foco TERRA-M", dist:"0.9 km" },
      { pos:[-10.835,-48.310], label:"Foco AQUA", dist:"1.4 km" },
    ],
  },
}

export const ALERTS = {
  saojoao: [
    { id:"a1", type:"fire", level:"danger", area:"Talhão B", date:"29/05/2026 14:32" },
    { id:"a2", type:"ndvi", level:"warn", area:"Talhão A", date:"Tendência — Abr/Mai 2026" },
  ],
  serraazul: [
    { id:"b1", type:"fire", level:"danger", area:"Área Norte", date:"29/05/2026 09:15" },
    { id:"b2", type:"fire", level:"danger", area:"Área Sul", date:"29/05/2026 09:15" },
    { id:"b3", type:"deadline", level:"warn", area:"Área Norte", date:"Prazo: Dez 2026 (7 meses)" },
  ],
}

export const TIMELINE = {
  saojoao: [
    { key:"embargo",  date:"Mar 2024", state:"past",    level:"danger" },
    { key:"prad",     date:"Jun 2024", state:"past",    level:"warn"   },
    { key:"recovery", date:"Jan 2025", state:"current", level:"warn"   },
    { key:"meta",     date:"Dez 2026", state:"future",  level:"neutral" },
  ],
  serraazul: [
    { key:"embargo",  date:"Jan 2023", state:"past",    level:"danger" },
    { key:"auto",     date:"Mar 2023", state:"past",    level:"danger" },
    { key:"prad",     date:"Jun 2023", state:"past",    level:"warn"   },
    { key:"recovery", date:"Dez 2023", state:"current", level:"danger" },
    { key:"meta",     date:"Dez 2026", state:"future",  level:"neutral" },
  ],
}

export const LICENSES = {
  saojoao: [
    { name:"Auto de Infração",    status:"warn",    detail:"Em regularização" },
    { name:"PRAD Homologado",     status:"ok",      detail:"Ativo — Jun 2024" },
    { name:"Embargo",             status:"warn",    detail:"Parcialmente cumprido" },
  ],
  boaesperanca: [
    { name:"ASV",                 status:"ok",      detail:"Válida até Dez 2027" },
    { name:"PRAD Homologado",     status:"ok",      detail:"Ativo — Mar 2023" },
  ],
  serraazul: [
    { name:"Auto de Infração",    status:"danger",  detail:"Pendente recurso" },
    { name:"Embargo",             status:"danger",  detail:"Ativo" },
    { name:"PRAD",                status:"warn",    detail:"Em execução" },
  ],
}

export const EVIDENCE = {
  saojoao: [
    { id:"e1", label:"Plantio nativo",     date:"15/04/2026", coord:"-10.1762, -48.884", tone:"#3f7d58", url:null },
    { id:"e2", label:"Cercamento APP",     date:"02/03/2026", coord:"-10.1748, -48.881", tone:"#5a7a3a", url:null },
    { id:"e3", label:"Análise de solo",    date:"10/01/2026", coord:"-10.1780, -48.879", tone:"#7a6040", url:null },
    { id:"e4", label:"Irrigação Talhão A", date:"20/12/2025", coord:"-10.1754, -48.885", tone:"#4a8a70", url:null },
  ],
}

export const NOTIFICATIONS = [
  { id:"n1", type:"fire",     level:"danger", key:"fire_near",  prop:"Fazenda São João",    time:{pt:"Há 2h",en:"2h ago",es:"Hace 2h"},     read:false },
  { id:"n2", type:"ndvi",     level:"warn",   key:"ndvi_drop",  prop:"Fazenda Serra Azul",  time:{pt:"Há 1 dia",en:"1 day ago",es:"Hace 1d"}, read:false },
  { id:"n3", type:"deadline", level:"warn",   key:"deadline",   prop:"Fazenda Serra Azul",  time:{pt:"Há 3 dias",en:"3d ago",es:"Hace 3d"},   read:true  },
  { id:"n4", type:"recovery", level:"ok",     key:"recovery",   prop:"Sítio Boa Esperança", time:{pt:"Há 1 sem",en:"1w ago",es:"Hace 1s"},    read:true  },
]

export const NEW_PROPERTY = {
  id: "fazendaparaiso",
  name: "Fazenda Paraíso",
  municipality: "Palmas / TO",
  biome: "Cerrado",
  car: "TO-1721000-FFAB.1234.5678.9ABC.DEF0.1234.5678.9ABC",
  status: "warn",
  area: 520,
  pradArea: 67,
  alerts: 1,
  owner: "Guilherme Andrade",
  ndviCurrent: 0.44,
  ndviTrend: -0.08,
  lastUpdate: "29/05/2026",
  center: [-10.249, -48.324],
  zoom: 13,
  ndvi: series([0.52,0.50,0.48,0.49,0.46,0.43,0.45,0.44,0.42,0.40,0.43,0.44]),
}

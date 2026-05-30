import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import {
  GeoJSON,
  LayersControl,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  WMSTileLayer,
} from 'react-leaflet'
import L from 'leaflet'
import Semaforo from './Semaforo'
import NdviChart from './NdviChart'

// Corrige ícone padrão do Leaflet com Vite
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const COR_SEMAFORO = {
  verde:    '#22c55e',
  amarelo:  '#eab308',
  vermelho: '#ef4444',
}

const icone_foco = new L.DivIcon({
  html: '<div style="width:10px;height:10px;border-radius:50%;background:#ef4444;border:2px solid #fff;box-shadow:0 0 4px #ef4444"></div>',
  iconSize: [10, 10],
  className: '',
})

export default function MapView({
  perimetro,
  app,
  reservaLegal,
  areasPrad = [],
  focosCalor = [],
  centro = [-10.25, -48.25],
  zoom = 10,
}) {
  const [areaSelecionada, setAreaSelecionada] = useState(null)
  const [ndviDados, setNdviDados] = useState([])

  async function carregarNdvi(areaId) {
    try {
      const resp = await fetch(`/api/v1/prad/${areaId}/ndvi`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
      })
      if (resp.ok) setNdviDados(await resp.json())
    } catch {
      setNdviDados([])
    }
  }

  function onClickArea(area) {
    setAreaSelecionada(area)
    carregarNdvi(area.id)
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <MapContainer center={centro} zoom={zoom} style={{ width: '100%', height: '100%' }}>
        <LayersControl position="topright">

          {/* Camada base */}
          <LayersControl.BaseLayer checked name="OpenStreetMap">
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            />
          </LayersControl.BaseLayer>

          <LayersControl.BaseLayer name="Satélite (Esri)">
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Esri"
            />
          </LayersControl.BaseLayer>

          {/* WMS CAR */}
          <LayersControl.Overlay name="CAR — Imóveis">
            <WMSTileLayer
              url="https://geoserver.car.gov.br/geoserver/sicar/wms"
              layers="sicar:cars_publicos"
              format="image/png"
              transparent
              opacity={0.6}
            />
          </LayersControl.Overlay>

          {/* WMS DETER INPE */}
          <LayersControl.Overlay name="DETER — Alertas INPE">
            <WMSTileLayer
              url="https://terrabrasilis.dpi.inpe.br/geoserver/deter-amz/ows"
              layers="deter-amz:deter_amz"
              format="image/png"
              transparent
              opacity={0.7}
            />
          </LayersControl.Overlay>

          {/* WMS MapBiomas Alerta */}
          <LayersControl.Overlay name="MapBiomas Alerta">
            <WMSTileLayer
              url="https://plataforma.alerta.mapbiomas.org/geoserver/alerta/wms"
              layers="alerta:alertas"
              format="image/png"
              transparent
              opacity={0.7}
            />
          </LayersControl.Overlay>

        </LayersControl>

        {/* Perímetro do imóvel */}
        {perimetro && (
          <GeoJSON
            data={perimetro}
            style={{ color: '#1d4ed8', weight: 2, fillOpacity: 0.05 }}
          />
        )}

        {/* APP */}
        {app && (
          <GeoJSON
            data={app}
            style={{ color: '#059669', weight: 1.5, fillColor: '#059669', fillOpacity: 0.2 }}
          />
        )}

        {/* Reserva Legal */}
        {reservaLegal && (
          <GeoJSON
            data={reservaLegal}
            style={{ color: '#7c3aed', weight: 1.5, fillColor: '#7c3aed', fillOpacity: 0.2 }}
          />
        )}

        {/* Áreas PRAD coloridas por semáforo */}
        {areasPrad.map((feature, i) => {
          const props = feature.properties ?? {}
          const cor = COR_SEMAFORO[props.status_semaforo] ?? '#ef4444'
          return (
            <GeoJSON
              key={props.id ?? i}
              data={feature}
              style={{ color: cor, weight: 2, fillColor: cor, fillOpacity: 0.35 }}
              onEachFeature={(_, layer) => {
                layer.on('click', () => onClickArea(props))
              }}
            />
          )
        })}

        {/* Focos de calor */}
        {focosCalor.map((foco, i) => (
          <Marker
            key={i}
            position={[foco.lat, foco.lon]}
            icon={icone_foco}
          >
            <Popup>
              <strong>Foco de Calor</strong><br />
              {new Date(foco.data_hora).toLocaleString('pt-BR')}<br />
              Satélite: {foco.satelite}
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Painel lateral ao clicar em área PRAD */}
      {areaSelecionada && (
        <div style={{
          position: 'absolute',
          top: 10,
          right: 10,
          width: 320,
          background: '#fff',
          borderRadius: 10,
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
          padding: 16,
          zIndex: 1000,
          maxHeight: 'calc(100% - 20px)',
          overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ fontSize: 15 }}>{areaSelecionada.nome}</strong>
            <button
              onClick={() => setAreaSelecionada(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#6b7280' }}
            >×</button>
          </div>

          <Semaforo status={areaSelecionada.status_semaforo} tamanho="lg" />

          <div style={{ marginTop: 12, fontSize: 13, color: '#4b5563' }}>
            <div>Tipo: <strong>{areaSelecionada.tipo_area?.toUpperCase()}</strong></div>
            {areaSelecionada.ndvi_atual && (
              <div>NDVI atual: <strong>{Number(areaSelecionada.ndvi_atual).toFixed(4)}</strong></div>
            )}
          </div>

          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#374151' }}>
              Histórico NDVI
            </div>
            <NdviChart dados={ndviDados} altura={160} />
          </div>
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import api from '../api/client'
import UploadEvidencia from './UploadEvidencia'

export default function GaleriaEvidencias({ areaId }) {
  const [evidencias, setEvidencias] = useState([])
  const [loading, setLoading] = useState(true)
  const [ampliada, setAmpliada] = useState(null)

  useEffect(() => {
    if (!areaId) return
    api.get(`/prad/${areaId}/evidencias`)
      .then(r => setEvidencias(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [areaId])

  function onNovaEvidencia(ev) {
    setEvidencias(prev => [ev, ...prev])
  }

  if (loading) return <div style={{ color: '#9ca3af', fontSize: 13 }}>Carregando evidências...</div>

  return (
    <div>
      <UploadEvidencia areaId={areaId} onUpload={onNovaEvidencia} />

      {evidencias.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#9ca3af', padding: '20px 0', fontSize: 13 }}>
          Nenhuma foto enviada ainda.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10 }}>
          {evidencias.map(ev => (
            <div
              key={ev.id}
              onClick={() => setAmpliada(ev)}
              style={{ cursor: 'pointer', borderRadius: 8, overflow: 'hidden', border: '1px solid #e5e7eb' }}
            >
              <img
                src={ev.foto_url}
                alt="evidência"
                style={{ width: '100%', height: 100, objectFit: 'cover', display: 'block' }}
                onError={e => { e.target.src = 'https://placehold.co/130x100/e5e7eb/9ca3af?text=Foto' }}
              />
              <div style={{ padding: '4px 6px', fontSize: 11, color: '#6b7280' }}>
                {new Date(ev.data_foto).toLocaleDateString('pt-BR')}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de foto ampliada */}
      {ampliada && (
        <div
          onClick={() => setAmpliada(null)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999,
          }}
        >
          <div style={{ maxWidth: '90vw', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>
            <img
              src={ampliada.foto_url}
              alt="evidência ampliada"
              style={{ maxWidth: '100%', maxHeight: '75vh', borderRadius: 8, display: 'block' }}
              onError={e => { e.target.src = 'https://placehold.co/600x400/e5e7eb/9ca3af?text=Foto' }}
            />
            <div style={{ color: '#fff', padding: '8px 4px', fontSize: 13 }}>
              📍 {Number(ampliada.latitude).toFixed(6)}, {Number(ampliada.longitude).toFixed(6)}
              {ampliada.observacao && <span style={{ marginLeft: 12 }}>— {ampliada.observacao}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

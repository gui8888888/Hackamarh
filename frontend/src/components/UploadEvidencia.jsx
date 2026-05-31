import { useRef, useState } from 'react'
import api from '../api/client'

export default function UploadEvidencia({ areaId, onUpload }) {
  const inputRef = useRef()
  const [preview, setPreview] = useState(null)
  const [arquivo, setArquivo] = useState(null)
  const [observacao, setObservacao] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState(null)

  function onSelecionarFoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setArquivo(file)
    setErro(null)
    const reader = new FileReader()
    reader.onload = ev => setPreview(ev.target.result)
    reader.readAsDataURL(file)
  }

  async function enviar() {
    if (!arquivo) return
    setEnviando(true)
    setErro(null)
    try {
      const form = new FormData()
      form.append('foto', arquivo)
      form.append('observacao', observacao)
      const resp = await api.post(`/prad/${areaId}/evidencias`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setPreview(null)
      setArquivo(null)
      setObservacao('')
      onUpload?.(resp.data)
    } catch (e) {
      setErro(e.response?.data?.detail || 'Erro ao enviar foto.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div style={{ marginBottom: 20 }}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={onSelecionarFoto}
      />

      {!preview ? (
        <button
          onClick={() => inputRef.current?.click()}
          style={{
            width: '100%',
            padding: '24px',
            border: '2px dashed #d1fae5',
            borderRadius: 12,
            background: '#f0fdf4',
            cursor: 'pointer',
            color: '#16a34a',
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          📷 Selecionar foto de campo
        </button>
      ) : (
        <div style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, background: '#fff' }}>
          <img
            src={preview}
            alt="preview"
            style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 8, marginBottom: 12 }}
          />
          <textarea
            value={observacao}
            onChange={e => setObservacao(e.target.value)}
            placeholder="Observação (opcional)"
            rows={2}
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid #d1d5db',
              fontSize: 13,
              resize: 'vertical',
              marginBottom: 10,
              boxSizing: 'border-box',
            }}
          />
          {erro && <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 8 }}>{erro}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={enviar}
              disabled={enviando}
              style={{
                flex: 1,
                padding: '8px 0',
                background: enviando ? '#86efac' : '#16a34a',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 600,
                cursor: enviando ? 'wait' : 'pointer',
                fontSize: 14,
              }}
            >
              {enviando ? 'Enviando...' : 'Enviar foto'}
            </button>
            <button
              onClick={() => { setPreview(null); setArquivo(null) }}
              style={{
                padding: '8px 16px',
                background: 'none',
                border: '1px solid #e5e7eb',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 13,
                color: '#6b7280',
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

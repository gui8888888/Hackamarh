import { useEffect, useState } from 'react'
import api from '../api/client'

export function useImoveis() {
  const [imoveis, setImoveis] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/imoveis')
      .then(r => setImoveis(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  async function vincular(codigoCar) {
    const { data } = await api.post('/imoveis', { codigo_car: codigoCar })
    setImoveis(prev => [...prev, data])
    return data
  }

  return { imoveis, loading, vincular }
}

export function useImovelMapa(imovelId) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!imovelId) { setLoading(false); return }
    api.get(`/imoveis/${imovelId}/mapa`)
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [imovelId])

  return { data, loading }
}

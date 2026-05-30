import { useEffect, useState } from 'react'
import api from '../api/client'

export function useImoveis() {
  const [imoveis, setImoveis] = useState([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    api.get('/imoveis')
      .then(r => setImoveis(r.data))
      .finally(() => setCarregando(false))
  }, [])

  async function vincular(codigoCar) {
    const { data } = await api.post('/imoveis', { codigo_car: codigoCar })
    setImoveis(prev => [...prev, data])
    return data
  }

  return { imoveis, carregando, vincular }
}

export function useImovelMapa(imovelId) {
  const [camadas, setCamadas] = useState(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    if (!imovelId) return
    api.get(`/imoveis/${imovelId}/mapa`)
      .then(r => setCamadas(r.data))
      .finally(() => setCarregando(false))
  }, [imovelId])

  return { camadas, carregando }
}

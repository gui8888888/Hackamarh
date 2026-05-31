import { useEffect, useState } from 'react'
import api from '../api/client'

export function useLicencas(imovelId) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    if (!imovelId) return
    setLoading(true)
    api.get(`/imoveis/${imovelId}/licencas`)
      .then(r => setData(r.data))
      .catch(e => setErro(e))
      .finally(() => setLoading(false))
  }, [imovelId])

  return { data, loading, erro }
}

export function useTimeline(imovelId) {
  const [eventos, setEventos] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!imovelId) return
    api.get(`/imoveis/${imovelId}/timeline`)
      .then(r => setEventos(r.data))
      .catch(() => setEventos([]))
      .finally(() => setLoading(false))
  }, [imovelId])

  return { eventos, loading }
}

import { useCallback, useEffect, useState } from 'react'
import api from '../api/client'

export function useAlertas({ tipo, severidade, apenasNaoLidos } = {}) {
  const [data, setData] = useState({ total: 0, nao_lidos: 0, alertas: [] })
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState(null)

  const carregar = useCallback(async () => {
    try {
      setLoading(true)
      const params = {}
      if (tipo) params.tipo = tipo
      if (severidade) params.severidade = severidade
      if (apenasNaoLidos) params.apenas_nao_lidos = true
      const resp = await api.get('/alertas', { params })
      setData(resp.data)
    } catch (e) {
      setErro(e)
    } finally {
      setLoading(false)
    }
  }, [tipo, severidade, apenasNaoLidos])

  useEffect(() => { carregar() }, [carregar])

  const marcarLido = useCallback(async (alertaId) => {
    await api.patch(`/alertas/${alertaId}/lido`)
    setData(prev => ({
      ...prev,
      nao_lidos: Math.max(0, prev.nao_lidos - 1),
      alertas: prev.alertas.map(a =>
        a.id === alertaId ? { ...a, lido: true } : a
      ),
    }))
  }, [])

  return { ...data, loading, erro, recarregar: carregar, marcarLido }
}

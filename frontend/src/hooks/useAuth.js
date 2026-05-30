import { useState } from 'react'
import api from '../api/client'

export function useAuth() {
  const [usuario, setUsuario] = useState(() => {
    const raw = localStorage.getItem('usuario')
    return raw ? JSON.parse(raw) : null
  })

  async function login(email, senha) {
    const { data } = await api.post('/auth/login', { email, senha })
    localStorage.setItem('access_token', data.access_token)
    localStorage.setItem('refresh_token', data.refresh_token)
    const { data: me } = await api.get('/auth/me')
    localStorage.setItem('usuario', JSON.stringify(me))
    setUsuario(me)
    return me
  }

  async function cadastro(payload) {
    const { data } = await api.post('/auth/cadastro', payload)
    return data
  }

  function logout() {
    localStorage.clear()
    setUsuario(null)
  }

  const autenticado = !!localStorage.getItem('access_token')

  return { usuario, autenticado, login, cadastro, logout }
}

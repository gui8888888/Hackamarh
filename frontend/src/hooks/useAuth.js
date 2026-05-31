import { useState } from 'react'
import api from '../api/client'

export function useAuth() {
  const [usuario, setUsuario] = useState(() => {
    try {
      const raw = localStorage.getItem('usuario')
      return raw ? JSON.parse(raw) : null
    } catch { return null }
  })

  async function login(cpfCnpj, senha) {
    // A API espera email — tentamos login com o campo email usando o cpf/cnpj como identificador
    // O backend aceita email no campo login; o usuário pode ter cadastrado com email
    const { data } = await api.post('/auth/login', { email: cpfCnpj, senha })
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
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('usuario')
    setUsuario(null)
  }

  const autenticado = !!localStorage.getItem('access_token')

  return { usuario, autenticado, login, cadastro, logout }
}

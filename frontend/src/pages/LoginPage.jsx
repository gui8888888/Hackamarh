import { useState } from 'react'
import Icon from '../icons'
import { Btn, Field } from '../components/ui'
import api from '../api/client'

export default function LoginPage({ t, onClose, onSuccess }) {
  const [mode, setMode] = useState("login") // login | cadastro
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // Cadastro fields
  const [nome, setNome] = useState("")
  const [cpf, setCpf] = useState("")
  const [telefone, setTelefone] = useState("")

  const close = onClose || (() => {})
  const success = onSuccess || (() => {})

  function maskCpfCnpj(v) {
    const d = v.replace(/\D/g, "").slice(0, 14)
    if (d.length <= 11)
      return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2")
    return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d{1,2})$/, "$1-$2")
  }

  async function login() {
    if (!email.trim() || !senha) { setError("Preencha e-mail e senha."); return }
    setLoading(true); setError("")
    try {
      const resp = await api.post("/auth/login", { email: email.trim(), senha })
      localStorage.setItem("access_token", resp.data.access_token)
      localStorage.setItem("refresh_token", resp.data.refresh_token)
      const me = await api.get("/auth/me")
      localStorage.setItem("usuario", JSON.stringify(me.data))
      success()
    } catch (e) {
      const detail = e.response?.data?.detail || ""
      setError(detail === "Credenciais inválidas" ? "E-mail ou senha incorretos." : "Erro ao entrar. Tente novamente.")
    } finally {
      setLoading(false)
    }
  }

  async function cadastro() {
    if (!nome.trim() || !email.trim() || !cpf.trim() || !senha) { setError("Preencha todos os campos obrigatórios."); return }
    setLoading(true); setError("")
    try {
      await api.post("/auth/cadastro", { nome: nome.trim(), email: email.trim(), cpf_cnpj: cpf, senha, telefone: telefone || null })
      // Login automático após cadastro
      const resp = await api.post("/auth/login", { email: email.trim(), senha })
      localStorage.setItem("access_token", resp.data.access_token)
      localStorage.setItem("refresh_token", resp.data.refresh_token)
      const me = await api.get("/auth/me")
      localStorage.setItem("usuario", JSON.stringify(me.data))
      success()
    } catch (e) {
      const detail = e.response?.data?.detail || ""
      if (detail.includes("E-mail")) setError("Este e-mail já está cadastrado.")
      else if (detail.includes("CPF")) setError("Este CPF/CNPJ já está cadastrado.")
      else if (detail.includes("dígitos")) setError("CPF deve ter 11 dígitos ou CNPJ 14 dígitos.")
      else setError(detail || "Erro ao criar conta. Tente novamente.")
    } finally {
      setLoading(false)
    }
  }

  function demo() {
    localStorage.setItem("access_token", "demo-token")
    localStorage.setItem("usuario", JSON.stringify({ nome: "Visitante", email: "demo@regenera.to" }))
    success()
  }

  return (
    <div onMouseDown={close}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(43,52,52,.55)", backdropFilter: "blur(5px)", display: "grid", placeItems: "center", padding: 18, overflowY: "auto" }}
      className="anim-fade-in">
      <div onMouseDown={e => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 460, background: "#fff", borderRadius: 24, boxShadow: "var(--shadow-lg)", overflow: "hidden", animation: "scaleIn .35s cubic-bezier(.2,.8,.3,1) both" }}>

        {/* Header */}
        <div style={{ position: "relative", background: "var(--bg)", padding: "32px 32px 26px", textAlign: "center", borderBottom: "1px solid var(--line)" }}>
          <button onClick={close} aria-label="Fechar" className="focusable"
            style={{ position: "absolute", top: 16, right: 16, width: 38, height: 38, borderRadius: "50%", display: "grid", placeItems: "center", background: "#fff", border: "1px solid var(--line)", color: "var(--ink-soft)" }}>
            <Icon name="x" size={19}/>
          </button>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}>
            <img src="/flower.png" alt="Regenera" style={{ width: 64, height: 64 }}/>
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "var(--teal)", letterSpacing: "-.02em" }}>Regenera</div>
        </div>

        <div style={{ padding: "28px 32px 32px" }}>
          {/* Tabs */}
          <div style={{ display: "flex", background: "var(--bg)", borderRadius: 12, padding: 4, marginBottom: 24, gap: 4 }}>
            {[["login", t("auth.title") || "Entrar"], ["cadastro", t("auth.register") || "Criar conta"]].map(([k, l]) => (
              <button key={k} onClick={() => { setMode(k); setError("") }}
                style={{ flex: 1, padding: "9px 0", borderRadius: 9, fontSize: 14, fontWeight: 700, transition: "all .16s", background: mode === k ? "#fff" : "transparent", color: mode === k ? "var(--teal)" : "var(--ink-soft)", boxShadow: mode === k ? "var(--shadow-sm)" : "none" }}>
                {l}
              </button>
            ))}
          </div>

          {error && (
            <div style={{ color: "var(--danger)", fontSize: 13.5, marginBottom: 16, padding: "10px 14px", borderRadius: 10, background: "var(--danger-bg)", display: "flex", alignItems: "center", gap: 8 }}>
              <Icon name="alertTriangle" size={16} stroke="var(--danger)"/> {error}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {mode === "cadastro" && (
              <Field label="Nome completo" icon="user" value={nome} onChange={e => setNome(e.target.value)} placeholder="Seu nome completo" autoFocus/>
            )}
            <Field label="E-mail" icon="mail" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com"
              onKeyDown={e => e.key === "Enter" && mode === "login" && login()}/>
            {mode === "cadastro" && (
              <Field label="CPF ou CNPJ" icon="fileCheck" value={cpf} onChange={e => setCpf(maskCpfCnpj(e.target.value))} placeholder="000.000.000-00"/>
            )}
            <Field label={t("auth.pass_label") || "Senha"} icon="lock" type={show ? "text" : "password"} value={senha} onChange={e => setSenha(e.target.value)}
              placeholder={mode === "cadastro" ? "Mínimo 6 caracteres" : t("auth.pass_ph") || "Sua senha"}
              onKeyDown={e => e.key === "Enter" && (mode === "login" ? login() : cadastro())}
              rightSlot={<button onClick={() => setShow(s => !s)} className="focusable" style={{ display: "grid", placeItems: "center", padding: 4 }}><Icon name={show ? "eyeOff" : "eye"} size={19} stroke="var(--ink-faint)"/></button>}/>
            {mode === "cadastro" && (
              <Field label="Telefone (opcional)" icon="phone" value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(63) 99999-9999"/>
            )}
          </div>

          <Btn variant="primary" size="lg" full onClick={mode === "login" ? login : cadastro} disabled={loading}
            icon={loading ? undefined : "arrowRight"} style={{ flexDirection: "row-reverse", marginTop: 20 }}>
            {loading
              ? <><Icon name="clock" size={20} className="spin"/> {mode === "login" ? (t("auth.entering") || "Entrando…") : "Criando conta…"}</>
              : mode === "login" ? (t("auth.enter") || "Entrar") : "Criar conta"}
          </Btn>

          {mode === "login" && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "18px 0", color: "var(--ink-faint)", fontSize: 13 }}>
                <span style={{ flex: 1, height: 1, background: "var(--line)" }}/>{t("auth.or") || "ou"}<span style={{ flex: 1, height: 1, background: "var(--line)" }}/>
              </div>
              <Btn variant="outline" size="md" full icon="sparkle" onClick={demo}>{t("auth.demo") || "Entrar como visitante"}</Btn>
            </>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 20, color: "var(--ink-faint)", fontSize: 12.5 }}>
            <Icon name="lock" size={14} stroke="var(--ink-faint)"/> {t("auth.secure") || "Conexão segura · LGPD"}
          </div>
        </div>
      </div>
    </div>
  )
}

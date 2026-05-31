import { useState } from 'react'
import { makeT } from './i18n'
import { PROPERTIES } from './data'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import Dashboard from './pages/Dashboard'
import PropriedadePage from './pages/PropriedadePage'
import TransparenciaPage from './pages/TransparenciaPage'

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem("regen_lang") || "pt")
  const [route, setRoute] = useState("home") // home | login | dash | property | transparencia
  const [auth, setAuth] = useState(() => !!localStorage.getItem("access_token"))
  const [showAuth, setShowAuth] = useState(false)
  const [activeProp, setActiveProp] = useState(null)
  const [properties, setProperties] = useState(PROPERTIES)

  const t = makeT(lang)

  function handleSetLang(l) {
    setLang(l)
    localStorage.setItem("regen_lang", l)
  }

  function requestLogin() {
    setShowAuth(true)
  }

  function goHome() {
    if (isAuth) setRoute("dash")
    else setRoute("home")
  }

  function handleLogout() {
    setAuth(false)
    setRoute("home")
    window.scrollTo(0, 0)
  }

  function openProperty(p) {
    setActiveProp(p)
    setRoute("property")
    window.scrollTo(0, 0)
  }

  // Check auth on every render (in case localStorage changed)
  const isAuth = auth || !!localStorage.getItem("access_token")

  return (
    <div style={{ minHeight: "100vh" }}>
      {route === "home" && !isAuth && (
        <HomePage lang={lang} setLang={handleSetLang} t={t} onLogin={requestLogin} onGoHome={goHome} onLogout={handleLogout}
          onTransparencia={() => setRoute("transparencia")}/>
      )}

      {(route === "home" && isAuth) && (
        <Dashboard
          t={t} lang={lang} setLang={handleSetLang}
          properties={properties}
          setProperties={setProperties}
          onOpen={openProperty}
          onGoHome={goHome} onLogout={handleLogout}
          onTransparencia={() => setRoute("transparencia")}
        />
      )}

      {route === "dash" && (
        <Dashboard
          t={t} lang={lang} setLang={handleSetLang}
          properties={properties}
          setProperties={setProperties}
          onOpen={openProperty}
          onGoHome={goHome} onLogout={handleLogout}
          onTransparencia={() => setRoute("transparencia")}
        />
      )}

      {route === "property" && activeProp && (
        <PropriedadePage
          t={t} lang={lang} setLang={handleSetLang}
          propertyFromState={activeProp}
          onBack={() => { setRoute("dash"); window.scrollTo(0, 0) }}
          onGoHome={goHome} onLogout={handleLogout}
          onTransparencia={() => setRoute("transparencia")}
        />
      )}

      {route === "transparencia" && (
        <TransparenciaPage
          lang={lang} setLang={handleSetLang} t={t}
          onLogin={requestLogin}
          onGoHome={goHome} onLogout={handleLogout}
        />
      )}

      {/* Auth modal overlay */}
      {(showAuth || route === "login") && (
        <div style={{ position: "fixed", inset: 0, zIndex: 900 }}>
          <LoginPage t={t} onClose={() => {
            setShowAuth(false)
            if (route === "login") setRoute("home")
          }} onSuccess={() => {
            setAuth(true)
            setShowAuth(false)
            setRoute("dash")
            window.scrollTo(0, 0)
          }}/>
        </div>
      )}
    </div>
  )
}

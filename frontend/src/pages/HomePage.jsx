import Navbar from '../components/Navbar'
import { Btn, Card, Eyebrow } from '../components/ui'
import Icon from '../icons'

function PlotPreview() {
  return (
    <div style={{ position: "relative", width: "100%", aspectRatio: "5/4.4", borderRadius: 22, overflow: "hidden", boxShadow: "var(--shadow-lg)", border: "6px solid #fff" }}>
      
      {/* Mapa tela inicial */}
      <img 
        src="/mapa_home.png" 
        alt="Preview do lote" 
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} 
      />

      {/* Tag de status "Em recuperação" */}
      <div style={{ position: "absolute", right: 16, top: 16, background: "rgba(255,255,255,.97)", backdropFilter: "blur(8px)", borderRadius: 999, padding: "7px 13px 7px 10px", boxShadow: "var(--shadow)", display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, color: "#9a6a12" }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--warn)", boxShadow: "0 0 0 3px var(--warn-bg)" }}/> Em recuperação
      </div>
    </div>
  )
}

export default function HomePage({ lang, setLang, t, onLogin, onGoHome, onLogout, onTransparencia }) {
  function scrollToComo() {
    const el = document.getElementById("como")
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const pillars = [
    { icon: "leaf", k: "p1" }, { icon: "flame", k: "p2" }, { icon: "shield", k: "p3" },
  ]
  const steps = [
    { n: "1", k: "how1", icon: "fileCheck" }, { n: "2", k: "how2", icon: "map" }, { n: "3", k: "how3", icon: "bell" },
  ]
  const stats = [
    { v: "1.380", l: t("home.stat_areas") }, { v: "139", l: t("home.stat_munic") }, { v: "5 dias", l: t("home.stat_revisit") },
  ]

  return (
    <div style={{ background: "var(--bg)" }}>
      <Navbar mode="public" lang={lang} setLang={setLang} t={t} onLogin={onLogin} onGoHome={onGoHome} onLogout={onLogout}/>

      {/* HERO */}
      <section style={{ position: "relative", overflow: "hidden" }}>
        <img src="/flower.png" alt="" aria-hidden="true" style={{ position: "absolute", right: "-160px", top: "-120px", width: 560, opacity: 0.05, filter: "grayscale(1)", pointerEvents: "none" }}/>
        <div className="hero-grid" style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(40px,7vw,84px) clamp(16px,4vw,32px) clamp(40px,6vw,72px)", display: "grid", gridTemplateColumns: "minmax(0,1.05fr) minmax(0,.95fr)", gap: "clamp(32px,5vw,72px)", alignItems: "center" }}>
          <div className="anim-fade-up">
            <Eyebrow>{t("home.eyebrow")}</Eyebrow>
            <h1 style={{ fontSize: "clamp(34px,4.6vw,58px)", lineHeight: 1.04, margin: "20px 0 0", letterSpacing: "-.02em" }}>
              {t("home.title_a")}{" "}
              <span style={{ position: "relative", color: "var(--teal)", whiteSpace: "nowrap" }}>
                {t("home.title_b")}
                <svg viewBox="0 0 300 12" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: "-6px", width: "100%", height: 10 }}>
                  <path d="M2,8 C80,2 220,2 298,7" stroke="var(--lime)" strokeWidth="4" fill="none" strokeLinecap="round"/>
                </svg>
              </span>
            </h1>
            <p style={{ fontSize: "clamp(16px,1.5vw,19px)", color: "var(--ink-soft)", margin: "28px 0 0", maxWidth: 520, lineHeight: 1.55 }}>{t("home.subtitle")}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 34 }}>
              <Btn variant="primary" size="xl" icon="arrowRight" onClick={onLogin} style={{ flexDirection: "row-reverse" }}>{t("home.cta")}</Btn>
              <Btn variant="outlineTeal" size="xl" onClick={scrollToComo}>{t("home.cta_secondary")}</Btn>
              <Btn variant="outlineTeal" size="xl" icon="globe" onClick={onTransparencia}>Portal da Transparência</Btn>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 30, color: "var(--ink-faint)", fontSize: 13.5, fontWeight: 500 }}>
              <Icon name="satellite" size={17} stroke="var(--terra)"/> {t("home.trust")}
            </div>
          </div>
          <div className="anim-fade-up" style={{ animationDelay: ".12s" }}><PlotPreview/></div>
        </div>

        {/* Stats strip */}
        <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "0 clamp(16px,4vw,32px)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 1, background: "var(--line)", borderRadius: "var(--radius)", overflow: "hidden", border: "1px solid var(--line)" }}>
            {stats.map((s, i) => (
              <div key={i} style={{ background: "var(--surface)", padding: "22px clamp(12px,2vw,28px)", textAlign: "center" }}>
                <div style={{ fontSize: "clamp(26px,3vw,38px)", fontWeight: 700, color: "var(--teal)", letterSpacing: "-.02em" }}>{s.v}</div>
                <div style={{ fontSize: 13.5, color: "var(--ink-soft)", marginTop: 4, fontWeight: 500 }}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PILLARS */}
      <section style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(56px,8vw,96px) clamp(16px,4vw,32px)" }}>
        <div style={{ textAlign: "center", maxWidth: 660, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "center" }}><Eyebrow>{t("home.pillars_eyebrow")}</Eyebrow></div>
          <h2 style={{ fontSize: "clamp(26px,3.4vw,42px)", margin: "18px 0 0", lineHeight: 1.1 }}>{t("home.pillars_title")}</h2>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 22, marginTop: 48 }}>
          {pillars.map((p, i) => (
            <Card key={p.k} hover pad={30} className="anim-fade-up" style={{ animationDelay: `${i * 0.08}s` }}>
              <div style={{ width: 58, height: 58, borderRadius: 16, background: "var(--terra-tint)", display: "grid", placeItems: "center", marginBottom: 20 }}>
                <Icon name={p.icon} size={28} stroke="var(--terra)"/>
              </div>
              <h3 style={{ fontSize: 21, marginBottom: 10 }}>{t("home." + p.k + "_title")}</h3>
              <p style={{ color: "var(--ink-soft)", fontSize: 15.5, lineHeight: 1.55 }}>{t("home." + p.k + "_desc")}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="como" style={{ background: "#fff", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
        <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(56px,8vw,96px) clamp(16px,4vw,32px)" }}>
          <div style={{ textAlign: "center", maxWidth: 660, margin: "0 auto 52px" }}>
            <div style={{ display: "flex", justifyContent: "center" }}><Eyebrow color="var(--teal)">{t("home.how_eyebrow")}</Eyebrow></div>
            <h2 style={{ fontSize: "clamp(26px,3.4vw,42px)", margin: "18px 0 0" }}>{t("home.how_title")}</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 28 }}>
            {steps.map(s => (
              <div key={s.k} style={{ textAlign: "center", padding: "0 8px" }}>
                <div style={{ position: "relative", width: 76, height: 76, margin: "0 auto 22px" }}>
                  <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--bg)", border: "2px solid var(--line)" }}/>
                  <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><Icon name={s.icon} size={30} stroke="var(--teal)"/></div>
                  <span style={{ position: "absolute", top: -6, right: -6, width: 28, height: 28, borderRadius: "50%", background: "var(--lime)", color: "#23420a", fontWeight: 700, fontSize: 15, display: "grid", placeItems: "center", border: "3px solid #fff" }}>{s.n}</span>
                </div>
                <h3 style={{ fontSize: 19, marginBottom: 9 }}>{t("home." + s.k)}</h3>
                <p style={{ color: "var(--ink-soft)", fontSize: 15, lineHeight: 1.55, maxWidth: 300, margin: "0 auto" }}>{t("home." + s.k + "d")}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BAND */}
      <section style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "clamp(40px,7vw,80px) clamp(16px,4vw,32px)" }}>
        <div style={{ position: "relative", overflow: "hidden", background: "linear-gradient(120deg,var(--teal),var(--teal-darker))", borderRadius: "var(--radius-lg)", padding: "clamp(36px,5vw,64px)", textAlign: "center", boxShadow: "var(--shadow-lg)" }}>
          <img src="/flower.png" alt="" aria-hidden="true" style={{ position: "absolute", left: -60, bottom: -80, width: 320, opacity: 0.12, filter: "brightness(0) invert(1)" }}/>
          <div style={{ position: "relative" }}>
            <h2 style={{ color: "#fff", fontSize: "clamp(24px,3.2vw,40px)", maxWidth: 720, margin: "0 auto" }}>{t("home.cta_band_title")}</h2>
            <p style={{ color: "rgba(255,255,255,.85)", fontSize: "clamp(15px,1.6vw,18px)", margin: "16px auto 30px", maxWidth: 560 }}>{t("home.cta_band_sub")}</p>
            <Btn variant="primary" size="xl" icon="arrowRight" onClick={onLogin} style={{ flexDirection: "row-reverse" }}>{t("home.cta")}</Btn>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ background: "var(--ink)", color: "rgba(255,255,255,.7)" }}>
        <div style={{ maxWidth: "var(--maxw)", margin: "0 auto", padding: "44px clamp(16px,4vw,32px)", display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <img src="/logo_navbar.png" alt="Regenera" style={{ height: 28, filter: "brightness(0) invert(1)", opacity: 0.9 }}/>
            <p style={{ fontSize: 13.5, marginTop: 14, maxWidth: 460, lineHeight: 1.5 }}>{t("home.footer_tag")}</p>
          </div>
          <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.5)", fontWeight: 500, textAlign: "right" }}>{t("home.footer_edital")}</div>
        </div>
      </footer>
    </div>
  )
}
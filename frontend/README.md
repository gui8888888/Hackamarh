# Regenera — Frontend

SPA React para monitoramento de áreas degradadas. Interface do proprietário rural e portal público de transparência.

---

## Sobre o desenvolvimento com IA

O frontend deste projeto foi desenvolvido em formato de hackathon intenso (2 dias) com **Claude Code (Anthropic)** atuando como motor de geração e aceleração do desenvolvimento.

O fluxo adotado foi colaborativo: o desenvolvedor definia a funcionalidade, a arquitetura e as decisões de produto — a IA gerou, iterou e corrigiu o código em tempo real, eliminando o custo de escrever boilerplate, depurar problemas de stacking context CSS, serializar geometrias GeoJSON e integrar APIs governamentais com comportamentos não documentados (SICAR, IBAMA, INPE).

Isso permitiu entregar em 2 dias o equivalente a semanas de desenvolvimento solo:
- Design system completo com variáveis CSS e componentes reutilizáveis
- Integração com Leaflet (mapa interativo com polígonos, WMS, semáforo NDVI)
- Portal de transparência pública com dados reais do SICAR, IBAMA e INPE
- Diagnóstico e correção de problemas complexos como stacking context (dropdowns atrás do mapa), race condition no mount do Leaflet com dados assíncronos, e serialização WKB→GeoJSON no backend

A IA não substituiu o desenvolvedor — ela acelerou a execução das decisões que ele tomou.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | React 19 + Vite 8 |
| Mapa | Leaflet 1.9 (carregado via CDN no `index.html`) |
| Gráficos | Recharts 3 |
| HTTP | Axios |
| Estilo | CSS-in-JS inline + variáveis CSS globais |

> **Sem React Router.** A navegação é feita via estado (`route`) em `App.jsx`. Cada tela é um componente condicional.

---

## Pré-requisitos

- Node.js 18+ e npm 9+
- Backend rodando em `http://localhost:8001` (ver `backend/README.md`)

---

## Instalação e desenvolvimento

```bash
cd frontend

# Instale as dependências
npm install

# Inicie o servidor de desenvolvimento
npm run dev
```

O frontend estará em `http://localhost:5173`.

O Vite tem um proxy configurado em `vite.config.js`:
todas as chamadas para `/api` são redirecionadas para `http://localhost:8001`.
Não é necessário configurar CORS ou URL do backend no frontend.

---

## Rodando com Docker

Na raiz do monorepo:

```bash
docker compose up frontend
```

O hot-reload funciona normalmente via volume montado.

---

## Build de produção

```bash
npm run build
# Gera os arquivos em dist/

npm run preview  # serve o build localmente
```

---

## Variáveis de ambiente

O frontend não usa `.env` próprio. Toda comunicação com o backend passa pelo proxy do Vite. Se precisar apontar para outro backend em produção, edite `vite.config.js`:

```js
proxy: {
  '/api': {
    target: 'http://SEU_BACKEND:8001',
    changeOrigin: true,
  }
}
```

---

## Estrutura

```
frontend/src/
├── App.jsx                  # Roteamento via estado (route), contexto de autenticação
├── main.jsx                 # Entry point React
├── i18n.js                  # Dicionário PT/EN/ES + função makeT()
├── api/
│   └── client.js            # Axios com interceptor JWT (auto-refresh)
├── hooks/
│   └── useAuth.js           # Estado de autenticação global
├── icons/
│   └── index.jsx            # Biblioteca de ícones SVG inline
├── pages/
│   ├── HomePage.jsx         # Landing page pública
│   ├── Dashboard.jsx        # Lista de propriedades do usuário
│   ├── PropriedadePage.jsx  # Detalhe da propriedade (mapa, NDVI, alertas, licenças)
│   └── TransparenciaPage.jsx # Portal público — KPIs SICAR/IBAMA/INPE
└── components/
    ├── ui.jsx               # Componentes base: Btn, Logo, Badge, Semaforo
    ├── Navbar.jsx           # Navbar com dropdowns via ReactDOM.createPortal
    ├── MapView.jsx          # Leaflet wrapper (perímetro, APP, RL, PRAD)
    └── NdviChart.jsx        # Gráfico de linha NDVI (Recharts)
```

---

## Navegação (roteamento)

`App.jsx` controla a tela ativa via `const [route, setRoute] = useState("home")`.

| `route` | Tela |
|---|---|
| `"home"` | Landing page |
| `"dashboard"` | Painel do usuário (requer login) |
| `"propriedade"` | Detalhe da propriedade |
| `"transparencia"` | Portal público |

---

## Autenticação

- `useAuth` armazena `access_token` e `refresh_token` no `localStorage`.
- O interceptor em `api/client.js` injeta `Authorization: Bearer` em todas as requisições e faz refresh automático ao receber 401.
- Logout limpa o localStorage e redireciona para `"home"`.

---

## Mapa (Leaflet)

O Leaflet é carregado via CDN no `index.html` (não como pacote npm) e acessado via `window.L`. Isso evita conflitos de build e problemas de SSR.

`MapView.jsx` recebe a prop `geo` com a estrutura:

```js
geo = {
  perimetro: [[lon, lat], ...],       // anel externo do MultiPolygon
  app: [[lon, lat], ...],             // APP (pode ser null)
  rl: [[lon, lat], ...],              // Reserva Legal (pode ser null)
  prad: [
    { id, nome, status_semaforo, geom: [[lon, lat], ...] },
    ...
  ],
}
```

> O MapView inicializa com os dados do momento do mount. Use a prop `key` dinâmica para forçar remount quando os dados assíncronos chegarem:
> ```jsx
> <MapView key={`${imovelId}-${perimeterRings.length}`} geo={geo} .../>
> ```
> Já implementado em `PropriedadePage.jsx`.

---

## Internacionalização (i18n)

```js
import { makeT, langs } from '../i18n'

const t = makeT('pt')   // 'pt' | 'en' | 'es'
t('nav.login')          // → "Entrar"
```

`langs` é um array de objetos `{ code, label }` usado pelo seletor de idioma na Navbar.

---

## Dropdowns da Navbar

Os dropdowns (idioma, notificações, menu do usuário) são renderizados via `ReactDOM.createPortal` no `document.body`. Isso é necessário porque `<header position:sticky + z-index>` cria um stacking context que faz elementos `position:absolute` ficarem atrás do mapa Leaflet.

Para adicionar novos dropdowns, use o componente `DropdownPortal` já existente em `Navbar.jsx`.

---

## Componentes de UI (`components/ui.jsx`)

| Componente | Props principais | Uso |
|---|---|---|
| `Btn` | `variant`, `size`, `icon`, `loading` | Botões padrão |
| `Logo` | `variant` (`navbar` \| `default`), `height` | Logo Regenera |
| `Badge` | `color`, `children` | Etiquetas coloridas |
| `Semaforo` | `status` (`verde` \| `amarelo` \| `vermelho`) | Indicador de status NDVI |

---

## Variáveis CSS globais

| Variável | Uso |
|---|---|
| `--teal` | Verde-petróleo (cor primária) |
| `--lime` | Verde-limão (destaques) |
| `--terra` | Laranja-terra (alertas/badges) |
| `--ink` | Texto principal |
| `--ink-soft` | Texto secundário |
| `--ink-faint` | Texto desabilitado |
| `--line` | Bordas e divisores |
| `--bg` | Fundo da aplicação |
| `--shadow` | Box-shadow padrão |
| `--nav-h` | Altura da navbar |
| `--maxw` | Largura máxima do conteúdo |

---

## Problemas comuns

**Mapa não renderiza / fica cinza**
O container do Leaflet precisa de altura explícita (`height: Xpx` ou `position: absolute; inset: 0`).

**Propriedade nova sem polígono no mapa**
O `MapView` inicializa com os dados do mount. Se `geo` chegar assíncrono depois, o mapa fica vazio. Corrija passando `key` dinâmico que muda quando os dados chegam (já feito em `PropriedadePage.jsx`).

**Dropdown aparecendo atrás do mapa**
Não use `position: absolute` em dropdowns dentro de `position: sticky`. Use o `DropdownPortal` da Navbar.

**CORS em desenvolvimento**
O proxy do Vite resolve automaticamente. Se aparecer erro de CORS, verifique se o backend está na porta `8001` e se `vite.config.js` está correto.

**`window.L` undefined**
O Leaflet é carregado via CDN no `index.html`. Se o script não carregou (sem internet, CDN fora), `window.L` é undefined. Verifique o `<script>` no `index.html`.

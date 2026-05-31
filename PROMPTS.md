# Prompts Utilizados — HACKAMARH

Registro dos principais momentos onde a IA foi consultada para resolver dificuldades técnicas reais durante o desenvolvimento.

---

## Sprint 3 — Áreas PRAD + NDVI

**Problema: Como obter dados NDVI reais sem Google Earth Engine**

**Contexto:**
Durante a implementação do serviço de cálculo NDVI (`ndvi_service.py`), identificamos que o GEE exige conta aprovada manualmente, o que inviabilizaria a entrega no prazo do hackathon. Precisávamos de uma alternativa gratuita e funcional para calcular NDVI real a partir do polígono de cada área PRAD.

**Prompt usado:**
> "se a gente quisesse algo mais completo, temos outra opção gratuita?"

**Opções levantadas pela IA:**

| Opção | Resolução | Cobertura | Conta necessária | Complexidade |
|---|---|---|---|---|
| WTSS / MODIS (Brazil Data Cube - INPE) | 250m | Por ponto (centróide) | Não | Baixa |
| Microsoft Planetary Computer (Sentinel-2) | 10m | Polígono inteiro | Não | Média |
| Google Earth Engine | 10m | Polígono inteiro | Sim (aprovação manual) | Média |

**Decisão tomada:**
Microsoft Planetary Computer — acesso público via STAC sem conta, imagens Sentinel-2 reais com resolução de 10m, cobre o polígono inteiro da área PRAD. O cálculo roda de forma assíncrona via Celery, então o usuário não espera durante a demo.

**Solução aplicada:**
- `ndvi_service.py`: busca cenas Sentinel-2 no STAC, assina os assets, baixa bandas B04 (Red) e B08 (NIR) recortadas pelo bbox, calcula NDVI pixel a pixel via NumPy e salva média/min/max no banco.
- `tasks/ndvi_calc.py`: task Celery que dispara o cálculo ao cadastrar uma área PRAD, com retry automático e geração de alertas em caso de queda consecutiva.
- Fallback definido: se o Planetary Computer apresentar lentidão na demo, substituir por WTSS do Brazil Data Cube em menos de 30 minutos.

---

## Sprint 7 — Polish + Frontend com Identidade Visual

**Problema: Construir toda a interface com design system definido pelo cliente e identidade visual pronta**

**Contexto:**
Com o backend completo (Sprints 1–6), precisávamos montar o frontend com a identidade visual do sistema Regenera. O cliente forneceu as logos e um briefing completo de UI/UX, incluindo paleta de cores, tipografia, componentes e todas as telas do MVP.

**Prompt usado:**
> "Atue como um Engenheiro de Frontend Sênior e Especialista em UI/UX. Sua tarefa é criar a estrutura visual e os componentes de um MVP (Produto Mínimo Viável) em React para um Sistema Web de Monitoramento e Rastreabilidade de Áreas Degradadas (PRAD). O sistema será utilizado prioritariamente por proprietários rurais, logo, exige alto 'affordance', linguagem simples e foco na usabilidade prática (Mobile First)."

**Design System definido:**

| Elemento | Cor | Uso |
|---|---|---|
| Background | `#f4f4f4` | Fundo de todas as telas |
| Navbar | `#43a1b1` | Verde Água — cabeçalho e abas ativas |
| CTA / Botões | `#a3de36` | Verde Vibrante — ações primárias |
| Textos | `#414242` | Preto Cinza — legibilidade |
| Detalhes/Bordas | `#8e5534` | Terracota — ícones, alertas, divisórias |

**Telas implementadas:**
1. **Homepage** — Landing pública com hero, pilares do produto e CTA
2. **Login** — Formulário com CPF/CNPJ, máscara visual, painel lateral com logo
3. **Dashboard** — Grid de imóveis com semáforo, cards de resumo e aba de alertas
4. **Propriedade** — Tela core com mapa Leaflet, gráfico NDVI (Recharts), alertas, timeline e galeria de evidências
5. **Evidências** — Upload de fotos com extração EXIF + galeria

**Solução aplicada:**
- Tailwind CSS via plugin Vite (`@tailwindcss/vite`) com tema customizado
- Lucide React para ícones na cor terracota `#8e5534`
- React Router v7 com rotas protegidas por autenticação JWT
- Dados demo hardcoded para municípios do Tocantins (Paraíso do Tocantins, Luzimangues, Porto Nacional) garantindo affordance imediato mesmo sem API conectada
- Mobile First: abas com scroll horizontal, touch targets mínimos de 56px, layout empilhado em mobile e grid em desktop

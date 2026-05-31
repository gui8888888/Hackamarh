# Regenera — Backend

API REST em FastAPI para monitoramento e rastreabilidade de áreas degradadas no Tocantins.

---

## Stack

| Camada | Tecnologia |
|---|---|
| API | Python 3.12 + FastAPI 0.115 |
| Banco | PostgreSQL 16 + PostGIS 3.4 |
| ORM | SQLAlchemy 2.0 + GeoAlchemy2 |
| Fila | Celery 5.4 + Redis 7 |
| Migrations | Alembic |
| Autenticação | JWT (python-jose) + bcrypt |

---

## Pré-requisitos

- Docker + Docker Compose (recomendado)
- **OU** Python 3.12, PostgreSQL 16 com extensão PostGIS, Redis

---

## Rodando com Docker (recomendado)

Na raiz do monorepo (`/hackamarh`):

```bash
# 1. Copie o .env
cp .env.example .env

# 2. Suba toda a stack
docker compose up --build

# 3. Em outro terminal, rode as migrations
docker compose exec backend alembic upgrade head

# 4. (Opcional) Popule dados de demo
docker compose exec backend python /app/seed_demo.py
```

A API estará disponível em `http://localhost:8001`.  
Documentação interativa: `http://localhost:8001/docs`

---

## Rodando sem Docker (desenvolvimento local)

```bash
cd backend

# Crie e ative o ambiente virtual
python3.12 -m venv .venv
source .venv/bin/activate

# Instale as dependências
pip install -r requirements.txt

# Configure as variáveis de ambiente
cp ../.env.example ../.env
# Edite .env para apontar para seu PostgreSQL e Redis locais:
#   POSTGRES_HOST=localhost
#   POSTGRES_PORT=5432 (ou a porta que você usa)

# Crie a extensão PostGIS no banco (uma vez só)
psql -U hackamarh -d hackamarh -c "CREATE EXTENSION IF NOT EXISTS postgis;"

# Execute as migrations
alembic upgrade head

# Suba a API
uvicorn app.main:app --reload --port 8000
```

---

## Variáveis de ambiente (`.env`)

| Variável | Padrão | Descrição |
|---|---|---|
| `POSTGRES_USER` | `hackamarh` | Usuário do banco |
| `POSTGRES_PASSWORD` | `hackamarh123` | Senha do banco |
| `POSTGRES_DB` | `hackamarh` | Nome do banco |
| `POSTGRES_HOST` | `db` (Docker) / `localhost` (local) | Host do banco |
| `POSTGRES_PORT` | `5432` | Porta do banco |
| `REDIS_URL` | `redis://redis:6379/0` | URL do Redis |
| `SECRET_KEY` | `change-me-...` | Chave JWT — **troque em produção** |
| `ALGORITHM` | `HS256` | Algoritmo JWT |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Expiração do access token |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Expiração do refresh token |
| `DEBUG` | `true` | Modo debug |
| `ALLOWED_ORIGINS` | `http://localhost:5173,...` | CORS origins permitidas |
| `UPLOAD_DIR` | `/app/uploads` | Diretório de fotos de campo |

> **Atenção:** nunca comite o `.env` real. O `.env.example` está no repositório como referência.

---

## Portas expostas (Docker)

| Serviço | Host | Container |
|---|---|---|
| Backend (API) | `8001` | `8000` |
| PostgreSQL | `5433` | `5432` |
| Redis | `6380` | `6379` |
| Frontend | `5173` | `5173` |

---

## Migrations

```bash
# Aplicar todas as migrations pendentes
docker compose exec backend alembic upgrade head

# Criar nova migration após alterar um model
docker compose exec backend alembic revision --autogenerate -m "descricao"

# Reverter a última migration
docker compose exec backend alembic downgrade -1

# Ver histórico
docker compose exec backend alembic history
```

---

## Seed de dados de demo

O arquivo `seed_demo.py` popula a propriedade principal (Arapoema/TO) com:
- 3 áreas PRAD (verde, amarelo, vermelho)
- 36 registros de NDVI histórico (12 meses × 3 áreas)
- 4 alertas (ndvi, prazo, foco de calor)
- 3 licenças (ASV, auto de infração, PRAD aprovado)

```bash
docker compose exec backend python /app/seed_demo.py
```

> Novas propriedades vinculadas via CAR ganham seed automático ao serem criadas (via `demo_seed_service.py`).

---

## Estrutura relevante

```
backend/
├── app/
│   ├── main.py                  # FastAPI app, CORS, lifespan
│   ├── core/
│   │   ├── config.py            # Settings via pydantic-settings
│   │   ├── database.py          # Engine, SessionLocal, get_db
│   │   ├── security.py          # JWT, bcrypt, get_current_user
│   │   └── celery_app.py        # Celery config + beat schedule
│   ├── models/                  # SQLAlchemy + GeoAlchemy2
│   ├── schemas/                 # Pydantic v2 (request/response)
│   ├── api/v1/endpoints/        # Rotas FastAPI
│   ├── services/                # Lógica de negócio e integrações externas
│   │   ├── car_service.py       # WFS SICAR — importa polígono via código CAR
│   │   ├── demo_seed_service.py # Seed automático por imóvel
│   │   ├── alerta_service.py    # Motor de alertas
│   │   └── ndvi_service.py      # Cálculo do semáforo NDVI
│   ├── tasks/                   # Celery tasks (focos, NDVI, IBAMA)
│   └── utils/
│       ├── geo.py               # Helpers GeoJSON ↔ WKT/WKB
│       └── exif.py              # Extração de lat/lon de fotos EXIF
├── alembic/                     # Migrations
├── seed_demo.py                 # Script de dados demo
└── requirements.txt
```

---

## Endpoints principais

Base URL: `http://localhost:8001/api/v1`  
Autenticação: `Authorization: Bearer <access_token>`

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/auth/cadastro` | Não | Cria conta |
| POST | `/auth/login` | Não | Retorna JWT |
| GET | `/auth/me` | Sim | Dados do usuário logado |
| POST | `/imoveis` | Sim | Vincula imóvel via código CAR |
| GET | `/imoveis` | Sim | Lista imóveis do usuário |
| GET | `/imoveis/{id}/mapa` | Sim | Camadas GeoJSON do imóvel |
| GET | `/imoveis/{id}/prad` | Sim | Áreas PRAD com geometria |
| GET | `/prad/{id}/ndvi` | Sim | Série histórica NDVI |
| GET | `/alertas?imovel_id=` | Sim | Alertas filtrados por imóvel |
| POST | `/prad/{id}/evidencias` | Sim | Upload de foto geolocalizada |
| GET | `/transparencia/resumo` | Não | KPIs públicos (SICAR, IBAMA, INPE) |
| GET | `/transparencia/geojson?camada=` | Não | GeoJSON público (embargos/focos/sistema) |

---

## Workers Celery

Os workers executam jobs assíncronos. Para ver os logs:

```bash
docker compose logs celery_worker -f
docker compose logs celery_beat -f
```

Jobs agendados:
- **Focos de calor** — a cada 30 min (CSV INPE)
- **NDVI** — mensal por área PRAD
- **Sincronização IBAMA** — semanal
- **Verificação de prazos** — diária

---

## Integrações externas

Todas são públicas, sem autenticação:

| Fonte | URL | Dados |
|---|---|---|
| SICAR GeoServer | `geoserver.car.gov.br` | Polígonos CAR |
| IBAMA Dados Abertos | `dadosabertos.ibama.gov.br` | Embargos, autos, ASVs |
| INPE Queimadas | `dataserver-coids.inpe.br` | Focos de calor |
| INPE TerraBrasilis | `terrabrasilis.dpi.inpe.br` | WMS DETER Cerrado |
| IBGE | `servicodados.ibge.gov.br` | Malhas municipais |

> O GeoServer do SICAR usa certificados ICP-Brasil não reconhecidos pelo Python. A verificação SSL está desativada no contexto das chamadas a esse serviço (`verify=False`). Em produção, injete o bundle `.pem` da ICP-Brasil.

Em todo o projeto foi utilizado o claude code como apoio ao desenvolvimento, a arquitetura foi toda foi definida pelos desenvolvedores, o desenvolvimento com o claude foi assistido pela equipe e feita alterações manuais.
Utilizado a gemini para revisão e organização dos comentarios. 

Como exemplo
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
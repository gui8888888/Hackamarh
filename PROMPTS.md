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

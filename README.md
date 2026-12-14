# Poli Simulator 🏛️🚧

Simulador 3D low-poly rodando direto no navegador, ambientado na **Cidade Universitária / Escola Politécnica da USP** em pleno período de greve estudantil — com iluminação *Golden Hour*, piquetes bloqueando os prédios, ônibus Circular 8012/8022 circulando pelas avenidas e o desafio **Rali do P1** nas lombadas da Av. Prof. Luciano Gualberto.

> **Inspiração & Créditos:** Inspirado nas técnicas visuais e arquitetônicas do **[Stanford Simulator](https://stanfordsimulator.com)** (Matthew Yu), adaptado com identidade própria da USP (concreto modernista, tijolinho da Poli, vegetação tropical e temática de greve). Projeto não oficial e sem afiliação à USP. Dados geográficos © OpenStreetMap contributors.

---

## 📁 Estrutura do Repositório

```text
/
├── README.md                        # Este arquivo (ponto de entrada)
├── docs/
│   ├── ART_DIRECTION.md             # Bíblia visual ("Concrete at Golden Hour" + Cozy Boxy)
│   ├── ARCHITECTURE_PLAN.md         # Plano técnico completo e contratos entre módulos
│   ├── MVP_FEATURES.md              # Escopo funcional do MVP
│   └── OVERPASS_SETUP.md            # Query Overpass Turbo e guia de atualização do mapa
├── data/
│   ├── raw/export.geojson           # Export bruto do Overpass Turbo (NÃO sobrescrever)
│   ├── clean/usp_buildings_clean.geojson  # 324 prédios (somente margem USP/Butantan, alturas resolvidas)
│   └── clean/usp_west_bank_clean.geojson  # 1.367 features (324 prédios + 1.043 vias da margem oeste)
├── tools/
│   └── filter_geojson.py            # Script reprodutível de limpeza e validação com Shapely
├── tasks/                           # Subtarefas fechadas e verificáveis para delegar a IAs
│   ├── README.md                    # Ordem de execução, regras globais e como verificar
│   └── T01_*.md ... T11_*.md        # Prompts prontos e critérios visuais no navegador
└── src/                             # (Será criado a partir da T01) Código-fonte ES Modules + Three.js
```

---

## 🛠️ Stack Técnica

- **HTML5 / CSS3** (canvas fullscreen + HUD minimalista em português)
- **JavaScript Vanilla (ES Modules)** — zero build step para desenvolvimento local
- **Three.js** (`0.170.0` via `importmap` CDN)
- **Python + Shapely** (`tools/filter_geojson.py`) apenas em tempo de preparação de dados

---

## 🚀 Como rodar localmente

1. Inicie um servidor HTTP estático na raiz do projeto (ES Modules e `fetch()` de GeoJSON não funcionam via `file://`):
   ```powershell
   python -m http.server 8000
   ```
   *(ou use `npx serve .` / extensão **Live Server** no VS Code)*
2. Abra `http://localhost:8000` no navegador.
3. Para reprocessar os dados geográficos após um novo export do Overpass:
   ```powershell
   python tools/filter_geojson.py
   ```

---

## 🤖 Como executar o plano passo a passo

O projeto foi dividido em **11 tarefas independentes e verificáveis** na pasta [`tasks/`](tasks/README.md). Cada arquivo `T01`–`T11` é um prompt fechado que você pode entregar para uma IA menor sem risco de ela inventar coordenadas, cores ou quebrar arquivos existentes, com um checklist visual para testar no navegador ao final de cada entrega.

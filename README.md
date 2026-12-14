# Poli Simulator 🏛️🚧

Simulador 3D low-poly rodando direto no navegador, ambientado no eixo **Escola Politécnica / FEA / ECA / Reitoria da USP** em pleno período de greve estudantil — com iluminação *Golden Hour*, micro-detalhes reais do OpenStreetMap (árvores, canteiros, faixas de pedestre, bancos, postes, paraciclos e paradas de ônibus), piquetes bloqueando os prédios, ônibus Circular 8012/8022 circulando pelo anel viário e o desafio **Rali da Poli** nas lombadas da Av. Prof. Luciano Gualberto e Av. Prof. Almeida Prado.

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
│   ├── raw/export.geojson           # Export bruto completo do Overpass Turbo (1.720 features)
│   ├── clean/usp_buildings_clean.geojson  # 135 prédios (Poli/FEA/ECA/Reitoria, alturas resolvidas)
│   └── clean/usp_west_bank_clean.geojson  # 954 features (prédios, vias, faixas, árvores, mobiliário e água)
├── tools/
│   └── filter_geojson.py            # Script reprodutível de limpeza e validação com Shapely
├── tasks/                           # Subtarefas fechadas e verificáveis para delegar a IAs
│   ├── README.md                    # Ordem de execução, regras globais e como verificar
│   ├── prompts/                     # Prompts ativos em inglês (T08B..T11)
│   ├── done/                        # Specs e prompts já concluídos (T01..T08)
│   └── T08B_*.md, T08C_*.md, T09_*.md ... T11_*.md
└── src/                             # Código-fonte ES Modules + Three.js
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

## Controles

- **V** ou **F5**: alternar o modo espectador; use **WASD** para voar, arraste o mouse para olhar, **Espaço/Shift** para subir/descer e **B** para acelerar.
- O carro inicial do Rali fica estacionado na via de serviço ao lado do spawn do Biênio, visível logo ao iniciar.

---

## 🤖 Como executar o plano passo a passo

O projeto está dividido em tarefas verificáveis na pasta [`tasks/`](tasks/README.md). A próxima etapa é migrar o código para o recorte Poli v2 (`T08B`); depois vêm ônibus, rali e interface (`T09`–`T11`) para formar o loop jogável. O detalhe OSM (`T08C`) é refinamento visual independente. Consulte o índice e use os prompts em `tasks/prompts/`; as specs das tasks são a fonte autoritativa.

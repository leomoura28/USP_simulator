# USP Simulator — Piscina Olímpica do Pacaembu

Gêmeo digital 3D (WebGL / Three.js) da **Piscina Olímpica Mercado Livre** (Pacaembu),
pensado como gerador de dataset sintético para treinar modelos YOLO de visão
computacional.

Layout implementado, fiel às dimensões reais (`ref/pacaembu_piscina.geojson`,
`length=50`, `width=25`, `depth=2`, `swimming_lanes=10`):

- tanque de **50 m (Z) × 25 m (X) × 2 m**;
- **10 raias de 25 m no sentido da largura (X)**, na metade norte do tanque
  (Z de -25 m a 0 m), com blocos de partida e bandeiras de costas;
- arquibancada em ferradura, guarita elevada (câmera `1`), prédio de serviço com
  frontão curvo e telão compacto, ginásio em abóbada, árvores e refletores.

## Executar

Na raiz do projeto:

```bash
python3 serve.py
```

Abra `http://localhost:8000`.

No WSL, o servidor escuta nas interfaces da VM para permitir que o Windows encaminhe
`localhost` corretamente. Fora do WSL, ele fica limitado à máquina local. Para mudar
a porta:

```bash
python3 serve.py --port 8080
```

O servidor próprio responde em `/health` com HTTP 200. Isso evita o falso erro
`404 /health` de servidores estáticos usados apenas para abrir arquivos.

É preciso servir por HTTP; `file://` não funciona por causa dos módulos ES.

## Controles

| Tecla | Ação |
|---|---|
| `1` | Câmera da guarita (vista do dataset, FOV 60°, inclinação ~25°) |
| `2` | Vista panorâmica |
| `3` | Close nos humanos (inspeção do modelo) |
| `B` | Liga/desliga o overlay das bounding boxes YOLO |
| `R` | Randomiza nadadores + jitter de câmera (domain randomization) |
| `P` | Exporta o frame atual: PNG + `.txt` YOLO + `data.yaml` |
| Painel | Slider "Qualidade da câmera" (1 = ruim/antiga, 10 = nítida) |

## Estrutura

```text
src/
  main.js                 # bootstrap: renderer, loop, teclas
  config.js               # dimensões, raias, câmeras, dataset (fonte única de verdade)
  world/coords.js         # WGS84 <-> plano local (origem fixa)
  render/
    theme.js              # paleta
    sky.js                # céu procedural
    lighting.js           # sol + hemisférica
  scene/
    index.js              # monta a cena
    pool.js               # tanque + água (shader)
    lanes.js              # cordas, flutuadores, blocos, bandeiras
    grandstand.js         # arquibancada em ferradura (instanciada)
    mezzanine.js          # mezanino sobre o predio norte (guarda-corpo + escada)
    tower.js              # guarita
    building.js           # prédio de serviço + telão + ginásio em abóbada
    environment.js        # deck, chão, árvores, guarda-sóis, postes, cerca
    cameras.js            # modos 1/2/3 + jitter de pan/tilt
    util.js               # helpers (caixas, materiais, placas)
  agents/
    Human.js              # classe do corpo humano detalhado (rosto, mãos, pés, roupas)
    swimmers.js           # nadadores (classe 0) + decoys (sem rótulo)
    crowd.js              # multidão instanciada (mezanino, arquibancada, deck)
  dataset/
    yoloExporter.js       # projeção mundo->tela e bbox normalizada
    randomizer.js         # domain randomization (esqueleto)
    batchRunner.js        # export de frame e loop de lote (esqueleto)
  debug/
    bboxOverlay.js        # overlay 2D das caixas para auditoria
```

## Estado atual (esqueleto macro)

Implementado:

- geometria base calibrada e modularizada;
- 10 raias transversais de 25 m na metade norte da piscina;
- 10 nadadores, um por raia, distribuídos ao longo dos 25 m de cada raia;
- câmera da guarita + panorâmica, com jitter;
- humanos procedurais detalhados (tronco, rosto com olhos/pupila/nariz/boca, mãos com dedos, pés com dedos, touca, óculos, maiô/sunga/camisa), em poses de pé, descanso e nado;
- mezanino do Pacaembu sobre o prédio norte (laje, pilares, guarda-corpo, escada);
- arquibancada em ferradura ampliada, com parede de fundo e concreto amarelado;
- multidão instanciada (~1.220 pessoas) no mezanino, arquibancada e deck, com
  concentração maior nas áreas próximas à piscina;
- 88 decoys detalhados sem rótulo, em pé e sentados nos bancos do deck;
- guarda-sóis verdes em pequenos grupos no deck próximo;
- rastro e espuma animados ao redor dos nadadores, além de ondulação variável;
- tela de loading animada, removida após o primeiro frame renderizado;
- projeção YOLO real (AABB de mundo -> tela, clipping `[0,1]`);
- overlay de bounding boxes e exportação PNG/TXT/YAML.

Ainda pendente (ver `fases_do_projeto/`):

- poses articuladas de nado (livre, peito, borboleta, costas);
- esteira/espuma realista e turbidez variável;
- loop de geração em lote headless (Puppeteer/Playwright) com split treino/val/teste;
- validação automatizada do dataset (`scripts/validate_dataset.py`);
- refinamento PBR (tiles, caustics, reflexos).

## Sistema de coordenadas

- metros, `Y` para cima; `X` = largura (25 m), `Z` = comprimento (50 m);
- origem fixa registrada em `src/config.js` (`ORIGIN`), centroide do polígono real;
- `src/world/coords.js` converte `lon/lat` ↔ `(x, z)`. Nunca hardcode posições
  geográficas fora de `config.js`.

## Documentação

- [`docs/FUNCIONALIDADES.md`](./docs/FUNCIONALIDADES.md): inventário detalhado
  das features implementadas (cenário, humanos, multidão, água, câmeras, YOLO,
  configuração e limitações).
- `ref/`: fotos e GeoJSON de origem.
- `ref_reais/`: frames reais de evento (usar apenas como referência visual).
- `path.md`: guia completo do gêmeo digital.
- `fases_do_projeto/`: plano de implementação por fases.

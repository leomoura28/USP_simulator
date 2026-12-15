# Funcionalidades implementadas — USP Simulator

Inventário do que já está funcionando no gêmeo digital da Piscina Olímpica do
Pacaembu. Para instalação e visão geral, ver o [`README.md`](../README.md); este
documento é a referência detalhada das features.

Última atualização: commit `feat: rebuild Pacaembu pool digital twin`.

---

## 1. Cenário e geometria

- **Tanque**: 50 m (eixo Z) × 25 m (eixo X) × 2 m de profundidade, com paredes,
  piso e borda (*coping*).
- **10 raias de 25 m** no sentido da largura (X), empacotadas na **metade norte**
  do comprimento (Z ∈ [-25, 0]), como nas fotos de referência.
- Cordas de raia com **flutuadores coloridos**, blocos de partida numerados e
  **bandeiras de costas**.
- **Arquibancada em ferradura** instanciada, com arco ampliado (`-42°…222°`),
  degraus e **parede/parapeito de fundo** fechando o contorno do estádio.
- **Mezanino** sobre o prédio norte: laje a 4,6 m, pilares, guarda-corpo metálico,
  friso/faixa azul, placas e escada lateral com corrimão.
- **Prédio de serviço** ao norte com telão/placar e **ginásio** de telhado em
  abóbada (*barrel vault*).
- **Guarita** elevada em cima da arquibancada oeste, aberta (sem vidro), com
  plataforma, guarda-corpo e cobertura.
- **Entorno**: deck, chão, árvores, postes de refletor, cerca e **guarda-sóis
  verdes** no deck oeste (junto às raias e à câmera) e no deck sul.

## 2. Água e efeitos

- Superfície com **shader próprio**: ondas senoidais, mistura raso/profundo,
  fresnel e brilho especular do sol.
- Cor turquesa clara, calibrada para lembrar a referência real.
- **Espuma animada** nos nadadores: 3 anéis pulsantes na superfície + 9 bolhas
  que sobem, balançam e somem, posicionadas atrás/ao redor do corpo.
- A animação roda em `agents.update(t)`; os corpos permanecem estáticos (sem
  motion de nado).

## 3. Humanos procedurais (`src/agents/Human.js`)

Classe `Human` com rig canônico (em pé, de frente para +Z, pés em y = 0) e duas
poses prontas:

- `poseStanding()` — pessoa em pé (decoys).
- `poseSwimming()` — corpo horizontal ao longo de X, barriga para baixo.

Detalhes modelados:

- tronco por cápsulas sobrepostas (pelve, abdômen, peito), clavículas, trapézios,
  peitoral/busto e abdômen;
- cabeça com crânio, mandíbula, maçãs do rosto, nariz (dorso, ponta e narinas),
  olhos com **esclera, íris, pupila e brilho**, pálpebra, sobrancelhas, lábios e
  orelhas com lóbulo;
- mãos com palma, **4 dedos de duas falanges** e polegar articulado;
- pés com calcanhar, arco e **5 dedos**;
- roupas: sunga/jammer, maiô com alças e camisa com mangas;
- cabelo (nuca e costeletas), touca com aro e óculos com lente, armação e ponte.

Variação por instância: gênero, tom de pele, cabelo, cores de roupa, touca,
óculos e escala (`AGENTS.humanScale`).

## 4. Nadadores, decoys e multidão

- **Nadadores (classe 0 do YOLO)**: exatamente **1 atleta por raia**, cobrindo as
  10 raias, em pose de nado, com touca e óculos, e espuma animada.
- **Decoys detalhados**: 26 pessoas em pé no deck (oeste, sul, leste e norte),
  usando a classe `Human` completa, sem rótulo YOLO.
- **Multidão instanciada** (`src/agents/crowd.js`): ~380 pessoas divididas entre
  mezanino (80), arquibancada (260) e deck (40), com 5 `InstancedMesh`
  (pernas, tronco, braços, cabeça, cabelo/boné) e cor por instância.
- Pessoas em pé no deck e na arquibancada **nunca ficam dentro da água**: os
  posicionamentos respeitam a área do tanque.

## 5. Câmeras

| Tecla | Modo | Descrição |
|---|---|---|
| `1` | Guarita | Vista do dataset, ultra-wide ~0,5x (FOV 62° vertical), ~28° de inclinação |
| `2` | Panorâmica | Vista aérea geral do complexo |
| `3` | Close | Câmera baixa para inspecionar o modelo humano |

- Câmera da guarita ancorada na plataforma, com o olho na borda frontal para o
  guarda-corpo não bloquear a vista.
- **Jitter** de pan/tilt configurável para domain randomization (modos 1 e 2).

## 6. Dataset e exportação YOLO

- Projeção real de **AABB de mundo → tela**, com clipping em `[0, 1]`.
- Bounding boxes consideram `halfExtents`, `centerY`, rotação em Y e escala do
  agente (inclui `humanScale`).
- Classe única inicial: `0 = swimmer`.
- Overlay 2D de bounding boxes para auditoria (tecla `B`).
- Exportação do frame atual (tecla `P`): **PNG + `.txt` YOLO + `data.yaml`**.
- Randomizador (tecla `R`): reposiciona nadadores (mantendo 1 por raia) e aplica
  jitter de câmera; também sorteia hora do dia, turbidez e vento.

## 7. Interface e experiência

- **Loading screen** animada (anel + ondinha em CSS) com fade após o primeiro
  frame renderizado.
- Label fixo mostrando o modo de câmera atual e os atalhos.
- Servidor local `serve.py` com endpoint `/health`, pensado para WSL.

## 8. Configuração central (`src/config.js`)

| Bloco | O que controla |
|---|---|
| `ORIGIN` | centroide geográfico da piscina |
| `POOL` | comprimento, largura, profundidade, borda, nível d'água |
| `LANES` | quantidade, largura, comprimento, região das raias |
| `DECK` | margem do deck |
| `MEZZANINE` | largura, profundidade, altura e bordas do mezanino |
| `CAMERAS` | posição, alvo, FOV e jitter de cada modo |
| `DATASET` | classes, resolução, batch e splits |
| `AGENTS` | nº de nadadores/ decoys / multidão e escala global |

Regra do projeto: **nunca hardcodar** dimensões ou posições fora de `config.js`.

## 9. Estrutura de código

```text
src/
  main.js                 # renderer, loop, teclas, loading
  config.js               # fonte única de verdade
  world/coords.js         # WGS84 <-> plano local
  render/                 # tema, céu, iluminação
  scene/                  # piscina, raias, arquibancada, mezanino, guarita...
  agents/
    Human.js              # corpo humano detalhado
    swimmers.js           # nadadores + decoys + espuma
    crowd.js              # multidão instanciada
  dataset/                # exportação YOLO, randomizer, batch runner
  debug/                  # overlay de bounding boxes
```

## 10. Limitações conhecidas / próximos passos

- Poses **estáticas** (sem ciclos de braçada/pernada).
- Água sem cáusticas, reflexos reais ou turbidez variável em tempo real.
- Multidão instanciada é simplificada (não usa a classe `Human` completa).
- Geração em lote headless (Puppeteer/Playwright) e split treino/val/ teste ainda
  são esqueleto.
- Validação automatizada do dataset (`scripts/validate_dataset.py`) pendente.
- Refinamento PBR de azulejos e concreto pendente.

## 11. Validação rápida

- Checagem de sintaxe de todos os módulos ES.
- Teste de runtime headless (WebGL via ANGLE/EGL): cena carrega sem erros,
  ~4 mil meshes, 10 nadadores, 26 decoys, ~380 na multidão, 10 anotações YOLO e
  loader removido após o primeiro frame.

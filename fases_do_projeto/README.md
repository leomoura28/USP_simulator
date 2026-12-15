# Plano de implementacao em fases

As fases abaixo devem ser executadas nesta ordem. Cada fase depende dos entregaveis
da anterior e somente pode ser considerada concluida quando os criterios de aceite
passarem.

## Estado atual

- Esqueleto macro modularizado em `src/` (ver estrutura no `README.md` raiz).
- Geometria calibrada: tanque 50 m x 25 m x 2 m, deck, arquibancada em ferradura,
  guarita, predio de servico/telao e ginasio em abobada.
- **10 raias de 25 m no sentido da largura (X)**, cobrindo a metade norte do
  comprimento (25 dos 50 m), com blocos de partida e bandeiras de costas.
- Cameras `1` (guarita, ultra-wide ~0,5x), `2` (panoramica) e `3` (close) com jitter.
- Humanos procedurais detalhados, 1 nadador por raia, decoys e multidao instanciada.
- Espuma/bolhas animadas e tela de loading.
- Mezanino e arquibancada ampliada com parede de fundo.
- Overlay de bounding boxes (`B`) e exportacao PNG/TXT/YAML (`P`).
- Pendencias: animacao de bracadas, turbidez/caustics, lote headless, split e
  validacao automatizada do dataset.

## Resumo das fases

| Fase | Entrega | Status atual |
|---|---|---|
| [01](./fase_01.md) | Geometria, geoespacial, agua e cameras | Base implementada (refinar PBR) |
| [02](./fase_02.md) | Agentes sintéticos e labels YOLO | Esqueleto implementado (refinar poses) |
| [03](./fase_03.md) | Geracao em lote e domain randomization | Esqueleto implementado (falta headless) |
| [04](./fase_04.md) | Auditoria, split e validacao do dataset | Nao iniciada |

## Ordem de execucao

1. Fechar a Fase 01 antes de adicionar agentes.
2. Fechar a Fase 02 antes de executar milhares de frames.
3. Gerar o dataset da Fase 03.
4. Auditar e validar o dataset na Fase 04.
5. Treinar um modelo real somente depois que o split garantir dados reais isolados
   em validacao e teste.

## Premissas que precisam ser validadas

### Geometria da piscina

- Comprimento oficial: 50 m.
- Largura oficial: 25 m.
- Profundidade de referencia: 2 m.
- O simulador atual usa uma aproximacao de bloco para visualizar o conjunto.
- O numero de raias deve ser confirmado pelas fotos e pela regra usada pelo modelo:
  a piscina visualizada deve representar a competicao desejada sem confundir
  configuracao curta com dimensoes fisicas da estrutura.

### Sistema de coordenadas

- A origem fixa, escala e eixo Y/Z devem ser os mesmos em:
  - geometria;
  - cameras;
  - agentes;
  - bounding boxes.
- Coordenadas de lat/lon sao convertidas com `src/world/coords.js`.
- As medidas finais sao locais em metros; a lat/lon permanece como referencia.

### Camera

- Tecla `1`: camera da guarita (ultra-wide ~0,5x).
- Tecla `2`: vista panorâmica.
- Tecla `3`: close para inspecao dos humanos.
- FOV e inclinacao devem ser configurados em graus ou milimetros equivalentes,
  registrados em um unico modulo, e usados pelo exportador YOLO.

### Dataset

- Classe unica inicial: `0 = swimmer`.
- Pessoas na borda sao `decoy` e nao recebem anotacao.
- Coordenadas YOLO sao normalizadas em `[0, 1]`.
- A camera da guarita e o exportador usam a mesma matriz de projeção do frame.
- O lote inicial pode ter 800 a 1.200 frames; o numero final depende da capacidade
  de renderizacao e da repeticao medida em validacao.

### Dados reais

- Fotos reais devem ter permissao de uso.
- Validacao e teste devem ficar 100% compostos por imagens reais.
- O conjunto real nao deve aparecer em treino antes de definir o split.
- A quantidade existente de imagens reais deve ser registrada no repositorio ou em
  um manifesto antes da mesclagem.

## Criterios tecnicos comuns

- Executar a partir da raiz por um comando documentado.
- Produzir no mesmo formato em todos os navegadores de teste.
- Não usar dados geograficos ou imagens sem origem/licenca registrada.
- Validar valores, limites e arquivos antes de considerar um lote fechado.
- Comparar uma amostra renderizada com a referencia antes de aprovar geometria.
- Não iniciar a fase seguinte sem fechar os entregaveis da fase atual.

## Roteiro sugerido de arquivos

```text
src/
  world/coords.js
  scene/pool.js
  scene/water.js
  scene/cameras.js
  scene/agents.js
  dataset/yoloExporter.js
  dataset/randomizer.js
  dataset/batchRunner.js
  debug/bboxOverlay.js
scripts/
  validate_dataset.py
dataset/
  images/
  labels/
  preview/
  data.yaml
fases_do_projeto/
  README.md
  fase_01.md
  fase_02.md
  fase_03.md
  fase_04.md
```

# Fase 03: Gerador em Lote e Domain Randomization

## Objetivo
Automatizar a renderização em lote de frames variados (~800 a 1.200 amostras) com aleatorização controlada de iluminação solar, água, agentes, câmera e overlays reais da transmissão para evitar overfitting.

## Entregáveis
- `src/dataset/batchRunner.js`: loop headless/automatizado exportando pares `images/train/frame-XXXXXX.png` e `labels/train/frame-XXXXXX.txt`.
- `src/dataset/randomizer.js`: variação por frame de:
  - elevação/azimute e intensidade do sol (mantendo refletores apagados);
  - turbidez, cor e amplitude de ondulação/espuma da água;
  - quantidade e posição dos `swimmer` nas raias e dos `decoy` na borda;
  - micro-jitter de pan/tilt/FOV da câmera da guarita;
  - opção de compor overlays reais da transmissão (relógio no canto superior direito e logos no canto inferior direito, como nas imagens em `ref/`).

  Implemente a Fase 03 criando o pipeline de geração em lote com domain randomization para produzir o dataset sintético do EcoSwim.

Requisitos:
1. Crie `src/dataset/randomizer.js` para randomizar a cada frame: ângulo e intensidade da luz solar (mantendo os refletores apagados), turbidez e ondas da água, distribuição/poses/toucas dos `swimmer` em todas as raias de 25m, densidade de `decoy` em pé e descansando na borda, e pequenas variações de pan/tilt da câmera da guarita.
2. Adicione suporte opcional a pós-processamento/overlays inspirados nas imagens em `ref/` (variação de brilho/contraste/ruído leve, relógio no canto superior direito e marca d'água no canto inferior direito) sem afetar o cálculo das coordenadas YOLO.
3. Crie `src/dataset/batchRunner.js` para gerar em lote N frames e salvar automaticamente na estrutura `dataset/images/train/` e `dataset/labels/train/` com `dataset/data.yaml`.
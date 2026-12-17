# Tentativa: simulação de câmera de baixa qualidade

## Objetivo

Substituir a pixelação simples do display por um efeito mais próximo de
câmeras de baixa qualidade (baixa resolução com upscale suave, ruído de sensor,
compressão em blocos, aberração cromática, leve perda de foco e vinheta),
controlado por um único slider de **Qualidade da câmera** (`1–10`).

## O que foi tentado

1. **Passe de pós-processamento com `EffectComposer` + `RenderPass` +
   `OutputPass` + `ShaderPass`**:
   - a cena era renderizada num render target em espaço linear e depois um
     `ShaderPass` aplicava degradação, quantização, ruído e vinheta.
   - **Resultado:** a imagem ficou toda escura/preta no display, por causa da
     conversão de cor/tone mapping no encadeamento de passes.

2. **Pós-processamento manual (sem `EffectComposer`)**:
   - render target `HalfFloat` de baixa resolução + quad fullscreen com
     `ACESFilmicToneMapping` e `sRGBTransferOETF` explícitos, seguidos de
     degradação em sRGB.
   - **Resultado:** continuou escura/preta para o usuário; a tentativa foi
     revertida.

## Estado atual

O projeto usa a **pixelação simples** (`image-rendering: pixelated`),
controlada pelo slider **Pixelado** (`1×–12×`), e agora soma a ela um
**desfoque de lente** (`0–10 px`) e efeitos sutis de câmera à distância
(granulação de sensor, vinheta e leve perda de saturação/contraste). Tudo é
aplicado em CSS sobre o canvas final, sem render targets e preservando o
pipeline de cor ACES/sRGB do render direto. As configurações ficam em
`src/config.js` (`PIXELATION` e `CAMERA_EFFECTS`).

## Ideias para retomar depois

- Investigar o pipeline de cor/tone mapping antes de reintroduzir
  pós-processamento WebGL (comparar pixels do render direto vs. via render target).
- Validar com um screenshot real num navegador headless antes de manter a
  alteração.
- Avaliar aberração cromática/compressão em um canvas 2D separado, mantendo o
  canvas WebGL original intacto.

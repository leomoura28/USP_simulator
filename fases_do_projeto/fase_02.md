# Fase 02: Agentes Sintéticos (`swimmer` + `decoy`) e Projeção YOLO

## Objetivo
Popular a cena com nadadores em todas as raias de 25m (classe `0: swimmer`) e pessoas na borda/arquibancada como distratores sem rótulo (`decoy`), implementando a projeção 3D -> 2D e exportação no formato YOLO.

## Entregáveis
- `src/scene/agents.js`:
  - `swimmer`: modelos articulados/compostos nas raias de 25m (poses livre, peito, borboleta, costas), toucas/trajes variados, imersão parcial e rastro/espuma na água.
  - `decoy`: pessoas em pé na borda/deck e pessoas descansando/sentadas na borda (sem gerar label no YOLO).
- `src/dataset/yoloExporter.js`: projeção mundo -> câmera da guarita, cálculo de bounding box 2D normalizada (`<class_id> <x_center> <y_center> <width> <height>`), clipping nas bordas `[0, 1]`, filtro de oclusão/visibilidade e geração de `data.yaml`.
- `src/debug/bboxOverlay.js`: modo de visualização que desenha as caixas 2D por cima do canvas para auditoria rápida.

Implemente a Fase 02 do gêmeo digital da Piscina do Pacaembu adicionando agentes sintéticos e a exportação de anotações YOLO.

Requisitos:
1. Crie `src/scene/agents.js` com dois grupos de agentes:
   - `swimmer`: nadadores distribuídos nas raias transversais de 25m em poses de nado (livre, peito, borboleta e costas), com cores variadas de touca/traje, imersão parcial na água e rastro/espuma localizada.
   - `decoy`: pessoas em pé na borda/deck (atletas aguardando, staff, público) e pessoas descansando/encostadas na borda da piscina, que funcionam como hard negatives e NÃO recebem bounding box.
2. Crie `src/dataset/yoloExporter.js` calculando a projeção mundo-câmera apenas dos `swimmer` visíveis, recortando boxes que cruzarem os limites da tela para `[0, 1]`, ignorando agentes totalmente fora de quadro ou oclusos e gerando `.txt` no formato `<class_id> <x_center> <y_center> <width> <height>` junto com `data.yaml` (`0: swimmer`).
3. Adicione um toggle visual para desenhar as bounding boxes 2D projetadas na tela e validar o alinhamento.
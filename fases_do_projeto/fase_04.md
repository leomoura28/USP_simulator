# Fase 04: Validação de Qualidade e Integração com Dataset Real

## Objetivo
Garantir integridade geométrica e estatística do dataset sintético antes de misturar com as ~200 imagens reais do EcoSwim no treino do YOLO.

## Entregáveis
- `scripts/validate_dataset.py` (ou `.js`): verificação automática de labels (valores em `[0, 1]`, ausência de `NaN`, área mínima de caixa, distribuição de boxes por frame e geração de grid de amostras com boxes desenhadas).
- Split isolado: treino misto (sintético + ~160 reais) e validação/teste 100% reais (~40 reais) para medir mAP@50 e redução de falsos positivos na borda.

Implemente a Fase 04 criando o script de auditoria e validação do dataset YOLO gerado pelo gêmeo digital.

Requisitos:
1. Crie um script de validação que percorra `dataset/images/train` e `dataset/labels/train` e verifique: correspondência 1:1 entre imagem e `.txt`, coordenadas normalizadas estritamente dentro de `[0, 1]`, ausência de caixas degeneradas (largura/altura <= 0) e estatísticas de quantidade e tamanho médio de bounding boxes por frame.
2. Gere automaticamente uma pasta `dataset/preview/` com 20 amostras aleatórias contendo as bounding boxes desenhadas sobre as imagens para inspeção visual.
3. Inclua um script utilitário para mesclar o dataset sintético com o dataset real mantendo `val` e `test` 100% compostos por imagens reais.
# Como fazer o gemeo digital da Piscina do Pacaembu

Este documento descreve um caminho pratico para evoluir o simulador atual de uma
visualizacao WebGL para um gemeo digital verificavel e usado em datasets sinteticos.

## 1. Corrigir a base geoespacial

1. Use `ref/pacaembu_piscina.geojson` como fonte dos limites reais.
2. Preserve o sistema geografico WGS84 (`lon`, `lat`) nas fontes originais.
3. Transforme todas as coordenadas para um plano local com `src/world/coords.js`.
4. Defina a origem UMA vez e registre o valor usado no projeto.
5. Verifique o poligono da piscina contra uma ortofoto atual antes de ajustar medidas.

Medidas a validar:

- comprimento aproximado: 50 m
- largura aproximada: 25 m
- profundidade informada no GeoJSON: 2 m
- posicao da entrada, arquibancada, deck e guarita

## 2. Construir geometria de alta fidelidade

Substitua os volumes simples por modelos separados por material:

- deck e piso antiderrapante
- bordas e rebordos
- raias e linhas de fundo
- blocos de partida
- bandeiras de costas
- arquibancada
- telhado e estrutura metalica
- guarita, janelas, porta e escada
- refletores, cameras e grade perimetral

A guarita deve ficar localizada no ponto elevado central que existe no conjunto da
piscina. A posicao final precisa ser conferida visualmente com as imagens em `ref/`
antes de aprovar o modelo.

## 3. Criar PBR realista

Use texturas diferentes para concreto, metal, vidro e agua:

- concreto: rugosidade elevada e pequenas imperfeicoes
- metal: pintura descascada e reflexo controlado
- vidro: transmissao, reflexo e reflexao ambiente
- agua: cor, IOR ~1.333, ondas, ripples e volume ciano

Evite copiar texturas proprietarias sem licenca. Gere texturas procedurais ou use
assets com licenca reutilizavel.

## 4. Posicionar e operar a camera da guarita

A camera principal deve representar a camera do topo da guarita:

1. FOV equivalente aproximado: 50-60 mm.
2. Inclinacao descendente de 25-35 graus.
3. Centro da imagem sobre o fundo mais distante da piscina.
4. Pequenas variacoes de pan e tilt por frame.

No simulador atual, use `1` para a vista da guarita e `2` para a vista panoramica.

## 5. Adicionar agentes sinteticos

Crie modelos simples de nadadores e varias poses:

- livre
- peito
- borboleta
- costas
- partida no bloco
- volta

Para cada renderizacao:

1. Sorteie posicao nas raias.
2. Sorteie fase do braco e profundidade.
3. Sorteie cor de touca e traje.
4. Sorteie iluminacao e turbidez da agua.
5. Sorteie variacoes pequenas da camera.

## 6. Gerar anotacoes YOLO

Para cada nadador visivel, calcule a bounding box por projecao mundo-camera:

```text
<class_id> <x_center> <y_center> <width> <height>
```

Todas as quatro coordenadas devem ser normalizadas entre `0` e `1`. Ignore objetos
fora da imagem e recorte bounding boxes que cruzarem as bordas.

Saida recomendada:

```text
dataset/
  images/train/frame-000001.png
  labels/train/frame-000001.txt
  images/val/frame-000002.png
  labels/val/frame-000002.txt
  data.yaml
```

Exemplo de `data.yaml`:

```yaml
train: images/train
val: images/val
names:
  0: swimmer
```

## 7. Validacao

Para cada lote renderizado, confira:

- correspondencia do modelo ao GeoJSON
- bounding boxes visualmente alinhadas
- nenhuma anotacao para objeto fora da camera
- sombras e reflexos consistentes
- distribuicao entre horarios, raias e poses
- separacao entre treino, validacao e teste

## 8. Captura real

Use as fotos em `ref/` apenas como referencia visual. Para validacao da qualidade,
capture imagens reais com autorizacao e registre:

- data e horario
- posicao da camera
- altura e FOV
- tempo de exposicao
- iluminacao
- triagem e consentimentos necessarios

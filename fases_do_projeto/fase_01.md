# Fase 01: Base Geoespacial, Geometria e Câmera da Guarita

## Objetivo
Montar a cena base da Piscina Olímpica do Pacaembu (50m x 25m, raias transversais de 25m) calibrada por `ref/pacaembu_piscina.geojson` e pelas fotos reais em `ref/`, com iluminação solar, refletores apagados e câmeras `1` (guarita) e `2` (panorâmica).

## Entregáveis
- `src/world/coords.js`: conversão determinística WGS84 (`lon`, `lat`) -> plano local `(x, y, z)` em metros com origem fixa registrada.
- `src/scene/pool.js`: piscina 50m x 25m x 2m, raias transversais de 25m, bordas, deck, arquibancada, guarita, telão/estrutura lateral, guarda-sóis e refletores desligados (sem emissão/luz ativa).
- `src/scene/water.js`: superfície d'água PBR com IOR ~1.333, volume verde-azulado/ciano, ondas/ripples e variação de luz solar.
- `src/scene/cameras.js`: tecla `1` (câmera da guarita, FOV ~50-60mm, inclinação descendente 25-35° mirando o fundo oposto da piscina, com jitter leve de pan/tilt) e tecla `2` (vista panorâmica).


Implemente a Fase 01 do gêmeo digital da Piscina do Pacaembu usando `ref/pacaembu_piscina.geojson` e as fotos de referência em `ref/` como guia visual.

Requisitos:
1. Crie `src/world/coords.js` convertendo coordenadas WGS84 (`lon`, `lat`) para plano local em metros `(x, y, z)` a partir de uma origem única fixa e documentada no arquivo.
2. Crie `src/scene/pool.js` com a piscina de 50m x 25m x 2m, raias transversais de 25m, deck ao redor, bordas, arquibancada lateral, guarita no ponto elevado central, estrutura lateral/telão ao fundo, guarda-sóis e refletores presentes na malha mas totalmente apagados (sem emissor ou luz ativa).
3. Crie `src/scene/water.js` com água PBR (IOR ~1.333, tom verde-azulado/ciano compatível com a piscina das fotos em `ref/`, ondas/ripples e iluminação solar principal).
4. Crie `src/scene/cameras.js` com tecla `1` para a câmera da guarita (FOV equivalente ~50-60mm, tilt descendente de 25-35° mirando o fundo mais distante da piscina, com micro-variação configurável de pan/tilt) e tecla `2` para vista panorâmica.
# T08C — Camada de Micro-Detalhe OSM (Jardins, Faixas de Pedestre e Mobiliário Urbano)

## 🎯 Objetivo
Aproveitar a riqueza do novo `export.geojson` para elevar o nível visual de "maquete limpa" para **campus vivo em detalhe**: gramados/jardins/quadras reais do OSM, até **26 faixas de pedestre marcadas**, **43 bancos**, **18 postes de luz**, **20 paraciclos**, **13 placas de ponto de ônibus** e **55 cercas/muros** — tudo mesclado / instanciado em poucos draw calls. Esta é uma camada de refinamento; o loop jogável não depende dela.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `docs/ARCHITECTURE_PLAN.md`, `src/render/theme.js`, `src/world/coords.js`, `src/world/ground.js`, `src/world/roads.js`, `src/main.js`
- **Criar:** `src/world/osm_props.js`
- **Editar:**
  - `src/world/ground.js` (renderizar polígonos `landuse=grass`, `leisure=garden`, `leisure=pitch` de `worldGeojson`)
  - `src/world/roads.js` (renderizar faixas de pedestre `highway=crossing` + `crossing:markings` em `y = 0.045`)
  - `src/main.js` (chamar `createOsmProps(scene, worldGeojson, roads.roadSegments)`)
- **Não tocar:** `data/`, `src/render/`, `src/player/`, `src/landmarks/`

---

## 🔧 Especificação Obrigatória

### 1. Jardins, Canteiros e Quadras Reais (`src/world/ground.js`)
- Ler de `worldGeojson` as **29 features** `Polygon` com `landuse === 'grass'`, `leisure === 'garden'` ou `leisure === 'pitch'`:
  - `grass` / `garden`: extrudar/preencher com `ShapeGeometry` em `y = 0.02` usando tom verde-canteiro levemente mais vibrante/cuidado (`0x7C9E52` para `garden`, `0x688A45` para `grass`), mesclados em **1 único `Mesh`** (`mergeGeometries` após `.toNonIndexed()`).
  - `pitch` (quadra esportiva): piso `#3B6E8C` ou `#A85442` com borda `THEME.PAVING` em `y = 0.022`.

### 2. Faixas de Pedestre Reais (`src/world/roads.js`)
- Ler os nós `Point` com `highway === 'crossing'` (`48` pontos). Tratar como marcado se `crossing:markings` for `yes` ou `zebra`, ou se `crossing` for `zebra` ou `marked`; `crossing:markings=no` sempre prevalece e deve ser ignorado. Essa combinação identifica **26 pontos** no dataset atual.
- Para cada cruzamento marcado, encontrar o segmento mais próximo em `roadSegments` com `isDrivable === true` (não filtrar por `isAsphalt`: há vias dirigíveis pavimentadas com outros materiais). Usar sua direção para desenhar **5 listras brancas (`#F4F1EA`)** paralelas à pista (perpendiculares à travessia) em `y = 0.045`.
- Mesclar todas as faixas de pedestre em **1 único `Mesh`** (`receiveShadow = true`).

### 3. Mobiliário Urbano via `InstancedMesh` e Batching (`src/world/osm_props.js`)
Exportar `createOsmProps(scene, worldGeojson, roadSegments)` criando com geometria low-poly limpa (**máximo ~8–10 draw calls no total**):
1. **Bancos (`amenity === 'bench'`, ~43):** banco simples de madeira (`#8C6239`) + pés escuros (`#3A3F44`), orientado para a via/calçada mais próxima (`InstancedMesh`, `castShadow = true`).
2. **Postes de Luz (`highway === 'street_lamp'`, ~18):** haste fina (`#363B40`, `h = 5.2 m`) + braço e luminária quente no topo (`#FFE3BD`, sem adicionar `PointLight` na cena — respeitar a regra de **1 sol + 1 hemisférica**!).
3. **Paraciclos (`amenity === 'bicycle_parking'`, ~20):** U invertido metálico duplo (`#6A7077`) via `InstancedMesh`.
4. **Pontos de Ônibus (`highway === 'bus_stop'`, ~13):** totem azul/amarelo (`THEME.USP_BLUE` + `THEME.USP_YELLOW`) com plaquinha vertical indicando parada do Circular (e cobertura minimalista nos principais como `Terminal de Ônibus`, `Parada Poli/Biênio`, `Poli-Civil`).
5. **Muros e Cercas (`barrier === 'wall' | 'fence'`, 55 linhas/polígonos no dataset atual):** fitas baixas extrudadas (`wall`: altura `1.6 m`, `#BDB6A7`; `fence`: altura `1.2 m`, `#4E565C`), mescladas em **2 `Mesh`** (`mergeGeometries` após `.toNonIndexed()`).

---

## 🚫 Não Faça Isso
- **Proibido** criar `PointLight` nos postes de luz (derruba FPS e quebra a direção de arte!). Use apenas cor clara emissiva/fosca na cúpula.
- Não criar centenas de `Mesh` individuais para bancos/paraciclos/cercas — use `InstancedMesh` e `mergeGeometries`.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] As ruas agora têm **faixas de pedestre brancas** alinhadas corretamente com os cruzamentos reais da Poli/FEA/ECA.
3. [ ] Canteiros, jardins e a Praça Ramos de Azevedo têm recorte verde definido no chão.
4. [ ] Ao caminhar pelas calçadas, você vê **bancos, postes, paraciclos, cercas/muros e totens nos pontos de ônibus reais** (ex: *Parada Poli/Biênio*).
5. [ ] No painel `F3`, `Draw calls` continua baixo (`≤ 85`), FPS liso a `60 fps` e **0 erros** no Console `F12`.

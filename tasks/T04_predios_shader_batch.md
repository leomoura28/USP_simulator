# T04 — Extrusão dos 324 Prédios com Batching Espacial e Shader de Fachada

## 🎯 Objetivo
Renderizar todos os **324 prédios** de `data/clean/usp_buildings_clean.geojson` com extrusão limpa, agrupados em chunks espaciais (~250 m) e usando **um shader procedural compartilhado** que aplica gradiente vertical (base → topo), faixas de andares/janelas e sombra com matiz preservada.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `docs/ARCHITECTURE_PLAN.md`, `src/world/coords.js`, `src/render/theme.js`
- **Criar:** `src/world/buildings.js`
- **Editar:** `src/main.js` (carregar `data/clean/usp_buildings_clean.geojson` e chamar `createBuildings(scene, buildingsGeojson, lighting.sunDirection)`)
- **Não tocar:** `data/`, `src/render/sky.js`, `src/render/lighting.js`

---

## 🔧 Especificação Obrigatória

### 1. Extrusão e Altura (`src/world/buildings.js`)
Exportar `createBuildings(scene, geojson, sunDirection, excludedIds = new Set())` retornando `{ group, colliders }`:
- Para cada feature de `usp_buildings_clean.geojson` (ou filtrando `properties.building` de `usp_west_bank_clean.geojson`):
  - Pular se `excludedIds.has(feature.properties['@id'])` (será usado na `T07` para marcos detalhados).
  - Ler altura diretamente de `feature.properties.estimated_height_m` (já calculada pelo script Python).
  - Converter `geometry.coordinates[0]` com `ringToPoints` (garantindo que não haja ponto final duplicado; e furos `coordinates.slice(1)` se existirem).
  - Criar `THREE.Shape` no plano `(x, -z)` e extrudar com `ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })`, depois `geom.rotateX(-Math.PI / 2)` para crescer em `+Y` a partir de `y = 0`. Chamar `geom.toNonIndexed()` e `geom.computeVertexNormals()` se necessário para garantir compatibilidade no `mergeGeometries`.
  - Definir cor base por categoria:
    - Se nome/tag indicar Poli (`Civil`, `Elétrica`, `Metalúrgica`, `Poli`, `CEE`) ou `building === 'retail'`: usar tom tijolinho suave `THEME.BRICK` (`#B96A4F`) em ~40% dos prédios da Poli (ou nos volumes térreos) e concreto `#DDD8CC` nos demais.
    - Se `building === 'hospital'` / Museu do Butantan (`Butantan`, `Vital Brazil`): telhado/topo puxado para `THEME.TERRACOTTA` (`#9E4F3D`).
    - Demais prédios da USP: concreto claro (`THEME.CONCRETE_BASE` `#B9B4A8` na base → `THEME.CONCRETE_TOP` `#DDD8CC` no topo).
  - Gravar em atributos de vértice (`color` `vec3` e `aBuildingHeight` `float` com valor `height`) em **todas** as geometrias antes do `mergeGeometries` (e remover `uv` se alguma geometria divergir, ou manter atributos idênticos).

### 2. Batching Espacial (Chunks)
- Agrupar as geometrias dos prédios em células de `250m x 250m` (`Math.floor(cx / 250) + ',' + Math.floor(cz / 250)`).
- Usar `mergeGeometries` por chunk (apenas se `chunkGeoms.length > 0`) -> cria no máximo **~20–30 meshes** para os 324 prédios inteiros!
- Todos os chunks usam `castShadow = true`, `receiveShadow = true`.

### 3. Shader Compartilhado Único
Usar **1 única instância de `MeshLambertMaterial({ vertexColors: true })`** modificada via **`onBeforeCompile`** (assim ele herda **automaticamente** as sombras `DirectionalLight` e o `FogExp2` da cena!):
- **Atenção GLSL (Three.js `0.170.0`):** `MeshLambertMaterial` **não** possui `vWorldPos`, `vWorldNormal` nem `vHeightNorm` prontos! Você deve injetá-los explicitamente:
  - No `vertexShader`: declarar `attribute float aBuildingHeight; varying vec3 vWorldPos; varying vec3 vWorldNormal; varying float vHeightNorm;`, calcular `vHeightNorm = clamp(position.y / max(aBuildingHeight, 1.0), 0.0, 1.0);`, `vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;` e `vWorldNormal = normalize(mat3(modelMatrix) * normal);` (logo após `#include <begin_vertex>`).
  - No `fragmentShader`: declarar os mesmos `varying` em `#include <common>`, e logo após `#include <color_fragment>` aplicar:
    - Gradiente vertical sutil (`diffuseColor.rgb *= mix(0.86, 1.04, vHeightNorm);`).
    - Nas paredes laterais (`abs(vWorldNormal.y) < 0.5`) de prédios com `vBuildingHeight >= 5.0` (passe `varying float vBuildingHeight;` também): desenhar faixas horizontais de janelas a cada `3.4 m` em `vWorldPos.y` e colunas a cada `2.6 m` ao longo da **tangente horizontal da parede** `float wallU = vWorldPos.x * vWorldNormal.z - vWorldPos.z * vWorldNormal.x;` *(evita esticar janelas em prédios inclinados a 45° como os da USP!)*, misturando `THEME.GLASS` (`#3E555C`) com 70% de força (nunca preto puro).
    - Deixar os telhados (`vWorldNormal.y > 0.7`) lisos e ligeiramente mais claros (`* 1.03`).

### 4. Retorno de Colliders
- Preencher `colliders` com `{ id, name, minX, maxX, minZ, maxZ, polygonXZ, height }` (onde `id = feature.properties['@id']`, `name = feature.properties.name || null`, e `polygonXZ` é o anel externo convertido em `{ x, z }`) para cada prédio.

---

## 🚫 Não Faça Isso
- Não criar `324` objetos `THREE.Mesh` separados.
- Não usar `ShaderMaterial` cru sem incluir `#include <fog_fragment>` e sombras (senão os prédios não recebem sombra nem fog!). Use `MeshLambertMaterial` + `onBeforeCompile`.
- Não deixar prédios flutuando (`y > 0`) ou invertidos de ponta-cabeça.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000` (remova o bloco marcador provisório da `T01` se ainda estiver lá).
2. [ ] Todos os prédios da USP e do Butantan aparecem assentados perfeitamente em cima das ruas/terreno (Reitoria alta com `~38 m` bem visível).
3. [ ] **Zero prédios** do lado de Alto de Pinheiros (atrás do Rio Pinheiros).
4. [ ] Os prédios têm gradiente suave (mais escuros embaixo, mais claros no topo) e **janelas procedurais alinhadas em andares** — não são caixas lisas chapadas.
5. [ ] As sombras de um prédio caem sobre o chão e sobre prédios vizinhos, e os prédios distantes somem suavemente na névoa pêssego.
6. [ ] No painel `F3`, `Draw calls` está abaixo de `45` e FPS está alto (`~60 fps`).
7. [ ] Console `F12`: **0 erros**.

# T05 — Árvores Tropicais Multi-Copa via InstancedMesh

## 🎯 Objetivo
Povoar a Cidade Universitária com centenas de árvores tropicais estilizadas (tronco + 3 volumes de copa em camadas com variação de cor e escala) usando `InstancedMesh` em **apenas 2–3 draw calls**, garantindo que nenhuma árvore nasça dentro de um prédio, dentro do rio ou no meio do asfalto.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `src/render/theme.js`, `src/world/ground.js`, `src/world/buildings.js`, `src/world/roads.js`
- **Criar:** `src/world/trees.js`
- **Editar:** `src/main.js` (chamar `createTrees(scene, colliders, roads.roadSegments)`)
- **Não tocar:** `data/`, `src/render/`, `src/world/buildings.js`

---

## 🔧 Especificação Obrigatória

### 1. Geometria da Árvore (Proibido "Bolinha no Palito")
Exportar `createTrees(scene, buildingColliders, roadSegments)`:
- Criar **2 `InstancedMesh`** (capacidade máxima `1200` instâncias):
  1. `trunkMesh`: cilindro afilado (`CylinderGeometry(0.18, 0.30, 3.2, 6)` deslocado `+1.6` em Y para a base tocar `y = 0`), cor `#6B5344`, `castShadow = true`.
  2. `canopyMesh`: geometria mesclada (`mergeGeometries` após `.toNonIndexed()`) de **3 icosaedros achatados/sobrepostos** (`IcosahedronGeometry(..., 1)`) deslocados em diferentes alturas/raios formando uma copa tropical assimétrica e orgânica (estilo ipê/jequitibá low-poly), `MeshLambertMaterial({ color: 0xffffff })`, `castShadow = true`, `receiveShadow = true`.
- Para cada árvore colocada (`placed` de `0` até `1200`), aplicar **cor por instância** (`canopyMesh.setColorAt(placed, color)`) sorteada com variação suave entre `THEME.FOLIAGE_DARK` (`#35563A`), `THEME.FOLIAGE_MID` (`#557A43`) e `THEME.FOLIAGE_LIGHT` (`#8FAE63`), além de rotação Y aleatória e escala entre `0.75` e `1.45`.
- **Obrigatório:** ao terminar o loop, definir `trunkMesh.count = placed; canopyMesh.count = placed;` (senão instâncias não usadas aparecem empilhadas em `(0, 0, 0)`!), além de `instanceMatrix.needsUpdate = true` e `instanceColor.needsUpdate = true`.

### 2. Posicionamento Inteligente (Sem Bug Visual)
- Usar PRNG determinístico (ex: `mulberry32(42)`) para o campus ficar sempre igual e bonito.
- Gerar ~**900 a 1.200 árvores** combinando:
  1. **Alinhamentos irregulares** nas calçadas ao longo das vias largas (`seg.isAsphalt && seg.halfWidth >= 4.0`, deslocado `seg.halfWidth + 2.2 .. + 4.5 m` pela normal do segmento, com jitter aleatório de `±1.2 m`).
  2. **Bosques/maciços** nas áreas verdes (Praça do Relógio ao redor, bordas da Raia Olímpica, entorno do Butantan e entre blocos da Poli/FFLCH).
- **Filtro de rejeição obrigatório antes de confirmar cada árvore `(x, z)`:**
  - Rejeitar se estiver dentro ou a menos de `3.0 m` de qualquer `buildingCollider` (AABB + teste ponto-em-polígono + distância mínima).
  - Rejeitar se distância a qualquer segmento de `roadSegments` for `< seg.halfWidth + 1.4` (para não ter árvore no meio da pista!).
  - Rejeitar se `isInWaterOrEastBank(x, z)` (importado de `src/world/ground.js`) retornar `true`.

---

## 🚫 Não Faça Isso
- Não usar `SphereGeometry` única em cima de um cilindro ("pirulito/bolinha no palito").
- Não criar centenas de `THREE.Group` individuais (tem que ser `InstancedMesh`!).
- Não usar `Math.random()` puro sem seed (senão cada F5 muda árvores de lugar).

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] O campus agora tem massa verde viva ao longo das avenidas e nos pátios entre os prédios.
3. [ ] Ao dar zoom em algumas árvores, elas têm copas orgânicas em camadas com tons diferentes de verde (não são bolas verdes idênticas).
4. [ ] **Nenhuma árvore** está atravessando paredes de prédios nem plantada no meio da pista de asfalto.
5. [ ] No painel `F3`, `Draw calls` aumentou apenas **2 ou 3** unidades (ex: continua `< 50`) e FPS continua fluido.
6. [ ] Console `F12`: **0 erros**.

# T07 — Marcos Arquitetônicos da USP (P1, Reitoria, Torre do Relógio e Poli)

## 🎯 Objetivo
Substituir as caixas genéricas dos marcos mais icônicos do eixo principal por geometria low-poly detalhada (pilotis, beirais, pórtico, torre e tijolinho) para que o jogador reconheça imediatamente que está na USP.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `docs/ARCHITECTURE_PLAN.md`, `src/world/coords.js`, `src/world/buildings.js`
- **Criar:**
  - `src/landmarks/index.js`
  - `src/landmarks/portao1.js`
  - `src/landmarks/reitoria_praca.js`
  - `src/landmarks/poli_complex.js`
- **Editar:** `src/main.js`:
  1. Passar `LANDMARK_EXCLUDED_IDS` para `createBuildings(...)`.
  2. Chamar `const landmarks = createLandmarks(scene)` **antes** de `createTrees(...)` e unificar os colliders: `const allColliders = [...buildings.colliders, ...landmarks.extraColliders]`.
  3. Passar `allColliders` para `createTrees`, `createThirdPersonCamera` e `player` (para o jogador colidir com Reitoria/Poli/Torre do Relógio e nenhuma árvore nascer dentro deles!).
- **Não tocar:** `data/`, `src/render/`, `src/player/`

---

## 🔧 Especificação Obrigatória

### 1. `src/landmarks/index.js`
Exportar `LANDMARK_EXCLUDED_IDS = new Set(['way/422952668', 'way/152638233', 'way/158960183', 'way/158960184', 'way/158960185'])` para que `createBuildings` **não** extrude as caixas simples desses `@id`s (evitando sobreposição/z-fighting!), e exportar `createLandmarks(scene)` retornando `{ extraColliders }`.
- **Contrato obrigatório de `extraColliders`:** cada item **deve** ter exatamente o formato `{ id, name, minX, maxX, minZ, maxZ, polygonXZ, height }` preservando os `@id`s e nomes originais (`'way/422952668'` `'Portaria 1'`, `'way/152638233'` `'Reitoria'`, `'way/158960183'` `'Engenharia Civil e Ambiental'`, `'way/158960184'` `'Engenharia Elétrica'`, `'way/158960185'` `'Engenharia Metalúrgica e de Materiais'`, além de `'landmark/torre-relogio'` `'Torre do Relógio'`), porque a `T08` e a `T11` buscam esses prédios dentro da lista de colliders!

### 2. `src/landmarks/portao1.js` (`way/422952668`)
- Posição: `latLonToXZ(-46.717375, -23.561422)`.
- Modelar o conjunto da Portaria 1: cobertura horizontal em concreto claro (`THEME.CONCRETE_TOP`) sobre pilares esbeltos, guarita em concreto + faixa sutil `THEME.USP_BLUE`, e placa discreta *"PORTARIA 1"* feita com `CanvasTexture` (`colorSpace = THREE.SRGBColorSpace`).
- Registrar collider apenas da guarita/pilares (manter passagem da pista livre!).

### 3. `src/landmarks/reitoria_praca.js` (`way/152638233` + Praça do Relógio)
- **Reitoria** em `latLonToXZ(-46.725801, -23.558740)` (altura `~38 m`): torre modernista esbelta com volume térreo em pilotis, faixas horizontais de brises/janelas (`THEME.GLASS`) e laje de cobertura saliente.
- **Torre do Relógio** em `latLonToXZ(-46.7235, -23.5597)` (origem `(0, 0)`): pilar monumental em V / lâmina de concreto (`~46 m` de altura) com os **dois mostradores de relógio** no topo (gerados com `CanvasTexture` simples) + **espelho d'água** raso e calçamento claro (`THEME.PAVING`) formando a Praça do Relógio ao redor.

### 4. `src/landmarks/poli_complex.js`
Substituir os blocos principais da Poli com silhueta reconhecível (pilotis, pátios cobertos, beirais salientes e contraste de `THEME.BRICK` `#B96A4F` + concreto `THEME.CONCRETE_TOP` `#DDD8CC`):
- **Eng. Civil e Ambiental** (`way/158960183`, `(-46.731618, -23.554410)`, `h = 8.5 m`)
- **Eng. Elétrica** (`way/158960184`, `(-46.730061, -23.557242)`, `h = 12.0 m`)
- **Eng. Metalúrgica e de Materiais** (`way/158960185`, `(-46.731105, -23.552395)`, `h = 8.98 m`)
- Registrar colliders para cada prédio novo em `extraColliders` (e mesclar geometries dentro de cada marco para gastar no máximo `2–4` draw calls por marco!).

---

## 🚫 Não Faça Isso
- Não deixar o prédio genérico do OSM embaixo do marco modelado (tem que passar `LANDMARK_EXCLUDED_IDS` em `createBuildings`).
- Não colocar mais de `20.000` triângulos por marco nem usar texturas fotográficas.
- Não bloquear a pista da Av. Prof. Luciano Gualberto na Portaria 1 (o carro e o ônibus vão passar por ali!).

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] Logo ao nascer perto do P1, você vê o **pórtico/guarita da Portaria 1** com a placa *"PORTARIA 1"*, e a avenida passa livre por ele.
3. [ ] Olhando para o fundo da avenida (ou caminhando até lá), a **Torre do Relógio** se destaca no centro da Praça do Relógio com espelho d'água ao redor, ao lado da torre da **Reitoria** sobre pilotis.
4. [ ] Na Poli (`Civil`, `Elétrica`, `Metalúrgica`), os prédios têm tijolinho suave, beirais e profundidade (não são mais só caixas retas).
5. [ ] Não há paredes piscando por sobreposição com caixas antigas.
6. [ ] Console `F12`: **0 erros**.

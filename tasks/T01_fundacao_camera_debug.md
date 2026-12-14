# T01 — Fundação, Projeção de Coordenadas e Câmera Debug

## 🎯 Objetivo
Criar a base mínima executável do projeto (`index.html`, `src/main.js`, `src/world/coords.js`, `src/render/theme.js`) com Three.js `0.170.0` via `importmap`, conversor exato de coordenadas geográficas para metros e um painel de debug (`F3`) para validar FPS, draw calls e posição em todas as tarefas futuras.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `docs/ARCHITECTURE_PLAN.md`
- **Criar:**
  - `index.html`
  - `src/render/theme.js`
  - `src/world/coords.js`
  - `src/main.js`
- **Não tocar:** `data/`, `tools/`, `docs/`, `tasks/`

---

## 🔧 Especificação Obrigatória

### 1. `index.html`
- Canvas fullscreen (`#app-canvas`, `100vw x 100vh`, `margin: 0; overflow: hidden`).
- Carregar fonte `Archivo` (pesos `400;600;700`) via Google Fonts.
- Definir exatamente este `importmap`:
  ```html
  <script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
    }
  }
  </script>
  ```
- Importar `<script type="module" src="./src/main.js"></script>`.

### 2. `src/render/theme.js`
Exportar `THEME` com os hex exatos de `docs/ART_DIRECTION.md` (`SKY_ZENITH: 0x1F3B73`, `SKY_MID: 0x7C9BD1`, `HORIZON: 0xF4C9A8`, `SUN_HALO: 0xFFD9A0`, `SUN_LIGHT: 0xFFE3BD`, `CONCRETE_BASE: 0xB9B4A8`, `CONCRETE_TOP: 0xDDD8CC`, `BRICK: 0xB96A4F`, `TERRACOTTA: 0x9E4F3D`, `GLASS: 0x3E555C`, `ASPHALT: 0x555A5E`, `PAVING: 0xC6BFB0`, `WATER: 0x4C758A`, `LAWN: 0x6F8F4A`, `FOLIAGE_DARK: 0x35563A`, `FOLIAGE_MID: 0x557A43`, `FOLIAGE_LIGHT: 0x8FAE63`, `USP_BLUE: 0x1B4D89`, `USP_YELLOW: 0xF2C94C`, `GREVE_RED: 0xC23B2A`).

### 3. `src/world/coords.js`
Exportar exatamente:
- `ORIGIN = { lon: -46.7235, lat: -23.5597 }`
- `latLonToXZ(lon, lat)` retornando `{ x, z }` em metros:
  - `x = (lon - ORIGIN.lon) * 111320 * Math.cos(ORIGIN.lat * Math.PI / 180)`
  - `z = -(lat - ORIGIN.lat) * 110750`
- `ringToPoints(ring)` convertendo array `[[lon, lat], ...]` em array de `{ x, z }`:
  - **Importante:** GeoJSON repete o primeiro vértice no final do anel (`ring[0]` igual ao último). Se o último ponto coincidir com o primeiro (`Math.hypot(...) < 1e-7`), remova o ponto final duplicado para evitar triângulos degenerados no `ExtrudeGeometry`.

### 4. `src/main.js`
- Criar `WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })` com:
  - `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`
  - `renderer.setSize(window.innerWidth, window.innerHeight)`
  - `renderer.outputColorSpace = THREE.SRGBColorSpace`
  - `renderer.toneMapping = THREE.ACESFilmicToneMapping`
  - `renderer.toneMappingExposure = 1.0`
  - `renderer.shadowMap.enabled = true`
  - `renderer.shadowMap.type = THREE.PCFSoftShadowMap`
- Tratar `window.addEventListener('resize', ...)` atualizando `camera.aspect`, `camera.updateProjectionMatrix()` e `renderer.setSize(...)`.
- Criar `PerspectiveCamera(55, width / height, 0.5, 4500)` na posição `(0, 60, 120)` olhando para `(0, 0, 0)`.
- Usar `OrbitControls` de `three/addons/controls/OrbitControls.js` como câmera debug inicial (enquanto `T06` não existir).
- Colocar provisoriamente um chão plano cinza/verde `200x200` (em `y = 0`) e um bloco marcador `10x38x10` (base em `y = 0`, centro em `y = 19`) na posição aproximada da Reitoria (`latLonToXZ(-46.725801, -23.558740)`), com luz básica provisória, só para testar a câmera e sombras.
- Criar um pequeno overlay HTML de debug (alternado pela tecla `F3`, ligado por padrão durante o dev) mostrando: `FPS`, `Draw calls`, `Triangles`, `Camera XYZ`.
- Expor `window.__SIM__ = { scene, camera, renderer }` para facilitar inspeção.

---

## 🚫 Não Faça Isso
- Não carregar GeoJSON ainda (isso é `T03`/`T04`).
- Não usar `three` de outra versão ou sem `importmap`.
- Não inventar outra origem `ORIGIN` diferente de `(-46.7235, -23.5597)`.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Rode `python -m http.server 8000` e abra `http://localhost:8000`.
2. [ ] A página abre em tela cheia sem barras de rolagem.
3. [ ] Você vê o plano de teste e o bloco marcador no centro-oeste, e consegue girar/dar zoom livremente com o mouse (`OrbitControls`).
4. [ ] O painel de debug no canto superior mostra `FPS`, `Draw calls` e `Triangles`, e `F3` esconde/mostra esse painel.
5. [ ] Abra o DevTools (`F12` → Console): **0 erros** em vermelho.

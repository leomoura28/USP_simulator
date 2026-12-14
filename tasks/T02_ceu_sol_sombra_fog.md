# T02 — Céu Golden Hour, Sol Direcional, Sombras Nítidas e Fog Sincronizado

## 🎯 Objetivo
Substituir a iluminação provisória por uma atmosfera *Golden Hour* impecável: *sky dome* procedural com gradiente + halo solar, `DirectionalLight` única com sombra ortográfica acompanhando a câmera (sem shimmer) e `FogExp2` com exatamente a mesma cor do horizonte.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `src/render/theme.js`, `src/main.js`
- **Criar:**
  - `src/render/sky.js`
  - `src/render/lighting.js`
- **Editar:** `src/main.js` (substituir luzes provisórias da `T01`, inicializar `createSky` e `createLighting`, e no loop chamar `sky.update(camera)` e `lighting.update(controls.target)` — passando um `Vector3`, **nunca** o objeto `camera` inteiro!)
- **Não tocar:** `index.html`, `src/world/coords.js`, `data/`

---

## 🔧 Especificação Obrigatória

### 1. `src/render/sky.js`
Exportar `createSky(scene)` retornando `{ mesh, sunDirection, update(camera) }`:
- Definir `sunDirection = new THREE.Vector3(-0.72, 0.28, -0.63).normalize()` (sol baixo de fim de tarde vindo do oeste/noroeste).
- Criar `SphereGeometry(3200, 32, 20)` com `side: THREE.BackSide`, `depthWrite: false`, `fog: false` (o céu nunca recebe fog).
- Usar `ShaderMaterial` com gradiente vertical baseado em `normalize(vLocalPos).y` (onde `vLocalPos = position` no vertex shader, assim o gradiente não desloca quando a cúpula segue a câmera):
  - Topo (`y >= 0.6`): `THEME.SKY_ZENITH` (`#1F3B73`)
  - Meio (`y ~ 0.18`): `THEME.SKY_MID` (`#7C9BD1`)
  - Horizonte (`y <= 0.0`): `THEME.HORIZON` (`#F4C9A8`)
  - Adicionar brilho quente (`THEME.SUN_HALO` `#FFD9A0`) proporcional a `pow(max(dot(dir, uSunDir), 0.0), 12.0)` e um pequeno disco solar nítido (`smoothstep(0.9991, 0.9996, dot(dir, uSunDir))`).
- Implementar `update(camera)` que mantém a cúpula centrada na câmera (`mesh.position.copy(camera.position)`).

### 2. `src/render/lighting.js`
Exportar `createLighting(scene, sunDirection)` retornando `{ sunLight, hemiLight, fog, update(focusPos) }`:
- `scene.fog = new THREE.FogExp2(THEME.HORIZON, 0.00055)` *(cor idêntica ao horizonte!)*.
- `HemisphereLight(0x8FAFD9, 0x6F6255, 0.65)`.
- `DirectionalLight(THEME.SUN_LIGHT, 2.2)` com `castShadow = true`:
  - `scene.add(sunLight)` **e** `scene.add(sunLight.target)` (obrigatório no Three.js para o alvo da sombra acompanhar `sunLight.target.position`!).
  - `shadow.mapSize.set(2048, 2048)`
  - `shadow.camera` ortográfica: `left = -160, right = 160, top = 160, bottom = -160, near = 10, far = 900`
  - `shadow.bias = -0.0004`, `shadow.normalBias = 0.03`
- Em `update(focusPos)` (onde `focusPos` é um `THREE.Vector3`, ex: `controls.target` ou `player.position`):
  - Snap de `focusPos` ao tamanho do texel da sombra (`texelSize = 320 / 2048`) para evitar cintilação (*shadow shimmer*) quando a câmera se move:
    ```js
    const texel = 320 / 2048;
    const fx = Math.round(focusPos.x / texel) * texel;
    const fz = Math.round(focusPos.z / texel) * texel;
    sunLight.target.position.set(fx, 0, fz);
    sunLight.position.set(fx + sunDirection.x * 350, sunDirection.y * 350, fz + sunDirection.z * 350);
    sunLight.target.updateMatrixWorld();
    ```

---

## 🚫 Não Faça Isso
- Não usar `fog: true` no sky dome (senão o céu desaparece na névoa).
- Não colocar cor de fog diferente de `THEME.HORIZON` (`#F4C9A8`).
- Não adicionar `AmbientLight` nem luzes pontuais extras.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] O céu mostra um degradê azul escuro em cima (`#1F3B73`), azul claro no meio e pêssego quente (`#F4C9A8`) no horizonte.
3. [ ] Ao girar a câmera para o oeste/noroeste, você vê o disco solar dourado e o brilho quente ao redor dele.
4. [ ] O bloco marcador projeta uma **sombra longa e limpa** no chão, com a face na sombra num tom coerente (não preto absoluto).
5. [ ] As bordas distantes do plano de chão se dissolvem suavemente na mesma cor pêssego do horizonte (sem "degrau" visível entre chão e céu).
6. [ ] Console `F12`: **0 erros**.

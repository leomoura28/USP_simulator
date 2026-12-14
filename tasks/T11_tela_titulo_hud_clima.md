# T11 — Tela Inicial Flyover, HUD Editorial, Minimapa e Chuva Ocasional

## 🎯 Objetivo
Finalizar a apresentação de produto: tela de título ao vivo com câmera *flyover* sobre o campus no pôr do sol (layout editorial assimétrico no canto inferior esquerdo), HUD minimalista em português, minimapa 2D pintado uma vez, alternância opcional de chuva leve no Butantã e modal `Sobre` com créditos completos.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `docs/MVP_FEATURES.md`, `src/main.js`, `src/render/lighting.js`
- **Criar:**
  - `src/ui/title.js`
  - `src/ui/hud.js`
  - `src/ui/minimap.js`
  - `src/render/weather.js`
- **Editar:** `src/main.js` (conectar tela título ↔ gameplay, `minimap.update(playerPos, yaw)`, `weather.update(dt)`, banner de nome do local ao passar perto de prédios nomeados)
- **Não tocar:** `data/`, `src/world/`, `src/landmarks/`, `src/vehicles/`

---

## 🔧 Especificação Obrigatória

### 1. `src/ui/title.js`
- Ao abrir o jogo, o estado inicial em `main.js` é `mode = 'TITLE'`: controles do jogador/carro ficam desativados (mas os ônibus do Circular podem continuar rodando ao fundo!), e a câmera faz um **flyover suave e cinematográfico** ligando 4 pontos do recorte Poli v2 ao pôr do sol (usando `latLonToXZ`):
  1. Reitoria & FEA `(-46.7258, -23.5588)` → Av. Prof. Luciano Gualberto
  2. Elétrica & Administração Poli `(-46.7298, -23.5562)`
  3. Biênio & Praça Ramos de Azevedo `(-46.7330, -23.5570)`
  4. Civil / Metalúrgica & Raia Olímpica `(-46.7305, -23.5528)`
- Overlay HTML **no canto inferior esquerdo** (não centralizado!), fonte `Archivo`, texto `#F6F1E7`:
  - Título: **Poli Simulator** + subtítulo discreto *"Escola Politécnica em Greve"*
  - Botões empilhados com estilo vidro escuro (`rgba(14,18,24,0.58)` + borda `rgba(246,241,231,0.22)`):
    - `Explorar a Pé (Poli / Biênio)` -> esconde menu, coloca `mode = 'FOOT'` e ativa `thirdPersonCamera.setEnabled(true)`.
    - `Iniciar Rali da Poli` -> esconde menu, chama `rallyCar.reset()`, `rallyCar.enter(player)` e muda para `mode = 'CAR'`.
    - `Sobre` -> abre o modal de créditos.
- Apertar `ESC` durante o gameplay sai de PointerLock (se ativo), pausa controles e reabre a tela título (`mode = 'TITLE'`). Manter `F3` (debug), `F4` (`FREE_CAM`) e `F5/V` (`SPECTATOR`) funcionando durante o gameplay!

### 2. `src/ui/hud.js`
- Integrar/substituir o mini-HUD temporário da `T10` para um painel unificado e limpo no canto superior esquerdo:
  - Modo atual (`A Pé` / `Rali da Poli` / `Circular 8012` / `Espectador` / `Câmera Livre`).
  - Quando em `Rali da Poli`: barra de integridade (`100%` em verde/amarelo/`#C23B2A`), velocidade (`km/h`) e cronômetro (`00:00.0`).
- **Banner de proximidade:** banner discreto no topo central com o nome do prédio/área mais próximo (`Reitoria`, `Biênio`, `Engenharia Elétrica`, `FEA 5`, `Restaurante da ECA` etc.) quando a distância até a **AABB** do collider (`dx = Math.max(0, c.minX - x, x - c.maxX)`, `dz = Math.max(0, c.minZ - z, z - c.maxZ)`) for `< 35 m` (não usar distância ao centro, senão prédios grandes nunca disparam o banner!).
- Botões discretos no canto superior direito: `[M] Minimapa`, `[C] Chuva`, `Sobre`, `[ESC] Menu`.
- **Modal `Sobre`:** créditos claros ao **[Stanford Simulator](https://stanfordsimulator.com)** (Matthew Yu) pela inspiração, **© OpenStreetMap contributors** pelos dados do mapa, e aviso *"Projeto independente, não afiliado à USP"*.

### 3. `src/ui/minimap.js`
Exportar `createMinimap(worldGeojson, waterFeatures)`:
- Pintar **uma única vez** em um `<canvas>` offscreen (`512x512`) usando bounds ajustados ao novo recorte (`x ∈ [-650, 650]`, `z ∈ [-600, 600]`): fundo `#6F8F4A`, gramados/jardins OSM, faixas de água `waterFeatures` (Raia Olímpica real e Rio Pinheiros em `#4C758A`), vias `#555A5E` e prédios `#DDD8CC`.
- A cada frame (quando visível), apenas copiar o recorte ao redor do jogador (`ctx.drawImage(offscreen, ...)`) no canvas `160x160` do HUD e desenhar a seta de direção do jogador (`#F2C94C`).

### 4. `src/render/weather.js`
Exportar `createWeather(scene, lighting, roadMaterial)`:
- Alternar entre `Ensolarado (Golden Hour)` e `Chuva Leve no Butantã` (via botão/tecla `C` ou ciclo automático a cada ~2 minutos).
- Quando chovendo: `THREE.Points` com ~`1.500` gotas translúcidas em uma caixa centrada dinamicamente em `camera.position` (assim a chuva acompanha o jogador por todo o campus!), `scene.fog.density` sobe de `0.00055` para `0.00095`, e `roadMaterial.color` escurece suavemente de `THEME.ASPHALT` (`0x555A5E`) para `0x363A3E`.

---

## 🚫 Não Faça Isso
- Não deixar o painel de debug `F3` ligado por padrão na tela final (começar escondido e só abrir se apertar `F3`).
- Não redesenhar os 135 prédios no minimapa a cada frame (pinte 1x no offscreen canvas!).
- Não usar `alert()` nem `confirm()` nativos do navegador.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] O jogo abre numa **tela de título cinematográfica** com a câmera sobrevoando a USP no pôr do sol e o menu elegante no **canto inferior esquerdo**.
3. [ ] Clicar em `Explorar a Pé` ou `Iniciar Rali da Poli` faz transição limpa para o gameplay com HUD minimalista em português.
4. [ ] Ao passar perto de prédios nomeados (Reitoria, Biênio, Civil, Elétrica, FEA ou ECA), o nome aparece discretamente no topo.
5. [ ] O minimapa (`M`) mostra prédios, ruas, rio e sua seta girando sem queda de FPS.
6. [ ] Apertar `C` liga/desliga chuva leve e escurece sutilmente o asfalto/neblina.
7. [ ] Clicar em `Sobre` mostra os créditos do OpenStreetMap e Stanford Simulator.
8. [ ] Console `F12`: **0 erros** do início ao fim.

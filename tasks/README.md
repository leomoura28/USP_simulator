# Tarefas Fechadas e Verificáveis (`T01` → `T11`)

Este diretório foi desenhado para **delegar cada parte do 3D para IAs menores sem perda de qualidade**.

---

## 📜 Regras Gerais (Como mandar para uma IA)

1. Execute **uma tarefa por vez**, na ordem (`T01` → `T11`).
2. Copie o prompt pronto em inglês da pasta [`prompts/`](prompts/README.md) (`T01.md` → `T11.md`) ou o conteúdo do arquivo `Txx_*.md`.
3. **Nunca pule a verificação visual no navegador** antes de passar para a próxima tarefa:
   - Mantenha um servidor local rodando na raiz do repositório:
     ```powershell
     python -m http.server 8000
     ```
   - Abra `http://localhost:8000` com `F12` (Console) aberto.
   - Confira todos os itens `[ ]` da seção **Checklist Visual**. Se falhar, peça para a IA corrigir antes de avançar.
4. **Regra de ouro contra regressão:** faça um `git commit` simples após cada tarefa validada!
5. **Regra técnica geral (Three.js 0.170.0):** nunca passe geometrias mistas (indexadas + não-indexadas) para `mergeGeometries` sem chamar `.toNonIndexed()` antes, e nunca tente dar `import` fora do `importmap` (`"three"` e `"three/addons/"`).

---

## 🗺️ Mapa de Tarefas

| Ordem | Arquivo | O que entrega | O que você vê na tela ao terminar |
|---|---|---|---|
| **T01** | [T01_fundacao_camera_debug.md](T01_fundacao_camera_debug.md) | `index.html`, `main.js`, `coords.js`, `theme.js` | Cena vazia com cubo de referência na Praça do Relógio, câmera orbital livre e painel `F3` (FPS + draw calls) |
| **T02** | [T02_ceu_sol_sombra_fog.md](T02_ceu_sol_sombra_fog.md) | `sky.js`, `lighting.js` | Céu Golden Hour (`#1F3B73` → `#F4C9A8`), disco solar, sombra longa nítida e névoa casada com o horizonte |
| **T03** | [T03_chao_vias_rio.md](T03_chao_vias_rio.md) | `ground.js`, `roads.js` | Gramado texturizado, faixa azul do Rio Pinheiros e todas as **1.043 vias** da USP desenhadas no chão |
| **T04** | [T04_predios_shader_batch.md](T04_predios_shader_batch.md) | `buildings.js` | Todos os **324 prédios** da USP extrudados em chunks, com gradiente vertical e janelas procedurais (`< 30` draw calls) |
| **T05** | [T05_arvores_instanciadas.md](T05_arvores_instanciadas.md) | `trees.js` | Centenas de árvores tropicais multi-copa ao longo das avenidas e áreas verdes (zero sobreposição com prédios/ruas) |
| **T06** | [T06_player_camera_colisao.md](T06_player_camera_colisao.md) | `player.js`, `camera.js`, `collision.js` | Boneco com mochila andando em 3ª pessoa (`WASD`/`Shift`/`Espaço`) do P1 até a Praça do Relógio sem atravessar paredes |
| **T07** | [T07_marcos_usp.md](T07_marcos_usp.md) | `landmarks/*.js` | Portão 1, Reitoria em pilotis + Torre do Relógio e prédios da Poli modelados com detalhe substituindo as caixas OSM |
| **T08** | [T08_greve_piquetes_faixas.md](T08_greve_piquetes_faixas.md) | `greve.js` | Cadeiras empilhadas, fitas zebradas e faixas *"GREVE / PARALISAÇÃO"* bloqueando entradas dos prédios |
| **T09** | [T09_onibus_circular.md](T09_onibus_circular.md) | `circular.js` | Ônibus Circular 8012/8022 estilo *Cozy Boxy* rodando em rota fechada pela USP; tecla `E` embarca e dá carona |
| **T10** | [T10_rali_p1.md](T10_rali_p1.md) | `rally_car.js`, `speedbumps.js` | Carro *Cozy Boxy* com escada no teto no P1, lombadas físicas na Luciano Gualberto, dano `>30 km/h`, faíscas e cronômetro |
| **T11** | [T11_tela_titulo_hud_clima.md](T11_tela_titulo_hud_clima.md) | `title.js`, `hud.js`, `minimap.js`, `weather.js` | Tela inicial com *flyover* ao pôr do sol, HUD limpo, minimapa 2D, chuva leve opcional e modal `Sobre` |

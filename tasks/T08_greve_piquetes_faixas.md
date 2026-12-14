# T08 — Camada “Campus em Greve” (Piquetes, Cadeiras e Faixas)

## 🎯 Objetivo
Dar a identidade única do projeto (*Poli em Greve*): bloquear visualmente os acessos dos principais prédios com piquetes low-poly (cadeiras universitárias empilhadas em ângulos tortos, fitas zebradas e faixas vermelhas/brancas *"GREVE / PARALISAÇÃO"* geradas via `CanvasTexture`) usando `InstancedMesh`.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `src/render/theme.js`, `src/world/buildings.js`, `src/world/roads.js`
- **Criar:** `src/world/greve.js`
- **Editar:** `src/main.js` (chamar `createGreveLayer(scene, allColliders, roads.roadSegments)`)
- **Não tocar:** `data/`, `src/render/`, `src/player/`

---

## 🔧 Especificação Obrigatória

### 1. Faixas de Greve (`CanvasTexture`)
Exportar `createGreveLayer(scene, buildingColliders, roadSegments = [])`:
- Criar **3 variações de `CanvasTexture` (`512x160`)** (`colorSpace = THREE.SRGBColorSpace`) desenhadas com texto estilo pincel atômico em `THEME.GREVE_RED` (`#C23B2A`) sobre pano off-white (`#F6F1E7`), com borda/ilhotas simples:
  1. `"GREVE ESTUDANTIL / PARALISAÇÃO"`
  2. `"SEM BANDEX, SEM AULA"`
  3. `"POLI PARADA — GREVE GERAL"`
- Posicionar faixas esticadas entre dois postes finos na frente de **~12 a 18 prédios principais** usando os `@id`s e nomes reais de `usp_buildings_clean.geojson`:
  - `way/422952668` (`Portaria 1` lateral), `way/152638233` (`Reitoria`), `way/158960183` (`Engenharia Civil e Ambiental`), `way/158960184` (`Engenharia Elétrica`), `way/158960185` (`Engenharia Metalúrgica e de Materiais`), `way/151653728` (`Restaurante Universitário Central` — Bandejão), `way/158966879` (`Edifício Vilanova Artigas` — FAU), `way/298015458` (`Biblioteca Brasiliana Guita e José Mindlin`), `way/44972294` (`FFLCH - História e Geografia`), `way/147377362` (`FFLCH - Letras`), `way/153921989` (`FEA 2`), `way/151660773` (`Centro Didático das Químicas`).
- Orientar cada faixa tangente à maior face externa (ou face voltada para a rua mais próxima) a `~2.2 m` da parede, **rejeitando posições a menos de `seg.halfWidth + 1.5` de qualquer `roadSegment` com `isAsphalt: true`** (para nunca bloquear a pista de carros!).

### 2. Piquetes de Cadeiras Empilhadas (`InstancedMesh`)
- Modelar uma cadeira universitária minimalista (assento + encosto + pernas finas combinados em 1 geometria de `< 80` triângulos via `mergeGeometries` após `.toNonIndexed()`).
- Usar **1 `InstancedMesh`** para posicionar pilhas de **4 a 8 cadeiras** em ângulos tortos (`rotation.x/y/z` com leve inclinação aleatória, com `mesh.count` atualizado para o total exato colocado!) junto às faixas e entradas de ~20 prédios acadêmicos.

### 3. Fita Zebrada (Amarela/Preta ou Vermelha/Branca)
- Gerar uma textura listrada diagonal (`CanvasTexture` 64x64 repetida, `SRGBColorSpace`) em faixas finas (`height = 0.08 m`) presas nos postes dos piquetes a `y = 0.95 m`.

---

## 🚫 Não Faça Isso
- Não bloquear as pistas de asfalto da Av. Prof. Luciano Gualberto (senão o Circular e o carro do Rali vão bater nos piquetes!).
- Não criar `100` texturas diferentes — reaproveite as **3 `CanvasTexture` de faixa** e **1 `InstancedMesh` de cadeira** para manter draw calls baixos.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] Na entrada dos prédios principais (Reitoria, Poli, FFLCH, Bandejão etc.), você vê **faixas legíveis escritas "GREVE / PARALISAÇÃO" e "SEM BANDEX, SEM AULA"**.
3. [ ] Abaixo/ao lado das faixas, há **pilhas tortas de cadeiras universitárias** e fitas zebradas esticadas.
4. [ ] O vermelho das faixas se destaca naturalmente sobre o concreto claro e o verde do campus, exatamente como pede a direção de arte.
5. [ ] As avenidas continuam livres para caminhar e dirigir.
6. [ ] No painel `F3`, `Draw calls` subiu pouco (`< 15` draw calls extras).
7. [ ] Console `F12`: **0 erros**.

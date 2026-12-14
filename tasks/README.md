# Tarefas Verificáveis — Baseline, Migração Poli v2 e MVP

Este diretório foi desenhado para delegar partes do simulador a IAs menores sem perder os contratos entre módulos. As tarefas concluídas `T01`–`T08` e seus prompts foram arquivados em [`done/`](done/). As tarefas restantes são T08B, T08C e T09–T11.

---

## 📜 Regras Gerais (Como mandar para uma IA)

1. No estado atual do repositório, comece pela **T08B**: o código existente ainda usa a origem e os marcos do mapa anterior. Para chegar mais rápido a um loop jogável, faça depois `T09`, `T10` e `T11`. A `T08C` é refinamento visual independente: pode ser feita após T08B, antes ou depois do loop de gameplay.
2. Use o prompt em inglês correspondente na pasta [`prompts/`](prompts/README.md). O arquivo `Txx_*.md` é a fonte de verdade para os detalhes, escopo e checklist da tarefa; prompts antigos não devem prevalecer sobre a especificação atual.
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
| **T08B** | [T08B_migrar_mapa_poli.md](T08B_migrar_mapa_poli.md) | `coords.js`, mundo, marcos, player e `main.js` | Migra o código existente para o recorte Poli v2; primeira tarefa pendente neste checkout |
| **T09** | [T09_onibus_circular.md](T09_onibus_circular.md) | `circular.js`, `main.js` | Circular 8012/8022 na rota Poli v2, com embarque pela tecla `E` |
| **T10** | [T10_rali_p1.md](T10_rali_p1.md) | `rally_car.js`, `speedbumps.js`, `main.js` | Rali no eixo Reitoria/FEA → Metalúrgica/Terminal |
| **T11** | [T11_tela_titulo_hud_clima.md](T11_tela_titulo_hud_clima.md) | `title.js`, `hud.js`, `minimap.js`, `weather.js`, `main.js` | Tela de título, HUD, minimapa e chuva no recorte Poli v2 |
| **T08C** *(opcional/refinamento)* | [T08C_props_osm_detalhe.md](T08C_props_osm_detalhe.md) | `ground.js`, `roads.js`, `osm_props.js`, `main.js` | Jardins, faixas marcadas, mobiliário e barreiras reais do OSM |

As specs e prompts concluídos do baseline estão disponíveis em [`done/README.md`](done/README.md) para consulta, mas não fazem parte da fila pendente.

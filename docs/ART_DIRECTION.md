# Direção de Arte — Poli Simulator (“Concrete at Golden Hour”)

## 1. Conceito Visual em Uma Frase

**Um campus universitário em tarde dourada durante uma greve: concreto claro e tijolinho aquecidos pelo sol baixo, vegetação tropical densa, sombras longas com matiz preservada, névoa suave no horizonte do Rio Pinheiros e faixas de protesto pintadas à mão como único ponto de cor vibrante.**

O estilo combina a clareza arquitetônica e iluminação acolhedora de *Stanford Simulator* com o charme de maquete viva (**Clean Low-Poly + Cozy Boxy** nos veículos e personagens), mantendo a identidade inconfundível da USP (sem virar clone colonial de Stanford).

---

## 2. Regras Inegociáveis do 3D (Para Todas as Tarefas)

1. **Cor, não textura fotográfica:** albedo limpo, gradiente vertical nos prédios (base mais escura, topo mais claro) e janelas procedurais via shader. **Proibido** usar texturas PNG/JPG realistas, normal maps ou PBR pesado.
2. **Uma única fonte de sol + uma luz hemisférica:** sol baixo de fim de tarde (oeste/noroeste) gerando sombras longas. Nunca adicionar luzes extras espalhadas pelo mapa.
3. **Sombra preserva matiz (nunca cinza/preta):** áreas na sombra devem ser multiplicadas por um tom frio da própria cor (ex: `~0.78×` com leve puxada azulada no concreto; nunca `#000000` ou cinza morto).
4. **Tudo entra no mesmo Fog:** todo material (inclusive shaders customizados e água) deve usar o fog da cena, e a **cor do fog deve ser idêntica à cor do horizonte do céu (`#F4C9A8`)** — nunca cinza fixo.
5. **Árvores nunca são “bolinha verde no palito”:** usar tronco + múltiplos volumes de copa em camadas com variação de matiz e escala via `InstancedMesh`.
6. **Sem z-fighting:** faixas, calçadas, asfalto e sobreposições devem ficar alguns centímetros acima do plano inferior (ex: chão em `y = 0`, vias em `y = 0.03`, faixas de pedestre/lombadas em `y = 0.05`).
7. **Pós-processamento contido:** `ACESFilmicToneMapping`, `SRGBColorSpace`. **Proibido** bloom estourado, chromatic aberration, filtro de pintura na tela ou posterize.

---

## 3. Paleta Oficial (Hex Exatos)

| Papel | Hex | Uso |
|---|---|---|
| **Céu zênite** | `#1F3B73` | Topo do sky dome |
| **Céu médio** | `#7C9BD1` | Transição azulada |
| **Horizonte / Fog** | `#F4C9A8` | Base do céu e cor exata do `FogExp2` |
| **Horizonte direção do sol** | `#FFD9A0` | Brilho quente próximo ao sol |
| **Luz do sol (DirectionalLight)** | `#FFE3BD` | Golden hour |
| **Preenchimento céu/chão (Hemisphere)** | `#8FAFD9` / `#6F6255` | Sky / ground bounce |
| **Concreto base (prédios)** | `#B9B4A8` | Rodapé / terço inferior |
| **Concreto topo (prédios)** | `#DDD8CC` | Parte superior / platibanda |
| **Tijolinho Poli** | `#B96A4F` | Prédios da Poli e detalhes |
| **Telhado terracota** | `#9E4F3D` | Butantan / estruturas antigas |
| **Vidro janelas** | `#3E555C` | Verde-acinzentado escuro (nunca preto puro) |
| **Asfalto** | `#555A5E` | Ruas e avenidas (molhado mais escuro) |
| **Calçada / áreas pavimentadas** | `#C6BFB0` | Passeios, largos e áreas pavimentadas |
| **Água (Rio Pinheiros / Raia)** | `#4C758A` | Superfície levemente reflexiva |
| **Gramado** | `#6F8F4A` | Chão base com variação procedural sutil |
| **Folhagem escura (miolo)** | `#35563A` | Copa interna / sombra |
| **Folhagem média** | `#557A43` | Copa principal |
| **Folhagem clara (borda sol)** | `#8FAE63` | Copa superior |
| **Azul USP** | `#1B4D89` | Placas, faixa do Circular, detalhes (nunca parede inteira) |
| **Amarelo USP** | `#F2C94C` | Faixa do Circular, lombadas, destaque UI |
| **Vermelho Greve** | `#C23B2A` | Faixas *"GREVE"*, fitas, barra de perigo |
| **UI texto** | `#F6F1E7` | Off-white quente |
| **UI painel** | `rgba(14, 18, 24, 0.58)` | Vidro escuro translúcido |

---

## 4. Veículos (“Cozy Boxy”) e Elementos de Greve

- **Carro do Rali da Poli (estilo Uno Mille / Gol quadrado):** silhueta compacta com cantos chanfrados, rodas pretas gordinhas com calotas claras, para-brisa azul translúcido (`#8ECAE6`), faróis levemente saltados e **escadinha minimalista no teto**. Ao bater rápido em lombada, aplica efeito visual *squash & stretch* + faíscas amarelas.
- **Ônibus Circular (8012 / 8022):** carroceria branca quadradinha fofa com faixas vibrantes em **azul USP (`#1B4D89`)** e **amarelo/laranja (`#F2C94C`)**, letreiro luminoso no topo do para-brisa.
- **Avatares:** estilo *capsule/pill* minimalista com mochilinha quadrada nas costas e camiseta colorida.
- **Piquetes & Faixas:** contrastam com a limpeza do cenário — cadeiras universitárias empilhadas em ângulos tortos, cavaletes/fitas zebradas e faixas brancas/vermelhas geradas via `CanvasTexture` com texto estilo pincel atômico (*"GREVE / PARALISAÇÃO"*, *"SEM BANDEX, SEM AULA"*).

---

## 5. Tipografia e UI

- **Fonte única:** `Archivo` ou `Sora` (Google Fonts / OFL) — não usar Inter Light.
- **Idioma padrão:** Português-BR (`A Pé`, `Rali da Poli`, `Circular`, `Sobre`).
- **Tela inicial:** *flyover* vivo sobre o campus ao pôr do sol, título editorial no **canto inferior esquerdo** (assimétrico), barra de carregamento fina e menu empilhado.
- **Créditos obrigatórios no modal `Sobre`:** inspiração no *Stanford Simulator* (Matthew Yu), dados *© OpenStreetMap contributors*, e aviso de projeto não afiliado à USP.

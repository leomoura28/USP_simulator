# MVP Features — Poli Simulator

## 1. Exploração em 3ª Pessoa (`Modo A Pé`)
- Movimentação com `WASD` (andar), `Shift` (correr), `Espaço` (pular).
- Mundo fechado por greve: prédios sólidos por fora com piquetes visuais bloqueando entradas (cadeiras empilhadas, fitas zebradas e faixas).
- Recorte concentrado no quarteirão da **Escola Politécnica**: prédios, vias internas, gramado e vagas ficam limitados a essa área; a **Raia Olímpica** e a **Pista da Raia** são preservadas separadamente.

## 2. Sistema de Transporte (`Circular 8012 / 8022`)
- Ônibus circulando pelo anel viário fechado da Poli/FEA/ECA (`Av. Prof. Luciano Gualberto → Praça Ramos de Azevedo → Av. Prof. Almeida Prado → Av. Prof. Melo Moraes → Av. Prof. Lúcio Martins Rodrigues`) parando nos pontos reais do OSM.
- Opção simples de embarcar/desembarcar (`E` quando próximo) para pegar carona pelo campus.

## 3. Clima Dinâmico Simples
- Alternância entre tarde ensolarada (*Golden Hour*, padrão) e chuva leve ocasional no Butantã (partículas simples de chuva, asfalto mais escuro e névoa levemente mais fechada).

## 4. Modo Rali da Poli (Carro & Lombadas)
- **Ponto de início:** carro estacionado na **Av. Prof. Luciano Gualberto junto à Reitoria / FEA**.
- **Objetivo:** dirigir pela Luciano Gualberto → Praça Ramos de Azevedo → Av. Prof. Almeida Prado até a chegada em frente à **Metalúrgica / Terminal** no menor tempo possível sem destruir o carro.
- **Sistema de dano (Suspensão / Cárter):**
  - Barra de integridade de `100%`.
  - Passar nas 6 lombadas do percurso acima de `30 km/h` gera pulo físico, efeito *squash & stretch*, faíscas e perda de integridade.
  - Se chegar a `0%`, o carro quebra e o jogador volta a andar a pé.
- Cronômetro simples de tempo de percurso.

## 5. Identidade, HUD & Créditos
- HUD minimalista: indicador de modo (`A Pé` / `Rali da Poli` / `Circular`), integridade do carro, cronômetro, banner discreto com o nome do prédio/área ao se aproximar, minimapa 2D e botão `Sobre`.
- Tela discreta `Sobre` creditando a inspiração no *Stanford Simulator* (Matthew Yu) e os dados do OpenStreetMap.

# MVP Features — Poli Simulator

## 1. Exploração em 3ª Pessoa (`Modo A Pé`)
- Movimentação com `WASD` (andar), `Shift` (correr), `Espaço` (pular).
- Mundo fechado por greve: prédios sólidos por fora com piquetes visuais bloqueando entradas (cadeiras empilhadas, fitas zebradas e faixas).
- Recorte jogável principal: eixo **Portão 1 (P1) → Av. Prof. Luciano Gualberto → Praça do Relógio → Complexo da Poli** (cercado pela massa do campus, Raia Olímpica, Butantan e névoa suave no horizonte).

## 2. Sistema de Transporte (`Circular 8012 / 8022`)
- Ônibus circulando pelas avenidas principais em rota fechada contínua.
- Opção simples de embarcar/desembarcar (`E` quando próximo) para pegar carona pelo campus.

## 3. Clima Dinâmico Simples
- Alternância entre tarde ensolarada (*Golden Hour*, padrão) e chuva leve ocasional no Butantã (partículas simples de chuva, asfalto mais escuro e névoa levemente mais fechada).

## 4. Modo Rali do P1 (Carro & Lombadas)
- **Ponto de início:** carro estacionado próximo ao Portão 1 (`P1`).
- **Objetivo:** dirigir até o estacionamento do Biênio/Poli no menor tempo possível sem destruir o carro.
- **Sistema de dano (Suspensão / Cárter):**
  - Barra de integridade de `100%`.
  - Passar nas lombadas da Av. Prof. Luciano Gualberto acima de `30 km/h` gera pulo físico, efeito *squash & stretch*, faíscas e perda de integridade.
  - Se chegar a `0%`, o carro quebra e o jogador volta a andar a pé.
- Cronômetro simples de tempo de percurso.

## 5. Identidade, HUD & Créditos
- HUD minimalista: indicador de modo (`A Pé` / `Rali do P1` / `Circular`), integridade do carro, cronômetro, banner discreto com o nome do prédio/área ao se aproximar, minimapa 2D e botão `Sobre`.
- Tela discreta `Sobre` creditando a inspiração no *Stanford Simulator* (Matthew Yu) e os dados do OpenStreetMap.

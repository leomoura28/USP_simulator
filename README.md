# Poli Simulator

Protótipo visual em recomeço. Por enquanto, o projeto mantém o carro de rali e a iluminação de golden hour sobre uma cena simples, para servir de base ao próximo planejamento.

## Rodar localmente

Na raiz do repositório, inicie um servidor estático:

```powershell
python -m http.server 8000
```

Abra `http://localhost:8000`. O Three.js é carregado por CDN.

## O que ficou

- `src/vehicles/rally_car.js`: modelo do carro.
- `src/render/`: céu, tema e iluminação.
- `data/`: dados geográficos preservados para consulta, mas não carregados pela cena atual.

O protótipo anterior continua recuperável pelo histórico do Git.

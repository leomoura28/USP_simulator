# Overpass Turbo — Extração e Limpeza de Dados

## 1. Query atual (Recorte Poli v2)

A extração em `data/raw/export.geojson` deve incluir os elementos usados pelo recorte Poli / FEA / ECA / Reitoria: prédios, vias, água, vegetação, áreas verdes, barreiras e mobiliário. No [Overpass Turbo](https://overpass-turbo.eu), configure o mapa para cobrir o recorte e uma margem que inclua o Rio Pinheiros e a Ciclovia (usada pelo filtro para localizar a margem leste), então execute:

```overpass
[out:json][timeout:60];
(
  nwr["building"]({{bbox}});
  nwr["highway"]({{bbox}});
  node["natural"="tree"]({{bbox}});
  way["natural"~"^(tree_row|water|wood)$"]({{bbox}});
  relation["natural"="water"]({{bbox}});
  nwr["waterway"]({{bbox}});
  nwr["landuse"~"^(grass|meadow|forest|recreation_ground)$"]({{bbox}});
  nwr["leisure"~"^(garden|park|pitch|sports_centre)$"]({{bbox}});
  nwr["barrier"]({{bbox}});
  nwr["amenity"]({{bbox}});
);
out body;
>;
out skel qt;
```

Salve a resposta como GeoJSON em `data/raw/export.geojson`. A consulta inclui nós de cruzamento, paradas e postes por meio de `nwr["highway"]`, e os bancos/paraciclos pelos tags `amenity`. A etapa de limpeza remove categorias fora do escopo e relações/elementos regionais grandes.

---

## 2. Como limpar o GeoJSON (Margem Oeste do Rio Pinheiros)

> **Atenção:** o Rio Pinheiros corta o mapa na diagonal (NO → SE). Um corte vertical simples por longitude (ex: `-46.712`) **não remove** Alto de Pinheiros.

O script `tools/filter_geojson.py` usa a polilinha real da margem leste (`Ciclovia do Rio Pinheiros`) + `Shapely` (`representative_point()` e `make_valid()`) para separar corretamente tudo que está do lado USP/Butantan:

```powershell
python tools/filter_geojson.py
```

### Saídas geradas em `data/clean/`
- `data/clean/usp_buildings_clean.geojson` — **135** polígonos de prédios do recorte **Poli / FEA / ECA / Reitoria**, já enriquecidos com `estimated_height_m`, `height_source` e `footprint_area_m2` (artefatos `< 12 m²` descartados; inclui prédios com pátios internos).
- `data/clean/usp_west_bank_clean.geojson` — **954** features filtradas para o recorte local (descartando relações regionais gigantes como Dutra/São Bernardo): **135** prédios, **465** elementos viários (vias + faixas de pedestre + paradas de ônibus + postes), **84** árvores/fileiras, **29** gramados/jardins/quadras, **8** elementos de água (incluindo o polígono real da `Raia Olímpica`), **94** barreiras e **139** mobiliários (`bench`, `bicycle_parking`, `parking` etc.).
- No dataset atual há **48** nós `highway=crossing`; **26** têm indicação de travessia marcada (`crossing:markings=yes|zebra` ou `crossing=zebra|marked`). Há **55** elementos `barrier=wall|fence` dentro das 94 barreiras filtradas.

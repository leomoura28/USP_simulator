# Overpass Turbo — Extração e Limpeza de Dados

## 1. Query atual (Prédios e Vias)

A extração atual em `data/raw/export.geojson` foi gerada no [Overpass Turbo](https://overpass-turbo.eu) cobrindo a Cidade Universitária e arredores:

```overpass
[out:json][timeout:25];
(
  way["building"]({{bbox}});
  way["highway"]({{bbox}});
);
out body;
>;
out skel qt;
```

---

## 2. Query expandida recomendada (Fase futura: Água, Parques e Árvores)

Quando quiser enriquecer o mapa com o contorno real da **Raia Olímpica**, **Rio Pinheiros**, **áreas verdes** (`landuse=grass`, `leisure=park`, `natural=wood`) e **árvores mapeadas** (`natural=tree`), rode a query abaixo e salve como `data/raw/export_full.geojson`:

```overpass
[out:json][timeout:45];
(
  way["building"]({{bbox}});
  relation["building"]({{bbox}});
  way["highway"]({{bbox}});
  way["waterway"]({{bbox}});
  way["natural"~"water|wood|tree_row"]({{bbox}});
  node["natural"="tree"]({{bbox}});
  way["landuse"~"grass|meadow|forest|recreation_ground"]({{bbox}});
  way["leisure"~"park|pitch|garden|sports_centre"]({{bbox}});
);
out body;
>;
out skel qt;
```

---

## 3. Como limpar o GeoJSON (Margem Oeste do Rio Pinheiros)

> **Atenção:** o Rio Pinheiros corta o mapa na diagonal (NO → SE). Um corte vertical simples por longitude (ex: `-46.712`) **não remove** Alto de Pinheiros.

O script `tools/filter_geojson.py` usa a polilinha real da margem leste (`Ciclovia do Rio Pinheiros`) + `Shapely` (`representative_point()` e `make_valid()`) para separar corretamente tudo que está do lado USP/Butantan:

```powershell
python tools/filter_geojson.py
```

### Saídas geradas em `data/clean/`
- `data/clean/usp_buildings_clean.geojson` — **324** polígonos de prédios da margem oeste, já enriquecidos com `estimated_height_m`, `height_source` e `footprint_area_m2` (artefatos `< 12 m²` descartados).
- `data/clean/usp_west_bank_clean.geojson` — **1.367** features (**324** prédios + **1.043** vias) da margem oeste, sem nenhum prédio ou rua de Alto de Pinheiros.

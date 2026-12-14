"""Filter and prepare Overpass Turbo GeoJSON for Poli / USP 3D rendering.

Supports both the full-campus west-bank mode and the focused Poli / Reitoria /
FEA / ECA high-detail slice:
- Drops regional multi-city relations (e.g. Dutra, bus routes, administrative boundaries)
- Keeps features inside the tight campus bbox (buildings, highways, crossings,
  bus stops, street lamps, trees, tree_rows, grass/gardens, barriers, amenities,
  and Raia Olímpica / Rio Pinheiros)
- Enriches buildings with `estimated_height_m`, `height_source`, and `footprint_area_m2`
"""

from __future__ import annotations

import argparse
import json
import math
from collections import Counter
from pathlib import Path
from typing import Any

from shapely.geometry import box, shape
from shapely.validation import make_valid

# Tight Poli / Reitoria / FEA / ECA campus bounding box (with small margin for
# perimeter avenues and Raia Olímpica).
DEFAULT_CAMPUS_BBOX = (-46.7365, -23.5608, -46.7225, -23.5500)
MAX_FEATURE_SPAN_DEG = 0.035

# Fallback east-bank polyline (lon, lat) traced along Ciclovia do Rio Pinheiros
# (north -> south) in case the input dataset omits that feature.
FALLBACK_RIVER_EAST_BANK: list[tuple[float, float]] = [
    (-46.7342413, -23.5456989),
    (-46.7298093, -23.5489333),
    (-46.7220202, -23.5527788),
    (-46.7135444, -23.5568898),
    (-46.7119686, -23.5577599),
    (-46.7079547, -23.5596730),
    (-46.7056792, -23.5615193),
    (-46.7036178, -23.5654055),
    (-46.7016564, -23.5705409),
    (-46.6915981, -23.5891588),
]

# ~55 m west of the east-bank Ciclovia places the cut inside the river channel.
DEFAULT_RIVER_LON_OFFSET = -0.0005

DEFAULT_HEIGHT_BY_BUILDING_TYPE: dict[str, float] = {
    "roof": 4.0,
    "greenhouse": 4.0,
    "storage_tank": 6.0,
    "retail": 4.5,
    "school": 7.5,
    "civic": 8.0,
    "sports_centre": 10.0,
    "grandstand": 9.0,
    "hospital": 12.0,
    "university": 12.0,
    "dormitory": 18.0,
    "construction": 8.0,
    "yes": 8.0,
}

# Approximate metres per degree around Poli/USP latitude (-23.5554 deg).
REF_LAT_DEG = -23.5554
METERS_PER_DEG_LAT = 110_750.0
METERS_PER_DEG_LON = 111_320.0 * math.cos(math.radians(REF_LAT_DEG))


def extract_river_polyline(features: list[dict[str, Any]]) -> list[tuple[float, float]]:
    """Return the (lon, lat) polyline of Ciclovia do Rio Pinheiros if present."""
    candidates: list[list[tuple[float, float]]] = []
    for feat in features:
        props = feat.get("properties") or {}
        geom = feat.get("geometry") or {}
        if props.get("name") == "Ciclovia do Rio Pinheiros" and geom.get("type") == "LineString":
            pts = [(float(p[0]), float(p[1])) for p in geom.get("coordinates", [])]
            if len(pts) >= 2:
                candidates.append(pts)
    if not candidates:
        return FALLBACK_RIVER_EAST_BANK
    longest = max(candidates, key=len)
    # Ensure north -> south ordering (descending latitude).
    if longest[0][1] < longest[-1][1]:
        longest = list(reversed(longest))
    return longest


def river_cutoff_lon_at_lat(
    lat: float,
    river_pts: list[tuple[float, float]],
    lon_offset: float,
) -> float:
    """Interpolate the Pinheiros River east-bank longitude at `lat` plus `lon_offset`."""
    if lat >= river_pts[0][1]:
        lon0, lat0 = river_pts[0]
        # Use a stable NW segment to extrapolate slightly north of the polyline start.
        lon1, lat1 = river_pts[min(11, len(river_pts) - 1)]
        slope = (lon0 - lon1) / (lat0 - lat1) if lat0 != lat1 else 0.0
        return lon0 + (lat - lat0) * slope + lon_offset

    for i in range(len(river_pts) - 1):
        lon1, lat1 = river_pts[i]
        lon2, lat2 = river_pts[i + 1]
        if lat1 >= lat >= lat2:
            t = (lat1 - lat) / (lat1 - lat2) if lat1 != lat2 else 0.0
            return lon1 + t * (lon2 - lon1) + lon_offset

    return river_pts[-1][0] + lon_offset


def parse_positive_float(raw: Any) -> float | None:
    """Parse an OSM numeric tag like '12', '12.5 m', or '3,5'."""
    if raw is None:
        return None
    token = str(raw).strip().split()[0].replace(",", ".")
    try:
        val = float(token)
    except ValueError:
        return None
    return val if math.isfinite(val) and val > 0 else None


def resolve_building_height(props: dict[str, Any]) -> tuple[float, str]:
    """Resolve building height in metres and return (height_m, source)."""
    explicit = parse_positive_float(props.get("height"))
    if explicit is not None:
        return round(explicit, 2), "osm:height"

    levels = parse_positive_float(props.get("building:levels"))
    if levels is not None:
        return round(levels * 3.5 + 1.5, 2), "osm:levels"

    btype = str(props.get("building", "yes"))
    return DEFAULT_HEIGHT_BY_BUILDING_TYPE.get(btype, 8.0), f"fallback:{btype}"


def polygon_area_m2(geom: Any) -> float:
    """Compute approximate planar footprint area in square metres."""
    minx, miny, maxx, maxy = geom.bounds
    if maxx == minx or maxy == miny:
        return 0.0
    # geom.area is in deg^2; scale by local metres/deg for accurate footprint m^2.
    return round(float(geom.area) * METERS_PER_DEG_LON * METERS_PER_DEG_LAT, 2)


def classify_feature(props: dict[str, Any]) -> str:
    """Classify an OSM GeoJSON feature into semantic rendering layers."""
    if "building" in props:
        return "building"
    if "highway" in props:
        return "highway"
    if props.get("natural") in ("tree", "tree_row"):
        return "vegetation"
    if props.get("landuse") in ("grass", "meadow", "forest") or props.get("leisure") in ("garden", "park", "pitch"):
        return "green_area"
    if props.get("natural") == "water" or "waterway" in props:
        return "water"
    if "barrier" in props:
        return "barrier"
    if "amenity" in props:
        return "amenity"
    return "other"


def is_in_tight_bbox(geom: Any, bbox_geom: Any) -> bool:
    """Keep local campus features intersecting the tight bbox and drop giant relations."""
    minx, miny, maxx, maxy = geom.bounds
    if (maxx - minx) > MAX_FEATURE_SPAN_DEG or (maxy - miny) > MAX_FEATURE_SPAN_DEG:
        return False
    return geom.intersects(bbox_geom)


def validate_geometry(raw_geom: dict[str, Any]) -> Any | None:
    """Parse and repair a GeoJSON geometry with Shapely if invalid."""
    if not raw_geom:
        return None
    geom = shape(raw_geom)
    if geom.is_empty:
        return None
    if not geom.is_valid:
        geom = make_valid(geom)
        if geom.is_empty:
            return None
    return geom


def is_west_bank(
    geom: Any,
    river_pts: list[tuple[float, float]],
    lon_offset: float,
) -> bool:
    """Return True if the geometry's representative point lies west/SW of the river."""
    pt = geom.representative_point()
    return pt.x < river_cutoff_lon_at_lat(pt.y, river_pts, lon_offset)


def build_feature_collection(
    raw_data: dict[str, Any],
    features: list[dict[str, Any]],
    filter_meta: dict[str, Any],
) -> dict[str, Any]:
    """Build a GeoJSON FeatureCollection preserving top-level provenance metadata."""
    out: dict[str, Any] = {"type": "FeatureCollection"}
    for key in ("generator", "copyright", "timestamp", "crs"):
        if key in raw_data:
            out[key] = raw_data[key]
    out["filter"] = filter_meta
    out["features"] = features
    return out


def process_geojson(
    input_path: Path,
    output_buildings_path: Path | None,
    output_world_path: Path | None,
    lon_offset: float,
    min_building_area_m2: float,
) -> dict[str, Any]:
    """Filter `input_path` to west-bank USP/Butantan features and write outputs."""
    resolved_in = input_path.resolve()
    for out_path in (output_buildings_path, output_world_path):
        if out_path is not None and out_path.resolve() == resolved_in:
            raise ValueError(f"Refusing to overwrite input file: {out_path}")

    with input_path.open("r", encoding="utf-8") as f:
        raw_data = json.load(f)

    raw_features = raw_data.get("features", [])
    river_pts = extract_river_polyline(raw_features)
    campus_box = box(*DEFAULT_CAMPUS_BBOX)

    kept_world: list[dict[str, Any]] = []
    kept_buildings: list[dict[str, Any]] = []
    kept_counts: Counter[str] = Counter()
    removed_counts: Counter[str] = Counter()
    height_sources: Counter[str] = Counter()
    repaired_geoms = 0
    dropped_tiny_buildings = 0

    for feat in raw_features:
        props = dict(feat.get("properties") or {})
        category = classify_feature(props)
        if category == "other" or props.get("route") or props.get("boundary"):
            removed_counts[category] += 1
            continue
        geom = validate_geometry(feat.get("geometry"))
        if geom is None:
            removed_counts[category] += 1
            continue
        if not shape(feat.get("geometry")).is_valid:
            repaired_geoms += 1

        if not is_in_tight_bbox(geom, campus_box):
            removed_counts[category] += 1
            continue

        if category != "water" and not is_west_bank(geom, river_pts, lon_offset):
            removed_counts[category] += 1
            continue

        if category == "building":
            if geom.geom_type not in ("Polygon", "MultiPolygon"):
                removed_counts[category] += 1
                continue
            area_m2 = polygon_area_m2(geom)
            if area_m2 < min_building_area_m2:
                dropped_tiny_buildings += 1
                removed_counts[category] += 1
                continue
            height_m, h_source = resolve_building_height(props)
            height_sources[h_source.split(":")[0]] += 1
            enriched_props = {
                **props,
                "estimated_height_m": height_m,
                "height_source": h_source,
                "footprint_area_m2": area_m2,
            }
            building_feat = {**feat, "properties": enriched_props}
            kept_buildings.append(building_feat)
            kept_world.append(building_feat)
        else:
            kept_world.append(feat)

        kept_counts[category] += 1

    base_meta = {
        "source": input_path.name,
        "method": "river_east_bank_polyline",
        "river_lon_offset_deg": lon_offset,
        "min_building_area_m2": min_building_area_m2,
        "repaired_geometries": repaired_geoms,
        "dropped_tiny_buildings": dropped_tiny_buildings,
        "total_input_features": len(raw_features),
        "kept_by_category": dict(kept_counts),
        "removed_by_category": dict(removed_counts),
        "building_height_sources": dict(height_sources),
    }

    if output_buildings_path is not None:
        meta_b = {**base_meta, "dataset": "buildings_only", "output_features": len(kept_buildings)}
        out_b = build_feature_collection(raw_data, kept_buildings, meta_b)
        with output_buildings_path.open("w", encoding="utf-8") as f:
            json.dump(out_b, f, ensure_ascii=False, indent=2)

    if output_world_path is not None:
        meta_w = {**base_meta, "dataset": "west_bank_world", "output_features": len(kept_world)}
        out_w = build_feature_collection(raw_data, kept_world, meta_w)
        with output_world_path.open("w", encoding="utf-8") as f:
            json.dump(out_w, f, ensure_ascii=False, indent=2)

    return base_meta


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Filter Overpass GeoJSON to the USP/Butantan side of Rio Pinheiros."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("data/raw/export.geojson"),
        help="Raw Overpass GeoJSON input",
    )
    parser.add_argument(
        "--output-buildings",
        type=Path,
        default=Path("data/clean/usp_buildings_clean.geojson"),
        help="Output path for buildings-only GeoJSON",
    )
    parser.add_argument(
        "--output-world",
        type=Path,
        default=Path("data/clean/usp_west_bank_clean.geojson"),
        help="Output path for full west-bank GeoJSON (buildings + highways)",
    )
    parser.add_argument(
        "--buildings-only",
        action="store_true",
        help="Only write --output-buildings (skip --output-world)",
    )
    parser.add_argument(
        "--lon-offset",
        type=float,
        default=DEFAULT_RIVER_LON_OFFSET,
        help="Longitude offset (deg) from river east bank polyline (negative = further west)",
    )
    parser.add_argument(
        "--min-area-m2",
        type=float,
        default=12.0,
        help="Minimum building footprint area in m^2 to keep (drops tiny OSM noise)",
    )
    args = parser.parse_args()

    out_world = None if args.buildings_only else args.output_world
    summary = process_geojson(
        input_path=args.input,
        output_buildings_path=args.output_buildings,
        output_world_path=out_world,
        lon_offset=args.lon_offset,
        min_building_area_m2=args.min_area_m2,
    )

    print(f"Input:   {args.input} ({summary['total_input_features']} features)")
    print(f"Kept:    {summary['kept_by_category']}")
    print(f"Removed: {summary['removed_by_category']} (tiny dropped: {summary['dropped_tiny_buildings']})")
    print(f"Heights: {summary['building_height_sources']}")
    print(f"Wrote buildings -> {args.output_buildings}")
    if out_world is not None:
        print(f"Wrote world     -> {out_world}")


if __name__ == "__main__":
    main()

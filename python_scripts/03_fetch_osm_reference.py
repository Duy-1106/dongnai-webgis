import json
import math
import os
import time
import urllib.error
import urllib.parse
import urllib.request

# =========================================================================
# BUOC 1.2: TAI DU LIEU NEN THAM KHAO TU OPENSTREETMAP (OVERPASS API)
# - Duong giao thong chinh tinh Dong Nai (cao toc, quoc lo, tinh lo)
# - Song, kenh, ho lon tinh Dong Nai (Ho Tri An, song Dong Nai, La Nga...)
# Luu y: Day la du lieu nen tham khao hien trang (ODbL 1.0 - OpenStreetMap)
# =========================================================================

OUT_DIR = r"C:\dongnai-webgis\data\01_raw\osm"
os.makedirs(OUT_DIR, exist_ok=True)

# Bao trum toan bo ranh gioi tinh Dong Nai (se cat chinh xac bang PostGIS ST_Intersection)
BBOX = "10.50,106.70,11.60,107.60"

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]


def query_overpass(ql: str, label: str) -> dict:
    payload = urllib.parse.urlencode({"data": ql}).encode("utf-8")
    last_err = None
    for idx, url in enumerate(OVERPASS_ENDPOINTS, start=1):
        print(f"  [{label}] Dang truy van server {idx}/{len(OVERPASS_ENDPOINTS)}: {url}")
        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "User-Agent": "DongNai-WebGIS-Thesis/1.0 (HCMUNRE academic project)",
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                raw = resp.read().decode("utf-8")
                data = json.loads(raw)
                elems = data.get("elements", [])
                print(f"  [{label}] Thanh cong! Nhan duoc {len(elems):,} doi tuong OSM.")
                return data
        except Exception as exc:
            last_err = exc
            print(f"  [{label}] Server {idx} loi ({exc}), thu server ke tiep...")
            time.sleep(2)
    raise RuntimeError(f"Khong the tai du lieu '{label}' tu Overpass API: {last_err}")


def round_coord(lon: float, lat: float) -> list[float]:
    return [round(lon, 5), round(lat, 5)]


def simplify_line(coords: list[list[float]], tol: float = 0.00006) -> list[list[float]]:
    """Douglas-Peucker don gian de giam kich thuoc GeoJSON (~6m do lech toi da)."""
    if len(coords) <= 2:
        return coords

    def perp_dist(pt, a, b):
        dx = b[0] - a[0]
        dy = b[1] - a[1]
        if dx == 0 and dy == 0:
            return math.hypot(pt[0] - a[0], pt[1] - a[1])
        t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)
        t = max(0.0, min(1.0, t))
        return math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy))

    stack = [(0, len(coords) - 1)]
    keep = [False] * len(coords)
    keep[0] = True
    keep[-1] = True

    while stack:
        s, e = stack.pop()
        max_d = 0.0
        idx = -1
        for i in range(s + 1, e):
            d = perp_dist(coords[i], coords[s], coords[e])
            if d > max_d:
                max_d = d
                idx = i
        if max_d > tol and idx != -1:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))

    return [coords[i] for i, k in enumerate(keep) if k]


def stitch_rings(segments: list[list[list[float]]]) -> list[list[list[float]]]:
    """Noi cac doan way thanh vong polygon khep kin cho OSM multipolygon (vd: Ho Tri An)."""
    remaining = [seg for seg in segments if len(seg) >= 2]
    rings = []

    def pt_close(a, b, eps=1e-5):
        return abs(a[0] - b[0]) <= eps and abs(a[1] - b[1]) <= eps

    while remaining:
        current = list(remaining.pop(0))
        changed = True
        while changed and not pt_close(current[0], current[-1]):
            changed = False
            for i, seg in enumerate(remaining):
                if pt_close(current[-1], seg[0]):
                    current.extend(seg[1:])
                    remaining.pop(i)
                    changed = True
                    break
                if pt_close(current[-1], seg[-1]):
                    current.extend(list(reversed(seg[:-1])))
                    remaining.pop(i)
                    changed = True
                    break
                if pt_close(current[0], seg[-1]):
                    current = seg[:-1] + current
                    remaining.pop(i)
                    changed = True
                    break
                if pt_close(current[0], seg[0]):
                    current = list(reversed(seg[1:])) + current
                    remaining.pop(i)
                    changed = True
                    break

        if len(current) >= 4:
            if not pt_close(current[0], current[-1]):
                current.append(current[0])
            else:
                current[-1] = current[0]
            simp = simplify_line(current, tol=0.00008)
            if len(simp) >= 4:
                simp[-1] = simp[0]
                rings.append(simp)
    return rings


def road_group(hw: str) -> str:
    if hw in ("motorway", "motorway_link"):
        return "Cao tốc"
    if hw in ("trunk", "trunk_link"):
        return "Quốc lộ"
    if hw in ("primary", "primary_link"):
        return "Đường trục chính"
    return "Tỉnh lộ"


def fetch_roads() -> int:
    print("\n=== 1. TAI MANG LUOI DUONG GIAO THONG CHINH (OPENSTREETMAP) ===")
    ql = f"""
    [out:json][timeout:90];
    (
      way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|secondary)$"]({BBOX});
    );
    out body geom;
    """
    data = query_overpass(ql, "Giao thông")
    features = []
    for el in data.get("elements", []):
        if el.get("type") != "way":
            continue
        geom = el.get("geometry") or []
        if len(geom) < 2:
            continue
        coords = [round_coord(p["lon"], p["lat"]) for p in geom]
        coords = simplify_line(coords, tol=0.00005)
        if len(coords) < 2:
            continue
        tags = el.get("tags") or {}
        hw = tags.get("highway", "secondary")
        features.append({
            "type": "Feature",
            "properties": {
                "osm_id": el["id"],
                "name": tags.get("name") or tags.get("ref") or road_group(hw),
                "ref": tags.get("ref") or "",
                "highway": hw,
                "road_group": road_group(hw),
                "source": "OpenStreetMap (nền tham khảo hiện tại)",
            },
            "geometry": {"type": "LineString", "coordinates": coords},
        })

    out_path = os.path.join(OUT_DIR, "dongnai_roads_osm.geojson")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False)
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"  Da luu {len(features):,} tuyen duong -> {out_path} ({size_kb:,.1f} KB)")
    return len(features)


def fetch_waterways() -> int:
    print("\n=== 2. TAI SONG, SUOI, KENH CHINH (OPENSTREETMAP) ===")
    ql = f"""
    [out:json][timeout:90];
    (
      way["waterway"~"^(river|canal)$"]({BBOX});
    );
    out body geom;
    """
    data = query_overpass(ql, "Sông ngòi")
    features = []
    for el in data.get("elements", []):
        if el.get("type") != "way":
            continue
        geom = el.get("geometry") or []
        if len(geom) < 2:
            continue
        coords = [round_coord(p["lon"], p["lat"]) for p in geom]
        coords = simplify_line(coords, tol=0.00006)
        if len(coords) < 2:
            continue
        tags = el.get("tags") or {}
        wtype = tags.get("waterway", "river")
        features.append({
            "type": "Feature",
            "properties": {
                "osm_id": el["id"],
                "name": tags.get("name") or ("Sông" if wtype == "river" else "Kênh/Suối"),
                "water_type": wtype,
                "source": "OpenStreetMap (nền tham khảo hiện tại)",
            },
            "geometry": {"type": "LineString", "coordinates": coords},
        })

    out_path = os.path.join(OUT_DIR, "dongnai_waterways_osm.geojson")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False)
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"  Da luu {len(features):,} tuyen song/kenh -> {out_path} ({size_kb:,.1f} KB)")
    return len(features)


def fetch_lakes() -> int:
    print("\n=== 3. TAI HO CHUA & MAT NUOC LON (HO TRI AN, SONG DONG NAI...) ===")
    ql = f"""
    [out:json][timeout:90];
    (
      way["natural"="water"]["water"~"^(reservoir|lake|river)$"]({BBOX});
      relation["natural"="water"]["water"~"^(reservoir|lake|river)$"]({BBOX});
      way["natural"="water"]["name"]({BBOX});
      relation["natural"="water"]["name"]({BBOX});
    );
    out body geom;
    """
    data = query_overpass(ql, "Hồ & Mặt nước")
    seen_ids = set()
    features = []

    for el in data.get("elements", []):
        key = (el.get("type"), el.get("id"))
        if key in seen_ids:
            continue
        seen_ids.add(key)
        tags = el.get("tags") or {}
        name = tags.get("name") or "Hồ / Mặt nước"
        wtype = tags.get("water") or "water"

        if el.get("type") == "way":
            geom = el.get("geometry") or []
            if len(geom) < 4:
                continue
            coords = [round_coord(p["lon"], p["lat"]) for p in geom]
            if coords[0] != coords[-1]:
                coords.append(coords[0])
            coords = simplify_line(coords, tol=0.00008)
            if len(coords) < 4:
                continue
            coords[-1] = coords[0]
            features.append({
                "type": "Feature",
                "properties": {
                    "osm_id": el["id"],
                    "name": name,
                    "water_type": wtype,
                    "source": "OpenStreetMap (nền tham khảo hiện tại)",
                },
                "geometry": {"type": "Polygon", "coordinates": [coords]},
            })

        elif el.get("type") == "relation":
            outer_segs = []
            for mem in el.get("members") or []:
                if mem.get("type") != "way":
                    continue
                if mem.get("role") not in ("outer", ""):
                    continue
                mgeom = mem.get("geometry") or []
                if len(mgeom) >= 2:
                    outer_segs.append([round_coord(p["lon"], p["lat"]) for p in mgeom])
            rings = stitch_rings(outer_segs)
            if not rings:
                continue
            geom_obj = (
                {"type": "Polygon", "coordinates": [rings[0]]}
                if len(rings) == 1
                else {"type": "MultiPolygon", "coordinates": [[r] for r in rings]}
            )
            features.append({
                "type": "Feature",
                "properties": {
                    "osm_id": el["id"],
                    "name": name,
                    "water_type": wtype,
                    "source": "OpenStreetMap (nền tham khảo hiện tại)",
                },
                "geometry": geom_obj,
            })

    out_path = os.path.join(OUT_DIR, "dongnai_lakes_osm.geojson")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False)
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"  Da luu {len(features):,} vung ho/mat nuoc -> {out_path} ({size_kb:,.1f} KB)")
    return len(features)


if __name__ == "__main__":
    t0 = time.time()
    n_roads = fetch_roads()
    time.sleep(2)
    n_rivers = fetch_waterways()
    time.sleep(2)
    n_lakes = fetch_lakes()
    print("\n=== TONG KET BUOC 1.2 (DU LIEU NEN OPENSTREETMAP) ===")
    print(f"  - Tuyen duong giao thong chinh : {n_roads:,}")
    print(f"  - Tuyen song / kenh / suoi     : {n_rivers:,}")
    print(f"  - Ho chua / mat nuoc lon       : {n_lakes:,}")
    print(f"  - Thoi gian thuc hien          : {time.time() - t0:.1f} giay")

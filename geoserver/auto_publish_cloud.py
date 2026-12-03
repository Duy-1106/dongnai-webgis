import base64
import json
import os
import time
import urllib.error
import urllib.request

# =========================================================================
# TU DONG XUAT BAN DU 13 LOP BAN DO + 8 STYLE SLD KHI GEOSERVER CLOUD BAT
# Ho tro dong cong PORT dong (Railway / Render / VPS) & Neon PostGIS SSL
# =========================================================================

GS_PORT = os.environ.get("PORT", "8080").strip()
GS_BASE = f"http://127.0.0.1:{GS_PORT}/geoserver"
GS_REST = f"{GS_BASE}/rest"
GS_USER = os.environ.get("GEOSERVER_ADMIN_USER", "admin")
GS_PASS = os.environ.get("GEOSERVER_ADMIN_PASSWORD", "geoserver")
WORKSPACE = "dongnai"

STYLES_DIR = "/opt/dongnai_styles"
LC_DIR = "/opt/dongnai_data/landcover"
CHANGE_DIR = "/opt/dongnai_data/change"

AUTH_HEADER = "Basic " + base64.b64encode(f"{GS_USER}:{GS_PASS}".encode("utf-8")).decode("ascii")


def rest_call(method, path, data=None, content_type="application/json", accept="application/json"):
    url = path if path.startswith("http") else f"{GS_REST}{path}"
    body = data.encode("utf-8") if isinstance(data, str) else data
    headers = {"Authorization": AUTH_HEADER}
    if content_type:
        headers["Content-Type"] = content_type
    if accept:
        headers["Accept"] = accept
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as e:
        return 0, str(e).encode("utf-8")


def wait_for_geoserver(max_wait=240):
    print(f"[auto_publish] Dang cho GeoServer khoi dong tren cong {GS_PORT}...", flush=True)
    t0 = time.time()
    while time.time() - t0 < max_wait:
        st, _ = rest_call("GET", "/about/version.json")
        if st == 200:
            print(f"[auto_publish] GeoServer da san sang sau {time.time() - t0:.1f}s!", flush=True)
            return True
        time.sleep(3)
    print("[auto_publish] Het thoi gian cho GeoServer!", flush=True)
    return False


def set_default_style(layer_name, style_name):
    payload = json.dumps({"layer": {"defaultStyle": {"name": style_name}}})
    st, _ = rest_call("PUT", f"/layers/{WORKSPACE}:{layer_name}", payload)
    return st in (200, 201)


def main():
    if not wait_for_geoserver():
        return

    st_ws, _ = rest_call("POST", "/workspaces", json.dumps({"workspace": {"name": WORKSPACE}}))
    print(f"[auto_publish] Workspace '{WORKSPACE}': HTTP {st_ws}", flush=True)

    for fname in sorted(os.listdir(STYLES_DIR)):
        if not fname.endswith(".sld"):
            continue
        sname = fname[:-4]
        with open(os.path.join(STYLES_DIR, fname), "r", encoding="utf-8") as f:
            sld_xml = f.read()
        st, _ = rest_call("POST", f"/styles?name={sname}", sld_xml, content_type="application/vnd.ogc.sld+xml; charset=utf-8")
        if st not in (200, 201):
            st, _ = rest_call("PUT", f"/styles/{sname}", sld_xml, content_type="application/vnd.ogc.sld+xml; charset=utf-8")
        print(f"[auto_publish] Style '{sname}': HTTP {st}", flush=True)

    rasters = [
        (f"landcover_{y}", f"Lớp phủ đất Đồng Nai năm {y} (10m)", f"{LC_DIR}/dongnai_landcover_{y}_10m.tif", "dongnai_landcover")
        for y in range(2020, 2026)
    ] + [
        ("change_2020_2025", "Biến động lớp phủ Đồng Nai 2020-2025 (10m)", f"{CHANGE_DIR}/dongnai_change_2020_2025_10m.tif", "dongnai_change")
    ]

    for lname, title, fpath, sname in rasters:
        if not os.path.exists(fpath):
            print(f"[auto_publish] Bo qua {lname} (khong thay file {fpath})", flush=True)
            continue
        cs_payload = json.dumps({
            "coverageStore": {
                "name": lname,
                "type": "GeoTIFF",
                "enabled": True,
                "workspace": WORKSPACE,
                "url": f"file:{fpath}",
            }
        })
        st_cs, _ = rest_call("POST", f"/workspaces/{WORKSPACE}/coveragestores", cs_payload)
        if st_cs not in (200, 201):
            st_cs, _ = rest_call("PUT", f"/workspaces/{WORKSPACE}/coveragestores/{lname}", cs_payload)

        cov_payload = json.dumps({
            "coverage": {"name": lname, "title": title, "srs": "EPSG:32648", "enabled": True}
        })
        st_cov, _ = rest_call("POST", f"/workspaces/{WORKSPACE}/coveragestores/{lname}/coverages", cov_payload)
        if st_cov not in (200, 201):
            st_cov, _ = rest_call("PUT", f"/workspaces/{WORKSPACE}/coveragestores/{lname}/coverages/{lname}?recalculate=nativebbox,latlonbbox", cov_payload)
        ok_st = set_default_style(lname, sname)
        print(f"[auto_publish] Raster '{lname}': store={st_cs}, cov={st_cov}, style={ok_st}", flush=True)

    pg_host = os.environ.get("PG_HOST", "").strip()
    pg_port = os.environ.get("PG_PORT", "5432").strip()
    pg_db = os.environ.get("PG_DATABASE", "neondb").strip()
    pg_user = os.environ.get("PG_USER", "").strip()
    pg_pass = os.environ.get("PG_PASSWORD", "").strip()

    if pg_host and pg_user and pg_pass:
        store_name = "dongnai_postgis"
        ds_payload = json.dumps({
            "dataStore": {
                "name": store_name,
                "type": "PostGIS",
                "enabled": True,
                "connectionParameters": {
                    "entry": [
                        {"@key": "dbtype", "$": "postgis"},
                        {"@key": "host", "$": pg_host},
                        {"@key": "port", "$": pg_port},
                        {"@key": "database", "$": pg_db},
                        {"@key": "schema", "$": "public"},
                        {"@key": "user", "$": pg_user},
                        {"@key": "passwd", "$": pg_pass},
                        {"@key": "SSL mode", "$": "require"},
                        {"@key": "Loose bbox", "$": "true"},
                        {"@key": "validate connections", "$": "true"},
                        {"@key": "Expose primary keys", "$": "true"},
                    ]
                },
            }
        })
        st_ds, _ = rest_call("POST", f"/workspaces/{WORKSPACE}/datastores", ds_payload)
        if st_ds not in (200, 201):
            st_ds, _ = rest_call("PUT", f"/workspaces/{WORKSPACE}/datastores/{store_name}", ds_payload)
        print(f"[auto_publish] PostGIS store '{store_name}': HTTP {st_ds}", flush=True)

        vector_layers = [
            ("admin_province", "Ranh giới tỉnh Đồng Nai", "dongnai_province"),
            ("v_districts_summary", "Ranh giới 11 huyện/TP Đồng Nai", "dongnai_districts"),
            ("change_hotspots_1km", "Điểm nóng biến động 1km (2020-2025)", "dongnai_hotspots"),
            ("osm_roads_ref", "Đường giao thông chính Đồng Nai (OSM)", "dongnai_osm_roads"),
            ("osm_waterways_ref", "Sông, suối, kênh chính Đồng Nai (OSM)", "dongnai_osm_waterways"),
            ("osm_lakes_ref", "Hồ chứa & mặt nước lớn Đồng Nai (OSM)", "dongnai_osm_lakes"),
        ]
        for tbl, title, sname in vector_layers:
            ft_payload = json.dumps({
                "featureType": {
                    "name": tbl,
                    "nativeName": tbl,
                    "title": title,
                    "srs": "EPSG:4326",
                    "enabled": True,
                }
            })
            st_ft, _ = rest_call("POST", f"/workspaces/{WORKSPACE}/datastores/{store_name}/featuretypes", ft_payload)
            if st_ft not in (200, 201):
                st_ft, _ = rest_call("PUT", f"/workspaces/{WORKSPACE}/datastores/{store_name}/featuretypes/{tbl}?recalculate=nativebbox,latlonbbox", ft_payload)
            ok_st = set_default_style(tbl, sname)
            print(f"[auto_publish] Vector '{tbl}': ft={st_ft}, style={ok_st}", flush=True)
    else:
        print("[auto_publish] Chua cau hinh PG_HOST/PG_USER/PG_PASSWORD -> chi xuat ban 7 lop Raster.", flush=True)

    print("[auto_publish] === HOAN TAT XUAT BAN GEOSERVER CLOUD ===", flush=True)


if __name__ == "__main__":
    main()

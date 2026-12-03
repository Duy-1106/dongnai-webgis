import base64
import json
import os
import urllib.error
import urllib.request

# =========================================================================
# BUOC 1.3b: XUAT BAN 3 LOP NEN THAM KHAO OSM TU POSTGIS LEN GEOSERVER
# - dongnai:osm_roads_ref      (Duong giao thong chinh)
# - dongnai:osm_waterways_ref  (Song, suoi, kenh chinh)
# - dongnai:osm_lakes_ref      (Ho chua & mat nuoc lon)
# =========================================================================

GS_BASE = "http://localhost:8080/geoserver"
GS_REST = f"{GS_BASE}/rest"
GS_USER = "admin"
GS_PASS = "geoserver"
WORKSPACE = "dongnai"
STYLES_DIR = r"C:\dongnai-webgis\geoserver_styles"

os.makedirs(STYLES_DIR, exist_ok=True)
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
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


SLD_STYLES = {
    "dongnai_osm_roads": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>dongnai_osm_roads</Name>
    <UserStyle>
      <Title>Đường giao thông chính Đồng Nai (OSM tham khảo)</Title>
      <FeatureTypeStyle>
        <Rule>
          <Title>Cao tốc</Title>
          <ogc:Filter>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>road_group</ogc:PropertyName>
              <ogc:Literal>Cao tốc</ogc:Literal>
            </ogc:PropertyIsEqualTo>
          </ogc:Filter>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#7C2D12</CssParameter>
              <CssParameter name="stroke-width">3.2</CssParameter>
              <CssParameter name="stroke-opacity">0.9</CssParameter>
            </Stroke>
          </LineSymbolizer>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#F97316</CssParameter>
              <CssParameter name="stroke-width">1.8</CssParameter>
              <CssParameter name="stroke-opacity">0.95</CssParameter>
            </Stroke>
          </LineSymbolizer>
        </Rule>
        <Rule>
          <Title>Quốc lộ</Title>
          <ogc:Filter>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>road_group</ogc:PropertyName>
              <ogc:Literal>Quốc lộ</ogc:Literal>
            </ogc:PropertyIsEqualTo>
          </ogc:Filter>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#78350F</CssParameter>
              <CssParameter name="stroke-width">2.4</CssParameter>
              <CssParameter name="stroke-opacity">0.85</CssParameter>
            </Stroke>
          </LineSymbolizer>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#FBBF24</CssParameter>
              <CssParameter name="stroke-width">1.3</CssParameter>
              <CssParameter name="stroke-opacity">0.95</CssParameter>
            </Stroke>
          </LineSymbolizer>
        </Rule>
        <Rule>
          <Title>Đường trục chính</Title>
          <ogc:Filter>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>road_group</ogc:PropertyName>
              <ogc:Literal>Đường trục chính</ogc:Literal>
            </ogc:PropertyIsEqualTo>
          </ogc:Filter>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#1E293B</CssParameter>
              <CssParameter name="stroke-width">1.3</CssParameter>
              <CssParameter name="stroke-opacity">0.75</CssParameter>
            </Stroke>
          </LineSymbolizer>
        </Rule>
        <Rule>
          <Title>Tỉnh lộ</Title>
          <ogc:Filter>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>road_group</ogc:PropertyName>
              <ogc:Literal>Tỉnh lộ</ogc:Literal>
            </ogc:PropertyIsEqualTo>
          </ogc:Filter>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#334155</CssParameter>
              <CssParameter name="stroke-width">0.85</CssParameter>
              <CssParameter name="stroke-opacity">0.60</CssParameter>
            </Stroke>
          </LineSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>""",

    "dongnai_osm_waterways": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>dongnai_osm_waterways</Name>
    <UserStyle>
      <Title>Sông, suối, kênh chính Đồng Nai (OSM tham khảo)</Title>
      <FeatureTypeStyle>
        <Rule>
          <Title>Sông chính</Title>
          <ogc:Filter>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>water_type</ogc:PropertyName>
              <ogc:Literal>river</ogc:Literal>
            </ogc:PropertyIsEqualTo>
          </ogc:Filter>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#0369A1</CssParameter>
              <CssParameter name="stroke-width">1.8</CssParameter>
              <CssParameter name="stroke-opacity">0.9</CssParameter>
            </Stroke>
          </LineSymbolizer>
        </Rule>
        <Rule>
          <Title>Kênh / Suối</Title>
          <ogc:Filter>
            <ogc:PropertyIsNotEqualTo>
              <ogc:PropertyName>water_type</ogc:PropertyName>
              <ogc:Literal>river</ogc:Literal>
            </ogc:PropertyIsNotEqualTo>
          </ogc:Filter>
          <LineSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#38BDF8</CssParameter>
              <CssParameter name="stroke-width">1.0</CssParameter>
              <CssParameter name="stroke-opacity">0.8</CssParameter>
            </Stroke>
          </LineSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>""",

    "dongnai_osm_lakes": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>dongnai_osm_lakes</Name>
    <UserStyle>
      <Title>Hồ chứa &amp; mặt nước lớn Đồng Nai (OSM tham khảo)</Title>
      <FeatureTypeStyle>
        <Rule>
          <Title>Hồ &amp; mặt nước</Title>
          <PolygonSymbolizer>
            <Fill>
              <CssParameter name="fill">#0EA5E9</CssParameter>
              <CssParameter name="fill-opacity">0.32</CssParameter>
            </Fill>
            <Stroke>
              <CssParameter name="stroke">#0369A1</CssParameter>
              <CssParameter name="stroke-width">1.1</CssParameter>
              <CssParameter name="stroke-opacity">0.9</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>""",
}


def find_postgis_datastore():
    st, body = rest_call("GET", f"/workspaces/{WORKSPACE}/datastores.json")
    if st != 200:
        raise RuntimeError(f"Khong lay duoc danh sach datastore trong '{WORKSPACE}': HTTP {st}")
    data = json.loads(body.decode("utf-8"))
    stores = data.get("dataStores", {}).get("dataStore", [])
    if not stores:
        raise RuntimeError(f"Chua co PostGIS datastore nao trong workspace '{WORKSPACE}'.")
    return stores[0]["name"]


def upload_style(sname, sld_xml):
    sld_path = os.path.join(STYLES_DIR, f"{sname}.sld")
    with open(sld_path, "w", encoding="utf-8") as f:
        f.write(sld_xml)
    st, msg = rest_call(
        "POST",
        f"/styles?name={sname}",
        sld_xml,
        content_type="application/vnd.ogc.sld+xml; charset=utf-8",
    )
    if st not in (200, 201):
        st, msg = rest_call(
            "PUT",
            f"/styles/{sname}",
            sld_xml,
            content_type="application/vnd.ogc.sld+xml; charset=utf-8",
        )
    print(f"  Style '{sname}': HTTP {st} ({'OK' if st in (200, 201) else 'LOI'})")
    if st not in (200, 201):
        print(f"    Chi tiet: {msg.decode('utf-8', 'ignore')[:220]}")


def publish_postgis_layer(store_name, table_name, title, style_name):
    payload = json.dumps({
        "featureType": {
            "name": table_name,
            "nativeName": table_name,
            "title": title,
            "srs": "EPSG:4326",
            "enabled": True,
        }
    })
    st, msg = rest_call("POST", f"/workspaces/{WORKSPACE}/datastores/{store_name}/featuretypes", payload)
    if st not in (200, 201):
        st, msg = rest_call(
            "PUT",
            f"/workspaces/{WORKSPACE}/datastores/{store_name}/featuretypes/{table_name}?recalculate=nativebbox,latlonbbox",
            payload,
        )
    st_style, _ = rest_call(
        "PUT",
        f"/layers/{WORKSPACE}:{table_name}",
        json.dumps({"layer": {"defaultStyle": {"name": style_name}}}),
    )
    ok = st in (200, 201) and st_style in (200, 201)
    print(f"  Layer '{WORKSPACE}:{table_name}': publish={st}, style={st_style} ({'OK' if ok else 'LOI'})")
    if st not in (200, 201):
        print(f"    Chi tiet: {msg.decode('utf-8', 'ignore')[:220]}")


if __name__ == "__main__":
    print("=== 1. TIM POSTGIS DATASTORE TREN GEOSERVER ===")
    ds_name = find_postgis_datastore()
    print(f"  Su dung datastore PostGIS hien co: '{ds_name}'")

    print("\n=== 2. NAP 3 STYLE SLD CHO LOP NEN OSM ===")
    for sname, xml in SLD_STYLES.items():
        upload_style(sname, xml)

    print("\n=== 3. XUAT BAN 3 LOP NEN THAM KHAO OSM LEN GEOSERVER ===")
    publish_postgis_layer(ds_name, "osm_roads_ref", "Đường giao thông chính Đồng Nai (OSM)", "dongnai_osm_roads")
    publish_postgis_layer(ds_name, "osm_waterways_ref", "Sông, suối, kênh chính Đồng Nai (OSM)", "dongnai_osm_waterways")
    publish_postgis_layer(ds_name, "osm_lakes_ref", "Hồ chứa & mặt nước lớn Đồng Nai (OSM)", "dongnai_osm_lakes")

    print("\n=== 4. KIEM THU NHANH WMS GETMAP CHO 3 LOP OSM ===")
    wms_url = (
        f"{GS_BASE}/{WORKSPACE}/wms?service=WMS&version=1.1.1&request=GetMap"
        f"&layers={WORKSPACE}:osm_lakes_ref,{WORKSPACE}:osm_waterways_ref,{WORKSPACE}:osm_roads_ref"
        f"&bbox=106.7,10.5,107.6,11.6&width=512&height=512&srs=EPSG:4326&format=image/png&transparent=true"
    )
    st_wms, body_wms = rest_call("GET", wms_url, content_type=None, accept="image/png")
    print(f"  Test WMS GetMap (3 lop OSM): HTTP {st_wms} | PNG size = {len(body_wms):,} bytes")
    print("=== HOAN TAT BUOC 1.3 (TONG CONG 13 LOP BAN DO TREN GEOSERVER) ===")

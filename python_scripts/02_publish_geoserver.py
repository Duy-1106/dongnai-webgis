import base64
import json
import os
import urllib.error
import urllib.request

GS_BASE = "http://localhost:8080/geoserver"
GS_REST = f"{GS_BASE}/rest"
GS_USER = "admin"
GS_PASS = "geoserver"
WORKSPACE = "dongnai"

STYLES_DIR = r"C:\dongnai-webgis\geoserver_styles"
LC_DIR = r"C:\dongnai-webgis\data\03_processed\landcover"
CHANGE_DIR = r"C:\dongnai-webgis\data\03_processed\change"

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


SLD_FILES = {
    "dongnai_landcover": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <NamedLayer>
    <Name>dongnai_landcover</Name>
    <UserStyle>
      <Title>Lớp phủ đất tỉnh Đồng Nai (5 nhóm lớp)</Title>
      <FeatureTypeStyle>
        <Rule>
          <RasterSymbolizer>
            <Opacity>1.0</Opacity>
            <ColorMap type="values">
              <ColorMapEntry color="#000000" quantity="0" opacity="0.0" label="NoData"/>
              <ColorMapEntry color="#E53935" quantity="1" opacity="1.0" label="Đất xây dựng/đô thị"/>
              <ColorMapEntry color="#FBC02D" quantity="2" opacity="1.0" label="Đất nông nghiệp"/>
              <ColorMapEntry color="#2E7D32" quantity="3" opacity="1.0" label="Rừng/cây lâu năm"/>
              <ColorMapEntry color="#1E88E5" quantity="4" opacity="1.0" label="Mặt nước"/>
              <ColorMapEntry color="#A1887F" quantity="5" opacity="1.0" label="Đất trống/thảm phủ thấp"/>
            </ColorMap>
          </RasterSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>""",

    "dongnai_change": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <NamedLayer>
    <Name>dongnai_change</Name>
    <UserStyle>
      <Title>Biến động lớp phủ Đồng Nai 2020-2025</Title>
      <FeatureTypeStyle>
        <Rule>
          <RasterSymbolizer>
            <Opacity>1.0</Opacity>
            <ColorMap type="values">
              <ColorMapEntry color="#000000" quantity="0" opacity="0.0" label="NoData"/>
              <ColorMapEntry color="#ECEFF1" quantity="1" opacity="0.25" label="Ổn định (Không đổi)"/>
              <ColorMapEntry color="#D32F2F" quantity="2" opacity="0.95" label="Đô thị hóa mới"/>
              <ColorMapEntry color="#F57C00" quantity="3" opacity="0.90" label="Suy giảm rừng/cây lâu năm"/>
              <ColorMapEntry color="#FDD835" quantity="4" opacity="0.65" label="Biến động khác"/>
              <ColorMapEntry color="#2E7D32" quantity="5" opacity="0.85" label="Phục hồi rừng/cây lâu năm"/>
            </ColorMap>
          </RasterSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>""",

    "dongnai_province": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>dongnai_province</Name>
    <UserStyle>
      <Title>Ranh giới tỉnh Đồng Nai</Title>
      <FeatureTypeStyle>
        <Rule>
          <Title>Ranh giới tỉnh</Title>
          <PolygonSymbolizer>
            <Stroke>
              <CssParameter name="stroke">#0F172A</CssParameter>
              <CssParameter name="stroke-width">2.5</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>""",

    "dongnai_districts": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>dongnai_districts</Name>
    <UserStyle>
      <Title>Ranh giới 11 huyện/TP Đồng Nai</Title>
      <FeatureTypeStyle>
        <Rule>
          <Title>Huyện / Thành phố</Title>
          <PolygonSymbolizer>
            <Fill>
              <CssParameter name="fill">#FFFFFF</CssParameter>
              <CssParameter name="fill-opacity">0.05</CssParameter>
            </Fill>
            <Stroke>
              <CssParameter name="stroke">#1E293B</CssParameter>
              <CssParameter name="stroke-width">1.2</CssParameter>
              <CssParameter name="stroke-dasharray">4 2</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
          <TextSymbolizer>
            <Label><ogc:PropertyName>unit_name</ogc:PropertyName></Label>
            <Font>
              <CssParameter name="font-family">SansSerif</CssParameter>
              <CssParameter name="font-size">11</CssParameter>
              <CssParameter name="font-weight">bold</CssParameter>
            </Font>
            <LabelPlacement>
              <PointPlacement>
                <AnchorPoint>
                  <AnchorPointX>0.5</AnchorPointX>
                  <AnchorPointY>0.5</AnchorPointY>
                </AnchorPoint>
              </PointPlacement>
            </LabelPlacement>
            <Halo>
              <Radius>2</Radius>
              <Fill>
                <CssParameter name="fill">#FFFFFF</CssParameter>
                <CssParameter name="fill-opacity">0.85</CssParameter>
              </Fill>
            </Halo>
            <Fill>
              <CssParameter name="fill">#0F172A</CssParameter>
            </Fill>
          </TextSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>""",

    "dongnai_hotspots": """<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>dongnai_hotspots</Name>
    <UserStyle>
      <Title>Điểm nóng biến động lưới 1km (2020-2025)</Title>
      <FeatureTypeStyle>
        <Rule>
          <Title>Rất cao (&gt;= 60%)</Title>
          <ogc:Filter>
            <ogc:PropertyIsGreaterThanOrEqualTo>
              <ogc:PropertyName>changed_pct</ogc:PropertyName>
              <ogc:Literal>60</ogc:Literal>
            </ogc:PropertyIsGreaterThanOrEqualTo>
          </ogc:Filter>
          <PolygonSymbolizer>
            <Fill>
              <CssParameter name="fill">#B71C1C</CssParameter>
              <CssParameter name="fill-opacity">0.72</CssParameter>
            </Fill>
            <Stroke>
              <CssParameter name="stroke">#7F0000</CssParameter>
              <CssParameter name="stroke-width">0.4</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
        <Rule>
          <Title>Cao (40% - 60%)</Title>
          <ogc:Filter>
            <ogc:And>
              <ogc:PropertyIsGreaterThanOrEqualTo>
                <ogc:PropertyName>changed_pct</ogc:PropertyName>
                <ogc:Literal>40</ogc:Literal>
              </ogc:PropertyIsGreaterThanOrEqualTo>
              <ogc:PropertyIsLessThan>
                <ogc:PropertyName>changed_pct</ogc:PropertyName>
                <ogc:Literal>60</ogc:Literal>
              </ogc:PropertyIsLessThan>
            </ogc:And>
          </ogc:Filter>
          <PolygonSymbolizer>
            <Fill>
              <CssParameter name="fill">#F57C00</CssParameter>
              <CssParameter name="fill-opacity">0.62</CssParameter>
            </Fill>
            <Stroke>
              <CssParameter name="stroke">#E65100</CssParameter>
              <CssParameter name="stroke-width">0.3</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
        <Rule>
          <Title>Trung bình (25% - 40%)</Title>
          <ogc:Filter>
            <ogc:PropertyIsLessThan>
              <ogc:PropertyName>changed_pct</ogc:PropertyName>
              <ogc:Literal>40</ogc:Literal>
            </ogc:PropertyIsLessThan>
          </ogc:Filter>
          <PolygonSymbolizer>
            <Fill>
              <CssParameter name="fill">#FBC02D</CssParameter>
              <CssParameter name="fill-opacity">0.52</CssParameter>
            </Fill>
            <Stroke>
              <CssParameter name="stroke">#F57F17</CssParameter>
              <CssParameter name="stroke-width">0.25</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>"""
}


def set_default_style(layer_name, style_name):
    payload = json.dumps({"layer": {"defaultStyle": {"name": style_name}}})
    st, msg = rest_call("PUT", f"/layers/{WORKSPACE}:{layer_name}", payload)
    if st not in (200, 201):
        print(f"  [LOI gan style {style_name} -> {layer_name}]: HTTP {st} | {msg.decode('utf-8', 'ignore')[:200]}")
    return st in (200, 201)


print("=== 1. KIEM TRA WORKSPACE 'dongnai' ===")
st, _ = rest_call("POST", "/workspaces", json.dumps({"workspace": {"name": WORKSPACE}}))
print(f"  Workspace '{WORKSPACE}': HTTP {st}" + (" (da ton tai)" if st == 409 else " (OK)"))

print("\n=== 2. NAP TRUC TIEP 5 STYLE SLD LEN GEOSERVER ===")
for sname, sld_xml in SLD_FILES.items():
    sld_path = os.path.join(STYLES_DIR, f"{sname}.sld")
    with open(sld_path, "w", encoding="utf-8") as f:
        f.write(sld_xml)
    st_s, msg_s = rest_call(
        "POST",
        f"/styles?name={sname}",
        sld_xml,
        content_type="application/vnd.ogc.sld+xml; charset=utf-8",
    )
    if st_s not in (200, 201):
        st_s, msg_s = rest_call(
            "PUT",
            f"/styles/{sname}",
            sld_xml,
            content_type="application/vnd.ogc.sld+xml; charset=utf-8",
        )
    print(f"  Style '{sname}': HTTP {st_s} ({'OK' if st_s in (200, 201) else 'LOI'})")
    if st_s not in (200, 201):
        print(f"    Chi tiet: {msg_s.decode('utf-8', 'ignore')[:250]}")

print("\n=== 3. XUAT BAN 7 LOP RASTER GEOTIFF 10M (JSON REST) ===")
raster_specs = [
    (f"landcover_{y}", f"Lớp phủ đất Đồng Nai năm {y} (10m)", os.path.join(LC_DIR, f"dongnai_landcover_{y}_10m.tif"), "dongnai_landcover")
    for y in range(2020, 2026)
] + [
    ("change_2020_2025", "Biến động lớp phủ Đồng Nai 2020-2025 (10m)", os.path.join(CHANGE_DIR, "dongnai_change_2020_2025_10m.tif"), "dongnai_change")
]

for layer_name, title, tif_path, style_name in raster_specs:
    file_url = "file:/" + tif_path.replace("\\", "/")
    cs_payload = json.dumps({
        "coverageStore": {
            "name": layer_name,
            "type": "GeoTIFF",
            "enabled": True,
            "workspace": WORKSPACE,
            "url": file_url
        }
    })
    st_cs, msg_cs = rest_call("POST", f"/workspaces/{WORKSPACE}/coveragestores", cs_payload)
    if st_cs not in (200, 201):
        st_cs, msg_cs = rest_call("PUT", f"/workspaces/{WORKSPACE}/coveragestores/{layer_name}", cs_payload)

    cov_payload = json.dumps({
        "coverage": {
            "name": layer_name,
            "title": title,
            "srs": "EPSG:32648",
            "enabled": True
        }
    })
    st_cov, msg_cov = rest_call("POST", f"/workspaces/{WORKSPACE}/coveragestores/{layer_name}/coverages", cov_payload)
    if st_cov not in (200, 201):
        st_cov, msg_cov = rest_call(
            "PUT",
            f"/workspaces/{WORKSPACE}/coveragestores/{layer_name}/coverages/{layer_name}?recalculate=nativebbox,latlonbbox",
            cov_payload
        )

    ok_style = set_default_style(layer_name, style_name) if st_cov in (200, 201) else False
    print(f"  Raster '{WORKSPACE}:{layer_name}': store={st_cs}, coverage={st_cov}, style={style_name} ({'OK' if ok_style else 'LOI'})")
    if st_cov not in (200, 201):
        print(f"    Chi tiet store: {msg_cs.decode('utf-8', 'ignore')[:200]}")
        print(f"    Chi tiet cov:   {msg_cov.decode('utf-8', 'ignore')[:200]}")

print("\n=== 4. GAN LAI STYLE SLD CHO 3 LOP VECTOR POSTGIS ===")
for tbl_name, style_name in [
    ("admin_province", "dongnai_province"),
    ("v_districts_summary", "dongnai_districts"),
    ("change_hotspots_1km", "dongnai_hotspots"),
]:
    ok_style = set_default_style(tbl_name, style_name)
    print(f"  Vector '{WORKSPACE}:{tbl_name}': style={style_name} ({'OK' if ok_style else 'LOI'})")

print("\n=== 5. KIEM THU NHANH WMS (PNG) & WFS (GEOJSON) ===")
wms_url = (
    f"{GS_BASE}/{WORKSPACE}/wms?service=WMS&version=1.1.1&request=GetMap"
    f"&layers={WORKSPACE}:landcover_2025,{WORKSPACE}:v_districts_summary"
    f"&bbox=106.7,10.5,107.6,11.6&width=512&height=512&srs=EPSG:4326&format=image/png"
)
st_wms, body_wms = rest_call("GET", wms_url, content_type=None, accept="image/png")
print(f"  Test WMS GetMap (landcover_2025 + districts): HTTP {st_wms} | PNG size = {len(body_wms):,} bytes")

wfs_url = (
    f"{GS_BASE}/{WORKSPACE}/ows?service=WFS&version=1.0.0&request=GetFeature"
    f"&typeName={WORKSPACE}:v_districts_summary&maxFeatures=3&outputFormat=application/json"
)
st_wfs, body_wfs = rest_call("GET", wfs_url, content_type=None, accept="application/json")
n_feat = len(json.loads(body_wfs.decode("utf-8")).get("features", [])) if st_wfs == 200 else 0
print(f"  Test WFS GetFeature (v_districts_summary): HTTP {st_wfs} | features = {n_feat}")
print("=== HOAN TAT XUAT BAN 10 LOP BAN DO LEN GEOSERVER ===")
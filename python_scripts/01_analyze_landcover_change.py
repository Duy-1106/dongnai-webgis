import csv
import json
import os
import time
import numpy as np
from osgeo import gdal, ogr, osr  # type: ignore[import-not-found]

gdal.UseExceptions()

BASE_DIR = r"C:\dongnai-webgis"
LC_DIR = os.path.join(BASE_DIR, "data", "03_processed", "landcover")
CHANGE_DIR = os.path.join(BASE_DIR, "data", "03_processed", "change")
STATS_DIR = os.path.join(BASE_DIR, "data", "04_stats")
DIST_GPKG = os.path.join(BASE_DIR, "data", "01_raw", "boundary", "dongnai_districts_32648.gpkg")

YEARS = [2020, 2021, 2022, 2023, 2024, 2025]
CLASS_NAMES = {
    1: "Đất xây dựng/đô thị",
    2: "Đất nông nghiệp",
    3: "Rừng/cây lâu năm",
    4: "Mặt nước",
    5: "Đất trống/thảm phủ thấp",
}

t0 = time.time()
print("=== 1. GAN NODATA=0 VA DOC 6 BAN DO LOP PHU (2020-2025) ===")

rasters = {}
ref_gt = None
ref_proj = None
ref_cols = None
ref_rows = None

for y in YEARS:
    path = os.path.join(LC_DIR, f"dongnai_landcover_{y}_10m.tif")
    try:
        ds_upd = gdal.Open(path, gdal.GA_Update)
        ds_upd.GetRasterBand(1).SetNoDataValue(0)
        ds_upd.FlushCache()
        ds_upd = None
    except Exception as exc:
        print(f"[Canh bao] Khong gan duoc NoData truc tiep cho {y}: {exc}")

    ds = gdal.Open(path, gdal.GA_ReadOnly)
    if ref_gt is None:
        ref_gt = ds.GetGeoTransform()
        ref_proj = ds.GetProjection()
        ref_cols = ds.RasterXSize
        ref_rows = ds.RasterYSize
    arr = ds.GetRasterBand(1).ReadAsArray()
    rasters[y] = arr
    ds = None
    print(f"  Da doc nam {y}: shape={arr.shape}, dtype={arr.dtype}")

pixel_area_ha = abs(ref_gt[1] * ref_gt[5]) / 10000.0
print(f"Dien tich 1 pixel = {pixel_area_ha:.4f} ha | Kich thuoc luoi = {ref_cols} x {ref_rows}")

print("\n=== 2. RASTER HOA RANH GIOI 11 HUYEN/TP KHOP LUOI 10M ===")
vec_ds = ogr.Open(DIST_GPKG)
vec_layer = vec_ds.GetLayer(0)

features_meta = []
for feat in vec_layer:
    features_meta.append({
        "gid_2": feat.GetField("GID_2"),
        "name_2": feat.GetField("NAME_2"),
        "type_2": feat.GetField("TYPE_2"),
        "geom": feat.GetGeometryRef().Clone(),
    })
features_meta.sort(key=lambda x: x["gid_2"])

mem_drv = ogr.GetDriverByName("Memory")
mem_ds = mem_drv.CreateDataSource("mem_districts")
ref_srs = osr.SpatialReference()
ref_srs.ImportFromWkt(ref_proj)
mem_layer = mem_ds.CreateLayer("districts", srs=ref_srs, geom_type=ogr.wkbMultiPolygon)
mem_layer.CreateField(ogr.FieldDefn("dist_id", ogr.OFTInteger))

dist_lookup = {}
lookup_csv = os.path.join(STATS_DIR, "districts_lookup.csv")
with open(lookup_csv, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f)
    w.writerow(["dist_id", "gid_2", "name_2", "type_2"])
    for idx, item in enumerate(features_meta, start=1):
        dist_lookup[idx] = {
            "gid": item["gid_2"],
            "name": f"{item['type_2']} {item['name_2']}",
            "short_name": item["name_2"],
            "type": item["type_2"],
        }
        w.writerow([idx, item["gid_2"], item["name_2"], item["type_2"]])
        out_feat = ogr.Feature(mem_layer.GetLayerDefn())
        out_feat.SetField("dist_id", idx)
        out_feat.SetGeometry(item["geom"])
        mem_layer.CreateFeature(out_feat)
        out_feat = None

mask_tif = os.path.join(CHANGE_DIR, "dongnai_districts_mask_10m.tif")
gtiff_drv = gdal.GetDriverByName("GTiff")
mask_ds = gtiff_drv.Create(
    mask_tif, ref_cols, ref_rows, 1, gdal.GDT_Byte,
    options=["TILED=YES", "COMPRESS=DEFLATE"]
)
mask_ds.SetGeoTransform(ref_gt)
mask_ds.SetProjection(ref_proj)
mask_ds.GetRasterBand(1).SetNoDataValue(0)
mask_ds.GetRasterBand(1).Fill(0)
gdal.RasterizeLayer(mask_ds, [1], mem_layer, options=["ATTRIBUTE=dist_id"])
d_mask = mask_ds.GetRasterBand(1).ReadAsArray()
mask_ds = None
mem_ds = None
vec_ds = None
print(f"  Da tao mat na 11 huyen/TP tai: {mask_tif}")

print("\n=== 3. TINH DIEN TICH 5 LOP PHU THEO NAM (TOAN TINH & 11 HUYEN/TP) ===")
area_rows = []
prov_area = {y: {} for y in YEARS}
dist_area = {y: {d: {} for d in range(1, 12)} for y in YEARS}

for y in YEARS:
    a = rasters[y]
    valid_p = (a >= 1) & (a <= 5)
    cnt_p = np.bincount(a[valid_p], minlength=6)
    tot_p_px = int(cnt_p[1:6].sum())
    for c in range(1, 6):
        ha = round(int(cnt_p[c]) * pixel_area_ha, 2)
        pct = round(int(cnt_p[c]) * 100.0 / tot_p_px, 2) if tot_p_px > 0 else 0.0
        prov_area[y][c] = (ha, pct)
        area_rows.append([y, "VNM.17_1", "Toàn tỉnh Đồng Nai", "Tỉnh", c, CLASS_NAMES[c], int(cnt_p[c]), ha, pct])

    valid_d = (d_mask > 0) & valid_p
    code_d = d_mask[valid_d].astype(np.int32) * 6 + a[valid_d].astype(np.int32)
    cnt_d = np.bincount(code_d, minlength=12 * 6)
    for d in range(1, 12):
        tot_d_px = int(cnt_d[d * 6 + 1 : d * 6 + 6].sum())
        for c in range(1, 6):
            px = int(cnt_d[d * 6 + c])
            ha = round(px * pixel_area_ha, 2)
            pct = round(px * 100.0 / tot_d_px, 2) if tot_d_px > 0 else 0.0
            dist_area[y][d][c] = (ha, pct)
            area_rows.append([
                y, dist_lookup[d]["gid"], dist_lookup[d]["short_name"], dist_lookup[d]["type"],
                c, CLASS_NAMES[c], px, ha, pct
            ])

area_csv = os.path.join(STATS_DIR, "area_by_year_district.csv")
with open(area_csv, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f)
    w.writerow(["year", "unit_gid", "unit_name", "unit_type", "class_id", "class_name", "pixel_count", "area_ha", "area_pct"])
    w.writerows(area_rows)

print("\n--- DIEN TICH TOAN TINH DONG NAI (ha / %) ---")
header = f"{'Lop phu':<26} | " + " | ".join([f"{y:>10}" for y in YEARS]) + " | Delta 20-25"
print(header)
print("-" * len(header))
for c in range(1, 6):
    vals = " | ".join([f"{prov_area[y][c][0]:>10,.1f}" for y in YEARS])
    delta = prov_area[2025][c][0] - prov_area[2020][c][0]
    print(f"{c}. {CLASS_NAMES[c]:<23} | {vals} | {delta:>+10,.1f} ha")

print("\n=== 4. TINH MA TRAN CHUYEN DOI 5x5 CHO DU 15 CAP NAM (TOAN TINH & 11 HUYEN/TP) ===")
trans_rows = []
mat_20_25_prov = np.zeros((5, 5), dtype=np.float64)

for i in range(len(YEARS)):
    for j in range(i + 1, len(YEARS)):
        y1, y2 = YEARS[i], YEARS[j]
        a1, a2 = rasters[y1], rasters[y2]
        v = (a1 >= 1) & (a1 <= 5) & (a2 >= 1) & (a2 <= 5)

        code_p = a1[v].astype(np.int32) * 6 + a2[v].astype(np.int32)
        cnt_p = np.bincount(code_p, minlength=36)
        for c1 in range(1, 6):
            row_tot = int(cnt_p[c1 * 6 + 1 : c1 * 6 + 6].sum())
            for c2 in range(1, 6):
                px = int(cnt_p[c1 * 6 + c2])
                ha = round(px * pixel_area_ha, 2)
                pct_from = round(px * 100.0 / row_tot, 2) if row_tot > 0 else 0.0
                trans_rows.append([y1, y2, "VNM.17_1", "Toàn tỉnh Đồng Nai", c1, c2, px, ha, pct_from])
                if y1 == 2020 and y2 == 2025:
                    mat_20_25_prov[c1 - 1, c2 - 1] = ha

        vd = (d_mask > 0) & v
        code_d = d_mask[vd].astype(np.int32) * 36 + a1[vd].astype(np.int32) * 6 + a2[vd].astype(np.int32)
        cnt_d = np.bincount(code_d, minlength=12 * 36)
        for d in range(1, 12):
            for c1 in range(1, 6):
                base = d * 36 + c1 * 6
                row_tot = int(cnt_d[base + 1 : base + 6].sum())
                for c2 in range(1, 6):
                    px = int(cnt_d[base + c2])
                    ha = round(px * pixel_area_ha, 2)
                    pct_from = round(px * 100.0 / row_tot, 2) if row_tot > 0 else 0.0
                    trans_rows.append([y1, y2, dist_lookup[d]["gid"], dist_lookup[d]["short_name"], c1, c2, px, ha, pct_from])

trans_csv = os.path.join(STATS_DIR, "transition_matrix_all_pairs.csv")
with open(trans_csv, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f)
    w.writerow(["year_from", "year_to", "unit_gid", "unit_name", "from_class", "to_class", "pixel_count", "area_ha", "pct_of_from"])
    w.writerows(trans_rows)

print("\n--- MA TRAN CHUYEN DOI 2020 -> 2025 TOAN TINH (ha) ---")
hdr_label = "2020 \\ 2025"
print(f"{hdr_label:<14} | {'1_DoThi':>10} | {'2_NongNgh':>10} | {'3_RungCLN':>10} | {'4_MatNuoc':>10} | {'5_DatTrong':>10}")
print("-" * 79)
for r in range(5):
    row_str = " | ".join([f"{mat_20_25_prov[r, c]:>10,.1f}" for c in range(5)])
    print(f"Lop {r+1:<10} | {row_str}")

print("\n=== 5. TAO BAN DO BIEN DONG 2020-2025 (10M GEOTIFF) ===")
a20, a25 = rasters[2020], rasters[2025]
valid_20_25 = (a20 >= 1) & (a20 <= 5) & (a25 >= 1) & (a25 <= 5)
change_arr = np.zeros_like(a20, dtype=np.uint8)
change_arr[valid_20_25] = 4  # Bien dong khac (Nong nghiep / Dat trong / Mat nuoc)
change_arr[valid_20_25 & (a20 == a25)] = 1  # On dinh (Khong doi)
change_arr[valid_20_25 & (a20 != 1) & (a25 == 1)] = 2  # Do thi hoa moi (Chuyen sang Dat xay dung)
change_arr[valid_20_25 & (a20 == 3) & (a25 != 3) & (a25 != 1)] = 3  # Suy giam rung/CLN (khong phai do thi)
change_arr[valid_20_25 & ((a20 == 2) | (a20 == 5)) & (a25 == 3)] = 5  # Phuc hoi rung/cay lau nam

change_tif = os.path.join(CHANGE_DIR, "dongnai_change_2020_2025_10m.tif")
chg_ds = gtiff_drv.Create(
    change_tif, ref_cols, ref_rows, 1, gdal.GDT_Byte,
    options=["TILED=YES", "COMPRESS=DEFLATE", "BLOCKXSIZE=256", "BLOCKYSIZE=256"]
)
chg_ds.SetGeoTransform(ref_gt)
chg_ds.SetProjection(ref_proj)
chg_ds.GetRasterBand(1).SetNoDataValue(0)
chg_ds.GetRasterBand(1).WriteArray(change_arr)
chg_ds.BuildOverviews("NEAREST", [2, 4, 8, 16, 32])
chg_ds = None
print(f"  Da xuat ban do bien dong 10m: {change_tif}")

print("\n=== 6. XEP HANG BIEN DONG 11 HUYEN/TP & TAO LUOI DIEM NONG 1KM ===")
rank_rows = []
for d in range(1, 12):
    m_d = (d_mask == d) & valid_20_25
    tot_px = int(m_d.sum())
    tot_ha = round(tot_px * pixel_area_ha, 2)
    chg_px = int((m_d & (a20 != a25)).sum())
    chg_ha = round(chg_px * pixel_area_ha, 2)
    chg_pct = round(chg_px * 100.0 / tot_px, 2) if tot_px > 0 else 0.0
    urb_new_ha = round(int((m_d & (a20 != 1) & (a25 == 1)).sum()) * pixel_area_ha, 2)
    urb_net_ha = round(dist_area[2025][d][1][0] - dist_area[2020][d][1][0], 2)
    for_net_ha = round(dist_area[2025][d][3][0] - dist_area[2020][d][3][0], 2)
    rank_rows.append({
        "unit_gid": dist_lookup[d]["gid"],
        "unit_name": dist_lookup[d]["short_name"],
        "unit_type": dist_lookup[d]["type"],
        "total_ha": tot_ha,
        "changed_ha": chg_ha,
        "changed_pct": chg_pct,
        "urban_2020_ha": dist_area[2020][d][1][0],
        "urban_2025_ha": dist_area[2025][d][1][0],
        "urban_new_ha": urb_new_ha,
        "urban_net_ha": urb_net_ha,
        "forest_net_ha": for_net_ha,
    })

rank_rows.sort(key=lambda x: x["changed_pct"], reverse=True)
rank_csv = os.path.join(STATS_DIR, "district_ranking_2020_2025.csv")
with open(rank_csv, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f)
    w.writerow([
        "rank", "unit_gid", "unit_name", "unit_type", "total_ha",
        "changed_ha", "changed_pct", "urban_2020_ha", "urban_2025_ha",
        "urban_new_ha", "urban_net_ha", "forest_net_ha"
    ])
    for idx, row in enumerate(rank_rows, start=1):
        w.writerow([
            idx, row["unit_gid"], row["unit_name"], row["unit_type"], row["total_ha"],
            row["changed_ha"], row["changed_pct"], row["urban_2020_ha"], row["urban_2025_ha"],
            row["urban_new_ha"], row["urban_net_ha"], row["forest_net_ha"]
        ])

print("\n--- XEP HANG BIEN DONG 11 HUYEN/TP (2020-2025) ---")
print(f"{'Hang':<4} | {'Don vi':<15} | {'Bien dong %':>11} | {'DT bien dong':>12} | {'Do thi moi':>11} | {'Rung/CLN net':>12}")
print("-" * 80)
for idx, r in enumerate(rank_rows, start=1):
    print(f"{idx:<4} | {r['unit_name']:<15} | {r['changed_pct']:>10.2f}% | {r['changed_ha']:>10,.1f}ha | {r['urban_new_ha']:>9,.1f}ha | {r['forest_net_ha']:>+10,.1f}ha")

# Tao luoi diem nong bien dong 1km x 1km (EPSG:4326 GeoJSON)
srs_utm = osr.SpatialReference()
srs_utm.ImportFromEPSG(32648)
srs_utm.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
srs_wgs = osr.SpatialReference()
srs_wgs.ImportFromEPSG(4326)
srs_wgs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
ct = osr.CoordinateTransformation(srs_utm, srs_wgs)

hotspot_features = []
cell_id = 0
block = 100  # 100 pixels x 10m = 1000m (1km)

for r0 in range(0, ref_rows, block):
    r1 = min(r0 + block, ref_rows)
    for c0 in range(0, ref_cols, block):
        c1 = min(c0 + block, ref_cols)
        s20 = a20[r0:r1, c0:c1]
        s25 = a25[r0:r1, c0:c1]
        valid_b = (s20 >= 1) & (s20 <= 5) & (s25 >= 1) & (s25 <= 5)
        v_px = int(valid_b.sum())
        v_ha = v_px * pixel_area_ha
        if v_ha < 10.0:
            continue
        chg_px = int((valid_b & (s20 != s25)).sum())
        chg_pct = round(chg_px * 100.0 / v_px, 2)
        if chg_pct < 25.0:
            continue

        urb_gain_ha = round(int((valid_b & (s20 != 1) & (s25 == 1)).sum()) * pixel_area_ha, 2)
        for_loss_ha = round(int((valid_b & (s20 == 3) & (s25 != 3)).sum()) * pixel_area_ha, 2)
        sd = d_mask[r0:r1, c0:c1]
        sd_pos = sd[sd > 0]
        dom_d = int(np.bincount(sd_pos).argmax()) if sd_pos.size > 0 else 0
        dom_name = dist_lookup[dom_d]["short_name"] if dom_d in dist_lookup else "Đồng Nai"
        dom_gid = dist_lookup[dom_d]["gid"] if dom_d in dist_lookup else "VNM.17_1"

        if chg_pct >= 60.0:
            level = "Rất cao"
        elif chg_pct >= 40.0:
            level = "Cao"
        else:
            level = "Trung bình"

        x_min = ref_gt[0] + c0 * ref_gt[1]
        x_max = ref_gt[0] + c1 * ref_gt[1]
        y_max = ref_gt[3] + r0 * ref_gt[5]
        y_min = ref_gt[3] + r1 * ref_gt[5]

        p1 = ct.TransformPoint(x_min, y_max)
        p2 = ct.TransformPoint(x_max, y_max)
        p3 = ct.TransformPoint(x_max, y_min)
        p4 = ct.TransformPoint(x_min, y_min)
        ring = [
            [round(p1[0], 6), round(p1[1], 6)],
            [round(p2[0], 6), round(p2[1], 6)],
            [round(p3[0], 6), round(p3[1], 6)],
            [round(p4[0], 6), round(p4[1], 6)],
            [round(p1[0], 6), round(p1[1], 6)],
        ]

        cell_id += 1
        hotspot_features.append({
            "type": "Feature",
            "properties": {
                "cell_id": cell_id,
                "unit_gid": dom_gid,
                "unit_name": dom_name,
                "valid_ha": round(v_ha, 2),
                "changed_ha": round(chg_px * pixel_area_ha, 2),
                "changed_pct": chg_pct,
                "urban_gain_ha": urb_gain_ha,
                "forest_loss_ha": for_loss_ha,
                "hotspot_level": level,
            },
            "geometry": {"type": "Polygon", "coordinates": [ring]},
        })

hotspot_geojson = os.path.join(CHANGE_DIR, "dongnai_hotspots_1km.geojson")
with open(hotspot_geojson, "w", encoding="utf-8") as f:
    json.dump({"type": "FeatureCollection", "features": hotspot_features}, f, ensure_ascii=False)

print(f"\n  Da tao {len(hotspot_features)} o luoi diem nong bien dong (>=25%) tai: {hotspot_geojson}")
print(f"=== HOAN TAT GIAI DOAN 7 TRONG {time.time() - t0:.1f} GIAY ===")
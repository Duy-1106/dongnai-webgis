-- =========================================================================
-- BUOC 8.2: NAP DANH MUC LOP PHU, 3 FILE CSV, RANH GIOI TINH & VIEW TONG HOP
-- =========================================================================

SET client_encoding = 'UTF8';

-- 0. Dam bao du 5 nhom lop phu chuan (tranh loi khoa ngoai khi nap CSV)
INSERT INTO landcover_classes (class_id, class_code, class_name, color_hex, description) VALUES
(1, 'built_up',    'Đất xây dựng/đô thị',      '#E53935', 'Khu dân cư, đô thị, khu công nghiệp, hạ tầng giao thông'),
(2, 'agriculture', 'Đất nông nghiệp',          '#FBC02D', 'Đất trồng lúa, hoa màu, cây trồng hàng năm'),
(3, 'forest',      'Rừng/cây lâu năm',         '#2E7D32', 'Rừng tự nhiên, rừng trồng, vườn cao su và cây lâu năm tán kín'),
(4, 'water',       'Mặt nước',                 '#1E88E5', 'Hồ Trị An, sông Đồng Nai, sông La Ngà, ao hồ lớn'),
(5, 'bare_land',   'Đất trống/thảm phủ thấp',  '#A1887F', 'Đất san lấp dự án, đất trống, trảng cỏ và cây bụi thấp')
ON CONFLICT (class_id) DO UPDATE SET
    class_code  = EXCLUDED.class_code,
    class_name  = EXCLUDED.class_name,
    color_hex   = EXCLUDED.color_hex,
    description = EXCLUDED.description;

-- 1. Nap 3 file CSV thong ke
TRUNCATE TABLE area_stats RESTART IDENTITY;
\copy area_stats (year, unit_gid, unit_name, unit_type, class_id, class_name, pixel_count, area_ha, area_pct) FROM 'C:/dongnai-webgis/data/04_stats/area_by_year_district.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8');

TRUNCATE TABLE transition_matrix RESTART IDENTITY;
\copy transition_matrix (year_from, year_to, unit_gid, unit_name, from_class, to_class, pixel_count, area_ha, pct_of_from) FROM 'C:/dongnai-webgis/data/04_stats/transition_matrix_all_pairs.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8');

TRUNCATE TABLE district_ranking;
\copy district_ranking (rank, unit_gid, unit_name, unit_type, total_ha, changed_ha, changed_pct, urban_2020_ha, urban_2025_ha, urban_new_ha, urban_net_ha, forest_net_ha) FROM 'C:/dongnai-webgis/data/04_stats/district_ranking_2020_2025.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8');

-- 2. Tao bang ranh gioi toan tinh Dong Nai khop toan ven voi 11 huyen/TP (EPSG:4326)
DROP TABLE IF EXISTS admin_province CASCADE;
CREATE TABLE admin_province AS
SELECT
    1 AS gid,
    'VNM.17_1'::VARCHAR(30) AS gid_1,
    'Đồng Nai'::VARCHAR(100) AS name_1,
    ROUND((ST_Area(ST_Transform(ST_Union(ST_MakeValid(geom)), 32648)) / 10000.0)::NUMERIC, 2) AS area_ha,
    ST_Multi(ST_CollectionExtract(ST_Union(ST_MakeValid(geom)), 3))::geometry(MultiPolygon, 4326) AS geom
FROM admin_districts;

ALTER TABLE admin_province ADD PRIMARY KEY (gid);
CREATE INDEX idx_admin_province_geom ON admin_province USING GIST (geom);

-- 3. Bo sung chi muc thuoc tinh cho truy van nhanh tren WebGIS
CREATE INDEX IF NOT EXISTS idx_admin_districts_gid2 ON admin_districts (gid_2);
CREATE INDEX IF NOT EXISTS idx_hotspots_level ON change_hotspots_1km (hotspot_level);
CREATE INDEX IF NOT EXISTS idx_hotspots_unit ON change_hotspots_1km (unit_gid);

-- 4. Tao View khong gian tong hop 11 huyen/TP kem so lieu bien dong 2020-2025
CREATE OR REPLACE VIEW v_districts_summary AS
SELECT
    d.gid,
    d.gid_2 AS unit_gid,
    d.name_2 AS unit_name,
    d.type_2 AS unit_type,
    r.rank,
    r.total_ha,
    r.changed_ha,
    r.changed_pct,
    r.urban_2020_ha,
    r.urban_2025_ha,
    r.urban_new_ha,
    r.urban_net_ha,
    r.forest_net_ha,
    d.geom
FROM admin_districts d
LEFT JOIN district_ranking r ON d.gid_2 = r.unit_gid;

-- 5. Kiem tra so ban ghi toan bo 8 bang trong CSDL
SELECT 'landcover_classes'   AS table_name, COUNT(*) AS row_count FROM landcover_classes
UNION ALL SELECT 'model_evaluation',    COUNT(*) FROM model_evaluation
UNION ALL SELECT 'area_stats',          COUNT(*) FROM area_stats
UNION ALL SELECT 'transition_matrix',   COUNT(*) FROM transition_matrix
UNION ALL SELECT 'district_ranking',    COUNT(*) FROM district_ranking
UNION ALL SELECT 'admin_districts',     COUNT(*) FROM admin_districts
UNION ALL SELECT 'admin_province',      COUNT(*) FROM admin_province
UNION ALL SELECT 'change_hotspots_1km', COUNT(*) FROM change_hotspots_1km;

-- Kiem tra tieng Viet danh muc 5 lop phu
SELECT class_id, class_name, color_hex FROM landcover_classes ORDER BY class_id;

-- Kiem tra nhanh Top 5 huyen/TP bien dong manh nhat tu View khong gian
SELECT rank, unit_name, changed_pct, urban_new_ha, forest_net_ha, ST_SRID(geom) AS srid
FROM v_districts_summary
ORDER BY rank ASC
LIMIT 5;
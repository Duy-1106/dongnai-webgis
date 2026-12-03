-- =========================================================================
-- BUOC 3.2: LUOC DO CSDL GIAM SAT SUC KHOE & GIA TRI SINH THAI (ESV)
-- Nguon khoa hoc:
--  1. NDVI & NDWI (2020-2025): Sentinel-2 SR Harmonized (GEE, luoi 1km)
--  2. He so ESV (Benefit Transfer):
--     - Costanza et al. (1997), Nature 387: 253-260 (1994 USD/ha/nam)
--     - Costanza et al. (2014), Global Env. Change 26: 152-158 (2007 USD/ha/nam)
--  3. Phan tich do nhay CS (+/-50%): Kreuter et al. (2001), Ecol. Econ. 39(3)
-- =========================================================================

DROP VIEW IF EXISTS v_esv_annual CASCADE;
DROP VIEW IF EXISTS v_ecology_by_district CASCADE;
DROP TABLE IF EXISTS ecology_grid_1km CASCADE;
DROP TABLE IF EXISTS esv_coefficients CASCADE;

-- 1. Bang he so dinh gia dich vu he sinh thai (2 bo he so co trich dan khoa hoc)
CREATE TABLE esv_coefficients (
    scheme_code  VARCHAR(30) NOT NULL,
    scheme_name  VARCHAR(120) NOT NULL,
    price_year   SMALLINT NOT NULL,
    class_id     SMALLINT NOT NULL REFERENCES landcover_classes(class_id),
    biome_proxy  VARCHAR(80) NOT NULL,
    vc_usd_ha_yr NUMERIC(10, 2) NOT NULL,
    citation     TEXT NOT NULL,
    notes        TEXT,
    PRIMARY KEY (scheme_code, class_id)
);

INSERT INTO esv_coefficients (scheme_code, scheme_name, price_year, class_id, biome_proxy, vc_usd_ha_yr, citation, notes) VALUES
-- Bo 1: Costanza et al. (1997) - Nature 387: 253-260 (chuan von tu nhien, 1994 USD/ha/nam)
('costanza_1997', 'Costanza et al. (1997) — Vốn tự nhiên', 1994, 1, 'Urban',             0.00,    'Costanza et al. (1997), Nature, 387(6630), 253-260', 'Không tính dịch vụ sinh thái tự nhiên cho đất xây dựng/KCN'),
('costanza_1997', 'Costanza et al. (1997) — Vốn tự nhiên', 1994, 2, 'Cropland',          92.00,   'Costanza et al. (1997), Nature, 387(6630), 253-260', 'Dịch vụ thụ phấn, kiểm soát sinh học, sản xuất nông nghiệp'),
('costanza_1997', 'Costanza et al. (1997) — Vốn tự nhiên', 1994, 3, 'Tropical forest',   2007.00, 'Costanza et al. (1997), Nature, 387(6630), 253-260', 'Điều hòa khí hậu, lưu giữ carbon, chu trình dinh dưỡng, chống xói mòn'),
('costanza_1997', 'Costanza et al. (1997) — Vốn tự nhiên', 1994, 4, 'Lakes/Rivers',      8498.00, 'Costanza et al. (1997), Nature, 387(6630), 253-260', 'Điều tiết thủy văn, cấp nước ngọt, xử lý chất thải (Hồ Trị An, sông Đồng Nai)'),
('costanza_1997', 'Costanza et al. (1997) — Vốn tự nhiên', 1994, 5, 'Grass/Rangelands',  232.00,  'Costanza et al. (1997), Nature, 387(6630), 253-260', 'Áp dụng thận trọng cho thảm cỏ/cây bụi thấp; kiểm định độ nhạy ±50%'),

-- Bo 2: Costanza et al. (2014) - Global Environmental Change 26: 152-158 (2007 USD/ha/nam)
('costanza_2014', 'Costanza et al. (2014) — ESVD cập nhật', 2007, 1, 'Urban (adjusted)',    0.00,     'Costanza et al. (2014), Global Environmental Change, 26, 152-158', 'Giữ 0 để phản ánh tổn thất tự nhiên (giá gốc 6.661 USD gồm công viên đô thị)'),
('costanza_2014', 'Costanza et al. (2014) — ESVD cập nhật', 2007, 2, 'Cropland',            5567.00,  'Costanza et al. (2014), Global Environmental Change, 26, 152-158', 'Cập nhật ESVD mở rộng cho đất canh tác nông nghiệp'),
('costanza_2014', 'Costanza et al. (2014) — ESVD cập nhật', 2007, 3, 'Tropical forest',     5382.00,  'Costanza et al. (2014), Global Environmental Change, 26, 152-158', 'Rừng nhiệt đới & hệ sinh thái cây lâu năm'),
('costanza_2014', 'Costanza et al. (2014) — ESVD cập nhật', 2007, 4, 'Lakes/Rivers',        12512.00, 'Costanza et al. (2014), Global Environmental Change, 26, 152-158', 'Sông, hồ chứa và nguồn nước nội địa'),
('costanza_2014', 'Costanza et al. (2014) — ESVD cập nhật', 2007, 5, 'Bare/Low veg (cons.)', 0.00,    'Costanza et al. (2014), Global Environmental Change, 26, 152-158', 'Kịch bản thận trọng cho đất san lấp/đất trống (Grassland gốc = 4.166 USD)');

-- 2. Bang luoi giam sat NDVI, NDWI & Chi bao Suc khoe Sinh thai 1 km (2020-2025)
CREATE TABLE ecology_grid_1km (
    gid              SERIAL PRIMARY KEY,
    cell_code        VARCHAR(30) NOT NULL,
    unit_gid         VARCHAR(30) NOT NULL,
    unit_name        VARCHAR(100) NOT NULL,
    unit_type        VARCHAR(30) NOT NULL,
    lon              DOUBLE PRECISION NOT NULL,
    lat              DOUBLE PRECISION NOT NULL,
    ndvi_2020        NUMERIC(6, 4) NOT NULL,
    ndvi_2021        NUMERIC(6, 4) NOT NULL,
    ndvi_2022        NUMERIC(6, 4) NOT NULL,
    ndvi_2023        NUMERIC(6, 4) NOT NULL,
    ndvi_2024        NUMERIC(6, 4) NOT NULL,
    ndvi_2025        NUMERIC(6, 4) NOT NULL,
    ndvi_delta_20_25 NUMERIC(6, 4) NOT NULL,
    ndwi_2020        NUMERIC(6, 4) NOT NULL,
    ndwi_2025        NUMERIC(6, 4) NOT NULL,
    ndwi_delta_20_25 NUMERIC(6, 4) NOT NULL,
    ehi_score        NUMERIC(5, 2) NOT NULL,
    eco_status       VARCHAR(40) NOT NULL,
    is_eco_hotspot   BOOLEAN NOT NULL DEFAULT FALSE,
    geom             geometry(Polygon, 4326) NOT NULL
);

CREATE INDEX idx_eco_grid_geom ON ecology_grid_1km USING GIST (geom);
CREATE INDEX idx_eco_grid_unit ON ecology_grid_1km (unit_gid);
CREATE INDEX idx_eco_grid_hotspot ON ecology_grid_1km (is_eco_hotspot);

-- 3. View tong hop NDVI & suc khoe sinh thai theo 11 huyen/TP
CREATE OR REPLACE VIEW v_ecology_by_district AS
SELECT
    unit_gid,
    unit_name,
    unit_type,
    COUNT(*)::int AS total_cells,
    ROUND(AVG(ndvi_2020)::numeric, 4) AS ndvi_2020,
    ROUND(AVG(ndvi_2021)::numeric, 4) AS ndvi_2021,
    ROUND(AVG(ndvi_2022)::numeric, 4) AS ndvi_2022,
    ROUND(AVG(ndvi_2023)::numeric, 4) AS ndvi_2023,
    ROUND(AVG(ndvi_2024)::numeric, 4) AS ndvi_2024,
    ROUND(AVG(ndvi_2025)::numeric, 4) AS ndvi_2025,
    ROUND(AVG(ndvi_delta_20_25)::numeric, 4) AS ndvi_delta_20_25,
    ROUND(AVG(ndwi_2020)::numeric, 4) AS ndwi_2020,
    ROUND(AVG(ndwi_2025)::numeric, 4) AS ndwi_2025,
    ROUND(AVG(ehi_score)::numeric, 2) AS avg_ehi_score,
    COUNT(*) FILTER (WHERE ndvi_delta_20_25 <= -0.12)::int AS severe_drop_cells,
    COUNT(*) FILTER (WHERE ndvi_delta_20_25 > -0.12 AND ndvi_delta_20_25 <= -0.05)::int AS mod_drop_cells,
    COUNT(*) FILTER (WHERE is_eco_hotspot)::int AS eco_hotspot_cells
FROM ecology_grid_1km
GROUP BY unit_gid, unit_name, unit_type
ORDER BY avg_ehi_score ASC;

-- 4. View tinh gia tri dich vu he sinh thai ESV (trieu USD/nam) truc tiep tu area_stats
CREATE OR REPLACE VIEW v_esv_annual AS
SELECT
    c.scheme_code,
    c.scheme_name,
    c.price_year,
    a.year,
    a.unit_gid,
    a.unit_name,
    a.unit_type,
    a.class_id,
    a.class_name,
    a.area_ha,
    c.vc_usd_ha_yr,
    ROUND(((a.area_ha * c.vc_usd_ha_yr) / 1000000.0)::numeric, 4) AS esv_mil_usd
FROM area_stats a
JOIN esv_coefficients c ON a.class_id = c.class_id;

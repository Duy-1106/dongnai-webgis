-- =========================================================================
-- BUOC 2.2: LUOC DO BANG DU LIEU DO THI 3D LUOI 1KM (2020-2025)
-- Nguon:
--  - Google Open Buildings 2.5D Temporal V1 (2020-2023): uoc tinh thuc te
--  - JRC GHSL Built-up Volume R2023A (2020 & 2025): doi chieu khoi tich
--  - Copernicus DEM GLO-30: cao do dia hinh tham khao (KHONG dung lam chieu cao)
--  - Moc 2024-2025: uoc tinh/mo phong ket hop (ghi ro gia dinh & bat dinh)
-- =========================================================================

DROP VIEW IF EXISTS v_urban_3d_by_district CASCADE;
DROP TABLE IF EXISTS urban_3d_grid_1km CASCADE;

CREATE TABLE urban_3d_grid_1km (
    gid              SERIAL PRIMARY KEY,
    cell_code        VARCHAR(30) NOT NULL,
    unit_gid         VARCHAR(30) NOT NULL,
    unit_name        VARCHAR(100) NOT NULL,
    unit_type        VARCHAR(30) NOT NULL,
    lon              DOUBLE PRECISION NOT NULL,
    lat              DOUBLE PRECISION NOT NULL,
    dem_m            NUMERIC(8, 2) NOT NULL DEFAULT 0,
    -- Chieu cao cong trinh trung binh (m): 2020-2023 tu OB 2.5D; 2024-2025 mo phong ket hop
    h_2020           NUMERIC(6, 2) NOT NULL DEFAULT 0,
    h_2021           NUMERIC(6, 2) NOT NULL DEFAULT 0,
    h_2022           NUMERIC(6, 2) NOT NULL DEFAULT 0,
    h_2023           NUMERIC(6, 2) NOT NULL DEFAULT 0,
    h_2024           NUMERIC(6, 2) NOT NULL DEFAULT 0,
    h_2025           NUMERIC(6, 2) NOT NULL DEFAULT 0,
    -- Ty le phu cong trinh (0-1) tu OB 2.5D (2020-2023) va uoc tinh (2024-2025)
    p_2020           NUMERIC(6, 4) NOT NULL DEFAULT 0,
    p_2021           NUMERIC(6, 4) NOT NULL DEFAULT 0,
    p_2022           NUMERIC(6, 4) NOT NULL DEFAULT 0,
    p_2023           NUMERIC(6, 4) NOT NULL DEFAULT 0,
    p_2024           NUMERIC(6, 4) NOT NULL DEFAULT 0,
    p_2025           NUMERIC(6, 4) NOT NULL DEFAULT 0,
    -- Khoi tich xay dung uoc tinh (m3) theo tung nam (footprint_m2 * h_m)
    vol_2020         NUMERIC(14, 1) NOT NULL DEFAULT 0,
    vol_2021         NUMERIC(14, 1) NOT NULL DEFAULT 0,
    vol_2022         NUMERIC(14, 1) NOT NULL DEFAULT 0,
    vol_2023         NUMERIC(14, 1) NOT NULL DEFAULT 0,
    vol_2024         NUMERIC(14, 1) NOT NULL DEFAULT 0,
    vol_2025         NUMERIC(14, 1) NOT NULL DEFAULT 0,
    -- Khoi tich xay dung doc lap tu GHSL R2023A (m3) de doi chieu khoa hoc
    ghsl_v_2020      NUMERIC(14, 1) NOT NULL DEFAULT 0,
    ghsl_v_2025      NUMERIC(14, 1) NOT NULL DEFAULT 0,
    -- Chi bao muc do phat trien do thi 3D
    h_delta_20_23    NUMERIC(6, 2) NOT NULL DEFAULT 0,
    vol_delta_20_25  NUMERIC(14, 1) NOT NULL DEFAULT 0,
    vol_growth_pct   NUMERIC(8, 2) NOT NULL DEFAULT 0,
    is_growth_zone   BOOLEAN NOT NULL DEFAULT FALSE,
    geom             geometry(Polygon, 4326) NOT NULL
);

CREATE INDEX idx_urban_3d_geom ON urban_3d_grid_1km USING GIST (geom);
CREATE INDEX idx_urban_3d_unit ON urban_3d_grid_1km (unit_gid);
CREATE INDEX idx_urban_3d_growth ON urban_3d_grid_1km (is_growth_zone);

CREATE OR REPLACE VIEW v_urban_3d_by_district AS
SELECT
    unit_gid,
    unit_name,
    unit_type,
    COUNT(*)::int AS active_cells,
    ROUND(AVG(NULLIF(h_2020, 0))::numeric, 2) AS avg_h_2020,
    ROUND(AVG(NULLIF(h_2023, 0))::numeric, 2) AS avg_h_2023,
    ROUND(AVG(NULLIF(h_2025, 0))::numeric, 2) AS avg_h_2025,
    ROUND(MAX(h_2023)::numeric, 2) AS max_h_2023,
    ROUND((SUM(vol_2020) / 1000000.0)::numeric, 2) AS vol_2020_mil_m3,
    ROUND((SUM(vol_2023) / 1000000.0)::numeric, 2) AS vol_2023_mil_m3,
    ROUND((SUM(vol_2025) / 1000000.0)::numeric, 2) AS vol_2025_mil_m3,
    ROUND((SUM(ghsl_v_2020) / 1000000.0)::numeric, 2) AS ghsl_2020_mil_m3,
    ROUND((SUM(ghsl_v_2025) / 1000000.0)::numeric, 2) AS ghsl_2025_mil_m3,
    COUNT(*) FILTER (WHERE is_growth_zone)::int AS growth_cells
FROM urban_3d_grid_1km
GROUP BY unit_gid, unit_name, unit_type
ORDER BY vol_2025_mil_m3 DESC;

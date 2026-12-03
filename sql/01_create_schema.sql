-- =========================================================================
-- BUOC 8.1: KHOI TAO POSTGIS & LUOC DO CSDL WEBGIS DONG NAI (2020-2025)
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Danh muc 5 nhom lop phu chuan cua de tai
DROP TABLE IF EXISTS landcover_classes CASCADE;
CREATE TABLE landcover_classes (
    class_id    SMALLINT PRIMARY KEY,
    class_code  VARCHAR(30) NOT NULL UNIQUE,
    class_name  VARCHAR(100) NOT NULL,
    color_hex   VARCHAR(7) NOT NULL,
    description TEXT
);

INSERT INTO landcover_classes (class_id, class_code, class_name, color_hex, description) VALUES
(1, 'built_up',    'Đất xây dựng/đô thị',      '#E53935', 'Khu dân cư, đô thị, khu công nghiệp, hạ tầng giao thông'),
(2, 'agriculture', 'Đất nông nghiệp',          '#FBC02D', 'Đất trồng lúa, hoa màu, cây trồng hàng năm'),
(3, 'forest',      'Rừng/cây lâu năm',         '#2E7D32', 'Rừng tự nhiên, rừng trồng, vườn cao su và cây lâu năm tán kín'),
(4, 'water',       'Mặt nước',                 '#1E88E5', 'Hồ Trị An, sông Đồng Nai, sông La Ngà, ao hồ lớn'),
(5, 'bare_land',   'Đất trống/thảm phủ thấp',  '#A1887F', 'Đất san lấp dự án, đất trống, trảng cỏ và cây bụi thấp');

-- 2. Bang dien tich 5 lop phu theo nam (2020-2025) cho toan tinh & 11 huyen/TP
DROP TABLE IF EXISTS area_stats CASCADE;
CREATE TABLE area_stats (
    id          SERIAL PRIMARY KEY,
    year        SMALLINT NOT NULL,
    unit_gid    VARCHAR(30) NOT NULL,
    unit_name   VARCHAR(100) NOT NULL,
    unit_type   VARCHAR(30) NOT NULL,
    class_id    SMALLINT NOT NULL REFERENCES landcover_classes(class_id),
    class_name  VARCHAR(100) NOT NULL,
    pixel_count BIGINT NOT NULL,
    area_ha     NUMERIC(12, 2) NOT NULL,
    area_pct    NUMERIC(6, 2) NOT NULL
);

CREATE INDEX idx_area_stats_year_unit ON area_stats (year, unit_gid);
CREATE INDEX idx_area_stats_unit_class ON area_stats (unit_gid, class_id);

-- 3. Bang ma tran chuyen doi 5x5 cho du 15 cap nam (toan tinh & 11 huyen/TP)
DROP TABLE IF EXISTS transition_matrix CASCADE;
CREATE TABLE transition_matrix (
    id          SERIAL PRIMARY KEY,
    year_from   SMALLINT NOT NULL,
    year_to     SMALLINT NOT NULL,
    unit_gid    VARCHAR(30) NOT NULL,
    unit_name   VARCHAR(100) NOT NULL,
    from_class  SMALLINT NOT NULL REFERENCES landcover_classes(class_id),
    to_class    SMALLINT NOT NULL REFERENCES landcover_classes(class_id),
    pixel_count BIGINT NOT NULL,
    area_ha     NUMERIC(12, 2) NOT NULL,
    pct_of_from NUMERIC(6, 2) NOT NULL
);

CREATE INDEX idx_trans_pair_unit ON transition_matrix (year_from, year_to, unit_gid);

-- 4. Bang xep hang muc do bien dong 11 huyen/TP giai doan 2020-2025
DROP TABLE IF EXISTS district_ranking CASCADE;
CREATE TABLE district_ranking (
    rank           SMALLINT PRIMARY KEY,
    unit_gid       VARCHAR(30) NOT NULL UNIQUE,
    unit_name      VARCHAR(100) NOT NULL,
    unit_type      VARCHAR(30) NOT NULL,
    total_ha       NUMERIC(12, 2) NOT NULL,
    changed_ha     NUMERIC(12, 2) NOT NULL,
    changed_pct    NUMERIC(6, 2) NOT NULL,
    urban_2020_ha  NUMERIC(12, 2) NOT NULL,
    urban_2025_ha  NUMERIC(12, 2) NOT NULL,
    urban_new_ha   NUMERIC(12, 2) NOT NULL,
    urban_net_ha   NUMERIC(12, 2) NOT NULL,
    forest_net_ha  NUMERIC(12, 2) NOT NULL
);

-- 5. Bang ket qua so sanh 3 thuat toan hoc may (Buoc 7.2a - du lieu chuan hoa ca nam)
DROP TABLE IF EXISTS model_evaluation CASCADE;
CREATE TABLE model_evaluation (
    model_code     VARCHAR(20) PRIMARY KEY,
    model_name     VARCHAR(100) NOT NULL,
    is_selected    BOOLEAN NOT NULL DEFAULT FALSE,
    train_samples  INTEGER NOT NULL,
    val_samples    INTEGER NOT NULL,
    runtime_sec    NUMERIC(8, 2) NOT NULL,
    oa_pct         NUMERIC(5, 2) NOT NULL,
    kappa          NUMERIC(6, 4) NOT NULL,
    macro_f1_pct   NUMERIC(5, 2) NOT NULL,
    f1_built_pct   NUMERIC(5, 2) NOT NULL,
    f1_agri_pct    NUMERIC(5, 2) NOT NULL,
    f1_forest_pct  NUMERIC(5, 2) NOT NULL,
    f1_water_pct   NUMERIC(5, 2) NOT NULL,
    f1_bare_pct    NUMERIC(5, 2) NOT NULL
);

INSERT INTO model_evaluation VALUES
('RF',   'Random Forest (150 trees)',                 TRUE,  1079, 471, 135.57, 88.96, 0.8518, 86.98, 90.90, 82.10, 93.80, 100.00, 68.10),
('SVM',  'Support Vector Machine (RBF kernel)',       FALSE, 1079, 471,  31.63, 88.54, 0.8469, 86.89, 87.70, 83.30, 93.70, 100.00, 69.80),
('CART', 'Classification and Regression Tree (CART)', FALSE, 1079, 471,  28.56, 83.44, 0.7782, 80.68, 79.00, 71.90, 92.70, 100.00, 59.80);

SELECT postgis_full_version();
\dt
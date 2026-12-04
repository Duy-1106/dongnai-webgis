-- =========================================================================
-- BUOC 6: CHUAN HOA RANG BUOC KHOA NGOAI (FOREIGN KEY) CHO CSDL POSTGIS
-- Tao bang danh muc don vi hanh chinh chuan `admin_units` (1 tinh + 11 huyen)
-- va gan khoa ngoai cung tu toan bo cac bang thong ke, luoi 1km & ranh gioi.
-- Hoan toan idempotent & khong anh huong toi API WebGIS hay GeoServer.
-- =========================================================================

CREATE TABLE IF NOT EXISTS admin_units (
    unit_gid    VARCHAR(30) PRIMARY KEY,
    parent_gid  VARCHAR(30) REFERENCES admin_units(unit_gid),
    unit_name   VARCHAR(100) NOT NULL,
    unit_type   VARCHAR(30) NOT NULL,
    admin_level SMALLINT NOT NULL
);

-- 1. Nap cap Tinh (level 1)
INSERT INTO admin_units (unit_gid, parent_gid, unit_name, unit_type, admin_level)
SELECT gid_1, NULL, name_1, 'Tỉnh', 1
FROM admin_province
ON CONFLICT (unit_gid) DO UPDATE SET
    unit_name   = EXCLUDED.unit_name,
    unit_type   = EXCLUDED.unit_type,
    admin_level = EXCLUDED.admin_level;

-- 2. Nap 11 don vi cap Huyen/TP (level 2, tro parent_gid ve Tinh Dong Nai)
INSERT INTO admin_units (unit_gid, parent_gid, unit_name, unit_type, admin_level)
SELECT gid_2, 'VNM.17_1', name_2, type_2, 2
FROM admin_districts
ON CONFLICT (unit_gid) DO UPDATE SET
    parent_gid  = EXCLUDED.parent_gid,
    unit_name   = EXCLUDED.unit_name,
    unit_type   = EXCLUDED.unit_type,
    admin_level = EXCLUDED.admin_level;

-- 3. Dam bao rang buoc UNIQUE tren admin_districts(gid_2) va admin_province(gid_1)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_admin_province_gid1') THEN
        ALTER TABLE admin_province ADD CONSTRAINT uq_admin_province_gid1 UNIQUE (gid_1);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_admin_districts_gid2') THEN
        ALTER TABLE admin_districts ADD CONSTRAINT uq_admin_districts_gid2 UNIQUE (gid_2);
    END IF;
END $$;

-- 4. Gan 8 rang buoc FOREIGN KEY cung chuan hoa CSDL (hien day du duong noi trong pgAdmin ERD)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_admin_province_unit') THEN
        ALTER TABLE admin_province
            ADD CONSTRAINT fk_admin_province_unit
            FOREIGN KEY (gid_1) REFERENCES admin_units(unit_gid);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_admin_districts_unit') THEN
        ALTER TABLE admin_districts
            ADD CONSTRAINT fk_admin_districts_unit
            FOREIGN KEY (gid_2) REFERENCES admin_units(unit_gid);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_district_ranking_unit') THEN
        ALTER TABLE district_ranking
            ADD CONSTRAINT fk_district_ranking_unit
            FOREIGN KEY (unit_gid) REFERENCES admin_units(unit_gid);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_area_stats_unit') THEN
        ALTER TABLE area_stats
            ADD CONSTRAINT fk_area_stats_unit
            FOREIGN KEY (unit_gid) REFERENCES admin_units(unit_gid);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_transition_matrix_unit') THEN
        ALTER TABLE transition_matrix
            ADD CONSTRAINT fk_transition_matrix_unit
            FOREIGN KEY (unit_gid) REFERENCES admin_units(unit_gid);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_hotspots_unit') THEN
        ALTER TABLE change_hotspots_1km
            ADD CONSTRAINT fk_hotspots_unit
            FOREIGN KEY (unit_gid) REFERENCES admin_units(unit_gid);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_urban_3d_unit') THEN
        ALTER TABLE urban_3d_grid_1km
            ADD CONSTRAINT fk_urban_3d_unit
            FOREIGN KEY (unit_gid) REFERENCES admin_units(unit_gid);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ecology_grid_unit') THEN
        ALTER TABLE ecology_grid_1km
            ADD CONSTRAINT fk_ecology_grid_unit
            FOREIGN KEY (unit_gid) REFERENCES admin_units(unit_gid);
    END IF;
END $$;

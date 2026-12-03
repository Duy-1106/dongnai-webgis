-- =========================================================================
-- BUOC 1.3: LUOC DO 3 BANG DU LIEU NEN THAM KHAO OPENSTREETMAP (EPSG:4326)
-- Ghi chu khoa hoc: Du lieu nen tham khao hien trang (ODbL 1.0 - OSM),
-- duoc cat chinh xac theo ranh gioi tinh Dong Nai (bang admin_province).
-- =========================================================================

DROP TABLE IF EXISTS osm_roads_ref CASCADE;
CREATE TABLE osm_roads_ref (
    gid        SERIAL PRIMARY KEY,
    osm_id     BIGINT NOT NULL,
    name       VARCHAR(200),
    ref        VARCHAR(80),
    highway    VARCHAR(40),
    road_group VARCHAR(60),
    source     VARCHAR(120) DEFAULT 'OpenStreetMap (nền tham khảo hiện tại)',
    geom       geometry(MultiLineString, 4326) NOT NULL
);

DROP TABLE IF EXISTS osm_waterways_ref CASCADE;
CREATE TABLE osm_waterways_ref (
    gid        SERIAL PRIMARY KEY,
    osm_id     BIGINT NOT NULL,
    name       VARCHAR(200),
    water_type VARCHAR(40),
    source     VARCHAR(120) DEFAULT 'OpenStreetMap (nền tham khảo hiện tại)',
    geom       geometry(MultiLineString, 4326) NOT NULL
);

DROP TABLE IF EXISTS osm_lakes_ref CASCADE;
CREATE TABLE osm_lakes_ref (
    gid        SERIAL PRIMARY KEY,
    osm_id     BIGINT NOT NULL,
    name       VARCHAR(200),
    water_type VARCHAR(40),
    area_ha    NUMERIC(12, 2),
    source     VARCHAR(120) DEFAULT 'OpenStreetMap (nền tham khảo hiện tại)',
    geom       geometry(MultiPolygon, 4326) NOT NULL
);

CREATE INDEX idx_osm_roads_geom ON osm_roads_ref USING GIST (geom);
CREATE INDEX idx_osm_roads_group ON osm_roads_ref (road_group);
CREATE INDEX idx_osm_waterways_geom ON osm_waterways_ref USING GIST (geom);
CREATE INDEX idx_osm_lakes_geom ON osm_lakes_ref USING GIST (geom);

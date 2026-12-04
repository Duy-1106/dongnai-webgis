import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export interface AoiAnalysisResponse {
  area_ha: number;
  perimeter_km: number;
  districts: {
    unit_gid: string;
    unit_name: string;
    unit_type: string;
    overlap_ha: number;
    overlap_pct: number;
  }[];
  urban3d: {
    cells: number;
    growth_cells: number;
    avg_dem_m: number;
    avg_h_2020: number;
    avg_h_2023: number;
    avg_h_2025: number;
    max_h_2023: number;
    vol_2020_mil_m3: number;
    vol_2023_mil_m3: number;
    vol_2025_mil_m3: number;
    ghsl_2020_mil_m3: number;
    ghsl_2025_mil_m3: number;
  };
  ecology: {
    cells: number;
    ndvi_2020: number;
    ndvi_2025: number;
    ndvi_delta: number;
    avg_ehi: number;
    eco_hotspots: number;
    severe_drops: number;
  };
  hotspots: {
    cells: number;
    avg_changed_pct: number;
    urban_gain_ha: number;
    forest_loss_ha: number;
  };
  infrastructure: {
    road_segments: number;
    road_length_km: number;
    top_roads: string[];
    lake_count: number;
    lake_area_ha: number;
    top_waters: string[];
  };
}

function extractPolygonGeometry(input: unknown): GeoJSON.Geometry | null {
  if (!input || typeof input !== "object") return null;
  const obj = input as Record<string, unknown>;
  if (obj.type === "Polygon" || obj.type === "MultiPolygon") {
    return obj as unknown as GeoJSON.Geometry;
  }
  if (obj.type === "Feature" && obj.geometry) {
    return extractPolygonGeometry(obj.geometry);
  }
  if (obj.type === "FeatureCollection" && Array.isArray(obj.features)) {
    const polys: GeoJSON.Position[][][] = [];
    for (const f of obj.features) {
      const g = extractPolygonGeometry(f);
      if (!g) continue;
      if (g.type === "Polygon") polys.push(g.coordinates);
      else if (g.type === "MultiPolygon") polys.push(...g.coordinates);
    }
    if (polys.length === 1) return { type: "Polygon", coordinates: polys[0] };
    if (polys.length > 1) return { type: "MultiPolygon", coordinates: polys };
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const geom = extractPolygonGeometry(body?.geojson ?? body?.geometry ?? body);
    if (!geom) {
      return NextResponse.json(
        { error: "Dữ liệu vùng AOI phải là GeoJSON Polygon hoặc MultiPolygon hợp lệ." },
        { status: 400 }
      );
    }

    const geomJson = JSON.stringify(geom);

    // Chay song song cac truy van khong gian ST_Intersects / ST_Intersection tren PostGIS
    const [metaRes, distRes, u3dRes, ecoRes, hotRes, roadRes, waterRes] = await Promise.all([
      pool.query(
        `WITH aoi AS (
           SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)) AS g
         )
         SELECT
           ROUND((ST_Area(g::geography) / 10000.0)::numeric, 2)::float AS area_ha,
           ROUND((ST_Perimeter(g::geography) / 1000.0)::numeric, 2)::float AS perimeter_km
         FROM aoi`,
        [geomJson]
      ),
      pool.query(
        `WITH aoi AS (
           SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)) AS g
         )
         SELECT
           d.unit_gid,
           d.unit_name,
           d.unit_type,
           ROUND((ST_Area(ST_Intersection(d.geom, aoi.g)::geography) / 10000.0)::numeric, 2)::float AS overlap_ha,
           ROUND((
             CASE WHEN ST_Area(aoi.g::geography) > 0
                  THEN ST_Area(ST_Intersection(d.geom, aoi.g)::geography) * 100.0 / ST_Area(aoi.g::geography)
                  ELSE 0 END
           )::numeric, 1)::float AS overlap_pct
         FROM v_districts_summary d, aoi
         WHERE ST_Intersects(d.geom, aoi.g)
         ORDER BY overlap_ha DESC`,
        [geomJson]
      ),
      pool.query(
        `WITH aoi AS (
           SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)) AS g
         )
         SELECT
           COUNT(*)::int AS cells,
           COUNT(*) FILTER (WHERE u.is_growth_zone)::int AS growth_cells,
           COALESCE(ROUND(AVG(u.dem_m)::numeric, 1), 0)::float AS avg_dem_m,
           COALESCE(ROUND(AVG(NULLIF(u.h_2020, 0))::numeric, 2), 0)::float AS avg_h_2020,
           COALESCE(ROUND(AVG(NULLIF(u.h_2023, 0))::numeric, 2), 0)::float AS avg_h_2023,
           COALESCE(ROUND(AVG(NULLIF(u.h_2025, 0))::numeric, 2), 0)::float AS avg_h_2025,
           COALESCE(ROUND(MAX(u.h_2023)::numeric, 2), 0)::float AS max_h_2023,
           COALESCE(ROUND((SUM(u.vol_2020) / 1000000.0)::numeric, 2), 0)::float AS vol_2020_mil_m3,
           COALESCE(ROUND((SUM(u.vol_2023) / 1000000.0)::numeric, 2), 0)::float AS vol_2023_mil_m3,
           COALESCE(ROUND((SUM(u.vol_2025) / 1000000.0)::numeric, 2), 0)::float AS vol_2025_mil_m3,
           COALESCE(ROUND((SUM(u.ghsl_v_2020) / 1000000.0)::numeric, 2), 0)::float AS ghsl_2020_mil_m3,
           COALESCE(ROUND((SUM(u.ghsl_v_2025) / 1000000.0)::numeric, 2), 0)::float AS ghsl_2025_mil_m3
         FROM urban_3d_grid_1km u, aoi
         WHERE ST_Intersects(u.geom, aoi.g)`,
        [geomJson]
      ),
      pool.query(
        `WITH aoi AS (
           SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)) AS g
         )
         SELECT
           COUNT(*)::int AS cells,
           COALESCE(ROUND(AVG(e.ndvi_2020)::numeric, 4), 0)::float AS ndvi_2020,
           COALESCE(ROUND(AVG(e.ndvi_2025)::numeric, 4), 0)::float AS ndvi_2025,
           COALESCE(ROUND(AVG(e.ndvi_delta_20_25)::numeric, 4), 0)::float AS ndvi_delta,
           COALESCE(ROUND(AVG(e.ehi_score)::numeric, 1), 0)::float AS avg_ehi,
           COUNT(*) FILTER (WHERE e.is_eco_hotspot)::int AS eco_hotspots,
           COUNT(*) FILTER (WHERE e.ndvi_delta_20_25 <= -0.12)::int AS severe_drops
         FROM ecology_grid_1km e, aoi
         WHERE ST_Intersects(e.geom, aoi.g)`,
        [geomJson]
      ),
      pool.query(
        `WITH aoi AS (
           SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)) AS g
         )
         SELECT
           COUNT(*)::int AS cells,
           COALESCE(ROUND(AVG(h.changed_pct)::numeric, 1), 0)::float AS avg_changed_pct,
           COALESCE(ROUND(SUM(h.urban_gain_ha)::numeric, 1), 0)::float AS urban_gain_ha,
           COALESCE(ROUND(SUM(h.forest_loss_ha)::numeric, 1), 0)::float AS forest_loss_ha
         FROM change_hotspots_1km h, aoi
         WHERE ST_Intersects(h.geom, aoi.g)`,
        [geomJson]
      ),
      pool.query(
        `WITH aoi AS (
           SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)) AS g
         ),
         matched AS (
           SELECT
             COALESCE(NULLIF(TRIM(r.name), ''), NULLIF(TRIM(r.ref), '')) AS rname,
             ST_Length(ST_Intersection(r.geom, aoi.g)::geography) / 1000.0 AS len_km
           FROM osm_roads_ref r, aoi
           WHERE ST_Intersects(r.geom, aoi.g)
         )
         SELECT
           COUNT(*)::int AS road_segments,
           COALESCE(ROUND(SUM(len_km)::numeric, 2), 0)::float AS road_length_km,
           COALESCE(
             (SELECT ARRAY_AGG(rname ORDER BY total_len DESC)
              FROM (
                SELECT rname, SUM(len_km) AS total_len
                FROM matched
                WHERE rname IS NOT NULL
                GROUP BY rname
                ORDER BY total_len DESC
                LIMIT 5
              ) s),
             ARRAY[]::text[]
           ) AS top_roads
         FROM matched`,
        [geomJson]
      ),
      pool.query(
        `WITH aoi AS (
           SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)) AS g
         ),
         lakes AS (
           SELECT
             NULLIF(TRIM(l.name), '') AS wname,
             ST_Area(ST_Intersection(l.geom, aoi.g)::geography) / 10000.0 AS area_ha
           FROM osm_lakes_ref l, aoi
           WHERE ST_Intersects(l.geom, aoi.g)
         ),
         rivers AS (
           SELECT DISTINCT NULLIF(TRIM(w.name), '') AS wname
           FROM osm_waterways_ref w, aoi
           WHERE ST_Intersects(w.geom, aoi.g) AND NULLIF(TRIM(w.name), '') IS NOT NULL
           LIMIT 4
         )
         SELECT
           (SELECT COUNT(*)::int FROM lakes) AS lake_count,
           COALESCE((SELECT ROUND(SUM(area_ha)::numeric, 2)::float FROM lakes), 0) AS lake_area_ha,
           COALESCE(
             (SELECT ARRAY_AGG(wname) FROM (
               SELECT wname FROM lakes WHERE wname IS NOT NULL
               UNION
               SELECT wname FROM rivers WHERE wname IS NOT NULL
               LIMIT 5
             ) u),
             ARRAY[]::text[]
           ) AS top_waters`,
        [geomJson]
      ),
    ]);

    const meta = metaRes.rows[0] || { area_ha: 0, perimeter_km: 0 };
    if (meta.area_ha <= 0) {
      return NextResponse.json(
        { error: "Diện tích vùng khoanh bằng 0. Hãy vẽ ít nhất 3 điểm không thẳng hàng." },
        { status: 400 }
      );
    }

    const payload: AoiAnalysisResponse = {
      area_ha: meta.area_ha,
      perimeter_km: meta.perimeter_km,
      districts: distRes.rows,
      urban3d: u3dRes.rows[0],
      ecology: ecoRes.rows[0],
      hotspots: hotRes.rows[0],
      infrastructure: {
        road_segments: roadRes.rows[0]?.road_segments ?? 0,
        road_length_km: roadRes.rows[0]?.road_length_km ?? 0,
        top_roads: roadRes.rows[0]?.top_roads ?? [],
        lake_count: waterRes.rows[0]?.lake_count ?? 0,
        lake_area_ha: waterRes.rows[0]?.lake_area_ha ?? 0,
        top_waters: waterRes.rows[0]?.top_waters ?? [],
      },
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("API /api/spatial/aoi error:", error);
    return NextResponse.json(
      { error: "Không thể thực hiện phân tích không gian PostGIS cho vùng AOI." },
      { status: 500 }
    );
  }
}

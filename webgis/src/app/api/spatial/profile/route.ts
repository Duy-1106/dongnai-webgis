import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export interface ProfileSamplePoint {
  idx: number;
  dist_km: number;
  lat: number;
  lng: number;
  unit_name: string | null;
  dem_m: number | null;
  h_2023_m: number;
  vol_2025_k_m3: number;
  changed_pct: number | null;
  is_water: boolean;
}

export interface SpatialProfileResponse {
  total_km: number;
  sample_count: number;
  summary: {
    min_dem_m: number | null;
    max_dem_m: number | null;
    max_h_2023_m: number;
    avg_changed_pct: number | null;
    districts: string[];
  };
  samples: ProfileSamplePoint[];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawCoords = body?.coordinates;
    const requestedSamples = Number(body?.samples || 45);
    const sampleCount = Math.min(80, Math.max(15, Number.isNaN(requestedSamples) ? 45 : requestedSamples));

    if (!Array.isArray(rawCoords) || rawCoords.length < 2) {
      return NextResponse.json(
        { error: "Tuyến cắt cần ít nhất 2 điểm tọa độ [lng, lat]." },
        { status: 400 }
      );
    }

    const cleanCoords: [number, number][] = [];
    for (const c of rawCoords) {
      if (Array.isArray(c) && c.length >= 2) {
        const lng = Number(c[0]);
        const lat = Number(c[1]);
        if (Number.isFinite(lng) && Number.isFinite(lat)) {
          cleanCoords.push([lng, lat]);
        }
      }
    }
    if (cleanCoords.length < 2) {
      return NextResponse.json({ error: "Tọa độ tuyến cắt không hợp lệ." }, { status: 400 });
    }

    const lineGeoJson = JSON.stringify({
      type: "LineString",
      coordinates: cleanCoords,
    });

    const res = await pool.query(
      `WITH line_src AS (
         SELECT ST_SetSRID(ST_GeomFromGeoJSON($1), 4326) AS g
       ),
       len_info AS (
         SELECT g, (ST_Length(g::geography) / 1000.0) AS total_km
         FROM line_src
       ),
       pts AS (
         SELECT
           n AS idx,
           ROUND((total_km * n / ($2::float - 1))::numeric, 2)::float AS dist_km,
           total_km::float AS total_km,
           ST_LineInterpolatePoint(
             g,
             LEAST(1.0, GREATEST(0.0, n::float / ($2::float - 1)))
           ) AS pt
         FROM len_info, generate_series(0, $2::int - 1) AS n
       )
       SELECT
         p.idx,
         p.dist_km,
         p.total_km,
         ROUND(ST_Y(p.pt)::numeric, 5)::float AS lat,
         ROUND(ST_X(p.pt)::numeric, 5)::float AS lng,
         COALESCE(u.unit_name, h.unit_name, d.unit_name) AS unit_name,
         u.dem_m::float AS dem_m,
         COALESCE(u.h_2023, 0)::float AS h_2023_m,
         ROUND((COALESCE(u.vol_2025, 0) / 1000.0)::numeric, 1)::float AS vol_2025_k_m3,
         h.changed_pct::float AS changed_pct,
         (w.gid IS NOT NULL) AS is_water
       FROM pts p
       LEFT JOIN LATERAL (
         SELECT unit_name, dem_m, h_2023, vol_2025
         FROM urban_3d_grid_1km u0
         WHERE ST_Intersects(u0.geom, p.pt)
         LIMIT 1
       ) u ON TRUE
       LEFT JOIN LATERAL (
         SELECT unit_name, changed_pct
         FROM change_hotspots_1km h0
         WHERE ST_Intersects(h0.geom, p.pt)
         LIMIT 1
       ) h ON TRUE
       LEFT JOIN LATERAL (
         SELECT gid
         FROM osm_lakes_ref w0
         WHERE ST_Intersects(w0.geom, p.pt)
         LIMIT 1
       ) w ON TRUE
       LEFT JOIN LATERAL (
         SELECT unit_name
         FROM v_districts_summary d0
         WHERE ST_Intersects(d0.geom, p.pt)
         LIMIT 1
       ) d ON TRUE
       ORDER BY p.idx ASC`,
      [lineGeoJson, sampleCount]
    );

    const rows = res.rows;
    const totalKm = rows[0]?.total_km ? Number(rows[0].total_km.toFixed(2)) : 0;

    const samples: ProfileSamplePoint[] = rows.map((r) => ({
      idx: r.idx,
      dist_km: r.dist_km,
      lat: r.lat,
      lng: r.lng,
      unit_name: r.unit_name ?? null,
      dem_m: r.dem_m !== null && r.dem_m !== undefined ? Number(r.dem_m) : null,
      h_2023_m: Number(r.h_2023_m ?? 0),
      vol_2025_k_m3: Number(r.vol_2025_k_m3 ?? 0),
      changed_pct:
        r.changed_pct !== null && r.changed_pct !== undefined ? Number(r.changed_pct) : null,
      is_water: Boolean(r.is_water),
    }));

    const dems = samples.map((s) => s.dem_m).filter((v): v is number => v !== null);
    const chgs = samples.map((s) => s.changed_pct).filter((v): v is number => v !== null);
    const districtSet = new Set<string>();
    for (const s of samples) {
      if (s.unit_name) districtSet.add(s.unit_name);
    }

    const payload: SpatialProfileResponse = {
      total_km: totalKm,
      sample_count: samples.length,
      summary: {
        min_dem_m: dems.length ? Number(Math.min(...dems).toFixed(1)) : null,
        max_dem_m: dems.length ? Number(Math.max(...dems).toFixed(1)) : null,
        max_h_2023_m: Number(Math.max(0, ...samples.map((s) => s.h_2023_m)).toFixed(1)),
        avg_changed_pct: chgs.length
          ? Number((chgs.reduce((a, b) => a + b, 0) / chgs.length).toFixed(1))
          : null,
        districts: Array.from(districtSet),
      },
      samples,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("API /api/spatial/profile error:", error);
    return NextResponse.json(
      { error: "Không thể trích xuất mặt cắt địa hình & lớp phủ dọc tuyến từ PostGIS." },
      { status: 500 }
    );
  }
}

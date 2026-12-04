import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    if (q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const pattern = `%${q}%`;
    const [roadsRes, waterRes] = await Promise.all([
      pool.query(
        `SELECT
           COALESCE(NULLIF(name, ''), ref) AS label,
           road_group,
           MAX(ref) AS ref,
           COUNT(*)::int AS segs,
           ST_Y(ST_Centroid(ST_Collect(geom)))::float AS lat,
           ST_X(ST_Centroid(ST_Collect(geom)))::float AS lng
         FROM osm_roads_ref
         WHERE (name ILIKE $1 OR ref ILIKE $1)
           AND COALESCE(NULLIF(name, ''), ref) IS NOT NULL
         GROUP BY COALESCE(NULLIF(name, ''), ref), road_group
         ORDER BY
           CASE road_group
             WHEN 'Cao tốc' THEN 1
             WHEN 'Quốc lộ' THEN 2
             WHEN 'Đường trục chính' THEN 3
             ELSE 4
           END,
           COUNT(*) DESC
         LIMIT 10`,
        [pattern]
      ),
      pool.query(
        `SELECT
           name AS label,
           water_type,
           ST_Y(ST_Centroid(ST_Collect(geom)))::float AS lat,
           ST_X(ST_Centroid(ST_Collect(geom)))::float AS lng
         FROM (
           SELECT name, water_type, geom FROM osm_lakes_ref WHERE name ILIKE $1
           UNION ALL
           SELECT name, water_type, geom FROM osm_waterways_ref WHERE name ILIKE $1
         ) w
         GROUP BY name, water_type
         LIMIT 5`,
        [pattern]
      ),
    ]);

    const results = [
      ...roadsRes.rows.map((r, i) => ({
        id: `pg-road-${i}-${r.label}`,
        label: r.label,
        sublabel: `${r.road_group}${r.ref ? ` (${r.ref})` : ""} • Đồng Nai`,
        lat: r.lat,
        lng: r.lng,
        zoom: r.road_group === "Cao tốc" || r.road_group === "Quốc lộ" ? 12 : 14,
        category: "road",
      })),
      ...waterRes.rows.map((w, i) => ({
        id: `pg-water-${i}-${w.label}`,
        label: w.label,
        sublabel: `Thủy văn (${w.water_type}) • Đồng Nai`,
        lat: w.lat,
        lng: w.lng,
        zoom: 12,
        category: "water",
      })),
    ];

    return NextResponse.json({ results });
  } catch (error) {
    console.error("API /api/search error:", error);
    return NextResponse.json({ results: [] }, { status: 500 });
  }
}

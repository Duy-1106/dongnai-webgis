import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const unitGid = searchParams.get("unit_gid") || null;
    const minPct = Number(searchParams.get("min_pct") || 25);

    const res = await pool.query(
      `SELECT
         to_jsonb(h) - 'geom' AS props,
         ST_AsGeoJSON(h.geom, 5)::json AS geometry
       FROM change_hotspots_1km h
       WHERE ($1::text IS NULL OR h.unit_gid = $1)
         AND h.changed_pct >= $2
       ORDER BY h.changed_pct DESC
       LIMIT 4000`,
      [unitGid, Number.isNaN(minPct) ? 25 : minPct]
    );

    const features = res.rows.map((r) => ({
      type: "Feature",
      geometry: r.geometry,
      properties: r.props,
    }));

    return NextResponse.json({
      type: "FeatureCollection",
      count: features.length,
      features,
    });
  } catch (error) {
    console.error("API /api/hotspots error:", error);
    return NextResponse.json(
      { error: "Không thể tải lưới điểm nóng 1km từ PostGIS." },
      { status: 500 }
    );
  }
}
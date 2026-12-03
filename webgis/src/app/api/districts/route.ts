import { NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await pool.query(
      `SELECT
         gid, unit_gid, unit_name, unit_type, rank,
         total_ha::float, changed_ha::float, changed_pct::float,
         urban_2020_ha::float, urban_2025_ha::float, urban_new_ha::float,
         urban_net_ha::float, forest_net_ha::float,
         ST_XMin(geom)::float AS min_lng,
         ST_YMin(geom)::float AS min_lat,
         ST_XMax(geom)::float AS max_lng,
         ST_YMax(geom)::float AS max_lat,
         ST_AsGeoJSON(ST_SimplifyPreserveTopology(geom, 0.0005), 5)::json AS geometry
       FROM v_districts_summary
       ORDER BY rank ASC`
    );

    const features = res.rows.map((row) => {
      const { geometry, ...properties } = row;
      return {
        type: "Feature",
        geometry,
        properties,
      };
    });

    return NextResponse.json({
      type: "FeatureCollection",
      features,
    });
  } catch (error) {
    console.error("API /api/districts error:", error);
    return NextResponse.json(
      { error: "Không thể tải lớp không gian 11 huyện/TP từ PostGIS." },
      { status: 500 }
    );
  }
}
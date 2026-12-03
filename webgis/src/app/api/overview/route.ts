import { NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [classesRes, unitsRes, rankingRes, modelsRes, hotspotRes] =
      await Promise.all([
        pool.query(
          `SELECT class_id, class_code, class_name, color_hex, description
           FROM landcover_classes
           ORDER BY class_id ASC`
        ),
        pool.query(
          `SELECT DISTINCT a.unit_gid, a.unit_name, a.unit_type,
                  COALESCE(r.rank, 0) AS sort_order
           FROM area_stats a
           LEFT JOIN district_ranking r ON a.unit_gid = r.unit_gid
           ORDER BY sort_order ASC, a.unit_name ASC`
        ),
        pool.query(
          `SELECT rank, unit_gid, unit_name, unit_type,
                  total_ha::float, changed_ha::float, changed_pct::float,
                  urban_2020_ha::float, urban_2025_ha::float,
                  urban_new_ha::float, urban_net_ha::float, forest_net_ha::float
           FROM district_ranking
           ORDER BY rank ASC`
        ),
        pool.query(
          `SELECT model_code, model_name, is_selected,
                  train_samples, val_samples,
                  runtime_sec::float, oa_pct::float, kappa::float,
                  macro_f1_pct::float, f1_built_pct::float,
                  f1_agri_pct::float, f1_forest_pct::float,
                  f1_water_pct::float, f1_bare_pct::float
           FROM model_evaluation
           ORDER BY oa_pct DESC`
        ),
        pool.query(
          `SELECT
             COUNT(*)::int AS total_cells,
             COUNT(*) FILTER (WHERE changed_pct >= 60)::int AS very_high_cells,
             COUNT(*) FILTER (WHERE changed_pct >= 40 AND changed_pct < 60)::int AS high_cells,
             COUNT(*) FILTER (WHERE changed_pct < 40)::int AS medium_cells
           FROM change_hotspots_1km`
        ),
      ]);

    const provinceUnit =
      unitsRes.rows.find((u) => Number(u.sort_order) === 0) ||
      unitsRes.rows[0] ||
      null;

    return NextResponse.json({
      classes: classesRes.rows,
      units: unitsRes.rows,
      provinceUnitGid: provinceUnit?.unit_gid ?? null,
      ranking: rankingRes.rows,
      models: modelsRes.rows,
      hotspotSummary: hotspotRes.rows[0] ?? {
        total_cells: 0,
        very_high_cells: 0,
        high_cells: 0,
        medium_cells: 0,
      },
    });
  } catch (error) {
    console.error("API /api/overview error:", error);
    return NextResponse.json(
      { error: "Không thể tải dữ liệu tổng quan từ PostgreSQL/PostGIS." },
      { status: 500 }
    );
  }
}
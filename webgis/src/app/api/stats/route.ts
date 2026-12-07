import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let unitGid = searchParams.get("unit_gid");
    let yearFrom = Number(searchParams.get("year_from") || 2020);
    let yearTo = Number(searchParams.get("year_to") || 2025);

    if (Number.isNaN(yearFrom) || yearFrom < 2020 || yearFrom > 2025) yearFrom = 2020;
    if (Number.isNaN(yearTo) || yearTo < 2020 || yearTo > 2025) yearTo = 2025;
    if (yearFrom > yearTo) {
      const tmp = yearFrom;
      yearFrom = yearTo;
      yearTo = tmp;
    }

    if (!unitGid) {
      const provRes = await pool.query(
        `SELECT DISTINCT a.unit_gid
         FROM area_stats a
         LEFT JOIN district_ranking r ON a.unit_gid = r.unit_gid
         WHERE r.unit_gid IS NULL
         LIMIT 1`
      );
      unitGid = provRes.rows[0]?.unit_gid;
    }

    const [areaRes, transRes] = await Promise.all([
      pool.query(
        `SELECT year, unit_gid, unit_name, unit_type, class_id, class_name,
                pixel_count::bigint::float AS pixel_count,
                area_ha::float, area_pct::float
         FROM area_stats
         WHERE unit_gid = $1
         ORDER BY year ASC, class_id ASC`,
        [unitGid]
      ),
      yearFrom < yearTo
        ? pool.query(
            `SELECT year_from, year_to, unit_gid, unit_name,
                    from_class, to_class,
                    pixel_count::bigint::float AS pixel_count,
                    area_ha::float, pct_of_from::float
             FROM transition_matrix
             WHERE unit_gid = $1 AND year_from = $2 AND year_to = $3
             ORDER BY from_class ASC, to_class ASC`,
            [unitGid, yearFrom, yearTo]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    return NextResponse.json({
      unit_gid: unitGid,
      unit_name: areaRes.rows[0]?.unit_name ?? "",
      year_from: yearFrom,
      year_to: yearTo,
      areaByYear: areaRes.rows,
      transitions: transRes.rows,
    });
  } catch (error) {
    console.error("API /api/stats error:", error);
    return NextResponse.json(
      { error: "Không thể truy vấn thống kê lớp phủ và ma trận chuyển đổi." },
      { status: 500 }
    );
  }
}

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

    const [areaRes, transRes, markovBaseRes] = await Promise.all([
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
      pool.query(
        `SELECT from_class, to_class, area_ha::float
         FROM transition_matrix
         WHERE unit_gid = $1 AND year_from = 2020 AND year_to = 2025`,
        [unitGid]
      ),
    ]);

    // Tinh du bao xu the nam 2030 theo mo hinh Chuoi Markov bac 1: A_2030 = A_2025 * P_(2020->2025)
    const rows2025 = areaRes.rows.filter((r) => r.year === 2025);
    const total2025 = rows2025.reduce((s, r) => s + Number(r.area_ha), 0);

    // Xay dung ma tran xac suat chuyen doi P chuan hoa tong moi hang = 1.0
    const rowSum = new Map<number, number>();
    for (const t of markovBaseRes.rows) {
      rowSum.set(t.from_class, (rowSum.get(t.from_class) || 0) + Number(t.area_ha));
    }

    const predHa = new Map<number, number>([
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [5, 0],
    ]);

    for (const r25 of rows2025) {
      const i = Number(r25.class_id);
      const a25 = Number(r25.area_ha);
      const rTot = rowSum.get(i) || 0;
      if (rTot <= 0) {
        predHa.set(i, (predHa.get(i) || 0) + a25);
        continue;
      }
      for (const t of markovBaseRes.rows) {
        if (Number(t.from_class) !== i) continue;
        const j = Number(t.to_class);
        const pij = Number(t.area_ha) / rTot;
        predHa.set(j, (predHa.get(j) || 0) + a25 * pij);
      }
    }

    const forecast2030 = rows2025
      .sort((a, b) => Number(a.class_id) - Number(b.class_id))
      .map((r25) => {
        const cid = Number(r25.class_id);
        const a25 = Number(r25.area_ha);
        const a30 = Number((predHa.get(cid) ?? a25).toFixed(1));
        return {
          class_id: cid,
          class_name: r25.class_name,
          area_2025_ha: Number(a25.toFixed(1)),
          area_2030_ha: a30,
          pct_2030: total2025 > 0 ? Number(((a30 * 100) / total2025).toFixed(2)) : 0,
          delta_25_30_ha: Number((a30 - a25).toFixed(1)),
        };
      });

    return NextResponse.json({
      unit_gid: unitGid,
      unit_name: areaRes.rows[0]?.unit_name ?? "",
      year_from: yearFrom,
      year_to: yearTo,
      areaByYear: areaRes.rows,
      transitions: transRes.rows,
      forecast2030,
    });
  } catch (error) {
    console.error("API /api/stats error:", error);
    return NextResponse.json(
      { error: "Không thể truy vấn thống kê lớp phủ và ma trận chuyển đổi." },
      { status: 500 }
    );
  }
}

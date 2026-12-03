"use client";

import { useMemo, useState } from "react";
import type { TransitionRow } from "@/types/webgis";

const CLASS_META: Record<number, { short: string; color: string }> = {
  1: { short: "Đô thị", color: "#E53935" },
  2: { short: "Nông nghiệp", color: "#FBC02D" },
  3: { short: "Rừng/CLN", color: "#2E7D32" },
  4: { short: "Mặt nước", color: "#1E88E5" },
  5: { short: "Đất trống", color: "#A1887F" },
};

interface SankeyTransitionChartProps {
  transitions: TransitionRow[];
  yearFrom: number;
  yearTo: number;
}

interface RibbonItem {
  key: string;
  from: number;
  to: number;
  ha: number;
  pct: number;
  path: string;
  color: string;
  isChange: boolean;
}

export default function SankeyTransitionChart({
  transitions,
  yearFrom,
  yearTo,
}: SankeyTransitionChartProps) {
  const [onlyChanged, setOnlyChanged] = useState<boolean>(true);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const { leftNodes, rightNodes, ribbons, totalShownHa } = useMemo(() => {
    const filtered = transitions.filter((t) => {
      if (t.area_ha <= 0) return false;
      if (onlyChanged && t.from_class === t.to_class) return false;
      return true;
    });

    const leftTotals = new Map<number, number>();
    const rightTotals = new Map<number, number>();
    for (let cid = 1; cid <= 5; cid++) {
      leftTotals.set(cid, 0);
      rightTotals.set(cid, 0);
    }

    let sumHa = 0;
    for (const t of filtered) {
      leftTotals.set(t.from_class, (leftTotals.get(t.from_class) || 0) + t.area_ha);
      rightTotals.set(t.to_class, (rightTotals.get(t.to_class) || 0) + t.area_ha);
      sumHa += t.area_ha;
    }

    const svgH = 220;
    const topPad = 14;
    const bottomPad = 14;
    const gap = 8;
    const usableH = svgH - topPad - bottomPad;

    const buildNodes = (totals: Map<number, number>) => {
      const activeIds = [1, 2, 3, 4, 5].filter((id) => (totals.get(id) || 0) > 0);
      const totalGap = Math.max(0, activeIds.length - 1) * gap;
      const scaleH = Math.max(40, usableH - totalGap);
      const grand = activeIds.reduce((acc, id) => acc + (totals.get(id) || 0), 0) || 1;

      let yCursor = topPad;
      const result: {
        id: number;
        y: number;
        h: number;
        ha: number;
        offset: number;
      }[] = [];

      for (const id of activeIds) {
        const ha = totals.get(id) || 0;
        const h = Math.max(8, (ha / grand) * scaleH);
        result.push({ id, y: yCursor, h, ha, offset: 0 });
        yCursor += h + gap;
      }
      return result;
    };

    const lNodes = buildNodes(leftTotals);
    const rNodes = buildNodes(rightTotals);
    const lMap = new Map(lNodes.map((n) => [n.id, n]));
    const rMap = new Map(rNodes.map((n) => [n.id, n]));

    const xLeft = 86;
    const nodeW = 12;
    const xRight = 278;

    const sortedFlows = [...filtered].sort((a, b) => {
      if (a.from_class !== b.from_class) return a.from_class - b.from_class;
      return a.to_class - b.to_class;
    });

    const builtRibbons: RibbonItem[] = [];
    for (const f of sortedFlows) {
      const ln = lMap.get(f.from_class);
      const rn = rMap.get(f.to_class);
      if (!ln || !rn || ln.ha <= 0 || rn.ha <= 0) continue;

      const lh = Math.max(1.2, (f.area_ha / ln.ha) * ln.h);
      const rh = Math.max(1.2, (f.area_ha / rn.ha) * rn.h);

      const y0 = ln.y + ln.offset;
      const y1 = y0 + lh;
      ln.offset += lh;

      const y2 = rn.y + rn.offset;
      const y3 = y2 + rh;
      rn.offset += rh;

      const x0 = xLeft + nodeW;
      const x1 = xRight;
      const cx = (x0 + x1) / 2;

      const path = [
        `M ${x0} ${y0}`,
        `C ${cx} ${y0}, ${cx} ${y2}, ${x1} ${y2}`,
        `L ${x1} ${y3}`,
        `C ${cx} ${y3}, ${cx} ${y1}, ${x0} ${y1}`,
        "Z",
      ].join(" ");

      builtRibbons.push({
        key: `${f.from_class}-${f.to_class}`,
        from: f.from_class,
        to: f.to_class,
        ha: f.area_ha,
        pct: f.pct_of_from,
        path,
        color: CLASS_META[f.from_class]?.color || "#94a3b8",
        isChange: f.from_class !== f.to_class,
      });
    }

    return {
      leftNodes: lNodes,
      rightNodes: rNodes,
      ribbons: builtRibbons,
      totalShownHa: sumHa,
    };
  }, [transitions, onlyChanged]);

  const hoveredRibbon = useMemo(
    () => ribbons.find((r) => r.key === hoveredKey) || null,
    [ribbons, hoveredKey]
  );

  if (!transitions.length) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-800">
            Biểu đồ Sankey chuyển đổi ({yearFrom} → {yearTo})
          </div>
          <div className="text-[10px] text-slate-500">
            Tổng diện tích hiển thị:{" "}
            <strong>
              {totalShownHa.toLocaleString("vi-VN", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{" "}
              ha
            </strong>
          </div>
        </div>
        <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-semibold">
          <button
            onClick={() => setOnlyChanged(true)}
            className={`rounded px-2 py-0.5 transition ${
              onlyChanged ? "bg-sky-600 text-white" : "text-slate-600"
            }`}
          >
            Biến động
          </button>
          <button
            onClick={() => setOnlyChanged(false)}
            className={`rounded px-2 py-0.5 transition ${
              !onlyChanged ? "bg-sky-600 text-white" : "text-slate-600"
            }`}
          >
            Tất cả
          </button>
        </div>
      </div>

      <div className="relative w-full">
        <svg viewBox="0 0 380 220" className="h-56 w-full select-none">
          {/* Header nam */}
          <text x={86} y={10} fontSize={10} fontWeight={700} fill="#475569">
            Năm {yearFrom}
          </text>
          <text x={290} y={10} fontSize={10} fontWeight={700} fill="#475569" textAnchor="end">
            Năm {yearTo}
          </text>

          {/* Cac dai chuyen doi */}
          {ribbons.map((r) => {
            const isHovered = hoveredKey === r.key;
            const dimmed = hoveredKey !== null && !isHovered;
            return (
              <path
                key={r.key}
                d={r.path}
                fill={r.color}
                fillOpacity={isHovered ? 0.85 : dimmed ? 0.1 : r.isChange ? 0.48 : 0.22}
                stroke={isHovered ? "#0f172a" : "none"}
                strokeWidth={isHovered ? 0.8 : 0}
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredKey(r.key)}
                onMouseLeave={() => setHoveredKey(null)}
              />
            );
          })}

          {/* Cot ben trai */}
          {leftNodes.map((n) => (
            <g key={`l-${n.id}`}>
              <rect
                x={86}
                y={n.y}
                width={12}
                height={n.h}
                rx={2}
                fill={CLASS_META[n.id]?.color}
              />
              <text
                x={81}
                y={n.y + n.h / 2 + 3}
                textAnchor="end"
                fontSize={10}
                fontWeight={600}
                fill="#1e293b"
              >
                {CLASS_META[n.id]?.short}
              </text>
            </g>
          ))}

          {/* Cot ben phai */}
          {rightNodes.map((n) => (
            <g key={`r-${n.id}`}>
              <rect
                x={278}
                y={n.y}
                width={12}
                height={n.h}
                rx={2}
                fill={CLASS_META[n.id]?.color}
              />
              <text
                x={295}
                y={n.y + n.h / 2 + 3}
                textAnchor="start"
                fontSize={10}
                fontWeight={600}
                fill="#1e293b"
              >
                {CLASS_META[n.id]?.short}
              </text>
            </g>
          ))}
        </svg>

        <div className="mt-1 min-h-[24px] rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
          {hoveredRibbon ? (
            <span>
              <strong style={{ color: CLASS_META[hoveredRibbon.from]?.color }}>
                {CLASS_META[hoveredRibbon.from]?.short}
              </strong>{" "}
              →{" "}
              <strong style={{ color: CLASS_META[hoveredRibbon.to]?.color }}>
                {CLASS_META[hoveredRibbon.to]?.short}
              </strong>
              :{" "}
              <strong className="font-mono text-slate-900">
                {hoveredRibbon.ha.toLocaleString("vi-VN", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                ha
              </strong>{" "}
              ({hoveredRibbon.pct.toFixed(1)}% lớp gốc)
            </span>
          ) : (
            <span className="text-slate-400">
              Rê chuột vào từng dải dòng chảy để xem diện tích chuyển đổi chi tiết.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

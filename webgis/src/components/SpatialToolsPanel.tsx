"use client";

import { useRef, useState } from "react";
import {
  Activity,
  Box,
  Building2,
  CircleDot,
  Flame,
  Leaf,
  LineChart,
  Loader2,
  MapPinned,
  Mountain,
  Pentagon,
  Play,
  RotateCw,
  Route,
  ScanSearch,
  Trash2,
  Undo2,
  Upload,
  Waves,
  X,
} from "lucide-react";
import type { AoiAnalysisResponse } from "@/app/api/spatial/aoi/route";
import type {
  ProfileSamplePoint,
  SpatialProfileResponse,
} from "@/app/api/spatial/profile/route";

export type AoiSubMode = "radius" | "polygon" | "upload";

export interface AoiPreset {
  label: string;
  lat: number;
  lng: number;
  radiusKm: number;
}

export interface ProfilePreset {
  label: string;
  points: [number, number][]; // [lat, lng]
}

export const AOI_PRESETS: AoiPreset[] = [
  { label: "Sân bay Long Thành (5 km)", lat: 10.7765, lng: 107.0745, radiusKm: 5 },
  { label: "TP. Biên Hòa (3 km)", lat: 10.9574, lng: 106.8426, radiusKm: 3 },
  { label: "Hồ Trị An (5 km)", lat: 11.175, lng: 107.115, radiusKm: 5 },
];

export const PROFILE_PRESETS: ProfilePreset[] = [
  {
    label: "Biên Hòa → Long Thành → Nhơn Trạch",
    points: [
      [10.9574, 106.8426],
      [10.7765, 107.0745],
      [10.705, 106.895],
    ],
  },
  {
    label: "Hồ Trị An → Núi Chứa Chan",
    points: [
      [11.175, 107.115],
      [10.9455, 107.3755],
    ],
  },
];

function fmt(n: number, digits = 1): string {
  return Number(n || 0).toLocaleString("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// =========================================================================
// 1. PANEL PHAN TICH KHONG GIAN VUNG AOI (POSTGIS ST_INTERSECTS)
// =========================================================================
interface AoiPanelProps {
  subMode: AoiSubMode;
  onChangeSubMode: (mode: AoiSubMode) => void;
  radiusKm: number;
  onChangeRadiusKm: (km: number) => void;
  polygonVertexCount: number;
  loading: boolean;
  error: string | null;
  result: AoiAnalysisResponse | null;
  aoiTitle: string;
  onUndoVertex: () => void;
  onRunPolygon: () => void;
  onRunPreset: (preset: AoiPreset) => void;
  onUploadGeoJson: (file: File) => void;
  onClear: () => void;
  onClose: () => void;
}

export function AoiAnalysisPanel({
  subMode,
  onChangeSubMode,
  radiusKm,
  onChangeRadiusKm,
  polygonVertexCount,
  loading,
  error,
  result,
  aoiTitle,
  onUndoVertex,
  onRunPolygon,
  onRunPreset,
  onUploadGeoJson,
  onClear,
  onClose,
}: AoiPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const volGrowthPct =
    result && result.urban3d.vol_2020_mil_m3 > 0
      ? ((result.urban3d.vol_2025_mil_m3 - result.urban3d.vol_2020_mil_m3) * 100) /
        result.urban3d.vol_2020_mil_m3
      : 0;

  return (
    <div className="absolute top-14 left-3 z-[462] flex max-h-[calc(100%-86px)] w-80 max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-indigo-200 bg-white/97 text-xs text-slate-800 shadow-2xl backdrop-blur">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-indigo-100 bg-indigo-950 px-3 py-2 text-white">
        <div className="flex items-center gap-1.5 font-bold">
          <ScanSearch className="h-4 w-4 text-indigo-300" />
          <span>Khoanh vùng AOI (PostGIS)</span>
        </div>
        <button
          onClick={onClose}
          title="Đóng công cụ AOI"
          className="rounded p-0.5 text-indigo-300 hover:bg-indigo-900 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body cuon duoc */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {/* 3 che do khoanh vung */}
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-[10.5px] font-semibold">
          <button
            onClick={() => onChangeSubMode("radius")}
            className={`flex items-center justify-center gap-1 rounded-md py-1 transition ${
              subMode === "radius"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CircleDot className="h-3 w-3" /> Bán kính
          </button>
          <button
            onClick={() => onChangeSubMode("polygon")}
            className={`flex items-center justify-center gap-1 rounded-md py-1 transition ${
              subMode === "polygon"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Pentagon className="h-3 w-3" /> Vẽ vùng
          </button>
          <button
            onClick={() => onChangeSubMode("upload")}
            className={`flex items-center justify-center gap-1 rounded-md py-1 transition ${
              subMode === "upload"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Upload className="h-3 w-3" /> GeoJSON
          </button>
        </div>

        {/* Huong dan & Dieu khien tung che do */}
        {subMode === "radius" && (
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-indigo-950">
                Chọn bán kính rồi bấm lên bản đồ:
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[1, 2, 5, 10].map((km) => (
                <button
                  key={km}
                  onClick={() => onChangeRadiusKm(km)}
                  className={`rounded py-1 text-[11px] font-bold transition ${
                    radiusKm === km
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50"
                  }`}
                >
                  {km} km
                </button>
              ))}
            </div>
          </div>
        )}

        {subMode === "polygon" && (
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-2 space-y-2">
            <div className="text-[11px] text-indigo-950">
              Bấm lần lượt <strong>≥ 3 điểm</strong> trên bản đồ ({polygonVertexCount} điểm đã chọn).
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={onUndoVertex}
                disabled={polygonVertexCount === 0}
                className="flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Undo2 className="h-3 w-3" /> Lùi
              </button>
              <button
                onClick={onRunPolygon}
                disabled={polygonVertexCount < 3 || loading}
                className="flex flex-1 items-center justify-center gap-1 rounded bg-indigo-600 px-2 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-40"
              >
                <Play className="h-3 w-3" /> Phân tích PostGIS
              </button>
            </div>
          </div>
        )}

        {subMode === "upload" && (
          <div className="rounded-lg border border-dashed border-indigo-300 bg-indigo-50/40 p-2.5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".geojson,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadGeoJson(file);
                e.target.value = "";
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-indigo-700"
            >
              <Upload className="h-3.5 w-3.5" /> Chọn file .geojson dự án
            </button>
            <p className="mt-1 text-[10px] text-slate-500">
              Hỗ trợ Polygon / MultiPolygon / FeatureCollection (WGS84).
            </p>
          </div>
        )}

        {/* Goi y khoanh nhanh cac khu vuc trong diem */}
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Khoanh nhanh trọng điểm
          </div>
          <div className="flex flex-wrap gap-1">
            {AOI_PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => onRunPreset(p)}
                disabled={loading}
                className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-medium text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dang truy van */}
        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50/60 py-4 text-xs font-medium text-indigo-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang cắt không gian PostGIS (ST_Intersects)...
          </div>
        )}

        {/* Loi */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-700">
            {error}
          </div>
        )}

        {/* Ket qua phan tich PostGIS */}
        {result && !loading && (
          <div className="space-y-2 border-t border-slate-200 pt-2">
            <div className="flex items-center justify-between">
              <div className="truncate font-bold text-indigo-950">{aoiTitle}</div>
              <button
                onClick={onClear}
                className="flex items-center gap-0.5 rounded border border-red-200 px-1.5 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" /> Xóa
              </button>
            </div>

            {/* Tong quan dien tich & hanh chinh */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <div className="text-[10px] text-slate-500">Diện tích vùng</div>
                <div className="font-mono text-sm font-extrabold text-slate-900">
                  {fmt(result.area_ha, 1)} ha
                </div>
                <div className="text-[10px] text-slate-400">
                  Chu vi {fmt(result.perimeter_km, 1)} km
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <div className="text-[10px] text-slate-500">Cao độ địa hình TB</div>
                <div className="font-mono text-sm font-extrabold text-amber-700">
                  {fmt(result.urban3d.avg_dem_m, 1)} m
                </div>
                <div className="text-[10px] text-slate-400">
                  {result.ecology.cells} ô lưới 1 km
                </div>
              </div>
            </div>

            {result.districts.length > 0 && (
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2">
                <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                  <MapPinned className="h-3 w-3 text-sky-600" /> Thuộc đơn vị hành chính
                </div>
                <div className="flex flex-wrap gap-1">
                  {result.districts.map((d) => (
                    <span
                      key={d.unit_gid}
                      className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-700 border border-slate-200"
                    >
                      {d.unit_name}{" "}
                      <span className="font-mono text-sky-700">({d.overlap_pct}%)</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Do thi 3D */}
            <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-2 space-y-1">
              <div className="flex items-center justify-between text-[10.5px] font-bold text-amber-900">
                <span className="flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-amber-600" /> Đô thị 3D (OB 2.5D)
                </span>
                <span className="font-mono text-amber-700">
                  {volGrowthPct >= 0 ? "+" : ""}
                  {volGrowthPct.toFixed(1)}% (20–25)
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">Khối tích 2020 → 2025:</span>
                <strong className="font-mono">
                  {fmt(result.urban3d.vol_2020_mil_m3, 2)} → {fmt(result.urban3d.vol_2025_mil_m3, 2)} tr m³
                </strong>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">Cao nhà TB / Max (2023):</span>
                <strong className="font-mono">
                  {fmt(result.urban3d.avg_h_2023, 1)} m / {fmt(result.urban3d.max_h_2023, 1)} m
                </strong>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">Ô phát triển mạnh / GHSL 25:</span>
                <strong className="font-mono">
                  {result.urban3d.growth_cells} ô • {fmt(result.urban3d.ghsl_2025_mil_m3, 2)} tr m³
                </strong>
              </div>
            </div>

            {/* Sinh thai & Diem nong */}
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-2 space-y-1">
              <div className="flex items-center justify-between text-[10.5px] font-bold text-emerald-900">
                <span className="flex items-center gap-1">
                  <Leaf className="h-3.5 w-3.5 text-emerald-600" /> Sinh thái &amp; Biến động
                </span>
                <span className="font-mono text-emerald-700">
                  EHI {fmt(result.ecology.avg_ehi, 1)}/100
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">NDVI 2020 → 2025:</span>
                <strong className="font-mono">
                  {result.ecology.ndvi_2020.toFixed(3)} → {result.ecology.ndvi_2025.toFixed(3)} (
                  {result.ecology.ndvi_delta >= 0 ? "+" : ""}
                  {result.ecology.ndvi_delta.toFixed(3)})
                </strong>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">Điểm nóng suy giảm NDVI:</span>
                <strong className="font-mono text-fuchsia-700">
                  {result.ecology.eco_hotspots} ô ({result.ecology.severe_drops} nặng)
                </strong>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="flex items-center gap-1 text-slate-600">
                  <Flame className="h-3 w-3 text-red-500" /> Ô biến động 1 km:
                </span>
                <strong className="font-mono text-red-700">
                  {result.hotspots.cells} ô (+{fmt(result.hotspots.urban_gain_ha, 1)} ha ĐT)
                </strong>
              </div>
            </div>

            {/* Ha tang OSM */}
            <div className="rounded-lg border border-sky-200/80 bg-sky-50/40 p-2 space-y-1">
              <div className="text-[10.5px] font-bold text-sky-900">
                Hạ tầng &amp; Mặt nước OSM bên trong vùng
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="flex items-center gap-1 text-slate-600">
                  <Route className="h-3 w-3 text-orange-600" /> Đường chính cắt qua:
                </span>
                <strong className="font-mono">
                  {fmt(result.infrastructure.road_length_km, 2)} km ({result.infrastructure.road_segments} đoạn)
                </strong>
              </div>
              {result.infrastructure.top_roads.length > 0 && (
                <div className="text-[10px] text-slate-600">
                  Tuyến chính: <strong>{result.infrastructure.top_roads.join(", ")}</strong>
                </div>
              )}
              <div className="flex justify-between text-[11px]">
                <span className="flex items-center gap-1 text-slate-600">
                  <Waves className="h-3 w-3 text-sky-600" /> Mặt nước / Hồ:
                </span>
                <strong className="font-mono">
                  {fmt(result.infrastructure.lake_area_ha, 1)} ha ({result.infrastructure.lake_count} hồ)
                </strong>
              </div>
              {result.infrastructure.top_waters.length > 0 && (
                <div className="text-[10px] text-slate-600">
                  Sông/Hồ: <strong>{result.infrastructure.top_waters.join(", ")}</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// =========================================================================
// 2. PANEL & BIEU DO MAT CAT DOC TUYEN (DEM + CHIEU CAO 3D + NDVI)
// =========================================================================
interface ProfileControlBoxProps {
  pointCount: number;
  loading: boolean;
  error: string | null;
  onUndo: () => void;
  onRun: () => void;
  onRunPreset: (preset: ProfilePreset) => void;
  onClear: () => void;
  onClose: () => void;
}

export function ProfileControlBox({
  pointCount,
  loading,
  error,
  onUndo,
  onRun,
  onRunPreset,
  onClear,
  onClose,
}: ProfileControlBoxProps) {
  return (
    <div className="absolute top-14 left-3 z-[462] w-76 max-w-[calc(100vw-24px)] rounded-xl border border-emerald-200 bg-white/97 p-3 text-xs text-slate-800 shadow-2xl backdrop-blur space-y-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-bold text-emerald-900">
          <Activity className="h-4 w-4 text-emerald-600" />
          Mặt cắt dọc tuyến (PostGIS)
        </span>
        <button
          onClick={onClose}
          title="Đóng công cụ mặt cắt"
          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="text-[11px] text-slate-600">
        Bấm <strong>≥ 2 điểm</strong> trên bản đồ để kẻ tuyến cắt ({pointCount} điểm), hoặc chọn tuyến mẫu:
      </p>

      <div className="flex flex-wrap gap-1">
        {PROFILE_PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => onRunPreset(p)}
            disabled={loading}
            className="rounded-full border border-emerald-200 bg-emerald-50/60 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex gap-1.5">
        <button
          onClick={onUndo}
          disabled={pointCount === 0}
          className="flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <Undo2 className="h-3 w-3" /> Lùi
        </button>
        <button
          onClick={onRun}
          disabled={pointCount < 2 || loading}
          className="flex flex-1 items-center justify-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-40"
        >
          {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
          Vẽ mặt cắt
        </button>
        <button
          onClick={onClear}
          disabled={pointCount === 0}
          className="flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-1.5 text-[11px] text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}

interface ProfileChartDrawerProps {
  data: SpatialProfileResponse;
  title: string;
  onHoverPoint: (pt: ProfileSamplePoint | null) => void;
  onClose: () => void;
}

// To mau be mat dia hinh 3D theo chi so phu xanh NDVI thuc te
function ndviSurfaceColor(ndvi: number | null, hBuild: number): { top: string; shade: string } {
  if (ndvi === null) return { top: "#cbd5e1", shade: "#94a3b8" };
  if (ndvi < 0.05) return { top: "#38bdf8", shade: "#0284c7" }; // Mat nuoc (Ho Tri An / song)
  if (hBuild >= 5 || ndvi < 0.22) return { top: "#e2e8f0", shade: "#cbd5e1" }; // Nen do thi / san lap
  if (ndvi < 0.38) return { top: "#bef264", shade: "#84cc16" }; // Nong nghiep / co thap
  if (ndvi < 0.55) return { top: "#4ade80", shade: "#16a34a" }; // Cay xanh / vuon cay
  return { top: "#15803d", shade: "#14532d" }; // Rung tan kin
}

export function ProfileChartDrawer({
  data,
  title,
  onHoverPoint,
  onClose,
}: ProfileChartDrawerProps) {
  const [viewType, setViewType] = useState<"3d" | "2d">("3d");
  const [yawDeg, setYawDeg] = useState<number>(18);
  const [pitchDeg, setPitchDeg] = useState<number>(23);
  const [dragging, setDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const [showDem, setShowDem] = useState(true);
  const [showHeight, setShowHeight] = useState(true);
  const [showNdvi, setShowNdvi] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const samples = data.samples;
  const W = 600;
  const H = 200;
  const padL = 36;
  const padR = 36;
  const padT = 14;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxDist = Math.max(data.total_km, 0.1);
  const maxDem = Math.max(50, ...samples.map((s) => s.dem_m ?? 0));
  const maxBuildH = Math.max(10, ...samples.map((s) => s.h_2023_m));
  const activeSample = hoverIdx !== null ? samples[hoverIdx] ?? null : null;

  // ==================== CHIEU PHAI CANH KHOI CAT 3D ====================
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const project3D = (wx: number, wy: number, wz: number): [number, number] => {
    // wx in [-1, 1] (chieu dai tuyen), wy in [0, 1.1] (do cao), wz in [-0.32, 0.32] (be day khoi)
    const rx = wx * cosY - wz * sinY;
    const rz = wx * sinY + wz * cosY;
    const ry = wy * cosP - rz * sinP;
    const scaleX = 235;
    const scaleY = 128;
    const cx = W / 2;
    const cy = H - 36;
    return [cx + rx * scaleX, cy - ry * scaleY];
  };

  const toPt = (p: [number, number]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const zFront = 0.28;
  const zBack = -0.28;
  const baseThick = 0.14;

  const demNorm = (s: ProfileSamplePoint) => {
    if (!showDem) return baseThick;
    const v = Math.max(0, s.dem_m ?? 0);
    return baseThick + (v / maxDem) * 0.52;
  };

  const buildNorm = (s: ProfileSamplePoint) => {
    if (!showHeight || s.h_2023_m <= 0) return 0;
    return Math.min(0.42, (s.h_2023_m / maxBuildH) * 0.34 + 0.03);
  };

  const xWorldOf = (idx: number) =>
    samples.length > 1 ? -1 + (2 * idx) / (samples.length - 1) : 0;

  // Chieu 2D cho che do bieu do truc kep
  const xOf2D = (dist: number) => padL + (dist / maxDist) * plotW;
  const yDem2D = (v: number) => padT + plotH - (Math.max(0, v) / maxDem) * plotH;
  const yNdvi2D = (v: number) => padT + plotH - (Math.max(0, Math.min(1, v)) / 1.0) * plotH;
  const yBuild2D = (v: number) => padT + plotH - (Math.max(0, v) / maxBuildH) * (plotH * 0.78);

  const demPts2D = samples
    .filter((s) => s.dem_m !== null)
    .map((s) => `${xOf2D(s.dist_km).toFixed(1)},${yDem2D(s.dem_m ?? 0).toFixed(1)}`);

  const demAreaPath2D =
    demPts2D.length >= 2
      ? `M ${xOf2D(samples.find((s) => s.dem_m !== null)!.dist_km).toFixed(1)},${(padT + plotH).toFixed(1)} L ${demPts2D.join(" L ")} L ${xOf2D(
          [...samples].reverse().find((s) => s.dem_m !== null)!.dist_km
        ).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : "";

  const ndviPts2D = samples
    .filter((s) => s.ndvi_2025 !== null)
    .map((s) => `${xOf2D(s.dist_km).toFixed(1)},${yNdvi2D(s.ndvi_2025 ?? 0).toFixed(1)}`)
    .join(" ");

  // Re chuot de dong bo vi tri tren ban do (hoac keo xoay 3D)
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (viewType !== "3d") return;
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, yaw: yawDeg, pitch: pitchDeg };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragging) {
      setDragging(false);
      dragStartRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // bo qua
      }
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (viewType === "3d" && dragging && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setYawDeg(Math.max(-38, Math.min(38, dragStartRef.current.yaw + dx * 0.25)));
      setPitchDeg(Math.max(10, Math.min(42, dragStartRef.current.pitch + dy * 0.2)));
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;

    if (viewType === "2d") {
      const clamped = Math.max(padL, Math.min(padL + plotW, relX));
      const ratio = (clamped - padL) / plotW;
      const idx = Math.round(ratio * (samples.length - 1));
      setHoverIdx(idx);
      onHoverPoint(samples[idx] ?? null);
    } else {
      // Tim diem mau co toa do man hinh X gan con tro nhat tren khoi 3D
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < samples.length; i++) {
        const [sx] = project3D(xWorldOf(i), demNorm(samples[i]), 0);
        const d = Math.abs(sx - relX);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      setHoverIdx(bestIdx);
      onHoverPoint(samples[bestIdx] ?? null);
    }
  };

  const handleMouseLeave = () => {
    if (!dragging) {
      setHoverIdx(null);
      onHoverPoint(null);
    }
  };

  // Xay dung danh sach cac lat cat & khoi nha 3D theo thu tu tu sau ra truoc
  const orderedIndices =
    yawDeg >= 0
      ? samples.map((_, i) => i)
      : samples.map((_, i) => samples.length - 1 - i);

  // Mat cat dia chat phia truoc
  const frontWallPts = [
    ...samples.map((s, i) => toPt(project3D(xWorldOf(i), demNorm(s), zFront))),
    toPt(project3D(xWorldOf(samples.length - 1), 0, zFront)),
    toPt(project3D(xWorldOf(0), 0, zFront)),
  ].join(" ");

  // Duong vien mat cat phia truoc
  const frontRimPts = samples
    .map((s, i) => toPt(project3D(xWorldOf(i), demNorm(s), zFront)))
    .join(" ");

  // Mat cat hong ben phai (khi yaw >= 0) hoac ben trai (khi yaw < 0)
  const sideIdx = yawDeg >= 0 ? samples.length - 1 : 0;
  const sideX = xWorldOf(sideIdx);
  const sideY = samples[sideIdx] ? demNorm(samples[sideIdx]) : baseThick;
  const sideWallPts = [
    toPt(project3D(sideX, sideY, zFront)),
    toPt(project3D(sideX, sideY, zBack)),
    toPt(project3D(sideX, 0, zBack)),
    toPt(project3D(sideX, 0, zFront)),
  ].join(" ");

  return (
    <div className="absolute bottom-3 left-1/2 z-[465] w-[min(660px,calc(100%-24px))] -translate-x-1/2 rounded-2xl border border-slate-200 bg-white/97 p-3 text-xs text-slate-800 shadow-2xl backdrop-blur">
      {/* Header tom tat + Chuyen doi Khoi 3D / Bieu do 2D */}
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex items-center gap-1 font-bold text-slate-900 truncate">
            <Mountain className="h-4 w-4 shrink-0 text-emerald-600" />
            {title}
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-slate-700">
            {fmt(data.total_km, 1)} km
          </span>
          {data.summary.districts.length > 0 && (
            <span className="hidden md:inline truncate text-[10.5px] text-slate-500">
              • {data.summary.districts.join(" → ")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10.5px] font-bold">
            <button
              onClick={() => setViewType("3d")}
              className={`flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                viewType === "3d"
                  ? "bg-amber-500 text-slate-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Box className="h-3 w-3" /> Khối 3D
            </button>
            <button
              onClick={() => setViewType("2d")}
              className={`flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                viewType === "2d"
                  ? "bg-sky-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LineChart className="h-3 w-3" /> Biểu đồ 2D
            </button>
          </div>
          {viewType === "3d" && (
            <button
              onClick={() => {
                setYawDeg(18);
                setPitchDeg(23);
              }}
              title="Đặt lại góc xoay khối 3D"
              className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={onClose}
            title="Đóng mặt cắt"
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Nut bat/tat 3 lop + Thong so diem dang re chuot */}
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowDem((v) => !v)}
            className={`rounded-full px-2 py-0.5 font-semibold border transition ${
              showDem
                ? "border-amber-400 bg-amber-50 text-amber-800"
                : "border-slate-200 bg-white text-slate-400 line-through"
            }`}
          >
            Địa hình DEM
          </button>
          <button
            onClick={() => setShowHeight((v) => !v)}
            className={`rounded-full px-2 py-0.5 font-semibold border transition ${
              showHeight
                ? "border-red-400 bg-red-50 text-red-700"
                : "border-slate-200 bg-white text-slate-400 line-through"
            }`}
          >
            Khối nhà 3D
          </button>
          <button
            onClick={() => setShowNdvi((v) => !v)}
            className={`rounded-full px-2 py-0.5 font-semibold border transition ${
              showNdvi
                ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-white text-slate-400 line-through"
            }`}
          >
            Phủ xanh NDVI
          </button>
        </div>

        {activeSample ? (
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-slate-700">
            <strong className="text-sky-700">{fmt(activeSample.dist_km, 1)} km</strong>
            {activeSample.unit_name && <span>({activeSample.unit_name})</span>}
            {activeSample.dem_m !== null && (
              <span className="text-amber-700">DEM {fmt(activeSample.dem_m, 0)}m</span>
            )}
            <span className="text-red-700">Nhà {fmt(activeSample.h_2023_m, 1)}m</span>
            {activeSample.ndvi_2025 !== null && (
              <span className="text-emerald-700">NDVI {activeSample.ndvi_2025.toFixed(2)}</span>
            )}
          </div>
        ) : (
          <div className="text-[10px] text-slate-400">
            {viewType === "3d"
              ? "Kéo chuột để xoay khối 3D • Rê chuột đồng bộ vị trí trên bản đồ"
              : "Rê chuột lên biểu đồ để đồng bộ vị trí trên bản đồ"}
          </div>
        )}
      </div>

      {/* ==================== CHE DO 1: KHOI CAT LAT 3D TUONG TAC ==================== */}
      {viewType === "3d" ? (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full h-[185px] select-none rounded-xl border border-slate-800/80 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-800 ${
            dragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={handleMouseLeave}
        >
          <defs>
            <linearGradient id="earthCutGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="45%" stopColor="#78350f" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="earthSideGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#291002" />
            </linearGradient>
          </defs>

          {/* Khung luoi chuan cao do DEM phia sau khoi 3D */}
          {[0.25, 0.5, 0.75, 1].map((t) => {
            const wy = baseThick + t * 0.52;
            const p1 = project3D(-1, wy, zBack);
            const p2 = project3D(1, wy, zBack);
            return (
              <g key={t}>
                <line
                  x1={p1[0]}
                  y1={p1[1]}
                  x2={p2[0]}
                  y2={p2[1]}
                  stroke="#334155"
                  strokeWidth="0.8"
                  strokeDasharray="3 3"
                />
                <text
                  x={p1[0] - 5}
                  y={p1[1] + 3}
                  textAnchor="end"
                  fontSize="8.5"
                  fill="#94a3b8"
                >
                  {Math.round(maxDem * t)}m
                </text>
              </g>
            );
          })}

          {/* 1. Be mat dia hinh 3D (to mau theo NDVI thuc te tung doan) */}
          {samples.slice(0, -1).map((s, i) => {
            const sNext = samples[i + 1];
            const x1 = xWorldOf(i);
            const x2 = xWorldOf(i + 1);
            const y1 = demNorm(s);
            const y2 = demNorm(sNext);
            const col = showNdvi
              ? ndviSurfaceColor(s.ndvi_2025, s.h_2023_m)
              : { top: "#d97706", shade: "#b45309" };
            const quad = [
              toPt(project3D(x1, y1, zBack)),
              toPt(project3D(x2, y2, zBack)),
              toPt(project3D(x2, y2, zFront)),
              toPt(project3D(x1, y1, zFront)),
            ].join(" ");
            const isActive = hoverIdx === i || hoverIdx === i + 1;
            return (
              <polygon
                key={`top-${i}`}
                points={quad}
                fill={col.top}
                stroke={isActive ? "#38bdf8" : col.shade}
                strokeWidth={isActive ? 1.4 : 0.45}
              />
            );
          })}

          {/* 2. Cac khoi nha 3D dung noi truc tiep tren mat doc dia hinh */}
          {showHeight &&
            orderedIndices.map((i) => {
              const s = samples[i];
              const bh = buildNorm(s);
              if (bh <= 0) return null;
              const cx = xWorldOf(i);
              const baseY = demNorm(s);
              const topY = baseY + bh;
              const hw = Math.min(0.022, 0.85 / Math.max(10, samples.length));
              const bz1 = -0.14;
              const bz2 = 0.14;

              const highDensity = s.vol_2025_k_m3 >= 400 || s.h_2023_m >= 9;
              const cFront = highDensity ? "#ef4444" : "#f97316";
              const cSide = highDensity ? "#991b1b" : "#c2410c";
              const cRoof = highDensity ? "#fca5a5" : "#fdba74";

              const frontFace = [
                toPt(project3D(cx - hw, baseY, bz2)),
                toPt(project3D(cx + hw, baseY, bz2)),
                toPt(project3D(cx + hw, topY, bz2)),
                toPt(project3D(cx - hw, topY, bz2)),
              ].join(" ");

              const sideXBox = yawDeg >= 0 ? cx + hw : cx - hw;
              const sideFace = [
                toPt(project3D(sideXBox, baseY, bz2)),
                toPt(project3D(sideXBox, baseY, bz1)),
                toPt(project3D(sideXBox, topY, bz1)),
                toPt(project3D(sideXBox, topY, bz2)),
              ].join(" ");

              const roofFace = [
                toPt(project3D(cx - hw, topY, bz1)),
                toPt(project3D(cx + hw, topY, bz1)),
                toPt(project3D(cx + hw, topY, bz2)),
                toPt(project3D(cx - hw, topY, bz2)),
              ].join(" ");

              const isHov = hoverIdx === i;
              return (
                <g key={`bldg-${i}`}>
                  <polygon
                    points={sideFace}
                    fill={cSide}
                    stroke={isHov ? "#38bdf8" : "#7c2d12"}
                    strokeWidth={isHov ? 1.2 : 0.3}
                  />
                  <polygon
                    points={frontFace}
                    fill={cFront}
                    stroke={isHov ? "#38bdf8" : "#7c2d12"}
                    strokeWidth={isHov ? 1.2 : 0.3}
                  />
                  <polygon
                    points={roofFace}
                    fill={cRoof}
                    stroke={isHov ? "#38bdf8" : "#9a3412"}
                    strokeWidth={isHov ? 1.2 : 0.3}
                  />
                </g>
              );
            })}

          {/* 3. Mat cat dia chat phia truoc & mat hong khep khoi 3D */}
          <polygon points={sideWallPts} fill="url(#earthSideGrad)" stroke="#451a03" strokeWidth="0.9" />
          <polygon points={frontWallPts} fill="url(#earthCutGrad)" stroke="#451a03" strokeWidth="0.9" />
          <polyline points={frontRimPts} fill="none" stroke="#fde68a" strokeWidth="1.5" strokeOpacity="0.85" />

          {/* 4. Lat cat sang mau xanh lam khi re chuot (dong bo ban do) */}
          {activeSample && hoverIdx !== null && (
            <>
              <polygon
                points={[
                  toPt(project3D(xWorldOf(hoverIdx), 0, zFront)),
                  toPt(project3D(xWorldOf(hoverIdx), demNorm(activeSample) + buildNorm(activeSample) + 0.08, zFront)),
                  toPt(project3D(xWorldOf(hoverIdx), demNorm(activeSample) + buildNorm(activeSample) + 0.08, zBack)),
                  toPt(project3D(xWorldOf(hoverIdx), 0, zBack)),
                ].join(" ")}
                fill="#38bdf8"
                fillOpacity="0.22"
                stroke="#38bdf8"
                strokeWidth="1.4"
              />
            </>
          )}

          {/* 5. Moc khoang cach km doc chan khoi 3D */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const p = project3D(-1 + 2 * t, 0, zFront + 0.05);
            return (
              <text
                key={`km-${t}`}
                x={p[0]}
                y={p[1] + 12}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="600"
                fill="#cbd5e1"
              >
                {(maxDist * t).toFixed(1)} km
              </text>
            );
          })}

          {/* Chu giai mau nhanh ben trong goc tren phai khoi 3D */}
          <g transform="translate(362, 10)">
            <rect x="0" y="0" width="228" height="19" rx="5" fill="#0f172a" fillOpacity="0.72" />
            <rect x="8" y="6" width="7" height="7" rx="1.5" fill="#15803d" />
            <text x="18" y="12.5" fontSize="8" fill="#e2e8f0">Rừng</text>
            <rect x="46" y="6" width="7" height="7" rx="1.5" fill="#bef264" />
            <text x="56" y="12.5" fontSize="8" fill="#e2e8f0">Nông nghiệp</text>
            <rect x="112" y="6" width="7" height="7" rx="1.5" fill="#38bdf8" />
            <text x="122" y="12.5" fontSize="8" fill="#e2e8f0">Nước</text>
            <rect x="150" y="6" width="7" height="7" rx="1.5" fill="#ef4444" />
            <text x="160" y="12.5" fontSize="8" fill="#e2e8f0">Khối nhà 3D</text>
          </g>
        </svg>
      ) : (
        /* ==================== CHE DO 2: BIEU DO 2D TRUC KEP ==================== */
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[185px] select-none cursor-crosshair rounded-lg bg-slate-50/70 border border-slate-100"
          onPointerMove={handleSvgPointerMove}
          onPointerLeave={handleMouseLeave}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                <text x={padL - 4} y={y + 3} textAnchor="end" fontSize="8.5" fill="#92400e">
                  {Math.round(maxDem * t)}m
                </text>
                <text x={padL + plotW + 4} y={y + 3} textAnchor="start" fontSize="8.5" fill="#047857">
                  {t.toFixed(2)}
                </text>
              </g>
            );
          })}

          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <text
              key={t}
              x={padL + plotW * t}
              y={H - 5}
              textAnchor="middle"
              fontSize="8.5"
              fill="#64748b"
            >
              {(maxDist * t).toFixed(1)} km
            </text>
          ))}

          {showDem && demAreaPath2D && (
            <>
              <path d={demAreaPath2D} fill="#f59e0b" fillOpacity="0.22" />
              <polyline points={demPts2D.join(" ")} fill="none" stroke="#d97706" strokeWidth="1.8" />
            </>
          )}

          {showHeight &&
            samples.map((s) => {
              if (s.h_2023_m <= 0) return null;
              const cx = xOf2D(s.dist_km);
              const yTop = yBuild2D(s.h_2023_m);
              const barW = Math.max(3, plotW / samples.length - 2);
              return (
                <rect
                  key={s.idx}
                  x={cx - barW / 2}
                  y={yTop}
                  width={barW}
                  height={padT + plotH - yTop}
                  fill="#dc2626"
                  fillOpacity="0.48"
                  rx="1"
                />
              );
            })}

          {showNdvi && ndviPts2D && (
            <polyline points={ndviPts2D} fill="none" stroke="#059669" strokeWidth="2.1" />
          )}

          {activeSample && (
            <>
              <line
                x1={xOf2D(activeSample.dist_km)}
                y1={padT}
                x2={xOf2D(activeSample.dist_km)}
                y2={padT + plotH}
                stroke="#0284c7"
                strokeWidth="1.4"
                strokeDasharray="3 2"
              />
              {showNdvi && activeSample.ndvi_2025 !== null && (
                <circle
                  cx={xOf2D(activeSample.dist_km)}
                  cy={yNdvi2D(activeSample.ndvi_2025)}
                  r="4"
                  fill="#059669"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
              {showDem && activeSample.dem_m !== null && (
                <circle
                  cx={xOf2D(activeSample.dist_km)}
                  cy={yDem2D(activeSample.dem_m)}
                  r="3.5"
                  fill="#d97706"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
            </>
          )}
        </svg>
      )}

      {/* Chan thong ke nhanh */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
        <span>
          DEM: <strong>{data.summary.min_dem_m ?? "—"}–{data.summary.max_dem_m ?? "—"} m</strong> •
          Cao nhà max: <strong className="text-red-700">{data.summary.max_h_2023_m} m</strong> •
          NDVI TB: <strong className="text-emerald-700">{data.summary.avg_ndvi_2025 ?? "—"}</strong> •
          EHI TB: <strong>{data.summary.avg_ehi ?? "—"}/100</strong>
        </span>
        <span>PostGIS (Copernicus DEM + OB 2.5D + Sentinel-2 NDVI)</span>
      </div>
    </div>
  );
}

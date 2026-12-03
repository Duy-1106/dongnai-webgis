"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Box,
  Columns2,
  Flame,
  Globe2,
  Layers,
  Leaf,
  Map as MapIcon,
  Menu,
  Mountain,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Route,
  SlidersHorizontal,
  SplitSquareHorizontal,
  Waves,
  X,
} from "lucide-react";
import AnalyticsPanel from "@/components/AnalyticsPanel";
import type {
  BasemapType,
  CompareStyle,
  DistrictFeatureCollection,
  EcoGridFeatureCollection,
  EcoOverlayMode,
  HotspotFeatureCollection,
  LayerMode,
  OverviewResponse,
  ViewMode,
} from "@/types/webgis";

const DongNaiMap = dynamic(() => import("@/components/DongNaiMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-slate-500">
      Đang khởi tạo bản đồ tương tác Leaflet.js...
    </div>
  ),
});

const DualSyncMap = dynamic(() => import("@/components/DualSyncMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-slate-500">
      Đang khởi tạo chế độ 2 bản đồ đồng bộ...
    </div>
  ),
});

const Urban3DMap = dynamic(() => import("@/components/Urban3DMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-900 text-sm text-slate-300">
      Đang khởi tạo bản đồ Cỗ máy thời gian 3D (MapLibre GL JS)...
    </div>
  ),
});

const YEARS = [2020, 2021, 2022, 2023, 2024, 2025];

export default function HomePage() {
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [districtsGeoJson, setDistrictsGeoJson] =
    useState<DistrictFeatureCollection | null>(null);
  const [hotspotsGeoJson, setHotspotsGeoJson] =
    useState<HotspotFeatureCollection | null>(null);
  const [ecoOverlay, setEcoOverlay] = useState<EcoOverlayMode>("off");
  const [ecoHotspotsGeoJson, setEcoHotspotsGeoJson] =
    useState<EcoGridFeatureCollection | null>(null);
  const [ecoEhiGeoJson, setEcoEhiGeoJson] =
    useState<EcoGridFeatureCollection | null>(null);

  const [selectedUnitGid, setSelectedUnitGid] = useState<string>("");
  const [layerMode, setLayerMode] = useState<LayerMode>("landcover");
  const [year, setYear] = useState<number>(2025);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [compareStyle, setCompareStyle] = useState<CompareStyle>("off");
  const [compareYear, setCompareYear] = useState<number>(2020);
  const [opacity, setOpacity] = useState<number>(0.85);
  const [basemap, setBasemap] = useState<BasemapType>("light");

  // Cac lop Vector & Nen tham khao
  const [showDistricts, setShowDistricts] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showRoads, setShowRoads] = useState<boolean>(false);
  const [showWater, setShowWater] = useState<boolean>(false);
  const [showHillshade, setShowHillshade] = useState<boolean>(false);
  const [showHotspots, setShowHotspots] = useState<boolean>(false);
  const [hotspotMinPct, setHotspotMinPct] = useState<number>(40);

  // Responsive sidebar & analytics panel
  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const [showAnalytics, setShowAnalytics] = useState<boolean>(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/overview").then((r) => r.json()),
      fetch("/api/districts").then((r) => r.json()),
    ])
      .then(([ov, dist]: [OverviewResponse, DistrictFeatureCollection]) => {
        setOverview(ov);
        setSelectedUnitGid(ov.provinceUnitGid || "");
        setDistrictsGeoJson(dist);
      })
      .catch((err) => console.error("Load initial data error:", err));
  }, []);

  useEffect(() => {
    if (showHotspots && !hotspotsGeoJson) {
      fetch("/api/hotspots?min_pct=25")
        .then((r) => r.json())
        .then((data: HotspotFeatureCollection) => setHotspotsGeoJson(data))
        .catch((err) => console.error("Load hotspots error:", err));
    }
  }, [showHotspots, hotspotsGeoJson]);

  useEffect(() => {
    if (ecoOverlay === "hotspots" && !ecoHotspotsGeoJson) {
      fetch("/api/ecology/grid?mode=hotspots")
        .then((r) => r.json())
        .then((data: EcoGridFeatureCollection) => setEcoHotspotsGeoJson(data))
        .catch((err) => console.error("Load eco hotspots error:", err));
    }
    if (ecoOverlay === "ehi" && !ecoEhiGeoJson) {
      fetch("/api/ecology/grid?mode=ehi")
        .then((r) => r.json())
        .then((data: EcoGridFeatureCollection) => setEcoEhiGeoJson(data))
        .catch((err) => console.error("Load eco EHI grid error:", err));
    }
  }, [ecoOverlay, ecoHotspotsGeoJson, ecoEhiGeoJson]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setYear((prev) => (prev >= 2025 ? 2020 : prev + 1));
    }, 1500);
    return () => clearInterval(timer);
  }, [isPlaying]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50">
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-900 px-3 sm:px-4 text-white shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setShowSidebar((v) => !v)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 md:hidden"
            title="Mở bảng điều khiển lớp bản đồ"
          >
            {showSidebar ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400">
            <Globe2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xs sm:text-sm font-bold tracking-wide uppercase">
              WebGIS Giám sát Biến động Lớp phủ Đất tỉnh Đồng Nai (2020 – 2025)
            </h1>
            <p className="truncate text-[10px] sm:text-[11px] text-slate-300">
              Sentinel-2 (10 m) • Random Forest 150 cây (OA 88,96%) • PostGIS &amp; GeoServer WMS/WFS
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Nut chuyen doi linh hoat 2D <-> 3D */}
          <div className="flex rounded-lg border border-slate-700 bg-slate-800 p-0.5 text-xs font-bold">
            <button
              onClick={() => setViewMode("2d")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                viewMode === "2d"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
              title="Bản đồ 2D Leaflet.js"
            >
              <MapIcon className="h-3.5 w-3.5" />
              2D
            </button>
            <button
              onClick={() => {
                setViewMode("3d");
                setLayerMode("landcover");
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                viewMode === "3d"
                  ? "bg-amber-500 text-slate-950 shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
              title="Cỗ máy thời gian 3D (MapLibre GL JS)"
            >
              <Box className="h-3.5 w-3.5" />
              3D
            </button>
          </div>

          <label className="text-xs text-slate-300 hidden xl:inline">Khu vực:</label>
          <select
            value={selectedUnitGid}
            onChange={(e) => setSelectedUnitGid(e.target.value)}
            className="max-w-[140px] sm:max-w-none rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white outline-none focus:border-sky-400"
          >
            {overview?.units.map((u) => (
              <option key={u.unit_gid} value={u.unit_gid}>
                {u.sort_order === 0
                  ? `${u.unit_name} (Toàn tỉnh)`
                  : `#${u.sort_order} • ${u.unit_name}`}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowAnalytics((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-700"
            title={showAnalytics ? "Ẩn bảng thống kê" : "Mở bảng thống kê"}
          >
            {showAnalytics ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Thống kê</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Lop phu toi cho mobile khi mo Sidebar */}
        {showSidebar && (
          <div
            onClick={() => setShowSidebar(false)}
            className="fixed inset-0 z-[490] bg-black/40 md:hidden"
          />
        )}

        {/* Sidebar trai */}
        <aside
          className={`${
            showSidebar ? "translate-x-0" : "-translate-x-full"
          } fixed inset-y-0 left-0 z-[500] flex w-68 shrink-0 flex-col gap-3.5 overflow-y-auto border-r border-slate-200 bg-white p-3.5 text-slate-800 shadow-2xl transition-transform md:static md:z-auto md:w-64 md:translate-x-0 md:shadow-none`}
        >
          <div className="flex items-center justify-between md:hidden border-b border-slate-100 pb-2">
            <span className="text-xs font-bold uppercase text-slate-700">Điều khiển bản đồ</span>
            <button
              onClick={() => setShowSidebar(false)}
              className="rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Layers className="h-3.5 w-3.5 text-sky-600" />
              Lớp chuyên đề (10 m)
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
              <button
                onClick={() => setLayerMode("landcover")}
                className={`rounded-md py-1.5 text-xs font-semibold transition ${
                  layerMode === "landcover"
                    ? "bg-white text-sky-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Lớp phủ năm
              </button>
              <button
                onClick={() => {
                  setLayerMode("change");
                  setCompareStyle("off");
                  setIsPlaying(false);
                }}
                className={`rounded-md py-1.5 text-xs font-semibold transition ${
                  layerMode === "change"
                    ? "bg-white text-red-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Biến động 20–25
              </button>
            </div>
          </div>

          {layerMode === "landcover" && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Năm: <span className="text-sky-700">{year}</span>
                </span>
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-white transition ${
                    isPlaying
                      ? "bg-amber-600 hover:bg-amber-700"
                      : "bg-sky-600 hover:bg-sky-700"
                  }`}
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {isPlaying ? "Dừng" : "Phát 20→25"}
                </button>
              </div>
              <input
                type="range"
                min={2020}
                max={2025}
                step={1}
                value={year}
                onChange={(e) => {
                  setIsPlaying(false);
                  setYear(Number(e.target.value));
                }}
                className="w-full accent-sky-600"
              />
              <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-500">
                {YEARS.map((y) => (
                  <button
                    key={y}
                    onClick={() => {
                      setIsPlaying(false);
                      setYear(y);
                    }}
                    className={y === year ? "font-bold text-sky-700" : "hover:text-slate-800"}
                  >
                    {y}
                  </button>
                ))}
              </div>

              {/* Che do so sanh 2 nam: Tat / Keo rem / 2 ban do dong bo */}
              <div className="mt-2.5 border-t border-slate-200 pt-2">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-600">
                  So sánh 2 mốc thời gian
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-0.5 text-[10px] font-semibold">
                  <button
                    onClick={() => setCompareStyle("off")}
                    className={`rounded-md py-1 transition ${
                      compareStyle === "off"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600"
                    }`}
                  >
                    Đơn
                  </button>
                  <button
                    onClick={() => setCompareStyle("swipe")}
                    className={`flex items-center justify-center gap-0.5 rounded-md py-1 transition ${
                      compareStyle === "swipe"
                        ? "bg-white text-sky-700 shadow-sm"
                        : "text-slate-600"
                    }`}
                  >
                    <SplitSquareHorizontal className="h-3 w-3" />
                    Kéo rèm
                  </button>
                  <button
                    onClick={() => setCompareStyle("split")}
                    className={`flex items-center justify-center gap-0.5 rounded-md py-1 transition ${
                      compareStyle === "split"
                        ? "bg-white text-sky-700 shadow-sm"
                        : "text-slate-600"
                    }`}
                  >
                    <Columns2 className="h-3 w-3" />
                    2 Bản đồ
                  </button>
                </div>

                {compareStyle !== "off" && (
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Năm đối chiếu (Phải):</span>
                    <select
                      value={compareYear}
                      onChange={(e) => setCompareYear(Number(e.target.value))}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      {YEARS.map((y) => (
                        <option key={y} value={y}>
                          Năm {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" />
                Độ mờ lớp raster
              </span>
              <span className="font-mono font-bold text-sky-700">
                {Math.round(opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          {/* Lop Vector & Nen tham khao */}
          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Lớp Hành chính &amp; Điểm nóng
            </div>

            <div className="rounded-lg border border-slate-200 p-2 space-y-1.5">
              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span className="font-medium">Ranh giới 11 huyện/TP</span>
                <input
                  type="checkbox"
                  checked={showDistricts}
                  onChange={(e) => setShowDistricts(e.target.checked)}
                  className="h-4 w-4 accent-sky-600"
                />
              </label>
              {showDistricts && (
                <label className="flex cursor-pointer items-center justify-between border-t border-slate-100 pt-1.5 text-[11px] text-slate-600">
                  <span>Hiển thị tên huyện/TP</span>
                  <input
                    type="checkbox"
                    checked={showLabels}
                    onChange={(e) => setShowLabels(e.target.checked)}
                    className="h-3.5 w-3.5 accent-sky-600"
                  />
                </label>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-2">
              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-red-700">
                  <Flame className="h-3.5 w-3.5" />
                  Điểm nóng 1 km ({overview?.hotspotSummary.total_cells.toLocaleString("vi-VN") ?? "..."})
                </span>
                <input
                  type="checkbox"
                  checked={showHotspots}
                  onChange={(e) => setShowHotspots(e.target.checked)}
                  className="h-4 w-4 accent-red-600"
                />
              </label>

              {showHotspots && (
                <div className="mt-2 border-t border-slate-100 pt-2">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                    <span>Ngưỡng lọc:</span>
                    <strong className="text-red-700">&ge; {hotspotMinPct}%</strong>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[25, 40, 60].map((v) => (
                      <button
                        key={v}
                        onClick={() => setHotspotMinPct(v)}
                        className={`rounded py-1 text-[11px] font-semibold ${
                          hotspotMinPct === v
                            ? "bg-red-600 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        &ge;{v}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Lop Giam sat Sinh thai (EHI & Diem nong suy giam) */}
          <div className="space-y-1.5 border-t border-slate-200 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Leaf className="h-3.5 w-3.5" />
              Giám sát Sinh thái (NDVI/EHI)
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-[10px] font-semibold">
              <button
                onClick={() => setEcoOverlay("off")}
                className={`rounded py-1 transition ${
                  ecoOverlay === "off" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                Tắt
              </button>
              <button
                onClick={() => setEcoOverlay("hotspots")}
                className={`rounded py-1 transition ${
                  ecoOverlay === "hotspots" ? "bg-fuchsia-700 text-white shadow-sm" : "text-slate-600"
                }`}
              >
                Suy giảm
              </button>
              <button
                onClick={() => setEcoOverlay("ehi")}
                className={`rounded py-1 transition ${
                  ecoOverlay === "ehi" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600"
                }`}
              >
                Bản đồ EHI
              </button>
            </div>
          </div>

          {/* Lop du lieu nen tham khao (OSM + Hillshade) */}
          <div className="space-y-1.5 border-t border-slate-200 pt-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Lớp nền tham khảo
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <Route className="h-3.5 w-3.5 text-orange-600" />
                Giao thông chính (OSM)
              </span>
              <input
                type="checkbox"
                checked={showRoads}
                onChange={(e) => setShowRoads(e.target.checked)}
                className="h-4 w-4 accent-orange-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <Waves className="h-3.5 w-3.5 text-sky-600" />
                Sông, suối, hồ (OSM)
              </span>
              <input
                type="checkbox"
                checked={showWater}
                onChange={(e) => setShowWater(e.target.checked)}
                className="h-4 w-4 accent-sky-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <Mountain className="h-3.5 w-3.5 text-emerald-700" />
                Địa hình / Đồi núi
              </span>
              <input
                type="checkbox"
                checked={showHillshade}
                onChange={(e) => setShowHillshade(e.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />
            </label>
            <p className="text-[10px] leading-snug text-slate-400">
              * Giao thông &amp; Thủy văn là lớp nền tham khảo hiện trạng (OpenStreetMap), không phải chuỗi lịch sử từng năm.
            </p>
          </div>

          {/* 4 Ban do nen */}
          <div className="border-t border-slate-200 pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <MapIcon className="h-3.5 w-3.5 text-sky-600" />
              Bản đồ nền
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "light", label: "Sáng" },
                  { id: "osm", label: "Đường phố" },
                  { id: "satellite", label: "Vệ tinh" },
                  { id: "terrain", label: "Địa hình" },
                ] as { id: BasemapType; label: string }[]
              ).map((b) => (
                <button
                  key={b.id}
                  onClick={() => setBasemap(b.id)}
                  className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                    basemap === b.id
                      ? "border-sky-600 bg-sky-50 text-sky-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Khong gian ban do trung tam */}
        <main className="relative flex-1 overflow-hidden">
          {viewMode === "3d" ? (
            <Urban3DMap
              year={year}
              opacity={opacity}
              selectedUnitGid={selectedUnitGid}
              provinceUnitGid={overview?.provinceUnitGid || ""}
              districtsGeoJson={districtsGeoJson}
            />
          ) : layerMode === "landcover" && compareStyle === "split" ? (
            <DualSyncMap
              leftYear={year}
              rightYear={compareYear}
              opacity={opacity}
              basemap={basemap}
              showDistricts={showDistricts}
              showRoads={showRoads}
              showWater={showWater}
              showHillshade={showHillshade}
              selectedUnitGid={selectedUnitGid}
              provinceUnitGid={overview?.provinceUnitGid || ""}
              classes={overview?.classes || []}
              districtsGeoJson={districtsGeoJson}
            />
          ) : (
            <DongNaiMap
              year={year}
              compareMode={compareStyle === "swipe"}
              compareYear={compareYear}
              layerMode={layerMode}
              opacity={opacity}
              basemap={basemap}
              showDistricts={showDistricts}
              showLabels={showLabels}
              showRoads={showRoads}
              showWater={showWater}
              showHillshade={showHillshade}
              showHotspots={showHotspots}
              hotspotMinPct={hotspotMinPct}
              ecoOverlay={ecoOverlay}
              ecoGridGeoJson={ecoOverlay === "ehi" ? ecoEhiGeoJson : ecoHotspotsGeoJson}
              selectedUnitGid={selectedUnitGid}
              provinceUnitGid={overview?.provinceUnitGid || ""}
              classes={overview?.classes || []}
              districtsGeoJson={districtsGeoJson}
              hotspotsGeoJson={hotspotsGeoJson}
              onSelectUnit={setSelectedUnitGid}
            />
          )}
        </main>

        {/* Bang phan tich thong ke ben phai */}
        {showAnalytics && (
          <AnalyticsPanel
            overview={overview}
            selectedUnitGid={selectedUnitGid}
            activeYear={year}
            onSelectUnit={setSelectedUnitGid}
            onClose={() => setShowAnalytics(false)}
          />
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Box,
  Compass,
  Info,
  Layers,
  Loader2,
  Mountain,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  DistrictFeatureCollection,
  Urban3DFeatureProperties,
  Urban3DResponse,
} from "@/types/webgis";

type Metric3DMode = "volume" | "height" | "growth";

const CAMERA_PRESETS = [
  { label: "Toàn tỉnh", center: [107.16, 11.03] as [number, number], zoom: 9.2, pitch: 52, bearing: -14 },
  { label: "TP. Biên Hòa", center: [106.855, 10.955] as [number, number], zoom: 12.1, pitch: 60, bearing: -25 },
  { label: "Long Thành", center: [107.045, 10.79] as [number, number], zoom: 11.6, pitch: 58, bearing: -18 },
  { label: "Nhơn Trạch", center: [106.89, 10.72] as [number, number], zoom: 11.8, pitch: 58, bearing: 15 },
];

interface Urban3DMapProps {
  year: number;
  opacity: number;
  selectedUnitGid: string;
  provinceUnitGid: string;
  districtsGeoJson: DistrictFeatureCollection | null;
}

export default function Urban3DMap({
  year,
  opacity,
  selectedUnitGid,
  provinceUnitGid,
  districtsGeoJson,
}: Urban3DMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [urbanData, setUrbanData] = useState<Urban3DResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [metricMode, setMetricMode] = useState<Metric3DMode>("volume");
  const [enableTerrain, setEnableTerrain] = useState(true);
  const [showLandcover3D, setShowLandcover3D] = useState(true);
  const [baseStyle, setBaseStyle] = useState<"satellite" | "light">("satellite");

  const yearRef = useRef(year);
  useEffect(() => {
    yearRef.current = year;
  }, [year]);

  // Tai du lieu do thi 3D thuc te tu PostGIS
  useEffect(() => {
    let cancelled = false;
    fetch("/api/urban3d")
      .then((r) => r.json())
      .then((data: Urban3DResponse) => {
        if (!cancelled) setUrbanData(data);
      })
      .catch((err) => console.error("Load /api/urban3d error:", err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Khoi tao MapLibre GL JS 3D
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const origin = window.location.origin;
    const gsBase = process.env.NEXT_PUBLIC_GEOSERVER_URL || "/geoserver";
    const gsUrl = gsBase.startsWith("http") ? gsBase : `${origin}${gsBase}`;

    // Chi dinh Worker URL tinh tu thu muc public/ de tuong thich hoan hao voi Next.js 16 Turbopack & Vercel
    maplibregl.setWorkerUrl(`${origin}/maplibre-gl-worker.js`);

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [107.16, 11.03],
      zoom: 9.2,
      pitch: 52,
      bearing: -14,
      maxPitch: 75,
      style: {
        version: 8,
        sources: {
          "esri-satellite": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution: "&copy; Esri World Imagery",
          },
          "esri-light": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution: "&copy; Esri Light Gray",
          },
          "terrarium-dem": {
            type: "raster-dem",
            tiles: [
              "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
            ],
            encoding: "terrarium",
            tileSize: 256,
            maxzoom: 14,
          },
          "geoserver-lc": {
            type: "raster",
            tiles: [
              `${gsUrl}/dongnai/wms?service=WMS&version=1.1.1&request=GetMap&layers=dongnai:landcover_${yearRef.current}&styles=&format=image/png&transparent=true&srs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}`,
            ],
            tileSize: 256,
          },
        },
        layers: [
          {
            id: "base-satellite",
            type: "raster",
            source: "esri-satellite",
            layout: { visibility: "visible" },
          },
          {
            id: "base-light",
            type: "raster",
            source: "esri-light",
            layout: { visibility: "none" },
          },
          {
            id: "landcover-wms",
            type: "raster",
            source: "geoserver-lc",
            paint: { "raster-opacity": 0.65 },
          },
          {
            id: "hillshade-3d",
            type: "hillshade",
            source: "terrarium-dem",
            paint: {
              "hillshade-exaggeration": 0.45,
              "hillshade-shadow-color": "#0f172a",
            },
          },
        ],
        terrain: {
          source: "terrarium-dem",
          exaggeration: 2.0,
        },
      },
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("load", () => {
      // Nguon ranh gioi 11 huyen/TP
      map.addSource("districts-src", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "districts-outline",
        type: "line",
        source: "districts-src",
        paint: {
          "line-color": "#ffffff",
          "line-width": 1.6,
          "line-opacity": 0.85,
        },
      });

      // Nguon luoi cot 3D do thi 1km
      map.addSource("urban-3d-src", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "urban-3d-columns",
        type: "fill-extrusion",
        source: "urban-3d-src",
        paint: {
          "fill-extrusion-height": 0,
          "fill-extrusion-base": 0,
          "fill-extrusion-color": "#f97316",
          "fill-extrusion-opacity": 0.88,
        },
      });

      // Con tro & Popup khi bam vao tung khoi 3D
      map.on("mouseenter", "urban-3d-columns", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "urban-3d-columns", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("click", "urban-3d-columns", (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || !feat.properties) return;
        const p = feat.properties as unknown as Urban3DFeatureProperties;
        const y = yearRef.current;
        const hCur = Number((p as unknown as Record<string, unknown>)[`h_${y}`] ?? 0);
        const vCur = Number((p as unknown as Record<string, unknown>)[`vol_${y}`] ?? 0);
        const isSim = y >= 2024;

        new maplibregl.Popup({ maxWidth: "310px" })
          .setLngLat(e.lngLat)
          .setHTML(`
            <div style="font-family:system-ui,sans-serif;font-size:12px;color:#0f172a;line-height:1.4">
              <div style="font-weight:700;font-size:13px;color:#0369a1;margin-bottom:4px">
                ${p.unit_type} ${p.unit_name} — Ô 1 km (${p.cell_code})
              </div>
              <div style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;margin-bottom:6px;background:${
                isSim ? "#fef3c7;color:#92400e" : "#dcfce7;color:#166534"
              }">
                Năm ${y}: ${isSim ? "Ước tính/mô phỏng kết hợp" : "Open Buildings 2.5D thực tế"}
              </div>
              <table style="width:100%;font-size:11px;border-collapse:collapse">
                <tr><td style="color:#64748b;padding:2px 0">Chiều cao TB (${y}):</td><td style="text-align:right;font-weight:700">${hCur.toFixed(2)} m</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Chiều cao OB (2020 → 2023):</td><td style="text-align:right">${Number(p.h_2020).toFixed(2)} → ${Number(p.h_2023).toFixed(2)} m</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Khối tích ước tính (${y}):</td><td style="text-align:right;font-weight:700;color:#b91c1c">${Math.round(vCur).toLocaleString("vi-VN")} m³</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Tăng trưởng khối tích 20–25:</td><td style="text-align:right;font-weight:700;color:${Number(p.vol_growth_pct) >= 15 ? "#dc2626" : "#0f172a"}">${Number(p.vol_growth_pct) > 0 ? "+" : ""}${Number(p.vol_growth_pct).toFixed(1)}%</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Đối chiếu GHSL (2020 → 2025):</td><td style="text-align:right">${Math.round(Number(p.ghsl_v_2020)).toLocaleString("vi-VN")} → ${Math.round(Number(p.ghsl_v_2025)).toLocaleString("vi-VN")} m³</td></tr>
                <tr><td style="color:#64748b;padding:2px 0">Cao độ nền đất (DEM GLO-30):</td><td style="text-align:right">${Number(p.dem_m).toFixed(1)} m</td></tr>
              </table>
            </div>
          `)
          .addTo(map);
      });

      setMapReady(true);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Cap nhat du lieu GeoJSON vao nguon 3D
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !urbanData) return;
    const src = map.getSource("urban-3d-src") as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(urbanData.geojson);
  }, [urbanData, mapReady]);

  // Cap nhat ranh gioi huyen/TP
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !districtsGeoJson) return;
    const src = map.getSource("districts-src") as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(districtsGeoJson as unknown as GeoJSON.FeatureCollection);
  }, [districtsGeoJson, mapReady]);

  // Cap nhat lop WMS lop phu dat theo nam & bat/tat
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const origin = window.location.origin;
    const gsBase = process.env.NEXT_PUBLIC_GEOSERVER_URL || "/geoserver";
    const gsUrl = gsBase.startsWith("http") ? gsBase : `${origin}${gsBase}`;

    if (map.getLayer("landcover-wms")) map.removeLayer("landcover-wms");
    if (map.getSource("geoserver-lc")) map.removeSource("geoserver-lc");

    map.addSource("geoserver-lc", {
      type: "raster",
      tiles: [
        `${gsUrl}/dongnai/wms?service=WMS&version=1.1.1&request=GetMap&layers=dongnai:landcover_${year}&styles=&format=image/png&transparent=true&srs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}`,
      ],
      tileSize: 256,
    });
    map.addLayer(
      {
        id: "landcover-wms",
        type: "raster",
        source: "geoserver-lc",
        layout: { visibility: showLandcover3D ? "visible" : "none" },
        paint: { "raster-opacity": Math.min(0.85, opacity) },
      },
      "hillshade-3d"
    );
  }, [year, showLandcover3D, opacity, mapReady]);

  // Bat/tat dia hinh 3D & doi nen 3D
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setTerrain(enableTerrain ? { source: "terrarium-dem", exaggeration: 2.0 } : null);
    map.setLayoutProperty("base-satellite", "visibility", baseStyle === "satellite" ? "visible" : "none");
    map.setLayoutProperty("base-light", "visibility", baseStyle === "light" ? "visible" : "none");
  }, [enableTerrain, baseStyle, mapReady]);

  // Cap nhat chieu cao & mau sac cot 3D theo nam va che do (Volume / Height / Growth)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer("urban-3d-columns")) return;

    const volField = `vol_${year}`;
    const hField = `h_${year}`;

    if (metricMode === "volume") {
      // Scale hien thi 3D: 1.000.000 m3 -> ~420 m truc Z tren ban do cap tinh (de thay ro cac cuc do thi)
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-height", [
        "min",
        2400,
        ["*", ["coalesce", ["get", volField], 0], 0.00055],
      ]);
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-color", [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", volField], 0],
        0, "#e2e8f0",
        60000, "#fde047",
        250000, "#fb923c",
        800000, "#ef4444",
        2000000, "#991b1b",
      ]);
    } else if (metricMode === "height") {
      // Scale hien thi chieu cao cong trinh (m x 42 de nhin ro tren khong gian cap tinh)
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-height", [
        "min",
        2200,
        ["*", ["coalesce", ["get", hField], 0], 42],
      ]);
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-color", [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", hField], 0],
        0, "#cbd5e1",
        3, "#38bdf8",
        5, "#2563eb",
        8, "#7c3aed",
        14, "#db2777",
      ]);
    } else {
      // Lam noi bat 437 vung do thi phat trien manh 2020-2025
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-height", [
        "case",
        ["==", ["get", "is_growth_zone"], true],
        ["min", 2400, ["+", 260, ["*", ["max", 0, ["coalesce", ["get", "vol_delta_20_25"], 0]], 0.0022]]],
        ["min", 300, ["*", ["coalesce", ["get", volField], 0], 0.00012]],
      ]);
      map.setPaintProperty("urban-3d-columns", "fill-extrusion-color", [
        "case",
        ["==", ["get", "is_growth_zone"], true],
        "#e11d48",
        "#64748b",
      ]);
    }
  }, [year, metricMode, mapReady]);

  // Bay den huyen/TP dang chon trong che do 3D
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!selectedUnitGid || selectedUnitGid === provinceUnitGid) {
      map.flyTo({ center: [107.16, 11.03], zoom: 9.2, pitch: 52, bearing: -14, duration: 900 });
      return;
    }
    const found = districtsGeoJson?.features.find((f) => f.properties.unit_gid === selectedUnitGid);
    if (found) {
      const { min_lat, max_lat, min_lng, max_lng } = found.properties;
      map.flyTo({
        center: [(min_lng + max_lng) / 2, (min_lat + max_lat) / 2],
        zoom: 11.4,
        pitch: 58,
        bearing: -18,
        duration: 1000,
      });
    }
  }, [selectedUnitGid, provinceUnitGid, districtsGeoJson, mapReady]);

  // Thong ke 3D theo khu vuc dang chon (toan tinh hoac 1 huyen/TP)
  const activeStats = useMemo(() => {
    if (!urbanData) return null;
    const isProv = !selectedUnitGid || selectedUnitGid === provinceUnitGid;
    if (isProv) {
      return {
        label: "Toàn tỉnh Đồng Nai",
        activeCells: urbanData.provinceTotals.active_cells,
        growthCells: urbanData.provinceTotals.growth_cells,
        avgHeight: urbanData.provinceTotals.avg_h_by_year[year] ?? 0,
        volCur: urbanData.provinceTotals.vol_mil_m3_by_year[year] ?? 0,
        vol2020: urbanData.provinceTotals.vol_mil_m3_by_year[2020] ?? 0,
        ghsl2020: urbanData.provinceTotals.ghsl_2020_mil_m3,
        ghsl2025: urbanData.provinceTotals.ghsl_2025_mil_m3,
      };
    }
    const d = urbanData.byDistrict.find((x) => x.unit_gid === selectedUnitGid);
    if (!d) return null;
    const avgHeight = year <= 2020 ? d.avg_h_2020 : year <= 2023 ? d.avg_h_2023 : d.avg_h_2025;
    const volCur =
      year <= 2020
        ? d.vol_2020_mil_m3
        : year <= 2023
        ? d.vol_2020_mil_m3 + ((d.vol_2023_mil_m3 - d.vol_2020_mil_m3) * (year - 2020)) / 3
        : d.vol_2023_mil_m3 + ((d.vol_2025_mil_m3 - d.vol_2023_mil_m3) * (year - 2023)) / 2;
    return {
      label: `${d.unit_type} ${d.unit_name}`,
      activeCells: d.active_cells,
      growthCells: d.growth_cells,
      avgHeight,
      volCur,
      vol2020: d.vol_2020_mil_m3,
      ghsl2020: d.ghsl_2020_mil_m3,
      ghsl2025: d.ghsl_2025_mil_m3,
    };
  }, [urbanData, selectedUnitGid, provinceUnitGid, year]);

  const isSimulatedYear = year >= 2024;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-900">
      <div ref={containerRef} className="h-full w-full" />

      {loading && (
        <div className="absolute inset-0 z-[500] flex items-center justify-center bg-slate-900/60 text-sm text-white backdrop-blur-xs">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-sky-400" />
          Đang tải 3.752 khối đô thị 3D từ PostGIS...
        </div>
      )}

      {/* Bang dieu khien 3D goc tren trai */}
      <div className="absolute top-3 left-3 z-[460] w-64 rounded-xl border border-slate-700/80 bg-slate-900/90 p-2.5 text-white shadow-xl backdrop-blur">
        <div className="flex items-center justify-between border-b border-slate-700 pb-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-400">
            <Box className="h-4 w-4" />
            Cỗ máy thời gian 3D ({year})
          </div>
          <span
            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
              isSimulatedYear
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
            }`}
          >
            {isSimulatedYear ? "Mô phỏng kết hợp" : "OB 2.5D thực tế"}
          </span>
        </div>

        {/* 3 che do khoi 3D */}
        <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-800 p-1 text-[10px] font-semibold">
          <button
            onClick={() => setMetricMode("volume")}
            className={`rounded py-1.5 transition ${
              metricMode === "volume" ? "bg-sky-600 text-white" : "text-slate-300 hover:text-white"
            }`}
          >
            Khối tích 3D
          </button>
          <button
            onClick={() => setMetricMode("height")}
            className={`rounded py-1.5 transition ${
              metricMode === "height" ? "bg-indigo-600 text-white" : "text-slate-300 hover:text-white"
            }`}
          >
            Chiều cao TB
          </button>
          <button
            onClick={() => setMetricMode("growth")}
            className={`rounded py-1.5 transition ${
              metricMode === "growth" ? "bg-rose-600 text-white" : "text-slate-300 hover:text-white"
            }`}
          >
            Vùng nóng
          </button>
        </div>

        {/* Tuy chon dia hinh 3D & lop phu */}
        <div className="mt-2.5 space-y-1.5 text-[11px]">
          <label className="flex cursor-pointer items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-200">
              <Mountain className="h-3.5 w-3.5 text-emerald-400" />
              Địa hình 3D (DEM Terrarium 30m)
            </span>
            <input
              type="checkbox"
              checked={enableTerrain}
              onChange={(e) => setEnableTerrain(e.target.checked)}
              className="h-3.5 w-3.5 accent-sky-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-200">
              <Layers className="h-3.5 w-3.5 text-sky-400" />
              Đắp lớp phủ Sentinel-2 ({year})
            </span>
            <input
              type="checkbox"
              checked={showLandcover3D}
              onChange={(e) => setShowLandcover3D(e.target.checked)}
              className="h-3.5 w-3.5 accent-sky-500"
            />
          </label>
          <div className="flex items-center justify-between pt-1">
            <span className="text-slate-400">Nền 3D:</span>
            <div className="flex gap-1">
              <button
                onClick={() => setBaseStyle("satellite")}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                  baseStyle === "satellite" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"
                }`}
              >
                Vệ tinh
              </button>
              <button
                onClick={() => setBaseStyle("light")}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                  baseStyle === "light" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"
                }`}
              >
                Sáng
              </button>
            </div>
          </div>
        </div>

        {/* Goc nhin nhanh cac cuc do thi */}
        <div className="mt-2.5 border-t border-slate-700 pt-2">
          <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
            <Compass className="h-3 w-3" /> Bay nhanh góc nhìn 3D
          </div>
          <div className="grid grid-cols-2 gap-1">
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() =>
                  mapRef.current?.flyTo({
                    center: p.center,
                    zoom: p.zoom,
                    pitch: p.pitch,
                    bearing: p.bearing,
                    duration: 1000,
                  })
                }
                className="rounded border border-slate-700 bg-slate-800/80 py-1 text-[10px] font-medium text-slate-200 hover:border-sky-500 hover:text-white"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* The thong ke khoi tich 3D goc duoi phai */}
      {activeStats && (
        <div className="absolute bottom-4 right-3 z-[460] w-64 rounded-xl border border-slate-700/80 bg-slate-900/92 p-2.5 text-white shadow-xl backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-300">{activeStats.label}</span>
            <span className="flex items-center gap-1 text-[10px] text-rose-300 font-semibold">
              <Sparkles className="h-3 w-3" /> {activeStats.growthCells} ô phát triển mạnh
            </span>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-slate-800/90 p-2">
              <div className="text-[10px] text-slate-400">Khối tích ({year})</div>
              <div className="font-mono text-sm font-bold text-amber-300">
                {activeStats.volCur.toFixed(1)} <span className="text-[10px] font-normal">tr m³</span>
              </div>
              <div className="flex items-center gap-0.5 text-[10px] text-emerald-400">
                <TrendingUp className="h-3 w-3" />
                {activeStats.volCur - activeStats.vol2020 >= 0 ? "+" : ""}
                {(activeStats.volCur - activeStats.vol2020).toFixed(1)} tr m³ so với 2020
              </div>
            </div>
            <div className="rounded-lg bg-slate-800/90 p-2">
              <div className="text-[10px] text-slate-400">Chiều cao TB ({year})</div>
              <div className="font-mono text-sm font-bold text-sky-300">
                {activeStats.avgHeight.toFixed(2)} <span className="text-[10px] font-normal">m</span>
              </div>
              <div className="text-[10px] text-slate-400">
                GHSL: {activeStats.ghsl2020.toFixed(0)} → {activeStats.ghsl2025.toFixed(0)} tr m³
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-slate-800/70 p-2 text-[10px] leading-snug text-slate-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              {isSimulatedYear
                ? `Mốc ${year} được ước tính/mô phỏng kết hợp từ xu hướng Open Buildings 2.5D (2020–2023) & GHSL 2025 (có bất định). Giữ chuột phải kéo để xoay góc 3D.`
                : `Mốc ${year} sử dụng chiều cao & mật độ công trình ước tính trực tiếp từ Google Open Buildings 2.5D. Bấm vào từng cột để xem chi tiết.`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

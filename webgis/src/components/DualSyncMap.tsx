"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type {
  BasemapType,
  DistrictFeatureCollection,
  DistrictFeatureProperties,
  LandcoverClass,
} from "@/types/webgis";

const GEOSERVER_WMS =
  (process.env.NEXT_PUBLIC_GEOSERVER_URL || "/geoserver") + "/dongnai/wms";

const DONGNAI_BOUNDS: L.LatLngBoundsExpression = [
  [10.52, 106.72],
  [11.58, 107.58],
];

const BASEMAPS: Record<BasemapType, { url: string; attribution: string }> = {
  light: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri Light Gray",
  },
  osm: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri Imagery",
  },
  terrain: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenTopoMap (CC-BY-SA)",
  },
};

const HILLSHADE_URL =
  "https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}";

interface DualSyncMapProps {
  leftYear: number;
  rightYear: number;
  opacity: number;
  basemap: BasemapType;
  showDistricts: boolean;
  showRoads: boolean;
  showWater: boolean;
  showHillshade: boolean;
  selectedUnitGid: string;
  provinceUnitGid: string;
  classes: LandcoverClass[];
  districtsGeoJson: DistrictFeatureCollection | null;
}

export default function DualSyncMap({
  leftYear,
  rightYear,
  opacity,
  basemap,
  showDistricts,
  showRoads,
  showWater,
  showHillshade,
  selectedUnitGid,
  provinceUnitGid,
  classes,
  districtsGeoJson,
}: DualSyncMapProps) {
  const leftContainerRef = useRef<HTMLDivElement | null>(null);
  const rightContainerRef = useRef<HTMLDivElement | null>(null);

  const leftMapRef = useRef<L.Map | null>(null);
  const rightMapRef = useRef<L.Map | null>(null);
  const syncingRef = useRef<boolean>(false);
  const opacityRef = useRef<number>(opacity);

  useEffect(() => {
    opacityRef.current = opacity;
  }, [opacity]);

  const leftLayersRef = useRef<{
    base?: L.TileLayer;
    wms?: L.TileLayer.WMS;
    hill?: L.TileLayer;
    water?: L.TileLayer.WMS;
    roads?: L.TileLayer.WMS;
    dist?: L.GeoJSON;
  }>({});
  const rightLayersRef = useRef<{
    base?: L.TileLayer;
    wms?: L.TileLayer.WMS;
    hill?: L.TileLayer;
    water?: L.TileLayer.WMS;
    roads?: L.TileLayer.WMS;
    dist?: L.GeoJSON;
  }>({});

  // Khoi tao 2 ban do dong bo vi tri va muc thu phong
  useEffect(() => {
    if (!leftContainerRef.current || !rightContainerRef.current) return;
    if (leftMapRef.current || rightMapRef.current) return;

    const mapL = L.map(leftContainerRef.current, {
      center: [11.05, 107.16],
      zoom: 9,
      minZoom: 8,
      maxZoom: 17,
      zoomControl: true,
    });
    const mapR = L.map(rightContainerRef.current, {
      center: [11.05, 107.16],
      zoom: 9,
      minZoom: 8,
      maxZoom: 17,
      zoomControl: false,
    });

    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(mapL);
    mapL.fitBounds(DONGNAI_BOUNDS, { padding: [16, 16] });
    mapR.fitBounds(DONGNAI_BOUNDS, { padding: [16, 16] });

    const syncFromTo = (src: L.Map, dst: L.Map) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      dst.setView(src.getCenter(), src.getZoom(), { animate: false });
      syncingRef.current = false;
    };

    mapL.on("move zoom", () => syncFromTo(mapL, mapR));
    mapR.on("move zoom", () => syncFromTo(mapR, mapL));

    leftMapRef.current = mapL;
    rightMapRef.current = mapR;

    const ro = new ResizeObserver(() => {
      mapL.invalidateSize({ animate: false });
      mapR.invalidateSize({ animate: false });
    });
    ro.observe(leftContainerRef.current);
    ro.observe(rightContainerRef.current);

    return () => {
      ro.disconnect();
      mapL.remove();
      mapR.remove();
      leftMapRef.current = null;
      rightMapRef.current = null;
    };
  }, []);

  // Cap nhat ban do nen
  useEffect(() => {
    const cfg = BASEMAPS[basemap];
    for (const [mapRef, bag] of [
      [leftMapRef, leftLayersRef],
      [rightMapRef, rightLayersRef],
    ] as const) {
      const map = mapRef.current;
      if (!map) continue;
      if (bag.current.base) map.removeLayer(bag.current.base);
      const layer = L.tileLayer(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: 18,
      }).addTo(map);
      layer.bringToBack();
      bag.current.base = layer;
    }
  }, [basemap]);

  // Cap nhat lop WMS 2 nam
  useEffect(() => {
    const pairs = [
      { map: leftMapRef.current, bag: leftLayersRef.current, y: leftYear },
      { map: rightMapRef.current, bag: rightLayersRef.current, y: rightYear },
    ];
    for (const { map, bag, y } of pairs) {
      if (!map) continue;
      if (bag.wms) map.removeLayer(bag.wms);
      const wms = L.tileLayer.wms(GEOSERVER_WMS, {
        layers: `dongnai:landcover_${y}`,
        format: "image/png",
        transparent: true,
        version: "1.1.1",
        tileSize: 512,
        updateWhenIdle: true,
        keepBuffer: 1,
        opacity: opacityRef.current,
        zIndex: 200,
      }).addTo(map);
      bag.wms = wms;
    }
  }, [leftYear, rightYear]);

  // Cap nhat opacity
  useEffect(() => {
    leftLayersRef.current.wms?.setOpacity(opacity);
    rightLayersRef.current.wms?.setOpacity(opacity);
  }, [opacity]);

  // Cap nhat Hillshade, OSM Water, OSM Roads
  useEffect(() => {
    for (const [mapRef, bag] of [
      [leftMapRef, leftLayersRef],
      [rightMapRef, rightLayersRef],
    ] as const) {
      const map = mapRef.current;
      if (!map) continue;

      if (bag.current.hill) {
        map.removeLayer(bag.current.hill);
        bag.current.hill = undefined;
      }
      if (showHillshade) {
        bag.current.hill = L.tileLayer(HILLSHADE_URL, {
          opacity: 0.35,
          zIndex: 245,
          maxZoom: 16,
        }).addTo(map);
      }

      if (bag.current.water) {
        map.removeLayer(bag.current.water);
        bag.current.water = undefined;
      }
      if (showWater) {
        bag.current.water = L.tileLayer.wms(GEOSERVER_WMS, {
          layers: "dongnai:osm_lakes_ref,dongnai:osm_waterways_ref",
          format: "image/png",
          transparent: true,
          version: "1.1.1",
          zIndex: 255,
        }).addTo(map);
      }

      if (bag.current.roads) {
        map.removeLayer(bag.current.roads);
        bag.current.roads = undefined;
      }
      if (showRoads) {
        bag.current.roads = L.tileLayer.wms(GEOSERVER_WMS, {
          layers: "dongnai:osm_roads_ref",
          format: "image/png",
          transparent: true,
          version: "1.1.1",
          zIndex: 260,
        }).addTo(map);
      }
    }
  }, [showHillshade, showWater, showRoads]);

  // Cap nhat ranh gioi 11 huyen/TP
  useEffect(() => {
    for (const [mapRef, bag] of [
      [leftMapRef, leftLayersRef],
      [rightMapRef, rightLayersRef],
    ] as const) {
      const map = mapRef.current;
      if (!map) continue;
      if (bag.current.dist) {
        map.removeLayer(bag.current.dist);
        bag.current.dist = undefined;
      }
      if (!showDistricts || !districtsGeoJson) continue;
      bag.current.dist = L.geoJSON(districtsGeoJson as GeoJSON.GeoJsonObject, {
        interactive: false,
        style: (feature) => {
          const props = feature?.properties as DistrictFeatureProperties | undefined;
          const isSelected = props?.unit_gid === selectedUnitGid;
          return {
            color: isSelected ? "#0284c7" : "#0f172a",
            weight: isSelected ? 2.6 : 1.1,
            dashArray: isSelected ? undefined : "4 3",
            fillOpacity: 0,
          };
        },
      }).addTo(map);
    }
  }, [showDistricts, districtsGeoJson, selectedUnitGid]);

  // Thu phong theo don vi hanh chinh dang chon
  useEffect(() => {
    const mapL = leftMapRef.current;
    if (!mapL) return;
    if (!selectedUnitGid || selectedUnitGid === provinceUnitGid) {
      mapL.fitBounds(DONGNAI_BOUNDS, { padding: [16, 16], animate: true });
      return;
    }
    const found = districtsGeoJson?.features.find(
      (f) => f.properties.unit_gid === selectedUnitGid
    );
    if (found) {
      const { min_lat, min_lng, max_lat, max_lng } = found.properties;
      mapL.fitBounds(
        [
          [min_lat, min_lng],
          [max_lat, max_lng],
        ],
        { padding: [24, 24], animate: true }
      );
    }
  }, [selectedUnitGid, provinceUnitGid, districtsGeoJson]);

  return (
    <div className="relative grid h-full w-full grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x-2 divide-slate-900 bg-slate-100">
      <div className="relative h-full w-full">
        <div ref={leftContainerRef} className="h-full w-full z-0" />
        <div className="pointer-events-none absolute top-3 left-12 z-[450] rounded-lg bg-slate-900/90 px-3 py-1.5 text-xs font-bold text-white shadow">
          Bản đồ trái: Lớp phủ năm {leftYear}
        </div>
      </div>

      <div className="relative h-full w-full">
        <div ref={rightContainerRef} className="h-full w-full z-0" />
        <div className="pointer-events-none absolute top-3 left-3 z-[450] rounded-lg bg-sky-700/90 px-3 py-1.5 text-xs font-bold text-white shadow">
          Bản đồ phải: Lớp phủ năm {rightYear} (Đồng bộ vị trí &amp; Zoom)
        </div>
      </div>

      {/* Chu giai chung o giua duoi */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-[460] flex flex-wrap items-center justify-center gap-3 rounded-full border border-slate-200 bg-white/95 px-4 py-1.5 text-[11px] font-medium text-slate-800 shadow-lg backdrop-blur">
        {classes.map((c) => (
          <span key={c.class_id} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: c.color_hex }}
            />
            {c.class_name}
          </span>
        ))}
      </div>
    </div>
  );
}

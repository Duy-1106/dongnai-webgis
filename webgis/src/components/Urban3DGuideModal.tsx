"use client";

import { BookOpen, Box, Layers, Mountain, Scale, ShieldAlert, X } from "lucide-react";

interface Urban3DGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const CONCEPTS = [
  {
    icon: Mountain,
    color: "text-emerald-600 bg-emerald-50 border-emerald-200",
    title: "1. Lớp phủ 3D & Địa hình nổi",
    body: "Bản đồ lớp phủ đất 10 m (2020–2025) được phủ trực tiếp lên bề mặt địa hình số 3D (Copernicus DEM GLO-30), giúp quan sát trực quan địa hình đồi núi, sông hồ và không gian đô thị.",
  },
  {
    icon: Box,
    color: "text-sky-600 bg-sky-50 border-sky-200",
    title: "2. Chiều cao công trình trung bình (m)",
    body: "Chiều cao trung bình của công trình so với mặt đất (nhà dân, nhà xưởng, cao ốc) lấy từ Google Open Buildings 2.5D Temporal V1 — tách biệt hoàn toàn với cao độ địa hình (DEM).",
  },
  {
    icon: Layers,
    color: "text-amber-600 bg-amber-50 border-amber-200",
    title: "3. Khối tích xây dựng (m³) & Đối chiếu GHSL",
    body: "Tính theo công thức V = Diện tích mái × Chiều cao TB trên từng ô 1 km², phản ánh phát triển đô thị theo cả chiều ngang lẫn tầng cao, có đối chiếu độc lập với dữ liệu JRC GHSL R2023A (2020 & 2025).",
  },
  {
    icon: ShieldAlert,
    color: "text-rose-600 bg-rose-50 border-rose-200",
    title: "4. Dữ liệu thực tế (2020–2023) & Mô phỏng (2024–2025)",
    body: "Giai đoạn 2020–2023 sử dụng giá trị ước tính trực tiếp từ Open Buildings 2.5D. Hai năm 2024–2025 được mô phỏng kết hợp từ xu hướng 2020–2023, tốc độ tăng GHSL và diện tích xây dựng Sentinel-2.",
  },
  {
    icon: Scale,
    color: "text-indigo-600 bg-indigo-50 border-indigo-200",
    title: "5. Vùng phát triển mạnh & Tỷ lệ hiển thị 3D",
    body: "437 ô phát triển mạnh là các khu vực có khối tích tăng ≥ 15% (≥ 40.000 m³) hoặc chiều cao TB tăng ≥ 1,5 m. Độ cao cột trên bản đồ được phóng đại để dễ quan sát; mọi con số trong thẻ KPI và Popup đều là giá trị thực.",
  },
];

export default function Urban3DGuideModal({ open, onClose }: Urban3DGuideModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[900] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold">
                Thông tin &amp; Chỉ số bản đồ 3D
              </h2>
              <p className="text-[11px] text-slate-300">
                Các khái niệm cần biết khi đọc bản đồ lớp phủ &amp; đô thị 3D Đồng Nai
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Đóng cửa sổ"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {CONCEPTS.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.title}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${c.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="space-y-1 text-xs">
                    <h3 className="font-bold text-slate-900">{c.title}</h3>
                    <p className="leading-relaxed text-slate-700">{c.body}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-[11px] text-slate-500">
          <span>Nguồn: Open Buildings 2.5D • JRC GHSL • Copernicus DEM • Sentinel-2</span>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}

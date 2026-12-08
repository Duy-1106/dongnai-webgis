# WebGIS Giám sát Biến động Lớp phủ Đất tỉnh Đồng Nai (2020–2025)

[![Live WebGIS](https://img.shields.io/badge/Live%20WebGIS-Vercel%20HTTPS-0284c7?style=for-the-badge&logo=vercel)](https://dongnai-webgis.vercel.app)
[![GeoServer Cloud](https://img.shields.io/badge/GeoServer%20WMS-Railway%20Docker-0b0d0e?style=for-the-badge&logo=railway)](https://dongnai-webgis-production.up.railway.app/geoserver/web/)
[![PostGIS Cloud](https://img.shields.io/badge/PostGIS%20Cloud-Neon%20Singapore-10b981?style=for-the-badge&logo=postgresql)](https://neon.tech)
[![Next.js 16](https://img.shields.io/badge/Next.js%2016-React%2019%20%2B%20TS-111827?style=for-the-badge&logo=next.js)](https://nextjs.org)

> **Khóa luận Tốt nghiệp Đại học — Ngành Công nghệ Thông tin**
> - **Đề tài:** *Xây dựng WebGIS giám sát biến động lớp phủ đất tỉnh Đồng Nai bằng học máy và dữ liệu viễn thám*
> - **Sinh viên thực hiện:** Phạm Hồng Duy (MSSV: `1150070008` — Lớp: `11_TTMT`)
> - **Giảng viên hướng dẫn:** TS. Báo Văn Tuy
> - **Đơn vị:** Khoa Công nghệ Thông tin — Trường Đại học Tài nguyên và Môi trường TP. Hồ Chí Minh (HCMUNRE)
> - **Hệ thống trực tuyến (Live):** **https://dongnai-webgis.vercel.app**

---

## 1. Giới thiệu & Mục tiêu

Hệ thống WebGIS mã nguồn mở phục vụ giám sát, phân tích và trực quan hóa biến động lớp phủ đất toàn tỉnh **Đồng Nai** (`586.852,7 ha`, 11 đơn vị hành chính cấp huyện/TP theo ranh giới trước sáp nhập 2025) trong chuỗi thời gian **6 năm liên tiếp (2020–2025)** ở độ phân giải không gian **10 m**, tập trung vào các trọng tâm:
- **Phân loại 5 nhóm lớp phủ đất** từ ảnh vệ tinh Sentinel-2 SR (lọc mây *Cloud Score+* `cs ≥ 0,60`, 12 đặc trưng phổ & DEM) bằng thuật toán học máy **Random Forest (150 cây)** trên Google Earth Engine (đối sánh định lượng với SVM và CART).
- **Phân tích biến động đa thời gian (2020–2025):** Ma trận chuyển đổi 5×5 cho đủ 15 cặp năm, biểu đồ luồng **Sankey**, xếp hạng 11 huyện/TP, lưới **điểm nóng biến động 1 km** và **kiểm định độc lập 100 điểm** trên ảnh lịch sử Google Earth Pro theo *Olofsson et al. (2014)*.
- **Giám sát đô thị 3D đa thời gian:** Kết hợp *Google Open Buildings 2.5D Temporal V1* (`2020–2023` thực tế, `2024–2025` mô phỏng kết hợp), đối chiếu độc lập với *JRC GHSL R2023A* trên nền địa hình nổi *Copernicus DEM*.
- **Phân tích không gian PostGIS thời gian thực:** Khoanh vùng **AOI** (bán kính / đa giác / tải tệp `.geojson` với `ST_Intersects` & `ST_Intersection`) và **Mặt cắt khối 3D dọc tuyến** (`ST_LineInterpolatePoint`) chồng đồng thời địa hình DEM, chiều cao công trình 3D và độ phủ xanh NDVI.

---

## 2. Kiến trúc hệ thống 4 tầng (Cloud Production)

```mermaid
flowchart LR
    subgraph L1["1. Viễn thám & Học máy"]
        GEE["Google Earth Engine\nSentinel-2 10m (2020–2025)\nOB 2.5D • GHSL • DEM"]
        PY["Python / GDAL / SQL\nRF vs SVM vs CART\nThống kê & Điểm nóng 1km"]
        GEE --> PY
    end

    subgraph L2["2. Lưu trữ Không gian (Neon Cloud)"]
        PG[("PostgreSQL 16 / PostGIS\n13 bảng cốt lõi • 11 FK • 2 View\nChỉ mục không gian GiST")]
    end

    subgraph L3["3. Máy chủ Bản đồ OGC (Railway Docker)"]
        GS["GeoServer 2.26.2 Docker\n7 GeoTIFF (Tiled + Overviews)\n6 lớp Vector PostGIS • 8 SLD"]
    end

    subgraph L4["4. Ứng dụng WebGIS (Vercel HTTPS)"]
        WEB["Next.js 16 • React 19 • TS\nLeaflet 2D • MapLibre GL JS 3D\n9 REST API • Reverse Proxy CDN"]
    end

    PY --> PG
    PY --> GS
    PG --> GS
    PG --> WEB
    GS -->|"WMS 512px / GetFeatureInfo"| WEB
```

---

## 3. Kết quả thực nghiệm chính

### 3.1. Đối sánh 3 thuật toán học máy (Chia khối không gian 2 km: 1.079 train / 471 test)

| Thuật toán | Thời gian (s) | OA (%) | Kappa | Macro-F1 (%) | F1 Đô thị | F1 Nông nghiệp | F1 Rừng/CLN | F1 Mặt nước | F1 Đất trống |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Random Forest (150 cây) — ĐƯỢC CHỌN** | 135,57 | **88,96** | **0,8518** | **86,98** | **90,90** | 82,10 | **93,80** | **100,00** | 68,10 |
| **SVM (RBF kernel)** | 31,63 | 88,54 | 0,8469 | 86,89 | 87,70 | **83,30** | 93,70 | 100,00 | **69,80** |
| **CART (Decision Tree)** | 28,56 | 83,44 | 0,7782 | 80,68 | 79,00 | 71,90 | 92,70 | 100,00 | 59,80 |

### 3.2. Biến động 5 nhóm lớp phủ toàn tỉnh (2020–2025, tổng hợp lệ `586.852,7 ha`)

| Nhóm lớp phủ | 2020 (ha / %) | 2025 (ha / %) | Biến động 20–25 (ha) | Tăng / giảm (%) |
|---|---:|---:|---:|---:|
| **1. Đất xây dựng/đô thị** | 58.159,2 *(9,91%)* | **64.282,7** *(10,95%)* | **+6.123,6** | **+10,53%** |
| **2. Đất nông nghiệp** | 94.363,4 *(16,08%)* | **89.315,1** *(15,22%)* | **-5.048,3** | **-5,35%** |
| **3. Rừng/cây lâu năm** | 325.325,0 *(55,44%)* | **339.718,8** *(57,89%)* | **+14.393,8** | **+4,42%** |
| **4. Mặt nước** | 41.435,9 *(7,06%)* | **43.090,5** *(7,34%)* | **+1.654,6** | **+3,99%** |
| **5. Đất trống/thảm phủ thấp** | 67.568,4 *(11,51%)* | **50.445,6** *(8,60%)* | **-17.122,8** | **-25,34%** |

### 3.3. Nổi bật theo 11 đơn vị hành chính, Kiểm định độc lập & Đô thị 3D
- **Biến động mạnh nhất:** **#1 Huyện Long Thành (`41,04%`, +3.840,0 ha đô thị mới)**, **#2 Huyện Trảng Bom (`38,68%`)**, **#3 Huyện Xuân Lộc (`38,00%`)**.
- **Ổn định nhất:** **#11 Huyện Vĩnh Cửu (`12,94%`, +4.979,2 ha rừng/CLN ròng)** và **#10 Huyện Tân Phú (`16,10%`, +2.962,8 ha)**.
- **Ba luồng chính chuyển sang đất xây dựng (2020–2025):** Nông nghiệp → Đô thị (`8.434,0 ha`), Đất trống → Đô thị (`5.905,1 ha`) và Rừng/CLN → Đô thị (`5.411,0 ha`) — tổng `19.750,1 ha`.
- **Kiểm định phát hiện biến động độc lập (100 điểm Google Earth Pro, Olofsson 2014):** `27 TP`, `39 TN`, `33 FP`, `1 FN`; **Recall `96,43%`**, **OA hiệu chỉnh theo trọng số diện tích đạt `84,03%`** (CI 95%: `77,01–91,05%`).
- **Đô thị 3D (3.752 ô 1 km, 437 ô tăng trưởng mạnh):** Khối tích xây dựng ước tính (OB 2.5D) tăng từ **`804,09` (2020) → `827,71` (2023, thực tế) → `855,09 triệu m³` (2025, mô phỏng kết hợp)**; đối chiếu độc lập **JRC GHSL R2023A** tăng **`1.188,01 → 1.234,69 triệu m³`**.

---

## 4. Tính năng nổi bật của WebGIS

- **Bản đồ 2D Đa thời gian (`Leaflet.js`):** Chuỗi lớp phủ 10 m `2020–2025` (nút phát tự động), bản đồ biến động, **Kéo rèm so sánh (Swipe)** & **2 Bản đồ đồng bộ**, điểm nóng biến động 1 km (`≥25% / ≥40% / ≥60%`), 4 bản đồ nền + lớp tham khảo OSM (2.755 đoạn đường, 151 sông/suối, 139 hồ, địa hình Hillshade), tìm kiếm PostGIS + Nominatim, đo khoảng cách & diện tích cầu WGS84, truy vấn điểm 10 m (`Identify`).
- **Bản đồ 3D Đa thời gian (`MapLibre GL JS`):** 4 chế độ gồm **Lớp phủ 3D thuần** (phủ lớp 10 m lên địa hình 3D, ẩn cột), **Khối tích (m³)**, **Chiều cao nhà (m)**, **Tăng trưởng mạnh (437 ô)**; chỉnh độ phóng đại trục Z & địa hình, xoay ±45°, đổi góc nghiêng, **Tự xoay 360° (*Auto-Orbit*)**.
- **Phân tích Không gian PostGIS thời gian thực:**
  - **Khoanh vùng AOI (`ST_Intersects` / `ST_Intersection`):** Chấm bán kính (`1 / 2 / 5 / 10 km`), vẽ đa giác tự do hoặc tải tệp `.geojson` dự án → truy vấn trực tiếp PostGIS trả về diện tích, tỷ lệ chồng lấn huyện, khối tích 3D, điểm nóng biến động (`+ha` đô thị mới, `-ha` mất rừng/CLN) và hạ tầng OSM trong vùng.
  - **Mặt cắt khối 3D dọc tuyến (`ST_LineInterpolatePoint`):** Kẻ tuyến bất kỳ để dựng **Khối cắt lát 3D tương tác** xoay tự do (chồng đồng thời Địa hình DEM + Khối nhà 3D + Phủ xanh NDVI), chuyển nhanh sang Biểu đồ 2D, rê chuột đồng bộ chấm tọa độ trên bản đồ.
- **Thống kê & Xuất báo cáo A4:** 3 tab tập trung (*Diễn biến*, *Ma trận 5×5 + Sankey*, *Xếp hạng 11 Huyện*), xuất dữ liệu **CSV** và khung xem trước **Báo cáo chuẩn A4** có biểu trưng tỉnh Đồng Nai với 2 nút tách biệt **Lưu về máy (PDF)** & **In báo cáo (A4)**; giao diện responsive tối ưu 2 hàng trên điện thoại.

---

## 5. Danh mục nguồn dữ liệu & Bản quyền nguồn mở

| Bộ dữ liệu | Nguồn & Mã tập dữ liệu | Giấy phép |
|---|---|---|
| Ảnh vệ tinh phân loại 10 m & Cloud Score+ | ESA Copernicus Sentinel-2 SR (`COPERNICUS/S2_SR_HARMONIZED`) | Copernicus Open Access |
| Nhãn tham chiếu đồng thuận phân loại | ESA WorldCover v100/v200 & Google Dynamic World V1 | CC BY 4.0 |
| Ranh giới hành chính Đồng Nai (11 huyện/TP) | GADM v4.1 (Global Administrative Areas) | Academic / Non-commercial |
| Đường giao thông, sông suối, hồ chứa | OpenStreetMap (Overpass API) | ODbL 1.0 |
| Chiều cao & khối tích công trình 3D (2020–2023) | Google Open Buildings 2.5D Temporal V1 (`GOOGLE/Research/open-buildings-temporal/v1`) | CC BY 4.0 |
| Khối tích xây dựng đối chiếu (2020 & 2025) | JRC GHSL R2023A (`JRC/GHSL/P2023A/GHS_BUILT_V`) | CC BY 4.0 |
| Địa hình số DEM & Địa hình nổi 3D | Copernicus DEM GLO-30 (`COPERNICUS/DEM/GLO30`) & Mapzen Terrarium | Copernicus / Open Data |

---

## 6. Cấu trúc thư mục dự án

```text
dongnai-webgis/
├── data/
│   ├── 01_raw/                  # Dữ liệu OSM thô & xuất 3D GEE (1 km)
│   ├── 03_processed/            # 6 GeoTIFF lớp phủ 10m, 1 GeoTIFF biến động, hotspots
│   └── 04_stats/                # CSV thống kê diện tích, xếp hạng 11 huyện, ma trận chuyển đổi
├── gee_scripts/                 # Script Google Earth Engine xuất dữ liệu 3D & lớp phủ
├── geoserver/                   # Dockerfile GeoServer Cloud (GDAL pyramids + auto_publish_cloud.py)
├── geoserver_styles/            # 8 tệp định kiểu màu SLD chuẩn OGC
├── python_scripts/              # Phân tích biến động, tải OSM, xuất bản GeoServer local
├── sql/                         # Script SQL khởi tạo bảng, khóa ngoại FK, View & chỉ mục GiST
├── railway.json                 # Cấu hình build Docker cho Railway Cloud
└── webgis/                      # Ứng dụng Next.js 16 + React 19 + TypeScript (Vercel)
    ├── public/                  # Logo tỉnh Đồng Nai & MapLibre GL worker
    ├── scripts/                 # Script nạp PostGIS & di trú lên Neon Cloud
    └── src/
        ├── app/api/             # 9 REST API Route (overview, districts, stats, hotspots, identify, search, urban3d, spatial/aoi, spatial/profile)
        ├── components/          # DongNaiMap, DualSyncMap, Urban3DMap, AnalyticsPanel, SpatialToolsPanel...
        ├── lib/                 # db.ts (PostgreSQL/PostGIS Pool), reportPdf.ts (Xuất PDF A4 trực tiếp)
        └── types/webgis.ts      # Khai báo kiểu TypeScript toàn hệ thống
```

---

## 7. Hướng dẫn cài đặt & chạy cục bộ (Local)

### Yêu cầu môi trường
- Node.js `>= 20`, PostgreSQL `16+` kèm extension `PostGIS`, GeoServer `2.26+` (hoặc Docker).

### Khởi chạy nhanh
```powershell
# 1. Cài thư viện cho WebGIS
cd webgis
npm install

# 2. Tạo tệp cấu hình môi trường từ mẫu
copy .env.example .env.local
# Điền DATABASE_URL (PostgreSQL/PostGIS local hoặc Neon Cloud) và GEOSERVER_INTERNAL_URL

# 3. Khởi chạy môi trường phát triển
npm run dev
# Mở trình duyệt tại http://localhost:3000
```

---

## 8. Tài liệu tham khảo tiêu biểu

1. **Breiman, L. (2001).** Random forests. *Machine Learning*, 45, 5–32. DOI: [10.1023/A:1010933404324](https://doi.org/10.1023/A:1010933404324)
2. **Olofsson, P., et al. (2014).** Good practices for estimating area and assessing accuracy of land change. *Remote Sensing of Environment*, 148, 42–57. DOI: [10.1016/j.rse.2014.02.015](https://doi.org/10.1016/j.rse.2014.02.015)
3. **Gorelick, N., et al. (2017).** Google Earth Engine: Planetary-scale geospatial analysis for everyone. *Remote Sensing of Environment*, 202, 18–27. DOI: [10.1016/j.rse.2017.06.031](https://doi.org/10.1016/j.rse.2017.06.031)
4. **Thanh Noi, P., & Kappas, M. (2018).** Comparison of Random Forest, k-Nearest Neighbor, and Support Vector Machine Classifiers for Land Cover Classification Using Sentinel-2 Imagery. *Sensors*, 18(1), 18. DOI: [10.3390/s18010018](https://doi.org/10.3390/s18010018)
5. **Sirko, W., et al. (2023).** High-Resolution Building and Road Detection from Sentinel-2 (Google Open Buildings 2.5D Temporal Dataset). *arXiv:2310.11622*.
6. **Pesaresi, M., & Politis, P. (2023).** GHS-BUILT-V R2023A — GHS built-up volume grids derived from Sentinel-2 and Landsat. *European Commission, JRC*.

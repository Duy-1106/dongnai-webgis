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

Hệ thống WebGIS mã nguồn mở phục vụ giám sát, phân tích và trực quan hóa biến động lớp phủ đất toàn tỉnh **Đồng Nai** (~586.853 ha, 11 đơn vị hành chính cấp huyện/TP theo ranh giới trước sáp nhập 2025) trong chuỗi thời gian **6 năm liên tiếp (2020–2025)** ở độ phân giải không gian **10 m**, kết hợp các mô-đun phân tích chuyên sâu:
- **Phân loại 5 nhóm lớp phủ đất** từ ảnh vệ tinh Sentinel-2 SR bằng thuật toán học máy **Random Forest (150 cây)** trên Google Earth Engine (đối sánh định lượng với SVM và CART).
- **Giám sát đô thị 3D đa thời gian** (Google Open Buildings 2.5D Temporal V1 đối chiếu độc lập với JRC GHSL R2023A và địa hình nổi Copernicus DEM).
- **Giám sát Sức khỏe Sinh thái (EHI / NDVI / NDWI)** & **Định giá Dịch vụ Hệ sinh thái (ESV)** theo 2 bộ hệ số *Costanza et al. (1997, 2014)* kèm kiểm định độ nhạy `CS` (*Kreuter et al., 2001*).
- **Dự báo xu thế lớp phủ năm 2030** theo mô hình **Chuỗi Markov bậc 1** ($A_{2030} = A_{2025} \times P_{2020 \to 2025}$).
- **Phân tích không gian PostGIS thời gian thực:** Khoanh vùng AOI (bán kính / đa giác / tải tệp `.geojson` với `ST_Intersects`) và **Mặt cắt khối 3D dọc tuyến** (`ST_LineInterpolatePoint`) chồng đồng thời địa hình DEM, chiều cao công trình 3D và độ phủ xanh NDVI.

---

## 2. Kiến trúc hệ thống 4 tầng (Cloud Production)

```mermaid
flowchart LR
    subgraph L1["1. Viễn thám & Học máy"]
        GEE["Google Earth Engine\nSentinel-2 10m (2020–2025)\nOB 2.5D • GHSL • DEM • NDVI"]
        PY["Python / GDAL / SQL\nRF vs SVM vs CART\nThống kê & Điểm nóng 1km"]
        GEE --> PY
    end

    subgraph L2["2. Lưu trữ Không gian (Neon Cloud)"]
        PG[("PostgreSQL 16 / PostGIS\n15 bảng • 13 FK • 4 View\nChỉ mục không gian GiST")]
    end

    subgraph L3["3. Máy chủ Bản đồ OGC (Railway Docker)"]
        GS["GeoServer 2.26.2 Docker\n7 GeoTIFF (Tiled + Overviews)\n6 lớp Vector PostGIS • 8 SLD"]
    end

    subgraph L4["4. Ứng dụng WebGIS (Vercel HTTPS)"]
        WEB["Next.js 16 • React 19 • TS\nLeaflet 2D (Canvas 60FPS)\nMapLibre GL JS 3D\n11 REST API • Reverse Proxy CDN"]
    end

    PY --> PG
    PY --> GS
    PG --> GS
    PG --> WEB
    GS -->|"WMS 512px / GetFeatureInfo"| WEB
```

---

## 3. Kết quả thực nghiệm chính

### 3.1. Đối sánh 3 thuật toán học máy (Tập mẫu độc lập: 1.079 train / 471 validation)

| Thuật toán | Thời gian (s) | OA (%) | Kappa | Macro-F1 (%) | F1 Đô thị | F1 Nông nghiệp | F1 Rừng/CLN | F1 Mặt nước | F1 Đất trống |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Random Forest (150 cây) — ĐƯỢC CHỌN** | 135,57 | **88,96** | **0,8518** | **86,98** | **90,90** | 82,10 | **93,80** | **100,00** | 68,10 |
| **SVM (RBF kernel)** | 31,63 | 88,54 | 0,8469 | 86,89 | 87,70 | **83,30** | 93,70 | 100,00 | **69,80** |
| **CART (Decision Tree)** | 28,56 | 83,44 | 0,7782 | 80,68 | 79,00 | 71,90 | 92,70 | 100,00 | 59,80 |

> Kết quả nhất quán với các công trình quốc tế và trong nước (Thanh Noi & Kappas, 2018; Journal of Geomatics, 2023; Nguyen et al., 2025): các mô hình tập hợp cây (**RF**) và nhân phi tuyến (**SVM**) đạt độ chính xác cao và ổn định vượt trội so với cây quyết định đơn lẻ (**CART**) trên ảnh đa phổ Sentinel-2 10 m.

### 3.2. Biến động 5 nhóm lớp phủ toàn tỉnh (2020–2025) & Dự báo Markov 2030

| Nhóm lớp phủ | 2020 (ha / %) | 2025 (ha / %) | Biến động 20–25 (ha) | Dự báo 2030* (ha / %) | Δ 25–30* (ha) |
|---|---:|---:|---:|---:|---:|
| **1. Đất xây dựng/đô thị** | 58.159,2 *(9,91%)* | **64.282,7** *(10,95%)* | **+6.123,6** | 67.252,2 *(11,46%)* | +2.969,5 |
| **2. Đất nông nghiệp** | 94.363,4 *(16,08%)* | **89.315,1** *(15,22%)* | **-5.048,3** | 85.378,9 *(14,55%)* | -3.936,2 |
| **3. Rừng/cây lâu năm** | 325.325,0 *(55,44%)* | **339.718,8** *(57,89%)* | **+14.393,8** | 342.610,9 *(58,38%)* | +2.892,1 |
| **4. Mặt nước** | 41.435,9 *(7,06%)* | **43.090,5** *(7,34%)* | **+1.654,6** | 44.540,9 *(7,59%)* | +1.450,4 |
| **5. Đất trống/thảm phủ thấp** | 67.568,4 *(11,51%)* | **50.445,6** *(8,60%)* | **-17.122,8** | 47.069,8 *(8,02%)* | -3.375,8 |

*\*Kịch bản mô phỏng xu thế cơ sở Chuỗi Markov bậc 1 tính từ ma trận chuyển đổi thực nghiệm 2020→2025, chưa gồm biến số quy hoạch đột biến sau năm 2025.*

### 3.3. Nổi bật theo 11 đơn vị hành chính, Đô thị 3D & Sinh thái ESV
- **Biến động mạnh nhất:** **#1 Huyện Long Thành (`41,04%`, +3.840,0 ha đô thị mới)**, **#2 Huyện Trảng Bom (`38,68%`)**, **#3 Huyện Xuân Lộc (`38,00%`)**.
- **Ổn định nhất (giữ rừng tốt nhất):** **#11 Huyện Vĩnh Cửu (`12,94%`, +4.979,2 ha rừng/CLN ròng)** và **#10 Huyện Tân Phú (`16,10%`, +2.962,8 ha)**.
- **Đô thị 3D (3.752 ô 1 km, 437 ô tăng trưởng mạnh):** Khối tích xây dựng ước tính (OB 2.5D) tăng từ **`804,09` (2020) → `827,71` (2023, thực tế) → `855,09 triệu m³` (2025, mô phỏng kết hợp)**; đối chiếu độc lập **JRC GHSL R2023A** tăng **`1.188,01 → 1.234,69 triệu m³`**.
- **Sinh thái & ESV (5.866 ô 1 km):** EHI trung bình toàn tỉnh **`63,6 / 100`**, **`145` điểm nóng suy giảm** (`85` ô nghiêm trọng); tổng ESV 2025 đạt **`$1.067,92M/năm`** *(Costanza 1997)* / **`$2.864,73M/năm`** *(Costanza 2014)*; tổn thất ESV trực tiếp do đô thị hóa **`-$11,64M/năm`**; kiểm định độ nhạy **mọi lớp phủ `CS < 1`** (Rừng `0,6385`, Mặt nước `0,3429`).

---

## 4. Tính năng nổi bật của WebGIS

- **Bản đồ 2D Đa thời gian (`Leaflet.js`):** Chuỗi lớp phủ 10 m `2020–2025` (nút phát tự động), bản đồ biến động, **Kéo rèm so sánh (Swipe)** & **2 Bản đồ đồng bộ**, 4 bản đồ nền + lớp tham khảo OSM (Giao thông, Sông hồ, Địa hình Hillshade), tìm kiếm đường phố/địa danh, đo khoảng cách & diện tích cầu WGS84, truy vấn điểm 10 m (`Identify`).
- **Bản đồ 3D Đa thời gian (`MapLibre GL JS`):** 4 chế độ gồm **Lớp phủ 3D thuần** (phủ lớp 10 m lên địa hình 3D, ẩn cột), **Khối tích (m³)**, **Chiều cao nhà (m)**, **Tăng trưởng mạnh (437 ô)**; chỉnh độ phóng đại trục Z & địa hình, xoay ±45°, đổi góc nghiêng, **Tự xoay 360° (*Auto-Orbit*)**.
- **Phân tích Không gian PostGIS thời gian thực:**
  - **Khoanh vùng AOI (`ST_Intersects` / `ST_Intersection`):** Chấm bán kính (`1 / 2 / 5 / 10 km`), vẽ đa giác tự do hoặc tải tệp `.geojson` dự án → cắt trực tiếp 6 bảng PostGIS trả về diện tích, tỷ lệ huyện, khối tích 3D, EHI/NDVI, điểm nóng và chiều dài đường/hồ OSM nằm trong vùng.
  - **Mặt cắt khối 3D dọc tuyến (`ST_LineInterpolatePoint`):** Kẻ tuyến bất kỳ để dựng **Khối cắt lát 3D tương tác** xoay tự do (chồng đồng thời Địa hình DEM + Khối nhà 3D + Phủ xanh NDVI), chuyển nhanh sang Biểu đồ 2D, rê chuột đồng bộ chấm tọa độ trên bản đồ.
- **Thống kê, Sinh thái & Xuất báo cáo:** 4 tab (*Diễn biến + Dự báo Markov 2030*, *Ma trận 5×5 + Sankey*, *Xếp hạng 11 Huyện*, *Sinh thái EHI/ESV + Độ nhạy CS*), lớp bản đồ EHI vẽ bằng **Canvas 60 FPS** đổi năm tức thì, nút xuất **CSV** & **Báo cáo PDF chuẩn A4**, giao diện responsive riêng 2 hàng dễ bấm trên điện thoại.

---

## 5. Danh mục nguồn dữ liệu & Bản quyền nguồn mở

| Bộ dữ liệu | Nguồn & Mã tập dữ liệu | Giấy phép |
|---|---|---|
| Ảnh vệ tinh phân loại 10 m & NDVI/NDWI | ESA Copernicus Sentinel-2 SR (`COPERNICUS/S2_SR_HARMONIZED`) | Copernicus Open Access |
| Ranh giới hành chính Đồng Nai (11 huyện/TP) | GADM v4.1 (Global Administrative Areas) | Academic / Non-commercial |
| Đường giao thông, sông suối, hồ chứa | OpenStreetMap (Overpass API) | ODbL 1.0 |
| Chiều cao & khối tích công trình 3D (2020–2023) | Google Open Buildings 2.5D Temporal V1 (`GOOGLE/Research/open-buildings-temporal/v1`) | CC BY 4.0 |
| Khối tích xây dựng đối chiếu (2020 & 2025) | JRC GHSL R2023A (`JRC/GHSL/P2023A/GHS_BUILT_V`) | CC BY 4.0 |
| Địa hình số DEM & Địa hình nổi 3D | Copernicus DEM GLO-30 (`COPERNICUS/DEM/GLO30`) & Mapzen Terrarium | Copernicus / Open Data |
| Hệ số định giá dịch vụ hệ sinh thái ESV | Costanza et al. (1997, *Nature* 387) & Costanza et al. (2014, *GEC* 26) | Trích dẫn khoa học |

---

## 6. Cấu trúc thư mục dự án

```text
dongnai-webgis/
├── data/
│   ├── 01_raw/                  # Dữ liệu OSM thô & xuất 3D GEE (1 km)
│   ├── 03_processed/            # 6 GeoTIFF lớp phủ 10m, 1 GeoTIFF biến động, hotspots, NDVI
│   └── 04_stats/                # CSV thống kê diện tích, xếp hạng 11 huyện, ma trận chuyển đổi
├── docs/                        # Hồ sơ tổng hợp báo cáo & sơ đồ ERD / Use Case
├── gee_scripts/                 # Script Google Earth Engine xuất dữ liệu 3D & Sinh thái
├── geoserver/                   # Dockerfile GeoServer Cloud (GDAL pyramids + auto_publish_cloud.py)
├── geoserver_styles/            # 8 tệp định kiểu màu SLD chuẩn OGC
├── python_scripts/              # Phân tích biến động, tải OSM, xuất bản GeoServer local
├── sql/                         # 6 tệp SQL khởi tạo 15 bảng, 13 FK, 4 View & chỉ mục GiST
├── railway.json                 # Cấu hình build Docker cho Railway Cloud
└── webgis/                      # Ứng dụng Next.js 16 + React 19 + TypeScript (Vercel)
    ├── public/                  # Logo tỉnh Đồng Nai & MapLibre GL worker
    ├── scripts/                 # Script nạp PostGIS & di trú lên Neon Cloud
    └── src/
        ├── app/api/             # 11 REST API Route (stats, urban3d, ecology, spatial/aoi, profile...)
        ├── components/          # DongNaiMap, DualSyncMap, Urban3DMap, AnalyticsPanel, EcologyPanel, SpatialToolsPanel...
        ├── lib/db.ts            # Kết nối Pool PostgreSQL/PostGIS (Local & Cloud SSL)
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

1. **Thanh Noi, P., & Kappas, M. (2018).** Comparison of Random Forest, k-Nearest Neighbor, and Support Vector Machine Classifiers for Land Cover Classification Using Sentinel-2 Imagery. *Sensors*, 18(1), 18. DOI: [10.3390/s18010018](https://doi.org/10.3390/s18010018)
2. **Journal of Geomatics (2023).** Evaluation of Machine Learning Classifiers on Google Earth Engine with Sentinel-2 Imagery. *Journal of Geomatics*, 17(2). DOI: [10.58825/jog.2023.17.2.96](https://doi.org/10.58825/jog.2023.17.2.96)
3. **Nguyen, T. T., Nguyen, N. T., & Nguyen, H. N. (2025).** Phân tích biến động sử dụng đất và mở rộng đất xây dựng khu vực phía đông TP. Hồ Chí Minh giai đoạn 2019–2025 dựa trên ảnh vệ tinh Sentinel-2 và công nghệ học máy. DOI: [10.71254/pxtmfv37](https://doi.org/10.71254/pxtmfv37)
4. **Costanza, R., et al. (1997).** The value of the world's ecosystem services and natural capital. *Nature*, 387(6630), 253–260.
5. **Costanza, R., et al. (2014).** Changes in the global value of ecosystem services. *Global Environmental Change*, 26, 152–158.
6. **Kreuter, U. P., Harris, H. G., Matlock, M. D., & Lacey, R. E. (2001).** Change in ecosystem service values in the San Antonio area, Texas. *Ecological Economics*, 39(3), 333–346.
7. **Sirko, W., et al. (2023).** High-Resolution Building and Road Detection from Sentinel-2 (Google Open Buildings 2.5D Temporal Dataset). *arXiv:2310.11622*.
8. **Pesaresi, M., & Politis, P. (2023).** GHS-BUILT-V R2023A — GHS built-up volume grids derived from Sentinel-2 and Landsat. *European Commission, JRC*.
9. **Gorelick, N., et al. (2017).** Google Earth Engine: Planetary-scale geospatial analysis for everyone. *Remote Sensing of Environment*, 202, 18–27.

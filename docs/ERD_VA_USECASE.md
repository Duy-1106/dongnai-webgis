# SƠ ĐỒ ERD (POSTGIS) VÀ USE CASE HỆ THỐNG WEBGIS ĐỒNG NAI

> **Cách vẽ thành ảnh chèn vào báo cáo Word (`FINAL.docx`):**
> - **Cách 1 (Nhanh nhất — 5 giây):** Mở https://mermaid.live → dán đoạn mã `mermaid` bên dưới → bấm **Export PNG / SVG**.
> - **Cách 2 (Chuẩn UML cho Use Case — có hình người que Actor & hình oval):** Mở https://www.planttext.com hoặc https://app.diagrams.net (**Draw.io** → `Arrange → Insert → Advanced → Mermaid / PlantUML`).
> - **Cách 3:** Tải thẳng file này lên ChatGPT cùng với `TONG_HOP_KHOA_LUAN_CHO_CHATGPT.md` để viết Chương 2 (*Phân tích và Thiết kế hệ thống*).

---

## PHẦN 1: SƠ ĐỒ THỰC THỂ – LIÊN KẾT (ERD GỌN 8 THỰC THỂ — CHUẨN CHÈN TRANG A4)

> **Thiết kế tối ưu cho báo cáo:** Rút gọn từ 15 bảng vật lý thành **8 thực thể logic cốt lõi** đảm bảo đầy đủ **Khóa chính (PK) & Khóa ngoại (FK)**, không có bảng rời rạc, trình bày đẹp trên 1 trang A4. Ngay bên dưới có **Bảng ánh xạ sang 15 bảng vật lý (`13` ràng buộc `FOREIGN KEY` thật) + 4 View trên PostGIS** để đối chiếu trực tiếp khi hội đồng kiểm tra CSDL trên pgAdmin 4.

### 1.1. Mã Mermaid ERD rút gọn (dán vào `mermaid.live` hoặc Draw.io)

```mermaid
erDiagram
    ADMIN_UNITS {
        VARCHAR unit_gid PK "VNM.17_1 / VNM.17.1..11"
        VARCHAR parent_gid FK "Tinh Dong Nai"
        VARCHAR unit_name
        VARCHAR unit_type "Tinh / TP / Huyen"
        GEOMETRY geom "MultiPolygon 4326"
    }

    LANDCOVER_CLASSES {
        SMALLINT class_id PK "1..5"
        VARCHAR class_code UK
        VARCHAR class_name
        VARCHAR color_hex
    }

    DISTRICT_RANKING {
        SMALLINT rank PK "1..11"
        VARCHAR unit_gid FK, UK
        NUMERIC total_ha
        NUMERIC changed_pct
        NUMERIC urban_new_ha
        NUMERIC forest_net_ha
    }

    AREA_STATS {
        SERIAL id PK
        VARCHAR unit_gid FK
        SMALLINT class_id FK
        SMALLINT year "2020..2025"
        NUMERIC area_ha
        NUMERIC area_pct
    }

    TRANSITION_MATRIX {
        SERIAL id PK
        VARCHAR unit_gid FK
        SMALLINT from_class FK
        SMALLINT to_class FK
        SMALLINT year_from
        SMALLINT year_to
        NUMERIC area_ha
        NUMERIC pct_of_from
    }

    ESV_COEFFICIENTS {
        VARCHAR scheme_code PK "1997 / 2014"
        SMALLINT class_id PK, FK
        SMALLINT price_year
        VARCHAR biome_proxy
        NUMERIC vc_usd_ha_yr
    }

    MONITORING_GRID_1KM {
        SERIAL gid PK
        VARCHAR unit_gid FK
        VARCHAR cell_code
        NUMERIC changed_pct "Hotspot 1km"
        NUMERIC dem_m "Copernicus DEM"
        NUMERIC vol_2020_2025 "Do thi 3D"
        NUMERIC ndvi_2020_2025 "Sinh thai"
        NUMERIC ehi_score "Chi bao EHI"
        GEOMETRY geom "Polygon 4326"
    }

    OSM_REFERENCE {
        SERIAL gid PK
        BIGINT osm_id
        VARCHAR layer_type "road / waterway / lake"
        VARCHAR name
        GEOMETRY geom "Geometry 4326"
    }

    ADMIN_UNITS ||--o{ ADMIN_UNITS : "gom_11_huyen_TP (parent_gid)"
    ADMIN_UNITS ||--o| DISTRICT_RANKING : "xep_hang (unit_gid)"
    ADMIN_UNITS ||--o{ AREA_STATS : "thong_ke (unit_gid)"
    ADMIN_UNITS ||--o{ TRANSITION_MATRIX : "bien_dong (unit_gid)"
    ADMIN_UNITS ||--o{ MONITORING_GRID_1KM : "giam_sat_1km (unit_gid)"
    ADMIN_UNITS }o--o{ OSM_REFERENCE : "giao_cat_khong_gian (ST_Intersects)"

    LANDCOVER_CLASSES ||--o{ AREA_STATS : "thuoc_lop (class_id)"
    LANDCOVER_CLASSES ||--o{ TRANSITION_MATRIX : "tu_lop (from_class)"
    LANDCOVER_CLASSES ||--o{ TRANSITION_MATRIX : "sang_lop (to_class)"
    LANDCOVER_CLASSES ||--o{ ESV_COEFFICIENTS : "he_so_ESV (class_id)"
```

### 1.2. Bảng ánh xạ từ 8 Thực thể Logic sang 15 Bảng vật lý (13 FK thật) + 4 View trên PostGIS

| Thực thể trong ERD (8) | Bảng vật lý thực tế trên PostGIS (15) | Ghi chú tối ưu triển khai |
|---|---|---|
| `ADMIN_UNITS` | `admin_units`, `admin_province`, `admin_districts` | Bảng danh mục chuẩn `admin_units` (12 dòng: 1 Tỉnh + 11 Huyện/TP, tự tham chiếu `parent_gid`) làm gốc khóa ngoại `FOREIGN KEY` thật cho toàn bộ hệ thống; tách `admin_province` & `admin_districts` để xuất bản 2 lớp SLD riêng trên GeoServer. |
| `LANDCOVER_CLASSES` | `landcover_classes` | Danh mục gốc 5 nhóm lớp phủ chuẩn (`class_id = 1..5`). |
| `DISTRICT_RANKING` | `district_ranking` | Kết nối `admin_districts` tạo View `v_districts_summary`. |
| `AREA_STATS` | `area_stats` | 360 dòng (6 năm × 5 lớp × 12 đơn vị). |
| `TRANSITION_MATRIX` | `transition_matrix` | Đủ 15 cặp năm × 25 ô ma trận × 12 đơn vị; dùng tính biểu đồ Sankey & Dự báo Markov 2030. |
| `ESV_COEFFICIENTS` | `esv_coefficients` | Kết nối `area_stats` tạo View `v_esv_annual`. |
| `MONITORING_GRID_1KM` | `change_hotspots_1km`, `urban_3d_grid_1km`, `ecology_grid_1km` | Tách 3 bảng lưới chuyên đề 1 km có chỉ mục **GiST** riêng để truy vấn 3D (3.752 ô) và EHI (5.866 ô) siêu nhanh; tổng hợp qua View `v_urban_3d_by_district` và `v_ecology_by_district`. |
| `OSM_REFERENCE` | `osm_roads_ref`, `osm_waterways_ref`, `osm_lakes_ref` | Tách theo 3 kiểu hình học (`MultiLineString` đường, `MultiLineString` sông, `MultiPolygon` hồ) chuẩn OGC cho GeoServer & `ST_Intersects` AOI. |
| *(Bảng thực nghiệm độc lập)* | `model_evaluation` | Lưu kết quả so sánh 3 thuật toán học máy RF, SVM, CART trên tập kiểm định độc lập (471 mẫu). |

---

## PHẦN 2: SƠ ĐỒ USE CASE (CA SỬ DỤNG)

### 2.1. Mã PlantUML Use Case chuẩn UML (có hình Actor người que & Oval — dán vào `planttext.com`)

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Người dùng WebGIS\n(Quản lý / Nghiên cứu / Người dân)" as User
actor "Quản trị viên / Kỹ sư GIS" as Admin

rectangle "Hệ thống WebGIS Giám sát Biến động Lớp phủ Đất tỉnh Đồng Nai" {
  usecase "UC01: Xem bản đồ lớp phủ 2D\n(2020–2025) & Biến động" as UC01
  usecase "UC02: So sánh 2 mốc năm\n(Kéo rèm Swipe / 2 bản đồ đồng bộ)" as UC02
  usecase "UC03: Truy vấn điểm tọa độ 10m\n(Identify)" as UC03
  usecase "UC04: Tìm kiếm đường phố, địa danh\n& Đo khoảng cách / diện tích" as UC04
  usecase "UC05: Khám phá bản đồ 3D\n(Lớp phủ 3D, Khối tích, Chiều cao, 360°)" as UC05
  usecase "UC06: Xem thống kê, Ma trận 5x5,\nSankey, Xếp hạng 11 huyện & Dự báo 2030" as UC06
  usecase "UC07: Giám sát Sức khỏe Sinh thái\n(EHI, NDVI) & Định giá ESV (Costanza)" as UC07
  usecase "UC08: Phân tích không gian PostGIS\n(Khoanh vùng AOI / GeoJSON & Mặt cắt 3D)" as UC08
  usecase "UC09: Xuất dữ liệu CSV\n& Báo cáo PDF chuẩn A4" as UC09

  usecase "UC10: Tiền xử lý Sentinel-2 &\nHuấn luyện học máy (RF/SVM/CART)" as UC10
  usecase "UC11: Nạp CSDL không gian\nPostgreSQL / PostGIS Cloud" as UC11
  usecase "UC12: Tối ưu GeoTIFF Pyramids &\nXuất bản GeoServer WMS (Docker)" as UC12
}

User --> UC01
User --> UC03
User --> UC04
User --> UC05
User --> UC06
User --> UC07
User --> UC08
User --> UC09

UC02 .> UC01 : <<extend>>
UC09 .> UC06 : <<extend>>

Admin --> UC10
Admin --> UC11
Admin --> UC12
UC11 .> UC10 : <<include>>
UC12 .> UC11 : <<include>>
@enduml
```

### 2.2. Bảng đặc tả tóm tắt các Use Case (dùng đưa vào Chương 2 báo cáo)

| Mã UC | Tên Ca sử dụng | Tác nhân | Mô tả ngắn & Công nghệ thực thi |
|---|---|---|---|
| **UC01** | Xem bản đồ lớp phủ 2D & Biến động | Người dùng | Xem chuỗi lớp phủ 10 m (`2020–2025`), tự động chạy thời gian, bật/tắt ranh giới 11 huyện, điểm nóng 1 km, giao thông/sông hồ OSM, địa hình Hillshade (`Leaflet.js` + `GeoServer WMS 512px`). |
| **UC02** | So sánh 2 mốc năm | Người dùng | Mở rộng từ UC01: chọn 2 năm bất kỳ để kéo rèm trực tiếp (*Swipe*) hoặc chia 2 bản đồ đồng bộ (*Dual Sync*). |
| **UC03** | Truy vấn điểm tọa độ 10 m | Người dùng | Bấm điểm bất kỳ trên bản đồ để xem đơn vị hành chính, lớp phủ 2020, lớp phủ năm đang chọn, loại biến động và điểm nóng (`/api/identify` kết hợp PostGIS + WMS `GetFeatureInfo`). |
| **UC04** | Tìm kiếm & Đo đạc trắc địa | Người dùng | Tìm đường phố, sông hồ, KCN, huyện/TP (`/api/search` PostGIS + OSM Nominatim) và đo khoảng cách/diện tích theo công thức cầu WGS84. |
| **UC05** | Khám phá bản đồ 3D đa thời gian | Người dùng | Chuyển đổi 4 chế độ (`Lớp phủ 3D thuần`, `Khối tích m³`, `Chiều cao nhà m`, `Tăng trưởng mạnh 437 ô`), phóng đại địa hình DEM & trục Z, xoay góc nhìn & tự xoay 360° (`MapLibre GL JS` + `/api/urban3d`). |
| **UC06** | Thống kê, Ma trận & Dự báo 2030 | Người dùng | Xem biểu đồ diễn biến 6 năm, ma trận chuyển đổi 5×5 (15 cặp năm), biểu đồ Sankey, xếp hạng 11 huyện và dự báo xu thế năm 2030 theo Chuỗi Markov bậc 1 (`/api/stats`). |
| **UC07** | Giám sát Sinh thái & Định giá ESV | Người dùng | Bật lớp bản đồ Canvas 60 FPS (`EHI` theo năm / `Điểm nóng suy giảm`), xem diễn biến NDVI/EHI, định giá ESV theo 2 bộ hệ số Costanza (1997 & 2014) và bảng kiểm định độ nhạy `CS` (`/api/ecology`). |
| **UC08** | Phân tích không gian AOI & Mặt cắt 3D | Người dùng | Chấm bán kính (1–10 km), vẽ đa giác hoặc tải file `.geojson` để cắt 6 bảng PostGIS (`ST_Intersects`, `/api/spatial/aoi`); kẻ tuyến để dựng **Khối cắt lát 3D** chồng DEM + nhà 3D + NDVI (`ST_LineInterpolatePoint`, `/api/spatial/profile`). |
| **UC09** | Xuất CSV & Báo cáo PDF A4 | Người dùng | Tải file `.csv` cho Excel hoặc tạo tự động báo cáo phân tích chuẩn khổ giấy A4 có biểu trưng tỉnh Đồng Nai để in/lưu PDF. |
| **UC10** | Tiền xử lý & Học máy GEE | Quản trị GIS | Lọc mây Sentinel-2, tính chỉ số phổ, huấn luyện & so sánh RF/SVM/CART trên GEE, xuất GeoTIFF 10 m & lưới 1 km. |
| **UC11** | Nạp CSDL PostGIS Cloud | Quản trị GIS | Chạy script SQL & Node.js nạp 14 bảng + 4 View + chỉ mục GiST lên PostgreSQL/PostGIS (Local & Neon Cloud). |
| **UC12** | Xuất bản GeoServer Cloud | Quản trị GIS | Đóng gói Docker (`geoserver/Dockerfile`), tạo kim tự tháp ảnh (`gdal_translate` + `gdaladdo`), tự động xuất bản 13 lớp + 8 style SLD lên Railway HTTPS. |

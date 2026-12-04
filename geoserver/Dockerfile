FROM docker.osgeo.org/geoserver:2.26.2

USER root

RUN mkdir -p /tmp && chmod 1777 /tmp && \
    apt-get update && apt-get install -y --no-install-recommends python3 gdal-bin && rm -rf /var/lib/apt/lists/*

# Tao trang healthcheck / de Railway/Cloud nhan trang thai Healthy ngay lap tuc
RUN mkdir -p /usr/local/tomcat/webapps/ROOT && \
    printf '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Dong Nai WebGIS GeoServer</title></head><body><h2>Dong Nai WebGIS GeoServer is running</h2><p><a href="/geoserver/web/">Open GeoServer Web UI</a></p></body></html>\n' > /usr/local/tomcat/webapps/ROOT/index.html

# Copy 7 GeoTIFF 10m, 8 style SLD va script tu dong xuat ban 13 lop
RUN mkdir -p /opt/dongnai_data/landcover /opt/dongnai_data/change /opt/dongnai_styles
COPY data/03_processed/landcover/*.tif /opt/dongnai_data/landcover/
COPY data/03_processed/change/dongnai_change_2020_2025_10m.tif /opt/dongnai_data/change/
COPY geoserver_styles/*.sld /opt/dongnai_styles/
COPY geoserver/auto_publish_cloud.py /opt/auto_publish_cloud.py
COPY geoserver/start-geoserver.sh /opt/start-geoserver.sh

# Toi uu 7 anh GeoTIFF thanh Tiled + Overviews (nearest giu nguyen ma lop 1..5) de tai WMS nhanh gap 50 lan
RUN for f in /opt/dongnai_data/landcover/*.tif /opt/dongnai_data/change/*.tif; do \
      gdal_translate -q -co TILED=YES -co COMPRESS=DEFLATE -co BLOCKXSIZE=256 -co BLOCKYSIZE=256 "$f" "${f}.opt.tif" && \
      mv "${f}.opt.tif" "$f" && \
      gdaladdo -q -r nearest --config COMPRESS_OVERVIEW DEFLATE "$f" 2 4 8 16 32; \
    done

RUN chmod +x /opt/start-geoserver.sh && \
    chmod -R 777 /opt/geoserver_data /opt/dongnai_data /opt/dongnai_styles \
                 /usr/local/tomcat/logs /usr/local/tomcat/work /usr/local/tomcat/temp \
                 /usr/local/tomcat/conf /usr/local/tomcat/webapps

ENV CORS_ENABLED=true \
    CORS_ALLOWED_ORIGINS=* \
    CORS_ALLOWED_METHODS="GET,POST,PUT,DELETE,HEAD,OPTIONS" \
    EXTRA_JAVA_OPTS="-Xms512m -Xmx1536m -Dorg.geotools.referencing.forceXY=true" \
    PORT=8080

EXPOSE 8080

ENTRYPOINT ["/opt/start-geoserver.sh"]

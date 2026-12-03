<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc">
  <NamedLayer>
    <Name>dongnai_osm_lakes</Name>
    <UserStyle>
      <Title>Hồ chứa &amp; mặt nước lớn Đồng Nai (OSM tham khảo)</Title>
      <FeatureTypeStyle>
        <Rule>
          <Title>Hồ &amp; mặt nước</Title>
          <PolygonSymbolizer>
            <Fill>
              <CssParameter name="fill">#0EA5E9</CssParameter>
              <CssParameter name="fill-opacity">0.32</CssParameter>
            </Fill>
            <Stroke>
              <CssParameter name="stroke">#0369A1</CssParameter>
              <CssParameter name="stroke-width">1.1</CssParameter>
              <CssParameter name="stroke-opacity">0.9</CssParameter>
            </Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
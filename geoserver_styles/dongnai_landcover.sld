<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <NamedLayer>
    <Name>dongnai_landcover</Name>
    <UserStyle>
      <Title>Lớp phủ đất tỉnh Đồng Nai (5 nhóm lớp)</Title>
      <FeatureTypeStyle>
        <Rule>
          <RasterSymbolizer>
            <Opacity>1.0</Opacity>
            <ColorMap type="values">
              <ColorMapEntry color="#000000" quantity="0" opacity="0.0" label="NoData"/>
              <ColorMapEntry color="#E53935" quantity="1" opacity="1.0" label="Đất xây dựng/đô thị"/>
              <ColorMapEntry color="#FBC02D" quantity="2" opacity="1.0" label="Đất nông nghiệp"/>
              <ColorMapEntry color="#2E7D32" quantity="3" opacity="1.0" label="Rừng/cây lâu năm"/>
              <ColorMapEntry color="#1E88E5" quantity="4" opacity="1.0" label="Mặt nước"/>
              <ColorMapEntry color="#A1887F" quantity="5" opacity="1.0" label="Đất trống/thảm phủ thấp"/>
            </ColorMap>
          </RasterSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
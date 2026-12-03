<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <NamedLayer>
    <Name>dongnai_change</Name>
    <UserStyle>
      <Title>Biến động lớp phủ Đồng Nai 2020-2025</Title>
      <FeatureTypeStyle>
        <Rule>
          <RasterSymbolizer>
            <Opacity>1.0</Opacity>
            <ColorMap type="values">
              <ColorMapEntry color="#000000" quantity="0" opacity="0.0" label="NoData"/>
              <ColorMapEntry color="#ECEFF1" quantity="1" opacity="0.25" label="Ổn định (Không đổi)"/>
              <ColorMapEntry color="#D32F2F" quantity="2" opacity="0.95" label="Đô thị hóa mới"/>
              <ColorMapEntry color="#F57C00" quantity="3" opacity="0.90" label="Suy giảm rừng/cây lâu năm"/>
              <ColorMapEntry color="#FDD835" quantity="4" opacity="0.65" label="Biến động khác"/>
              <ColorMapEntry color="#2E7D32" quantity="5" opacity="0.85" label="Phục hồi rừng/cây lâu năm"/>
            </ColorMap>
          </RasterSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
-- =========================================================================
-- BUOC 7: GO BO PHAN HE SINH THAI (EHI / ESV) KHOI CSDL POSTGIS
-- Giu lai dung 13 bang vat ly cot loi, 11 rang buoc FOREIGN KEY va 2 View
-- (v_districts_summary, v_urban_3d_by_district) phuc vu giam sat bien dong dat.
-- =========================================================================

DROP VIEW IF EXISTS public.v_esv_annual CASCADE;
DROP VIEW IF EXISTS public.v_ecology_by_district CASCADE;
DROP TABLE IF EXISTS public.esv_coefficients CASCADE;
DROP TABLE IF EXISTS public.ecology_grid_1km CASCADE;

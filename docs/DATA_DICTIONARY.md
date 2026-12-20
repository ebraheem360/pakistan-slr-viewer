# Data dictionary

All levels are metres above present high tide (MHHW at Karachi). `NULL` or `99` in `first_flood_level` means not flooded at any mapped level.

## PostGIS, schema `slr`

| Table | Columns |
|---|---|
| `run_info` | `key`, `value`: data mode (real or synthetic), DEM, levels, vertical reference |
| `aoi` | `id`, `name`, `geom` Polygon 4326 |
| `admin_units` | `unit_id` (0 = whole study area, last = outside mapped units), `name`, `source_id`, `geom` MultiPolygon 4326 |
| `scenarios` | `ssp`, `confidence` (medium or low), `year`, `low`, `median`, `high` (17th, 50th, 83rd percentile, m above 1995 to 2014), `level_low`, `level_m`, `level_high` (nearest mapped level), `source` |
| `inundation` | `id`, `level_m` (0 to 5 in 0.5 steps), `class` (`flooded`, `low_unconnected`), `geom` Polygon 4326. Patches under 4 cells are merged away. Includes tidal flats. |
| `exposure_stats` | `level_m` (0 to 5 in 0.1 steps), `unit_id`, `metric`, `value`, `value_low` (p of 0.8 or more), `value_high` (p of 0.2 or more), `total` |
| `buildings` | `id`, `source_id`, `source`, `area_m2`, `unit_id`, `first_flood_level`, `geom` MultiPolygon 4326 |
| `facilities` | `id`, `osm_id`, `type`, `name`, `unit_id`, `first_flood_level`, `geom` Point 4326 |
| `roads` | `id`, `osm_id`, `highway`, `name`, `first_flood_level`, `geom` LineString 4326 |
| `rasters` | `name`, `path`, `description` of every Cloud Optimized GeoTIFF |
| `scenario_exposure` (view) | scenario and year joined to exposure at the median level |

`metric` values: `population`, `buildings`, `facilities`, `facilities_<type>`, `roads_km`, `area_km2` (land, without water classes), `low_unconnected_km2`, `landcover_<code>_km2` (ESA WorldCover codes: 10 tree, 20 shrub, 30 grass, 40 cropland, 50 built-up, 60 bare, 80 tidal flats and inland water, 90 wetland, 95 mangrove).

## Rasters, `data/pakistan/processed` (30 m, Lambert equal-area, lat 24.8, lon 65.1, WGS 84)

| File | Meaning |
|---|---|
| `elevation_above_high_tide.tif` | metres, float, nodata -9999 |
| `elevation_cm.tif` | the same in whole centimetres, rounded up |
| `connection_level_cm.tif` | lowest level joined to the sea, cm; -32768 = present sea, 32767 = not reached by 11 m |
| `vertical_sigma.tif` | 1-sigma vertical error, m |
| `landcover.tif` | WorldCover class |
| `population_30m.tif` | people per cell |
| `inundation/inundation_X.Xm.tif` | 0 dry, 1 flooded, 2 low-lying not connected, 3 sea |
| `confidence/confidence_X.Xm.tif` | 1 likely flooded, 2 uncertain, 3 likely dry, 4 sea |
| `exposure_stats.csv` | same content as the table, for Excel or ArcGIS Pro |
| `tidal_calibrated.tif` | 1 where the DEM was corrected from satellite water history |
| `unit.tif` | tehsil number |
| `calibration.json`, `calibration_blocks.csv` | accuracy before and after, and the local correction in each 2 km block |
| `crosscheck.json` | comparison with the DeltaDTM run |
| `study.tif` | 1 in the coastal tehsils or present sea: exactly what the web map colours |
| `unmeasured.tif` | 1 where the elevation model has no measured height |
| `admin_full.parquet` | study tehsils, whole, with population and the share mapped |
| `agreement.csv`, `agreement.json` | map pixels against tables, by class, tehsil and level |
| `checks.csv` | results of the sanity checks |

## Web files, `site/data`

`flood.pmtiles` (numeric PNG tiles: R ground height, G connection level, B sigma; formula in `slr/tiles.py`), `population.pmtiles`, `buildings.pmtiles`, `roads.pmtiles`, `photo.pmtiles` (Sentinel-2), `facilities.geojson`, `admin.geojson` (study tehsils), `nation`, `province`, `district`, `tehsil` (supplied boundaries), `dim.geojson` (Pakistan outside the study tehsils), `places.geojson`, `stats.json`, `scenarios.json`, `manifest.json`.

### Pixel format of `flood.pmtiles`

| Channel | Meaning |
|---|---|
| Red | ground height above present high tide = value x 0.05 - 3 m |
| Green | connection level = value x 0.05 m; 254 = present sea, 255 = not reached |
| Blue, lower 7 bits | vertical error = value x 0.03 m |
| Blue, top bit | 1 = tidal flat, creek or lake, kept apart from land |
| Alpha | 0 = outside the study area |

Statistics also hold `depth_1_km2` to `depth_4_km2`: flooded land up to 0.5 m, 0.5 to 1 m, 1 to 2 m and over 2 m deep. They add up to `area_km2`.

# Methodology note

Screening-level only. Use it to compare places and levels, not for design, navigation, planning permission or evacuation.

## 1. Water levels and the tidal reference

Levels run from 0 to 5 m above **present high tide** in 0.1 m steps. The brief suggested 0.5 m. That is too coarse for the scenarios: the AR6 medians for Karachi span only 0.30 to 0.72 m in 2100 across the five SSPs, so 0.5 m steps would put nearly all of them on one map. The finer step separates scenarios. It does not make the elevation data more accurate.

Zero is mean higher high water (MHHW) at Karachi, the same idea as NOAA's viewer:

| Datum, UHSLC station 147, 2007 to 2020 | m above station datum |
|---|---|
| Mean higher high water | 2.896 |
| Mean sea level | 1.849 |
| **High tide above mean sea level** | **1.047** |

`height above high tide = DEM - (1.047 + mdt_offset_m)`

Two assumptions sit in that line.

- **One tide level for the whole coast.** Pakistan has no VDatum, and Karachi is the only gauge used. Tidal range differs along the Makran coast and in the delta creeks, and this model ignores that. The 0.30 m term in section 6 is the allowance for it.
- **Mean sea level equals the EGM2008 geoid (`mdt_offset_m: 0`).** It does not. Seeger and Minderhoud (2026) found measured coastal sea level about 0.3 m above geoid-based values on average worldwide. I did not find a verified value for Karachi, so the offset is left at 0 and stated here. If the sea stands above the geoid here too, **flooding is understated**. Setting `mdt_offset_m: 0.3` is the same as moving the slider up by 0.3 m. On tidal ground the calibration in section 5 absorbs this offset, so the problem remains only on dry land.

## 2. Scenarios

Median and likely range (17th to 83rd percentile) of total relative sea level change at Karachi (PSMSL 204), from the NASA Sea Level Projection Tool for IPCC AR6, relative to 1995 to 2014. Each value is rounded to the nearest 0.1 m, half up. The tide epoch (2007 to 2020) is centred about nine years after the AR6 baseline, so levels overstate the remaining rise by a few centimetres. That is far below the elevation error and is not corrected.

AR6 includes a vertical land motion term at the Karachi gauge (0.03 m by 2100). It does not represent compaction in the Indus Delta.

## 3. Elevation model

| DEM | Built on | Global error below 10 m: MAE / RMSE | Same, mangroves | Licence |
|---|---|---|---|---|
| Copernicus GLO-30 | surface model | 2.10 / 4.11 m | 4.07 / 5.81 m | free |
| **FABDEM V1-2 (used)** | GLO-30, trees and buildings removed | 1.05 / 1.96 m | 1.89 / 2.60 m | CC BY-NC-SA, non-commercial |
| DeltaDTM (recommended upgrade) | GLO-30, corrected with ICESat-2 and GEDI lidar | 0.45 / 0.74 m | 0.48 / 0.73 m | CC BY 4.0 |

Source: Pronk et al. (2024), Table 6.

FABDEM was chosen by the project owner. DeltaDTM has lower published errors in every class and a licence that allows commercial use, so it is used here as a second opinion (section 6). To make it the main model, set `dem.source: deltadtm` and rerun `fetch` onwards; the tiles for this coast belong in `data/deltadtm`.

DEM voids over water are set to mean sea level. FABDEM also stores exactly 0.0 m over wide plates where the radar saw water on the day. Where such a plate is larger than 1 km2, is mapped as land and is wet less than half the time, the height was never measured (83 km2, mostly beside the Rann of Kutch). It is filled from the ground around it and given an error of 3.6 m, so the confidence map shows it as uncertain at every level projected for this century.

## 4. Connected bathtub model

A cell floods at level L if it is at or below L **and** joined to the sea through an unbroken chain of such cells, using 8 neighbours. Low cells without that link are shown in green.

Rather than one flood fill per level, the model solves once for each cell's *connection level*: the lowest water level that reaches it from the sea. It uses a priority flood. Flooding at L is then simply `connection level <= L`. The unit tests and `slr check` compare this with an independent flood fill and require identical cells.

The sea is the WorldCover or JRC (at least 90% occurrence) water body joined to a point offshore and not above high tide. That last condition stops the sea from climbing the Indus.

Cells classed as water by WorldCover but standing above high tide in the DEM are mostly tidal flats. They are mapped like any other cell but reported separately as "Tidal flats and inland water", not counted as flooded land. The web map draws them in their own colour.

## 5. Correcting the DEM on tidal ground

**The problem.** In the uncorrected DEM only 5% of mangroves lie below present high tide. That is impossible: mangroves are flooded by ordinary tides. The DEM, the sea surface offset, or both are wrong there by more than a metre. One strip of the delta (67.77 to 68.03 E) is worse still, because of a satellite swath fault in the Copernicus source.

**The measurement.** Landsat has recorded since 1984 how often each pixel is water (JRC Global Surface Water). On a tidal flat, that share is the share of time the tide stands above the ground. Ground that is wet half the time therefore lies near mean sea level. With the spread of water levels at Karachi (standard deviation about 0.70 m):

`expected height above mean sea level = -0.70 x normal quantile(share of time wet)`

The DEM is compared with this height on flats that were wet 25 to 75% of the time, showed no erosion or accretion since 1984, and lie within 2 km of the sea. The median difference in each 2 km block is the local error. It is subtracted from tidal ground only: cells wet at least 5% of the time, mangroves, herbaceous wetland and tidal flats, within 5 km of the sea and 10 km of a block.

**The test.** Whole 10 km squares were hidden and predicted from the others.

| 1,018,218 cells | Before | After, hidden squares |
|---|---|---|
| Median error | +1.35 m | -0.01 m |
| RMSE | 1.46 m | 0.36 m |

This is error against the satellite water heights, not against a ground survey. A check that took no part in the fit: 94% of mangroves now stand between mean sea level and the highest tide, with a median 0.45 m above mean sea level.

**Why dry land is left alone.** At Jinnah Airport the published heights of four runway ends are 0.3 to 0.8 m *above* FABDEM, so the +1.35 m error does not carry over to dry land. One good airport is weak evidence. The other airports on the coast publish only a single field height or inconsistent values, so they could not be used. A DGPS profile across the delta margin would settle this.

**Limits of the method.**

- Landsat passes at about the same local time each day, so it does not sample all tides evenly, and it can read wet mud as water. The 0.30 m reference term covers this by judgement, not by measurement.
- The tide spread is Karachi's, used everywhere.
- The correction stops at the inland edge of tidal ground. A small artificial step can exist there.

## 6. Mapping confidence and the second elevation model

Follows NOAA's 80% rule. For each cell:

`p(flooded at L) = Phi((L - connection level) / sigma)`

| p | Class |
|---|---|
| 0.8 or more | Likely flooded |
| 0.2 to 0.8 | Uncertain |
| 0.2 or less | Likely dry |

| Ground | sigma |
|---|---|
| Corrected tidal flats | 0.47 m = hidden-square RMSE 0.36 with reference doubt 0.30 |
| Corrected mangroves | 0.56 m, adds 0.30 because the mudflat offset is applied under trees |
| All other ground | published FABDEM RMSE for the land cover class (cropland 0.63, wetland 0.82, built-up 1.04, grass, shrub and bare 1.14, trees 3.29 m) combined with 0.30 m for tide and sea surface offset |

Pronk et al. have no class for bare ground or shrub. Grassland is used as the nearest open ground.

**Second elevation model.** The complete model, calibration included, was run again on DeltaDTM v1.1:

| Level | Likely flooded cells that also flood on DeltaDTM | Likely dry cells that also stay dry | Overlap of the flooded areas | People, FABDEM | People, DeltaDTM |
|---|---|---|---|---|---|
| 0.0 m | 98.8% | 99.9% | 86% | 45,118 | 35,288 |
| 0.5 m | 99.7% | 99.9% | 88% | 71,951 | 57,354 |
| 1.0 m | 99.7% | 99.8% | 86% | 139,212 | 145,494 |
| 2.0 m | 99.9% | 99.8% | 87% | 763,360 | 704,065 |
| 3.0 m | 99.9% | 99.8% | 92% | 1,890,159 | 2,295,047 |

263 km2 where one of the models has no measured height is left out of this comparison. The overlap is the shared area divided by the combined area. People on water cells are left out.

On low dry land (below 10 m, 19 million cells) FABDEM is 0.17 m higher than DeltaDTM in the middle case. Two thirds of cells lie within 0.23 m of that, and the RMSE of the difference is 0.52 m. That is smaller than the error assumed for dry land here (0.7 to 1.2 m on open ground), so the confidence classes are cautious rather than optimistic. It is agreement between two models, not a ground test.

The two models share their radar source (Copernicus), so agreement is supporting evidence, not proof. Before calibration DeltaDTM reads 1.29 m high on the same tidal flats, close to FABDEM's 1.35 m. That points to a shared cause: the radar source, the sea surface offset, or the water-frequency method itself.

**What this means.** The likely classes are robust. The uncertain zone is the inland edge of the delta, the Badin lowland and other low farmland. There the map cannot decide and a survey is needed.

Simplifications: errors are treated as unbiased, normal and independent from cell to cell, and a cell's own sigma stands in for the sigma of the barrier in front of it.

## 7. Exposure

Computed for every 0.1 m level and unit, with three values: the best estimate, a low value (only cells with p of 0.8 or more) and a high value (p of 0.2 or more).

The study area is the 36 tehsils, from the boundary file supplied by the project owner, that can flood at 5 m (p of 0.2 or more, at least 0.1 km2). 7 of them run past the study box and are mapped only inside it: Gishekore (76%), Jhal Jhao (35%), Lakhra (88%), Uthal (67%), Jhudo (45%), Diplo (28%), Kaloi (31%). Their population totals cover the whole tehsil; other totals cover the mapped part. At 5 m the water also reaches the eastern edge of the box (69.35 E) in the Rann of Kutch, so the area at the highest levels is slightly low there.

The supplied boundary file is simplified and leaves out islands and flats: 919 km2 of shore, most of it tidal, lies within 1 km outside the polygons. It is given to the nearest tehsil so that no exposed ground is lost. The boundaries are drawn as supplied.

**One definition for map and tables.** The web tiles and the statistics use the same classes and the same rounding (5 cm in height, 0.03 m in error). `slr/agreement.py` measures the coloured pixels of the finished site, class by class and tehsil by tehsil, and compares them with the tables. The largest gap in any whole-coast class is 0.22%.

- **Population:** each 100 m WorldPop cell is shared equally among its 30 m cells of firm land, so totals are kept. The figure is residents in 2026, not a projection.
- **Buildings:** each footprint takes the lowest connection level under its corners and centre. This is its `first_flood_level`.
- **Roads:** cut into pieces of at most 30 m, each using the level at its midpoint.
- **Facilities:** one point each. OpenStreetMap coverage is uneven, so a low count may mean little mapping, not few facilities.
- **Land cover:** area of each WorldCover class, 2021.

## 8. What is left out

- Storm surge, waves and cyclones, which cause most real coastal disasters here.
- River and rain flooding, and groundwater rising from below.
- Sea walls, bunds and drains narrower than the 30 m grid. Protected land may look exposed, and drained land may look safe.
- Erosion, sediment supply, and subsidence beyond the AR6 gauge term.
- Growth in population or buildings.
- Flow: a bathtub fills instantly and without friction, so it overstates how far a short high tide travels inland.

## 9. Design choices

| Choice | Reason |
|---|---|
| Static tiles and JSON (option A) | No server to run or secure, works offline, hosts anywhere. PostGIS stays the analysis store. |
| One numeric tile set, coloured in the browser | Serves every slider position with a few megabytes, in place of 51 tile sets |
| Google Open Buildings v3, confidence 0.7 or more | Stable file addresses and good coverage in South Asia. Overture is an option in the config. |
| Tehsil file supplied by the project owner | Asked for by the owner. The config can also use OpenStreetMap or geoBoundaries. |
| Sentinel-2 mosaic in the package | Clearest November to February scenes, so satellite imagery also works offline |
| 30 m grid, Lambert equal-area centred on the coast | Native DEM resolution and true areas. One UTM zone would distort the west by over 1% |
| LZW compression | DEFLATE writing crashed with the GDAL build tested |

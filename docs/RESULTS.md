# Results, whole coast of Pakistan

Best estimate, with the range from likely (p of 0.8) to possible (p of 0.2) in brackets. Levels are above present high tide. The first row is land and people already below today's high tide, so the added effect of a rise is the difference from that row. Tidal flats, creeks and lakes are not counted as land.

| Level | People | Buildings | Land, km2 | Roads, km | Facilities |
|---|---|---|---|---|---|
| 0.0 m | 50,300 (34,200 to 167,100) | 13,900 (10,400 to 38,300) | 1,741 (1,069 to 2,555) | 132 (95 to 377) | 14 (13 to 21) |
| 0.3 m | 66,100 (43,000 to 240,500) | 17,500 (12,300 to 54,000) | 1,941 (1,447 to 2,984) | 154 (119 to 554) | 15 (14 to 29) |
| 0.5 m | 77,700 (49,600 to 302,000) | 20,500 (13,200 to 66,200) | 2,064 (1,564 to 3,288) | 174 (131 to 745) | 16 (14 to 29) |
| 0.7 m | 95,800 (55,800 to 384,600) | 24,800 (13,900 to 80,500) | 2,227 (1,653 to 3,598) | 203 (140 to 960) | 16 (15 to 51) |
| 1.0 m | 145,100 (63,400 to 569,000) | 34,800 (15,100 to 108,700) | 2,634 (1,757 to 4,214) | 317 (152 to 1,335) | 22 (15 to 78) |
| 1.5 m | 299,200 (87,600 to 1,233,600) | 62,500 (22,000 to 176,100) | 3,422 (2,027 to 5,296) | 740 (193 to 2,360) | 44 (16 to 161) |
| 2.0 m | 770,100 (163,900 to 1,803,600) | 115,500 (37,800 to 245,900) | 4,518 (2,656 to 6,289) | 1,577 (397 to 3,282) | 112 (23 to 230) |
| 3.0 m | 1,898,900 (831,300 to 2,777,500) | 252,500 (123,800 to 390,000) | 6,637 (4,754 to 8,210) | 3,446 (1,726 to 5,200) | 242 (117 to 333) |
| 5.0 m | 3,669,200 (2,919,300 to 4,457,800) | 530,500 (404,400 to 675,100) | 10,456 (8,858 to 12,072) | 7,453 (5,551 to 9,520) | 414 (348 to 530) |

AR6 medians for Karachi in 2100: SSP1-2.6 0.36 m, SSP2-4.5 0.48 m, SSP5-8.5 0.72 m.

## Most exposed tehsils at 1.0 m

| Tehsil | District | People | Share of residents |
|---|---|---|---|
| Bin Qasim Town | Malir Karachi | 40,700 (17,100 to 87,700) | 2.2% |
| Liyari Town | South Karachi | 39,600 (22,900 to 111,400) | 3.9% |
| Kemari Town | South Karachi | 24,700 (8,500 to 49,500) | 7.2% |
| Saddar Town | South Karachi | 8,000 (4,000 to 107,800) | 0.4% |
| Korangi Town | Korangi Karachi | 8,000 (700 to 49,600) | 0.6% |
| Gwadar | Gwadar | 4,800 (2,300 to 15,000) | 2.8% |
| Mirpur Sakro | Thatta | 4,100 (3,600 to 39,000) | 1.0% |
| Keti Bunder | Thatta | 3,400 (1,700 to 38,600) | 5.0% |
| Sonmiani | Lasbela | 3,200 (100 to 4,600) | 4.2% |
| Ghorabari | Thatta | 2,800 (300 to 33,700) | 1.3% |
| Kharo Chan | Sujawal | 1,500 (100 to 7,900) | 12.3% |
| Ormara | Gwadar | 1,200 (500 to 2,400) | 3.8% |

## Checks

23 of 23 passed.

- Pass: Depth classes add up to the flooded land, in every tehsil and at every level (largest gap 2e-09 km2)
- Pass: Exposure never falls as the level rises (smallest step 0)
- Pass: Flooded area grows with level (1741 km2 at 0 m, 10456 km2 at the top level)
- Pass: Flooded cells at 0.0 m are exactly those joined to the sea (6918043 cells, independent flood fill)
- Pass: Flooded cells at 0.5 m are exactly those joined to the sea (7349336 cells, independent flood fill)
- Pass: Flooded cells at 1.0 m are exactly those joined to the sea (8078542 cells, independent flood fill)
- Pass: Flooded cells at 2.0 m are exactly those joined to the sea (10288672 cells, independent flood fill)
- Pass: Flooded cells at 5.0 m are exactly those joined to the sea (17127137 cells, independent flood fill)
- Pass: No people lost or gained in resampling (14,995,041)
- Pass: Population matches WorldPop inside the same tehsils (14,995,041 against 14,794,392)
- Pass: Every exposure layer has data (population 15,389,740, buildings 2,212,070, facilities 2,019, roads_km 27,754)
- Pass: Units add up to the study area
- Pass: Low estimate <= best <= high estimate
- Pass: Scenario levels are within the mapped range (highest 1.6 m)
- Pass: DEM error on tidal ground is under 0.5 m in areas hidden from the calibration (RMSE 1.46 m before, 0.36 m after, 1,018,218 cells)
- Pass: Mangroves, not used in the calibration, sit between mean sea level and highest tide (94%, median 0.45 m above mean sea level)
- Pass: Consistency: ground Landsat saw under water at least half the time is wet at high tide in the model (99.2% of 1,636 km2)
- Pass: A second elevation model (DeltaDTM) agrees with the likely classes (likely flooded 98.8%, likely dry 99.8%, worst level)
- Pass: The coloured map pixels add up to the figures in the tables (largest gap 0.22%, nine classes at five levels)
- Pass: Keti Bandar exposed by 3.0 m (100% of a 600 m window is wet)
- Pass: Karachi (Saddar) dry at 2.0 m (0% of a 600 m window is wet)
- Pass: Kirthar foothills dry at 5.0 m (0% of a 600 m window is wet)
- Pass: Gwadar town dry at 1.0 m (14% of a 600 m window is wet)

One earlier place check was removed: a point meant to lie on the Jiwani mudflats turned out to be on bare ground.

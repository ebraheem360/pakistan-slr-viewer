# Citations

**Elevation**
- Hawker, L., Uhe, P., Paulo, L., Sosa, J., Savage, J., Sampson, C., Neal, J. (2022). A 30 m global map of elevation with forests and buildings removed. *Environmental Research Letters* 17, 024016. https://doi.org/10.1088/1748-9326/ac4d4f. Data: FABDEM V1-2, https://data.bris.ac.uk/data/dataset/s5hqmjcdj8yo2ibzi9b4ew3sn (CC BY-NC-SA 4.0).
- European Space Agency. Copernicus DEM GLO-30. Source of both models below.
- Pronk, M. et al. (2024). DeltaDTM: a global coastal digital terrain model. *Scientific Data* 11, 273. https://doi.org/10.1038/s41597-024-03091-9. Source of the vertical errors. Data, used as second elevation model: DeltaDTM v1.1, https://doi.org/10.4121/21997565 (CC BY 4.0).

**Sea level and tides**
- Fox-Kemper, B. et al. (2021). Ocean, cryosphere and sea level change. IPCC AR6 WGI, Chapter 9.
- Garner, G. G. et al. (2021). IPCC AR6 Sea Level Projections. NASA Sea Level Projection Tool: https://sealevel.nasa.gov/ipcc-ar6-sea-level-projection-tool?psmsl_id=204 (CC BY 4.0, read 19 December 2026).
- University of Hawaii Sea Level Center. Station 147 Karachi, tidal datums 2007 to 2020. https://uhslc.soest.hawaii.edu/stations/?stn=147#datums (read 19 December 2026).
- Seeger, K. and Minderhoud, P. S. J. (2026). Sea level much higher than assumed in most coastal hazard assessments. *Nature*. The 0.3 m average was read from the press release: https://www.natureasia.com/en/info/press-releases/detail/9256.

**Water, land cover, people, buildings, infrastructure**
- Zanaga, D. et al. (2022). ESA WorldCover 10 m 2021 v200. https://doi.org/10.5281/zenodo.7254221 (CC BY 4.0).
- Pekel, J.-F., Cottam, A., Gorelick, N., Belward, A. S. (2016). High-resolution mapping of global surface water and its long-term changes. *Nature* 540, 418-422. Occurrence and change layers, 1984 to 2021.
- WorldPop, University of Southampton. Global 2015-2030 population, release R2025A, Pakistan 2026, constrained, 100 m. https://data.worldpop.org (CC BY 4.0).
- Sirko, W. et al. (2021). Continental-scale building detection from high resolution satellite imagery. arXiv:2107.12283. Google Open Buildings v3 (CC BY 4.0 / ODbL).
- OpenStreetMap contributors. Roads, facilities and place names, via the Overpass API, December 2026 (ODbL).

- Tehsil boundaries of Pakistan: file supplied by the project owner (`Pakistan_Tehsils_Boundary.shp`). Its original source is not stated in the file; add it before publishing.
- Contains modified Copernicus Sentinel-2 data (2022 to 2024), from the public Google Cloud copy. Detailed satellite background: Esri World Imagery, loaded live and not stored.
- OurAirports. Runway end heights, Jinnah International Airport (public domain).

**Method**
- NOAA Office for Coastal Management. Sea Level Rise Viewer, https://coast.noaa.gov/slr, and Mapping Confidence, https://www.fisheries.noaa.gov/inport/item/48107.
- Barnes, R., Lehman, C., Mulla, D. (2014). Priority-flood: an optimal depression-filling and watershed-labeling algorithm. *Computers & Geosciences* 62, 117-127.

**Background on this coast**
- Weeks, J. et al. (2023). Sea-level rise in Pakistan: recommendations for strengthening evidence-based coastal decision-making. *Hydrology* 10(11), 205. https://doi.org/10.3390/hydrology10110205
- Assessing the impact of sea level rise on the Indus delta in Pakistan: a comprehensive analysis of flooded areas and future vulnerabilities (2024). *Heliyon* 10(12), e33120. https://doi.org/10.1016/j.heliyon.2024.e33120. A closely related earlier study: GIS bathtub model with AR6 scenarios. I read its abstract only, and did not compare results.

**Software**
- MapLibre GL JS (BSD-3), PMTiles (BSD-3), Public Sans (OFL), GDAL, Rasterio, GeoPandas, PostGIS, Numba.

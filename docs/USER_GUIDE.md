# User guide

Open the viewer with `START_VIEWER.bat` (Windows) or `python slr/serve.py site`.

## The screen

| Part | Use |
|---|---|
| Search box | Type a town, tehsil or facility, or a position such as `24.86, 67.01` |
| Water gauge | Drag from 0 (present high tide) to 5 m, or press Play |
| Sea Level Rise | Depth of water at the chosen level, with whole-coast totals |
| Local Scenarios | Choose a year or an IPCC scenario. The gauge moves to the matching level |
| Mapping Confidence | Blue is likely flooded, orange is uncertain, grey is likely dry |
| People and Assets | Pick a tehsil. Click a row to chart it. Click a ranked tehsil to go there |
| Live Conditions | Waves, wind, cyclones and sea temperature. Needs internet |
| Methods and Checks | How the model was tested and what it cannot tell you |
| Map | Satellite (detailed or offline), streets, light grey or plain |
| Layers | Switch layers and change the water opacity. Buildings appear from zoom 13 |
| Compare | Drag the white line: present high tide on the left, your level on the right |
| Share | Copies a link that opens the same view |
| Export | A4 map at 300 dpi with north arrow, scale bar, legend, coordinates and sources |

Click anywhere on the map for ground height, the level that first floods it, and the tehsil's exposure.

## Reading it correctly

- Quote a range, not only the best estimate. The range is written under every figure.
- Many of the people counted at 0 m live on land already below today's high tide, such as reclaimed or defended ground. Subtract that row to get the effect of a rise.
- Green land is low but has no path to the sea in the 30 m grid. A drain or broken bund could connect it.
- An orange area needs a field survey, not a decision.

## Daily cyclone file

The viewer reads GDACS directly. If your network blocks that, run `python -m slr live` once a day to save a copy for the Live tab. The viewer ignores a copy older than 36 hours.

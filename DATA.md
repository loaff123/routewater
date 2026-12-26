# Data and attribution

City of Melbourne, [Drinking fountains](https://data.melbourne.vic.gov.au/explore/dataset/drinking-fountains/) and [Self Guided Walks](https://data.melbourne.vic.gov.au/explore/dataset/self-guided-walks/). Both catalogues specify [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The city does not endorse this analysis. These are directory entries and geometries, with no operational-status guarantee.

Exports retrieved 26 December 2026 UTC. The first file supplied 338 point coordinates and asset IDs. The second supplied three separate Fitzroy Gardens LineStrings with at least 500 coordinates out of 34 city features. Section letters follow decreasing vertex count. All other fields were removed. No simplification, gap filling or snapping. Distances and rankings are computed here. Retain credit and indicate further changes when reusing this material.

| GeoJSON export | SHA-256 |
| --- | --- |
| [drinking-fountains](https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/drinking-fountains/exports/geojson) | a5460469ad6528f3a53b16d73b3064169e6a154f606290ca0062643065c7bc32 |
| [self-guided-walks](https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/self-guided-walks/exports/geojson) | 392be4c63d45f95b6e64642d96557e59f0bc17c84b94f8d263bdf2d6aba9000f |

To check a new snapshot, save these exports as drinking-fountains.json and self-guided-walks.json in a separate directory. Run `node tests/extract.cjs DIRECTORY > candidate.json` and compare with the bundled melbourne.json. An updated feed may produce different files. The tests target the bundled snapshot.

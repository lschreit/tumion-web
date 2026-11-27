# TUMION
 
**TUMION** is a web-based visualization platform for ionospheric products developed at the **Deutsches Geodätisches Forschungsinstitut der Technischen Universität München (DGFI-TUM)**.
 
The current prototype provides interactive visualization of global ionospheric maps derived from IONEX products, including Vertical Total Electron Content (VTEC) and associated RMS information.
 
## Features
 
- Interactive visualization of global VTEC maps
- Visualization of corresponding RMS maps
- Time-dependent playback of ionospheric maps
- Time slider for direct epoch selection
- Previous/next epoch navigation
- User-defined fixed color scale
- Global coastline overlay
- Interactive longitude, latitude, and TEC value display
- Static deployment compatible with GitHub Pages
- Lightweight client-side implementation without a backend
 
## Ionospheric products
 
The current implementation supports global IONEX-derived products on a regular latitude-longitude grid.
 
The example dataset uses:
 
| Parameter | Value |
|---|---|
| Product | Vertical Total Electron Content (VTEC) |
| Unit | TECU |
| Temporal resolution | 10 min |
| Latitude range | -87.5° to +87.5° |
| Latitude resolution | 2.5° |
| Longitude range | -180° to +180° |
| Longitude resolution | 5° |
| Ionospheric shell height | 450 km |
 
The corresponding RMS maps can be displayed using the product selector.
 
> **Note:** The values shown in the web viewer are read from preprocessed JSON files. The original scientific products are stored in IONEX format and converted prior to publication.
 
## Repository structure
 
```text
tumion-web/
│
├── index.html
│
├── README.md
│
├── css/
│   └── style.css
│
├── js/
│   └── app.js
│
├── geo/
│   └── ne_110m_coastline.geojson
│
└── data/
    ├── header.json
    ├── index.json
    └── YYYY/
        └── DDD/
            ├── HHMM.json
            ├── HHMM.json
            └── ...
```
 
The `index.json` file provides the list of available epochs and links the web application to the corresponding map files.
 
Individual map files contain the VTEC and RMS grids for one epoch.
 
## Data processing
 
The basic processing chain is:
 
```text
IONEX
  │
  ▼
ionex_to_json.py
  │
  ├── header.json
  ├── index.json
  │
  └── epoch JSON files
          │
          ▼
     TUMION viewer
```
 
The conversion from IONEX to JSON is performed before deployment. The browser therefore does not need to parse the original IONEX files.
 
IONEX scaling factors are applied during conversion, so the values presented to the web application are already expressed in TECU.
 
## Running locally
 
Clone the repository:
 
```bash
git clone <repository-url>
cd tumion-web
```
 
Start a simple local HTTP server:
 
```bash
python3 -m http.server 8000
```
 
Then open:
 
```text
http://localhost:8000
```
 
A local HTTP server is recommended instead of opening `index.html` directly because the viewer loads JSON and GeoJSON resources using the browser `fetch()` API.
 
## GitHub Pages
 
The viewer is designed to run as a static GitHub Pages site.
 
No server-side processing or database is required.
 
For deployment:
 
1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Select **Deploy from a branch**.
4. Select the `main` branch.
5. Select `/ (root)` as the publishing directory.
6. Save the configuration.
 
The website will then be served directly from the repository.
 
## Visualization
 
TUMION uses Plotly.js for interactive visualization.
 
The VTEC map is represented as a two-dimensional latitude-longitude heatmap. Coastlines are rendered as a separate vector layer above the ionospheric grid.
 
The color scale can be fixed to a user-defined range. This is particularly important when comparing consecutive epochs: a fixed scale ensures that identical colors correspond to identical TEC values throughout an animation.
 
### Color scales
 
For VTEC visualization, a perceptually uniform sequential color scale such as **Viridis** is recommended.
 
Typical VTEC visualization ranges include:
 
```text
0–50 TECU
0–100 TECU
0–150 TECU
0–200 TECU
0–300 TECU
```
 
The appropriate range depends on ionospheric conditions and the scientific application.
 
RMS products use an independent scale because their numerical range is substantially smaller than the VTEC range.
 
## Coastline data
 
The coastline overlay contained in
 
```text
geo/ne_110m_coastline.geojson
```
 
is based on the **Natural Earth 1:110m coastline dataset**.
 
Natural Earth provides public-domain vector and raster map data for small-scale cartographic applications. The coastline data are used only as geographical context for the ionospheric maps.
 
**Map data credit:**
 
> Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com.
 
Source:
 
- Natural Earth: https://www.naturalearthdata.com/
- Natural Earth Vector repository: https://github.com/nvkelso/natural-earth-vector
- GeoJSON coastline dataset: `geojson/ne_110m_coastline.geojson`
 
Natural Earth data are in the public domain. No permission or attribution is required for their use; the acknowledgement above is included to document the provenance of the coastline data.
 
## Plotly.js
 
Interactive plotting is provided by **Plotly.js**.
 
Plotly.js is an open-source JavaScript visualization library distributed under the MIT License.
 
Project:
 
https://github.com/plotly/plotly.js
 
## Scientific use
 
TUMION is currently intended as a visualization and development platform for ionospheric products.
 
When using the displayed data for scientific analysis, users should refer to the metadata associated with the underlying ionospheric product, including:
 
- processing method,
- product version,
- temporal resolution,
- spatial resolution,
- reference height,
- input observations,
- and applicable citation information.
 
The visualization itself should not be considered a replacement for the original scientific data product.
 
## Development
 
The current implementation intentionally uses a simple static architecture:
 
```text
Scientific processing
        │
        ▼
      IONEX
        │
        ▼
      JSON
        │
        ▼
   GitHub Pages
        │
        ▼
     Browser
```
 
This keeps the scientific processing independent from the visualization layer.
 
Future extensions may include:
 
- multi-day data selection,
- calendar-based epoch selection,
- additional ionospheric products,
- hmF2 and NmF2 maps,
- three-dimensional electron-density products,
- station and observation overlays,
- uncertainty visualization,
- product comparison
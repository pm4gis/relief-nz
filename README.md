# Relief 0.1

[Open the editor](https://relief.pm4gis.nz/) · Duane Wilkins · December 2026

New projects start with LINZ aerial, place labels and elevation. The Surface menu includes plain aerial, LINZ Topo, LINZ hillshade, historical imagery, split comparison and a key-free backup. Choose Aoraki/Mount Cook or the upper Ōrongorongo River and press Play. Change duration in seconds and select Export video. Use a recent Chrome or Edge desktop browser with WebGL 2 and WebCodecs. Choose Download video for short clips or direct disk output for longer clips. The guide in the editor explains camera settings, sources and local storage.

## Build and deployment

Serve the public directory as static files over HTTPS. No server runtime, secrets or functions are needed. For a local build use Node 22 or newer, run npm ci, npm run build, npm test, then python -m http.server 8080 -d public and open http://localhost:8080. The generated bundle includes Leaflet, Three.js and Mediabunny. Only the public browser key belongs in geo.js. Keep private credentials and local projects out of deployments. Deploy only public/ using Vercel static hosting or Cloudflare Pages. Hosting quotas and external service terms apply.

## Project format

Version 1 is UTF-8 JSON. All keys are required. Coordinates are WGS84 longitude, latitude in decimal degrees, restricted to 165–180 E and 33–48 S. One point creates an orbit. Two to 2,000 points create a route. Height and radius are metres. The camera follows sampled terrain with a 30 m minimum above the highest neighbouring mesh vertex. Large changes can override the nominal height. Haze is a 0–100 distance fade. Detail is the preferred XYZ zoom, automatically reduced to fit the route. A file contains settings and geometry only. It does not freeze external imagery or include the LINZ key.

```json
{"version":1,"name":"Aoraki/Mount Cook","points":[[170.141925778,-43.595347559]],"radius":4700,"height":800,"motion":"Scenic","duration":30,"detail":11,"surface":"terrain","light":"Daylight","haze":0,"title":"Aoraki/Mount Cook"}
```

Allowed values are defined by public/index.html. The localStorage key relief holds the current edit and shot: prefixes the saved copies. A new example replaces the current edit. Save a copy first. External requests can reveal an area or search term to a provider.

## Data registry

The URL templates live in geo.js. The two bundled models are 768 × 768 PNG height grids derived by nearest-neighbour reduction from 6 × 6 Terrarium XYZ tiles at zoom 11 around grid corner (1992,1300) and zoom 12 around (4039,2565). Heights are truncated to whole metres. The river example uses the connected upper component in LINZ NZ River Name Lines Pilot, joining rounded vertices from the southernmost to northernmost node of that component. No gaps to the coast were filled.

| Provider | Format and coverage | Access and fallback |
|---|---|---|
| AWS Terrain Tiles via Mapzen | Global Web Mercator PNG 256 px, RGB integer / 256 minus 32768 m. Native resolution varies. | Public direct GET. Bundled samples for two matching extents. Missing tiles stop preparation. |
| LINZ Topo and labels | Web Mercator topo-raster WebP and topographic-v2 PBF place_labels. Coverage and available names vary with zoom. | Same public key. A maximum of 64 parsed label tiles are held in memory. |
| LINZ Basemaps | NZ Web Mercator elevation PNG terrain-rgb, RGB integer / 10 minus 10000 m. Aerial and scanned WebP are resampled to 256 px per tile. | Public browser key in geo.js with a page-only override. Choose shaded relief if coverage or access fails. No explicit persistent tile cache. |
| LINZ NZ Place Names via ArcGIS | NZ features as WGS84 GeoJSON points, up to eight results | Public GET. Use coordinates or examples on failure. |

Check public/credits.txt for attribution, source URLs and dependency licences. Keyed imagery, historical permissions and provider-specific export credits require verification before distribution. No claim is made about capture date at any specific location. For a site-restricted key contact basemaps@linz.govt.nz.

## Development and tests

See STATE.md. Original code is reserved to the author. Third-party data and software retain their own terms.

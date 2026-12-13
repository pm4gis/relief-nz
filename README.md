# Relief 0.2

[Open the editor](https://relief.pm4gis.nz/) · Duane Wilkins · December 2026

New projects start with LINZ aerial, place labels and elevation. The Surface menu includes plain aerial, LINZ Topo, LINZ hillshade, historical imagery, split comparison and a key-free backup. Choose Aoraki/Mount Cook or the upper Ōrongorongo River and press Play. Change duration in seconds and select Export video. Use a recent Chrome or Edge desktop browser with WebGL 2 and WebCodecs. Choose Download video for short clips or direct disk output for longer clips. The guide in the editor explains camera settings, sources and local storage.

## Build and deployment

Serve the public directory as static files over HTTPS. No server runtime, secrets or functions are needed. For a local build use Node 22 or newer, run npm ci, npm run build, npm test, then python -m http.server 8080 -d public and open http://localhost:8080. The generated bundle includes Leaflet, Three.js and Mediabunny. Only the public browser key belongs in geo.js. Keep private credentials and local projects out of deployments. Deploy only public/ using Vercel static hosting or Cloudflare Pages. Hosting quotas and external service terms apply.

## Terrain quality

Select Terrain quality for LINZ aerial, aerial with labels or LINZ hillshade. Press Prepare preview after a change. Preview and export use exactly the same prepared surface. Raising the export resolution alone does not download finer tiles.

| Setting | Terrain patches | Grid cells per patch | Maximum aerial plus elevation requests before cache hits |
|---|---:|---:|---:|
| Standard | 58 | 64 × 64 | 116 |
| High | 88 | 128 × 128 | 200 |
| Ultra | 130 | 128 × 128 | 320 |

Begin with Standard and inspect the whole route. High adds finer imagery near the camera and improves the local elevation mesh. Ultra extends this coverage and can use substantially more GPU memory. Zoom levels describe the tile pyramid. They do not establish the accuracy or native source resolution. The editor map, place names and search use separate requests. Topo, historical and comparison shots keep a uniform grid to avoid changing the printed map scale or introducing new coverage gaps. Backup terrain uses Mapzen and the two bundled examples.

Open Landscape and titles to disable tile reuse or clear the local tile cache. It contains geographic areas, which may be sensitive. Disabling reuse bypasses the application cache. Clear it separately to remove existing copies. This does not remove projects or clear the browser's own HTTP cache. Private override keys bypass this tile store. Its maximum is 384 public image responses of at most 512 KiB each, or 192 MiB of payload plus database overhead. Freshness follows public cache headers up to seven days. When storage is unavailable the editor continues without storing new tiles.

The editor prepares four raster requests at a time. If preparation fails, try again or choose Shaded relief (backup). Missing elevation does not become a flat replacement. During preparation watch the count of tiles reused and the size received by the app. The latter can include responses served by the browser HTTP cache.

## Project format

Version 1 is UTF-8 JSON. Existing version 1 files without quality receive Standard. The remaining keys are required. Coordinates are WGS84 longitude, latitude in decimal degrees, restricted to 165–180 E and 33–48 S. One point creates an orbit. Two to 2,000 points create a route. Height and radius are metres. The camera aims to maintain 30 m above nearby mesh samples. This is not a clearance guarantee against real terrain. Large changes can override the nominal height. Haze is a 0–100 distance fade. Detail is the preferred XYZ zoom, automatically reduced to fit the route. A file contains settings and geometry only. It does not freeze external imagery or include the LINZ key.

```json
{"version":1,"name":"Aoraki/Mount Cook","points":[[170.141925778,-43.595347559]],"radius":4700,"height":800,"motion":"Scenic","duration":30,"detail":11,"quality":"Standard","surface":"terrain","light":"Daylight","haze":0,"title":"Aoraki/Mount Cook"}
```

Allowed values are defined by public/index.html. The localStorage key relief holds the current edit and shot: prefixes the saved copies. A new example replaces the current edit. Save a copy first. External requests can reveal an area or search term to a provider.

## Data registry

The URL templates live in geo.js. The two bundled models are 768 × 768 PNG height grids derived by nearest-neighbour reduction from 6 × 6 Terrarium XYZ tiles at zoom 11 around grid corner (1992,1300) and zoom 12 around (4039,2565). Heights are truncated to whole metres. The river example uses the connected upper component in LINZ NZ River Name Lines Pilot, joining rounded vertices from the southernmost to northernmost node of that component. No gaps to the coast were filled.

| Provider | Format and coverage | Access and fallback |
|---|---|---|
| AWS Terrain Tiles via Mapzen | Global Web Mercator PNG 256 px, RGB integer / 256 minus 32768 m. Native resolution varies. | Public direct GET. Bundled samples for two matching extents. Missing tiles stop preparation. |
| LINZ Topo and labels | Web Mercator topo-raster WebP and topographic-v2 PBF place_labels. Coverage and available names vary with zoom. | Same public key. A maximum of 64 parsed label tiles are held in memory. |
| LINZ Basemaps | NZ Web Mercator elevation PNG terrain-rgb, RGB integer / 10 minus 10000 m. Aerial and scanned WebP are resampled to 256 px per tile. | Public browser key in geo.js with a page-only override. Choose shaded relief if coverage or access fails. Only eligible public raster tiles use the bounded cache described below. |
| LINZ NZ Place Names via ArcGIS | NZ features as WGS84 GeoJSON points, up to eight results | Public GET. Use coordinates or examples on failure. |

Check public/credits.txt for attribution, source URLs and dependency licences. Keyed imagery, historical permissions and provider-specific export credits require verification before distribution. No claim is made about capture date at any specific location. For a site-restricted key contact basemaps@linz.govt.nz.

## Development and tests

See STATE.md. Run npm test for trajectory and shared edge checks. The optional acceptance.py script uses Python Playwright, Chromium and FFprobe. It opens a fresh browser profile and produces an MP4 and screenshot. Use CHROME to give the Chromium executable path, SEC for integer duration, FPS for frame rate, OUTPUT for the MP4 path, QUALITY for the terrain preset, and RIVER=1 for the upper Ōrongorongo. A separate deployment URL can be supplied as the first argument.

By default this test uses live LINZ data. Set FIXTURES to a local directory of previously captured LINZ responses to replay those same tiles and exercise cache reuse without querying the provider. Each local file is named layer-z-x-y with no extension. Empty files indicate an HTTP 204 vector response. Replay uses a seven-day public cache lifetime. Test fixtures are excluded from the distribution. Original code is reserved to the author. Third-party data and software retain their own terms.

Use python verify.py FILE.mp4 FPS SECONDS to check every presentation timestamp and frame count in an exported 1080p MP4.

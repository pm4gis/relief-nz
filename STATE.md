# Development state • 13 December 2026

Production https://relief.pm4gis.nz/ on Vercel with DNS only at Cloudflare. Preview https://relief-hnmciw1ia-duanewilkins-2039s-projects.vercel.app/ may require team access. First Vercel creation defaulted to production on its generated hostname. Subsequent river revision staged separately before production. No existing Manu deployment changed.

The Manu, Easy, Cinematic and Manu3D entry HTML matched. Manu2 and Test add React to an ordered script loader. Studio has its own built bundle. Ultra, Earth and 2001 have separate entry points. The public Manu2 repository returned empty, and the guide URL tested returned 404. Review covered published entry points, selected Manu2 loader and LINZ code, supplied history and deployment metadata, not an exhaustive source audit.

Leaflet handles editing independently of Three.js so background tile events cannot affect captured frames. geo.js fits a padded fixed grid over the entire route, rounds corners and samples by arc length. scene.js prepares four requests at once and one 589,824-vertex mesh. A local Mercator scale, fixed far fade and finite surface favour compact shots. No globe curvature or adaptive horizon. movie.js uses explicit timestamps with awaited encoder backpressure. Disk mode streams chunks. In-memory output is limited by an estimated 300 MB threshold. No audio.

## Executed

- npm test checked six orbits, near-duplicate rejection, endpoints and per-step distance.
- Chromium 138.0.7204.0 using SwiftShader on a virtual AMD EPYC 9V74, viewport 1360 × 900. Local Aoraki H.264 720p30 gave 30 frames in 1.000 s, 7.6 s to render. Eight seconds gave 240 frames in 63.2 s.
- River example loaded, scrubbed, cancelled, reloaded autosave and exported H.264 1080p30, 60 frames in 2.000 s. Test duration was deliberately shortened. The editor map backdrop was amended afterwards.
- Same export module using a synthetic 160 × 90 counter gave 1,800 and 3,600 frames over 60.000 s at 30 and 60 fps respectively. Counts and durations read with FFprobe.
- Terrain tile responses for the bundled areas returned cross-origin access. Place-name queries and the river pilot returned geographic features. No browser authorisation was established for inherited keys.

For browser tests install Python Playwright, set CHROME to a compatible test Chromium binary and run python check.py and python regression.py separately. For the counter run node_modules/.bin/esbuild timing.js --bundle --outfile=/tmp/timing.js then python timing.py. Test scripts target an isolated Linux test container. Inspect output with ffprobe -v error -show_streams.

## Next

Run full-duration 1080p30 and 60 terrain exports on physical GPUs and measure peak memory, timestamps and clearance. Check direct disk and VP9 fallback. Validate LINZ imagery and historic splits with an authorised key, including no-data pixels and regional attribution. Test mobile, failure recovery and search in additional browsers. Camera reversal on hairpins and abrupt altitude corrections remain possible. The surface flattens negative elevations to sea level. Imported routes support only the first GeoJSON Point or LineString. Multi-scene editing, narration, buildings, cultural data overlays, full river-to-sea coverage, GPX/KML, long-range terrain, advanced atmosphere and resumable rendering remain open.

## Public LINZ configuration update

The supplied public Basemaps key is configured in geo.js. Surface now controls the map and preview. The initial shaded default was replaced in the next update. All 72 Aoraki imagery and elevation tiles returned HTTP 200 and full opacity. Chromium replayed these tiles through the editor and exported 30 frames in a 1.000 s 720p MP4. A single pre-1990 test tile had imagery but the post-1989 sample was transparent. Full historical comparisons remain unverified.

## LINZ-first update

New shots and examples use LINZ aerial and Topographic v2 place_labels over LINZ terrain-rgb. Existing saved surface choices are preserved. The central 16 vector tiles provide projected names for the shot. Terrain sampling and text bounds limit occluded or overlapping labels. Abrupt label changes remain possible. Topo raster includes printed text. Only the explicit backup uses Mapzen. The 72 new Aoraki vector and Topo test requests returned data or HTTP 204 for empty tiles. Chromium replayed downloaded LINZ tiles for labelled aerial, plain aerial, Topo and LINZ hillshade. The labelled export produced 30 frames in 1.000 s at 720p. Full historical comparison remains untested.

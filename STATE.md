# Relief 0.2 development state

13 December 2026 · [Public editor](https://relief.pm4gis.nz/) · [Preview](https://relief-mxe9bt1zk-duanewilkins-2039s-projects.vercel.app/) (Vercel team access may be required).

## Architecture and decisions

The existing Manu applications remain independent. Leaflet provides editing. Three.js renders local coordinates around a Web Mercator anchor. WebCodecs and Mediabunny encode fixed frame times from the same render function used in preview. Hosting serves static files only. No server-side tile proxy or application database. The public LINZ browser key is configured in geo.js. Live service availability, traffic limits and hosting quotas still apply.

The previous 6 × 6 grid limited both horizon coverage and foreground detail. In aerial, aerial with labels and LINZ hillshade modes, lod.js now starts with 16 coarse patches and ranks subdivisions using 161 camera path positions, forward samples and the orbit subject. It refines the highest-scoring cells up to a quality-dependent limit. This is a distance and direction heuristic, not an exact per-pixel visibility calculation. landscape.js prepares all imagery and terrain before preview or export. Shared positions use identical heights. Fine edges snap to the coarse grid. High and Ultra add higher zoom imagery to priority patches. The renderer approximates Earth curvature with a camera-relative quadratic drop and uses a finite distance fade.

The separate legacy pipeline remains for printed Topo, historical imagery, comparison shots and backup terrain. This keeps printed scales consistent and avoids expanding historical coverage requirements. Labels are independent of the imagery cache. IndexedDB holds up to 384 fresh public LINZ raster responses up to 512 KiB each, evicted oldest insertion first. Override keys bypass this store. Version 1 projects without a terrain quality field open in Standard. See README.md for data, credits, cache, test and deployment instructions.

## Verification

- npm test checked all six orbits and the connected upper Ōrongorongo reach at three quality levels. All 4,120 shared patch boundaries matched. Each of 1,201 camera samples per case occupied exactly one patch.
- Real LINZ tiles were downloaded separately and replayed through Chromium 138.0.7204.0 using SwiftShader on a virtual AMD EPYC 9V74. Screen size 1360 × 900. Timings include concurrent tests and do not estimate hardware-accelerated performance.
- Aoraki Standard prepared zoom 9–12 with 111 m finest mesh spacing and High zoom 9–13 with 28 m spacing. After reload 116/116 and 200/200 prepared rasters respectively came from IndexedDB. Place names and the separate editor map may still request tiles. High exported 30 frames of 1080p30 in 108.9 s with no new LINZ requests during encoding.
- A simulated 503 stopped preparation. Cancellation, retry, disabled storage and clearing all passed. A 400-response synthetic cache test stayed at 384 entries, bypassed private responses and cleared to zero.
- Standard Aoraki orbit, 1080p30 H.264, 60.000 s, 1,800 distinct presentation times. Export took 1,043 s. No geographic requests during encoding.

- The connected upper Ōrongorongo route produced Standard 1080p60, 60.000 s and 3,600 distinct frame timestamps. Export took 1,675 s with zero LINZ requests during encoding. The test render showed the valley route and LINZ place labels in Chromium. Verification used the same virtual software-rendered browser as Aoraki.

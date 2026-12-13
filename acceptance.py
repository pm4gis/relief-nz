"""Run in an isolated Chromium profile. Optional local LINZ fixtures use layer-z-x-y filenames."""
import os, re, sys, time, json, subprocess, threading, http.server, functools
from pathlib import Path
from playwright.sync_api import sync_playwright

fps = int(os.getenv("FPS", "30"))
seconds = int(os.getenv("SEC", "1"))
quality = os.getenv("QUALITY", "Standard")
fixture = os.getenv("FIXTURES")
river = bool(os.getenv("RIVER"))
target = Path(os.getenv("OUTPUT", "relief-test.mp4"))
requests = []
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory="public"))
threading.Thread(target=server.serve_forever, daemon=True).start()

def replay(route):
    m = re.search(r'/tiles/([^/]+)/WebMercatorQuad/([0-9]+)/([0-9]+)/([0-9]+)',route.request.url)
    if not m:
        return route.abort()
    n,z,x,y = m.groups()
    path = Path(fixture) / '-'.join(m.groups())
    if not path.exists():
        print("Missing fixture",path)
        return route.abort()
    mime = {"elevation":"image/png","topographic-v2":"application/x-protobuf"}.get(n,"image/webp")
    route.fulfill(status=200 if path.stat().st_size else 204,body=path.read_bytes(),content_type=mime,headers={"Access-Control-Allow-Origin":"*","Cache-Control":"public, max-age=604800"})

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--enable-unsafe-swiftshader"])
    p = b.new_page(viewport={"width":1360,"height":900})
    p.on("request", lambda r: requests.append(r.resource_type) if 'linz.govt.nz/' in r.url else None)
    if fixture:
        p.route("https://basemaps.linz.govt.nz/**",replay)
    p.goto(sys.argv[1] if len(sys.argv)>1 else f"http://127.0.0.1:{server.server_port}/",wait_until="domcontentloaded")
    def ready():
        p.wait_for_function("document.querySelector('#cancel').hidden",timeout=240000)
        print(p.inner_text("#status"), p.inner_text("#stats"),flush=True)
        assert p.locator("#export").is_enabled()
    ready()
    if river:
        p.select_option("#examples","river")
        ready()
    if quality!="Standard":
        p.select_option("#quality",quality)
        p.locator("#prepare").click()
        ready()
    p.reload(wait_until="domcontentloaded")
    ready()
    assert p.input_value("#quality")==quality
    if fixture:
        hits, count = re.search(r'(\d+)/(\d+) cached',p.inner_text("#stats")).groups()
        assert hits==count
    p.screenshot(path=str(target.with_suffix(".jpg")))
    p.locator("#duration").fill(str(seconds))
    p.locator("#duration").blur()
    p.locator("#export").click()
    p.select_option("#fps",str(fps))
    before = len(requests)
    start = time.monotonic()
    with p.expect_download(timeout=5400000) as d:
        p.get_by_text("Download video").click()
    d.value.save_as(target)
    print("Elapsed seconds", round(time.monotonic()-start,1), "LINZ requests during encoding",len(requests)-before)
    assert before==len(requests)
    b.close()
server.shutdown()
info=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_entries","stream=width,height,nb_frames,duration,r_frame_rate","-of","json",str(target)]))["streams"][0]
print(info)
assert (info["width"],info["height"])==(1920,1080)
assert int(info["nb_frames"])==seconds*fps and abs(float(info["duration"])-seconds)<1/fps

import threading,http.server,functools
server=http.server.HTTPServer(("127.0.0.1",8021),functools.partial(http.server.SimpleHTTPRequestHandler,directory="public"))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
import time,sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROME','/tmp/chromium'),args=['--no-proxy-server','--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1360,'height':900},ignore_https_errors=True)
 p.on('pageerror',lambda e:print(e,flush=True))
 p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8021',wait_until='domcontentloaded')
 p.wait_for_timeout(3500)
 print(b.version,p.locator('body').inner_text()[-400:],flush=True)
 p.screenshot(path='/tmp/screen.jpg')
 p.locator('#duration').fill('1');p.locator('#prepare').click()
 p.locator('#export').click(timeout=12000)
 p.select_option('#res','720')
 t=time.time()
 with p.expect_download(timeout=90000) as d:p.get_by_text('Download video').click()
 d.value.save_as('/tmp/out.'+d.value.suggested_filename.split('.')[-1]);print(d.value.suggested_filename,time.time()-t)

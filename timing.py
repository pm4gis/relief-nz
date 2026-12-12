exec(open('check.py').read().split(" p.wait_for_timeout")[0]+"""
 p.add_script_tag(path='/tmp/timing.js')
 for fps in (30,60):
  with p.expect_download(timeout=180000) as d:p.evaluate('test('+str(fps)+')')
  d.value.save_as('/tmp/clock'+str(fps)+'.mp4')
""")

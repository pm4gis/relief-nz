"""Verify every presentation timestamp, frame count and duration of a completed MP4."""
import json,subprocess,sys
file,fps,seconds=sys.argv[1:]
fps,seconds=int(fps),int(seconds)
data=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=codec_name,nb_frames,r_frame_rate,width,height,duration:packet=pts_time','-of','json',file]))
stream=data['streams'][0]
pts=sorted(float(frame['pts_time']) for frame in data['packets'])
err=max(abs(v-i/fps) for i,v in enumerate(pts))
print(stream, 'max timestamp error',err)
assert len(pts)==len(set(pts))==int(stream['nb_frames'])==fps*seconds
assert abs(float(stream['duration'])-seconds)<1/fps
assert err<.00001
assert stream['width']==1920 and stream['height']==1080

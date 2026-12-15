import json
j = json.load(open('render/job.json'))
frames = j['frames']
if isinstance(frames, str):
    a, b = [int(x) for x in frames.split('-')]; frames = list(range(a, b + 1))
n = min(int(j.get('chunks', 20)), len(frames))
# interleave so every job gets a mix of light and heavy shots
groups = [frames[i::n] for i in range(n)]
inc = [{'id': '%s-%02d' % (j.get('tag', 'run'), i), 'frames': ','.join(str(f) for f in g)} for i, g in enumerate(groups)]
print('matrix=' + json.dumps({'include': inc}))

# Converts the PNG captures from tools/cdp-shot.mjs into the entry's JPEG screenshots
# (long edge <= 1280, each <= 240 KB). Usage: python3 tools/to-jpeg.py [png-dir]
import json, os, sys
from PIL import Image

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/gp-shots'
os.makedirs(os.path.join(here, 'screenshots'), exist_ok=True)
for s in json.load(open(os.path.join(here, 'shots.json'))):
    im = Image.open(os.path.join(src, s['name'].replace('.jpg', '.png'))).convert('RGB')
    if max(im.size) > 1280:
        im.thumbnail((1280, 1280), Image.LANCZOS)
    out = os.path.join(here, 'screenshots', s['name'])
    q = 90
    while True:
        im.save(out, 'JPEG', quality=q, optimize=True, progressive=True)
        if os.path.getsize(out) <= 240 * 1024 or q <= 40:
            break
        q -= 4
    print(s['name'], im.size, os.path.getsize(out), 'bytes, quality', q)

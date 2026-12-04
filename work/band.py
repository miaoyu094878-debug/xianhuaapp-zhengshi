from PIL import Image
import glob, sys

lo = int(sys.argv[2]); hi = int(sys.argv[3])
allb = []
for p in sorted(glob.glob(sys.argv[1])):
    im = Image.open(p).convert('L')
    w, h = im.size
    px = im.load()
    rows = []
    for y in range(int(h * 0.40), hi):
        c = 0
        for x in range(60, w - 60, 2):
            if px[x, y] > 240:
                c += 1
        if c > 30:
            rows.append(y)
    bands = []
    for y in rows:
        if bands and y - bands[-1][1] <= 4:
            bands[-1][1] = y
        else:
            bands.append([y, y])
    bands = [b for b in bands if b[1] - b[0] >= 5]
    if bands:
        allb.append((min(b[0] for b in bands), max(b[1] for b in bands), p.split('/')[-1]))
allb.sort(key=lambda t: t[1])
print("lowest 8:", allb[-8:])
print("highest 3:", allb[:3])

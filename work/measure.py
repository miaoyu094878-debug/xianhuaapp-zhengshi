from PIL import Image
import glob, sys

for p in sorted(glob.glob(sys.argv[1]))[:20]:
    im = Image.open(p).convert('L')
    w, h = im.size
    px = im.load()
    rows = []
    for y in range(int(h * 0.45), int(h * 0.9)):
        c = 0
        for x in range(40, w - 40, 2):
            if px[x, y] > 238:
                c += 1
        if c > 18:
            rows.append(y)
    # group contiguous rows into bands
    bands = []
    for y in rows:
        if bands and y - bands[-1][1] <= 3:
            bands[-1][1] = y
        else:
            bands.append([y, y])
    print(p.split('/')[-1], [(a, b) for a, b in bands if b - a >= 6])

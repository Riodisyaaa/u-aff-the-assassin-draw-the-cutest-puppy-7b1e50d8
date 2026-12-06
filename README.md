# Draw the Cutest Puppy

[![Bounty](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![Rank](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/Riodisyaaa/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/rank.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/leaderboard)
[![Reward](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/Riodisyaaa/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/reward.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)

A program that draws one cute puppy image with code — no photos, no copied
artwork. Run it and it writes a 1024×1024 PNG to `output/entry.png`.

## Run

```sh
node main.ts
```

Zero dependencies, no network, deterministic: every run produces the
byte-identical image.

## What it draws

A big-eyed cartoon puppy face, front-on, filling most of the frame: floppy
caramel ears (one with a pink bow), a caramel patch over one eye, oversized
glossy dark eyes with white highlights and sparkles, raised worried-cute
eyebrows, pink blush cheeks, a heart-shaped pink nose, a little "w" mouth
with its pink tongue peeking out, a pink collar with a gold heart tag, and
two small front paws at the bottom — on a soft warm pastel background with
floating hearts and paw prints.

## How it works

`main.ts` draws procedurally into an RGB pixel buffer using signed-distance
shapes (ellipses, rounded rectangles, polygons, parametric hearts, sparkle
stars, thick stroked polylines) with 1-pixel anti-aliasing, then encodes the
buffer as a PNG with a hand-rolled encoder (`node:zlib` deflate + CRC32).

Bounty: https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8

# Strategy

## What the program draws

One big-eyed cartoon puppy face, front-on, filling most of the 1024×1024
frame on a soft warm pastel background with floating hearts and paw prints.
The puppy has floppy caramel ears (a pink bow on one), a caramel patch over
its left eye, oversized glossy dark eyes with white highlights and sparkles,
raised "worried-cute" eyebrows, pink blush cheeks, a heart-shaped pink nose,
a little "w" mouth with its pink tongue peeking out, a pink collar with a
gold heart tag, and two small front paws at the bottom.

## How

`main.ts` (Node 22, zero dependencies) draws procedurally into an RGB pixel
buffer with signed-distance shapes — ellipses, rounded rectangles, polygons,
parametric hearts, sparkle stars and thick stroked polylines — all with
1-pixel anti-aliasing, then encodes the buffer as a PNG with a hand-rolled
encoder (`node:zlib` deflate + CRC32). No randomness, no Date, no network,
no files read: every run writes the byte-identical `output/entry.png`.

## Why this should win

The judge weighs first-glance cuteness above all. The design bets everything
on that: the face fills the frame, the eyes are oversized and glossy with
double highlights (the classic "aww" trigger), and the expression — raised
brows, heart nose, tongue out — reads as sweet and a little pleading at a
glance, before any detail is even noticed. Craft comes second: a warm,
limited pastel palette, a bow and collar tag for character, and soft
background hearts that frame the face without competing with it.

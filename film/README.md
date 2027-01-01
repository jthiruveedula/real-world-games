# The home page film

`coast.blood` is the eight second loop behind the top of the home page
(`site/coast.mp4`). It is a Bloodshot film: silent, no
text, and it ends where it begins.

It is not part of the game workspace or the site build, so neither needs
Bloodshot. Render it only when the picture changes, and commit the new MP4.

## Render

Needs a Bloodshot checkout on a Mac with Metal, and ffmpeg.

```sh
cp film/coast.blood "$BLOODSHOT/src/examples/studies/"
cd "$BLOODSHOT"
./scripts/bloodshot build coast
./target/coast -o coast-master.mp4 --size 1280x720 --scale 1 --fps 30 --loop --no-audio --crf 14
```

For stills instead of the whole film, add `--stills DIR --at f0,f120`.

## Encode for the web

```sh
ffmpeg -i coast-master.mp4 -an -vf "hqdn3d=1.5:1.5:4:4,format=yuv420p" \
  -c:v libx264 -preset veryslow -tune animation -profile:v high -level 3.1 -crf 25 -g 240 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -movflags +faststart -map_metadata -1 site/coast.mp4
```

Keep it under 900 KB (`tests/home.test.mjs` checks).

## Framing

The page crops the top of the frame on wide screens and both sides on phones,
as it does the drawing underneath. Keep the sky behind the logo and the road
behind the Play button quiet.

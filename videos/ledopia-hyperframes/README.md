# Ledopia: HyperFrames test animation

10-second vertical (1080x1920, 30 fps) test for TikTok: the dark bedroom asks "Your room after dark?",
the light switches on (Sunset, Aurora, Galaxy), then the Ledopia logo lights up with
"Light that sets the mood." and an honest "Pre-launch preview · nothing is for sale yet".

- `index.html` - root: 2 scenes (`room` 0-6.5 s, `outro` 6.5-10 s)
- `compositions/room.html`, `compositions/outro.html` - the scenes (copy is editable as variables)
- `assets/` - room photos (AI-generated, labelled in the video), logo, fonts (Host Grotesk, Instrument Serif), GSAP 3.15.0 (local copy: renders need no CDN)
- `out/ledopia-test.mp4` - the rendered video

## Preview and render (needs Node.js 22.19+ and FFmpeg)

Run the CLI through the installed skill launcher, from this folder:

```bash
L=../../.claude/skills/hyperframes/scripts/plugin-cli.mjs
node $L --cli-version 0.10.15 check --json          # lint, layout, contrast, motion
node $L --cli-version 0.10.15 preview --background  # live Studio preview
node $L --cli-version 0.10.15 render --quality delivery -o out/ledopia-test.mp4
```

In the Claude cloud container, `PUPPETEER_EXECUTABLE_PATH`, `CHROME_PATH` and `CHROME_BIN` point at the full
Chrome, which forces slow screenshot capture (about 58 s). Unset them so HyperFrames uses its pinned
chrome-headless-shell (fast BeginFrame capture, about 21 s):
`env -u PUPPETEER_EXECUTABLE_PATH -u CHROME_PATH -u CHROME_BIN node $L --cli-version 0.10.15 render ...`

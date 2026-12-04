# Reference breakdown: reference.mp4

- **Format:** 848x478 (16:9-ish), 30.000 fps, 21.18 s
- **Cutting:** 12 hard cuts, 34.2 per minute, shot length median 1.33 s / mean 1.62 s
- **Flashes:** 3 at 6.667, 13.167, 17.133 s
- **Made with:** unknown — major_brand=mp42, vendor_id=[0][0][0][0]
- **Audio:** tempo ~120.3 bpm, loudness -13.3 LUFS, 21 onsets; 25.0% of cuts within 150 ms of an onset (median offset 0.021 s, negative = sound before picture)

## Transitions

| # | t (s) | hard cut | guess | blur dip | pan px/f | exit→entry px/f | SFX offset | best library match |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.633 | yes | blur-dissolve | 0.19 | 3.6 | 0.5→3.6 | None | `dark-macro-wordcards-promo-airpods-3ep-product-reel-t13` (untested, d=0.84) |
| 2 | 1.8 | no | zoom-through | 0.13 | 22.3 | 8.3→4.3 | None | `frame-tunnel-accelerating` (untested, d=0.09) |
| 3 | 3.967 | yes | blur-dissolve | 0.4 | 6.3 | 6.3→6.3 | 0.098 | `dark-macro-wordcards-promo-airpods-3ep-product-reel-t13` (untested, d=0.9) |
| 4 | 5.133 | yes | whip | 0.38 | 99.9 | 9.5→99.9 | -0.24 | `whip-out-fly-in-swap` (untested, d=0.33) |
| 5 | 6.7 | yes | light-burst | 0.39 | 4.1 | 4.1→1.9 | 0.154 | `light-burst-arrival` (untested, d=0.51) |
| 6 | 7.1 | yes | cut | 0.77 | 7.9 | 4.2→7.9 | -0.246 | `what-if-zoom-out-aufs-macbook` (approved, d=1.02) |
| 7 | 9.167 | no | whip | 0.17 | 67.0 | 67.0→18.5 | 0.056 | `whip-out-fly-in-swap` (untested, d=0.98) |
| 8 | 10.9 | yes | punch-zoom | 1.14 | 22.0 | 22.0→21.6 | None | `th-punch-creep` (approved, d=0.76) |
| 9 | 11.833 | yes | push | 0.92 | 15.0 | 4.4→8.4 | None | `motion-showvideo-dock-arrive-magnify` (approved, d=0.38) |
| 10 | 13.167 | yes | light-burst | 0.49 | 12.3 | 1.0→5.3 | None | `light-burst-arrival` (untested, d=1.05) |
| 11 | 15.267 | yes | zoom-through | 0.23 | 4.0 | 0.6→4.0 | -0.04 | `director-showcase-3d-dive-into-screen` (approved, d=0.74) |
| 12 | 17.167 | yes | light-burst | 0.11 | 2.2 | 2.2→1.4 | None | `light-burst-arrival` (untested, d=1.2) |

## Camera moves (fitted curves)

| shot | channel | visible start–dur (s) | amount | overshoot · swings · wind-up | peak at | best free fit (rmse) | **authored: curve · start · dur (rmse)** |
|---|---|---|---|---|---|---|---|
| 0 | x | 0.0–0.6 | 12.851 px@1080 | 50.8% · 1 · 4.8% | 0.06 | bezier [0.232, 1.322, 0.0, 0.95] (0.092) | **settle(0.508)** · 0.054 · 0.204 (0.183) |
| 0 | scale | 0.0–0.6 | 0.981 x | 0.0% · 0 · 15.5% | 0.06 | bezier [0.75, -0.073, 0.672, 0.0] (0.043) | **linear** · 0.4 · 0.204 (1.948) |
| 0 | rot | 0.0–0.133 | 0.797 deg | 0.0% · 0 · 0.0% | 0.33 | bezier [0.584, -0.158, 0.0, 0.939] (0.044) | **easeOutExpo** · 0.032 · 0.146 (0.036) |
| 0 | rot | 0.067–0.533 | 0.515 deg | 0.0% · 0 · 0.0% | 0.47 | bezier [0.971, 0.714, 0.0, 0.521] (0.087) | **SWIPE** · -0.216 · 1.133 (0.098) |
| 2 | x | 0.767–1.567 | -35.403 px@1080 | 52.9% · 2 · 1.0% | 0.13 | bezier [0.341, 1.368, 0.0, 0.936] (0.049) | **SETTLE** · 0.757 · 1.232 (0.217) |
| 2 | y | 0.767–1.333 | -96.356 px@1080 | 0.0% · 0 · 0.0% | 0.9 | bezier [1.0, 0.487, 0.797, 0.0] (0.067) | **DIVE** · 0.359 · 1.841 (0.125) |
| 2 | scale | 0.767–1.333 | 0.818 x | 0.0% · 0 · 0.0% | 0.92 | bezier [0.522, 0.33, 0.465, 0.0] (0.064) | **easeInCubic** · 0.145 · 1.98 (0.068) |
| 2 | rot | 0.933–1.867 | 48.796 deg | 0.0% · 0 · 9.2% | 0.42 | bezier [0.712, -0.038, 0.077, 1.01] (0.026) | **WHIP** · 1.215 · 1.46 (0.035) |
| 2 | y | 1.9–1.333 | -436.855 px@1080 | 0.0% · 0 · 0.0% | 0.87 | bezier [1.0, 0.582, 0.419, 0.0] (0.069) | **DIVE** · 1.454 · 1.657 (0.074) |
| 2 | scale | 1.9–1.167 | 0.994 x | 2202.0% · 1 · 128.9% | 0.68 | bezier [0.027, 1.5, 1.0, 0.0] (0.437) | **settle(22.020)** · 1.929 · 1.424 (13.157) |
| 2 | rot | 2.767–0.3 | -0.664 deg | 0.0% · 0 · 74.9% | 1.0 | bezier [1.0, -0.09, 1.0, 0.0] (0.029) | **easeInExpo** · 3.0 · 0.067 (0.415) |
| 2 | y | 3.167–0.733 | 1.724 px@1080 | 816.5% · 0 · 507.7% | 1.0 | bezier [0.727, -0.338, 0.0, 1.446] (0.084) | **SETTLE** · 3.362 · 0.618 (5.017) |
| 3 | y | 3.967–0.333 | -28.553 px@1080 | 0.1% · 0 · 0.0% | 0.0 | bezier [0.184, 0.352, 0.0, 0.327] (0.018) | **easeOutQuad** · 3.957 · 0.416 (0.033) |
| 3 | rot | 3.967–0.4 | 1.702 deg | 0.0% · 0 · 0.0% | 0.45 | bezier [0.919, 1.09, 0.577, 0.958] (0.027) | **linear** · 3.964 · 0.319 (0.027) |
| 3 | x | 4.333–0.767 | -77.91 px@1080 | 0.0% · 0 · 0.0% | 1.0 | bezier [0.0, -0.022, 0.791, 0.266] (0.003) | **easeInCubic** · 4.011 · 1.104 (0.017) |
| 4 | x | 5.133–0.867 | -216.187 px@1080 | 0.0% · 0 · 0.0% | 0.04 | bezier [0.154, 0.85, 0.0, 0.769] (0.032) | **easeOutExpo** · 5.125 · 1.036 (0.064) |
| 4 | rot | 5.133–1.133 | -1.827 deg | 0.3% · 0 · 0.0% | 0.03 | bezier [0.875, 1.408, 0.166, 0.854] (0.021) | **linear** · 5.141 · 0.618 (0.029) |
| 4 | rot | 6.367–0.267 | -0.728 deg | 0.0% · 0 · 0.0% | 1.0 | bezier [1.0, 0.065, 0.882, 0.0] (0.021) | **easeInExpo** · 6.478 · 0.155 (0.029) |
| 6 | y | 6.833–0.2 | 19.247 px@1080 | 0.0% · 0 · 0.0% | 1.0 | bezier [0.484, 0.277, 0.668, 0.565] (0.002) | **fall** · 6.789 · 0.236 (0.014) |
| 6 | rot | 6.833–0.233 | -0.889 deg | 8.4% · 0 · 0.0% | 0.83 | bezier [1.0, 0.925, 0.786, 1.093] (0.029) | **easeInQuad** · 6.758 · 0.275 (0.048) |
| 7 | rot | 7.1–0.933 | -1.702 deg | 0.0% · 0 · 3.1% | 0.04 | bezier [0.193, 0.835, 0.0, 0.78] (0.033) | **easeOutExpo** · 7.108 · 1.083 (0.061) |
| 7 | y | 7.133–0.6 | 34.242 px@1080 | 2.8% · 0 · 0.4% | 0.0 | bezier [0.041, 0.213, 0.264, 1.136] (0.007) | **easeOutCubic** · 7.128 · 0.535 (0.015) |
| 7 | scale | 7.133–1.133 | 0.723 x | 0.0% · 0 · 0.0% | 0.48 | bezier [0.954, 0.289, 0.03, 0.837] (0.009) | **SWIPE** · 7.086 · 1.273 (0.035) |
| 7 | y | 8.5–1.233 | -269.897 px@1080 | 0.0% · 0 · 0.0% | 0.5 | bezier [0.954, 0.081, 0.071, 0.911] (0.002) | **SWIPE** · 8.634 · 1.062 (0.024) |
| 7 | rot | 8.7–1.567 | 0.492 deg | 151.7% · 0 · 0.0% | 0.28 | bezier [0.301, 1.427, 0.0, 0.914] (0.031) | **SETTLE** · 8.578 · 1.556 (0.701) |
| 7 | y | 10.367–0.5 | -99.012 px@1080 | 0.0% · 0 · 0.0% | 0.93 | bezier [0.946, 0.082, 0.87, 0.735] (0.001) | **easeInExpo** · 10.046 · 0.818 (0.010) |
| 7 | rot | 10.367–0.5 | -3.394 deg | 0.0% · 0 · 0.0% | 1.0 | bezier [1.0, 0.222, 1.0, 0.481] (0.030) | **DIVE** · 10.421 · 0.455 (0.073) |
| 7 | scale | 10.5–0.367 | 1.068 x | 0.0% · 0 · 0.0% | 1.0 | bezier [1.0, 0.267, 1.0, 0.445] (0.033) | **DIVE** · 10.531 · 0.339 (0.075) |
| 8 | x | 10.9–0.9 | -2.937 px@1080 | 0.0% · 0 · 5.9% | 0.08 | bezier [1.0, -0.126, 1.0, 0.0] (0.067) | **SETTLE** · 11.766 · 0.113 (4.746) |
| 8 | y | 10.9–0.467 | -59.268 px@1080 | 0.0% · 0 · 20.1% | 0.15 | bezier [0.393, -0.157, 0.0, 0.836] (0.009) | **easeOutExpo** · 10.982 · 0.681 (0.058) |
| 8 | scale | 10.9–0.9 | 1.096 x | 16.6% · 0 · 15.8% | 0.08 | bezier [0.327, 0.673, 0.0, 1.166] (0.047) | **settle(0.166)** · 10.888 · 1.479 (0.084) |
| 8 | rot | 10.9–0.9 | -4.307 deg | 0.0% · 0 · 30.5% | 0.12 | bezier [0.535, 1.427, 0.359, 0.19] (0.065) | **easeOutExpo** · 10.954 · 1.867 (0.135) |
| 9 | x | 11.833–1.0 | -424.668 px@1080 | 0.0% · 0 · 0.0% | 0.31 | bezier [0.547, 0.185, 0.0, 0.906] (0.020) | **WHIP** · 11.794 · 1.057 (0.027) |
| 9 | rot | 11.833–1.2 | -5.654 deg | 0.0% · 0 · 0.0% | 0.4 | bezier [0.669, 0.499, 0.522, 0.901] (0.045) | **easeInOutCubic** · 11.413 · 1.952 (0.044) |
| 9 | scale | 11.9–1.233 | 0.998 x | 45.2% · 1 · 446.8% | 0.19 | bezier [1.0, -0.073, 1.0, 0.0] (0.258) | **SETTLE_SOFT** · 13.077 · 0.121 (21.510) |
| 9 | y | 12.067–1.067 | -15.081 px@1080 | 0.0% · 0 · 15.1% | 0.23 | bezier [0.254, -0.162, 0.423, 0.826] (0.043) | **easeOutQuad** · 12.268 · 0.959 (0.064) |
| 10 | y | 13.2–0.533 | 44.146 px@1080 | 1.9% · 0 · 0.0% | 0.2 | bezier [0.189, 0.063, 0.252, 1.076] (0.027) | **easeOutQuad** · 13.224 · 0.409 (0.028) |
| 10 | scale | 13.633–1.6 | 1.121 x | 225.3% · 0 · 0.0% | 0.3 | bezier [0.416, 1.36, 0.0, 0.933] (0.011) | **SETTLE** · 13.341 · 2.739 (1.282) |
| 10 | rot | 14.6–0.633 | -0.064 deg | 0.0% · 0 · 153.2% | 0.39 | bezier [1.0, -0.099, 1.0, 0.0] (0.083) | **WHIP** · 15.199 · 0.067 (4.531) |
| 11 | y | 15.267–1.833 | 113.931 px@1080 | 0.0% · 0 · 1.6% | 0.63 | bezier [0.189, 0.098, 0.0, 0.015] (0.015) | **linear** · 15.311 · 1.791 (0.017) |
| 11 | x | 15.333–0.667 | -11.707 px@1080 | 42.8% · 0 · 0.0% | 0.42 | bezier [0.745, 0.819, 0.0, 1.091] (0.015) | **SETTLE** · 15.407 · 0.723 (0.200) |
| 11 | x | 16.4–0.033 | 30.439 px@1080 | 0.0% · 0 · 0.0% | 0.0 | LAND (0.000) | **SETTLE** · 16.41 · 0.073 (0.000) |
| 12 | y | 17.167–1.567 | 97.683 px@1080 | 0.0% · 0 · 0.0% | 0.24 | bezier [0.004, -0.049, 0.576, 0.527] (0.010) | **linear** · 17.237 · 1.514 (0.012) |
| 12 | x | 17.333–0.433 | 7.373 px@1080 | 53.7% · 0 · 2.1% | 0.58 | bezier [1.0, -0.371, 0.192, 1.321] (0.085) | **SETTLE** · 17.567 · 0.07 (0.182) |
| 12 | scale | 17.4–0.1 | 0.964 x | 0.0% · 0 · 0.0% | 1.0 | bezier [0.063, 0.882, 1.0, 0.0] (0.011) | **linear** · 17.398 · 0.111 (0.061) |
| 12 | y | 18.533–2.5 | 169.024 px@1080 | 0.0% · 0 · 0.0% | 0.45 | bezier [0.712, 0.712, 0.0, 0.004] (0.000) | **linear** · 18.532 · 2.499 (0.001) |

## How to read this

- `drills/drill_NN.jpg` shows every frame around transition NN: confirm the guess there; object motion (cards, text) is NOT in the camera numbers.
- **Authored** = library curve with free start + duration fitted to the whole move: use these numbers in the rebuild. The visible duration is shorter because ease-out tails are invisible.
- A fit with rmse < 0.03 is a reliable curve; > 0.08 means the move is composed of several parts — split it in the drill.
- Overshoot on a camera channel is rare in good references; on objects 3–8 % is typical for UI landings.
- Exit velocity high and entry velocity similar = cut on motion (good seam). Large mismatch = hard seam, check if intended.
- `transitions_draft/` are library-schema drafts: fix family/phases after the drill, then move them into the library.

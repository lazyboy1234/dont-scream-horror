# Don't Scream: Camp Relay

[Play in the browser](https://lazyboy1234.github.io/dont-scream-horror/)

Find three batteries and reach the radio tower. The radio comes online 90 seconds into the run. Make too much noise and the stalker closes the gap.

## Controls

Select **Play**, then **Enable microphone**. Stay quiet while the game measures the room, or choose **Demo Mic** to play without microphone access. Select **Enter forest** to start the clock.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD, hold Shift to sprint | Left stick |
| Look | Mouse, drag, or arrow keys | Drag the view |
| Collect a battery or use the radio | E | Use |
| Toggle flashlight | F | Light |
| Simulate a noise in demo mode | Space | Noise |
| Pause | Esc | Pause button |

## How the chase works

- [sound.js](sound.js) samples the microphone with a Web Audio analyser. It smooths the signal level and sets a threshold from the room noise. Audio stays in the tab.
- [game.js](game.js) triggers a lunge after 85 ms above the threshold. From the third noise event onward, a strike ends the run if the stalker is close enough and has a clear path.
- [world.js](world.js) builds the Three.js forest, terrain, flashlight and stalker. The renderer uses a [vendored copy of Three.js](vendor/THREE-LICENSE.txt).

## Run locally

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000/). No build step is required.

Original code: [MIT](LICENSE).

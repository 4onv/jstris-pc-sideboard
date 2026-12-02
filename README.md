# PC Sideboard for Jstris

PC Sideboard is a Chrome extension for single-player Perfect Clear Mode. On the live Jstris site, the sidebar mirrors the board, hold and next queue, suggests a landing, and shows which piece a solution saves for the next PC. Version 0.3.0 can also play on the board in a saved, offline Jstris game.

## Install

1. Download and extract **PC-Sideboard.zip** from [Releases](https://github.com/4onv/jstris-pc-sideboard/releases).
2. Open `chrome://extensions` in Chrome 116 or newer and turn on **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Open [Jstris PC Mode](https://jstris.jezevec10.com/play/PC), start a round, and click the extension's toolbar icon.

For offline autoplay, follow the [saved-game setup](pc-sideboard/README.txt). **F8** starts or stops the bot. To change it, click the current key beside **Toggle key** in the sidebar and press a new key or combination.

## Tested run

The saved Jstris client reached 100 consecutive perfect clears at an average of 1.68 pieces per second in one test. An earlier run ended after six clears. The [solver notes](pc-sideboard/README.txt) cover save selection, data sources, search limits, and the command for reproducing seeded runs.

# PC Sideboard for Jstris

PC Sideboard is a Chrome extension for single-player Perfect Clear Mode. On the live Jstris site, the sidebar mirrors the board, hold and next queue, suggests a landing, and shows which piece a solution saves for the next PC. It can also play on the board in a saved, offline Jstris game.

## Install

1. Download and extract **PC-Sideboard.zip** from [Releases](https://github.com/4onv/jstris-pc-sideboard/releases).
2. Open `chrome://extensions` in Chrome 116 or newer and turn on **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Open [Jstris PC Mode](https://jstris.jezevec10.com/play/PC), start a round, and click the extension's toolbar icon.

For offline autoplay, follow the [saved-game setup](pc-sideboard/README.txt). **F8** starts or stops the bot. To change it, click the current key beside **Toggle key** in the sidebar and press a new key or combination.

## mkjl setup suggestions

The sidebar considers 267 recurring board shapes from 670 successful PCs across mkjl’s [341-PC replay](https://jstris.jezevec10.com/replay/96665692) and [329-PC replay](https://jstris.jezevec10.com/replay/97727356). It uses a shape preference only when it can verify a route with the same clear and save outcome as its baseline. A note under each matching placement shows how often that board appeared at the same point in the bag and clear cycle. For example, a left-aligned stack four, three, four and five cells wide from top to bottom appeared after the fourth piece in 14 sampled PCs at the same bag phase.

The [profile builder](pc-sideboard/research/build-mkjl-profile.mjs) counts the first seven locks of each successful cycle. Each entry occurs in both replays and at least three times overall. To reproduce it, place the [reconstructor at commit 35eb0f5](https://github.com/jush0147/jstris-replay-reconstructor/tree/35eb0f574f327bdd939210157088e146eb7af25b) under research/reconstructor. Copy the two public replay codes from Jstris, fetch their public record JSONs, then run the following from the repository root.

```sh
python research/extract.py 96665692.txt 96665692-record.json 96665692.json --pcs 341 --source https://jstris.jezevec10.com/replay/96665692
python research/extract.py 97727356.txt 97727356-record.json 97727356.json --pcs 329 --source https://jstris.jezevec10.com/replay/97727356
node pc-sideboard/research/build-mkjl-profile.mjs 96665692.json 97727356.json mkjl-setups.json
node tests/routes.mjs
node tests/two-reveals.mjs
node tests/replay-profile.mjs
```

## Tested run

The saved Jstris client reached 100 consecutive perfect clears at an average of 1.68 pieces per second in one test. An earlier run ended after six clears. The [solver notes](pc-sideboard/README.txt) cover save selection, data sources, search limits, and the command for reproducing seeded runs.

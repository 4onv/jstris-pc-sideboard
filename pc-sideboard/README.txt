PC Sideboard for Jstris 0.4.0

Install or update
Extract the ZIP. In chrome://extensions, enable Developer mode and load the
pc-sideboard folder containing manifest.json. If that folder is already
loaded, replace its contents and click Reload on the extension. Refresh the
Jstris tab, start PC Mode, then open PC Sideboard from the Extensions menu.
Chrome 116 or later is required.

Autoplay in a saved Jstris game
In Chrome, open Jstris, use Save page as, select Webpage, Complete, and
save as Jstris-PC.html. Keep the companion asset folder next to the HTML.
In chrome://extensions, open PC Sideboard > Details and turn on Allow
access to file URLs. Open the saved HTML in Chrome and select PC Mode.
The extension recognizes Jstris-PC.html and Jstris.html. The live website
uses the advisory sidebar; the saved page supports autoplay on its playfield.
Jstris describes offline single-player practice at https://jstris.jezevec10.com/about.

Start a PC Mode round and press F8 in the game tab. Press F8 again to stop,
including during a movement. The sidebar can stay closed. A button on the
game page shows when autoplay is on and can also stop it.

To choose another key, open the sidebar and click the current key next to
Toggle key. Press the key or combination you want. Esc cancels the edit.
Chrome saves the binding for this extension. Pick a shortcut available to
web pages on your system. The toggle ignores typing in editable fields.

The driver uses the live game's movement, rotation, hold and drop controls.
It aims for one lock every 571 ms (1.75 PPS), and shows the measured rate
over the most recent locks. Solver time and long slides can slow the rate.
The bot stops when the tab is hidden, the round changes, or a PC route
is unavailable. To resume, return to a live PC Mode round and toggle it on.

Use the sidebar
The board, hold slot and preview follow the active Jstris PC Mode round. The
counter tracks progress to 100 consecutive PCs. Outlined cells mark the
suggested landing. “Hold” means swap before placing the indicated piece.
Click a numbered step to inspect its future board. Back to live restores
the current board. The hold and preview columns always show the live game.

Save tells you which piece this finish carries into the next PC. With an
unused hold slot, the first unplayed piece becomes the next active piece.
Projected save depends on a piece beyond the preview. The recommendation
can change when another piece becomes visible.

A Perfect clear route uses the pieces already available. A Conditional PC
shows one finishing sequence and the extra pieces it needs. When the panel
says the first move covers all legal reveal orders, the search verified a
policy that can adapt at each reveal. Only the first placement is shared by
those branches. A count of tested orders describes the sampled search.
When no route is found the panel leaves the board unmarked.

mkjl setup preference
In the sidebar, a match note shows how many successful PCs in two mkjl replays
reached the indicated board. The count is a frequency of use. It does not
measure your chance of finishing the PC. Click a route step to inspect it.

The profile uses 670 successful PCs from the official 341- and 329-PC runs.
It matches occupied cells across the bottom four rows after line clears, at
the same lock number and seven-bag phase. The 267 entries appeared at least
three times overall and in both games. Left and right are kept distinct.
The first seven locks are eligible. Failed final attempts are excluded.
The profile does not claim to cover all of mkjl's play.
https://jstris.jezevec10.com/replay/96665692
https://jstris.jezevec10.com/replay/97727356

Visible solves can favor a familiar field while preserving the baseline
clear length, end hold, and next draw. For a conditional setup with one
unknown draw, the indexed solver can change the first move after checking
the same possible clear and save outcomes for every legal reveal. A timeout,
a larger unknown queue, or insufficient proof keeps the baseline first move.
Save values and route coverage remain limited by the solver's own search.
Only the sidebar worker loads the player profile.

How moves are selected
The local index has 4,428,007 fields and 25,103,716 transitions. It includes
opening positions from all 5,040 first bags in MonkieeBoi's Hydra First trees,
their mirrors, connecting positions, and later continuations in Hydra's field
graph. A geometry search also handles positions outside the index. Displayed
routes respect hold availability, locked cells, line clears and the PC height
limit. The movement search includes slides, SRS quarter turns and 180 turns.

For visible finishes the indexed search compares reachable end saves within
each eligible clear height. It accounts for the pieces left in the seven-bag,
the saved piece, and up to two known draws after the PC. Save rankings use
averaged boundary values from zxcl's ordered state table, with Hydra's
composition weights breaking ties. A five-piece PC advances the bag by five
placements, so bag phase follows the deal count throughout the run.

For unknown draws, the solver looks for first moves with a PC continuation
as each preview is revealed. It also tests sample continuations and ranks
surviving choices by save quality. Search budgets, coverage of the field
index, averaging of future states, and the movement model limit optimality.
The 100-PC counter measures progress. A finish on a particular deal cannot
guarantee the same streak on another deal.

Data sources
MonkieeBoi/pc, commit 5ed25e63b0bc63d7384849a29687ed5a9582b3ef
https://github.com/MonkieeBoi/pc
randomidiot13/hydra, commit 79e49106c6dbf9e49ab14c73033e2568f8155d13
https://github.com/randomidiot13/hydra
Field-graph SHA-1 3add9a11996e386db2482763344eb5062a745afa
muse918/zxcl-pc-jstris-tbp, commit a4964a36a7cc5b1a54d83c080097b487c880fe48
https://github.com/muse918/zxcl-pc-jstris-tbp

Reproduce a run with Node.js 22 or later
In this folder, run node research/benchmark.mjs 100 100. The first number
sets the deal seed and the second is the target number of consecutive PCs.
Each turn passes the solver only the active piece, hold, five previews and
already observed draws. The harness plays the first recommended placement,
checks collisions, applies line clears and asks for a fresh recommendation.
The benchmark stops on a missed PC or when it reaches the target.

Connection
The extension reads the local game and computes routes on your computer.
If it is offline, select the Jstris game tab and start PC Mode. Refresh the
game tab after installing or reloading the extension.

(() => {
  let game, roundNumber=0;
  let shapeSet, cachedShapes, lastRound, lastCount = -1;
  const observed = new Map();
  const wait = setInterval(() => {
    const proto = window.Game?.prototype;
    if (!proto || typeof proto.updateGhostPiece !== 'function') return;
    clearInterval(wait);
    // Capture the local instance even when the page created it before the panel opened.
    for (const key of ['updateGhostPiece', 'readyGo', 'restart', 'update']) {
      const original = proto[key];
      if (typeof original !== 'function') continue;
      proto[key] = function (...args) {
        game = this;
        return original.apply(this, args);
      };
    }
  }, 100);

  function read() {
    if (!game) return { status: 'Start a round in Jstris PC Mode.' };
    if (game.pmode !== 8) return { status: 'Select PC Mode in Jstris.' };
    if (game.gameEnded) return { status: 'Round ended. Restart in Jstris to continue.' };
    if (!game.play || game.starting || !game.activeBlock) return { status: 'Waiting for the round to start.' };
    const active = game.activeBlock;
    if (active.set !== 0 || game.matrix?.length !== 20 || game.matrix.some(r => r.length !== 10))
      return { status: 'This board layout is unsupported.' };
    const pieces = game.blockSets[0].blocks;
    const name = b => b == null ? null : pieces[b.id].name;
    if (pieces !== shapeSet) {
      cachedShapes = {};
      for (const piece of pieces) {
        if (!/^[IOTLJSZ]$/.test(piece.name)) continue;
        cachedShapes[piece.name] = piece.blocks.slice(0, 4).map(rotation =>
          rotation.flatMap((row, y) => Array.from(row, (value, x) => value ? [x,y] : null).filter(Boolean)));
      }
      shapeSet = pieces;
    }
    const previews = Number(game.R.showPreviews);
    const queue = game.queue.slice(0, Math.max(0, Math.min(10, previews))).map(name).join('');
    // A swap with a full hold slot does not draw a piece from the randomizer.
    const drawn = game.placedBlocks + Number(!!game.blockInHold) + 1;
    if (lastRound !== game.gamedata || game.placedBlocks < lastCount) { observed.clear(); roundNumber++; }
    lastRound = game.gamedata;
    lastCount = game.placedBlocks;
    if (!game.blockInHold || !game.holdUsedAlready) observed.set(drawn-1, name(active));
    for (let i=0; i<queue.length; i++) observed.set(drawn+i, queue[i]);
    const next = drawn + queue.length, offset = next % 7;
    for (const position of observed.keys()) if (position < next-22 || position >= next) observed.delete(position);
    const seenPieces = new Set([...observed].filter(([pos])=>pos>=next-offset).map(([,p])=>p));
    if (next < 7) {
      seenPieces.add(name(active));
      if (game.blockInHold) seenPieces.add(name(game.blockInHold));
    }
    const seen = [...seenPieces].sort().join('');
    const colors = {};
    for (const piece of pieces) colors[piece.color] = piece.name;
    return {
      status: 'live', round:roundNumber, board: game.matrix.map(row => Array.from(row, n => n ? colors[n] || 'X' : '.').join('')),
      piece: name(active), pose: [active.pos.x, active.pos.y, active.rot], shapes: cachedShapes,
      queue, bag: game.R.rnd === 0 ? {offset, seen} : null, history:[...observed],
      hold: name(game.blockInHold), canHold: !!game.R.holdEnabled && !game.holdUsedAlready,
      holdEnabled: !!game.R.holdEnabled, placed: game.placedBlocks,
      height: 4 - game.PCdata.lines, pcs: game.gamedata.PCs
    };
  }
  if(location.protocol==='file:')document.dispatchEvent(new CustomEvent('pc-sideboard:offline-ready',{detail:{getGame:()=>game,getShapes:()=>cachedShapes,read}}));
  document.addEventListener('pc-sideboard:read', () => {
    let state;
    try { state = read(); } catch { state = {status: 'Could not read this Jstris version. Refresh the game tab.'}; }
    document.dispatchEvent(new CustomEvent('pc-sideboard:state', {detail: JSON.stringify(state)}));
  });
})();

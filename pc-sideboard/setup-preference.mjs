/** Match absolute board shapes only within the same seven-bag phase and PC lock number. */
export function setupPreference(state, counts) {
  if (!state.bag || !counts || !Number.isInteger(state.placed)) return null;
  const bottom = state.board.slice(-4);
  const filled = bottom.join('').replaceAll('.', '').length;
  const locks = (filled + (4 - state.height) * 10) / 4;
  if (!Number.isInteger(locks) || locks < 0 || locks >= 7 || state.placed < locks) return null;
  const phase = (state.placed - locks) % 7;
  const initial = bottom.map(row => [...row].reduce((mask, p, x) =>
    p === '.' ? mask : mask | (1 << x), 0));

  function match(steps) {
    let rows = initial.slice();
    const hits = [];
    for (const step of steps) {
      if (locks + hits.length >= 7) break;
      for (const [x, y] of step.cells) {
        if (y < 16 || y >= 20 || x < 0 || x >= 10 || (rows[y-16] & (1 << x))) return hits;
        rows[y-16] |= 1 << x;
      }
      rows = rows.filter(row => row !== 1023);
      while (rows.length < 4) rows.unshift(0);
      const mask = rows.reduce((field, row) => field * 1024 + row, 0);
      if (!mask) break;
      const lock = locks + hits.length + 1;
      hits.push(counts[phase + '/' + lock + '/' + mask.toString(36)] || 0);
    }
    return hits;
  }

  return {
    match,
    score(_state, steps) {
      return match(steps).reduce((total, count, i) => total + Math.log2(1 + count) / (2 ** i), 0);
    }
  };
}

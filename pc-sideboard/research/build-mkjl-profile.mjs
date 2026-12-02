// node build-mkjl-profile.mjs 96665692.json 97727356.json output.json
// Each decoded replay supplies record.id, mode, score, and its ordered moves.
// Each move supplies the 20x10 field after line clears and its PC marker.
import {readFileSync, writeFileSync} from 'node:fs';

const expected = new Map([[96665692,341],[97727356,329]]);
const emptyRow = '..........';

function fieldMask(rows) {
  if (rows.length !== 20 || !rows.every(row => /^[.IJLOSTZ]{10}$/.test(row))) {
    throw Error('Invalid replay field');
  }
  if (!rows.slice(0,-4).every(row => row === emptyRow)) return null;
  let mask = 0;
  for (const row of rows.slice(-4)) {
    let bits = 0;
    for (let x = 0; x < 10; x++) if (row[x] !== '.') bits += 2 ** x;
    mask = mask*1024 + bits;
  }
  return mask;
}

function countReplay(file) {
  const data = JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/, ''));
  const id = data.record.id;
  const pcs = expected.get(id);
  if (!pcs || data.mode !== 8 || data.score !== pcs) throw Error('Unexpected player record or PC score: '+id);
  const counts = new Map();
  let cyclesUsed = 0, previousClear = 0;
  let cycle = new Set();
  for (let i = 0; i < data.moves.length; i++) {
    const move = data.moves[i];
    const lockNumber = i + 1;
    const mask = fieldMask(move.after);
    if (move.pc !== (mask === 0)) throw Error('Replay PC marker disagrees at lock '+lockNumber);
    if (move.pc) {
      for (const key of cycle) counts.set(key, (counts.get(key) ?? 0)+1);
      cycle = new Set();
      cyclesUsed++;
      previousClear = lockNumber;
      continue;
    }
    const lock = lockNumber - previousClear;
    if (lock <= 7 && mask !== null) cycle.add([previousClear % 7,lock,mask.toString(36)].join('/'));
  }
  // The uncommitted final cycle is deliberately excluded.
  if (cyclesUsed !== pcs) throw Error('Completed cycles do not match the record for '+id);
  return {id,pcs,cyclesUsed,counts};
}

const [firstFile, secondFile, output, ...extra] = process.argv.slice(2);
if (!firstFile || !secondFile || !output || extra.length) {
  throw Error('Supply two decoded replay files followed by the output filename.');
}
const runs = [countReplay(firstFile),countReplay(secondFile)].sort((a,b) => a.id-b.id);
if (runs[0].id === runs[1].id) throw Error('Two distinct replays are required');
const common = [];
for (const [key,a] of runs[0].counts) {
  const b = runs[1].counts.get(key);
  if (b && a+b >= 3) common.push([key,a+b]);
}
common.sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0);
const replays = runs.map(({id,pcs,cyclesUsed}) => ({id,pcs,cyclesUsed}));
writeFileSync(output,JSON.stringify({replays,counts:Object.fromEntries(common)})+'\n');
console.log('Distinct shared setups:',common.length);
for (let lock = 1; lock <= 7; lock++) {
  const atLock = common.filter(([key]) => Number(key.split('/')[1]) === lock);
  const best = atLock.sort((a,b) => b[1]-a[1])[0];
  if (best) console.log('Lock',lock,'shared patterns',atLock.length,'most frequent',best[0],
    'counts in each replay',runs.map(run => run.counts.get(best[0])));
}

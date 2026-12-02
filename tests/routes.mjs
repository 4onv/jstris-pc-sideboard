import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {chainPlan} from '../pc-sideboard/chain.mjs';
import {solve,placements} from '../pc-sideboard/solver.mjs';
import {fieldHash,readIndex} from '../pc-sideboard/position-index.mjs';

const shapes=JSON.parse(fs.readFileSync(new URL('../pc-sideboard/research/shapes.json',import.meta.url)));
const blank='..........';
// Tiny synthetic graph. An O can fill any unoccupied 2x2 slot in a strip.
function fixture(slots,options={}){
  const hashes=[],starts=[],edges=[],pc4=(1<<slots)-1;
  let board;
  for(let mask=0;mask<=pc4;mask++){
    let row='';
    for(let i=0;i<slots;i++)row+=mask&(1<<i)?'XX':'..';
    row=row.padEnd(10,'X');
    const rows=[...Array(18).fill(blank),row,row];
    if(!mask)board=rows;
    hashes.push(mask===pc4?2**40-1:fieldHash(rows,2));
    starts.push(edges.length);
    for(let i=0;i<slots;i++)if(!(mask&(1<<i)))edges.push((mask|(1<<i))*8+3);
  }
  starts.push(edges.length);
  return [{board,height:2,piece:'O',queue:'OTJ',hold:'L',holdEnabled:true,canHold:true,
    bag:{offset:6,seen:'IJLSTZ'},pose:[3,-1,0],shapes,placed:4,...options},
    {find:h=>hashes.indexOf(h),hashes,starts,edges,pc4,pc2:-1}];
}
function replay(s,plan){
  let q=s.piece+s.queue+(plan.tail??''), held=s.hold, index=0, height=s.height;
  let rows=s.board.slice(-4).map(row=>[...row].reduce((m,c,x)=>m|((c!=='.')<<x),0));
  for(const [i,step] of plan.steps.entries()){
    const active=q[index++];let p=active;
    if(step.hold){p=held??q[index++];held=active;}
    assert.equal(p,step.piece);
    const stamp=cells=>cells.map(([x,y])=>10*y+x).sort((a,b)=>a-b).join(',');
    const m=placements(rows,height,shapes[p],null,true,p).find(m=>stamp(m.cells)===stamp(step.cells));
    assert.ok(m,'reachable landing');
    rows=m.rows;height=m.height;
    assert.equal(rows.every(r=>r===0),i===plan.steps.length-1);
  }
  return {held,index};
}
const right=(state,steps)=>Math.min(...steps[0].cells.map(([x])=>x));
const [s,g]=fixture(2);
for(const run of [score=>chainPlan(s,g,{},score),score=>solve(s,undefined,score)]){
  const base=run(undefined);
  assert.equal(base.kind,'solve');
  assert.deepEqual(run(()=>0),base,'ties retain the baseline');
  const far=(s,steps)=>Math.abs(right(s,steps)-right(s,base.steps));
  const chosen=run(far);
  assert.equal(far(s,chosen.steps),2);
  assert.deepEqual(replay(s,chosen),replay(s,base),'exact PC boundary');
}
const [c,cg]=fixture(3,{piece:'I',queue:'OO',hold:null});
const base=chainPlan(c,cg);
assert.equal(base.kind,'setup');
const chosen=chainPlan(c,cg,{},right);
assert.equal(chosen.allReveals,1);
assert.equal(right(c,chosen.steps),4);
assert.deepEqual(replay(c,chosen),replay(c,base));
assert.deepEqual(chainPlan(c,cg,{},()=>0),base);
const partial={...c,bag:{offset:5,seen:'IJLTZ'}};
const sampled=chainPlan(partial,cg);
assert.deepEqual(chainPlan(partial,cg,{},right),sampled,'one losing reveal prevents a style switch');
// Two original-index fields before a bag boundary, each with competing saves.
const compressed=fs.readFileSync(new URL('../pc-sideboard/positions.gz',import.meta.url));
const graphData=gunzipSync(compressed);
const graph=readIndex(graphData.buffer.slice(graphData.byteOffset,graphData.byteOffset+graphData.length));
for(const [rows,queue,placed,seen] of [
  [['XX....XXXX','XX..XXXXXX','XX.XX...XX','XX.XXX.XXX'],'LTSJI',17,'SJI'],
  [['XXX..XXXXX','XX...XXXXX','X....XXXXX','XX...XXXXX'],'LSOZL',37,'ZL']
]){
  const field={...s,board:[...Array(16).fill(blank),...rows],height:4,piece:'I',hold:'J',queue,
    history:[...('JI'+queue)].map((p,i)=>[placed+i,p]),placed,bag:{offset:seen.length,seen}};
  const normal=chainPlan(field,graph);
  assert.equal(normal.kind,'solve');
  const original=replay(field,normal);
  const adversarial=(state,steps)=>{
    let h=state.hold;
    for(let i=0;i<steps.length;i++)if(steps[i].hold)h=(state.piece+state.queue)[i];
    return h!==original.held ? 1e9 : right(state,steps);
  };
  for(const selected of [chainPlan(field,graph,{},adversarial),solve(field,undefined,adversarial)]){
    assert.deepEqual(replay(field,selected),original);
    assert.equal(selected.steps.length,normal.steps.length);
  }
}
console.log('Verified confirmed ties, fallback pair rewrites, stable defaults, complete/partial conditional coverage and original-index save fixtures.');

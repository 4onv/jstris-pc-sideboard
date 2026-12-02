import fs from 'node:fs';
import assert from 'node:assert/strict';
import {placements} from '../pc-sideboard/solver.mjs';
import {chainPlan} from '../pc-sideboard/chain.mjs';
import {fieldHash} from '../pc-sideboard/position-index.mjs';
const shapes=JSON.parse(fs.readFileSync(new URL('../pc-sideboard/research/shapes.json',import.meta.url)));
// Synthetic graph with two independent O slots. Its last pocket fits L+O
// and L+T by changing the L landing after the unknown piece is revealed.
const rows=['..........','....X...XX','....X...XX','XXXXX..XXX'];
const state={board:[...Array(16).fill('..........'),...rows],height:3,piece:'I',queue:'OOL',hold:null,holdEnabled:true,canHold:true,bag:{offset:5,seen:'IJLSZ'},pose:[3,-1,0],placed:4,shapes};
const r=rows.map(row=>[...row].reduce((m,p,x)=>m|((p!=='.')<<x),0));
const ids=new Map(),hashes=[],starts=[],edges=[],adj=[];
function graph(field,height,d){
 const board=field.map(m=>Array.from({length:10},(_,x)=>(m&(1<<x))?'X':'.').join(''));
 const h=height?fieldHash(board,height):2**40-1;
 if(ids.has(h))return ids.get(h);
 const id=ids.size;ids.set(h,id);hashes.push(h);adj.push(new Set());
 if(d<4)for(const p of d<2?'O':d===2?'L':'OT')for(const v of placements(field,height,shapes[p],null,true,p)){
 const ch=graph(v.rows,v.height,d+1);adj[id].add(ch*8+'IJLOSTZ'.indexOf(p));
 }
 return id;
}
graph(r,3,0);for(const set of adj){starts.push(edges.length);edges.push(...set)}starts.push(edges.length);
const g={hashes,starts,edges,find:h=>ids.get(h)??-1,pc2:-1,pc4:ids.get(2**40-1)};
const normal=chainPlan(state,g);
const style=chainPlan(state,g,{},(s,steps)=>Math.min(...steps[0].cells.map(([x])=>x)));
assert.equal(normal.kind,'setup');assert.equal(style.kind,'setup');
assert.equal(style.allReveals,2);
assert.equal(style.sampled,2);
assert.equal(style.supported,2);
assert.equal(style.save,normal.save);
assert.deepEqual(style.tail,normal.tail);
const column=plan=>Math.min(...plan.steps[0].cells.map(([x])=>x));
assert.equal(column(normal),0);assert.equal(column(style),2);
console.log('Verified distinct conditional first moves with geometrically certified PC and save for both future draws.');



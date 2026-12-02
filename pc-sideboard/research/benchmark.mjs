import fs from 'node:fs';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {readIndex} from '../position-index.mjs';
import {chainPlan} from '../chain.mjs';
import {solve} from '../solver.mjs';
const data=gunzipSync(fs.readFileSync(new URL('../positions.gz',import.meta.url))),g=readIndex(data.buffer.slice(data.byteOffset,data.byteOffset+data.length));
const opening=JSON.parse(fs.readFileSync(new URL('../openers.json',import.meta.url))),base={shapes:JSON.parse(fs.readFileSync(new URL('./shapes.json',import.meta.url)))};
let seed=Number(process.argv[2]??100),goal=Number(process.argv[3]??100);
function bag(){let a=[...'IJLOSTZ'];for(let i=6;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let j=Math.floor(seed/2**32*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a.join('');}
let stream='',draw=1,held=null,board=Array(20).fill('..........'),height=4,pcs=0,t0=performance.now(),fallbacks=0;
while(stream.length<24)stream+=bag();let active=stream[0];
for(let placed=0;pcs<goal;placed++){
  while(stream.length<draw+18)stream+=bag();
  const end=draw+5;
  const s={...base,board,piece:active,hold:held,pose:[3,-1,0],queue:stream.slice(draw,end),height,pcs,placed,canHold:true,holdEnabled:true,
    bag:{offset:end%7,seen:stream.slice(end-end%7,end)},history:Array.from({length:Math.min(16,end)},(_,i)=>[end-Math.min(16,end)+i,stream[end-Math.min(16,end)+i]])};
  const t=performance.now();let r=chainPlan(s,g,opening);
  if(!r){fallbacks++;r=solve(s)}
  if(!r?.steps.length){console.log('DEAD',pcs,placed,active,held,s.queue,board.slice(-4));break;}
  const step=r.steps[0];
  if(step.hold){const old=active;active=held??stream[draw++];held=old;}
  assert.equal(step.piece,active);
  const rows=board.map(r=>[...r]);
  for(const [x,y] of step.cells){assert.equal(rows[y][x],'.');assert.ok(y>=20-height);rows[y][x]=active;}
  board=rows.filter(row=>row.includes('.')).map(r=>r.join(''));height-=20-board.length;
  while(board.length<20)board.unshift('..........');
  active=stream[draw++];
  if(board.every(r=>r==='..........')){pcs++;height=4;if(pcs<=5||pcs%10===0) console.log({pcs,placed:placed+1,hold:held,fallbacks,elapsed:Math.round((performance.now()-t0)/1000)});}
}
console.log('FINAL',pcs,goal);if(pcs!==goal)process.exitCode=2;

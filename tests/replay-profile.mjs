import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {readIndex} from '../pc-sideboard/position-index.mjs';
import {chainPlan} from '../pc-sideboard/chain.mjs';
import {setupPreference} from '../pc-sideboard/setup-preference.mjs';
import {placements} from '../pc-sideboard/solver.mjs';
const root=new URL('../pc-sideboard/',import.meta.url);
const read=(name)=>JSON.parse(fs.readFileSync(new URL(name,root)));
const bin=gunzipSync(fs.readFileSync(new URL('positions.gz',root)));
const g=readIndex(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.length));
const opening=read('openers.json'),shapes=read('research/shapes.json'),{counts}=read('mkjl-setups.json');
const recordings=[96665692,97727356].map(id=>({id,...JSON.parse(fs.readFileSync(id+'.json','utf8'))}));
const raw={};
for(const {moves} of recordings){
  let cycleStart=0;
  for(const m of moves){
    const number=m.lock-cycleStart;
    if(m.pc){cycleStart=m.lock;continue;}
    if(number>7)continue;
    const code=m.after.slice(-4).reduce((field,row)=>field*1024+[...row].reduce((mask,p,x)=>mask|((p!=='.')<<x),0),0);
    const key=cycleStart%7+'/'+number+'/'+code.toString(36);
    raw[key]=(raw[key]??0)+1;
  }
}
const stamp=cells=>cells.map(([x,y])=>y*10+x).sort((a,b)=>a-b).join('.');
function replay(s,plan){
  let q=s.piece+s.queue+(plan.tail??''),index=0,held=s.hold,h=s.height;
  let rows=s.board.slice(-4).map(row=>[...row].reduce((m,p,x)=>m|((p!=='.')<<x),0));
  for(const step of plan.steps){
    let p=q[index++];if(step.hold){const out=p;p=held??q[index++];held=out;}
    assert.equal(p,step.piece);
    const m=placements(rows,h,shapes[p],null,true,p).find(m=>stamp(m.cells)===stamp(step.cells));
    assert.ok(m);rows=m.rows;h=m.height;
  }
  assert.ok(rows.every(r=>r===0));
  return {index,held};
}
for(const {id,moves} of recordings){
  let height=4,pcs=0,locks=0,found=false,tried=0;
  const observed=[];
  for(const m of moves){
    const placed=m.lock-1,draw=placed+Number(!!m.holdAtStart)+1;
    observed[draw-1]=m.active;
    for(let i=0;i<m.preview.length;i++)observed[draw+i]=m.preview[i];
    const end=draw+m.preview.length,offset=end%7;
    const s={board:m.board,hold:m.holdAtStart,piece:m.active,queue:m.preview,pose:[3,-1,0],
      shapes,height,placed,pcs,canHold:true,holdEnabled:true,
      bag:{offset,seen:observed.slice(end-offset,end).join('')},
      history:observed.slice(Math.max(0,end-20),end).map((p,i)=>[Math.max(0,end-20)+i,p])};
    const completed=pcs,at=locks;
    if(m.pc){pcs++;height=4;locks=0;}else{height-=m.lines;locks++;}
    if(at<4||at>6||m.pc)continue;
    const pref=setupPreference(s,counts);
    if(!pref || pref.match([{cells:m.cells}])[0]<3)continue;
    tried++;
    const base=chainPlan(s,g,opening);if(base?.kind!=='solve')continue;
    const style=chainPlan(s,g,opening,pref.score);
    if(stamp(base.steps[0].cells)===stamp(style.steps[0].cells) || pref.match(style.steps)[0]<=pref.match(base.steps)[0])continue;
    assert.equal(style.kind,base.kind);assert.equal(style.save,base.save);
    assert.equal(style.virtualSave,base.virtualSave);assert.equal(style.saveAssumed,base.saveAssumed);
    assert.deepEqual(replay(s,base),replay(s,style));
    console.log(JSON.stringify({id,lock:m.lock,pcsBefore:completed,turnInPC:at+1,phase:(placed-at)%7,active:s.piece,hold:s.hold,preview:s.queue,
      board:s.board.slice(-4),base:base.steps[0],style:style.steps[0],save:style.save,matchedRecorded:stamp(m.cells)===stamp(style.steps[0].cells),routeLength:style.steps.length,
      baseHits:pref.match(base.steps),styleHits:pref.match(style.steps),
      baseRaw:setupPreference(s,raw).match(base.steps),styleRaw:setupPreference(s,raw).match(style.steps),tried}));
    found=true;break;
  }
  assert.ok(found,'expected a first-placement change for replay '+id);
}

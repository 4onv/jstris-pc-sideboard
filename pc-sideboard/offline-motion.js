document.addEventListener('pc-sideboard:offline-ready',({detail:{getGame,getShapes,read}})=>{
  let motionTimer, generation=0, lastLock=0;
  function cancelMotion(){generation++;clearTimeout(motionTimer);}
  document.addEventListener('pc-sideboard:cancel',cancelMotion);
  document.addEventListener('pc-sideboard:arm',()=>{cancelMotion();lastLock=performance.now();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelMotion();});
  function reply(id,reason=''){
    document.dispatchEvent(new CustomEvent('pc-sideboard:finished',{detail:JSON.stringify({id,reason})}));
  }
  function route(g,target){
    const block=g.activeBlock, def=g.blockSets[block.set].blocks[block.id];
    const shapes=getShapes()[def.name];
    const fits=(x,y,r)=>shapes[r].every(([a,b])=>{
      const col=x+a,row=y+b;
      return col>=0 && col<10 && row<20 && (row<0 || !g.matrix[row][col]);
    });
    const stamp=cells=>cells.map(([x,y])=>y*10+x).sort((a,b)=>a-b).join(',');
    const goal=stamp(target);
    const start=[block.pos.x,block.pos.y,block.rot],queue=[{pose:start,path:[]}],seen=new Set([start.join(',')]);
    for(let i=0;i<queue.length;i++){
      const {pose:[x,y,r],path}=queue[i];
      let drop=y;while(fits(x,drop+1,r))drop++;
      if(stamp(shapes[r].map(([a,b])=>[x+a,drop+b]))===goal)return path;
      function add(a,b,c,action){
        const pose=[a,b,c],key=pose.join(',');
        if(b>=Math.min(-4,start[1]) && !seen.has(key) && fits(a,b,c)){
          seen.add(key);queue.push({pose,path:[...path,action]});
        }
      }
      add(x-1,y,r,'left');add(x+1,y,r,'right');add(x,y+1,r,'down');
      for(const turn of [1,-1,2]){
        const to=(r+turn+4)%4;
        for(const [dx,dy] of def.kicks[r][turn]){
          if(fits(x+dx,y-dy,to)){add(x+dx,y-dy,to,turn);break;}
        }
      }
    }
    return null;
  }
  document.addEventListener('pc-sideboard:place',event=>{
    if(location.protocol!=='file:')return;
    cancelMotion();
    const token=generation;
    let command;
    try{command=JSON.parse(event.detail);}catch{return;}
    const {id,expected,step}=command;
    const g=getGame(),now=read();
    if(now.status!=='live' || document.hidden || now.round!==expected.round ||
       now.placed!==expected.placed || now.piece!==expected.piece || now.hold!==expected.hold ||
       now.queue!==expected.queue || now.board.join('')!==expected.board ||
       (step.hold && !now.canHold)){reply(id,'stale');return;}
    const round=g.gamedata;
    let block=g.activeBlock,needHold=step.hold;
    const deadline=lastLock+1000/1.75;
    function tick(){
      if(token!==generation)return;
      try{
        if(document.hidden || getGame()!==g || round!==g.gamedata || g.pmode!==8 || !g.play || g.starting || g.gameEnded ||
           g.placedBlocks!==expected.placed || g.activeBlock!==block){reply(id,'stale');return;}
        if(needHold){
          g.holdBlock();block=g.activeBlock;needHold=false;
          motionTimer=setTimeout(tick,35);return;
        }
        if(g.blockSets[block.set].blocks[block.id].name!==step.piece){reply(id,'Piece changed');return;}
        // Use the current pose on every input: natural gravity can advance between timers.
        const path=route(g,step.cells);
        if(!path){reply(id,'Landing is no longer reachable');return;}
        const remaining=deadline-performance.now();
        if(!path.length){
          if(remaining>2){motionTimer=setTimeout(tick,remaining);return;}
          g.updateGhostPiece(true);
          const landing=getShapes()[step.piece][block.rot].map(([x,y])=>[x+block.pos.x,y+g.ghostPiece.pos.y]);
          if(!landing.every(([x,y])=>step.cells.some(([a,b])=>x===a && y===b))){reply(id,'Landing changed');return;}
          g.hardDrop(g.timestamp());lastLock=performance.now();
          reply(id,g.placedBlocks===expected.placed?'Drop was not accepted':'');return;
        }
        const action=path[0];
        if(action==='left'||action==='right')g.moveCurrentBlock(action==='left'?-1:1,false,0);
        else if(action==='down')g.gravityStep(0,g.timestamp());
        else g.rotateCurrentBlock(action);
        g.updateGhostPiece(true);g.redrawAll();
        motionTimer=setTimeout(tick,Math.max(16,Math.min(90,remaining/(path.length+1))));
      }catch{reply(id,'Game controls unavailable');}
    }
    tick();
  });

},{once:true});
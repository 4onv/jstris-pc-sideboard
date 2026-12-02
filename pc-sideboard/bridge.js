(() => {
  const {fallback,matches,label}=pcHotkey;
  const practice=location.protocol==='file:';
  let binding=fallback, state=null, engine=null, timer=null, activeRound=null;
  let serial=0, awaiting=null, moving=null, activePlan=null, status='Off', lastPacket='', hideTimer;
  let locks=[];
  const panels=new Set();
  let badge;
  chrome.storage.local.get('autoplayKey').then(({autoplayKey})=>{binding=autoplayKey??fallback;});
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local' && changes.autoplayKey){binding=changes.autoplayKey.newValue??fallback;paint();}
  });
  const fire=(name,data)=>document.dispatchEvent(new CustomEvent('pc-sideboard:'+name,{detail:JSON.stringify(data??null)}));
  function safePost(p,data){try{p.postMessage(data);}catch{/* disconnected tab or panel */}}
  function meta(){return {available:practice,enabled:!!engine,status,key:label(binding),pps:locks.length>1?(1000*(locks.length-1)/(locks.at(-1)-locks[0])).toFixed(2):null};}
  function paint(){
    if(!engine && !badge)return;
    if(!badge){
      badge=document.createElement('button');badge.type='button';
      badge.style.cssText='position:fixed;bottom:12px;right:12px;z-index:2147483647;background:#17283e;color:white;border:1px solid #7894ae;border-radius:5px;padding:7px 11px;font:13px system-ui;cursor:pointer';
      badge.onclick=()=>{if(engine)stop('Off');};
      document.documentElement.appendChild(badge);
    }
    clearTimeout(hideTimer);badge.hidden=false;
    const m=meta();badge.textContent=engine?'PC autoplay · '+(m.pps?m.pps+' PPS':'On')+' · '+m.key+' to stop':'PC autoplay · '+status;
    if(!engine)hideTimer=setTimeout(()=>{badge.hidden=true;},2200);
  }
  function panelState(force=false){
    if(!state)return;
    const packet={...state,autoplay:meta(),autoPlan:activePlan};
    const text=JSON.stringify(packet);
    if(force || lastPacket!==text){lastPacket=text;for(const port of panels)safePost(port,packet);}
  }
  function poll(){
    if((engine||panels.size) && timer===null){timer=setInterval(()=>fire('read'),55);}
    if(!engine && !panels.size && timer!==null){clearInterval(timer);timer=null;}
  }
  function stop(reason){
    const old=engine;engine=null;activeRound=null;awaiting=null;moving=null;activePlan=null;serial++;
    status=reason;fire('cancel');old?.disconnect();paint();panelState(true);poll();
  }
  function request(){
    if(!engine || moving!==null || awaiting || state?.status!=='live')return;
    const id=++serial;
    const expected={placed:state.placed,round:state.round,piece:state.piece,hold:state.hold,queue:state.queue,board:state.board.join('')};
    awaiting={id,expected};engine.postMessage({id,state});
  }
  function toggle(){
    if(!practice)return;
    if(engine){stop('Off');return;}
    fire('read');
    if(document.hidden || state?.status!=='live'){status='Start a PC Mode round';panelState(true);return;}
    const p=chrome.runtime.connect({name:'pc-autoplay'});engine=p;
    activeRound=state.round;status='Planning';locks=[];activePlan=null;fire('arm');
    p.onDisconnect.addListener(()=>{void chrome.runtime.lastError;if(engine===p)stop('Planner disconnected');});
    p.onMessage.addListener(({id,plan})=>{
      if(engine!==p || !awaiting || awaiting.id!==id)return;
      const expected=awaiting.expected;awaiting=null;
      if(!plan?.steps?.length){stop(plan?.kind==='error'?'Planner unavailable':'No PC route found');return;}
      moving=id;activePlan=plan;status='Playing';panelState(true);
      fire('place',{id,expected,step:plan.steps[0]});
    });
    poll();paint();panelState(true);request();
  }
  document.addEventListener('pc-sideboard:state',event=>{
    if(typeof event.detail!=='string'||event.detail.length>18000)return;
    try{state=JSON.parse(event.detail);}catch{return;}
    if(engine && (state.status!=='live' || activeRound!==state.round)){stop('Round stopped');return;}
    panelState();request();
  });
  document.addEventListener('pc-sideboard:finished',event=>{
    if(!engine)return;
    let msg;try{msg=JSON.parse(event.detail);}catch{return;}
    if(msg.id!==moving)return;
    moving=null;activePlan=null;
    if(msg.reason && msg.reason!=='stale'){stop(msg.reason);return;}
    if(!msg.reason){locks.push(performance.now());if(locks.length>12)locks.shift();}
    status='Planning';paint();fire('read');
  });
  window.addEventListener('keydown',event=>{
    if(!practice || !matches(event,binding) || event.isComposing || event.composedPath().some(el=>el?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName)))return;
    if(!engine){fire('read');if(state?.status!=='live')return;}
    event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)toggle();
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden && engine)stop('Tab hidden');});
  window.addEventListener('pagehide',()=>{if(engine)stop('Tab closed');});
  chrome.runtime.onConnect.addListener(port=>{
    if(port.name!=='pc-sideboard')return;
    panels.add(port);port.onMessage.addListener(m=>{if(m.type==='toggle')toggle();});
    port.onDisconnect.addListener(()=>{panels.delete(port);poll();});
    poll();fire('read');panelState(true);
  });
})();

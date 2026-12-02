const $=id=>document.getElementById(id);
const colors={I:'#65dce5',O:'#f5cf67',T:'#c59be8',J:'#759ff1',L:'#f6ad69',Z:'#ee9199',S:'#8fd1a4',X:'#93a4b7'};
const empty=()=>Array(20).fill('..........');
let state=null, plan=null, chosen=0, worker=null, planKey='', port=null, binding=0, retry, windowId;
let revision=0,busy=false,pending=null;
let shortcut=pcHotkey.fallback,editing=false;
function showKey(){ $('shortcut').textContent=editing?'Press a key…':pcHotkey.label(shortcut); }
chrome.storage.local.get('autoplayKey').then(r=>{shortcut=r.autoplayKey??pcHotkey.fallback;showKey();});
chrome.storage.onChanged.addListener((c,area)=>{if(area==='local' && c.autoplayKey){shortcut=c.autoplayKey.newValue??pcHotkey.fallback;showKey();}});
$('shortcut').onclick=()=>{editing=true;showKey();$('keyHint').textContent='Esc cancels';};
$('shortcut').onblur=()=>{if(editing){editing=false;showKey();$('keyHint').textContent='';}};
$('auto').onclick=()=>port?.postMessage({type:'toggle'});
window.addEventListener('keydown',async e=>{
  if(editing){
    e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
    if(e.key==='Escape'){editing=false;showKey();$('keyHint').textContent='';return;}
    const picked=pcHotkey.capture(e);if(!picked)return;
    try{await chrome.storage.local.set({autoplayKey:picked});shortcut=picked;$('keyHint').textContent='Saved';}
    catch{$('keyHint').textContent='Could not save key';}
    editing=false;showKey();
  }else if(pcHotkey.matches(e,shortcut) && state){
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)port?.postMessage({type:'toggle'});
  }
},true);
$('ruler').replaceChildren(...Array.from({length:10},(_,i)=>Object.assign(document.createElement('span'),{textContent:String(i+1)})));
function drawBoard(){
  const c=$('board').getContext('2d'), cell=30;
  c.fillStyle='#0e1a2a';c.fillRect(0,0,300,600);
  let rows=(state?.board??empty()).map(r=>[...r]);
  const steps=plan?.steps??[];
  for(const step of steps.slice(0,chosen)){
    for(const [x,y] of step.cells) rows[y][x]=step.piece;
    rows=rows.filter(r=>r.includes('.'));
    while(rows.length<20) rows.unshift(Array(10).fill('.'));
  }
  function block(x,y,p){
    c.fillStyle=colors[p]??colors.X;c.fillRect(x*cell+1,y*cell+1,cell-2,cell-2);
  }
  for(let y=0;y<20;y++)for(let x=0;x<10;x++){
    if(rows[y][x]==='.'){c.fillStyle=y>=16?'#1d3449':'#152638';c.fillRect(x*cell+1,y*cell+1,cell-2,cell-2);}
    else block(x,y,rows[y][x]);
  }
  if(state && !chosen){
    const [x,y,r]=state.pose;
    for(const [dx,dy] of state.shapes[state.piece][r])block(x+dx,y+dy,state.piece);
  }
  const target=steps[chosen];
  if(target)for(const [x,y] of target.cells){
    c.fillStyle='#ffe1bc44';c.fillRect(x*cell+2,y*cell+2,26,26);
    c.strokeStyle='#ffdeb8';c.lineWidth=3;c.strokeRect(x*cell+3,y*cell+3,24,24);
  }
  $('boardTitle').textContent=chosen?'Step '+(chosen+1)+' preview':'Board';
  $('back').hidden=!chosen;
}
function mini(piece){
  const box=document.createElement('div');box.className='mini';
  if(!piece){box.textContent='—';box.setAttribute('aria-label','Empty');return box;}
  const canvas=document.createElement('canvas');canvas.width=80;canvas.height=48;
  canvas.setAttribute('aria-label',piece);box.title=piece;box.append(canvas);
  const ctx=canvas.getContext('2d'),shape=state.shapes[piece][0],xs=shape.map(p=>p[0]),ys=shape.map(p=>p[1]);
  const ox=(80-16*(Math.max(...xs)+Math.min(...xs)+1))/2,oy=(48-16*(Math.max(...ys)+Math.min(...ys)+1))/2;
  ctx.fillStyle=colors[piece];
  for(const [x,y] of shape) ctx.fillRect(ox+x*16+1,oy+y*16+1,14,14);
  return box;
}
function guidance(){
  drawBoard();
  const steps=plan?.steps??[],step=steps[chosen];
  const count=plan?.setupMatches?.[chosen]??0;
  $('setupMatch').hidden=!count;
  $('setupMatch').textContent=count?'mkjl reached this shape at this bag phase in '+count+' sampled PCs.':'';
  $('save').hidden=!step || !plan.save;
  $('save').textContent=plan?.save?(plan.saveAssumed?'Projected save · ':'Save · ')+plan.save+(plan.virtualSave?' as the next active piece':' in hold'):'';
  $('routeTitle').textContent=step?(plan.kind==='solve'?'Perfect clear · '+steps.length+' placement'+(steps.length===1?'':'s'):'Conditional PC · '+steps.length+' placements'):'Next placement';
  $('steps').replaceChildren(...steps.map((s,i)=>{
    const b=document.createElement('button');b.textContent=(i+1)+' '+s.piece;
    b.title=(s.hold?'Hold, then place ':'Place ')+s.piece;
    b.setAttribute('aria-label','Preview step '+(i+1)+'. '+b.title);
    b.setAttribute('aria-pressed',String(chosen===i));b.onclick=()=>{chosen=i;guidance()};return b;
  }));
  if(!step){
    $('move').textContent=state?(plan?(plan.kind==='error'?'Search unavailable':'No PC route found'):'Searching for a PC…'):'Waiting for a board';
    $('detail').textContent=state?(plan?(plan.kind==='error'?'Refresh the game to reconnect.':'The search found no perfect clear within its limits.'):'Checking the visible pieces.'):'Open a Jstris PC Mode round to see placement guidance.';
    return;
  }
  const cols=step.cells.map(c=>c[0]+1),min=Math.min(...cols),max=Math.max(...cols);
  $('move').textContent=(step.hold?'Hold → ':'')+step.piece+' · '+(min===max?'column '+min:'columns '+min+'–'+max);
  $('detail').textContent=plan.kind==='solve'?'The visible pieces can finish this PC.':'This example needs '+[...plan.tail].join(' → ')+' after the preview.'+(plan.allReveals?' The first move has a PC continuation for all '+plan.allReveals+' legal reveal orders.':plan.sampled?' The first move reached a PC in '+plan.supported+' of '+plan.sampled+' tested orders.':'');
}
$('back').onclick=()=>{chosen=0;guidance()};
function stopSearch(){revision++;pending=null;planKey='';plan=null;chosen=0;}
function dispatch(){
  if(busy || !pending)return;
  if(!worker){
    worker=new Worker('worker.mjs',{type:'module'});
    worker.onmessage=({data})=>{
      if(data.id===revision && JSON.stringify(plan)!==JSON.stringify(data.plan)){
        plan=data.plan;chosen=0;guidance();
      }
      if(data.done){busy=false;dispatch();}
    };
    worker.onerror=()=>{
      worker?.terminate();worker=null;busy=false;
      plan={kind:'error',steps:[]};guidance();dispatch();
    };
  }
  busy=true;worker.postMessage(pending);pending=null;
}
function offline(message){
  $('auto').disabled=true;$('auto').textContent='Start autoplay';$('rate').textContent='1.75 PPS target';
  worker?.terminate();worker=null;busy=false;
  stopSearch();state=null;$('status').textContent='Offline';$('status').className='';
  $('notice').hidden=false;$('notice').textContent=message;$('open').hidden=false;
  $('pc').textContent='';$('hold').replaceChildren(mini(null));$('queue').replaceChildren();guidance();
}
function receive(s){
  if(s.status!=='live'){offline(s.status);return;}
  const auto=s.autoplay;
  $('auto').disabled=!auto?.available;$('auto').textContent=auto?.enabled?'Stop autoplay':'Start autoplay';
  $('rate').textContent=!auto?.available?'Open saved Jstris for autoplay':auto.enabled?(auto.pps?auto.pps+' PPS':auto.status):auto.status && auto.status!=='Off'?auto.status:'1.75 PPS target';
  const key=JSON.stringify([s.board,s.piece,s.hold,s.queue,s.height,s.canHold,s.holdEnabled,s.placed,s.pcs,s.round,s.bag,s.history,s.pose[1]>12?s.pose:null,auto?.enabled]);
  state=s;
  $('notice').hidden=true;$('status').textContent='Synced';$('status').className='live';$('open').hidden=true;
  $('pc').textContent=s.pcs<100?s.pcs+' / 100 PCs':s.pcs+' PCs';
  if(key===planKey){
    if(auto?.enabled && JSON.stringify(plan)!==JSON.stringify(s.autoPlan)){plan=s.autoPlan;chosen=0;guidance();}
    else drawBoard();
    return;
  }
  stopSearch();planKey=key;
  $('hold').replaceChildren(mini(s.hold));$('queue').replaceChildren(...[...s.queue].map(mini));guidance();
  if(auto?.enabled){worker?.terminate();worker=null;busy=false;plan=s.autoPlan;guidance();}
  else{pending={id:revision,state:s};dispatch();}
}
async function connect(){
  const generation=++binding;
  clearTimeout(retry);port?.disconnect();port=null;
  offline('Looking for a Jstris game in this tab…');
  try{
    const [tab]=await chrome.tabs.query({active:true,windowId});
    if(generation!==binding || !tab?.id)return;
    const live=chrome.tabs.connect(tab.id,{name:'pc-sideboard'});port=live;
    live.onMessage.addListener(s=>{if(generation===binding)receive(s)});
    live.onDisconnect.addListener(()=>{
      void chrome.runtime.lastError;
      if(generation!==binding)return;
      port=null;offline('Open PC Mode in this tab. If Jstris is already open, refresh the page.');
      retry=setTimeout(connect,2500);
    });
  }catch{if(generation===binding)offline('Open a Jstris PC Mode tab to connect.');}
}
windowId=(await chrome.windows.getCurrent()).id;
chrome.tabs.onActivated.addListener(info=>{if(info.windowId===windowId)connect()});
chrome.tabs.onUpdated.addListener((_,change,tab)=>{if(change.status==='complete' && tab.active && tab.windowId===windowId)connect()});
connect();

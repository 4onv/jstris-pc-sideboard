import {planPosition} from './planner.mjs';
chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true}).catch(console.error);
chrome.runtime.onConnect.addListener(port=>{
  if(port.name!=='pc-autoplay' || !port.sender?.tab || !port.sender.url?.startsWith('file:///'))return;
  let connected=true;
  port.onDisconnect.addListener(()=>{connected=false;});
  port.onMessage.addListener(async({state,id})=>{
    let plan;
    try{plan=await planPosition(state);}
    catch{plan={kind:'error',steps:[]};}
    if(connected)port.postMessage({plan,id});
  });
});

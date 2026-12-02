import {planPosition} from './planner.mjs';
self.onmessage=async({data:{state,id}})=>{
  try{
    const plan=await planPosition(state,plan=>self.postMessage({id,plan,done:false}));
    self.postMessage({id,plan,done:true});
  }catch{self.postMessage({id,plan:{kind:'error',steps:[]},done:true});}
};
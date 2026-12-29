import {localModels} from './local-models.mjs';
import {assistantOptions} from './assistant-catalog.mjs';
import {resolveExecutable} from './adapters.mjs';

const endpoint='http://127.0.0.1:11434/api/';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export function downloads(request=fetch,cli=()=>resolveExecutable('ollama')){
  let job=null,controller=null;
  async function installed(){
    try{
      const response=await request(endpoint+'tags',{redirect:'error',signal:AbortSignal.timeout(5000)});
      if(!response.ok)throw Error();
      const {models}=await response.json();
      return models.map(m=>m.name);
    }catch{throw fail('Start Ollama from Model Services, then refresh.',503);}
  }
  async function pull(id,signal){
    const response=await request(endpoint+'pull',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:id,stream:true}),redirect:'error',signal});
    if(!response.ok)throw Error();
    let pending='';
    const decoder=new TextDecoder();
    function parse(line){
      if(!line.trim())return;
      const event=JSON.parse(line);
      if(event.error)throw Error();
      if(event.status==='success')job.phase='verifying';
      if(Number.isSafeInteger(event.total)&&Number.isSafeInteger(event.completed)&&event.total>0){
        job.phase='downloading';
        job.layerPercent=Math.min(100,Math.max(0,Math.floor(event.completed/event.total*100)));
      }
    }
    for await(const bytes of response.body){
      pending+=decoder.decode(bytes,{stream:true});
      const lines=pending.split('\n');
      pending=lines.pop();
      if(pending.length>65536)throw Error();
      for(const line of lines)parse(line);
    }
    parse(pending+decoder.decode());
    if(job.phase!=='verifying'||!(await installed()).includes(id))throw Error();
    signal.throwIfAborted();
    job.phase='installed';
  }
  return {
    close(){controller?.abort();},
    async perform({action,id}){
      if(action==='status')return {job};
      if(action==='list'){
        const tags=await installed().catch(()=>null);
        return {models:localModels,installed:tags||[],online:!!tags,cli:!!cli(),job};
      }
      if(!localModels.some(m=>m.id===id))throw fail('Choose a listed local model.');
      if(action==='cancel'){
        if(!controller||id!==job.id)throw fail('No matching download.',409);
        controller.abort();
        return {job};
      }
      if(action==='adapter'){
        if(!cli()||!(await installed()).includes(id))throw fail('Install this model and Ollama first.');
        return assistantOptions('ollama',[id])[0];
      }
      if(action!=='pull')throw fail('Unknown download action.');
      if(!cli())throw fail('Install the Ollama CLI first.');
      if(controller)throw fail('A download is already running.',409);
      controller=new AbortController();
      const signal=controller.signal;
      job={id,phase:'starting'};
      try{
        if((await installed()).includes(id)){job.phase='installed';controller=null;return {job};}
        signal.throwIfAborted();
      }catch(err){controller=null;job.phase=signal.aborted?'cancelled':'failed';throw err;}
      pull(id,AbortSignal.any([signal,AbortSignal.timeout(7200000)]))
        .catch(()=>{job.phase=signal.aborted?'cancelled':'failed';})
        .finally(()=>{controller=null;});
      return {job};
    }
  };
}

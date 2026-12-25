import {Worker} from 'node:worker_threads';
import {resolveContext} from './context.mjs';
import {privatePath} from './ide.mjs';

export function languageTools(){
  let worker,sequence=0,timer;
  const pending=new Map();
  function close(){
    clearTimeout(timer);
    worker?.terminate();
    worker=null;
    for(const request of pending.values())request.reject(new Error('Language service stopped.'));
    pending.clear();
  }
  function perform(root,body){
    resolveContext(root,body.path,false,true);
    if(privatePath(body.path)||!/\.[cm]?[jt]sx?$/i.test(body.path)||typeof body.content!=='string'||body.content.length>300000||
      !Number.isInteger(body.position)||body.position<0||body.position>body.content.length||pending.size>=16)
      throw Object.assign(new Error('Language tools unavailable for this document.'),{status:400});
    clearTimeout(timer);
    if(!worker){
      const instance=new Worker(new URL('./desktop/language-service.mjs',import.meta.url),{env:{},resourceLimits:{maxOldGenerationSizeMb:384}});
      worker=instance;
      instance.on('message',({id,error,value})=>{
        if(worker!==instance)return;
        const request=pending.get(id);
        pending.delete(id);
        if(error)request?.reject(new Error(error));else request?.resolve({value});
        if(!pending.size)timer=setTimeout(close,120000).unref();
      });
      instance.once('error',()=>{if(worker===instance)close();});
      instance.once('exit',()=>{if(worker===instance)close();});
    }
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      pending.set(id,{resolve,reject});
      worker.postMessage({id,root,body});
    });
  }
  return {perform,close};
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {downloads} from '../local-downloads.mjs';
import {localModels} from '../local-models.mjs';

const id='qwen3:0.6b',tick=()=>new Promise(r=>setImmediate(r));
const tags=names=>Response.json({models:names.map(name=>({name}))});
test('catalog has unique local tags and meaningful model sizes',()=>{
 assert.ok(localModels.length>=70);
 assert.equal(new Set(localModels.map(m=>m.id)).size,localModels.length);
 for(const m of localModels){
  assert.match(m.id,/^[a-z0-9.-]+:[a-z0-9.-]+$/);
  assert.ok(m.bytes>1000000);
 }
});
test('only listed tags can download or become assistants after verification',async()=>{
 let installed=false,count=0;
 const lib=downloads(async(url,opts)=>{
   assert.equal(opts.redirect,'error');
   if(url.endsWith('/tags'))return tags(installed?[id]:[]);
   assert.equal(url,'http://127.0.0.1:11434/api/pull');
   assert.deepEqual(JSON.parse(opts.body),{model:id,stream:true});
   count++;
   installed=true;
   return new Response('{"total":100,"completed":50}\n{"status":"success"}');
 },()=>true);
 await assert.rejects(lib.perform({action:'pull',id:'foo:cloud'}),/listed/);
 await assert.rejects(lib.perform({action:'adapter',id}),/Install/);
 await lib.perform({action:'pull',id});
 await tick();
 assert.equal((await lib.perform({action:'status'})).job.phase,'installed');
 assert.deepEqual((await lib.perform({action:'adapter',id})).reviewArgs,['run',id]);
 await lib.perform({action:'pull',id});
 assert.equal(count,1);
});
test('serialize pulls and support cancellation without creating an agent',async()=>{
 const lib=downloads((url,opts)=>url.endsWith('/tags')?tags([]):new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error()))),()=>true);
 await lib.perform({action:'pull',id});
 await assert.rejects(lib.perform({action:'pull',id}),/already running/);
 await lib.perform({action:'cancel',id});
 await tick();
 assert.equal((await lib.perform({action:'status'})).job.phase,'cancelled');
});
test('offline catalog remains visible and a missing success event fails safely',async()=>{
 const offline=downloads(async()=>{throw Error();},()=>true);
 assert.equal((await offline.perform({action:'list'})).online,false);
 const lib=downloads(async url=>url.endsWith('/tags')?tags([]):new Response('{"error":"private server text"}'),()=>true);
 await lib.perform({action:'pull',id});
 await tick();
 assert.deepEqual((await lib.perform({action:'status'})).job,{id,phase:'failed'});
});

// Offline integration tests. All upstreams are temporary loopback fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

async function listen(server) {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

async function fixture(t,restricted=false) {
  const dataDir = mkdtempSync(path.join(tmpdir(),'uh-gateway-'));
  const records = [];
  const upstream = http.createServer(async (req,res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const body = JSON.parse(text);
    records.push({url:req.url,body,headers:req.headers});
    if(body.model==='slow'){await new Promise(resolve=>setTimeout(resolve,250));res.end('{}');return;}
    if(body.model==='duplicate'){res.writeHead(200,{'Content-Type':'text/event-stream'});res.end('data: {"usage":{"input_tokens":5}}\n'.repeat(2));return;}
    if (body.model === 'busy') { res.writeHead(429); res.end('private error'); return; }
    if (body.model === 'reject') { res.writeHead(401); res.end('private key error'); return; }
    if (body.stream) {
      res.writeHead(200,{'Content-Type':'text/event-stream'});
      res.write('data: {"response":{"usage":{"input_tokens":2,');
      res.end('"output_tokens":3}}}\n\ndata: [DONE]\n\n');
    } else res.end(JSON.stringify({reply:'private reply',usage:{prompt_tokens:11,completion_tokens:7}}));
  });
  const baseUrl = await listen(upstream)+'/v1';
  const previous = process.env;
  let app;
  try {
    process.env = {...previous, ULTHARNESS_OMNIROUTE_ONLY:restricted?'1':'0', OMNIROUTE_BASE_URL:baseUrl,
      OMNIROUTE_API_KEY:'upstream-only', ULTHARNESS_OMNIROUTE_MODEL:'pinned'};
    app = createApp({dataDir,root:dataDir,gatewayControl:'fixture'});
  } finally { process.env = previous; }
  t.after(async()=>{await app.close(); upstream.close(); rmSync(dataDir,{recursive:true,force:true});});
  const base = await listen(app.server);
  const post = async (route,body={},control='fixture') => fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Ultharness-Control':control},body:JSON.stringify(body)});
  const save = async (route,body) => {
    const res = await post(route,body);
    const data = await res.json();
    assert.ok(res.ok,data.error);
    return data;
  };
  const state = () => fetch(base+'/api/state').then(r=>r.json());
  const profile = restricted ? {id:'current'} : await save('integrations',{baseUrl,name:'Fixture',apiKey:'upstream-only'});
  const temp = http.createServer();
  const url = await listen(temp);
  const port = temp.address().port;
  await new Promise(resolve=>temp.close(resolve));
  await save('gateway/start',{port});
  const combo = (name,models,strategy='priority',id) => save('gateway/combo',{id,name,strategy,targets:models.map(model=>({profile:profile.id,baseUrl,model}))});
  const call = (token,model,stream=false,extra={}) => fetch(url+'/v1/'+(model?'responses':'models'),{method:model?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:model?JSON.stringify({...extra,model,stream,input:'private request ✨'}):undefined});
  return {records,post,save,state,combo,call};
}

test('desktop controls, key scope, fallback, metadata and reported quotas', async t=>{
  const {records,post,save,state,combo,call} = await fixture(t);
  assert.equal((await post('gateway/key',{name:'bad',scope:'*'},'wrong')).status,403);
  const {id} = await combo('coding',['busy','good']);
  await combo('other',['good']);
  const {token} = await save('gateway/key',{name:'Editor',scope:id,maxTokens:17});
  assert.equal((await call('wrong')).status,401);
  assert.deepEqual((await (await call(token)).json()).data.map(m=>m.id),['coding']);
  assert.equal((await call(token,'other')).status,404);
  assert.equal((await (await call(token,'coding')).json()).reply,'private reply');
  assert.deepEqual(records.map(r=>r.body.model),['busy','good']);
  assert.equal(records[1].headers.authorization,'Bearer upstream-only');
  assert.equal(records[1].body.input,'private request ✨');
  assert.equal((await call(token,'coding')).status,429);
  const g = (await state()).gateway;
  assert.deepEqual(g.logs[0].attempts.map(a=>a.usage),['unknown','reported']);
  assert.equal(new Set(g.logs[0].attempts.map(a=>a.attemptId)).size,2);
  assert.equal(g.keys[0].tokens,18);
  assert.equal(g.logs[0].tokens,18);
  assert.doesNotMatch(JSON.stringify(g),/private|upstream-only|uh_|"hash"/);
  await save('gateway/revoke',{id:g.keys[0].id});
  assert.equal((await call(token)).status,401);
});

test('streamed usage, round robin previews, limits, and non-retryable errors',async t=>{
  const {records,save,state,combo,call} = await fixture(t);
  const {id} = await combo('pair',['first','second'],'round-robin');
  await combo('denied',['reject','second']);
  const {token} = await save('gateway/key',{name:'IDE',scope:'*',maxRequests:3});
  assert.equal((await save('gateway/preview',{id})).targets[0].model,'first');
  assert.match(await (await call(token,'pair',true)).text(),/\[DONE\]/);
  await (await call(token,'pair',true)).text();
  const denied = await call(token,'denied');
  assert.equal(denied.status,401);
  assert.doesNotMatch(await denied.text(),/private/);
  assert.deepEqual(records.map(r=>r.body.model),['first','second','reject']);
  assert.equal((await state()).gateway.keys[0].tokens,10);
  assert.equal((await call(token,'pair')).status,429);
  await save('gateway/clear');
  assert.equal((await call(token,'pair')).status,429);
  await save('gateway/stop');
  assert.equal((await state()).gateway.running,false);
});

test('task previews pin the combo without contacting its models',async t=>{
  const {records,save,state,combo,post} = await fixture(t);
  const {id} = await combo('task',['first','second']);
  const task = {title:'Preview',agentId:'agent_codex',projectId:'project_home',route:'combo:'+id};
  const preview = await save('tasks/preview',task);
  assert.equal(preview.routing.model,'task');
  assert.equal(preview.routing.targets.length,2);
  await save('gateway/toggle',{id});
  assert.equal((await post('tasks/preview',task)).status,400);
  assert.equal(records.length,0);
  assert.equal((await state()).gateway.logs.length,0);
});

test('OmniRoute-only mode pins all access and refuses model overrides', async t=>{
  const {post,save,state,call,records} = await fixture(t,true);
  const {gateway:g} = await state();
  assert.deepEqual(g.combos.map(c=>c.name),['pinned']);
  assert.equal((await post('gateway/key',{scope:'*',name:'all'})).status,400);
  assert.equal((await post('gateway/combo',{name:'alternate'})).status,409);
  const {token} = await save('gateway/key',{scope:g.combos[0].id,name:'restricted'});
  assert.equal((await call(token,'alternate')).status,404);
  assert.equal((await call(token,'pinned',false,{models:['alternate']})).status,400);
  assert.equal((await call(token,'pinned')).status,200);
  assert.deepEqual(records.map(r=>r.body.model),['pinned']);
});

test('weighted and fastest routing stay within their saved destinations',async t=>{
  const {save,state,combo,call,records,post} = await fixture(t);
  const {id} = await combo('speed',['one','two'],'fastest');
  const {token} = await save('gateway/key',{name:'IDE',scope:id});
  for (let i=0;i<2;i++) await (await call(token,'speed')).text();
  assert.deepEqual(records.map(r=>r.body.model),['one','two']);
  await combo('split',['one','two'],'weighted',id);
  const order = await save('gateway/preview',{id});
  assert.deepEqual(order.targets.map(t=>t.model).sort(),['one','two']);
  const profile = (await state()).integrations[0];
  await save('integrations/'+profile.id+'/delete');
  assert.ok((await state()).gateway.combos[0].targets.every(t=>t.missing));
  assert.equal((await call(token,'split')).status,503);
  assert.equal(records.length,2);
  assert.equal((await post('gateway/stop')).status,200);
});


test('launch with the previous gateway table preserves existing workspace data', async t=>{
  const dataDir = mkdtempSync(path.join(tmpdir(),'uh-upgrade-'));
  t.after(()=>rmSync(dataDir,{recursive:true,force:true}));
  const db = new DatabaseSync(path.join(dataDir,'workspace.sqlite'));
  db.exec("CREATE TABLE gateway(id INTEGER PRIMARY KEY, body TEXT NOT NULL); INSERT INTO gateway VALUES(1,'{}')");
  db.close();
  const app = createApp({dataDir,root:dataDir});
  await app.close();
  const check = new DatabaseSync(path.join(dataDir,'workspace.sqlite'),{readOnly:true});
  assert.equal(check.prepare('SELECT body FROM gateway WHERE id=1').get().body,'{}');
  assert.ok(check.prepare('SELECT body FROM state WHERE id=1').get());
  check.close();
});

test('quota serializes concurrent dispatch and keeps missing usage unknown',async t=>{
  const {save,state,combo,call}=await fixture(t);
  await combo('one',['slow']);
  await combo('two',['duplicate']);
  const {token}=await save('gateway/key',{name:'Scoped',scope:'*',maxTokens:30});
  const responses=await Promise.all([call(token,'one'),call(token,'one')]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,429]);
  await Promise.all(responses.map(r=>r.text()));
  await (await call(token,'two',true)).text();
  const [partial,missing]=(await state()).gateway.logs;
  assert.equal(partial.tokens,5);
  assert.equal(partial.usage,'partial');
  assert.equal(missing.tokens,null);
  assert.equal(missing.usage,'unknown');
});

test('revoking an active key cancels the upstream without fallback',async t=>{
  const {save,state,combo,call,records}=await fixture(t);
  await combo('cancel',['slow','good']);
  const {token}=await save('gateway/key',{name:'Temporary',scope:'*'});
  const id=(await state()).gateway.keys[0].id;
  const response=call(token,'cancel');
  for(let n=0;n<50&&!records.length;n++)await new Promise(resolve=>setTimeout(resolve,3));
  assert.equal(records.length,1);
  await save('gateway/revoke',{id});
  assert.equal((await response).status,499);
  assert.equal(records.length,1);
  assert.equal((await state()).gateway.logs[0].attempts[0].reason,'Cancelled');
});

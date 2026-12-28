import {setTimeout as delay} from 'node:timers/promises';
import http from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import { modelId, normalizeBaseUrl } from './routing.mjs';
import { localDay } from './usage.mjs';

const invalid = (message, status = 400) => Object.assign(new Error(message), { status });
const digest = value => createHash('sha256').update(value).digest('hex');
const secret = () => 'uh_' + randomBytes(32).toString('base64url');
const now = () => new Date().toISOString();
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const strategies = ['priority', 'round-robin', 'weighted', 'fastest'];
const limit = value => {
  if (!value) return null;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1 || n > 1e9) throw invalid('Use a positive whole number or leave the limit blank.');
  return n;
};

function order(combo, history, advance) {
  const targets = [...combo.targets];
  if (combo.strategy === 'round-robin') {
    const start = combo.cursor % targets.length;
    if (advance) combo.cursor = (start + 1) % targets.length;
    return targets.slice(start).concat(targets.slice(0, start));
  }
  if (combo.strategy === 'weighted') {
    let draw = Math.random() * targets.reduce((n,t) => n + t.weight, 0);
    const index = targets.findIndex(t => (draw -= t.weight) < 0);
    targets.unshift(...targets.splice(index, 1));
  }
  if (combo.strategy === 'fastest') {
    const times = new Map();
    for (const row of history) for (const t of row.attempts) {
      if (t.status === 200 && !times.has(t.id)) times.set(t.id, t.ms);
    }
    targets.sort((a,b) => (times.get(a.id) ?? -1) - (times.get(b.id) ?? -1));
  }
  return targets;
}

// Inspect only usage fields. The byte stream passes through unchanged.
async function* meter(stream, record, sse) {
  const decoder = new TextDecoder();
  let pending = '';
  function parse(text) {
    let data;
    try { data = JSON.parse(text); } catch { return; }
    const u = data?.usage || data?.response?.usage || data?.message?.usage;
    if (!u) return;
    const input = u.prompt_tokens ?? u.input_tokens;
    const output = u.completion_tokens ?? u.output_tokens;
    if (Number.isFinite(input)) record.input = count(input) + count(u.cache_read_input_tokens) + count(u.cache_creation_input_tokens);
    if (Number.isFinite(output)) record.output = count(output);
    const cached=u.input_tokens_details?.cached_tokens??u.prompt_tokens_details?.cached_tokens??u.cache_read_input_tokens;
    const reasoning=u.output_tokens_details?.reasoning_tokens??u.completion_tokens_details?.reasoning_tokens;
    if(Number.isFinite(cached))record.cached=count(cached);
    if(Number.isFinite(reasoning))record.reasoning=count(reasoning);
    record.tokens = count(u.total_tokens) || ((record.input ?? 0) + (record.output ?? 0) || null);
    if (record.tokens === null && (u.total_tokens===0||record.input===0||record.output===0)) record.tokens=0;
    record.usage=Number.isFinite(u.total_tokens)||(record.input!=null&&record.output!=null)?'reported':record.tokens!=null?'partial':'unknown';
  }
  for await (const chunk of stream) {
    if (pending !== null) {
      pending += decoder.decode(chunk, {stream:true});
      if (sse) {
        const lines = pending.split('\n');
        pending = lines.pop();
        for (const line of lines) if (line.startsWith('data:')) parse(line.slice(5));
      }
      if (pending.length > 4_000_000) pending = null;
    }
    yield chunk;
  }
  if (pending) parse((sse ? pending.replace(/^data:/,'') : pending) + decoder.decode());
}

export function createGateway({ db, profiles, keyFor, broadcast, locked, readBody }) {
  // Scope client keys and traffic to the exact locked route, separate from unrestricted mode.
  const scope = locked ? digest(locked.baseUrl + '\n' + locked.model) : 'workspace';
  db.exec('CREATE TABLE IF NOT EXISTS gateway_scopes (scope TEXT PRIMARY KEY, body TEXT NOT NULL)');
  const saved = db.prepare('SELECT body FROM gateway_scopes WHERE scope=?').get(scope);
  const data = saved ? JSON.parse(saved.body) : { port:20129, keys:[], combos:[], logs:[] };
  if (locked) {
    const target = {id:scope, profile:'current', name:'OmniRoute', model:locked.model, baseUrl:locked.baseUrl, credentialEnv:'', weight:1};
    data.combos = [{id:scope, revision:scope, name:locked.model, enabled:true, strategy:'priority', targets:[target], cursor:0}];
  }
  const write = db.prepare('INSERT OR REPLACE INTO gateway_scopes(scope,body) VALUES(?,?)');
  const save = () => { write.run(scope,JSON.stringify(data)); broadcast(); };
  const sessions = new Map(), pending = new Map();
  let listener, changing = false;
  const base = () => 'http://127.0.0.1:' + data.port + '/v1';
  const running = () => !!listener?.listening;
  const resolve = t => profiles().find(p => p.id === t.profile && p.baseUrl === t.baseUrl && (p.credentialEnv || '') === t.credentialEnv);
  const comboById = id => data.combos.find(c => c.id === id);
  const totals = (k, day = localDay()) => k.day === day ? {requests:k.requests,tokens:k.tokens} : {requests:0,tokens:0};
  function snapshot() {
    return {
      running:running(), port:data.port, baseUrl:base(), active:[...pending.values()].map(p => p.row),
      keys:data.keys.map(({hash, ...k}) => ({...k,...totals(k)})),
      combos:data.combos.map(c => ({...c, targets:c.targets.map(t => ({...t, missing:!resolve(t)}))})),
      logs:data.logs
    };
  }
  function saveCombo(body) {
    const old = comboById(body.id);
    if (body.id && !old) throw invalid('Combo no longer exists.');
    if (!old && data.combos.length >= 50) throw invalid('Save up to 50 combos.');
    const name = String(body.name || '').trim();
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(name) || data.combos.some(c => c !== old && c.name === name)) throw invalid('Choose a unique model alias using letters, numbers, dots, underscores or hyphens.');
    if (!strategies.includes(body.strategy) || !Array.isArray(body.targets) || !body.targets.length || body.targets.length > 12) throw invalid('Choose a strategy and 1 to 12 targets.');
    const targets = body.targets.map(t => {
      const p = profiles().find(p => p.id === t.profile);
      const model = modelId(t.model);
      if (!p || !model || normalizeBaseUrl(p.baseUrl) !== p.baseUrl || p.baseUrl !== t.baseUrl) throw invalid('Review the endpoint and model for each target.');
      const weight = Number(t.weight ?? 1);
      if (!Number.isInteger(weight) || weight < 1 || weight > 100) throw invalid('Weights must be between 1 and 100.');
      return { id:digest(p.baseUrl + '\n' + model), profile:p.id, name:p.name, baseUrl:p.baseUrl, credentialEnv:p.credentialEnv || '', model, weight };
    });
    if (new Set(targets.map(t => t.id)).size !== targets.length) throw invalid('Remove duplicate model and endpoint pairs.');
    const combo = {id:old?.id || randomUUID(), revision:randomUUID(), name, strategy:body.strategy, enabled:old?.enabled ?? true, targets, cursor:0};
    if (old) data.combos[data.combos.indexOf(old)] = combo;
    else data.combos.push(combo);
    save();
    return {id:combo.id};
  }
  async function manage(action, body) {
    if (locked && !['start','stop','key','revoke','preview','clear'].includes(action)) throw invalid('Only the pinned OmniRoute combo is available.',409);
    if (changing) throw invalid('Wait for the gateway to finish switching.',409);
    if (action === 'start') {
      if (running()) throw invalid('Already listening.');
      if (locked && !keyFor(locked)) throw invalid('Restore the restricted OmniRoute key first.');
      if (locked && Number(new URL(locked.baseUrl).port) === Number(body.port)) throw invalid('Choose a different port from OmniRoute.');
      const port = Number(body.port);
      if (!Number.isInteger(port) || port < 1024 || port > 65535) throw invalid('Choose a port from 1024 to 65535.');
      changing = true;
      try {
        listener = http.createServer({ requestTimeout:30000 }, handle);
        listener.listen(port, '127.0.0.1');
        await once(listener,'listening');
        data.port = port;
      } catch { listener = null; throw invalid('Cannot open that local port. Choose another.',409); }
      finally { changing = false; }
    } else if (action === 'stop') {
      if (pending.size || sessions.size) throw invalid('Wait for active requests and tasks to finish.',409);
      await close();
    } else if (action === 'combo') return saveCombo(body);
    else if (action === 'toggle' || action === 'delete' || action === 'preview') {
      const c = comboById(body.id);
      if (!c) throw invalid('Combo no longer exists.');
      if (action === 'preview') return {targets:order(c,data.logs,false)};
      if (action === 'toggle') c.enabled = !c.enabled;
      else {
        data.combos = data.combos.filter(x => x !== c);
        data.keys = data.keys.filter(k => k.scope !== c.id);
      }
    } else if (action === 'key') {
      const name = String(body.name || '').trim();
      if (!name || name.length > 60 || data.keys.length >= 100) throw invalid('Name your key. Save up to 100 keys.');
      if ((locked || body.scope !== '*') && !comboById(body.scope)) throw invalid('Choose a combo for this key.');
      const token = secret();
      const key = {id:randomUUID(), name, scope:body.scope, hash:digest(token), suffix:token.slice(-4), createdAt:now(),
        maxRequests:limit(body.maxRequests), maxTokens:limit(body.maxTokens), requests:0, tokens:0};
      data.keys.push(key);
      save();
      return {token};
    } else if (action === 'revoke') {
      data.keys = data.keys.filter(k => k.id !== body.id);
      for(const {row,controller} of pending.values())if(row.keyId===body.id)controller.abort();
    }
    else if (action === 'clear') data.logs = [];
    else throw invalid('Unknown gateway action.',404);
    save();
    return {ok:true};
  }

  function taskRoute(id) {
    const c = comboById(id);
    if (locked || !running() || !c?.enabled || c.targets.some(t => !resolve(t))) throw invalid('Start the local gateway and check the selected combo before using it.');
    return {provider:'compatible', name:'Ultharness combo', model:c.name, comboId:id, revision:c.revision, baseUrl:base(), strategy:c.strategy, targets:c.targets};
  }
  function issueSession(route, task) {
    const current = taskRoute(route.comboId);
    if (current.revision !== route.revision || current.baseUrl !== route.baseUrl) throw invalid('This combo changed. Create a new task to review its targets.');
    const token = secret();
    const hash = digest(token);
    sessions.set(hash, {name:'Task UH-' + task.number, scope:route.comboId, revision:route.revision, taskId:task.id});
    return {token, release:() => sessions.delete(hash)};
  }

  async function handle(req,res) {
    const controller = new AbortController();
    res.on('close', () => { if (!res.writableFinished) controller.abort(); });
    res.setHeader('Cache-Control','no-store');
    const send = (status, body) => {
      res.writeHead(status, {'Content-Type':'application/json'});
      res.end(JSON.stringify(body));
    };
    const reject = (status, message) => send(status, {error:{message,type:'gateway_error'}});
    let row, key;
    try {
      if (req.headers.origin || !['127.0.0.1:'+data.port,'localhost:'+data.port].includes(req.headers.host)) return reject(403,'Local SDK clients only.');
      const hash = digest(req.headers.authorization?.replace(/^Bearer /i,'') || req.headers['x-api-key'] || '');
      const lookup = () => sessions.get(hash) || data.keys.find(k => k.hash === hash);
      key = lookup();
      if (!key) return reject(401,'Provide a valid Ultharness client key.');
      const allowed = c => c.enabled && (key.scope === '*' || key.scope === c.id) && (!key.revision || c.revision === key.revision);
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && path === '/v1/models') return send(200,{object:'list',data:data.combos.filter(allowed).map(c => ({id:c.name,object:'model',owned_by:'ultharness'}))});
      if (req.method !== 'POST' || !['/v1/chat/completions','/v1/responses','/v1/messages'].includes(path)) return reject(404,'Unsupported endpoint.');
      const body = await readBody(req, 8_000_000);
      if (!running() || lookup() !== key || controller.signal.aborted) return reject(403,'Client access expired.');
      const combo = data.combos.find(c => c.name === body?.model && allowed(c));
      if (!combo) return reject(404,'Combo unavailable for this key.');
      if (locked) {
        const accepted = new Set(['model','messages','input','instructions','system','temperature','top_p','top_k','stream','stream_options','max_tokens','max_output_tokens','max_completion_tokens','stop','stop_sequences','tools','tool_choice','parallel_tool_calls','response_format','reasoning','text','store','include','previous_response_id','thinking','truncation','frequency_penalty','presence_penalty','seed','n']);
        if (Object.keys(body).some(field=>!accepted.has(field))) return reject(400,'Extra routing and request fields are disabled for the pinned combo.');
      }
      if (pending.size >= 16) return reject(429,'Gateway busy.');
      const day = localDay();
      if (day !== key.day) Object.assign(key, {day, requests:0,tokens:0});
      if ((key.maxRequests && key.requests >= key.maxRequests) || (key.maxTokens && key.tokens >= key.maxTokens)) return reject(429,'Daily client limit reached.');
      if(key.maxTokens&&[...pending.values()].some(p=>p.row.keyId===key.id))return reject(429,'Token quota awaiting usage. Try again shortly.');
      key.requests++;
      key.lastUsed = now();
      row = {id:randomUUID(), at:key.lastUsed, client:key.name, keyId:key.id, taskId:key.taskId, combo:combo.name, path,strategy:combo.strategy, attempts:[],tokens:null,usage:"unknown"};
      pending.set(row.id,{row,controller});
      const targets = order(combo,data.logs,true);
      save();
      let wait=0;
      for (const t of targets) {
        if(controller.signal.aborted||wait>5000)break;
        if(wait)await delay(wait,null,{signal:controller.signal});
        wait=0;
        if (controller.signal.aborted || lookup() !== key || comboById(combo.id) !== combo || !allowed(combo)) break;
        const p = resolve(t);
        const attempt = {attemptId:randomUUID(),startedAt:now(),usage:"unknown",tokens:null,id:t.id, profile:t.profile, name:t.name, model:t.model, status:0};
        row.attempts.push(attempt);
        const start = Date.now();
        try {
          if (!p || ['localhost','127.0.0.1','[::1]'].includes(new URL(t.baseUrl).hostname) && Number(new URL(t.baseUrl).port) === data.port) {
            attempt.reason = 'Check endpoint'; continue;
          }
          const apiKey = keyFor(p);
          if (!apiKey && (locked || p.provider === 'openrouter' || p.credentialEnv)) { attempt.reason = 'Missing credential'; continue; }
          const headers = {'Content-Type':'application/json'};
          if (path === '/v1/messages') {
            headers['anthropic-version'] = req.headers['anthropic-version'] || '2023-06-01';
            if (apiKey) headers['x-api-key'] = apiKey;
          } else if (apiKey) headers.Authorization = 'Bearer ' + apiKey;
          let upstream;
          try {
            broadcast();
            upstream = await fetch(t.baseUrl + path.slice(3), {method:'POST', headers, redirect:'error',
              signal:AbortSignal.any([controller.signal,AbortSignal.timeout(300000)]), body:JSON.stringify({...body,model:t.model})});
          } catch {
            attempt.ms = Date.now() - start;
            attempt.reason = controller.signal.aborted?'Cancelled':'Connection failed';
            wait=100+Math.random()*100;
            continue;
          }
          attempt.ms = Date.now() - start;
          attempt.status = upstream.ok ? 200 : upstream.status;
          if (!upstream.ok) {
            await upstream.body?.cancel();
            attempt.reason='HTTP '+upstream.status;
            if (upstream.status >= 500 || [408,429].includes(upstream.status)) {
              const hint=upstream.headers.get('retry-after');
              const retry=hint&&(/^\d+$/.test(hint)?Number(hint)*1000:Date.parse(hint)-Date.now());
              wait=Math.max(retry||0,Math.min(3000,100*2**(row.attempts.length-1))+Math.random()*100);
              continue;
            }
            row.status = upstream.status >= 400 ? upstream.status : 502;
            return reject(row.status,'Upstream rejected the request. Check the protocol, model and credentials.');
          }
          const sse = upstream.headers.get('content-type')?.includes('text/event-stream');
          res.writeHead(200, {'Content-Type':sse ? 'text/event-stream' : 'application/json', 'X-Content-Type-Options':'nosniff'});
          attempt.stream=sse?"started":"none";
          await pipeline(meter(upstream.body,row,sse),res);
          if(sse)attempt.stream='transport complete';
          row.status = 200;
          return;
        } finally {
          attempt.endedAt=now();
          attempt.durationMs=Date.now()-start;
          if(attempt.stream==='started')attempt.stream='interrupted';
          if(attempt.stream) {
            for(const field of ['input','output','cached','reasoning','tokens','usage'])attempt[field]=row[field];
            if(row.status!==200)attempt.reason=controller.signal.aborted?'Cancelled':'Response interrupted';
          }
        }
      }
      row.status = controller.signal.aborted ? 499 : 503;
      if (!res.destroyed) reject(row.status,'No available target. Check request logs.');
    } catch (error) {
      if (row) row.status = controller.signal.aborted ? 499 : 502;
      if (!res.headersSent && !res.destroyed) reject(controller.signal.aborted?499:error.status || 502, controller.signal.aborted?'Request cancelled.':error.status ? error.message : 'Gateway request failed.');
      else res.destroy();
    } finally {
      if (row) {
        row.ms = Date.now() - Date.parse(row.at);
        if (key.day === localDay(row.at)) key.tokens += row.tokens || 0;
        data.logs.unshift(row);
        data.logs.length = Math.min(500,data.logs.length);
        pending.delete(row.id);
        save();
      }
    }
  }

  async function close() {
    if (!listener) return;
    changing = true;
    for (const p of pending.values()) p.controller.abort();
    const closed = new Promise(resolve => listener.close(resolve));
    listener.closeAllConnections();
    await closed;
    while (pending.size) await new Promise(resolve => setTimeout(resolve,10));
    listener = null;
    changing = false;
  }
  return {snapshot, manage, taskRoute, issueSession, close, running};
}

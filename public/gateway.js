const strategies = {
  priority:['Priority','Try targets in the listed order.'],
  'round-robin':['Round robin','Rotate the first target on each request.'],
  weighted:['Weighted','Choose the first target by relative weight, then follow list order.'],
  fastest:['Fastest','Try unmeasured targets first, then prefer the quickest recent response headers.']
};
const fmt = n => n == null ? '—' : n.toLocaleString();
const number = values => values.reduce((sum,n) => sum + (n || 0),0);
const time = ms => ms == null ? '—' : ms < 1000 ? ms+' ms' : (ms/1000).toFixed(1)+' s';
const ok = row => row.status === 200;
const failed = row => row.status && !ok(row);
const limited = k => k.maxRequests && k.requests >= k.maxRequests || k.maxTokens && k.tokens >= k.maxTokens;

export function gatewayUI({getState,e,icon,openDialog,closeDialog,api,toast,refresh,render,taskForm,navigate,date}) {
  const gw = () => getState().gateway;
  const sources = () => {
    const {routing:r,integrations} = getState();
    return [{...r,id:'current',name:r.provider === 'openrouter' ? 'OpenRouter' : 'OmniRoute',model:r.defaultModel},...(r.locked ? [] : integrations)];
  };
  const canManage = () => !!window.ultharnessGatewayControl;
  const pinned = () => getState().routing.locked;
  const action = (name,label,id='',style='button',disabled=false) =>
    `<button type="button" class="${style}" data-action="gw-${name}" data-id="${e(id)}" ${disabled ? 'disabled':''}>${label}</button>`;
  const sections = {
    integrations: ['Provider tools', {providers:'Catalogs',topology:'Connection map'}],
    routing: ['Advanced routing', {combos:'Model combos',endpoints:'Local gateway',keys:'Client keys'}],
    usage: ['Gateway usage', {analytics:'Performance',requests:'Request logs'}]
  };
  const selected = {};
  const parent = key => Object.keys(sections).find(name=>Object.hasOwn(sections[name][1],key));
  function show(key) {
    const name = parent(key);
    if (!name) return;
    selected[name] = key;
    navigate(name);
    document.querySelector('#gw-section')?.scrollIntoView({block:'start'});
  }
  const link = (key,label,cls='text-link') => parent(key) ? action('show',label,key,cls) : `<a class="${cls}" href="#${key}">${label} ${icon('arrow')}</a>`;
  const chip = (text,color='') => `<span class="gw-chip ${color}"><i></i>${e(text)}</span>`;
  const head = (title,subtitle,controls='') => `<div class="gw-heading"><div><h2>${title}</h2><p>${subtitle}</p></div><div class="gw-tools">${controls}</div></div>`;
  const panel = (header,body) => `<section class="gw-panel">${header}${body}</section>`;
  const blank = (title,desc,cta='') => `<div class="gw-blank"><strong>${title}</strong><p>${desc}</p>${cta}</div>`;
  const search = placeholder => `<label class="gw-search">${icon('search')}<input type="search" id="gw-search" placeholder="${placeholder}" aria-label="${placeholder}" value="${e(filter)}"></label>`;
  let zoom = 1, filter = '', category = 'All', lastPage, period = '24h', mapPage = 0;
  const status = p => {
    const g = gw();
    if (g.active.some(r => r.attempts.at(-1)?.profile === p.id) || getState().tasks.some(t => t.status === 'running' && t.routeSnapshot?.baseUrl === p.baseUrl)) return ['Active','green'];
    const last = g.logs.find(r => r.attempts.some(t => t.profile === p.id));
    if (last && (!p.checkedAt || p.checkedAt < last.at)) {
      if (!ok(last.attempts.find(t => t.profile === p.id))) return ['Error','red'];
      if (Date.now()-Date.parse(last.at)<3600000) return ['Recent','amber'];
    }
    return p.status === 'error' ? ['Error','red'] : p.status === 'connected' ? ['Catalog ready','blue'] : ['Unchecked',''];
  };
  function topology() {
    const profiles = sources().map(p => ({...p, state:status(p)}));
    const apps = getState().installedApps.filter(a=>a.installed && a.agentId && (!pinned() || ['codex','claude'].includes(a.id))).map(a=>{
      const agent = getState().agents.find(x=>x.id === a.agentId);
      return {...a,cli:true,state:agent?.activeTaskId ? ['Active','green'] : agent?.enabled ? ['CLI installed','blue'] : ['Paused','']};
    });
    const all = pinned() ? [
      ...apps.slice(0,1), profiles[0], ...apps.slice(1),
      {id:'pinned',name:getState().routing.defaultModel,state:['Pinned combo','amber'],combo:true}
    ] : profiles.concat(apps);
    mapPage = Math.min(mapPage,Math.floor((all.length-1)/8));
    const nodes = all.slice(mapPage*8,mapPage*8+8);
    const positions = nodes.map((p,i) => {
      const left = i%2 === 0;
      const n = left ? Math.ceil(nodes.length/2) : Math.floor(nodes.length/2);
      return {...p,x:left ? 130:870,y:160 + (Math.floor(i/2)-(n-1)/2)*76,left};
    });
    const summary = ['Active','Error'].map(s=>all.filter(p=>p.state[0]===s).length);
    const controls = `${chip('Active','green')}${chip('Recent','amber')}${chip('Error','red')}`;
    const graph = `<div class="gw-map"><svg role="group" aria-label="Providers and installed agents" viewBox="0 0 1000 320" width="${zoom*100}%" xmlns="http://www.w3.org/2000/svg">
      ${positions.map(({x,y,left,state})=>`<path class="wire ${state[1]}" d="M500 160 C${left?270:730} 160 ${left?390:610} ${y} ${x} ${y}"/>`).join('')}
      <a href="#routing" data-action="gw-show" data-id="endpoints" class="hub"><rect x="395" y="122" width="210" height="76" rx="15"/><text x="500" y="155" text-anchor="middle">Ultharness</text><text x="500" y="178" text-anchor="middle" class="sub">${gw().running ? 'Listening · '+gw().port : 'Gateway off'}</text></a>
      ${positions.map(p=>`<a href="#${p.combo?'routing':'integrations'}" data-action="gw-node" data-id="${e(p.id)}" class="node ${p.state[1]}" transform="translate(${p.x-116},${p.y-29})"><title>${e(p.name+' · '+p.state[0])}</title><rect width="232" height="58" rx="11"/><circle cx="20" cy="29" r="5"/><text x="37" y="25">${e(p.name.length>21?p.name.slice(0,20)+'…':p.name)}</text><text class="sub" x="37" y="44">${p.state[0]}</text></a>`).join('')}
    </svg></div><div class="gw-map-tools">${action('zoom','−','out','gw-square',zoom<=1)}${action('zoom','Fit','fit','gw-square')}${action('zoom','+','in','gw-square',zoom>=2)}<span>${profiles.length} endpoint${profiles.length===1?'':'s'} · ${apps.length} installed agents</span>${all.length>8 ? action('map','Previous','prev','text-button',mapPage===0)+action('map','Next','next','text-button',(mapPage+1)*8>=all.length):''}</div>`;
    return panel(head('Provider topology',summary[0]+' active · '+summary[1]+' errors',controls),graph);
  }

  const providerTags = p => [p.id==='current'?'Current':'Saved', ['localhost','127.0.0.1','[::1]'].includes(new URL(p.baseUrl).hostname)?'Local':'Remote',...(status(p)[1]==='red'?['Errors']:[])];
  function providerList() {
    const profiles = sources().filter(p => (category==='All'||providerTags(p).includes(category)) && [p.name,p.baseUrl,p.model,...p.models].some(v=>v?.toLowerCase().includes(filter.toLowerCase())));
    return profiles.map(p=>`<article class="gw-provider"><div class="gw-row"><span class="gw-symbol">${icon('database')}</span><div><h3>${e(p.name)}</h3><p>${e(p.baseUrl)}</p></div>${chip(...status(p))}</div>
      <p>${providerTags(p).slice(0,2).join(' · ')} · ${p.keyConfigured ? 'Key configured':'No key'} · ${fmt(p.models.length)} models</p>
      <p>${e(p.error || p.model || 'No default model')}</p><div class="gw-tools">${action('catalog','Models',p.id,'button')}${action('check','Check catalog',p.id,'text-button')}${p.id==='current'?link('routing','Settings'):`<button class="text-button" data-action="integration-edit" data-id="${e(p.id)}">Edit</button>`}</div></article>`).join('') || blank('No matching providers','Try another model, name or category.');
  }
  function providers() {
    if (pinned()) {
      const r = getState().routing;
      const families = new Map();
      for (const model of r.models) {
        const prefix = model.includes('/') ? model.split('/')[0] : 'Aliases';
        families.set(prefix, (families.get(prefix)||0) + 1);
      }
      return panel(head('OmniRoute', 'Only the pinned combo is available for runs. Catalog entries show what the gateway advertises.',action('check','Check catalog','current','button primary')),
        '<div class="gw-grid">'+providerList()+'</div>')+
        panel(head('Model catalog',fmt(r.models.length)+' entries grouped by model prefix. Select a group to browse.',action('catalog','Search models','current')),
          '<div class="gw-grid">'+[...families].sort((a,b)=>b[1]-a[1]).map(([name,n])=>action('family',e(name)+' · '+n,name,'gw-provider')).join('')+'</div>');
    }
    return panel(head('Connected providers','Catalog checks only request model names. Inference and quota are separate.',`<button class="button" data-action="integration-import" ${getState().routing.locked?'disabled':''}>Import JSON</button>${action('check','Check all','all','button primary')}`),
      `<div class="gw-filter">${search('Search providers or model IDs')}${tabs(['All','Current','Saved','Local','Remote','Errors'],category,'category')}</div><div class="gw-grid" id="gw-results">${providerList()}</div>`);
  }
  function endpoints() {
    const g = gw();
    const example = 'curl '+g.baseUrl+'/models -H "Authorization: Bearer $ULTHARNESS_KEY"';
    return panel(head('Local gateway','Only available on this Mac while Ultharness is open.',chip(g.running?'Listening':'Stopped',g.running?'green':'')),
      `<div class="gw-endpoint"><code id="gw-url">${g.baseUrl}</code>${action('copy','Copy URL','gw-url')}${action(g.running?'stop':'start',g.running?'Stop gateway':'Start gateway','','button primary',!canManage())}</div>
      <p>Clients with a valid key may send requests without task approval. Each upstream can bill separately, including retries. Client limits are separate from workspace task budgets.</p>`)+
      panel(head('Client setup','Use the URL above, a client key and an enabled combo name.',link('keys','API keys')+link('combos','Combos')),
        `<p>Set ULTHARNESS_KEY in your shell, then list your available aliases without generating text.</p><div class="gw-endpoint"><code id="gw-snippet">${e(example)}</code>${action('copy','Copy command','gw-snippet')}</div>
        ${[['GET /models','Enabled aliases visible to your key'],['POST /chat/completions','OpenAI Chat Completions'],['POST /responses','OpenAI Responses, including Codex'],['POST /messages','Anthropic Messages']].map(([a,b])=>`<div class="gw-line"><code>${a}</code><p>${b}</p></div>`).join('')}
        <p>Use Authorization Bearer or x-api-key. Each upstream must support the same protocol. JSON and event streams pass through without format conversion.</p>`);
  }
  function keys() {
    const g = gw();
    return panel(head('Client keys','Daily limits reset at local midnight. Revoking a key blocks new requests.',action('key','Create key','','button primary',!canManage())),
      g.keys.map(k=>`<div class="gw-line"><div><strong>${e(k.name)}</strong> <code>••••${e(k.suffix)}</code><p>${e(g.combos.find(c=>c.id===k.scope)?.name || 'All combos')} · ${k.lastUsed ? 'Last used '+date(k.lastUsed):'Unused'}</p></div><div>${fmt(k.requests)} / ${fmt(k.maxRequests??Infinity)} requests<p>${fmt(k.tokens)} / ${fmt(k.maxTokens??Infinity)} reported tokens</p></div>${chip(limited(k)?'Limited':'Enabled',limited(k)?'amber':'green')}${action('revoke','Revoke',k.id,'text-button danger-text',!canManage())}</div>`).join('') || blank('No client keys','Create one per IDE or local application. Built-in Codex tasks use temporary access.'))+
      panel(head('Usage limits','Request limits count admitted requests, including errors. Token limits rely on upstream usage reports and can overshoot when reports are missing, delayed or concurrent.'),link('usage','Workspace task budgets'));
  }
  function targetRows(targets) {
    return targets.map((t,i)=>`<div class="gw-line"><b class="gw-number">${i+1}</b><div><strong>${e(t.name)}</strong><p>${e(t.baseUrl)}</p></div><code>${e(t.model)}</code>${t.missing?chip('Reconnect','red'):''}<small>Weight ${t.weight}</small></div>`).join('');
  }
  function combos() {
    const g = gw();
    if (pinned()) {
      const c = g.combos[0];
      return panel(head('Pinned combo','OmniRoute manages the upstream order. All local client keys are restricted to this route.',chip('OmniRoute only','amber')),
        targetRows(c.targets)+`<div class="gw-tools gw-bottom"><button class="button primary" data-action="new-ask">Quick Ask</button>${link('keys','Client keys')}${link('endpoints','Client setup')}${link('routing','Model routing')}</div>`)+
        panel(head('Using other providers','This desktop workspace has ULTHARNESS_OMNIROUTE_ONLY=1. To manage local combinations, change this setting to 0 in the app’s settings.env and restart. Existing restricted keys cannot access other routes.'),link('providers','Browse catalog'));
    }
    return panel(head('Model combos','Publish one name for a model or a group of fallback targets.',action('combo','Create combo','','button primary',!canManage())),
      `<p>Failures before streaming can send the same request to another listed provider. Check every destination. Previewing the order uses no tokens.</p>`)+
      (g.combos.map(c=>panel(head(e(c.name),strategies[c.strategy][0]+' · '+strategies[c.strategy][1],chip(c.enabled?'Enabled':'Paused',c.enabled?'green':'')+action('toggle',c.enabled?'Pause':'Enable',c.id,'button',!canManage())),
        targetRows(c.targets)+`<div class="gw-tools gw-bottom">${action('use','Ask Codex',c.id,'button primary',!g.running||!c.enabled||c.targets.some(t=>t.missing)||!canManage())}${action('preview','Preview order',c.id)}${action('combo','Edit',c.id)}${action('duplicate','Duplicate',c.id)}${action('delete','Remove',c.id,'text-button danger-text')}${g.running?'':link('endpoints','Start gateway')}</div>`)).join('') ||
        blank('Create your first route','Choose a provider, enter a model ID or pick one from its catalog.',link('providers','Browse providers')));
  }
  function tabs(values,selected,act) {
    return `<div class="gw-tabs">${values.map(v=>action(act,v,v,v===selected?'picked':'')).join('')}</div>`;
  }
  const recent = () => gw().logs.filter(r=>period==='All' || Date.now()-Date.parse(r.at)<(period==='24h'?1:7)*86400000);
  function traffic(rows) {
    return rows.map(r=>`<details data-preserve-key="gw-${r.id}" class="gw-log"><summary>${chip(r.status || 'Live',!r.status?'blue':ok(r)?'green':'red')}<span><strong>${e(r.combo)}</strong><p>${e(r.client)}</p></span><code>${r.path}</code><span>${fmt(r.tokens)} tok</span><span>${time(r.ms)}</span><small>${date(r.at)}</small>${icon('chevron')}</summary>
      ${r.attempts.map(t=>`<div class="gw-line"><strong>${e(t.name)}</strong><code>${e(t.model)}</code><p>${e(t.reason||t.status||'Waiting')} · ${time(t.ms)} to headers · ${e(t.usage??"unknown")} ${e(t.stream||"")} · ${time(t.durationMs)} total</p></div>`).join('')}
      <p>Input ${fmt(r.input)} · Output ${fmt(r.output)} · Cached ${fmt(r.cached)} · Reasoning ${fmt(r.reasoning)} · ${e(r.id)}</p></details>`).join('') || blank('No requests to show','Gateway traffic will appear here. Direct agent runs are listed under Tasks.',link('endpoints','Client setup'));
  }
  function logList() {
    return traffic([...gw().active,...recent()].filter(r=>[r.combo,r.client,r.path,String(r.status),...r.attempts.flatMap(t=>[t.name,t.model])].join(' ').toLowerCase().includes(filter.toLowerCase()) && (category==='All'||(category==='Errors'?failed(r):r.attempts.length>1))));
  }
  function requests() {
    return panel(head('Request history','Last 500 requests. Expand a row to inspect the routing sequence. Prompts and responses are excluded.',action('clear','Clear history','','button',!canManage()||!gw().logs.length)),
      `<div class="gw-filter">${search('Client, model, status or path')}${tabs(['All','Errors','Fallbacks'],category,'category')}${tabs(['24h','7d','All'],period,'period')}</div><div id="gw-results">${logList()}</div>`);
  }
  function analytics() {
    const rows = recent();
    const metrics = [['Requests',rows.length],['Reported tokens',number(rows.map(r=>r.tokens))],['Errors',rows.filter(failed).length],['Fallbacks',rows.filter(r=>r.attempts.length>1).length]];
    const groups = new Map();
    for (const r of rows) for (const t of r.attempts) {
      if (!groups.has(t.id)) groups.set(t.id,[]);
      groups.get(t.id).push(t);
    }
    const bucket = period==='24h'?3600000:86400000;
    const size = period==='24h'?24:period==='7d'?7:Math.min(365,Math.max(1,...rows.map(r=>1+Math.floor((Date.now()-Date.parse(r.at))/bucket))));
    const buckets = Array.from({length:size},()=>[]);
    for (const r of rows) buckets[size-1-Math.max(0,Math.floor((Date.now()-Date.parse(r.at))/bucket))]?.push(r);
    const max = Math.max(1,...buckets.map(b=>b.length));
    const w = 900/size;
    return panel(head('Gateway traffic',`Based on the last 500 requests · ${rows.filter(r=>r.tokens==null).length} missing token reports`,tabs(['24h','7d','All'],period,'period')),
      `<div class="gw-metrics">${metrics.map(([label,n])=>`<div><p>${label}</p><strong>${fmt(n)}</strong></div>`).join('')}</div>
      <svg class="gw-chart" viewBox="0 0 900 130">${buckets.map((b,i)=>`<g><title>${size-1-i} ${bucket===3600000?'hours':'days'} ago · ${b.length} requests · ${b.filter(failed).length} errors</title><rect x="${i*w}" y="${125-120*b.length/max}" width="${w*.8}" height="${Math.max(2,120*b.length/max)}" fill="${b.length?'#52d9a3':'#394052'}"/><rect x="${i*w}" y="${125-120*b.filter(failed).length/max}" width="${w*.8}" height="${120*b.filter(failed).length/max}" fill="#ff6879"/></g>`).join('')}</svg>
      <div class="gw-row"><p>${size} ${bucket===3600000?'hours':'days'} ago</p>${chip('Success','green')}${chip('Errors','red')}<p>Now</p></div>`)+
      panel(head('Provider performance','Each attempt counts separately. Latency measures time to successful response headers.',link('requests','Request logs')),
        [...groups.values()].map(ts=>{
          const delays = ts.filter(ok).map(t=>t.ms).sort((a,b)=>a-b);
          return `<div class="gw-line"><div><strong>${e(ts[0].name)}</strong><p>${e(ts[0].model)}</p></div><span>${ts.length} attempts</span><span>${Math.round(delays.length/ts.length*100)}% success</span><span>p50 ${time(delays[Math.floor(delays.length/2)])}</span></div>`;
        }).join('')||blank('No measurements yet','Only requests through the local gateway count here.',link('usage','View task usage')));
  }

  function form(title,operation,body,label,wide=false) {
    openDialog(title,`<form id="gw-form" data-operation="${operation}"><div class="form-content">${body}<p role="alert" class="gw-error"></p></div><div class="dialog-footer"><button type="button" data-action="close-dialog" class="button">Cancel</button><button type="submit" class="button primary">${label}</button></div></form>`,wide);
  }
  function target(t={}) {
    const profiles = sources();
    const p = profiles.find(p=>p.id===t.profile) || (!t.profile && profiles[0]);
    const list = 'models-'+crypto.randomUUID();
    return `<fieldset class="gw-target"><div class="gw-row"><strong>Target</strong>${action('up','Move up','','text-button')}${action('remove','Remove','','text-button')}</div>
      <div class="form-row"><label>Provider<select required name="provider">${!p?'<option value="">Select a new provider</option>':''}${profiles.map(s=>`<option data-url="${e(s.baseUrl)}" value="${e(s.id)}" ${s===p?'selected':''}>${e(s.name)}</option>`).join('')}</select></label>
      <label>Model ID<input list="${list}" name="model" value="${e(t.model||p?.model)}" required maxlength="200" placeholder="Select or type a model"><datalist id="${list}">${modelOptions(p)}</datalist></label>
      <label class="gw-weight">Weight<input type="number" min="1" max="100" name="weight" value="${t.weight||1}" required></label></div><small>${e(p?.baseUrl || 'Provider removed')}${t.missing?' · Verify the new endpoint before saving.':''}</small></fieldset>`;
  }
  const modelOptions = p => (p?.models||[]).slice(0,1500).map(m=>`<option value="${e(m)}"></option>`).join('');
  function editor(c={}) {
    form(c.id?'Edit combo':'Create combo','combo',`
      <input type="hidden" name="id" value="${e(c.id)}">
      <div class="form-row"><label>Model alias<input name="name" required value="${e(c.name)}" maxlength="64" placeholder="coding-fast"></label>
      <label>Strategy<select name="strategy">${Object.entries(strategies).map(([k,v])=>`<option value="${k}" ${c.strategy===k?'selected':''}>${v[0]}</option>`).join('')}</select></label></div>
      <p id="gw-hint">${strategies[c.strategy||'priority'][1]}</p>
      <div id="gw-targets">${(c.targets||[{}]).map(target).join('')}</div>${action('add','Add fallback target')}
      <p>Requests can reach every listed destination, including on timeouts, HTTP 408, 429 or server errors. Use models that support the same API. Saved changes affect existing client keys.</p>`,'Save combo',true);
  }
  function catalog(id, family) {
    const p = sources().find(p=>p.id===id);
    const models = [...new Set([p.model,...p.models].filter(Boolean))].filter(m=>!family || (m.includes('/')?m.split('/')[0]:'Aliases')===family);
    openDialog(e(p.name)+' · Model catalog',`<div class="form-content"><p>${e(p.baseUrl)} · ${models.length} models · ${p.checkedAt?date(p.checkedAt):'Unchecked'}</p><input type="search" aria-label="Filter models" placeholder="Find a model" id="gw-models"><div id="gw-catalog"></div>${action('check','Refresh catalog',id)}</div>`);
    const update = q => {
      document.querySelector('#gw-catalog').innerHTML = models.filter(m=>m.toLowerCase().includes(q.toLowerCase())).slice(0,100).map(m=>
        `<div class="gw-line"><code>${e(m)}</code>${pinned() ? (m===p.model?chip('Pinned','amber'):'') : `<button class="text-button" data-action="gw-from-model" data-id="${e(id)}" data-model="${e(m)}" ${canManage()?'':'disabled'}>Create combo</button>`}</div>`).join('') || '<p>No models found. Check the catalog or type a model ID in a combo.</p>';
    };
    document.querySelector('#gw-models').oninput = ev => update(ev.target.value);
    update('');
  }
  async function call(op,values) {
    const response = await fetch('/api/gateway/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Ultharness-Control':window.ultharnessGatewayControl||''},body:JSON.stringify(values)});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    return result;
  }
  async function submit(f) {
    const data = Object.fromEntries(new FormData(f));
    const op = f.dataset.operation;
    if (op==='combo') data.targets = [...f.querySelectorAll('.gw-target')].map(el=>({
      profile:el.querySelector('select').value,baseUrl:el.querySelector('select').selectedOptions[0].dataset.url,
      model:el.querySelector('[name=model]').value, weight:el.querySelector('[name=weight]').value
    }));
    f.querySelector('[type=submit]').disabled = true;
    try {
      const result = await call(op,data);
      closeDialog();
      if (result.token) openDialog('Save your client key',`<div class="form-content"><p>Copy this key now. It is shown only once. Keep it private and use it only with your local gateway.</p><code id="gw-secret">${e(result.token)}</code>${action('copy','Copy key','gw-secret')}</div>`);
      await refresh();
      if (op==='combo') show('combos');
    } catch (err) {
      f.querySelector('.gw-error').textContent = err.message;
      f.querySelector('[type=submit]').disabled = false;
    }
  }
  async function click(el) {
    const op = el.dataset.action.slice(3), {id} = el.dataset, g = gw();
    const c = g.combos.find(c=>c.id===id);
    if (op==='expand') {
      selected[id] = selected[id] ? null : Object.keys(sections[id][1])[0];
      return render();
    }
    if (op==='show') return show(id);
    if (op==='family') return catalog('current',id);
    if (op==='node') return id==='pinned'?show('combos'):sources().some(p=>p.id===id)?catalog(id):navigate('integrations');
    if (op==='map') { mapPage += id==='next'?1:-1; return render(); }
    if (op==='zoom') { zoom = id==='fit'?1:zoom+(id==='in'?.25:-.25); return render(); }
    if (op==='category') { category = id; return render(); }
    if (op==='period') { period = id; return render(); }
    if (op==='catalog') return catalog(id);
    if (op==='check') {
      const profiles = id==='all'?sources():sources().filter(p=>p.id===id);
      const results = await Promise.allSettled(profiles.map(p=>api(p.id==='current'?'routing/test':'integrations/'+p.id+'/test',{})));
      await refresh();
      if (document.querySelector('#gw-catalog')) catalog(id);
      const bad = results.filter(x=>x.status==='rejected').length;
      return toast(`${profiles.length-bad} of ${profiles.length} catalogs reachable. No text generated.`,!!bad);
    }
    if (op==='combo') return editor(c);
    if (op==='duplicate') return editor({...c,id:'',name:c.name+'-copy'});
    if (op==='from-model') return editor({targets:[{profile:id,model:el.dataset.model}]});
    if (op==='add') {
      const box = document.querySelector('#gw-targets');
      if (box.children.length>=12) return;
      box.insertAdjacentHTML('beforeend',target());
      return box.lastElementChild.querySelector('select').focus();
    }
    if (op==='up' || op==='remove') {
      const row = el.closest('fieldset');
      if (op==='up' && row.previousElementSibling) row.parentElement.insertBefore(row,row.previousElementSibling);
      if (op==='remove' && row.parentElement.children.length>1) row.remove();
      return;
    }
    if (op==='use') return taskForm({agentId:'agent_codex',ask:true,routing:{comboId:c.id,model:c.name}});
    if (op==='preview') {
      const {targets} = await call(op,{id});
      return openDialog('Routing preview',`<div class="form-content"><p>One possible order for the next request. No requests sent.</p>${targetRows(targets)}</div>`,true);
    }
    if (op==='copy') {
      const node = document.getElementById(id);
      try { await navigator.clipboard.writeText(node.textContent); el.textContent = 'Copied'; }
      catch { window.getSelection().selectAllChildren(node); el.textContent='Press ⌘C'; }
      return;
    }
    if (op==='key') return form('Create client key',op,`<label>Client name<input name="name" maxlength="60" required placeholder="My editor"></label>
      <label>Access<select name="scope">${g.combos.map(c=>`<option value="${c.id}">${e(c.name)}</option>`).join('')}${pinned()?'':'<option value="*">All current and future combos</option>'}</select></label>
      <div class="form-row"><label>Daily requests<input type="number" min="1" max="1000000000" name="maxRequests" placeholder="Unlimited"></label><label>Daily reported tokens<input type="number" min="1" max="1000000000" name="maxTokens" placeholder="Unlimited"></label></div><p>Clients can use the selected providers without task approval. Reported token limits may overshoot.</p>`,'Create key');
    if (op==='start') return form('Start local gateway',op,`<label>Local port<input type="number" name="port" value="${g.port}" min="1024" max="65535" required></label><p>Only local clients with valid keys can use your combos. The gateway stops when you quit.</p>`,'Start gateway');
    if (['clear','revoke','delete'].includes(op)) {
      const [title,desc] = op==='clear'?['Clear request history','Deletes gateway logs and latency history. Key usage limits remain unchanged.']:op==='delete'?['Remove combo','Deletes this combo and revokes its dedicated keys.']:['Revoke client key','New requests using this key will be denied.'];
      return form(title,op,`<input type="hidden" name="id" value="${e(id)}"><p>${desc}</p>`,title);
    }
    if (['toggle','stop'].includes(op)) { await call(op,{id}); await refresh(); }
  }
  function input(el) {
    if (el.id==='gw-search') {
      filter = el.value;
      document.querySelector('#gw-results').innerHTML = lastPage==='providers'?providerList():logList();
    }
    if (el.form?.id!=='gw-form') return;
    if (el.name==='strategy') document.querySelector('#gw-hint').textContent = strategies[el.value][1];
    if (el.name==='provider') {
      const p = sources().find(p=>p.id===el.value), row = el.closest('fieldset');
      row.querySelector('small').textContent = p.baseUrl;
      row.querySelector('[name=model]').value = p.model||'';
      row.querySelector('datalist').innerHTML = modelOptions(p);
    }
  }
  function section(name) {
    if (!getState().server.desktop) return '';
    const [label,tools] = sections[name];
    const key = selected[name];
    if (key && lastPage!==key) { lastPage=key; filter=''; category='All'; }
    const views = {providers,topology,combos,keys,endpoints,analytics,requests};
    const toggle = `<button class="text-button" data-action="gw-expand" data-id="${name}" aria-expanded="${!!key}">${icon('chevron')}${label}${name==='routing' && gw().running?' · listening on '+gw().port:''}</button>`;
    if (!key) return `<div class="gw-section">${toggle}</div>`;
    return `<section id="gw-section" class="gw-section">${toggle}
      <div class="gw-tools">${Object.entries(tools).map(([id,title])=>action('show',title,id,key===id?'button primary':'button subtle')).join('')}</div>
      <div class="gw-page">${views[key]()}</div></section>`;
  }
  return {section,click,input,submit};
}

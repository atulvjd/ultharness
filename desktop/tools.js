import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';

const commands = {
  js:'node',cjs:'node',mjs:'node',ts:'node',mts:'node',cts:'node',py:'python3',rb:'ruby',
  swift:'swift',sh:'sh',bash:'bash',zsh:'zsh',go:'go run'
};
const ext = path=>path?.split('.').pop().toLowerCase();
export function runnerFor(path) {
  const key=ext(path);
  return Object.hasOwn(commands,key)?commands[key]:null;
}

export function terminalDock({find,request,toast,e,changed,onExit}) {
  const windows=[], dock=find('.ide-bottom'), box=find('.ide-term'), picker=find('.ide-term-select');
  let current;
  function status() {
    picker.innerHTML=windows.map((t,i)=>`<option value="${i}" ${t===current?'selected':''}>${e(t.label)}${t.ended?' · exit '+(t.code??'—'):''}</option>`).join('');
    find('[data-tool=terminal]').setAttribute('aria-pressed',String(!dock.hidden));
    find('[data-tool=interrupt]').disabled=!current||current.ended;
    find('.ide-debug').hidden=current?.mode!=='debug'||current.ended;
    changed(windows.some(t=>!t.ended));
  }
  function fit() {
    if (box.isConnected && box.offsetWidth>90 && box.offsetHeight>35) current?.fit.fit();
  }
  const resize=new ResizeObserver(fit);
  resize.observe(box);
  function select(t) {
    current=t;
    dock.hidden=!t;
    box.replaceChildren(...(t?[t.host]:[]));
    status(); fit(); t?.term.focus();
  }
  function send(t,body) {
    if (!t||t.ended||t.closed) return;
    t.queue=t.queue.then(async()=>{
      if(t.id && !t.closed && !t.ended) await request('term-write',{id:t.id,...body});
    }).catch(err=>toast(err.message,true));
  }
  async function start(mode='shell',path='') {
    const host=document.createElement('div');
    host.className='ide-xterm';
    const term=new Terminal({
      cursorBlink:true,scrollback:5000,fontSize:13,fontFamily:'Menlo, monospace',
      theme:{background:'#101827',foreground:'#dce5fa',cursor:'#97def5',selectionBackground:'#386384',green:'#9fe3bf',blue:'#89bbff',red:'#ff90a1'}
    });
    const fitAddon=new FitAddon();
    term.loadAddon(fitAddon);
    const label=mode==='shell'?'zsh':(mode==='debug'?'Debug · ':'Run · ')+path.split('/').pop();
    const t={host,term,mode,path,label,fit:fitAddon,queue:Promise.resolve()};
    windows.push(t);
    box.replaceChildren(host); dock.hidden=false;
    term.open(host);
    select(t);
    term.onResize(({cols,rows})=>send(t,{cols,rows}));
    term.onData(data=>{
      for(let i=0;i<data.length;) {
        let end=Math.min(data.length,i+7000);
        if(end<data.length && /[\uD800-\uDBFF]/.test(data[end-1])) end--;
        send(t,{input:data.slice(i,end)}); i=end;
      }
    });
    try {
      const opening=request('term-open',{mode,path,cols:term.cols,rows:term.rows});
      t.queue=opening.then(result=>{t.id=result.id;},()=>{});
      await opening;
      if (t.closed) return request('term-close',{id:t.id});
      if(mode!=='shell') term.writeln('\x1b[36m'+(mode==='debug'?'Debug':'Run')+' · '+path+'\x1b[0m');
      while(!t.closed) {
        const result=await request('term-read',{id:t.id});
        if (t.closed) break;
        if(result.buffer) await new Promise(done=>term.write(result.buffer,done));
        if (result.ended) {
          t.ended=true;t.code=result.code;
          term.writeln('\r\n\x1b[90mProcess exited · '+(result.code??'stopped')+'\x1b[0m');
          status(); onExit();break;
        }
      }
    } catch(error) {
      if(t.closed)return;
      if(t.id)request('term-close',{id:t.id}).catch(()=>{});
      term.writeln('\r\n'+error.message);
      t.ended=true; status();
    }
  }
  function close(t) {
    t.closed=true;
    if(t.id && !t.ended) request('term-close',{id:t.id}).catch(err=>toast(err.message,true));
    t.term.dispose();
    windows.splice(windows.indexOf(t),1);
    select(windows.at(-1));
    onExit();
  }
  picker.onchange=()=>select(windows[+picker.value]);
  return {
    start,
    toggle(){ if(!current) return void start(); dock.hidden=!dock.hidden;status();fit();if(!dock.hidden)current.term.focus(); },
    action(key) {
      if (key==='term-add') void start();
      if (!current) return;
      if (key==='term-close') close(current);
      if (key==='term-clear') current.term.clear();
      if (key==='interrupt') send(current,{input:'\x03'});
      if(key==='term-hide'){dock.hidden=true;status();}
      if (key.startsWith('debug-') && current.mode==='debug') {
        const py=ext(current.path)==='py';
        const cmd={next:'n',step:'s',continue:'c',out:py?'r':'o',where:py?'w':'bt'}[key.slice(6)];
        if(cmd) send(current,{input:cmd+'\r'});
      }
    }
  };
}

export function projectTools({s,find,e,icon,request,openDialog,closeDialog,open,jump,toast}) {
  let searchRevision=0,gitRevision=0;
  const results=find('.ide-results'),query=find('.ide-query'),git=find('.ide-git-body');
  async function search() {
    const id=++searchRevision;
    if(!query.value.trim()){ results.textContent='Search saved source files in this project.';return; }
    results.textContent='Searching…';
    try {
      const {results:matches,truncated}=await request('search',{query:query.value,caseSensitive:find('.ide-case').checked});
      if(id!==searchRevision)return;
      results.innerHTML=`<p>${matches.length} matching lines${truncated?' · partial results':''}</p>`+
        matches.map(m=>`<button class="ide-hit" data-line="${m.line}" data-column="${m.column}" data-length="${m.length}" data-path="${e(m.path)}"><b>${e(m.path)} · ${m.line}</b><span>${e(m.excerpt.slice(0,m.start))}<mark>${e(m.excerpt.slice(m.start,m.start+m.length))}</mark>${e(m.excerpt.slice(m.start+m.length))}</span></button>`).join('');
    } catch(err) {if(id===searchRevision)results.textContent=err.message;}
  }
  query.onkeydown=ev=>{if(ev.key==='Enter')search();};
  find('.ide-case').onchange=search;
  results.onclick=async ev=>{
    const b=ev.target.closest('[data-line]');
    if(!b)return;
    const {path,line,column,length}=b.dataset;
    await open(path);
    if(s.active?.path===path)jump(+line,+column,+length);
  };
  function palette(commands) {
    openDialog(commands?'Editor commands':'Go to file',`<div class="form-content ide-palette"><input type="search" placeholder="${commands?'Filter commands':'File name or path…'}" aria-label="Filter results" autofocus><div role="listbox"></div><div class="ide-palette-hint"><span><kbd>↑ ↓</kbd> Navigate</span><span><kbd>↵</kbd> Select</span><span><kbd>esc</kbd> Close</span></div></div>`);
    const filter=document.querySelector('.ide-palette input'),list=filter.nextElementSibling;
    let index=0,rows=[],revision=0,timer;
    function select(i) {
      if(!rows.length)return;
      index=(i+rows.length)%rows.length;
      [...list.children].forEach((b,n)=>b.setAttribute('aria-selected',String(index===n)));
      list.children[index]?.scrollIntoView({block:'nearest'});
    }
    function choose(i){
      const row=rows[i]; if(!row)return;
      closeDialog();
      if(commands) row.run(); else open(row.path);
    }
    async function update(){
      const id=++revision;
      try {
        const matches=commands?commands.filter(c=>c.label.toLowerCase().includes(filter.value.toLowerCase())):(await request('search',{query:filter.value,files:true})).results;
        if (id!==revision || !list.isConnected)return;
        rows=matches;
        list.innerHTML=rows.map((m,i)=>`<button role="option" data-index="${i}">${icon(m.glyph||'file')}<span>${e(m.label||m.path)}</span><kbd>${e(m.shortcut)}</kbd></button>`).join('')||'<p>No matches.</p>';
        select(0);
      } catch(err){list.textContent=err.message;}
    }
    list.onclick=ev=>choose(ev.target.closest('button')?.dataset.index);
    filter.oninput=()=>{++revision;rows=[];list.textContent='Looking up…';clearTimeout(timer);timer=setTimeout(update,120);};
    filter.onkeydown=ev=>{
      if (ev.key==='Enter') {ev.preventDefault();choose(index);}
      if (ev.key==='ArrowUp'||ev.key==='ArrowDown'){ev.preventDefault();select(index+(ev.key==='ArrowUp'?-1:1));}
    };
    filter.focus(); update();
  }
  async function refreshGit(){
    const id=++gitRevision;
    git.textContent='Reading Git status…';
    try {
      const data=await request('git-status');
      if (id!==gitRevision)return;
      find('.ide-branch').textContent=data.branch;
      const group=staged=>data.items.filter(x=>x.staged===staged).map(item=>{
        const op=staged?'Unstage':'Stage';
        return `<div class="ide-change" data-path="${e(item.path)}" data-staged="${staged}"><button data-git="diff" title="Review diff"><b>${e(item.status)}</b>${e(item.path)}</button><button title="${op} file" aria-label="${op} ${e(item.path)}" data-git="${op.toLowerCase()}">${staged?'−':'+'}</button></div>`;
      }).join('')||'<p>No files</p>';
      git.innerHTML=`<strong>${icon('branch')} ${e(data.branch)}</strong><h4>Changes</h4>${group(false)}<h4>Staged</h4>${group(true)}
        <p>Git actions use files on disk. ${data.skipped?data.skipped+' excluded paths.':''}</p>
        <h4>Recent commits</h4>${data.history.map(x=>`<p><code>${e(x.split(' ')[0])}</code> ${e(x.slice(x.indexOf(' ')+1))}</p>`).join('')||'<p>No commits yet.</p>'}`;
    } catch(err) {git.textContent=err.message;}
  }
  git.onclick=async ev=>{
    const b=ev.target.closest('[data-git]');
    if(!b)return;
    const {path,staged}=b.parentElement.dataset;
    const op=b.dataset.git;
    b.disabled=true;
    try {
      if(op==='stage' && s.files.find(f=>f.path===path)?.dirty)throw new Error('Save your edits before staging this file.');
      const data=await request('git-'+op,{path,staged:staged==='true'});
      if (op==='diff') {
        openDialog(e(path)+(staged==='true'?' · Staged':' · Working tree'),`<div class="form-content"><pre class="ide-patch">${data.diff.split('\n').map(l=>`<span class="${l.startsWith('+')?'add':l.startsWith('-')?'remove':l.startsWith('@@')?'hunk':''}">${e(l)}\n</span>`).join('')||'No text changes.'}</pre></div>`,true);
      } else await refreshGit();
    } catch(err){toast(err.message,true);}
    finally{b.disabled=false;}
  };
  return {search,refreshGit,palette};
}

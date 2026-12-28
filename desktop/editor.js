import { recovery } from './recovery.js';
import { startScreen } from './start-screen.js';
import { layout } from './workbench.js';
import { agentPanel } from './agent-panel.js';
import { runnerFor, terminalDock, projectTools } from './tools.js';
import { linter,setDiagnostics } from '@codemirror/lint';
import { gotoLine } from '@codemirror/search';
import { MergeView } from '@codemirror/merge';
import { basicSetup } from 'codemirror';
import { Compartment, EditorState } from '@codemirror/state';
import { autocompletion } from '@codemirror/autocomplete';
import { EditorView, hoverTooltip, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { oneDark } from '@codemirror/theme-one-dark';
import { syntaxTree, StreamLanguage } from '@codemirror/language';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { rust } from '@codemirror/lang-rust';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { sql } from '@codemirror/lang-sql';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { yaml } from '@codemirror/legacy-modes/mode/yaml';

function language(path) {
  const ext = path.split('.').pop().toLowerCase();
  if (/^[cm]?[jt]sx?$/.test(ext)) return [ext.includes('ts')?'TypeScript':'JavaScript',javascript({typescript:ext.includes('ts'),jsx:ext.endsWith('x')})];
  const syntax = {py:python,html,htm:html,css,json,md:markdown,markdown,rs:rust,c:cpp,h:cpp,cpp,hpp:cpp,java,sql,
    swift:()=>StreamLanguage.define(swift),sh:()=>StreamLanguage.define(shell),yaml:()=>StreamLanguage.define(yaml),yml:()=>StreamLanguage.define(yaml)};
  return Object.hasOwn(syntax,ext) ? [ext.toUpperCase(),syntax[ext]()] : ['Plain text',[]];
}

export function createEditor({e,icon,toast,taskForm,openDialog,closeDialog,getState}) {
  const sessions = new Map();
  let current, notified = false;
  const dirty = id => [...sessions.values()].some(s=>(!id||s.project.id===id) && s.files.some(f=>f.dirty));
  function notify() {
    const changed = dirty();
    if (changed !== notified) {
      window.webkit?.messageHandlers.editorDirty?.postMessage(changed);
      notified = changed;
    }
  }
  async function request(project,path,op='read',changes={}) {
    const result = await fetch('/api/editor/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Ultharness-Control':window.ultharnessGatewayControl},
      body:JSON.stringify({projectId:project.id,root:project.path,path,...changes})});
    const body = await result.json();
    if (!result.ok) throw new Error(body.error);
    return body;
  }
  function workspace(project) {
    const root = document.createElement('section');
    root.className = 'code-space panel';
    root.innerHTML=layout(project,e,icon);
    const find=sel=>root.querySelector(sel);
    const s={project,root,files:[],folder:'',active:null,left:null,right:null,mode:'tree'};
    const ask=(op,values={})=>request(project,values.path||'',op,values);
    const canvas=find('.code-canvas'), second=find('.second'), tabs=find('.code-tabs'),list=find('.code-files');
    let recent=[];
    const filter=find('.ide-filter input');
    filter.oninput=drawList;
    const folders=new Map(),expanded=new Set(['']);
    const nonce=EditorView.cspNonce.of(document.querySelector('meta[name=editor-style-nonce]').content);
    const tools=projectTools({s,find,e,icon,request:ask,openDialog,closeDialog,open,jump,toast});
    const agent=agentPanel({s,find,e,icon,taskForm,getState,compare,toast});
    const terminal=terminalDock({e,find,request:ask,toast,changed:active=>{
      s.running=active;
      window.webkit?.messageHandlers.terminalActive?.postMessage([...sessions.values()].some(w=>w.running));
    },onExit:()=>{refreshFiles();if(s.mode==='git') tools.refreshGit();}});
    let fileRequest=0,outlineTimer;
    const basename=path=>path.split('/').pop();
    const parent=path=>path.split('/').slice(0,-1).join('/');
    function fileIcon(path) {
      const ext=path.split('.').pop().toLowerCase();
      const types={js:'JS',mjs:'JS',cjs:'JS',jsx:'JS',ts:'TS',tsx:'TS',py:'Py',md:'M',json:'{}',css:'#',html:'<>',rs:'Rs',swift:'Sw',go:'Go',sh:'$'};
      return Object.hasOwn(types,ext)?`<i class="ide-file type-${ext}">${types[ext]}</i>`:icon('file');
    }
    function drawList(){
      const query=filter.value.trim().toLowerCase();
      const children=folder=>{
        const data=folders.get(folder);
        if(!data)return '<p>Loading…</p>';
        if(data.error)return '<p>'+e(data.error)+'</p>';
        return data.entries.filter(item=>!query||item.name.toLowerCase().includes(query)||expanded.has(item.path)).map(item=>{
          const dir=item.kind==='directory',shown=dir&&expanded.has(item.path);
          return `<button data-edit="${item.kind}" data-path="${e(item.path)}" title="${e(item.path)}" class="${s.active?.path===item.path||s.folder===item.path?'active':''}" ${dir?'aria-expanded="'+shown+'"':''}>
            ${dir?icon('chevron')+icon('folder'):fileIcon(item.name)}<span>${e(item.name)}</span>${s.files.some(f=>f.path===item.path&&f.dirty)?'•':''}</button>
            ${shown?'<div class="ide-nested">'+children(item.path)+'</div>':''}`;
        }).join('')+(data.truncated?'<p>Folder listing truncated</p>':'')||(query?'<p>No matches</p>':'<p>No visible source files</p>');
      };
      list.innerHTML=children('');
      find('.code-location').innerHTML=`<button data-edit="directory" data-path="" title="Select project root">${icon('downCaret')}<span>${e(project.name)}</span></button><button data-tool="collapse" title="Collapse folders" aria-label="Collapse folders">${icon('collapse')}</button>`;
    }
    async function loadFolder(folder){
      try{folders.set(folder,await ask('list',{path:folder}));}
      catch(err){folders.set(folder,{error:err.message});}
    }
    async function refreshFiles(){
      await Promise.all([...expanded].map(loadFolder));drawList();
    }
    async function reveal(folder) {
      filter.value='';
      s.folder=folder;
      let dir='';
      for (const part of folder.split('/').filter(Boolean)) {
        dir=dir?dir+'/'+part:part;
        expanded.add(dir);
        if(!folders.has(dir)) await loadFolder(dir);
      }
      drawList();
      list.querySelector('.active[data-edit=file]')?.scrollIntoView({block:'nearest'});
    }
    async function browse(folder){
      if(folder && expanded.has(folder)) {
        expanded.delete(folder);s.folder=parent(folder);drawList();return;
      }
      s.folder=folder; expanded.add(folder); drawList();
      await loadFolder(folder);drawList();
    }
    function jump(line,column=0,length=0){
      const view=s.active?.view;
      if(!view)return;
      const doc=view.state.doc,row=doc.line(Math.max(1,Math.min(doc.lines,line)));
      const anchor=Math.min(row.to,row.from+column);
      view.dispatch({selection:{anchor,head:Math.min(row.to,anchor+length)},effects:EditorView.scrollIntoView(anchor,{y:'center'})});
      view.focus();
    }
    const typed=f=>f && ['TypeScript','JavaScript'].includes(f.language);
    let revision=0,analysisTimer,busy=false;
    function analyzeSoon(){
      revision++;
      clearTimeout(analysisTimer);
      analysisTimer=setTimeout(refreshTypes,350);
    }
    async function refreshTypes(){
      if(busy||!root.isConnected||document.hidden)return;
      busy=true;
      const epoch=revision;
      try{
        for(const f of [s.active,s.active===s.left?s.right:s.left]){
          if(!typed(f)||epoch!==revision)continue;
          const result=await codeInfo(f,'inspect');
          if(epoch!==revision||!s.files.includes(f))break;
          f.analysis=f.view.state.doc.length>300000?'Partial analysis (size)':result?.status||'Worker unavailable';
          const errors=result?.diagnostics||checkSyntax(f.view);
          if(JSON.stringify(errors)!==JSON.stringify(f.diagnostics)){
            f.diagnostics=errors;
            f.view.dispatch(setDiagnostics(f.view.state,errors));
          }
          if(s.active===f){outline();update();}
        }
      }finally{busy=false;if(revision!==epoch)analyzeSoon();}
    }
    s.refreshTypes=refreshTypes;
    async function codeInfo(f,kind,position=0){
      const doc=f.view.state.doc;
      if(doc.length>300000)return null;
      try {
        const epoch=revision;
        const buffers=Object.fromEntries(s.files.filter(t=>t!==f&&typed(t)&&t.dirty).map(t=>[t.path,t.view.state.doc.toString()]));
        const {value}=await ask('language',{path:f.path,kind,position,buffers,content:doc.toString()});
        if(epoch!==revision)return null;
        if(s.files.includes(f)&&doc===f.view.state.doc)return value;
      } catch { /* Parsing stays available while the worker restarts. */ }
      return null;
    }
    async function definition(f,position=f.view.state.selection.main.head){
      const target=await codeInfo(f,'definition',position);
      if(f!==s.active)return;
      if(!target)return toast('No local definition found.');
      await open(target.path);
      if(s.active?.path===target.path)jump(target.line,target.column,target.length);
    }
    function languageTools(f){
      if(!typed(f))return linter(checkSyntax,{delay:400});
      return [
        keymap.of([{key:'F12',run:()=>{definition(f);return true;}}]),
        EditorView.domEventHandlers({mousedown:(ev,view)=>{
          if(!ev.metaKey||ev.button!==0)return false;
          const pos=view.posAtCoords(ev);
          if(pos===null)return false;
          definition(f,pos);return true;
        }}),
        hoverTooltip(async(view,pos)=>{
          const result=await codeInfo(f,'hover',pos);
          if(!result)return null;
          return {pos:result.from,end:result.to,above:true,create(){
            const dom=document.createElement('div');
            dom.className='ide-type';dom.textContent=result.text;
            return {dom};
          }};
        }),
        autocompletion({override:[async ctx=>{
          const word=ctx.matchBefore(/[\w$]*/);
          if(!word||(!ctx.explicit&&!word.text&&ctx.state.sliceDoc(Math.max(0,ctx.pos-1),ctx.pos)!=='.'))return null;
          const options=await codeInfo(f,'complete',ctx.pos);
          return options?.length&&!ctx.aborted?{from:word.from,options}:null;
        }]}),
      ];
    }
    function outline(){
      const view=s.active?.view,box=find('.ide-symbols');
      const badge=find('.ide-issues');
      badge.parentElement.hidden=!view;
      if(!view){badge.textContent='';box.innerHTML=`<div class="ide-empty-state">${icon('list')}<strong>File outline</strong><p>Open a file to browse symbols and problems.</p><button data-tool="files">Go to file <kbd>⌘P</kbd></button></div>`;return;}
      const doc=view.state.doc;
      const symbols=[],issues=(s.active.diagnostics||[]).map(d=>({number:doc.lineAt(d.from).number,text:(d.source?d.source+' · ':'')+d.message}));
      syntaxTree(view.state).iterate({enter(node){
        if (!s.active.diagnostics && node.type.isError && issues.length<100) issues.push(doc.lineAt(node.from));
        if(/^(FunctionDeclaration|FunctionDefinition|MethodDefinition|ClassDeclaration|ClassDefinition|InterfaceDeclaration|TypeAliasDeclaration|VariableDeclaration|StructItem|FunctionItem|ATXHeading[1-6])$/.test(node.name)&&symbols.length<250)
          symbols.push(doc.lineAt(node.from));
      }});
      s.active.issues=issues.length;
      badge.textContent=issues.length?issues.length+(issues.length===1?' issue':' issues'):(typed(s.active)&&s.active.analysis!=='Ready'?'Outline':'0 issues');
      badge.parentElement.classList.toggle('has-issues',issues.length>0);
      if(s.mode!=='outline')return;
      const rows=(lines,error)=>lines.map(l=>`<button data-jump="${l.number}" title="${e(l.text.trim().slice(0,300))}" class="${error?'bad':''}"><b>${l.number}</b><span>${e(l.text.trim().slice(0,140)||'Incomplete syntax')}</span></button>`).join('');
      box.innerHTML=(rows(symbols,false)||'<p>No parsed symbols</p>')+'<h4>Problems</h4>'+(rows(issues,true)||'<p>No issues reported</p>');
    }
    function checkSyntax(view) {
      const errors=[];
      syntaxTree(view.state).iterate({enter(n){
        if(n.type.isError && errors.length<100)errors.push({from:n.from,to:n.to,severity:'error',message:'Unexpected or incomplete syntax'});
      }});
      return errors;
    }
    function compare(f,before,after,apply){
      openDialog(apply?'Review suggested edit':'Compare with saved version',`<div class="ide-review"><p>${e(f.path)} · ${apply?'Current → Proposed':'Saved → Editor'}</p><div class="ide-merge"></div>
        <div class="dialog-footer"><button class="button" data-action="close-dialog">${apply?'Cancel':'Close'}</button>${apply?'<button class="button primary" id="apply-proposal">Apply to editor</button>':''}</div></div>`,true);
      const config=doc=>({doc,extensions:[nonce,oneDark,language(f.path)[1],EditorView.lineWrapping,EditorState.readOnly.of(true),EditorView.editable.of(false)]});
      const merge=new MergeView({a:config(before),b:config(after),parent:document.querySelector('.ide-merge'),collapseUnchanged:{margin:4,minSize:12}});
      document.querySelector('dialog').addEventListener('close',()=>merge.destroy(),{once:true});
      if(apply)document.querySelector('#apply-proposal').onclick=()=>{closeDialog();activate(f);apply();};
    }
    function update(){
      const f=s.active;
      const state=f?.saving?'Saving…':f?.readOnly?'Read only':f?.dirty?'Unsaved':'Saved';
      root.classList.toggle('ide-start',!f);
      find('[data-tool=wrap]').setAttribute('aria-pressed',String(!!f?.wrap));
      find('[data-edit=save]').disabled=!f?.dirty||f.saving||f.readOnly;
      find('[data-tool=reload]').disabled=!f||f.fresh||f.saving;
      find('[data-tool=run]').disabled=!f||f.dirty||!runnerFor(f.path);
      find('[data-tool=debug]').disabled=!f||f.dirty||!['node','python3'].includes(runnerFor(f.path));
      find('[data-tool=split]').disabled=s.files.length<2;
      find('[data-tool=compare]').disabled=!f;
      find('[data-tool=select-file]').disabled=!f;
      find('.ide-save-state').textContent=f?state:'';
      find('.ide-lang').textContent=f?f.language+(typed(f)?' · '+(f.analysis||'Initializing'):''):'';
      find('.ide-save-state').classList.toggle('modified',!!f?.dirty);
      const crumbs=find('.ide-crumb span');
      if(crumbs.title!==(f?.path||'')){
        crumbs.title=f?.path||'';
        crumbs.innerHTML=f?[...f.path.split('/').slice(0,-1).map(e),fileIcon(f.path)+e(basename(f.path))].join(icon('chevron')):'';
      }
      const go=find('[data-tool=goto]');
      go.hidden=!f;
      if(f) {
        const {doc,selection:{main:r}}=f.view.state,line=doc.lineAt(r.head);
        go.textContent='Ln '+line.number+', Col '+(r.head-line.from+1)+(r.empty?'':' · '+(r.to-r.from)+' selected');
      }
      agent.context();
      tabs.querySelectorAll('[data-index].ide-tab').forEach(b=>{
        const file=s.files[b.dataset.index];
        b.classList.toggle('active',file===f);
        b.querySelector('.code-mark').textContent=file?.dirty?'●':'';
      });
    }
    function focusFile(f){
      s.recovery?.schedule();
      if(f&&!f.fresh)recent=[f.path,...recent.filter(x=>x!==f.path)].slice(0,3);
      analyzeSoon();s.active=f; s.folder=parent(f?.path||'');
      update();drawList();outline();
      canvas.classList.toggle('focused',s.left===f);
      second.classList.toggle('focused',s.right===f);
    }
    function drawPanes(){
      for (const [pane,file] of [[canvas,s.left],[second,s.right]]) {
        if(file && pane.firstElementChild!==file.view.dom) pane.replaceChildren(file.view.dom);
        if(!file)pane.replaceChildren();
        file?.view.requestMeasure();
      }
      second.hidden=!s.right;
      find('[data-tool=split]').setAttribute('aria-pressed',String(!!s.right));
      if(!s.left)canvas.innerHTML=startScreen(project,recent,e,icon,fileIcon);
    }
    function activate(f){
      ++fileRequest;
      if(s.right && !s.files.includes(s.right))s.right=null;
      if(s.left && !s.files.includes(s.left)){s.left=s.right;s.right=null;}
      if(!s.left || f!==s.right && f!==s.left) {
        if(s.right && s.active===s.right)s.right=f;else s.left=f;
      }
      tabs.innerHTML=s.files.map((file,i)=>`<div class="ide-tab" data-index="${i}"><button data-edit="tab" data-index="${i}" title="${e(file.path)}">${fileIcon(file.path)}${e(s.files.some(t=>t!==file&&basename(t.path)===basename(file.path))?file.path:basename(file.path))}<span class="code-mark"></span></button><button data-edit="close" data-index="${i}" aria-label="Close ${e(file.path)}">${icon('close')}</button></div>`).join('');
      drawPanes();focusFile(f);notify();
      if(f && root.isConnected) f.view.focus();
      tabs.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function split(){
      if(s.right) {s.left=s.active;s.right=null;}
      else if(s.files.length>1)s.right=s.files.findLast(f=>f!==s.active);
      else return toast('Open a second file to split the editor.');
      drawPanes();focusFile(s.left);s.left.view.focus();
    }
    async function open(path,replace,fresh=false,draft=null) {
      if(!draft&&s.recovery.held(path)){await s.recovery.show();return;}
      const existing = s.files.find(f=>f.path===path);
      if (existing && !replace) return activate(existing);
      if (replace?.saving) return;
      const id = ++fileRequest;
      const oldDoc = replace?.view.state.doc;
      try {
        const data = fresh ? {content:''} : await request(project,path);
        if (id!==fileRequest || replace && (!s.files.includes(replace) || replace.view.state.doc!==oldDoc || replace.saving)) return;
        const [name,syntax] = language(path);
        const f = {path,language:name,version:data.version,readOnly:!!data.readOnly,dirty:fresh,fresh,wrapping:new Compartment()};
        f.view = new EditorView({doc:data.content,extensions:[
          basicSetup,oneDark,syntax,nonce,f.wrapping.of([]),languageTools(f),
          EditorView.domEventHandlers({focus:()=>{
            if(s.active!==f && (s.left===f||s.right===f))focusFile(f);
            return false;
          }}),
          EditorState.readOnly.of(f.readOnly),EditorView.editable.of(!f.readOnly),EditorView.contentAttributes.of({'aria-label':path,'spellcheck':'false','autocorrect':'off','autocapitalize':'off'}),
          keymap.of([indentWithTab,{key:'Mod-s',run:()=>{save();return true;}}]),
          EditorView.updateListener.of(change=>{
            if(change.selectionSet)s.recovery.schedule();
            if (change.docChanged) {
              f.modified=Date.now();s.recovery.schedule();
              for(const t of s.files)if(typed(t))t.analysis='Analyzing';
              analyzeSoon();
              f.diagnostics=null;
              const before=f.dirty;
              f.dirty=f.fresh || !change.state.doc.eq(f.saved);
              notify();
              if(before!==f.dirty)drawList();
              clearTimeout(outlineTimer);outlineTimer=setTimeout(outline,320);
            }
            if (s.active===f && (change.docChanged||change.selectionSet)) update();
          })
        ]});
        f.saved=f.view.state.doc;
        f.modified=Date.now();
        f.view.scrollDOM.addEventListener('scroll',s.recovery.schedule);
        if (replace) {
          s.files[s.files.indexOf(replace)]=f;
          if(s.left===replace)s.left=f;
          if(s.right===replace)s.right=f;
          replace.view.destroy();
        }
        else s.files.push(f);
        if(draft){
          if(draft.dirty){
            f.version=draft.version;
            f.view.dispatch({changes:{from:0,to:f.saved.length,insert:draft.text}});
            f.modified=draft.modified;
          }
          const clamp=n=>Math.min(n||0,f.view.state.doc.length);
          f.view.dispatch({selection:{anchor:clamp(draft.anchor),head:clamp(draft.head)}});
        }
        activate(f);
        if(draft)requestAnimationFrame(()=>{f.view.scrollDOM.scrollTop=draft.scroll||0;});
        return true;
      } catch(err) { toast(err.message,true); }
    }
    async function save(f=s.active) {
      if (!f?.dirty || f.readOnly || f.saving) return;
      const doc=f.view.state.doc;
      f.saving=true; update();
      try {
        const data = await request(project,f.path,f.fresh?'create':'save',{version:f.version,content:doc.toString()});
        if (f.fresh) { f.fresh=false; recent=[f.path,...recent.filter(x=>x!==f.path)].slice(0,3);refreshFiles(); }
        f.version=data.version; f.saved=doc; f.dirty=!doc.eq(f.view.state.doc);
        const mark=tabs.children[s.files.indexOf(f)]?.querySelector('.code-mark');
        if (mark) mark.textContent=f.dirty?'●':'';
        notify();s.recovery.schedule();
        drawList(); if(s.mode==='git')tools.refreshGit();
        toast('Saved '+f.path);
      } catch(err) { toast(err.message,true); }
      finally { f.saving=false; update(); }
    }
    function discardOrRun(f,run) {
      if (!f || f.saving) return;
      if (!f.dirty) return run();
      openDialog('Discard unsaved changes?',`<div class="form-content"><p>Discard your unsaved edits to ${e(f.path)}?</p></div><div class="dialog-footer"><button class="button" data-action="close-dialog">Keep editing</button><button class="button danger-text" id="discard-file">Discard changes</button></div>`);
      document.querySelector('#discard-file').onclick=()=>{closeDialog();run();};
    }
    function focusMode(enabled){
      root.classList.toggle('ide-focus',enabled);
      const trigger=find('[data-tool=focus]');
      trigger.setAttribute('aria-pressed',String(enabled));
      find('[data-tool=assistant]').setAttribute('aria-pressed',String(!enabled&&!find('.ide-assistant').hidden));
      trigger.innerHTML=icon(enabled?'shrink':'expand');
      trigger.title=enabled?'Exit focus mode · ⇧⌘E':'Focus mode · ⇧⌘E';
      trigger.setAttribute('aria-label',trigger.title);
      s.active?.view.focus();
    }
    function panel(key) {
      if(root.classList.contains('ide-focus'))focusMode(false);
      if(root.clientWidth<950)find('.ide-assistant').hidden=true;
      find('[data-tool=assistant]').setAttribute('aria-pressed',String(!find('.ide-assistant').hidden));
      root.classList.remove('no-side');
      s.mode=key;
      for (const p of root.querySelectorAll('[data-mode]'))p.hidden=p.dataset.mode!==key;
      for (const b of root.querySelectorAll('.ide-modes button'))b.setAttribute('aria-pressed',String(b.dataset.tool===key));
      if(key==='git')tools.refreshGit();
      if(key==='search')find('.ide-query').focus();
      if(key==='outline')outline();
    }
    function execute(mode){
      const f=s.active;
      if(!f||f.dirty||!runnerFor(f.path))return toast('Save a supported source file first.',true);
      const debugging=mode==='debug';
      const binary=runnerFor(f.path);
      if(debugging && !['node','python3'].includes(binary))return toast('Debug JavaScript, TypeScript or Python files.',true);
      const args=debugging?(binary==='node'?' inspect':' -m pdb'):'';
      openDialog(debugging?'Debug file':'Run file',`<div class="form-content"><code>${e(binary+args+' '+f.path)}</code><p>Runs the saved file in ${e(project.path)} with your Mac account permissions. Only run code you trust.</p></div>
        <div class="dialog-footer"><button class="button" data-action="close-dialog">Cancel</button><button class="button primary" id="start-file">${debugging?'Start debugger':'Run file'}</button></div>`);
      document.querySelector('#start-file').onclick=()=>{closeDialog();void terminal.start(mode,f.path);};
    }
    const commandIcons={
      files:'file',search:'search',new:'newFile',mkdir:'newFolder',save:'save','save-all':'save',
      goto:'arrow',split:'split',compare:'diff',definition:'code',outline:'list',git:'git',
      assistant:'spark',terminal:'terminal',run:'play',debug:'bug',sidebar:'sidebar',focus:'expand',
      wrap:'wrap',close:'close',reload:'routine'
    };
    const commands=[
      ['files','Go to file','⌘P'],['search','Search project','⇧⌘F'],['new','New file','⇧⌘N'],['mkdir','New folder'],['save','Save file','⌘S'],
      ['save-all','Save all files','⌥⌘S'],['goto','Go to line','⌃G'],['split','Toggle split editor','⌘\\'],['compare','Compare with saved version'],
      ['definition','Go to definition','F12'],['outline','Show outline and problems'],['git','Review Git changes'],['assistant','Toggle agent panel','⌘L'],
      ['terminal','Toggle terminal','⌃`'],['run','Run active file','⌃R'],['debug','Debug active file'],['sidebar','Toggle explorer','⌘B'],
      ['focus','Toggle focus mode','⇧⌘E'],['wrap','Toggle word wrap'],['close','Close active file'],['reload','Reload from disk']
    ].map(([key,label,shortcut])=>({key,label,shortcut,glyph:commandIcons[key],run:()=>action(key)}));
    async function action(key){
      const f=s.active;
      if(['tree','git','search','outline'].includes(key)) return panel(key);
      if(key==='files')return tools.palette();
      if(key==='commands'){
        const available=commands.filter(({key})=>{
          if(['files','search','new','mkdir','git','assistant','terminal','sidebar','focus'].includes(key))return true;
          if(!f)return false;
          if(key==='definition')return typed(f);
          if(key==='save')return f.dirty&&!f.saving&&!f.readOnly;
          if(key==='save-all')return s.files.some(file=>file.dirty&&!file.saving&&!file.readOnly);
          if(key==='split')return s.files.length>1;
          if(['run','debug','reload'].includes(key))return !find('[data-tool='+key+']').disabled;
          return true;
        });
        return tools.palette(available);
      }
      if(key==='new'||key==='mkdir')return newItem(key==='mkdir');
      if(key==='find')return tools.search();
      if(key==='terminal')return terminal.toggle();
      if(key==='run'||key==='debug')return execute(key);
      if(key==='focus')return focusMode(!root.classList.contains('ide-focus'));
      if(key==='collapse'){expanded.clear();expanded.add('');s.folder='';drawList();return;}
      if(key==='sidebar'){
        if(root.classList.contains('ide-focus')){focusMode(false);root.classList.remove('no-side');}
        else root.classList.toggle('no-side');
        if(!root.classList.contains('no-side')&&root.clientWidth<950){
          find('.ide-assistant').hidden=true;
          find('[data-tool=assistant]').setAttribute('aria-pressed','false');
        }
        return;
      }
      if(key==='assistant'){
        const pane=find('.ide-assistant');
        const focusing=root.classList.contains('ide-focus');
        if(focusing)focusMode(false);
        pane.hidden=focusing?false:!pane.hidden;
        find('[data-tool=assistant]').setAttribute('aria-pressed',String(!pane.hidden));
        if(!pane.hidden){
          s.restoreSide=root.clientWidth<950&&!root.classList.contains('no-side');
          if(s.restoreSide)root.classList.add('no-side');
          agent.refresh();find('.ide-compose textarea').focus();
        }else if(s.restoreSide)root.classList.remove('no-side');
        return;
      }
      if(key==='prepare')return agent.prepare();
      if(key==='save-all'){for (const file of s.files) await save(file);return;}
      if(key.startsWith('term-')||key.startsWith('debug-')||key==='interrupt')return terminal.action(key);
      if(!f)return;
      if(key==='save')return save();
      if(key==='close')return closeFile(f);
      if(key==='select-file'){panel('tree');return reveal(parent(f.path));}
      if(key==='definition')return typed(f)?definition(f):toast('Go to definition supports JavaScript and TypeScript.');
      if(key==='goto')return gotoLine(f.view);
      if(key==='split')return split();
      if(key==='compare')return compare(f,f.saved.toString(),f.view.state.doc.toString());
      if(key==='wrap'){f.wrap=!f.wrap;update();f.view.dispatch({effects:f.wrapping.reconfigure(f.wrap?EditorView.lineWrapping:[])});}
      if(key==='reload'&&!f.fresh)discardOrRun(f,()=>open(f.path,f));
    }
    function closeFile(f) {
      discardOrRun(f,()=>{
        f.view.destroy();s.files.splice(s.files.indexOf(f),1);
        activate(s.active===f?(s.left===f?s.right:s.left)||s.files.at(-1):s.active);
      });
    }
    function newItem(folder) {
      const label=folder?'folder':'file';
      const dir=s.folder;
      openDialog('New '+label,`<form id="new-source"><div class="form-content"><label>${folder?'Folder':'File'} name<input required maxlength="200" placeholder="${folder?'src':'example.ts'}" autofocus></label>
        <p>In ${e(dir||project.name)}${folder?'':' · Created on disk when you save.'}</p><p role="alert"></p></div>
        <div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button class="button primary">${folder?'Create folder':'Open draft'}</button></div></form>`);
      document.querySelector('#new-source').onsubmit=async ev=>{
        ev.preventDefault();
        const form=ev.currentTarget,name=form.querySelector('input').value.trim(),full=[dir,name].filter(Boolean).join('/');
        if(!name||name.startsWith('.')||/[\\/]/.test(name)||folders.get(dir)?.entries?.some(x=>x.name===name)||s.files.some(x=>x.path===full)){
          form.querySelector('[role=alert]').textContent='Choose an unused, non-hidden name.';return;
        }
        if(folder){
          try{await ask('mkdir',{path:full});closeDialog();await refreshFiles();await reveal(full);panel('tree');}
          catch(err){form.querySelector('[role=alert]').textContent=err.message;}
        }else{closeDialog();open(full,null,true);}
      };
    }
    root.addEventListener('click',event=>{
      const trigger=event.target.closest('[data-edit],[data-tool],[data-jump]');
      if(!trigger)return;
      const {edit,tool,path,index,jump:line}=trigger.dataset;
      if(tool==='recover')return void s.recovery.show();
      if(tool)return void action(tool);
      if(line)return jump(+line);
      if(edit==='new')newItem(false);
      if(edit==='directory')browse(path);
      if(edit==='refresh')refreshFiles();
      if(edit==='file')open(path);
      if(edit==='tab')activate(s.files[index]);
      if(edit==='save')save();
      if(edit==='close')closeFile(s.files[index]);
    });
    for (const handle of root.querySelectorAll('[data-resize]')) {
      const dir=handle.dataset.resize;
      handle.onpointerdown=ev=>{handle.setPointerCapture(ev.pointerId);ev.preventDefault();};
      handle.onpointermove=ev=>{
        if(!handle.hasPointerCapture(ev.pointerId))return;
        const rect=root.getBoundingClientRect(),vertical=dir==='bottom';
        const size=vertical?rect.bottom-ev.clientY-31:dir==='left'?ev.clientX-rect.left:rect.right-ev.clientX;
        root.style.setProperty('--ide-'+dir,Math.round(Math.max(vertical?130:190,Math.min(size,vertical?rect.height*.6:rect.width*.38)))+'px');
      };
    }
    s.shortcut=action;
    s.refresh=()=>{
      const name=getState().projects.find(p=>p.id===project.id)?.name;
      if(name&&name!==project.name){
        project.name=name;
        find('.ide-back strong').textContent=name;
        drawList();
        if(!s.left)drawPanes();
      }
      agent.refresh();s.left?.view.requestMeasure();s.right?.view.requestMeasure();};
    s.recovery=recovery({s,ask,open,activate,compare,openDialog,closeDialog,toast,e,find});
    panel('tree');activate(null);refreshFiles();
    return s;
  }
  setInterval(()=>current?.refreshTypes(),2500);
  const persist=()=>{for(const s of sessions.values())s.recovery.flush();};
  setInterval(persist,5000);window.addEventListener('pagehide',persist);
  const visible=()=>current?.root.isConnected&&!document.querySelector('dialog[open]');
  window.addEventListener('ultharness-save',()=>{if(visible())current.shortcut('save');});
  window.addEventListener('keydown',ev=>{
    if(!visible()||ev.altKey&&!ev.metaKey)return;
    const key=ev.key.toLowerCase();
    const command=ev.metaKey ? (ev.shiftKey?{p:'commands',f:'search',n:'new',e:'focus'}:{p:'files',l:'assistant',b:'sidebar','\\':'split',s:ev.altKey?'save-all':'save'}):
      ev.ctrlKey?{'`':'terminal',g:'goto',r:'run'}:{};
    if(ev.target.closest('.xterm')&&ev.ctrlKey&&key!=='`')return;
    if(Object.hasOwn(command,key)){ev.preventDefault();ev.stopPropagation();current.shortcut(command[key]);}
  },true);
  function mount(host,project) {
    const id = JSON.stringify([project.id,project.path]);
    if (!sessions.has(id)) sessions.set(id,workspace(project));
    current=sessions.get(id);
    host.replaceChildren(current.root);
    current.refresh();current.recovery.start();
  }
  return {mount,dirty:id=>dirty(id)||[...sessions.values()].some(s=>(!id||s.project.id===id)&&s.running)};
}

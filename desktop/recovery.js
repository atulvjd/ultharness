export function recovery({s,ask,open,activate,compare,openDialog,closeDialog,toast,e,find}){
  let prior,pending=[],timer,writing=false,changed=false,started=false;
  const button=find('[data-tool="recover"]');
  function schedule(){
    changed=true;
    clearTimeout(timer);
    timer=setTimeout(flush,450);
  }
  async function flush(){
    if(!prior||writing||!changed)return;
    writing=true;
    changed=false;
    try{
      const tabs=s.files.map(f=>{
        const {anchor,head}=f.view.state.selection.main;
        return {path:f.path,version:f.version,dirty:f.dirty,fresh:f.fresh,modified:f.modified,
          anchor,head,scroll:Math.round(f.view.scrollDOM.scrollTop),text:f.dirty?f.view.state.doc.toString():undefined};
      });
      const layout=pending.length?prior:{left:s.left?.path,right:s.right?.path,active:s.active?.path};
      const result=await ask('draft-save',{revision:prior.revision,tabs:[...pending,...tabs],
        active:layout.active,left:layout.left,right:layout.right});
      prior.revision=result.revision;
      button.textContent=result.skipped?'Recovery · excluded':pending.length?'Recovery ('+pending.length+')':'Recovery';
      button.title=result.skipped?'Sensitive files or possible credentials excluded from recovery':'Local session recovery';
    }catch{
      changed=true;
      button.textContent='Recovery failed';
      button.title='Save files manually. Check storage, session size and other windows.';
    }finally{writing=false;}
  }
  async function inspect(tab){
    try{
      const disk=await ask('read',{path:tab.path});
      return {...disk,label:disk.version===tab.version?'On disk':tab.dirty?'Conflict · disk changed':'Updated on disk'};
    }catch{return {missing:true,label:tab.fresh?'New file':'Missing or inaccessible'};}
  }
  async function show(){
    if(!pending.length)return toast(button.title||'No previous session to restore.');
    const rows=[...pending],status=[];
    for(const tab of rows){
      const {missing,label}=await inspect(tab);
      status.push({missing,label});
    }
    if(!s.root.isConnected)return;
    openDialog('Recover · '+e(s.project.name),`<div class="form-content">${rows.map((t,i)=>`
      <p><strong>${e(t.path)}</strong> · ${t.dirty?'Draft':'Tab'} · ${status[i].label}
      ${t.modified?new Date(t.modified).toLocaleString():''}<br>
      <button class="button" data-restore="${i}">Restore</button>
      ${t.dirty&&!status[i].missing?`<button class="button" data-diff="${i}">Compare with disk</button>`:''}
      <button class="button" data-forget="${i}">Discard</button></p>`).join('')}
      <p>Restore opens buffers only. Copy conflicting edits before reloading the disk version.</p></div>
      <div class="dialog-footer"><button class="button" data-forget="all">Discard all</button>
      <button class="button primary" data-restore="all">Restore all</button></div>`);
    for(const b of document.querySelectorAll('dialog [data-diff]'))b.onclick=async()=>{
      const i=+b.dataset.diff,disk=await inspect(rows[i]);
      if(disk.missing)return toast('File is unavailable.',true);
      if(b.isConnected){closeDialog();compare(rows[i],disk.content,rows[i].text);}
    };
    for(const b of document.querySelectorAll('dialog [data-forget]'))b.onclick=()=>{
      const chosen=b.dataset.forget;
      closeDialog();
      openDialog('Discard recovery data?',`<div class="dialog-footer"><button class="button" data-action="close-dialog">Cancel</button><button class="button" id="confirm-forget">Discard ${chosen==='all'?'all':e(rows[chosen].path)}</button></div>`);
      document.querySelector('#confirm-forget').onclick=()=>{
        pending=pending.filter(t=>chosen!=='all'&&t!==rows[chosen]);
        closeDialog();schedule();flush();
      };
    };
    for(const b of document.querySelectorAll('dialog [data-restore]'))b.onclick=async()=>{
      closeDialog();
      const all=b.dataset.restore==='all';
      for(const t of all?rows:[rows[b.dataset.restore]]){
        const disk=await inspect(t);
        if(disk.missing&&!t.dirty){toast('Unavailable · '+t.path,true);continue;}
        if(await open(t.path,null,!!disk.missing,t))pending=pending.filter(x=>x!==t);
      }
      const file=path=>s.files.find(f=>f.path===path);
      if(all&&file(prior.left)){
        s.left=file(prior.left);s.right=file(prior.right)||null;
        activate(file(prior.active)||s.left);
      }
      schedule();
    };
  }
  async function start(){
    if(started)return;
    started=true;
    try{
      prior=await ask('draft-load');
      pending=prior.tabs;
      if(pending.length){button.textContent='Recovery ('+pending.length+')';if(!document.querySelector('dialog[open]'))await show();}
      else if(changed)schedule();
    }catch{button.textContent='Recovery unavailable';toast('Recovery unavailable. Save edits manually.',true);}
  }
  return {start,show,schedule,flush,held:path=>!prior||pending.some(t=>t.path===path)};
}

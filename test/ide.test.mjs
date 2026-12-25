import test from 'node:test';
import {stripVTControlCharacters} from 'node:util';
import {languageTools} from '../language.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {ideAction} from '../ide.mjs';
import {terminals} from '../terminal.mjs';

function project(t){
  const root=mkdtempSync(path.join(tmpdir(),'ultharness-ide-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return {id:'temp',path:root};
}

test('Explorer and search stay in the project and report exact locations',async t=>{
  const {path:root}=project(t);
  const request=(op,params)=>ideAction(root,op,params);
  await request('mkdir',{path:'Sources'});
  await request('create',{path:'Sources/index.ts',content:'const x = 1;\n  console.log(x);'});
  writeFileSync(path.join(root,'password.txt'),'console');
  writeFileSync(path.join(root,'.env'),'console');
  symlinkSync('Sources',path.join(root,'link'));
  assert.deepEqual((await request('list',{path:''})).entries.map(x=>x.name),['Sources']);
  assert.deepEqual((await request('search',{query:'CONSole'})).results,[{path:'Sources/index.ts',line:2,column:2,start:2,excerpt:'  console.log(x);',length:7}]);
  assert.equal((await request('search',{query:'Console',caseSensitive:true})).results.length,0);
  assert.equal((await request('search',{query:'sridx',files:true})).results[0].path,'Sources/index.ts');
  for(const name of ['../bad','link/new','password.txt']) await assert.rejects(request('mkdir',{path:name}));
});

test('Source control reviews a literal path, stages and unstages with and without HEAD',async t=>{
  const {path:root}=project(t);
  const git=(...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','commit.gpgsign=false','-c','user.name=Fixture','-c','user.email=fixture@example.invalid',...args],{cwd:root});
  git('init','-q');
  const name='demo [a].js';
  const request=(op,staged=false)=>ideAction(root,'git-'+op,{path:name,staged});
  writeFileSync(path.join(root,name),'hello\n');
  writeFileSync(path.join(root,'demo a.js'),'other\n');
  assert.match((await request('diff')).diff,/\+hello/);
  await request('stage');
  assert.equal((await request('status')).items.filter(x=>x.staged).length,1);
  await request('unstage',true);
  await request('stage');
  git('commit','-qm','Initial');
  writeFileSync(path.join(root,name),'there\n');
  await request('stage');
  assert.match((await request('diff',true)).diff,/\+there/);
  await request('unstage',true);
  assert.match((await request('status')).history[0],/Initial/);
  assert.match((await request('diff')).diff,/-hello/);
});

function tty(t) {
  const p=project(t),helper=path.join(p.path,'bridge');
  execFileSync('/usr/bin/xcrun',['clang','-Wall','desktop/pty.c','-o',helper]);
  const pool=terminals(helper);
  t.after(()=>pool.close());
  return {p,pool,request:(op,body)=>pool.perform(p,'term-'+op,body)};
}
test('Real PTY accepts input and resize and isolates sessions by project',{skip:process.platform!=='darwin'},async t=>{
  const {p,pool,request}=tty(t);
  writeFileSync(path.join(p.path,'demo.js'),"process.stdout.once('resize',()=>console.log('resized',process.stdout.columns));console.log('tty',process.stdout.isTTY,process.stdout.columns);process.stdin.once('data',d=>{console.log('got',d.toString().trim(),process.stdout.getWindowSize()[0]);process.exit(0)})");
  const {id}=await request('open',{mode:'run',path:'demo.js',cols:88,rows:20});
  await assert.rejects(pool.perform({...p,id:'other'},'term-read',{id}));
  const first=await request('read',{id});
  assert.match(stripVTControlCharacters(first.buffer),/tty true 88/);
  await request('write',{id,cols:104,rows:25});
  const resized=await request('read',{id});
  assert.match(stripVTControlCharacters(resized.buffer),/resized 104/);
  await request('write',{id,input:'hello\r'});
  let text='';
  for(let i=0;i<12;i++){
    const data=await request('read',{id});
    text+=data.buffer;
    if(data.ended){assert.equal(data.code,0);break;}
  }
  assert.match(stripVTControlCharacters(text),/got hello 104/);
  await assert.rejects(request('open',{mode:'run',path:'../external.js'}));
});
test('Debug session pauses a local JavaScript fixture',{skip:process.platform!=='darwin'},async t=>{
  const {p,request}=tty(t);
  writeFileSync(path.join(p.path,'debug.js'),"console.log('fixture')");
  const {id}=await request('open',{mode:'debug',path:'debug.js',cols:88,rows:20});
  let text='';
  for(let i=0;i<12;i++){
    const data=await request('read',{id});
    text+=data.buffer;
    if(data.ended||text.includes('Break on start'))break;
  }
  assert.match(text,/Break on start/);
  await request('close',{id});
});

test('Language worker resolves local imports, types, completions and definitions',async t=>{
  const {path:root}=project(t),tools=languageTools();
  t.after(()=>tools.close());
  writeFileSync(path.join(root,'library.ts'),'export const message = "hello";');
  const content="import {message} from './library';\nconst result: number = message;";
  const request=async(kind,text=content,position=text.lastIndexOf('message')+2)=>
    (await tools.perform(root,{kind,path:'draft.ts',content:text,position})).value;
  assert.equal((await request('diagnostics'))[0]?.source,'TS2322');
  assert.equal((await request('definition')).path,'library.ts');
  assert.match((await request('hover')).text,/message/);
  const draft=content+'\nmessage.toU';
  assert.ok((await request('complete',draft,draft.length)).some(x=>x.label==='toUpperCase'));
});

test('Agent edits require explicit review and refuse changed buffers without calling a provider',async t=>{
  const {agentPanel}=await import('../desktop/agent-panel.js');
  const {EditorState}=await import('@codemirror/state');
  const form={},nodes=new Map();
  const find=selector=>{
    if(!nodes.has(selector))nodes.set(selector,{});
    return nodes.get(selector);
  };
  const doc='const value = 12;';
  const view={
    state:EditorState.create({doc,selection:{anchor:14,head:16}}),
    dispatch(spec){this.state=this.state.update(spec).state;}
  };
  const file={path:'sample.ts',view};
  const projectState={tasks:[],artifacts:[]};
  const s={project:{id:'sample'},files:[file],active:file};
  const previous=globalThis.document;
  globalThis.document={querySelector:()=>form};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  let request,diff,notice;
  const panel=agentPanel({s,find,e:v=>v,getState:()=>projectState,taskForm:r=>{request=r;},
    compare:(file,before,after,apply)=>{diff={file,before,after,apply};},toast:msg=>{notice=msg;}});
  find('.ide-compose select').value='edit';
  find('.ide-compose textarea').value='Increase by one';
  panel.prepare();
  assert.equal(request.ask,true);
  assert.deepEqual(request.contextPaths,['sample.ts']);
  assert.match(request.description,/selection from line 1 column 15/);
  const task={...request,id:'fixture',intent:'ask',status:'done'};
  projectState.tasks.push(task);
  projectState.artifacts.push({taskId:task.id,content:['```ts','13','```'].join('\n')});
  form.editorCreated(task);
  const review=()=>find('.ide-thread').onclick({target:{closest:()=>({dataset:{proposal:task.id}})}});
  review();
  assert.equal(diff.before,doc);
  assert.equal(diff.after,'const value = 13;');
  assert.equal(view.state.doc.toString(),doc);
  view.dispatch({changes:{from:0,insert:' '}});
  diff.apply();
  assert.match(notice,/changed/);
  assert.equal(view.state.doc.toString(),' '+doc);
  view.dispatch({changes:{from:0,to:1}});
  review();
  diff.apply();
  assert.equal(view.state.doc.toString(),'const value = 13;');
});

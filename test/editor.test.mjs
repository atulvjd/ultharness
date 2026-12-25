import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,statSync,symlinkSync,linkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {editFile} from '../editor.mjs';

function fixture(t, text) {
  const root=mkdtempSync(path.join(tmpdir(),'uh-edit-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const file=path.join(root,'example.js');
  writeFileSync(file,text,{mode:0o755});
  const read=(name='example.js')=>editFile(root,'read',{path:name});
  const save=(version,content)=>editFile(root,'save',{path:'example.js',version,content});
  return {root,file,read,save};
}

test('save preserves UTF-8 BOM, executable mode, and CRLF endings across edits',t=>{
  const {file,read,save}=fixture(t,'\uFEFFone\r\n二\r\n');
  const first=read();
  assert.equal(first.content,'one\n二\n');
  const second=save(first.version,'✨\nnext\n');
  assert.equal(readFileSync(file,'utf8'),'\uFEFF✨\r\nnext\r\n');
  assert.equal(statSync(file).mode&0o777,0o755);
  assert.equal(second.version,read().version);
  save(second.version,'');
  assert.equal(read().content,'');
});

test('conflicting agent edits stay on disk',t=>{
  const {file,read,save}=fixture(t,'original');
  const first=read();
  writeFileSync(file,'external');
  assert.throws(()=>save(first.version,'stale'),{status:409});
  assert.equal(readFileSync(file,'utf8'),'external');
});

test('editor denies excluded paths, binary data, large files and unsafe replacements',t=>{
  const {root,file,read,save}=fixture(t,'a\r\nb\n');
  assert.ok(read().readOnly);
  assert.throws(()=>save(read().version,'x'));
  symlinkSync(file,path.join(root,'alias.js'));
  for(const name of ['.env','../other',file,'alias.js','node_modules/foo.js']) assert.throws(()=>read(name));
  for(const bytes of [Buffer.from([255]),Buffer.alloc(2),Buffer.alloc(1_048_577,65)]) {
    writeFileSync(file,bytes);
    assert.throws(()=>read());
  }
  writeFileSync(file,'test');
  linkSync(file,path.join(root,'hard.js'));
  assert.ok(read().readOnly);
});

test('only the desktop can read and save files under the current project root',async t=>{
  const {createApp}=await import('../server.mjs');
  const {once}=await import('node:events');
  const {root,read}=fixture(t,'const n = 1;');
  const app=createApp({root,dataDir:path.join(root,'.data'),gatewayControl:'fixture'});
  try {
    app.server.listen(0,'127.0.0.1');
    await once(app.server,'listening');
    const post=(op,body={},key='fixture')=>fetch('http://127.0.0.1:'+app.server.address().port+'/api/editor/'+op,{
      method:'POST',headers:{'content-type':'application/json','X-Ultharness-Control':key},
      body:JSON.stringify({projectId:'project_home',root,path:'example.js',...body})
    });
    assert.equal((await post('read',{},'')).status,403);
    assert.equal((await post('read',{root:'/'})).status,409);
    const {version,content}=await (await post('read')).json();
    assert.equal(content,'const n = 1;');
    assert.equal((await post('save',{version,content:'const n = 2;'})).status,200);
    assert.equal(read().content,'const n = 2;');
    assert.equal((await post('save',{version,content:'stale'})).status,409);
  } finally { await app.close(); }
});

test('new files are created exclusively under the source folder',t=>{
  const {root,read}=fixture(t,'untouched');
  const create=path=>editFile(root,'create',{path,content:'Hello'});
  assert.equal(create('hello.md').version,read('hello.md').version);
  assert.throws(()=>create('example.js'),{status:409});
  assert.equal(read().content,'untouched');
  for (const name of ['../escape','.secret','hidden.key','dist/app.js']) assert.throws(()=>create(name));
});

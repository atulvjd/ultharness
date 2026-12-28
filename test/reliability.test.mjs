import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,unlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {analyze} from '../desktop/language-service.mjs';
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'uh21-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 return root;
}
test('same consumer tracks config, external writes, overlays, deletion and project isolation',t=>{
 const root=fixture(t),file=join(root,'value.ts');
 const run=(buffers={},dir=root)=>analyze(dir,{path:'main.ts',kind:'diagnostics',content:"import {v} from 'alias'; const x:number=v;",buffers}).map(d=>d.source);
 const good='export const v=42;',bad='export const v="changed";';
 writeFileSync(file,good);
 assert.ok(run().includes('TS2307'));
 writeFileSync(join(root,'tsconfig.json'),JSON.stringify({compilerOptions:{paths:{alias:['./value']}}}));
 assert.deepEqual(run(),[]);
 writeFileSync(file,bad);
 assert.ok(run().includes('TS2322'));
 assert.deepEqual(run({'value.ts':good}),[]);
 writeFileSync(file,good);
 assert.deepEqual(run(),[]);
 assert.ok(run({'value.ts':bad}).includes('TS2322'));
 unlinkSync(file);
 assert.ok(run().includes('TS2307'));
 writeFileSync(file,good);
 assert.deepEqual(run(),[]);
 assert.ok(run({},fixture(t)).includes('TS2307'));
});

import {DatabaseSync} from 'node:sqlite';
import {drafts} from '../recovery.mjs';
import {editFile} from '../editor.mjs';
test('reopen snapshot, preserve conflicting disk file, reject stale writers and clear',t=>{
 const root=fixture(t),project={id:'p',path:root},file=join(root,'x.ts'),store=join(root,'db');
 writeFileSync(file,'old');
 const original=editFile(root,'read',{path:'x.ts'});
 let db=new DatabaseSync(store);
 const tabs=[{path:'x.ts',dirty:true,version:original.version,text:'edit',anchor:2,head:1},
   {path:'new.ts',dirty:true,fresh:true,text:'new'},{path:'credentials.txt',dirty:true,text:'private'}];
 const save=()=>drafts(db,project,'draft-save',{tabs,left:'x.ts',right:'new.ts',revision:null});
 assert.equal(save().skipped,1);
 db.close();writeFileSync(file,'external');
 db=new DatabaseSync(store);
 t.after(()=>db.close());
 const restored=drafts(db,project,'draft-load');
 assert.deepEqual(JSON.parse(JSON.stringify(restored.tabs)),tabs.slice(0,2).map(a=>({fresh:false,...a})));
 assert.equal(restored.right,'new.ts');
 assert.throws(save,/another window/);
 assert.throws(()=>editFile(root,'save',{...restored.tabs[0],content:'edit'}),/changed/);
 assert.equal(editFile(root,'read',{path:'x.ts'}).content,'external');
 drafts(db,project,'draft-save',{revision:restored.revision,tabs:[]});
 assert.equal(drafts(db,project,'draft-load').tabs.length,0);
 db.exec("UPDATE editor_recovery_v1 SET body='{'");
 assert.throws(()=>drafts(db,project,'draft-load'),/preserved/);
 assert.equal(db.prepare('SELECT body FROM editor_recovery_v1').get().body,'{');
});

import {spawnSync} from 'node:child_process';
test('v0.20 tables survive recovery initialization and SIGKILL during next transaction',t=>{
 const root=fixture(t),store=join(root,'workspace.sqlite');
 let db=new DatabaseSync(store);
 db.exec('CREATE TABLE state(id INTEGER PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE gateway_scopes(scope TEXT PRIMARY KEY, body TEXT NOT NULL)');
 const state=JSON.stringify({projects:[{id:'p',path:root,memory:'design'}],agents:[{id:'a'}],integrations:[{name:'fixture'}],dailyTokenBudget:7000,tasks:[{id:'t',usage:{input_tokens:55}}]});
 const scope=JSON.stringify({combos:[{id:'c'}],keys:[{hash:'fixture',scope:'c'}],logs:[{tokens:23}]});
 db.prepare('INSERT INTO state VALUES(1,?)').run(state);
 db.prepare("INSERT INTO gateway_scopes VALUES('workspace',?)").run(scope);
 db.close();
 const child=spawnSync(process.execPath,['--input-type=module','-e',`
   import {DatabaseSync} from 'node:sqlite';
   import {drafts} from '${new URL('../recovery.mjs',import.meta.url)}';
   const db=new DatabaseSync(process.argv[1]);
   db.exec('PRAGMA journal_mode=WAL');
   drafts(db,{id:'p',path:process.argv[2]},'draft-save',{revision:null,active:'a.ts',left:'a.ts',right:'b.ts',
     tabs:[{path:'a.ts',text:'edit',dirty:true},{path:'b.ts',fresh:true,dirty:true,text:'new'}]});
   db.exec('BEGIN; DELETE FROM editor_recovery_v1');
   process.kill(process.pid,'SIGKILL');
 `,store,root]);
 assert.equal(child.signal,'SIGKILL',child.stderr.toString());
 db=new DatabaseSync(store);
 t.after(()=>db.close());
 const restored=drafts(db,{id:'p',path:root},'draft-load');
 assert.equal(restored.active,'a.ts');
 assert.equal(restored.right,'b.ts');
 assert.deepEqual(restored.tabs.map(t=>t.text),['edit','new']);
 assert.equal(db.prepare('SELECT body FROM state').get().body,state);
 assert.equal(db.prepare('SELECT body FROM gateway_scopes').get().body,scope);
});

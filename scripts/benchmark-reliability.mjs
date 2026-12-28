import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {analyze} from '../desktop/language-service.mjs';
import {ideAction} from '../ide.mjs';
import {drafts} from '../recovery.mjs';
import assert from 'node:assert/strict';

for(const size of [50,1000,5000]){
  const root=mkdtempSync(join(tmpdir(),'uh-benchmark-'));
  const db=new DatabaseSync(join(root,'.benchmark.sqlite'));
  try{
    for(let i=0;i<size;i++){
      const dir=join(root,'src'+Math.floor(i/100));
      if(i%100===0)mkdirSync(dir);
      writeFileSync(join(dir,i+'.ts'),i%100===0?'export const x=1;':`export {x} from './${i-1}';`);
    }
    const elapsed=start=>+(performance.now()-start).toFixed(2);
    const inspect=()=>analyze(root,{path:'main.ts',kind:'diagnostics',content:`import {x} from './src0/${Math.min(99,size-1)}'; const y:number=x;`});
    let start=performance.now();
    assert.equal(inspect().length,0);
    const first=elapsed(start);
    writeFileSync(join(root,'src0/0.ts'),'export const x="bad";');
    start=performance.now();
    assert.ok(inspect().some(d=>d.source==='TS2322'));
    const refresh=elapsed(start);
    start=performance.now();
    const result=await ideAction(root,'search',{files:true,query:(size-1)+'.ts'});
    assert.ok(result.results.length&&!result.truncated);
    const search=elapsed(start);
    let revision=null;
    const tabs=[{path:'main.ts',fresh:true,dirty:true,text:'x'.repeat(65536)}];
    start=performance.now();
    for(let i=0;i<20;i++)revision=drafts(db,{id:'bench',path:root},'draft-save',{tabs,revision}).revision;
    console.log({size,first,refresh,search,writeMean:elapsed(start)/20,rssMiB:Math.round(process.memoryUsage().rss/1048576)});
  }finally{db.close();rmSync(root,{recursive:true,force:true});}
}

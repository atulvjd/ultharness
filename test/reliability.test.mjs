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

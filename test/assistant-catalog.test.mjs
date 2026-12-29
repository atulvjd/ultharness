import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantOptions} from '../assistant-catalog.mjs';
import {freeRouterEntry} from '../routing.mjs';
import {integrationSettings,isFreeId} from '../integrations.mjs';
import {adapterArgs} from '../adapters.mjs';

test('local assistants exclude remote, embedding, option and duplicate IDs',()=>{
 const a=assistantOptions('ollama',['qwen:7b','qwen:7b','--help','cloud:latest','mxbai-embed-large:latest','bad id']);
 assert.equal(a.length,1);
 assert.deepEqual(adapterArgs(a[0],'review'),['run','qwen:7b']);
 assert.throws(()=>adapterArgs(a[0],'edit'));
});
test('OpenCode agents pin a free model and select plan or build explicitly',()=>{
 const a=assistantOptions('opencode',['opencode/example-free','other/x-free','opencode/paid','--help']);
 assert.equal(a.length,1);
 for(const mode of ['review','edit'])assert.deepEqual(adapterArgs(a[0],mode),['run','--model','opencode/example-free','--agent',mode==='edit'?'build':'plan']);
});
test('OpenRouter free catalog rejects paid, missing pricing and incompatible endpoints',()=>{
 const m={id:'vendor/model:free',pricing:{prompt:'0',completion:'0'},supported_parameters:['tools'],endpoints:['/api/v1/responses']};
 assert.ok(freeRouterEntry(m));
 for(const patch of [{pricing:{}},{pricing:{prompt:0,completion:1}},{id:'vendor/paid'},{supported_parameters:[]},{endpoints:['/chat/completions']}])assert.ok(!freeRouterEntry({...m,...patch}));
 assert.ok(isFreeId('openrouter/free'));
 assert.throws(()=>integrationSettings({preset:'openrouter-free',model:'vendor/paid'}));
 assert.throws(()=>integrationSettings({preset:'openrouter-free',baseUrl:'https://example.com'}));
});

test('OmniRoute coding agents require matching IDs and collapse aliases',()=>{
 const cli=['omniroute/oc/a-free','omniroute/opencode/a-free','omniroute/oc/stale-free','omniroute/oc/paid','omniroute/oc/--bad-free'];
 const live=['oc/a-free','opencode/a-free','oc/paid','oc/--bad-free','oc/unlisted-free'];
 const choices=assistantOptions('omniroute',cli,live);
 assert.equal(choices.length,1);
 assert.equal(choices[0].command,'opencode');
 assert.deepEqual(choices[0].reviewArgs,['run','--model','omniroute/oc/a-free','--agent','plan']);
 assert.deepEqual(assistantOptions('omniroute',cli,[]),[]);
});

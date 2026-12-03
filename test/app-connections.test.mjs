import { test } from 'node:test';
import assert from 'node:assert/strict';
import { integrationSettings, antigravityArgs, gatewayPresets } from '../integrations.mjs';
import { commandArgs } from '../server.mjs';
import { routingEnvironment } from '../routing.mjs';

test('gateway presets normalize metadata without retaining credentials or executable settings',()=>{
  for (const p of gatewayPresets.filter(p=>p.baseUrl)) assert.equal(integrationSettings({preset:p.id}).baseUrl,p.baseUrl);
  const saved=integrationSettings({preset:'custom',name:'Custom',baseUrl:'https://models.example/api',apiKey:'secret',command:'arbitrary',credentialEnv:'MY_MODEL_KEY'});
  assert.equal(saved.baseUrl,'https://models.example/api/v1'); assert.equal(saved.credentialEnv,'MY_MODEL_KEY');
  assert.ok(!JSON.stringify(saved).includes('secret')); assert.ok(!Object.hasOwn(saved,'command'));
  for(const body of [{preset:'unknown'},{baseUrl:'http://remote.example'},{baseUrl:'https://user:secret@example.com'},{baseUrl:'https://example.com',credentialEnv:'secret-value'},{baseUrl:'https://example.com',apiKey:'bad\nkey'}]) assert.throws(()=>integrationSettings(body));
});
test('custom gateways use a separate process credential and the Responses wire protocol',()=>{
 const route={provider:'compatible',baseUrl:'http://127.0.0.1:1234/v1',model:'local-model'};
 const args=commandArgs('codex','review',route),env=routingEnvironment('codex',route,'endpoint-key',{});
 assert.ok(args.includes('model_provider="ultharness_compatible"')); assert.ok(args.includes('model_providers.ultharness_compatible.wire_api="responses"'));
 assert.equal(env.ULTHARNESS_COMPATIBLE_KEY,'endpoint-key'); assert.equal(env.ULTHARNESS_OMNIROUTE_KEY,undefined);
 assert.ok(!args.join(' ').includes('endpoint-key'));
});
test('Antigravity uses native plan/edit modes without permission bypass flags or arbitrary tool bridge configuration',()=>{
 assert.ok(antigravityArgs('review').includes('plan')); assert.ok(antigravityArgs('edit').includes('accept-edits'));
 assert.ok(antigravityArgs('review').includes('stream-json')); assert.ok(antigravityArgs('review').includes('--sandbox'));
 assert.ok(!antigravityArgs('edit').some(a=>a.includes('skip-permissions')));
 assert.throws(()=>antigravityArgs('review',[{kind:'mcp'}]),/own configured tools/);
 assert.ok(antigravityArgs('review',[{kind:'reference',file:'README.md'}]).length);
});

import { normalizeBaseUrl, modelId } from './routing.mjs';
const bad = message => Object.assign(new Error(message), { status: 400 });
export const gatewayPresets = [
  { id:'omniroute', name:'OmniRoute', provider:'omniroute', baseUrl:'http://127.0.0.1:20128/v1', description:'Connect a local or hosted OmniRoute gateway and its model combinations.', docs:'https://github.com/cheaper-inference/OmniRoute' },
  { id:'openrouter-free', name:'OpenRouter Free', provider:'openrouter', baseUrl:'https://openrouter.ai/api/v1', description:'Free model variants and the free router. Requires an OpenRouter API key. Provider limits apply.', docs:'https://openrouter.ai/settings/keys' },
  { id:'openrouter', name:'OpenRouter', provider:'openrouter', baseUrl:'https://openrouter.ai/api/v1', description:'Use an OpenRouter key with a Responses-compatible coding model.', docs:'https://openrouter.ai/docs/cookbook/coding-agents/codex-cli' },
  { id:'ollama', name:'Ollama', provider:'compatible', baseUrl:'http://127.0.0.1:11434/v1', description:'Connect local models through Ollama’s Responses API.', docs:'https://docs.ollama.com/api/openai-compatibility' },
  { id:'lmstudio', name:'LM Studio', provider:'compatible', baseUrl:'http://127.0.0.1:1234/v1', description:'Use the local inference server and its loaded models.', docs:'https://lmstudio.ai/docs/developer/openai-compat' },
  { id:'custom', name:'Custom gateway', provider:'compatible', baseUrl:'', description:'Add another service implementing /models and the OpenAI Responses API.', docs:'' }
];
export const installedApps = [
  { id:'codex', name:'Codex', command:'codex', agentId:'agent_codex', docs:'https://developers.openai.com/codex/cli/', description:'Existing CLI account with review and workspace-edit runs.' },
  { id:'claude', name:'Claude Code', command:'claude', agentId:'agent_claude', docs:'https://code.claude.com/docs/en/overview', description:'Existing CLI account or an OmniRoute Anthropic endpoint.' },
  { id:'antigravity', name:'Antigravity', command:'agy', agentId:'agent_antigravity', docs:'https://antigravity.google/docs/cli/headless/', description:'Installed Antigravity CLI account, native plan/edit modes and streamed results.' },
  { id:'freebuff', name:'Freebuff', command:'freebuff', docs:'https://github.com/CodebuffAI/freebuff', description:'Interactive CLI setup. Automated runs are unavailable until a supported headless interface is verified.' }
];
export const isFreeId = id => typeof id==='string' && (id==='openrouter/free'||/^[a-z0-9~._-]+\/[a-z0-9._-]+:free$/i.test(id));
export function integrationSettings(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('Provide a connection object.');
  const preset = gatewayPresets.find(p => p.id === (body.preset || 'custom'));
  if (!preset) throw bad('Unknown connection preset.');
  const name = String(body.name || preset.name).trim();
  if (!name || name.length > 80 || /[\x00-\x1f]/.test(name)) throw bad('Use a connection name of 1–80 characters.');
  const provider = body.provider || preset.provider;
  if (!['omniroute','openrouter','compatible'].includes(provider)) throw bad('Choose a supported gateway protocol.');
  const baseUrl = normalizeBaseUrl(body.baseUrl || preset.baseUrl);
  if(preset.id==='openrouter-free' && (provider!==preset.provider || baseUrl!==preset.baseUrl ||
      body.model && !isFreeId(body.model))) throw bad('Choose the official OpenRouter endpoint and a free model.');
  const credentialEnv = String(body.credentialEnv || '').trim();
  if (credentialEnv && !/^[A-Z][A-Z0-9_]{0,79}$/.test(credentialEnv)) throw bad('Use an uppercase environment-variable name, not its value.');
  if (body.apiKey !== undefined && (typeof body.apiKey !== 'string' || body.apiKey.length > 4096 || /[\r\n]/.test(body.apiKey))) throw bad('Invalid gateway API key.');
  return { name, preset:preset.id, provider, baseUrl, model:modelId(body.model), credentialEnv };
}
export function antigravityArgs(mode, connections = []) {
  if (connections.some(c => c.kind === 'mcp')) throw bad('Antigravity uses its own configured tools. Do not attach Ultharness connections to this runner.');
  return ['--input-format','stream-json','--output-format','stream-json','--mode',mode === 'edit' ? 'accept-edits' : 'plan','--sandbox','--disable-slash-commands'];
}

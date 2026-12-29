import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolveExecutable,adapterEnvironment,adapterSettings} from './adapters.mjs';
import {discoverModels} from './routing.mjs';

// Only offer named routes present in both the configured gateway and installed CLI.
export function sharedRoutes(cliIds,gatewayIds){
  const available=new Set(gatewayIds);
  const seen=new Set();
  return cliIds.filter(id=>{
    const route=id.slice('omniroute/'.length);
    if(!/^omniroute\/(oc|opencode)\/[a-z0-9][a-z0-9._-]{0,45}-free$/.test(id) || !available.has(route))return false;
    const model=route.split('/')[1];
    if(seen.has(model))return false;
    seen.add(model);
    return true;
  });
}

export function assistantOptions(source,ids,gatewayIds=[]){
  const omni=source==='omniroute';
  if(omni)ids=sharedRoutes(ids,gatewayIds);
  const local=source==='ollama';
  if(!local && !omni && source!=='opencode')throw new Error('Unsupported model source');
  return [...new Set(ids)].filter(id=>local
    ? /^[a-z0-9][a-z0-9._:/-]{0,64}$/i.test(id)&&!/(embed|rerank|cloud)/i.test(id)
    : omni || /^opencode\/[a-z0-9][a-z0-9._-]{0,52}-free$/.test(id)
  ).sort().map(model=>{
    const args=agent=>['run','--model',model,'--agent',agent];
    return adapterSettings({
      name:local?'Ollama · '+model:omni?'OmniRoute · '+model.split('/').at(-1):'OpenCode · '+model.slice(9),
      command:local?'ollama':'opencode',reviewArgs:local?['run',model]:args('plan'),editArgs:local?null:args('build'),
      input:'stdin',output:'text',environment:{},
      description:local?'Local text assistant. Paste snippets in the prompt. No filesystem tools.':
        omni?'OpenCode via its configured OmniRoute provider. Free label only. Check endpoint, quota and provider data policies before approval.':
        'OpenCode Zen hosted model. Plan for review, Build for edits. Project access follows local OpenCode permissions. Provider limits and data policies apply.'
    });
  });
}

export async function assistantCatalog(source,gatewayIds=[]){
  if(!['ollama','opencode','omniroute'].includes(source))throw Object.assign(new Error('Unknown source'),{status:400});
  const command=source==='omniroute'?'opencode':source;
  const binary=resolveExecutable(command);
  if(!binary)throw Object.assign(new Error('Install '+command+' first.'),{status:400});
  if(source==='ollama')return assistantOptions(source,await discoverModels('http://127.0.0.1:11434/v1'));
  try{
    const {stdout}=await promisify(execFile)(binary,['models',source],{
      cwd:process.env.HOME,env:{...adapterEnvironment({environment:{}}),NO_COLOR:'1'},timeout:20000,maxBuffer:256000
    });
    return assistantOptions(source,stdout.split(/\s+/),gatewayIds);
  }catch{throw Object.assign(new Error('OpenCode catalog unavailable. Check the CLI and network.'),{status:502});}
}

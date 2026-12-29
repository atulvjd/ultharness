import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolveExecutable,adapterEnvironment,adapterSettings} from './adapters.mjs';
import {discoverModels} from './routing.mjs';

export function assistantOptions(source,ids){
  const local=source==='ollama';
  if(!local && source!=='opencode')throw new Error('Unsupported model source');
  return [...new Set(ids)].filter(id=>local
    ? /^[a-z0-9][a-z0-9._:/-]{0,64}$/i.test(id)&&!/(embed|rerank|cloud)/i.test(id)
    : /^opencode\/[a-z0-9][a-z0-9._-]{0,52}-free$/.test(id)
  ).sort().map(model=>{
    const args=agent=>['run','--model',model,'--agent',agent];
    return adapterSettings({
      name:local?'Ollama · '+model:'OpenCode · '+model.slice(9),
      command:source,reviewArgs:local?['run',model]:args('plan'),editArgs:local?null:args('build'),
      input:'stdin',output:'text',environment:{},
      description:local?'Local text assistant. Paste snippets in the prompt. No filesystem tools.':
        'OpenCode Zen hosted model. Plan for review, Build for edits. Project access follows local OpenCode permissions. Provider limits and data policies apply.'
    });
  });
}

export async function assistantCatalog(source){
  if(!['ollama','opencode'].includes(source))throw Object.assign(new Error('Unknown source'),{status:400});
  const binary=resolveExecutable(source);
  if(!binary)throw Object.assign(new Error('Install '+source+' first.'),{status:400});
  if(source==='ollama')return assistantOptions(source,await discoverModels('http://127.0.0.1:11434/v1'));
  try{
    const {stdout}=await promisify(execFile)(binary,['models','opencode'],{
      cwd:process.env.HOME,env:{...adapterEnvironment({environment:{}}),NO_COLOR:'1'},timeout:20000,maxBuffer:256000
    });
    return assistantOptions(source,stdout.split(/\s+/));
  }catch{throw Object.assign(new Error('OpenCode catalog unavailable. Check the CLI and network.'),{status:502});}
}

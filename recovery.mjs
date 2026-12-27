import { randomUUID } from 'node:crypto';
import { resolveContext } from './context.mjs';
import { privatePath } from './ide.mjs';

const fail=message=>Object.assign(new Error(message),{status:409});
const secrets=/-----BEGIN [ A-Z]*PRIVATE KEY-----|\b(?:sk-|ghp_|github_pat_|AKIA)[\w-]{12,}|(?:password|api[_-]?key|access[_-]?token|secret)\s*["']?\s*[:=]\s*["']?[^\s"']{6,}/i;
function snapshot(project,input){
  if(!Array.isArray(input.tabs)||input.tabs.length>128)throw fail('Invalid recovery session or too many tabs.');
  const paths=new Set(),tabs=[];
  let skipped=0;
  for(const tab of input.tabs){
    const {path,dirty,text,version,fresh,anchor,head,scroll,modified}=tab;
    resolveContext(project.path,path,false,true);
    if(paths.has(path)||typeof dirty!=='boolean'||dirty&&typeof text!=='string')throw fail('Invalid recovery tab.');
    if(privatePath(path)||dirty&&secrets.test(text)){skipped++;continue;}
    paths.add(path);
    tabs.push({path,dirty,text:dirty?text:undefined,version:typeof version==='string'?version.slice(0,64):undefined,
      fresh:!!fresh,...Object.fromEntries(Object.entries({anchor,head,scroll,modified}).filter(([,v])=>Number.isSafeInteger(v)&&v>=0))});
  }
  const pane=name=>paths.has(input[name])?input[name]:null;
  return {tabs,active:pane('active'),left:pane('left'),right:pane('right'),skipped};
}
export function drafts(db,project,op,input={}){
  db.exec('CREATE TABLE IF NOT EXISTS editor_recovery_v1 (project TEXT PRIMARY KEY, revision TEXT, body TEXT)');
  const key=JSON.stringify([project.id,project.path]);
  const row=db.prepare('SELECT revision,body FROM editor_recovery_v1 WHERE project=?').get(key);
  if(op==='draft-load'){
    if(!row)return {tabs:[],revision:null};
    try{return {...snapshot(project,JSON.parse(row.body)),revision:row.revision};}
    catch{throw fail('Recovery unavailable. Check the project folder and recovery database. Snapshot preserved.');}
  }
  if(op!=='draft-save'||input.revision!==(row?.revision??null))throw fail('Recovery changed in another window. Reopen before editing.');
  const data=snapshot(project,input),revision=randomUUID();
  const result=db.prepare('INSERT INTO editor_recovery_v1 VALUES(?,?,?) ON CONFLICT(project) DO UPDATE SET revision=excluded.revision,body=excluded.body WHERE revision=?')
    .run(key,revision,JSON.stringify(data),input.revision);
  if(!result.changes)throw fail('Recovery changed in another window.');
  return {revision,skipped:data.skipped};
}

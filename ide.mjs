import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,stat,realpath,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {listContext,resolveContext} from './context.mjs';
import {editFile} from './editor.mjs';

const exec=promisify(execFile);
const bad = message=>Object.assign(new Error(message),{status:400});
const sensitive=/(?:^|\/)(?:[^/]*\.env(?:\.[^/]*)?|[^/]*(?:credential|recovery.code|private.key|password)[^/]*|id_(?:rsa|ed25519)|[^/]*\.(?:p8|ovpn|keystore))$/i;
export const privatePath=value=>sensitive.test(value);
const source=/\.(?:[cm]?[jt]sx?|py|rb|sh|bash|zsh|swift|go|rs|java|css|scss|less|html?|vue|svelte|c|cc|cpp|hpp|h|mdx?|jsonc?|toml|ini|yaml|yml|xml|txt|sql|php|kt|m|mm|graphql|gradle|dart|lua|tsv|pl|ex|exs|cs|fs|r|scala|cjs)$|(?:^|\/)(?:Dockerfile|Makefile|Gemfile|README|LICENSE)$/i;

async function search(root,body) {
  const query=String(body.query||'').slice(0,256);
  const files=body.files===true;
  if(!files && !query.trim()) return {results:[]};
  const needle=body.caseSensitive?query:query.toLowerCase();
  const results=[],queue=[''];
  let total=0,bytes=0,truncated=false;
  const start=Date.now();
  outer: while (queue.length) {
    const folder=queue.shift();
    let entries;
    try {
      const listing=listContext(root,folder,2000);
      entries=listing.entries; truncated ||= listing.truncated;
    } catch {truncated=true;continue;}
    for(const item of entries) {
      if (++total>20000 || bytes>32000000 || Date.now()-start>4500) {truncated=true;break outer;}
      if (total%100===0) await new Promise(resolve=>setImmediate(resolve));
      if (sensitive.test(item.path)) continue;
      if (item.kind==='directory') {queue.push(item.path);continue;}
      if (files) {
        const value=item.path.toLowerCase();
        let i=-1;
        if ([...needle.toLowerCase()].every(c=>(i=value.indexOf(c,i+1))!==-1)) {
          const rank=(item.name.toLowerCase().startsWith(needle.toLowerCase())?0:value.includes(needle.toLowerCase())?1:2);
          results.push({path:item.path,rank});
        }
        continue;
      }
      if (!source.test(item.path)) continue;
      try {
        const {file}=resolveContext(root,item.path);
        const size=(await stat(file)).size;
        if (size>1048576) {truncated=true;continue;}
        bytes+=size;
        const text=await readFile(file,'utf8');
        if(text.includes('\0')) continue;
        let line=0;
        for (const raw of text.split(/\r\n?|\n/)) {
          line++;
          const pos=(body.caseSensitive?raw:raw.toLowerCase()).indexOf(needle);
          if(pos<0) continue;
          const from=Math.max(0,pos-60);
          results.push({path:item.path,line,column:pos,excerpt:raw.slice(from,pos+needle.length+90),start:pos-from,length:needle.length});
          if (results.length===300) {truncated=true;break outer;}
        }
      } catch {truncated=true;}
    }
  }
  if(files) results.sort((a,b)=>a.rank-b.rank||a.path.length-b.path.length||a.path.localeCompare(b.path));
  return {results:results.slice(0,300),truncated:truncated||results.length>300};
}

async function git(root,args,allow=[]){
  const env={PATH:process.env.PATH,HOME:process.env.HOME,LANG:'en_US.UTF-8',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'};
  try {
    const result=await exec('/usr/bin/git',['--literal-pathspecs','-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null',...args],{cwd:root,timeout:10000,maxBuffer:2000000,env});
    return result.stdout;
  } catch(error) {
    if(allow.includes(error.code)) return error.stdout;
    throw bad(error.code==='ERR_CHILD_PROCESS_STDIO_MAXBUFFER'?'Diff too large. Review it in Terminal.':String(error.stderr||error.message).slice(0,500));
  }
}

async function repository(root,op,body){
  const base=await realpath(root);
  if ((await git(base,['rev-parse','--show-toplevel'])).trimEnd()!==base) throw bad('Open the Git repository root as a project.');
  const changes=async()=>{
    const output=await git(base,['status','--porcelain=v1','-z','--no-renames','--untracked-files=all']);
    const rows=output.split('\0').filter(Boolean);
    const items=[];
    for (const row of rows) {
      const file=row.slice(3);
      if (sensitive.test(file)) continue;
      try {resolveContext(base,file,false,true);} catch {continue;}
      if (row[0]==='?' || row[1]!==' ') items.push({path:file,status:row[1],staged:false});
      if (row[0]!=='?' && row[0]!==' ') items.push({path:file,status:row[0],staged:true});
    }
    return {items,skipped:rows.length-new Set(items.map(x=>x.path)).size};
  };
  const head=(await git(base,['rev-parse','--verify','--quiet','HEAD'],[1])).trim();
  if (op==='git-status') {
    const branch=(await git(base,['symbolic-ref','--short','-q','HEAD'],[1])).trim()||head.slice(0,8);
    const history=head?(await git(base,['log','-6','--format=%h %s'])).trim().split('\n'):[];
    return {branch,head,history,...await changes()};
  }
  const {items}=await changes();
  const item=items.find(x=>x.path===body.path && x.staged===body.staged);
  if (!item) throw bad('Changes updated on disk. Refresh the Git panel.');
  const args=['diff','--no-color','--no-ext-diff','--no-textconv','--no-renames'];
  if(op==='git-diff'){
    const diff=item.status==='?'?await git(base,[...args,'--no-index','--','/dev/null',item.path],[1])
      :await git(base,[...args,...(item.staged?['--cached']:[]),'--',item.path]);
    return {diff};
  }
  if(op==='git-stage' && !item.staged){
    if (item.status==='D') {
      await git(base,['add','-u','--',item.path]);
      return {ok:true};
    } else {
      const {file}=resolveContext(base,item.path);
      if (!(await stat(file)).isFile()) throw bad('Only stage individual files here.');
    }
    await git(base,['add','--',item.path]);
  } else if(op==='git-unstage' && item.staged) {
    await git(base,head?['restore','--staged','--',item.path]:['rm','--cached','--',item.path]);
  } else throw bad('Unknown Git action.');
  return {ok:true};
}

export async function ideAction(root,op,body){
  if (op==='search') return search(root,body);
  if (op.startsWith('git-')) return repository(root,op,body);
  if (sensitive.test(body.path)) throw bad('Private files are excluded from the project editor.');
  if (op==='list') {
    const listing=listContext(root,body.path,2000);
    return {...listing,entries:listing.entries.filter(x=>!sensitive.test(x.path))};
  }
  if (op==='mkdir') {
    const {file}=resolveContext(root,body.path,false,true);
    await mkdir(file);
    return {ok:true};
  }
  return editFile(root,op,body);
}

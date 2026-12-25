import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {resolveContext} from './context.mjs';
import {statSync} from 'node:fs';
import path from 'node:path';
const bad = message => Object.assign(new Error(message),{status:400});
const dims = value=>Math.max(2,Math.min(500,Math.floor(Number(value)||2)));
export const runner = {
  js:['node'],mjs:['node'],cjs:['node'],ts:['node'],mts:['node'],cts:['node'],
  py:['python3'],rb:['ruby'],sh:['/bin/sh'],bash:['/bin/bash'],zsh:['/bin/zsh'],swift:['swift'],go:['go','run']
};

function command(root,body) {
  if (body.mode==='shell') return ['/bin/zsh','-i'];
  const {file}=resolveContext(root,body.path);
  if (!statSync(file).isFile()) throw bad('Select a regular file to run.');
  const ext=path.extname(file).slice(1).toLowerCase();
  if (!Object.hasOwn(runner,ext)) throw bad('Run this file using the project terminal.');
  const args=runner[ext];
  if (body.mode==='run') return [...args,file];
  if (body.mode==='debug' && ext==='py') return ['python3','-m','pdb',file];
  if (body.mode==='debug' && args[0]==='node') return ['node','inspect','--port=0',file];
  throw bad('Choose JavaScript, TypeScript or Python to debug.');
}

export function terminals(helper=fileURLToPath(new URL('../runtime/uh-pty',import.meta.url))) {
  const sessions=new Map();
  function stop(entry) {
    sessions.delete(entry.id);
    entry.child.stdin.end();
    entry.child.kill('SIGTERM');
    entry.wake?.();
  }
  async function perform(project,op,body) {
    if (op==='term-open') {
      if (sessions.size>=4) throw bad('Close an existing terminal first.');
      const [binary,...args]=command(project.path,body);
      const id=randomUUID();
      // Never pass the engine's settings.env, model keys or app control tokens to a shell.
      const env={TERM:'xterm-256color',COLORTERM:'truecolor',LANG:'en_US.UTF-8',TERM_PROGRAM:'Ultharness'};
      for (const name of ['PATH','HOME','USER','LOGNAME','TMPDIR','SHELL','SSH_AUTH_SOCK']) if(process.env[name]) env[name]=process.env[name];
      const child=spawn(helper,[String(dims(body.cols)),String(dims(body.rows)),binary,...args],{cwd:project.path,env,stdio:'pipe'});
      child.stdin.on('error',()=>{});
      const entry={child,id,projectId:project.id,root:project.path,buffer:'',ended:false};
      const output=text=>{
        entry.buffer+=text;
        if (entry.buffer.length>512000) entry.buffer='\r\n[Older terminal output trimmed]\r\n'+entry.buffer.slice(-384000);
        entry.wake?.();
      };
      child.stdout.setEncoding('utf8').on('data',output);
      child.stderr.setEncoding('utf8').on('data',output);
      child.once('close',code=>{entry.ended=true;entry.code=code;entry.wake?.();});
      await once(child,'spawn');
      sessions.set(id,entry);
      return {id};
    }
    const entry=sessions.get(body.id);
    if (!entry || entry.root!==project.path || entry.projectId!==project.id) throw bad('Terminal session ended.');
    if (op==='term-close') {stop(entry);return {};}
    if (op==='term-read') {
      if (!entry.buffer && !entry.ended) await new Promise(resolve=>{
        const timer=setTimeout(resolve,1500);
        entry.wake=()=>{clearTimeout(timer);resolve();};
      });
      entry.wake=null;
      const {buffer,ended,code}=entry;
      entry.buffer='';
      if (ended) sessions.delete(entry.id);
      return {buffer,ended,code};
    }
    if (op!=='term-write' || entry.ended) throw bad('Invalid terminal action.');
    if (entry.child.stdin.writableLength>512000) throw bad('Terminal input is busy.');
    if (body.input!==undefined) {
      if (typeof body.input!=='string' || Buffer.byteLength(body.input)>65536) throw bad('Paste smaller chunks of text.');
      if (body.input) {
        const data=Buffer.from(body.input), header=Buffer.alloc(4);
        header.writeUInt32BE(data.length);
        entry.child.stdin.write(Buffer.concat([header,data]));
      }
    } else {
      const size=Buffer.alloc(8);
      size.writeUInt16BE(dims(body.cols),4); size.writeUInt16BE(dims(body.rows),6);
      entry.child.stdin.write(size);
    }
    return {};
  }
  return {perform,close(){for (const entry of sessions.values()) stop(entry);}};
}

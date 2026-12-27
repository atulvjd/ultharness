import ts from 'typescript';
import {parentPort} from 'node:worker_threads';
import {readFileSync,lstatSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

import {privatePath} from '../ide.mjs';

// Virtual paths keep compiler lookups inside the project. Only source imports
// and bundled standard library declarations are readable. Never load plugins.
const library=path.dirname(fileURLToPath(import.meta.resolve('typescript')));
const options={allowJs:true,checkJs:false,strict:true,noEmit:true,skipLibCheck:true,
  target:ts.ScriptTarget.ES2023,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,
  jsx:ts.JsxEmit.Preserve,types:[],allowImportingTsExtensions:true};
const libs=new Map();
let current;
function workspace(root,active,overlays){
  const files=new Map(), stamps=new Map();
  let bytes=0,partial=false;
  function disk(name){
    if(!name.startsWith('/project/')||privatePath(name)||!/(?:\.[cm]?[jt]sx?|\.json)$/i.test(name))return;
    let file=root;
    const parts=name.slice(9).split('/');
    if(parts.some(p=>!p||p.startsWith('.')||p.includes('\\')))return;
    try{
      for(const part of parts){
        file=path.join(file,part);
        if(lstatSync(file).isSymbolicLink())return;
      }
      const st=statSync(file);
      if(st.isFile()&&st.size<=1048576)return [file,[st.ino,st.size,st.ctimeMs].join('/')];
    }catch{}
  }
  function read(name){
    if(/^\/lib\/lib\.[\w.]+\.d\.ts$/.test(name)){
      if(!libs.has(name)){
        try {libs.set(name,readFileSync(path.join(library,path.basename(name)),'utf8'));}catch{return;}
      }
      return libs.get(name);
    }
    if(files.has(name))return files.get(name).content;
    if(name in overlays && Object.hasOwn(overlays,name))return overlays[name];
    if(stamps.size>=1200||bytes>4000000||files.size>=250){partial=true;return;}
    const info=disk(name);
    stamps.set(name,info?.[1]);
    if(!info)return;
    try{
      const content=readFileSync(info[0],'utf8');
      bytes+=content.length;
      files.set(name,{content,version:0});
      return content;
    }catch{partial=true;}
  }
  const snapshot=name=>{
    const text=read(name);
    return text===undefined?undefined:ts.ScriptSnapshot.fromString(text);
  };
  let settings=options,configIssue=false;
  outer:for(let dir=path.dirname(active);dir.startsWith('/project');dir=path.dirname(dir)){
    for(const config of ['tsconfig.json','jsconfig.json']){
      const name=dir+'/'+config,text=read(name);
      if(text===undefined)continue;
      const parsed=ts.parseConfigFileTextToJson(name,text);
      const result=ts.convertCompilerOptionsFromJson(parsed.config?.compilerOptions||{},dir);
      configIssue=!!(parsed.error||result.errors.length||parsed.config?.extends||parsed.config?.references);
      settings={...options,...result.options,noEmit:true,plugins:[]};
      if(result.options.paths&&!settings.baseUrl)settings.baseUrl=dir;
      break outer;
    }
  }
  const host={
    getCompilationSettings:()=>settings,getCurrentDirectory:()=>'/project',
    getDefaultLibFileName:()=>'/lib/'+ts.getDefaultLibFileName(settings),
    getScriptFileNames:()=>[active],getScriptSnapshot:snapshot,
    getScriptVersion:name=>String(files.get(name)?.version||0),
    fileExists:name=>read(name)!==undefined,readFile:read,readDirectory:()=>[]
  };
  return {root,files,overlays,stale:()=>[...stamps].some(([name,v])=>disk(name)?.[1]!==v),
    status:()=>configIssue?'Unsupported configuration':partial?'Partial analysis (limits)':'Ready',
    service:ts.createLanguageService(host)};
}
export function analyze(root,{path:relative,content,position,kind,buffers={}}){
  const file='/project/'+relative;
  const overlays=Object.fromEntries(Object.entries(buffers).filter(([p,v])=>p!==relative&&typeof v==="string").map(([p,v])=>["/project/"+p,v]));
  if(current?.root!==root||current.files.size>250||current.active!==file||JSON.stringify(overlays)!==JSON.stringify(current.overlays)||(["diagnostics","inspect"].includes(kind)&&current.stale())){
    current?.service.dispose();
    current=workspace(root,file,overlays);
    current.active=file;
  }
  const {files,service}=current;
  const old=files.get(file);
  if(old?.content!==content)files.set(file,{content,snapshot:ts.ScriptSnapshot.fromString(content),version:(old?.version||0)+1});
  if(kind==='definition'){
    const d=service.getDefinitionAtPosition(file,position)?.find(d=>d.fileName.startsWith('/project/'));
    if(!d)return null;
    const source=service.getProgram().getSourceFile(d.fileName);
    const place=source.getLineAndCharacterOfPosition(d.textSpan.start);
    return {path:d.fileName.slice(9),line:place.line+1,column:place.character,length:d.textSpan.length};
  }
  if(kind==='complete'){
    const prefix=content.slice(0,position).match(/[\w$]*$/)[0].toLowerCase();
    const result=service.getCompletionsAtPosition(file,position,{includeCompletionsForModuleExports:false});
    return (result?.entries||[]).filter(e=>e.name.toLowerCase().startsWith(prefix)).slice(0,150)
      .map(e=>({label:e.name,type:e.kind==='method'?'function':e.kind,detail:e.kind}));
  }
  if(kind==='hover'){
    const result=service.getQuickInfoAtPosition(file,position);
    return result?{from:result.textSpan.start,to:result.textSpan.start+result.textSpan.length,text:ts.displayPartsToString(result.displayParts)}:null;
  }
  // This service deliberately does not resolve installed packages or tsconfig aliases.
  const errors=[...service.getSyntacticDiagnostics(file),...service.getSemanticDiagnostics(file)];
  const diagnostics=errors.filter(d=>d.start!==undefined).slice(0,100)
    .map(d=>({from:d.start,to:d.start+d.length,severity:'error',message:ts.flattenDiagnosticMessageText(d.messageText,'\n'),source:'TS'+d.code}));
  return kind==='inspect'?{diagnostics,status:errors.some(d=>[2307,2792,7016].includes(d.code))||errors.length>100?'Partial analysis':current.status()}:diagnostics;
}
parentPort?.on('message',({id,root,body})=>{
  try {parentPort.postMessage({id,value:analyze(root,body)});}
  catch {parentPort.postMessage({id,error:'Language service unavailable for this file.'});}
});

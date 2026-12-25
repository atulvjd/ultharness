import ts from 'typescript';
import {parentPort} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {editFile} from '../editor.mjs';
import {privatePath} from '../ide.mjs';

// Virtual paths keep compiler lookups inside the project. Only source imports
// and bundled standard library declarations are readable. Never load plugins.
const library=path.dirname(fileURLToPath(import.meta.resolve('typescript')));
const options={allowJs:true,checkJs:false,strict:true,noEmit:true,skipLibCheck:true,
  target:ts.ScriptTarget.ES2023,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,
  jsx:ts.JsxEmit.Preserve,types:[],allowImportingTsExtensions:true};
const libs=new Map();
let current;
function workspace(root){
  const files=new Map();
  let bytes=0;
  function snapshot(name){
    if(/^\/lib\/lib\.[\w.]+\.d\.ts$/.test(name)){
      if(!libs.has(name)){
        try { libs.set(name,ts.ScriptSnapshot.fromString(readFileSync(path.join(library,path.basename(name)),'utf8'))); }
        catch {return;}
      }
      return libs.get(name);
    }
    if(!name.startsWith('/project/')||!/\.[cm]?[jt]sx?$/i.test(name)||privatePath(name.slice(9)))return;
    if(!files.has(name)){
      if(files.size>=250||bytes>4000000)return;
      try {
        const {content}=editFile(root,'read',{path:name.slice(9)});
        bytes+=content.length;
        files.set(name,{snapshot:ts.ScriptSnapshot.fromString(content),version:0});
      }catch{return;}
    }
    return files.get(name)?.snapshot;
  }
  const host={
    getCompilationSettings:()=>options,getCurrentDirectory:()=>'/project',
    getDefaultLibFileName:()=>'/lib/'+ts.getDefaultLibFileName(options),
    getScriptFileNames:()=>[...files.keys()],getScriptSnapshot:snapshot,
    getScriptVersion:name=>String(files.get(name)?.version||0),
    fileExists:name=>!!snapshot(name),readFile:name=>{const value=snapshot(name);return value?.getText(0,value.getLength());}
  };
  return {root,files,service:ts.createLanguageService(host)};
}
export function analyze(root,{path:relative,content,position,kind}){
  const file='/project/'+relative;
  if(current?.root!==root||current.files.size>250||current.active!==file){
    current?.service.dispose();
    current=workspace(root);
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
  return errors.filter(d=>d.start!==undefined&&![2307,2792,2580,7016,2875].includes(d.code)).slice(0,100)
    .map(d=>({from:d.start,to:d.start+d.length,severity:'error',message:ts.flattenDiagnosticMessageText(d.messageText,'\n'),source:'TS'+d.code}));
}
parentPort?.on('message',({id,root,body})=>{
  try {parentPort.postMessage({id,value:analyze(root,body)});}
  catch {parentPort.postMessage({id,error:'Language service unavailable for this file.'});}
});

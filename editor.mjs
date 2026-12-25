import { closeSync, constants, fchmodSync, fstatSync, fsyncSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { resolveContext } from './context.mjs';

const maxBytes = 1024 * 1024;
const fail = (message, status=400) => Object.assign(new Error(message), {status});
const version = (file, bytes) => createHash('sha256').update(file).update('\0').update(bytes).digest('hex');
const conflict = () => fail('The file changed on disk. Your edits are still open. Copy them or reload the disk version before saving.',409);

function read(root, relative) {
  const {file} = resolveContext(root,relative);
  const fd = openSync(file,constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size>maxBytes) throw fail('Choose a text file up to 1 MiB.');
    const bytes = readFileSync(fd);
    const text = bytes.toString('utf8');
    if (text.includes('\0') || !bytes.equals(Buffer.from(text))) throw fail('The editor supports UTF-8 text files only.');
    const eol = text.includes('\r\n') ? '\r\n' : text.includes('\r') ? '\r' : '\n';
    const mixed = /[\r\n]/.test(text.split(eol).join(''));
    const readOnly = mixed || stat.nlink !== 1 || !(stat.mode & 0o222);
    return {file,stat,eol,bom:text.startsWith('\uFEFF'),readOnly,version:version(file,bytes),
      content:text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')};
  } finally { closeSync(fd); }
}

export function editFile(root, operation, body) {
  if (operation==='create') {
    const {file} = resolveContext(root,body.path,false,true);
    if (typeof body.content!=='string' || /[\0\r]/.test(body.content) || Buffer.byteLength(body.content)>maxBytes) throw fail('Use UTF-8 text up to 1 MiB.');
    try { writeFileSync(file,body.content,{flag:'wx',mode:0o644}); }
    catch (err) {
      if (err.code==='EEXIST') throw fail('That file already exists. Your unsaved draft is still open.',409);
      throw err;
    }
    return {version:version(file,body.content)};
  }
  const original = read(root,body.path);
  const {file,stat,content,readOnly,version:revision,eol,bom} = original;
  if (operation==='read') return {content,readOnly,version:revision};
  if (operation!=='save') throw fail('Unknown editor operation.');
  if (readOnly) throw fail('Read-only file. Check permissions, hard links, or mixed line endings.');
  if (revision !== body.version) throw conflict();
  if (typeof body.content!=='string' || /[\0\r]/.test(body.content)) throw fail('Expected text with LF line endings.');
  const bytes = Buffer.from((bom?'\uFEFF':'')+body.content.replaceAll('\n',eol));
  if (bytes.length>maxBytes) throw fail('Save files up to 1 MiB.');
  const temp = path.join(path.dirname(file),'.ultharness-'+randomUUID());
  const fd = openSync(temp,'wx',0o600);
  try {
    try {
      writeFileSync(fd,bytes);
      fchmodSync(fd,stat.mode & 0o777);
      fsyncSync(fd);
    } finally { closeSync(fd); }
    const current = read(root,body.path);
    if (current.version!==revision || current.stat.ino!==stat.ino || current.stat.mode!==stat.mode || current.readOnly) throw conflict();
    renameSync(temp,file);
  } catch (error) {
    try { unlinkSync(temp); } catch {}
    throw error;
  }
  return {version:version(file,bytes)};
}

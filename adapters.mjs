// Local executable adapters. No shell interpolation, automatic installation or credential import.
import { accessSync, constants, statSync } from 'node:fs';
import path from 'node:path';
const bad = message => Object.assign(new Error(message), {status:400});
export function adapterSettings(body) {
  if (!body || typeof body !== 'object') throw bad('Provide an adapter configuration.');
  const name = String(body.name || '').trim();
  const command = String(body.command || '').trim();
  if (!name || name.length > 80 || /[\x00-\x1f]/.test(name)) throw bad('Use a name of 1–80 characters.');
  if (!command || command.length > 1000 || /[\x00-\x1f]/.test(command) || (!path.isAbsolute(command) && !/^[\w.-]+$/.test(command))) throw bad('Use an absolute executable path or one command name on PATH. Put arguments in their JSON arrays.');
  const args = (value, label) => {
    if (!Array.isArray(value) || value.length > 80 || value.some(v=>typeof v !== 'string' || v.length > 4000 || /[\x00]/.test(v))) throw bad(`${label} must be a JSON array of up to 80 argument strings.`);
    return value;
  };
  const reviewArgs = args(body.reviewArgs, 'Review arguments');
  const editArgs = body.editArgs === null || body.editArgs === undefined ? null : args(body.editArgs, 'Edit arguments');
  if (!['stdin','argument'].includes(body.input)) throw bad('Choose stdin or prompt argument input.');
  if (!['text','jsonl'].includes(body.output)) throw bad('Choose plain text or Ultharness JSONL output.');
  for (const list of [reviewArgs, ...(editArgs ? [editArgs] : [])]) {
    const placeholders = list.filter(v=>v === '{prompt}').length;
    if (body.input === 'argument' && placeholders !== 1) throw bad('Each argument array must include exactly one standalone {prompt} item.');
    if (body.input === 'stdin' && placeholders) throw bad('Stdin adapters must not include {prompt} arguments.');
  }
  const environment = body.environment || {};
  if (!environment || Array.isArray(environment) || typeof environment !== 'object' || Object.keys(environment).length > 20 || Object.entries(environment).some(([key,value])=>!(/^[A-Z][A-Z0-9_]{0,79}$/.test(key)) || /^(PATH|HOME|NODE_OPTIONS|DYLD_|LD_)/.test(key) || typeof value !== 'string' || !/^[A-Z][A-Z0-9_]{0,79}$/.test(value))) throw bad('Environment mappings must contain up to 20 variable names mapped to existing secret variable names, not values.');
  return {name,command,reviewArgs,editArgs,input:body.input,output:body.output,environment,description:String(body.description || '').slice(0,1000)};
}
export function resolveExecutable(command, env = process.env) {
  for (const candidate of path.isAbsolute(command) ? [command] : (env.PATH || '').split(path.delimiter).filter(Boolean).map(dir=>path.join(dir,command))) {
    try { accessSync(candidate, constants.X_OK); if (statSync(candidate).isFile()) return candidate; } catch {}
  }
  return null;
}
export function adapterArgs(adapter, mode, prompt = null) {
  const values = mode === 'edit' ? adapter.editArgs : adapter.reviewArgs;
  if (!values) throw bad('This adapter does not support edit tasks.');
  return values.map(value=>value === '{prompt}' && prompt !== null ? prompt : value);
}
export function adapterEnvironment(adapter, env = process.env) {
  const result = Object.fromEntries(['HOME','PATH','USER','LOGNAME','SHELL','TMPDIR','LANG','LC_ALL','TERM','XDG_CONFIG_HOME','XDG_DATA_HOME','SSL_CERT_FILE','SSL_CERT_DIR'].filter(key=>env[key]).map(key=>[key,env[key]]));
  for (const [target, source] of Object.entries(adapter.environment)) {
    if (!env[source]) throw bad(`Missing environment variable ${source}. Configure it in settings.env and restart.`);
    result[target] = env[source];
  }
  return result;
}

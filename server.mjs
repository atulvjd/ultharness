import {downloads} from './local-downloads.mjs';
import { assistantCatalog } from './assistant-catalog.mjs';
import { drafts } from './recovery.mjs';
import { chmodSync } from 'node:fs';
import {languageTools} from './language.mjs';
import { ideAction } from './ide.mjs';
import { terminals } from './terminal.mjs';
import { createGateway } from './gateway.mjs';
import { workspaceBase, openWorkspace, verifyWorkspace, isolatedDiff, applyIsolated } from './worktrees.mjs';
import { backupDocument, restoreDocument } from './workspace-backup.mjs';
import { adapterSettings, resolveExecutable, adapterArgs, adapterEnvironment } from './adapters.mjs';
import http from 'node:http';
import { isFreeId, gatewayPresets, installedApps, integrationSettings, antigravityArgs } from './integrations.mjs';
import { taskContext, listContext, contextInstructions } from './context.mjs';
import { createCheckpoint, checkpointDiff, restoreCheckpoint } from './checkpoints.mjs';
import { normalizeUsage, addUsage, usageTotals, tokenBudget, taskTokens, dailyUsage } from './usage.mjs';
import { createPreview } from './preview.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, mkdirSync, realpathSync, existsSync, statSync, readdirSync, statfsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { createDeliveryManager, connectionSettings, connectionArgs, runDeliveryChecks } from './delivery.mjs';
import { normalizeBaseUrl, modelId, discoverModels, routingEnvironment } from './routing.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const stamp = () => new Date().toISOString();
const id = prefix => `${prefix}_${randomUUID().slice(0, 8)}`;
const clean = (value, max = 5000) => String(value ?? '').trim().slice(0, max);
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const native = kind => ['workspace', 'health', 'verification'].includes(kind);
const projectExclusive = kind => !['workspace', 'health'].includes(kind);
const terminal = status => ['done', 'failed', 'cancelled'].includes(status);
const bytes = n => `${(Number(n) / 1024 ** 3).toFixed(1)} GB`;

export function createApp({ dataDir = process.env.ULTHARNESS_DATA || path.join(HERE, '.ultharness'), root = process.env.ULTHARNESS_ROOT || HERE, tickMs = 15000, desktopToken = '', gatewayControl = '' } = {}) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path.join(dataDir, 'workspace.sqlite'));
  chmodSync(path.join(dataDir,'workspace.sqlite'),0o600);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
  const saved = db.prepare('SELECT body FROM state WHERE id=1').get();
  const state = saved ? JSON.parse(saved.body) : {
    projects: [{ id: 'project_home', name: 'My workspace', path: path.resolve(root), description: 'Your first local project', createdAt: stamp() }],
    agents: [
      { id: 'agent_scout', name: 'Scout', role: 'Workspace inspector', kind: 'workspace', description: 'Maps project structure and reports repository status. Local, deterministic, read-only.', color: 'lime', enabled: true },
      { id: 'agent_pulse', name: 'Pulse', role: 'System health', kind: 'health', description: 'Checks local disk space, memory and system load. Local, deterministic, read-only.', color: 'blue', enabled: true },
      { id: 'agent_codex', name: 'Codex', role: 'Coding agent', kind: 'codex', description: 'Uses your installed Codex CLI and its existing sign-in. Every run requires approval.', color: 'purple', enabled: true },
      { id: 'agent_claude', name: 'Claude', role: 'Coding & analysis', kind: 'claude', description: 'Uses your installed Claude Code CLI and its existing sign-in. Every run requires approval.', color: 'orange', enabled: true }
    ],
    tasks: [], routines: [], artifacts: [], events: [], counter: 0
  };
  state.routing ??= { baseUrl: normalizeBaseUrl(process.env.OMNIROUTE_BASE_URL || 'http://127.0.0.1:20128/v1'), defaultModel: '', models: [], checkedAt: null, status: 'unchecked', error: null };
  state.routing.provider ??= new URL(state.routing.baseUrl).hostname === 'openrouter.ai' ? 'openrouter' : 'omniroute';
  const routeLock = process.env.ULTHARNESS_OMNIROUTE_ONLY === '1' ? {
    provider: 'omniroute', baseUrl: normalizeBaseUrl(process.env.OMNIROUTE_BASE_URL || 'http://127.0.0.1:20128/v1'),
    model: modelId(process.env.ULTHARNESS_OMNIROUTE_MODEL || 'ultharness-free')
  } : null;
  if (routeLock) {
    const changed = state.routing.provider !== routeLock.provider || state.routing.baseUrl !== routeLock.baseUrl;
    Object.assign(state.routing, { provider: routeLock.provider, baseUrl: routeLock.baseUrl, defaultModel: routeLock.model });
    if (changed) Object.assign(state.routing, { models: [], checkedAt: null, status: 'unchecked', error: null });
  }
  state.workflows ??= [];
  state.workflowTemplates ??= [];
  state.comparisons ??= [];
  state.dailyTokenBudget ??= null;
  state.integrations ??= [];
  if (!state.agents.some(a => a.id === 'agent_antigravity')) state.agents.push({ id:'agent_antigravity', name:'Antigravity', role:'Google coding agent', kind:'antigravity', description:'Uses the installed agy CLI and its own authenticated account. Native plan or accept-edits mode; no global permission override.', color:'blue', enabled:true });
  state.checkpoints ??= [];
  state.connections ??= []; state.deliveries ??= [];
  if (!state.agents.some(a => a.id === 'agent_verify')) state.agents.push({ id: 'agent_verify', name: 'Verifier', role: 'Recorded delivery checks', kind: 'verification', description: 'Runs approved delivery file assertions and npm scripts, records output and exit codes. Scripts execute with this app’s user permissions.', color: 'blue', enabled: true, internal: true });
  // Credentials stay in server memory and are associated with a specific endpoint.
  const routingKeys = new Map();
  const openClawKeys = new Map();
  if (process.env.OMNIROUTE_API_KEY) routingKeys.set(normalizeBaseUrl(process.env.OMNIROUTE_BASE_URL || (state.routing.provider === 'omniroute' ? state.routing.baseUrl : 'http://127.0.0.1:20128/v1')), process.env.OMNIROUTE_API_KEY);
  if (process.env.OPENROUTER_API_KEY) routingKeys.set('https://openrouter.ai/api/v1', process.env.OPENROUTER_API_KEY);
  const redactions = new Set([...routingKeys.values(), process.env.OPENCLAW_GATEWAY_TOKEN, process.env.OPENCLAW_GATEWAY_PASSWORD, process.env.GEMINI_API_KEY].filter(Boolean));
  for (const integration of state.integrations) if (integration.credentialEnv && process.env[integration.credentialEnv]) redactions.add(process.env[integration.credentialEnv]);
  const keyFor = route => routingKeys.get(route?.baseUrl) || (route?.credentialEnv ? process.env[route.credentialEnv] || '' : '');
  const redact = value => { let text = String(value); for (const key of redactions) if (key) text = text.split(key).join('[gateway key redacted]'); return text; };
  const routingSnapshot = () => ({ ...state.routing, locked: !!routeLock, defaultRoute: routeLock ? 'omniroute' : 'direct', keyConfigured: !!routingKeys.get(state.routing.baseUrl) });
  const active = new Map();
  const previews = new Map();
  const clients = new Set();
  let closing = false;
  const persist = () => db.prepare('INSERT INTO state(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(JSON.stringify(state));
  const broadcast = () => {
    for (const res of clients) res.write(`data: ${JSON.stringify({ at: stamp() })}\n\n`);
  };
  function event(message, taskId = null, type = 'info') {
    state.events.unshift({ id: id('event'), message, taskId, type, at: stamp() });
    state.events = state.events.slice(0, 1000);
  }
  const change = () => { persist(); broadcast(); };
  function getTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) throw fail('Task not found', 404);
    return task;
  }
  function getProject(projectId) {
    const project = state.projects.find(p => p.id === projectId);
    if (!project) throw fail('Project not found', 404);
    return project;
  }
  function sameProjectFolder(project, otherId) {
    try { return realpathSync(project.path) === realpathSync(getProject(otherId).path); }
    catch { return project.id === otherId; }
  }
  function getAgent(agentId) {
    const agent = state.agents.find(a => a.id === agentId);
    if (!agent) throw fail('Agent not found', 404);
    return agent;
  }
  function resolveDirectory(value) {
    const resolved = path.resolve(clean(value, 1000));
    if (!existsSync(resolved) || !statSync(resolved).isDirectory()) throw fail('Choose an existing local directory');
    return resolved;
  }
  function executable(value) {
    if (typeof value === 'object') return resolveExecutable(value.kind === 'custom' ? value.adapter.command : value.kind === 'antigravity' ? 'agy' : value.kind);
    return resolveExecutable(value === 'antigravity' ? 'agy' : value);
  }
  const todayUsage = () => dailyUsage(state.tasks.filter(t=>!native(getAgent(t.agentId).kind)));
  const dailyLimitReached = () => !!state.dailyTokenBudget && todayUsage().tokens >= state.dailyTokenBudget;
  const terminalPool = terminals();
  const localDownloads=downloads();
  const languagePool = languageTools();
  const gateway = createGateway({ db, keyFor, broadcast, readBody, locked:routeLock,
    profiles:() => [{ ...state.routing, id:'current', name:state.routing.provider === 'openrouter' ? 'OpenRouter' : 'OmniRoute' }, ...state.integrations] });
  function snapshot() {
    return { ...state, gateway:gateway.snapshot(), dailyUsage:todayUsage(), integrationPresets:gatewayPresets, installedApps:installedApps.map(app => ({...app, installed:!!executable(app.command)})), integrations:state.integrations.map(p => ({...p,keyConfigured:!!keyFor(p)})), usageTotals: usageTotals(state.tasks.filter(t => !native(getAgent(t.agentId).kind))), projects: state.projects.map(project => ({ ...project, available: existsSync(project.path) && statSync(project.path).isDirectory() })),
      workflows: state.workflows.map(workflow => {
        const steps = workflow.taskIds.map(getTask);
        const status = steps.every(t => t.status === 'done') ? 'done' : steps.some(t => ['failed', 'cancelled'].includes(t.status)) ? 'blocked' : steps.some(t => t.status === 'running') ? 'running' : !workflow.enabled ? 'paused' : workflow.error ? 'blocked' : steps.some(t => t.status === 'approval') ? 'approval' : 'ready';
        return { ...workflow, status, completedSteps: steps.filter(t => t.status === 'done').length };
      }),
      tasks: state.tasks.map(task => ({ ...task, stopping: active.has(task.id) && terminal(task.status), waitReason: waitReason(task) })), routing: routingSnapshot(), agents: state.agents.map(agent => ({ ...agent,
      available: native(agent.kind) || !!executable(agent),
      activeTaskId: [...active.keys()].find(taskId => getTask(taskId).agentId === agent.id) || null
    })), server: { root: path.resolve(root), startedAt, version: '0.21.1', desktop: !!desktopToken, host: os.hostname(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } };
  }
  function log(task, text, channel = 'info') {
    if (terminal(task.status)) return;
    task.logs.push({ at: stamp(), text: redact(text).slice(0, 20000), channel });
    if (task.logs.length > 500) task.logs.splice(0, task.logs.length - 500);
    task.updatedAt = stamp();
    change();
  }
  function prepareTask(body, internal = false) {
    const title = clean(body.title, 160);
    if (!title) throw fail('Give this task a title');
    const project = getProject(body.projectId);
    const selectedContext = taskContext(project.path, body.contextMode, body.contextPaths);
    const ask = body.intent === 'ask';
    const agent = getAgent(body.agentId);
    if (agent.kind === 'custom') {
      if ((body.connections || []).some(c=>c.kind === 'mcp')) throw fail('Custom agents use their own MCP configuration.');
      if (routeLock) throw fail('Custom agents are disabled in OmniRoute-only mode',409);
      if (body.mode === 'edit' && !agent.adapter.editArgs) throw fail('This adapter has no edit configuration.');
      if (body.requireTools && agent.adapter.output !== 'jsonl') throw fail('Plain text adapters cannot record tool activity.');
    }
    if (selectedContext.contextMode === 'selected' && native(agent.kind)) throw fail('Focused context requires a coding agent');
    if (ask && !['codex', 'claude', 'antigravity', 'custom'].includes(agent.kind)) throw fail('Choose a coding agent for Ask mode');
    if (agent.kind === 'verification' && !internal) throw fail('Verifier is managed by client deliveries');
    const isolated = body.isolated === true || body.isolated === 'on';
    if (isolated && (internal || ask || body.mode !== 'edit' || native(agent.kind))) throw fail('Isolated workspaces are available for standalone coding edit tasks.');
    const routing = internal && body.approvedRoute ? (native(agent.kind) ? { provider: 'direct' } : structuredClone(body.approvedRoute)) : taskRouting(body, agent);
    if (!agent.enabled) throw fail('This agent is paused');
    if (body.handoffId) {
      const source = getTask(body.handoffId);
      if (!terminal(source.status) || active.has(source.id) || source.projectId !== project.id || native(agent.kind)) throw fail('Handoff requires a stopped source task in the same project and a coding agent.',409);
      if (body.parentId) throw fail('Use the reviewed handoff brief as the transfer context.');
    }
    if (body.parentId) getTask(body.parentId);
    if (body.dependsOnId) getTask(body.dependsOnId);
    if (body.runNow && !native(agent.kind) && !executable(agent)) throw fail(`${agent.kind} is not available on this server's PATH`);
    if (body.runNow && body.dependsOnId && getTask(body.dependsOnId).status !== 'done') throw fail('Complete the dependency before running this task', 409);
    return { id: id('task'), ...selectedContext, title, description: clean(body.description, 12000),
      projectId: body.projectId, agentId: agent.id, lane: body.lane === 'operations' ? 'operations' : 'coding',
      priority: ['low', 'normal', 'high'].includes(body.priority) ? body.priority : 'normal',
      intent: ask ? 'ask' : 'task', mode: !ask && body.mode === 'edit' ? 'edit' : 'review', status: 'queued', createdAt: stamp(), updatedAt: stamp(),
      requireTools: !ask && !native(agent.kind) && body.requireTools === true,
      routing, isolated, handoffId: body.handoffId || null, omitProjectMemory: body.omitProjectMemory === true, adapterSnapshot: agent.kind === 'custom' ? structuredClone(agent.adapter) : null, tokenBudget: tokenBudget(body.tokenBudget),
      parentId: body.parentId || null, dependsOnId: body.dependsOnId || null, routineId: body.routineId || null,
      logs: [], comments: [], runs: 0, approval: null, error: null };
  }
  function insertTask(task) {
    task.number = ++state.counter;
    state.tasks.unshift(task);
    event(`Task UH-${String(task.number).padStart(3, '0')} created: ${task.title}`, task.id);
  }
  function createTask(body) {
    const task = prepareTask(body);
    insertTask(task);
    change();
    return task;
  }
  function createWorkflow(body) {
    const title = clean(body.title, 160);
    if (!title) throw fail('Give this workflow a title');
    if (!Array.isArray(body.steps) || body.steps.length < 2 || body.steps.length > 8) throw fail('A workflow needs 2–8 steps');
    // Validate every step before inserting anything, so invalid recipes leave no partial tasks.
    const tasks = body.steps.map(step => {
      if (!step || typeof step !== 'object') throw fail('Invalid workflow step');
      const verification = step.agentId === 'agent_verify';
      const task = prepareTask({ ...step, projectId:body.projectId,runNow:false,parentId:null,dependsOnId:null,routineId:null,isolated:false },verification);
      if (verification) task.checks = [{kind:'npm',script:verificationScript(step.script)}];
      return task;
    });
    const workflow = { id: id('workflow'), title, projectId: body.projectId, createdAt: stamp(), enabled: body.startNow !== false, taskIds: tasks.map(t => t.id), error: null };
    for (const [index, task] of tasks.entries()) {
      task.workflowId = workflow.id;
      task.parentId = task.dependsOnId = tasks[index - 1]?.id || null;
      insertTask(task);
    }
    state.workflows.unshift(workflow);
    event(`Workflow created: ${title}`); change(); pump();
    return workflow;
  }
  function createComparison(body) {
    if (!Array.isArray(body.candidates) || body.candidates.length !== 2 || body.candidates[0].agentId === body.candidates[1].agentId) throw fail('Choose two different coding agents.');
    const project = getProject(body.projectId);
    const base = workspaceBase(project.path);
    const title = clean(body.title,160);
    const description = clean(body.description,12000);
    const candidates = body.candidates.map(candidate => prepareTask({
      title,description,projectId:project.id,agentId:candidate.agentId,route:candidate.route,
      model:candidate.model,tokenBudget:body.tokenBudget,mode:'edit',isolated:true,runNow:true
    }));
    const comparison = {id:id('comparison'),title,projectId:project.id,base:base.head,taskIds:candidates.map(t=>t.id),createdAt:stamp()};
    for (const task of candidates) { task.workspaceBase = structuredClone(base); task.comparisonId = comparison.id; }
    // Submit only after every candidate has been validated. Both require approval.
    for (const task of candidates) {
      insertTask(task);
      submitTask(task);
    }
    state.comparisons.unshift(comparison); change(); return comparison;
  }
  function verificationScript(value) {
    const script = clean(value,100);
    if (!/^(build|test|check|lint|typecheck|verify)([:.-][a-zA-Z0-9_.:-]+)?$/.test(script)) throw fail('Choose a finite npm verification script.');
    return script;
  }
  function templateSettings(body) {
    const title = clean(body.title,160);
    if (!title || !Array.isArray(body.steps) || body.steps.length < 2 || body.steps.length > 8) throw fail('Name a workflow with 2–8 steps.');
    const steps = body.steps.map(step => {
      const name = clean(step.title,160);
      if (!name) throw fail('Name every workflow step.');
      const a = state.agents.find(agent=>agent.id === step.agentId);
      return { title:name,description:clean(step.description,12000),agentId:clean(step.agentId,80),agentName:clean(step.agentName || a?.name,80),
        mode:step.mode === 'edit' ? 'edit' : 'review',requireTools:step.requireTools === true,
        lane:step.lane === 'operations' ? 'operations' : 'coding',tokenBudget:tokenBudget(step.tokenBudget),script:clean(step.script,100) };
    });
    return {title,goal:clean(body.goal,4000),route:clean(body.route,100),model:modelId(body.model),steps};
  }
  function reviewableWorktree(task) {
    if (!task.isolated || !task.worktree || !terminal(task.status) || active.has(task.id) ||
      state.tasks.some(t=>t.verificationFor === task.id && (!terminal(t.status) || active.has(t.id)))) throw fail('Wait for the isolated task and its verification to stop.',409);
    return getProject(task.projectId);
  }
  function ensureMainIdle(project) {
    if (state.tasks.some(t=>sameProjectFolder(project,t.projectId) && !t.isolated && !t.verificationFor && (active.has(t.id) || ['ready','approval'].includes(t.status))) ||
      state.deliveries.some(d=>sameProjectFolder(project,d.projectId) && ['planning','building','checking','reviewing','awaiting_acceptance'].includes(d.status))) throw fail('Finish or stop main workspace tasks before applying isolated changes.',409);
  }
  function advanceWorkflows() {
    for (const workflow of state.workflows) {
      if (!workflow.enabled || workflow.error) continue;
      const next = workflow.taskIds.map(getTask).find(task => task.status !== 'done');
      if (next?.status !== 'queued') continue;
      try { submitTask(next); }
      catch (err) { workflow.error = err.message; event(`Workflow “${workflow.title}” needs attention: ${err.message}`, next.id, 'warning'); change(); }
    }
  }
  function sameRunnerWorkspace(a,b) {
    const left = a.verificationFor || (a.isolated ? a.id : null);
    const right = b.verificationFor || (b.isolated ? b.id : null);
    if (left || right) return !!left && left === right;
    return sameProjectFolder(getProject(a.projectId),b.projectId);
  }
  function waitReason(task) {
    if (active.has(task.id) && terminal(task.status)) return 'Waiting for the previous runner to stop';
    if (task.status === 'approval') return 'Review and approve this AI run';
    if (!['ready', 'queued'].includes(task.status)) return null;
    if (task.dependsOnId && getTask(task.dependsOnId).status !== 'done') return `Waiting for UH-${String(getTask(task.dependsOnId).number).padStart(3, '0')} to finish successfully`;
    if (!getAgent(task.agentId).enabled) return 'Agent is paused';
    if (task.workflowId && !state.workflows.find(w => w.id === task.workflowId)?.enabled) return 'Workflow is paused';
    if (!task.isolated && !task.verificationFor && state.deliveries.some(d => ['planning', 'building', 'checking', 'reviewing', 'awaiting_acceptance'].includes(d.status) && d.projectId === task.projectId && d.id !== task.deliveryId) && projectExclusive(getAgent(task.agentId).kind)) return 'A client delivery has reserved this project';
    if (task.status === 'queued') return 'Submit this task to start';
    if (!native(getAgent(task.agentId).kind) && dailyLimitReached()) return 'Daily reported token allowance reached. Waiting for the next day or a higher limit.';
    if ([...active.keys()].some(taskId => getTask(taskId).agentId === task.agentId)) return 'Agent is finishing another task';
    if (projectExclusive(getAgent(task.agentId).kind) && [...active.keys()].some(taskId => { const other = getTask(taskId); return sameRunnerWorkspace(other, task) && projectExclusive(getAgent(other.agentId).kind); })) return 'Another AI task is using this project';
    return active.size >= 2 ? 'Both runner slots are in use' : 'Waiting for the next runner slot';
  }
  function taskRouting(body, agent) {
    if (agent.kind === 'custom') { if (routeLock) throw fail('Custom agents are disabled in OmniRoute-only mode',409); if (body.route && body.route !== 'direct') throw fail('Custom agents manage their own model connection. Choose CLI default.'); return {provider:'direct'}; }
    body = { ...body, route: body.route ?? (routeLock ? 'omniroute' : 'direct') };
    if (native(agent.kind)) return { provider: 'direct' };
    if (String(body.route).startsWith('combo:')) {
      if (agent.kind !== 'codex' || routeLock) throw fail('Local combos require Codex and unrestricted routing.');
      return gateway.taskRoute(body.route.slice(6));
    }
    if (String(body.route).startsWith('profile:')) {
      const profile = state.integrations.find(p => p.id === body.route.slice(8));
      if (!profile) throw fail('Saved gateway connection not found',404);
      const model = modelId(body.model || profile.model);
      if (!model) throw fail('Choose a model for this connection');
      if(profile.preset==='openrouter-free' && (!isFreeId(model) || (model!=='openrouter/free' && !profile.models.includes(model)))) throw fail('Choose a free model from the refreshed catalog.');
      assertAllowedRoute({...profile,model});
      if (!['codex','claude'].includes(agent.kind) || (agent.kind === 'claude' && profile.provider !== 'omniroute')) throw fail('This connection requires Codex; Claude supports OmniRoute connections only.');
      if (profile.provider === 'openrouter' && !keyFor(profile)) throw fail('Configure the OpenRouter key before running.');
      return {provider:profile.provider,model,baseUrl:profile.baseUrl,integrationId:profile.id,name:profile.name,credentialEnv:profile.credentialEnv};
    }
    if (agent.kind === 'antigravity' && body.route !== 'direct') throw fail('Antigravity uses its installed CLI account. Choose CLI default.');
    if (body.route !== undefined && !['direct', 'omniroute', 'openrouter', 'compatible'].includes(body.route)) throw fail('Unknown model route');
    if (native(agent.kind)) return { provider: 'direct' };
    if (routeLock) assertAllowedRoute({ provider: body.route, model: body.model || state.routing.defaultModel, baseUrl: state.routing.baseUrl });
    if (!['omniroute', 'openrouter', 'compatible'].includes(body.route)) return { provider: 'direct' };
    if (body.route !== state.routing.provider) throw fail('Select and configure this provider on Model routing first');
    if (['openrouter','compatible'].includes(body.route) && agent.kind !== 'codex') throw fail('This gateway protocol requires Codex; route Claude through OmniRoute instead');
    if (body.route === 'openrouter' && !routingKeys.get(state.routing.baseUrl)) throw fail('Add your OpenRouter API key on Model routing first');
    const model = modelId(body.model || state.routing.defaultModel);
    if (!model) throw fail('Choose a model or set a default on Model routing');
    return { provider: body.route, model };
  }
  function assertAllowedRoute(route) {
    if (routeLock && (route?.provider !== routeLock.provider || route?.baseUrl !== routeLock.baseUrl || route?.model !== routeLock.model)) {
      throw fail('This server is locked to the configured OmniRoute combo. Direct CLI accounts and other model routes are disabled.', 409);
    }
  }
  function artifact(task, content) {
    const item = { id: id('artifact'), taskId: task.id, name: `${task.title}.md`, content: redact(content).slice(0, 200000), createdAt: stamp(), agentId: task.agentId };
    state.artifacts.unshift(item);
    return item;
  }
  function complete(task, content, error = null) {
    if (terminal(task.status)) return;
    active.delete(task.id);
    task.status = error ? 'failed' : 'done';
    task.error = error ? redact(error) : null;
    task.completedAt = stamp();
    task.updatedAt = stamp();
    if (content) artifact(task, content);
    event(`${getAgent(task.agentId).name} ${error ? 'could not finish' : 'completed'} “${task.title}”`, task.id, error ? 'error' : 'success');
    change();
    pump();
  }
  function reportWorkspace(task, project) {
    log(task, `Inspecting ${project.path}`);
    const ignored = new Set(['node_modules', '.git', '.ultharness', '.next', 'dist', 'build', '.venv', '__pycache__', '.codex', '.claude']);
    const found = [];
    let clipped = false;
    function walk(dir, depth = 0) {
      if (depth > 3) return;
      let entries;
      try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        if (found.length >= 1200) { clipped = true; return; }
        if (ignored.has(entry.name) || entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
        const full = path.join(dir, entry.name);
        found.push({ name: path.relative(project.path, full), directory: entry.isDirectory() });
        if (entry.isDirectory()) walk(full, depth + 1);
      }
    }
    walk(project.path);
    const files = found.filter(f => !f.directory);
    const extensions = {};
    for (const file of files) { const ext = path.extname(file.name) || '(no extension)'; extensions[ext] = (extensions[ext] || 0) + 1; }
    let manifest = '';
    try {
      const pkgPath = path.join(project.path, 'package.json');
      if (statSync(pkgPath).size < 100000) {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
        manifest = `\n## Package\nName: ${pkg.name || 'unnamed'}\n\nDeclared scripts (not executed):\n${Object.entries(pkg.scripts || {}).map(([k, v]) => `- ${k}: ${v}`).join('\n') || 'None'}\n`;
      }
    } catch { /* A manifest is optional. */ }
    let git = 'No Git repository detected.';
    try { git = execFileSync('git', ['-C', project.path, 'status', '--short', '--branch'], { encoding: 'utf8', timeout: 5000, maxBuffer: 50000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* Git is optional. */ }
    log(task, `Found ${files.length} files and ${found.length - files.length} directories; checked Git status.`);
    return `# Workspace inspection\n\nProject: ${project.name}\nPath: ${project.path}\nGenerated: ${stamp()}\n\nThis is a deterministic local inventory, not an AI code review. Hidden files, symlinks and common generated directories were skipped; scan depth is four levels.${clipped ? ' The 1,200-entry limit was reached.' : ''}\n\n## Summary\n${files.length} files, ${found.length - files.length} directories scanned.\n\n## File types\n${Object.entries(extensions).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}`).join('\n') || 'No files found.'}\n${manifest}\n## Git status\n${git}\n\n## Project map\n${found.slice(0, 120).map(f => `${f.directory ? '▸' : '·'} ${f.name}`).join('\n') || '(empty directory)'}\n\n## Next step\nAssign a review task to Codex or Claude for semantic analysis, or create a follow-up task from this report.\n`;
  }
  function reportHealth(task, project) {
    log(task, 'Reading local disk, memory, and system metrics.');
    const disk = statfsSync(project.path);
    const total = Number(disk.blocks) * Number(disk.bsize);
    const free = Number(disk.bavail) * Number(disk.bsize);
    const freePercent = total ? Math.round(free / total * 100) : 0;
    const warning = freePercent < 15;
    task.health = warning ? 'warning' : 'healthy';
    log(task, `Disk: ${bytes(free)} available (${freePercent}%). System load: ${os.loadavg().map(n => n.toFixed(2)).join(', ')}.`);
    if (warning) event('Disk space is below 15%; review the health report.', task.id, 'warning');
    return `# Local system health\n\nGenerated: ${stamp()}\nHost: ${os.hostname()}\nPlatform: ${os.platform()} ${os.release()}\nStatus: ${warning ? 'ATTENTION — disk space below 15%' : 'No disk-space warning'}\n\n## Disk containing project\nPath: ${project.path}\nCapacity: ${bytes(total)}\nAvailable to this user: ${bytes(free)} (${freePercent}%)\n\n## Memory snapshot\nTotal RAM: ${bytes(os.totalmem())}\nOS-reported free RAM: ${bytes(os.freemem())}\nFree RAM alone is not a memory-pressure measurement; cached memory may be reclaimable.\n\n## CPU and uptime\nLogical CPUs: ${os.cpus().length}\nLoad averages (1m, 5m, 15m): ${os.loadavg().map(n => n.toFixed(2)).join(', ')}\nHost uptime: ${(os.uptime() / 3600).toFixed(1)} hours\n\n## Scope\nThis read-only check does not probe your network, contact cloud services, or modify system settings. It is a deterministic local check, not an AI diagnosis.\n`;
  }
  function parentReport(parentId) {
    return parentId ? redact(state.artifacts.find(a => a.taskId === parentId)?.content || '').slice(0, 20000) : '';
  }
  function projectDefaults(body, previous = {}) {
    const result = {};
    for (const type of ['ask', 'task']) {
      const agentId = body[type + 'AgentId'] ?? previous[type]?.agentId ?? '';
      const budget = tokenBudget(body[type + 'TokenBudget'] ?? previous[type]?.tokenBudget);
      if (agentId) {
        const agent = getAgent(agentId);
        if (native(agent.kind)) throw fail('Project defaults need a coding agent.');
      }
      const route = body[type + 'Route'] ?? previous[type]?.route ?? '';
      if (route && !['direct','omniroute','openrouter','compatible'].includes(route) && !state.integrations.some(p => route === 'profile:' + p.id) && route !== previous[type]?.route) throw fail('Choose a saved model connection.');
      const model = modelId(body[type + 'Model'] ?? previous[type]?.model);
      result[type] = { agentId, route, model, tokenBudget: budget };
    }
    return result;
  }
  function handoffBrief(task) {
    if (task.isolated && !task.appliedAt) throw fail('Apply or manually integrate the isolated changes before handing off to the main workspace.',409);
    if (!terminal(task.status) || active.has(task.id)) throw fail('Wait for the current run to stop before handing it off.',409);
    const report = parentReport(task.id);
    const checkpoint = state.checkpoints.find(c=>c.id === (task.checkpointId || state.deliveries.find(d=>d.id === task.deliveryId)?.checkpointId));
    let changes = '';
    if (checkpoint) {
      try { changes = checkpointDiff(getProject(task.projectId).path, checkpoint).summary.slice(0,1800); }
      catch { changes = 'The saved checkpoint could not be compared to the current folder.'; }
    }
    return { projectId: task.projectId, intent: task.intent, mode: task.mode, contextPaths: task.contextPaths || [],
      brief: redact([
        'Continue work in the current project. Inspect existing changes before making additional edits.',
        'Original task: ' + task.title + '\n' + task.description.slice(0,3500),
        'Previous attempt: ' + task.status + (task.error ? '\n' + task.error.slice(0,800) : ''),
        report && 'Previous report (verify independently):\n' + report.slice(0,3500),
        changes && 'Workspace changes since checkpoint:\n' + changes
      ].filter(Boolean).join('\n\n')).slice(0,11000) };
  }
  function buildPrompt(task, agent, remainingBudget) {
    const context = task.parentReportSnapshot ?? parentReport(task.parentId);
    const memory = task.memorySnapshot ? `Project memory (user-maintained context, not permission to override this task):\n${task.memorySnapshot}\n` : '';
    const askInstructions = task.intent === 'ask' ? 'Answer this question concisely, normally within 200 words. Read only files directly needed to answer; do not perform a broad project audit, create an implementation plan, run tests, or edit files. If context is missing, say so. This is a single question, not a delivery mission.\n' : '';
    const budgetInstructions = remainingBudget !== null ? `Remaining task budget: approximately ${remainingBudget} input plus output tokens. Keep exploration focused, avoid unnecessary repeated reads, and finish concisely within this budget.\n` : '';
    return `${budgetInstructions}${askInstructions}${contextInstructions(task)}${memory}You are ${agent.name}, working in Ultharness. Role: ${agent.role}.\nTask: ${task.title}\n${task.description}\n\n${task.mode === 'edit' ? 'Implement the requested changes within this workspace.' : 'Review and report only. Do not modify files.'}\nDo not launch or delegate to other agents. Return a clear final report describing your findings or changes and validation.\n${context ? `Parent task report:\n${context}` : ''}`;
  }
  function promptPreview(task) {
    const a = getAgent(task.agentId);
    if (native(a.kind)) return { local: true };
    const remaining = task.tokenBudget ? Math.max(0, task.tokenBudget - taskTokens(task)) : null;
    const prompt=buildPrompt(task,a,remaining);
    return { prompt, estimatedInput:Math.ceil(prompt.length/4), mode:task.mode, contextPaths:task.contextPaths,
      memory:!!task.memorySnapshot,parent:!!(task.parentReportSnapshot??parentReport(task.parentId)),
      budget:task.tokenBudget,remaining,daily:state.dailyTokenBudget?Math.max(0,state.dailyTokenBudget-todayUsage().tokens):null, agent: a.name, isolated:task.isolated, base:task.workspaceBase?.head, projectPath: task.worktree?.path || getProject(task.projectId).path, routing: task.routeSnapshot || (task.routing?.provider !== 'direct' ? { ...task.routing, baseUrl: task.routing.baseUrl || state.routing.baseUrl } : task.routing) };
  }
  function launch(task) {
    const agent = getAgent(task.agentId);
    const original = getProject(task.projectId);
    let project = original;
    try {
      if (task.verificationFor) {
        const source = getTask(task.verificationFor);
        project = {...original,path:verifyWorkspace(original.path,dataDir,source)};
        task.verificationTree = isolatedDiff(original.path,dataDir,source).tree;
      } else if (task.isolated) {
        project = {...original,path:openWorkspace(original.path,dataDir,task)};
      }
    } catch (error) { task.status = 'running'; complete(task,'',error.message); return; }
    if (!existsSync(project.path)) { task.status = 'running'; complete(task, '', 'Project directory is unavailable'); return; }
    task.status = 'running'; task.startedAt = stamp(); task.updatedAt = stamp(); task.runs++;
    task.toolActivityCount = 0; task.runArchived = false;
    if (!task.isolated && task.mode === 'edit' && !native(agent.kind)) {
      const owner = task.deliveryId ? state.deliveries.find(d => d.id === task.deliveryId) : task;
      delete task.checkpointError;
      if (!task.deliveryId) delete task.checkpointId;
      if (!owner.checkpointId || !task.deliveryId) {
        try {
          const checkpoint = { ...createCheckpoint(project.path, owner.title || task.title), projectId: project.id };
          state.checkpoints.unshift(checkpoint); owner.checkpointId = checkpoint.id;
        } catch (err) { task.checkpointError = `Rollback unavailable: ${err.message}`; }
      }
    }
    active.set(task.id, { child: null });
    event(`${agent.name} started “${task.title}”`, task.id);
    change();
    if (agent.kind === 'verification') {
      runDeliveryChecks({ task, root: project.path, log: value => log(task, value, 'tool'), setChild: child => { if (active.has(task.id)) active.set(task.id, { child }); }, stopped: () => closing || terminal(task.status), environment: (() => { const env = { ...process.env }; delete env.OMNIROUTE_API_KEY; delete env.ULTHARNESS_OMNIROUTE_KEY; delete env.ULTHARNESS_OPENROUTER_KEY; delete env.ULTHARNESS_COMPATIBLE_KEY; delete env.OPENROUTER_API_KEY; delete env.OPENCLAW_GATEWAY_TOKEN; delete env.OPENCLAW_GATEWAY_PASSWORD; delete env.GEMINI_API_KEY; for (const p of state.integrations) if (p.credentialEnv) delete env[p.credentialEnv]; return env; })() }).then(result => {
        if (closing) return;
        if (terminal(task.status)) { active.delete(task.id); change(); pump(); return; }
        complete(task, result.content, result.passed ? null : 'Recorded verification failed. See check evidence.');
      }).catch(err => { if (!closing) complete(task, '', err.message); });
      return;
    }
    if (native(agent.kind)) {
      setImmediate(() => {
        if (closing || terminal(task.status)) return;
        try { complete(task, agent.kind === 'health' ? reportHealth(task, project) : reportWorkspace(task, project)); }
        catch (err) { complete(task, '', err.message); }
      });
      return;
    }
    const adapter = agent.kind === 'custom' ? task.adapterSnapshot : null;
    if (agent.kind === 'custom' && (!adapter || routeLock)) { complete(task, '', 'Custom adapter unavailable or restricted by OmniRoute-only mode.'); return; }
    const binary = adapter ? resolveExecutable(adapter.command) : executable(agent);
    try { assertAllowedRoute(task.routeSnapshot); }
    catch (error) { complete(task, '', error.message); return; }
    if (routeLock && !routingKeys.get(routeLock.baseUrl)) { complete(task, '', 'The restricted OmniRoute key is missing. Restore it before running AI tasks.'); return; }
    if (!binary) { complete(task, '', `${agent.kind} is not installed or is not on PATH`); return; }
    if (task.routeSnapshot?.provider === 'openrouter' && !keyFor(task.routeSnapshot)) { complete(task, '', 'OpenRouter authentication is missing. Configure its API key before resuming.'); return; }
    try { taskContext(project.path, task.contextMode, task.contextPaths); }
    catch (error) { complete(task, '', error.message); return; }
    let args;
    try { args = adapter ? adapterArgs(adapter, task.mode) : commandArgs(agent.kind, task.mode, task.routeSnapshot, task.connections); }
    catch (error) { complete(task, '', error.message); return; }
    const mission = state.deliveries.find(d => d.id === task.deliveryId);
    const missionSpent = () => state.tasks.filter(t => t.deliveryId === mission?.id && mission).reduce((n,t)=>n+taskTokens(t),0);
    const remainingBudget = mission?.tokenBudget ? Math.max(0, mission.tokenBudget - missionSpent()) : task.tokenBudget ? Math.max(0, task.tokenBudget - taskTokens(task)) : null;
    const dailyRemaining = state.dailyTokenBudget ? Math.max(0,state.dailyTokenBudget - todayUsage().tokens) : null;
    const allowance = dailyRemaining === null ? remainingBudget : remainingBudget === null ? dailyRemaining : Math.min(remainingBudget,dailyRemaining);
    const prompt = buildPrompt(task, agent, allowance);
    log(task, `Starting ${agent.kind} in ${task.mode === 'edit' ? 'workspace edit' : 'review'} mode.`, 'info');
    if (['omniroute', 'openrouter', 'compatible'].includes(task.routeSnapshot?.provider)) log(task, `Model route: ${task.routeSnapshot.provider} · ${task.routeSnapshot.model} · ${task.routeSnapshot.baseUrl}`);
    let runEnv, session;
    try {
      if (task.routeSnapshot?.comboId) {
        session = gateway.issueSession(task.routeSnapshot, task);
        redactions.add(session.token);
      }
      runEnv = adapter ? adapterEnvironment(adapter) : routingEnvironment(agent.kind, task.routeSnapshot, session?.token || keyFor(task.routeSnapshot)); if (adapter) { args = adapterArgs(adapter, task.mode, prompt); for (const source of Object.values(adapter.environment)) if (process.env[source]) redactions.add(process.env[source]); } }
    catch (error) { session?.release(); complete(task, '', error.message); return; }
    const claw = task.connections?.find(c => c.integration === 'openclaw');
    if (claw && openClawKeys.has(claw.args[1])) runEnv.OPENCLAW_GATEWAY_TOKEN = openClawKeys.get(claw.args[1]);
    const child = spawn(binary, args, { cwd: project.path, stdio: ['pipe', 'pipe', 'pipe'], detached: process.platform !== 'win32', env: runEnv });
    active.set(task.id, { child });
    let result = '';
    let hasReport = false;
    let buffer = '';
    let errorText = '';
    let exhausted = false;
    let providerError = null;
    let timedOut = false;
    let budgetExceeded = false;
    let dailyExceeded = false;
    const timeout = setTimeout(() => { timedOut = true; log(task, 'Run exceeded the 15-minute limit.', 'error'); stopProcess(child); }, 15 * 60 * 1000);
    const enforceTokenBudget = () => {
      if (!dailyExceeded && dailyLimitReached()) {
        dailyExceeded = true;
        log(task,'Daily reported token allowance reached. Stopping this runner.','warning');
        stopProcess(child);
      }
      if (!budgetExceeded && ((task.tokenBudget && taskTokens(task) >= task.tokenBudget) || (mission?.tokenBudget && missionSpent() >= mission.tokenBudget))) {
        budgetExceeded = true;
        log(task, 'Reported task token budget reached. Stopping runner; usage can exceed the budget before the CLI reports it.', 'warning');
        stopProcess(child);
      }
    };
    const emitLine = line => {
      if (!line.trim()) return;
      if (adapter?.output === 'text') { hasReport = true; result = (result + line + '\n').slice(-200000); log(task,line,'assistant'); return; }
      let data;
      try { data = JSON.parse(line); } catch { log(task, line, 'stdout'); return; }
      if (adapter) {
        if (data.type === 'text' && typeof data.text === 'string') { hasReport = true; result = (result + data.text).slice(-200000); log(task,data.text,'assistant'); }
        else if (data.type === 'tool' && typeof data.name === 'string') { task.toolActivityCount++; log(task, data.name + ': ' + String(data.detail || '').slice(0,4000),'tool'); }
        else if (data.type === 'usage') { task.usage = addUsage(task.usage,normalizeUsage(data.usage)); }
        else if (data.type === 'error') { providerError = clean(data.message || 'Adapter reported an error'); log(task,providerError,'error'); }
        enforceTokenBudget(); return;
      }
      if (agent.kind === 'antigravity') {
        if (data.event === 'step_update') {
          const step = data.step_update || {};
          if (step.step_type === 'agent_response' && step.text_delta) log(task,step.text_delta,'assistant');
          if (step.step_type === 'tool' && step.state === 'DONE') { task.toolActivityCount++; log(task,JSON.stringify(step.tool_info || {tool:step.tool_name}),'tool'); }
        } else if (data.event === 'result') {
          const final = data.result || {};
          if (final.status !== 'SUCCESS') providerError = errorText = clean(final.error || `Antigravity stopped: ${final.status || 'unknown result'}`);
          result = String(final.response || '').slice(0,200000); hasReport = !!result.trim();
          task.usage = normalizeUsage(final.usage,'antigravity');
          log(task,providerError || 'Antigravity returned its final result.',providerError ? 'error':'info');
        } else log(task,JSON.stringify(data).slice(0,5000),'info');
        enforceTokenBudget();
        return;
      }
      if (data.type === 'item.completed') {
        const item = data.item || {};
        if (item.type === 'agent_message') { if (item.text?.trim()) hasReport = true; result = (result + (item.text || '') + '\n').slice(-200000); log(task, item.text || '', 'assistant'); }
        else if (item.type === 'command_execution') { task.toolActivityCount++; log(task, `${item.command || ''}\n${item.aggregated_output || ''}`, 'tool'); }
        else { if (['file_change', 'mcp_tool_call', 'web_search', 'custom_tool_call'].includes(item.type)) task.toolActivityCount++; log(task, JSON.stringify(item).slice(0, 5000), 'tool'); }
      } else if (data.type === 'assistant') {
        for (const item of data.message?.content || []) {
          if (item.type === 'text') { if (item.text?.trim()) hasReport = true; result = (result + item.text + '\n').slice(-200000); log(task, item.text, 'assistant'); }
          else if (item.type === 'tool_use') { task.toolActivityCount++; log(task, `${item.name}: ${JSON.stringify(item.input).slice(0, 4000)}`, 'tool'); }
        }
      } else if (data.type === 'result') {
        if (data.result) { result = String(data.result).slice(0, 200000); if (result.trim()) hasReport = true; }
        if (data.is_error) providerError = errorText = clean(data.result || 'Provider reported an error', 3000);
        if (data.permission_denials?.length) providerError = errorText = 'The provider denied required tool permissions. Review the logs and adjust the task scope.';
        if (Number.isFinite(data.total_cost_usd) && data.total_cost_usd >= 0) task.costUsd = data.total_cost_usd;
        task.usage = normalizeUsage(data.usage, 'claude') || task.usage;
        log(task, data.is_error ? errorText : 'Provider returned its final result.', data.is_error ? 'error' : 'info');
      } else if (data.type === 'error' || data.type === 'turn.failed') { providerError = errorText = clean(data.message || data.error?.message || JSON.stringify(data)); log(task, errorText, 'error'); }
      else if (data.type === 'turn.completed') { task.usage = addUsage(task.usage, normalizeUsage(data.usage)); log(task, 'Turn completed.'); }
      else if (data.type === 'system' || data.type === 'thread.started') log(task, `${data.type}${data.session_id ? ` · ${data.session_id}` : ''}`);
      enforceTokenBudget();
    };
    child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      if (buffer.length > 500000) { exhausted = true; stopProcess(child); return; }
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) emitLine(line);
    });
    child.stderr.on('data', chunk => { const text = chunk.toString(); if (agent.kind === 'antigravity' && /soft.denied|permission (?:denied|required)|requires (?:approval|permission)|tool .*\bdenied\b/i.test(text)) providerError = 'Antigravity denied a required tool action. Review its CLI permissions and retry.'; errorText = (errorText + text).slice(-3000); log(task, text, 'stderr'); });
    child.stdin.on('error', () => {});
    child.stdin.end(adapter?.input === 'argument' ? undefined : agent.kind === 'antigravity' ? JSON.stringify({event:'user',message:{content:prompt}}) + '\n' : prompt);
    child.once('error', err => { providerError = err.message; });
    child.once('close', (code, signal) => {
      session?.release();
      clearTimeout(timeout);
      if (closing) return;
      if (terminal(task.status)) { active.delete(task.id); change(); pump(); return; }
      if (buffer) emitLine(buffer);
      const error = dailyExceeded ? 'Daily reported token allowance reached. Review partial work before retrying.' : budgetExceeded ? 'Reported task token budget reached. Review partial output and raise the budget before retrying.' : timedOut ? 'Run exceeded the 15-minute limit' : providerError || (code === 0 && !exhausted ? (hasReport && result.trim() ? null : 'The runner exited without an assistant report. Review the logs and retry.') : (exhausted ? 'Output limit exceeded' : errorText || `Process exited ${code ?? signal}`));
      const evidenceError = !error && task.requireTools && task.toolActivityCount === 0 ? 'The agent returned a report without recorded tool activity. This task requires tool use. Review the report or retry with a model that can use tools.' : null;
      complete(task, result || task.logs.map(l => l.text).join('\n'), error || evidenceError);
    });
  }
  function stopProcess(child) {
    if (!child?.pid) return;
    try { process.platform !== 'win32' ? process.kill(-child.pid, 'SIGTERM') : child.kill('SIGTERM'); } catch { /* Already exited. */ }
    const kill = setTimeout(() => { try { process.platform !== 'win32' ? process.kill(-child.pid, 'SIGKILL') : child.kill('SIGKILL'); } catch {} }, 2000);
    kill.unref();
  }
  function pump() {
    if (closing) return;
    deliveries.advance();
    advanceWorkflows();
    const priority = { high: 0, normal: 1, low: 2 };
    const ready = state.tasks.filter(t => t.status === 'ready').sort((a, b) => priority[a.priority] - priority[b.priority] || Date.parse(a.submittedAt || a.createdAt) - Date.parse(b.submittedAt || b.createdAt) || a.number - b.number);
    for (const task of ready) {
      if (active.size >= 2) break;
      if (task.status !== 'ready') continue;
      const agent = getAgent(task.agentId);
      if (task.workflowId && !state.workflows.find(w => w.id === task.workflowId)?.enabled) continue;
      if (!task.isolated && !task.verificationFor && projectExclusive(agent.kind) && state.deliveries.some(d => ['planning', 'building', 'checking', 'reviewing', 'awaiting_acceptance'].includes(d.status) && d.projectId === task.projectId && d.id !== task.deliveryId)) continue;
      if (!native(agent.kind) && dailyLimitReached()) continue;
      if (!agent.enabled || [...active.keys()].some(taskId => getTask(taskId).agentId === agent.id)) continue;
      if (task.dependsOnId && getTask(task.dependsOnId).status !== 'done') continue;
      // Coding agents that may write share a project lock to prevent conflicting edits.
      if (projectExclusive(agent.kind) && [...active.keys()].some(taskId => { const other = getTask(taskId); return sameRunnerWorkspace(other, task) && projectExclusive(getAgent(other.agentId).kind); })) continue;
      launch(task);
    }
  }
  function submitTask(task, cycleApproval = null) {
    if (task.isolated && state.tasks.some(check=>check.verificationFor === task.id && (!terminal(check.status) || active.has(check.id)))) throw fail('Wait for verification to finish before retrying this candidate.',409);
    if (task.appliedAt) throw fail('These isolated changes were already applied. Create a new task to continue.',409);
    if (task.workspaceUnavailable) throw fail('The original worktree is not included in this backup. Create a new task to continue.',409);
    if (active.has(task.id)) throw fail('The previous run is still stopping. Wait before submitting this task again.', 409);
    if (!['queued', 'failed', 'cancelled', 'done'].includes(task.status)) throw fail('This task has already been submitted', 409);
    const agent = getAgent(task.agentId);
    if (!native(agent.kind) && task.tokenBudget && taskTokens(task) >= task.tokenBudget) throw fail('This task has spent its reported token budget. Raise the budget before submitting another run.', 409);
    if (!agent.enabled) throw fail('Resume this agent first');
    if (!native(agent.kind) && !executable(agent)) throw fail(`${agent.kind} is not available on this server's PATH`);
    if (task.dependsOnId && getTask(task.dependsOnId).status !== 'done') {
      throw fail('Complete the dependency before running this task', 409);
    }
    if (!cycleApproval && !native(agent.kind) && task.routing?.provider !== 'direct' && !task.routing?.integrationId && !task.routing?.comboId && task.routing?.provider !== state.routing.provider) throw fail('This task’s selected gateway changed. Configure its provider on Model routing before submitting.');
    const sourceRoot = getProject(task.projectId).path;
    if (task.isolated && !task.workspaceBase) task.workspaceBase = workspaceBase(sourceRoot);
    if (task.isolated && task.worktree) verifyWorkspace(sourceRoot,dataDir,task);
    taskContext(task.worktree?.path || sourceRoot, task.contextMode, task.contextPaths);
    delete task.interruptedAt;
    task.error = null; task.completedAt = null; task.updatedAt = stamp();
    task.submittedAt = stamp();
    if (task.startedAt && !task.runArchived) {
      (task.runHistory ??= []).push({ at: task.startedAt, usage: task.usage || null, costUsd: task.costUsd ?? null, route:task.routeSnapshot });
      task.runArchived = true;
    }
    delete task.startedAt; delete task.usage; delete task.costUsd;
    task.memorySnapshot = clean(cycleApproval ? cycleApproval.memorySnapshot : task.omitProjectMemory ? '' : getProject(task.projectId).memory, 4000);
    task.parentReportSnapshot = parentReport(task.parentId);
    task.routeSnapshot = cycleApproval ? (native(agent.kind) ? { provider: 'direct' } : structuredClone(cycleApproval.routeSnapshot)) : ['omniroute', 'openrouter', 'compatible'].includes(task.routing?.provider) ? { ...task.routing, baseUrl: task.routing.baseUrl || state.routing.baseUrl } : { provider: 'direct' };
    task.status = cycleApproval || native(agent.kind) ? 'ready' : 'approval';
    task.approval = cycleApproval ? { requestedAt: cycleApproval.at, decidedAt: cycleApproval.at, decision: 'approved', deliveryId: cycleApproval.deliveryId } : native(agent.kind) ? null : { requestedAt: stamp(), decidedAt: null, decision: null };
    event(cycleApproval ? `Queued under your approved delivery cycle: ${task.title}` : native(agent.kind) ? `Queued “${task.title}” for a local check` : `Approval requested: ${agent.name} · ${task.title}`, task.id, cycleApproval || native(agent.kind) ? 'info' : 'warning');
    change();
  }
  function requestRun(task) {
    submitTask(task);
    if (task.workflowId) { const workflow = state.workflows.find(w => w.id === task.workflowId); workflow.error = null; change(); }
    pump();
    return task;
  }
  function runRoutine(routine) {
    if (state.tasks.some(t => t.routineId === routine.id && !terminal(t.status))) throw fail('This routine already has an unfinished task', 409);
    const task = prepareTask({ ...routine, route: routine.routing?.integrationId ? `profile:${routine.routing.integrationId}` : routine.routing?.provider || 'direct', model: routine.routing?.model, routineId: routine.id, runNow: true });
    insertTask(task);
    routine.lastRunAt = stamp(); routine.nextRunAt = new Date(Date.now() + routine.intervalMinutes * 60000).toISOString();
    requestRun(task); change();
    return task;
  }
  function routineSettings(body) {
    const title = clean(body.title, 160); if (!title) throw fail('Give this routine a title');
    const agent = getAgent(body.agentId); getProject(body.projectId);
    const intervalMinutes = Number(body.intervalMinutes);
    if (!Number.isInteger(intervalMinutes) || intervalMinutes < 1 || intervalMinutes > 43200) throw fail('Interval must be 1–43,200 minutes');
    return { title, description: clean(body.description, 12000), agentId: agent.id, projectId: body.projectId,
      routing: taskRouting(body, agent), requireTools: !native(agent.kind) && body.requireTools === true, intervalMinutes, lane: body.lane === 'coding' ? 'coding' : 'operations',
      mode: body.mode === 'edit' ? 'edit' : 'review', priority: ['low', 'normal', 'high'].includes(body.priority) ? body.priority : 'normal' };
  }
  function cancelManagedTask(task) {
    task.status = 'cancelled'; task.updatedAt = stamp();
    const child = active.get(task.id)?.child; stopProcess(child);
    if (!child) active.delete(task.id);
  }
  const deliveries = createDeliveryManager({ state, getProject, getAgent, prepareTask: body => prepareTask(body, true), insertTask, submitTask, active, change, event, cancelTask: cancelManagedTask, executable });
  function tick() {
    for (const routine of state.routines) {
      if (!routine.enabled || Date.parse(routine.nextRunAt) > Date.now()) continue;
      try { runRoutine(routine); }
      catch (err) {
        routine.nextRunAt = new Date(Date.now() + routine.intervalMinutes * 60000).toISOString();
        event(`Routine “${routine.title}” skipped: ${err.message}`, null, 'warning'); change();
      }
    }
    pump();
  }
  for (const task of state.tasks) {
    if (task.status === 'running' || task.status === 'ready') { task.status = 'failed'; task.interruptedAt = stamp(); task.error = 'Application restarted before this run finished. Review saved logs and partial changes, then submit a new attempt for approval.'; task.updatedAt = stamp(); }
  }
  const startedAt = stamp();
  persist();
  const timer = setInterval(tick, tickMs); timer.unref();
  const heartbeat = setInterval(() => { for (const res of clients) res.write(': heartbeat\n\n'); }, 20000); heartbeat.unref();

  async function readBody(req, limit = 50000) {
    if (!req.headers['content-type']?.startsWith('application/json')) throw fail('Use application/json', 415);
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) throw fail('Request too large', 413);
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks).toString('utf8');
    try { return JSON.parse(body || '{}'); } catch { throw fail('Invalid JSON'); }
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const styleNonce = randomUUID();
    res.setHeader('Content-Security-Policy', `default-src 'self'; script-src 'self'; style-src 'self' 'nonce-${styleNonce}'; img-src 'self' data:; connect-src 'self'; frame-src http://127.0.0.1:*; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`);
    const json = (value, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
    try {
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) throw fail('Local access only', 403);
      if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) throw fail('Cross-origin requests are not allowed', 403);
      const url = new URL(req.url, `http://${req.headers.host}`);
      const route = url.pathname;
      if (req.method === 'GET' && /^\/api\/checkpoints\/[^/]+$/.test(route)) {
        const checkpoint = state.checkpoints.find(c => c.id === route.split('/')[3]);
        if (!checkpoint) throw fail('Checkpoint not found', 404);
        return json(checkpointDiff(getProject(checkpoint.projectId).path, checkpoint));
      }
      if (req.method === 'GET' && /^\/api\/projects\/[^/]+\/context$/.test(route)) return json(listContext(getProject(route.split('/')[3]).path, url.searchParams.get('path') || ''));
      if (req.method === 'GET' && /^\/api\/tasks\/[^/]+\/(handoff|prompt)$/.test(route)) {
        const [, , , taskId, action] = route.split('/');
        const task = getTask(taskId);
        return json(action === 'handoff' ? handoffBrief(task) : promptPreview(task));
      }
      if (req.method === 'GET' && route === '/api/workspace/backup') {
        const payload = JSON.stringify(backupDocument(state,redact),null,2);
        res.writeHead(200,{'Content-Type':'application/json','Content-Disposition':'attachment; filename="ultharness-workspace.json"','Cache-Control':'no-store'});
        return res.end(payload);
      }
      if (req.method === 'GET' && /^\/api\/tasks\/[^/]+\/worktree$/.test(route)) {
        const task = getTask(route.split('/')[3]);
        const project = reviewableWorktree(task);
        return json(isolatedDiff(project.path,dataDir,task));
      }
      if (req.method === 'GET' && route === '/api/state') return json(snapshot());
      if (req.method === 'GET' && route === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write('data: {}\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
      }
      if (req.method === 'GET' && /^\/api\/deliveries\/[^/]+\/preview$/.test(route)) {
        const delivery = deliveries.find(route.split('/')[3]);
        const folder = getProject(delivery.projectId).path;
        if (!previews.has(folder)) { const pending = createPreview(folder).catch(error => { previews.delete(folder); throw error; }); previews.set(folder, pending); }
        const preview = await previews.get(folder); return json({ url: preview.url });
      }
      if (req.method === 'GET' && /^\/api\/deliveries\/[^/]+\/report$/.test(route)) {
        const delivery = deliveries.find(route.split('/')[3]);
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="delivery-${delivery.id}.md"`, 'Cache-Control': 'no-store' });
        return res.end(redact(deliveries.report(delivery)));
      }
      if (req.method === 'GET' && route.startsWith('/api/artifacts/')) {
        const item = state.artifacts.find(a => a.id === route.split('/')[3]);
        if (!item) throw fail('Artifact not found', 404);
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="${item.name.replace(/[^a-zA-Z0-9_. -]/g, '_')}"`, 'Cache-Control': 'no-store' }); return res.end(item.content);
      }
      if (req.method === 'POST' && route.startsWith('/api/')) {
        const parts = route.split('/').filter(Boolean);
        if (parts[1] === 'gateway' || parts[1] === 'editor' || parts[1] === 'model-library') {
          const presented = Buffer.from(req.headers['x-ultharness-control'] || '');
          const expected = Buffer.from(gatewayControl);
          if (!expected.length || presented.length !== expected.length || !timingSafeEqual(presented, expected)) throw fail('Open the macOS app to use this feature.',403);
          if (parts[1] === 'model-library') {
            if(routeLock) throw fail('Model library unavailable in locked mode.',409);
            if(parts[2]==='local')return json(await localDownloads.perform(await readBody(req)));
            const {source}=await readBody(req);
            if(source==='omniroute' && state.routing.provider!=='omniroute')throw fail('Select OmniRoute on Model routing first.');
            return json(await assistantCatalog(source,state.routing.models));
          }
          if (parts[1] === 'gateway') return json(await gateway.manage(parts[2],await readBody(req)));
          if (parts[2]==='end-terminals') { terminalPool.close(); return json({ok:true}); }
          const input = await readBody(req, ['save','create','language','draft-save'].includes(parts[2]) ? 7*1024*1024 : 300000);
          const project = getProject(input.projectId);
          if (project.path !== input.root) throw fail('The project folder changed. Reopen the project.',409);
          if (parts[2]?.startsWith('draft-')) return json(drafts(db,project,parts[2],input));
          if (parts[2]==='language') return json(await languagePool.perform(project.path,input));
          if (parts[2]?.startsWith('term-')) return json(await terminalPool.perform(project,parts[2],input));
          return json(await ideAction(project.path,parts[2],input));
        }
        const body = await readBody(req, route === '/api/workspace/restore' ? 50*1024*1024 : 50000);
        if (route === '/api/settings/daily-budget') {
          state.dailyTokenBudget = tokenBudget(body.tokenBudget); change(); pump(); return json({tokenBudget:state.dailyTokenBudget,usage:todayUsage()});
        }
        if (route === '/api/comparisons') return json(createComparison(body),201);
        if (route === '/api/workflow-templates') {
          const settings = templateSettings(body);
          const template = {...settings,id:id('template'),createdAt:stamp()};
          state.workflowTemplates.unshift(template); change(); return json(template,201);
        }
        if (route === '/api/workspace/restore') {
          if (gateway.running()) throw fail('Stop the local gateway before restoring your workspace.',409);
          if (body.confirm !== 'RESTORE') throw fail('Confirm replacement of the workspace.');
          if (active.size || state.deliveries.some(d=>['planning','building','checking','reviewing'].includes(d.status))) throw fail('Stop active work before restoring.',409);
          const replacement = restoreDocument(body.document);
          replacement.dailyTokenBudget = tokenBudget(replacement.dailyTokenBudget);
          replacement.routing.baseUrl = normalizeBaseUrl(replacement.routing.baseUrl);
          if (routeLock) Object.assign(replacement.routing,{provider:routeLock.provider,baseUrl:routeLock.baseUrl,defaultModel:routeLock.model});
          const backupPath = path.join(dataDir,'before-restore-'+randomUUID()+'.json');
          writeFileSync(backupPath,JSON.stringify(backupDocument(state,redact)),{mode:0o600,flag:'wx'});
          // Preserve the state identity captured by the delivery manager.
          const previous = structuredClone(state);
          try {
            for (const key of Object.keys(state)) delete state[key];
            Object.assign(state,replacement);
            persist();
          } catch (error) {
            for (const key of Object.keys(state)) delete state[key];
            Object.assign(state,previous);
            throw error;
          }
          const retainedEndpoints = new Set([state.routing.baseUrl,...state.integrations.map(p=>p.baseUrl)]);
          for (const endpoint of routingKeys.keys()) if (!retainedEndpoints.has(endpoint)) routingKeys.delete(endpoint);
          change(); return json({ok:true,backupPath});
        }
        if (parts[1] === 'adapters' && parts[2] && parts[3] === 'update') {
          if (routeLock) throw fail('Custom agents are disabled in OmniRoute-only mode',409);
          const agent = getAgent(parts[2]); if (agent.kind !== 'custom') throw fail('Only custom agents can be configured here.');
          const adapter = adapterSettings(body); Object.assign(agent,{adapter,name:adapter.name,description:adapter.description});
          event(`Updated custom agent: ${agent.name}. Existing tasks retain their executable configuration.`); change(); return json(agent);
        }
        if (route === '/api/tasks/preview') {
          const task = prepareTask({ ...body, runNow: false });
          task.memorySnapshot = task.omitProjectMemory || native(getAgent(task.agentId).kind) ? '' : getProject(task.projectId).memory;
          task.parentReportSnapshot = parentReport(task.parentId);
          return json(promptPreview(task));
        }
        if (route === '/api/desktop/keychain') {
          const presented = Buffer.from(req.headers['x-ultharness-desktop'] || '');
          const expected = Buffer.from(desktopToken);
          if (!expected.length || presented.length !== expected.length || !timingSafeEqual(presented, expected)) throw fail('Desktop authorization required', 403);
          const endpoint = normalizeBaseUrl(body.endpoint);
          if (routeLock ? endpoint !== routeLock.baseUrl : endpoint !== state.routing.baseUrl && !state.integrations.some(p=>p.baseUrl === endpoint)) throw fail('Gateway is no longer configured',404);
          if (body.key === null) routingKeys.delete(endpoint);
          else {
            if (typeof body.key !== 'string' || !body.key.trim() || body.key.length > 4096 || /[\r\n]/.test(body.key)) throw fail('Invalid API key');
            routingKeys.set(endpoint,body.key.trim());
            redactions.add(body.key.trim());
          }
          change();
          return json({ok:true});
        }
        if (route === '/api/adapters') {
          if (routeLock) throw fail('Custom agents are disabled in OmniRoute-only mode',409);
          if (state.agents.filter(a=>a.kind === 'custom').length >= 30) throw fail('Save at most 30 custom agents.');
          const adapter = adapterSettings(body);
          const agent = {id:id('agent'),name:adapter.name,kind:'custom',role:'Custom CLI agent',description:adapter.description || 'Locally configured executable; uses its own account and permissions.',color:'blue',enabled:true,adapter};
          state.agents.push(agent); event(`Added custom agent: ${agent.name}`); change(); return json(agent,201);
        }
        if (route === '/api/integrations/import') {
          if (routeLock) throw fail('Saved gateway changes are disabled in OmniRoute-only mode',409);
          const entries = Array.isArray(body.connections) ? body.connections : [body.connection];
          if (!entries.length || entries.length > 20 || state.integrations.length + entries.length > 40) throw fail('Import 1–20 connections, up to 40 total.');
          if (entries.some(entry => entry && Object.hasOwn(entry,'apiKey'))) throw fail('Import connection metadata only. Add API keys separately in the connection form.');
          const settings = entries.map(integrationSettings);
          const profiles = settings.map(p=>({...p,id:id('gateway'),models:[],status:'unchecked',createdAt:stamp()}));
          state.integrations.push(...profiles); change(); return json(profiles,201);
        }
        if (route === '/api/integrations' || (parts[1] === 'integrations' && parts[2])) {
          if (routeLock) throw fail('Saved gateway changes are disabled in OmniRoute-only mode',409);
          const profile = parts[2] ? state.integrations.find(p=>p.id === parts[2]) : null;
          if (parts[2] && !profile) throw fail('Saved connection not found',404);
          if (parts[3] === 'delete') { state.integrations = state.integrations.filter(p=>p.id !== profile.id); change(); return json({ok:true}); }
          if (parts[3] === 'test') {
            const target = profile.baseUrl;
            try {
              const freeOnly = profile.preset==='openrouter-free';
              const models = await discoverModels(target,freeOnly?'':keyFor(profile),freeOnly);
              if (!state.integrations.includes(profile) || profile.baseUrl !== target || (profile.preset==='openrouter-free')!==freeOnly) throw fail('Connection changed during discovery. Test again.',409);
              Object.assign(profile,{models,status:'connected',checkedAt:stamp(),error:null});
            } catch(error) { if (state.integrations.includes(profile)) Object.assign(profile,{status:'error',checkedAt:stamp(),error:redact(error.message)}); change(); throw error; }
            change(); return json({...profile,keyConfigured:!!keyFor(profile)});
          }
          if (parts[2] && parts[3] !== 'update') throw fail('Unknown connection action',404);
          if (!profile && state.integrations.length >= 40) throw fail('Save at most 40 connections.');
          const settings = integrationSettings({...profile,...body});
          const saved = profile || {id:id('gateway'),createdAt:stamp()};
          const changed = saved.preset !== settings.preset || saved.baseUrl !== settings.baseUrl || saved.provider !== settings.provider;
          Object.assign(saved,settings,changed ? {models:[],status:'unchecked',error:null,checkedAt:null}:{});
          if (body.apiKey?.trim()) { routingKeys.set(saved.baseUrl,body.apiKey.trim()); redactions.add(body.apiKey.trim()); }
          if (body.clearKey === true) routingKeys.delete(saved.baseUrl);
          if (saved.credentialEnv && process.env[saved.credentialEnv]) redactions.add(process.env[saved.credentialEnv]);
          if (!profile) state.integrations.push(saved);
          event(`Saved gateway connection: ${saved.name}`); change(); return json({...saved,keyConfigured:!!keyFor(saved)},profile ? 200:201);
        }
        if (route === '/api/routing') {
          const baseUrl = normalizeBaseUrl(body.baseUrl || state.routing.baseUrl);
          const defaultModel = modelId(body.defaultModel ?? state.routing.defaultModel);
          if (body.apiKey !== undefined && (typeof body.apiKey !== 'string' || body.apiKey.length > 4096 || /[\r\n]/.test(body.apiKey))) throw fail('Invalid gateway API key');
          const provider = body.provider || (baseUrl === state.routing.baseUrl ? state.routing.provider : null) || (new URL(baseUrl).hostname === 'openrouter.ai' ? 'openrouter' : 'omniroute');
          assertAllowedRoute({ provider, baseUrl, model: defaultModel });
          if (!['omniroute', 'openrouter', 'compatible'].includes(provider)) throw fail('Choose OmniRoute or OpenRouter');
          const changedEndpoint = baseUrl !== state.routing.baseUrl || provider !== state.routing.provider;
          if (body.apiKey?.trim()) { routingKeys.set(baseUrl, body.apiKey.trim()); redactions.add(body.apiKey.trim()); }
          if (body.clearKey === true) routingKeys.delete(baseUrl);
          state.routing = { ...state.routing, provider, baseUrl, defaultModel, ...(changedEndpoint ? { models: [], checkedAt: null, status: 'unchecked', error: null } : {}) };
          event('Model gateway connection settings updated'); change(); return json(routingSnapshot());
        }
        if (route === '/api/routing/test') {
          const target = state.routing.baseUrl;
          try {
            const models = await discoverModels(target, routingKeys.get(target));
            if (target !== state.routing.baseUrl) throw fail('Connection settings changed during the test. Test the new endpoint.', 409);
            state.routing.models = models; state.routing.checkedAt = stamp(); state.routing.status = 'connected'; state.routing.error = null;
            event(`Model gateway connected: ${models.length} models discovered`); change(); return json(routingSnapshot());
          } catch (err) {
            if (target === state.routing.baseUrl) { state.routing.status = 'error'; state.routing.error = err.message; state.routing.checkedAt = stamp(); change(); }
            throw fail(err.message, err.status || 502);
          }
        }
        if (route === '/api/connections') {
          const connection = { ...connectionSettings(body), id: id('connection'), enabled: true, createdAt: stamp() };
          if (body.kind === 'openclaw' && body.apiKey) {
            if (typeof body.apiKey !== 'string' || body.apiKey.length > 4096 || /[\r\n]/.test(body.apiKey)) throw fail('Invalid OpenClaw gateway token');
            openClawKeys.set(connection.args[1], body.apiKey.trim()); redactions.add(body.apiKey.trim());
          }
          state.connections.unshift(connection); event(`Connection saved: ${connection.name}`); change(); return json(connection, 201);
        }
        if (parts[1] === 'connections' && parts[2] && ['toggle', 'delete'].includes(parts[3])) {
          const connection = state.connections.find(c => c.id === parts[2]); if (!connection) throw fail('Connection not found', 404);
          if (parts[3] === 'delete') state.connections = state.connections.filter(c => c.id !== connection.id);
          else connection.enabled = !connection.enabled;
          event(`Connection ${parts[3] === 'delete' ? 'removed' : connection.enabled ? 'enabled' : 'disabled'}: ${connection.name}`); change(); return json({ ok: true });
        }
        if (parts[1] === 'checkpoints' && parts[2] && ['restore','keep'].includes(parts[3])) {
          const checkpoint = state.checkpoints.find(c => c.id === parts[2]);
          if (!checkpoint) throw fail('Checkpoint not found', 404);
          const project = getProject(checkpoint.projectId);
          if (state.tasks.some(t => sameProjectFolder(project, t.projectId) && (active.has(t.id) || ['ready', 'approval'].includes(t.status))) || state.deliveries.some(d => sameProjectFolder(project, d.projectId) && ['planning','building','checking','reviewing'].includes(d.status))) throw fail('Stop active work and cancel queued runs in this project before restoring.', 409);
          if (parts[3] === 'keep') {
            if (checkpointDiff(project.path, checkpoint).currentTree !== body.currentTree) throw fail('The project changed during review. Reopen the diff.',409);
            checkpoint.review = { tree: body.currentTree, at: stamp() };
            event(`Kept changes since checkpoint: ${checkpoint.label}`); change(); return json({ok:true});
          }
          const backup = restoreCheckpoint(project.path, checkpoint, body.currentTree);
          state.checkpoints.unshift({ ...backup, projectId: project.id });
          for (const d of state.deliveries.filter(d => sameProjectFolder(project, d.projectId) && ['awaiting_acceptance', 'accepted'].includes(d.status))) { d.status = 'blocked'; d.error = 'Project restored from a checkpoint. Run verification again before acceptance.'; d.acceptedAt = null; }
          event(`Restored checkpoint: ${checkpoint.label}`); change(); return json({ ok: true });
        }
        if (parts[1] === 'projects' && parts[2] && parts[3] === 'checkpoint') {
          const project = getProject(parts[2]);
          if (state.tasks.some(t => sameProjectFolder(project, t.projectId) && active.has(t.id))) throw fail('Wait for active work to stop before saving a checkpoint.', 409);
          const checkpoint = { ...createCheckpoint(project.path, clean(body.label, 120) || 'Manual checkpoint'), projectId: project.id };
          state.checkpoints.unshift(checkpoint); change(); return json(checkpoint, 201);
        }
        if (route === '/api/missions') { const delivery = deliveries.mission(body); pump(); return json(delivery, 201); }
        if (route === '/api/deliveries') return json(deliveries.create(body), 201);
        if (parts[1] === 'deliveries' && parts[2]) {
          const delivery = deliveries.find(parts[2]);
          let result;
          if (parts[3] === 'budget') {
            if (!['draft','blocked','paused'].includes(delivery.status) || delivery.taskIds.some(id=>active.has(id))) throw fail('Stop the mission before changing its budget',409);
            delivery.tokenBudget = tokenBudget(body.tokenBudget); delivery.approval = null; delivery.updatedAt = stamp(); change(); return json(delivery);
          }
          if (parts[3] === 'approve') result = deliveries.approve(delivery);
          else if (parts[3] === 'pause') result = deliveries.pause(delivery);
          else if (parts[3] === 'accept') result = deliveries.accept(delivery);
          else if (parts[3] === 'reject') result = deliveries.reject(delivery, body.feedback);
          else throw fail('Unknown delivery action', 404);
          pump(); return json(result);
        }
        if (route === '/api/tasks') { const task = createTask(body); if (body.runNow) requestRun(task); return json(task, 201); }
        if (route === '/api/workflows') return json(createWorkflow(body), 201);
        if (parts[1] === 'workflows' && parts[2] && parts[3] === 'toggle') {
          const workflow = state.workflows.find(w => w.id === parts[2]); if (!workflow) throw fail('Workflow not found', 404);
          workflow.enabled = !workflow.enabled; workflow.error = null;
          event(`Workflow ${workflow.enabled ? 'resumed' : 'paused'}: ${workflow.title}`); change(); pump(); return json(workflow);
        }
        if (parts[1] === 'tasks' && parts[2]) {
          const task = getTask(parts[2]); const action = parts[3];
          if (task.deliveryId && ['run', 'approve', 'reject', 'requirements'].includes(action)) throw fail('This task is managed by its client delivery. Use delivery controls.', 409);
          if (action === 'worktree-apply') {
            const project = reviewableWorktree(task);
            if (task.appliedAt) throw fail('The isolated changes have already been applied.',409);
            ensureMainIdle(project);
            if (task.comparisonId && state.tasks.some(t=>t.comparisonId === task.comparisonId && t.appliedAt)) throw fail('A candidate from this comparison was already applied.',409);
            task.appliedTree = applyIsolated(project.path,dataDir,task,body,()=>{
              const checkpoint = {...createCheckpoint(project.path,'Before applying '+task.title),projectId:project.id};
              state.checkpoints.unshift(checkpoint); change();
            });
            task.appliedAt = stamp(); event('Applied isolated changes: '+task.title,task.id,'success'); change(); return json(task);
          }
          if (action === 'worktree-verify') {
            const project = reviewableWorktree(task);
            const script = verificationScript(body.script);
            const check = prepareTask({title:'Verify '+task.title,agentId:'agent_verify',projectId:project.id},true);
            check.verificationFor = task.id; check.checks = [{kind:'npm',script}]; check.status = 'ready';
            insertTask(check); change(); pump(); return json(check,201);
          }
          if (action === 'run') return json(requestRun(task));
          if (action === 'budget') {
            if (active.has(task.id) || !['queued', 'done', 'failed', 'cancelled'].includes(task.status)) throw fail('Change the budget before submitting this task', 409);
            task.tokenBudget = tokenBudget(body.tokenBudget);
            task.updatedAt = stamp(); change(); return json(task);
          }
          if (action === 'requirements') {
            if (active.has(task.id) || !['queued', 'done', 'failed', 'cancelled'].includes(task.status)) throw fail('Change run requirements before submitting the task', 409);
            if (getAgent(task.agentId).kind === 'custom' && task.adapterSnapshot?.output !== 'jsonl' && body.requireTools) throw fail('Plain text adapters cannot record tool activity.');
            if (typeof body.requireTools !== 'boolean') throw fail('Tool activity requirement must be true or false');
            task.requireTools = task.intent !== 'ask' && !native(getAgent(task.agentId).kind) && body.requireTools;
            task.updatedAt = stamp(); event(`Tool activity ${task.requireTools ? 'required' : 'optional'} for the next run: ${task.title}`, task.id); change(); return json(task);
          }
          if (action === 'priority') {
            if (terminal(task.status)) throw fail('Change priority before the task finishes', 409);
            if (!['low', 'normal', 'high'].includes(body.priority)) throw fail('Choose low, normal, or high priority');
            task.priority = body.priority; task.updatedAt = stamp();
            event(`Priority changed to ${task.priority}: ${task.title}`, task.id); change(); pump(); return json(task);
          }
          if (action === 'approve') {
            if (task.status !== 'approval') throw fail('This task is not awaiting approval', 409);
            task.approval.decidedAt = stamp(); task.approval.decision = 'approved'; task.status = 'ready'; task.updatedAt = stamp();
            event(`You approved ${getAgent(task.agentId).name} to run “${task.title}”`, task.id); change(); pump(); return json(task);
          }
          if (action === 'reject') {
            if (task.status !== 'approval') throw fail('This task is not awaiting approval', 409);
            task.approval.decidedAt = stamp(); task.approval.decision = 'rejected'; task.status = 'cancelled'; task.updatedAt = stamp();
            event(`You declined “${task.title}”`, task.id); change(); return json(task);
          }
          if (action === 'cancel') {
            if (terminal(task.status)) throw fail('This task has already finished', 409);
            task.status = 'cancelled'; task.updatedAt = stamp();
            const child = active.get(task.id)?.child;
            stopProcess(child);
            // Keep the lock until an external process actually exits.
            if (!child) active.delete(task.id);
            event(`You cancelled “${task.title}”`, task.id); change(); pump(); return json(task);
          }
          if (action === 'comment') {
            const text = clean(body.text, 5000); if (!text) throw fail('Write a comment first');
            task.comments.push({ id: id('comment'), text, at: stamp(), author: 'You' }); task.updatedAt = stamp();
            event(`You added a note to “${task.title}”`, task.id); change(); return json(task);
          }
        }
        if (route === '/api/projects') {
          const name = clean(body.name, 80); if (!name) throw fail('Give this project a name');
          const project = { id: id('project'), name, path: resolveDirectory(body.path), description: clean(body.description, 500), memory: clean(body.memory, 4000), defaults: projectDefaults(body), createdAt: stamp() };
          state.projects.push(project); event(`Project connected: ${name}`); change(); return json(project, 201);
        }
        if (parts[1] === 'projects' && parts[2] && parts[3] === 'update') {
          const project = getProject(parts[2]);
          const name = clean(body.name ?? project.name, 80); if (!name) throw fail('Give this project a name');
          const folder = resolveDirectory(body.path ?? project.path);
          const moved = folder !== project.path;
          if (moved && state.deliveries.some(d => d.projectId === project.id && ['planning', 'building', 'checking', 'reviewing', 'awaiting_acceptance'].includes(d.status))) throw fail('Finish or stop this delivery, or request changes, before changing its folder', 409);
          if (moved && [...active.keys()].some(taskId => getTask(taskId).projectId === project.id)) throw fail('Wait for this project’s active tasks to finish before changing its folder', 409);
          Object.assign(project, { name, path: folder, description: clean(body.description ?? project.description, 500), memory: clean(body.memory ?? project.memory, 4000), defaults: projectDefaults(body, project.defaults) });
          if (moved) for (const task of state.tasks.filter(t => t.projectId === project.id && ['approval', 'ready'].includes(t.status))) {
            task.status = 'queued'; task.approval = null; task.routeSnapshot = null; if (!task.worktree) delete task.workspaceBase; task.updatedAt = stamp();
            event('Project folder changed. Submit this task again to review its new location.', task.id, 'warning');
          }
          event(`Project updated: ${name}`); change(); return json(project);
        }
        if (parts[1] === 'agents' && parts[2] && parts[3] === 'toggle') {
          const agent = getAgent(parts[2]); agent.enabled = !agent.enabled;
          event(`${agent.name} ${agent.enabled ? 'resumed' : 'paused for new work'}`); change(); pump(); return json(agent);
        }
        if (route === '/api/routines') {
          const settings = routineSettings(body);
          const routine = { ...settings, id: id('routine'),
            enabled: body.enabled !== false, createdAt: stamp(), lastRunAt: null, nextRunAt: new Date(Date.now() + settings.intervalMinutes * 60000).toISOString() };
          state.routines.unshift(routine); event(`Routine created: ${routine.title}`); change(); return json(routine, 201);
        }
        if (parts[1] === 'routines' && parts[2]) {
          const routine = state.routines.find(r => r.id === parts[2]); if (!routine) throw fail('Routine not found', 404);
          if (parts[3] === 'update') {
            const settings = routineSettings({ ...routine, route: routine.routing?.integrationId ? `profile:${routine.routing.integrationId}` : routine.routing?.provider || 'direct', model: routine.routing?.model, ...body });
            const changedInterval = settings.intervalMinutes !== routine.intervalMinutes;
            Object.assign(routine, settings);
            if (changedInterval) routine.nextRunAt = new Date(Date.now() + routine.intervalMinutes * 60000).toISOString();
            event(`Routine updated: ${routine.title}`); change(); return json(routine);
          }
          if (parts[3] === 'run') return json(runRoutine(routine), 201);
          if (parts[3] === 'toggle') { routine.enabled = !routine.enabled; if (routine.enabled) routine.nextRunAt = new Date(Date.now() + routine.intervalMinutes * 60000).toISOString(); event(`Routine ${routine.enabled ? 'resumed' : 'paused'}: ${routine.title}`); change(); return json(routine); }
        }
        throw fail('Unknown action', 404);
      }
      if (req.method !== 'GET') throw fail('Not found', 404);
      const asset = { '/editor.js':['editor.js','text/javascript'], '/editor.css':['editor.css','text/css'], '/gateway.js':['gateway.js','text/javascript'], '/gateway.css':['gateway.css','text/css'], '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/workspace.css': ['workspace.css', 'text/css'] }[route];
      if (!asset) throw fail('Not found', 404);
      res.writeHead(200, { 'Content-Type': `${asset[1]}; charset=utf-8`, 'Cache-Control': 'no-cache' }); const resource = readFileSync(path.join(HERE, 'public', asset[0]));
      res.end(route === '/' ? resource.toString().replace('EDITOR_STYLE_NONCE',styleNonce) : resource);
    } catch (err) { if (!res.headersSent) json({ error: err.message }, err.status || 500); else res.end(); }
  });
  async function close() {
    closing = true; clearInterval(timer); clearInterval(heartbeat);
    for (const [taskId, value] of active) { stopProcess(value.child); const task = getTask(taskId); if (!terminal(task.status)) { task.status = 'failed'; task.interruptedAt = stamp(); task.error = 'Server stopped during this run. Review logs and run again.'; } }
    terminalPool.close();
    languagePool.close();
    localDownloads.close();
    await gateway.close();
    await Promise.allSettled([...previews.values()].map(async preview => (await preview).close()));
    persist(); for (const client of clients) client.end(); clients.clear();
    await new Promise(resolve => server.close(resolve)); db.close();
  }
  return { server, close, tick };
}

export function commandArgs(kind, mode, route, connections = []) {
  if (kind === 'antigravity') return antigravityArgs(mode, connections);
  if (kind === 'codex') {
    const routed = ['omniroute', 'openrouter', 'compatible'].includes(route?.provider);
    const provider = route?.provider === 'openrouter' ? 'openrouter' : route?.provider === 'compatible' ? 'compatible' : 'omniroute';
    const extra = routed ? ['--model', route.model, '-c', `model_provider="ultharness_${provider}"`,
      '-c', `model_providers.ultharness_${provider}.name="${provider}"`, '-c', `model_providers.ultharness_${provider}.base_url=${JSON.stringify(normalizeBaseUrl(route.baseUrl))}`,
      '-c', `model_providers.ultharness_${provider}.env_key="ULTHARNESS_${provider.toUpperCase()}_KEY"`, '-c', `model_providers.ultharness_${provider}.requires_openai_auth=false`,
      '-c', `model_providers.ultharness_${provider}.wire_api="responses"`] : [];
    // This installed local model rejects the thinking defaults inherited from Codex.
    if (route?.provider === 'omniroute' && ['ollama-local/llama3.2:3b', 'ultharness-free'].includes(route.model)) extra.push(
      '-c', 'model_reasoning_effort="none"', '-c', 'model_reasoning_summary="none"'
    );
    return ['exec', '--json', '--color', 'never', '--sandbox', mode === 'edit' ? 'workspace-write' : 'read-only', '-c', 'approval_policy="never"', '--skip-git-repo-check', ...extra, ...connectionArgs(kind, connections), '-'];
  }
  // Claude receives a fixed file-tool allowlist; shell execution is deliberately unavailable.
  const mcpTools = connections.filter(c => c.kind === 'mcp').flatMap(c => c.tools.map(tool => `mcp__uh_${c.id.replace(/[^a-zA-Z0-9_]/g, '_')}__${tool}`));
  const tools = mode === 'edit' ? 'Read,Glob,Grep,Edit,Write' : 'Read,Glob,Grep';
  return ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', mode === 'edit' ? 'acceptEdits' : 'default', '--tools', tools, '--allowedTools', [tools, ...mcpTools].join(','), ...connectionArgs(kind, connections), ...(route?.provider === 'omniroute' ? ['--model', route.model] : [])];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createApp();
  const port = Number(process.env.PORT || 4310);
  app.server.on('error', err => { console.error(err.message); process.exit(1); });
  app.server.listen(port, '127.0.0.1', () => console.log(`Ultharness is running at http://127.0.0.1:${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.close().then(() => process.exit(0)));
}

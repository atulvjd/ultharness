const invalid = message => Object.assign(new Error(message), {status:400});
const collections = ['projects','agents','tasks','routines','artifacts','events','workflows','integrations','connections','deliveries','checkpoints','workflowTemplates','comparisons'];
const object = value => value && typeof value === 'object' && !Array.isArray(value);
export function backupDocument(state, redact) {
  const copy = structuredClone(state);
  // Session and Keychain keys are never saved to the state. Redact known secrets
  // from reports as well, since an agent may have echoed them.
  return { format:'ultharness-workspace', version:1, exportedAt:new Date().toISOString(),
    state:JSON.parse(JSON.stringify(copy,(_key,value)=>typeof value === 'string' ? redact(value) : value)) };
}
export function restoreDocument(document) {
  if (document?.format !== 'ultharness-workspace' || document.version !== 1 || !object(document.state)) throw invalid('Choose an Ultharness workspace backup (version 1).');
  const state = structuredClone(document.state);
  for (const name of collections) {
    if (!Array.isArray(state[name]) || state[name].length > 100000 || state[name].some(item=>!object(item) || typeof item.id !== 'string' || !item.id)) throw invalid('Invalid backup collection: '+name);
    if (new Set(state[name].map(item=>item.id)).size !== state[name].length) throw invalid('Duplicate records in '+name);
  }
  const projects = new Set(state.projects.map(p=>p.id));
  const agents = new Set(state.agents.map(a=>a.id));
  const tasks = new Set(state.tasks.map(t=>t.id));
  if (!['agent_scout','agent_pulse','agent_codex','agent_claude','agent_verify'].every(id=>agents.has(id))) throw invalid('Backup is missing built-in agents.');
  if (!state.projects.length || !state.agents.length || !object(state.routing) || !Number.isSafeInteger(state.counter) || state.counter < 0) throw invalid('Backup is missing workspace settings.');
  for (const p of state.projects) if (typeof p.path !== 'string' || typeof p.name !== 'string') throw invalid('Invalid project record.');
  for (const a of state.agents) if (!['workspace','health','verification','codex','claude','antigravity','custom'].includes(a.kind) || (a.kind === 'custom' && !object(a.adapter))) throw invalid('Invalid agent record.');
  for (const t of state.tasks) {
    if (!projects.has(t.projectId) || !agents.has(t.agentId) || !Array.isArray(t.logs) || !Array.isArray(t.comments) || (t.parentId && !tasks.has(t.parentId)) || (t.dependsOnId && !tasks.has(t.dependsOnId))) throw invalid('Invalid task reference.');
    if (['running','ready','approval'].includes(t.status)) { t.status = 'failed'; t.error = 'Restored from backup. Review and submit a fresh attempt.'; }
    t.approval = null;
    t.checkpointId = null;
    if (t.worktree) { t.worktree = null; t.workspaceUnavailable = true; }
    delete t.workspaceBase;
  }
  for (const w of state.workflows) {
    if (!Array.isArray(w.taskIds) || w.taskIds.some(id=>!tasks.has(id))) throw invalid('Invalid workflow task reference.');
    w.enabled = false;
  }
  for (const d of state.deliveries) {
    if (!projects.has(d.projectId) || !agents.has(d.builderId) || !agents.has(d.reviewerId) || !Array.isArray(d.taskIds) || d.taskIds.some(id=>!tasks.has(id))) throw invalid('Invalid delivery reference.');
    if (['planning','building','checking','reviewing','awaiting_acceptance'].includes(d.status)) { d.status = 'blocked'; d.error = 'Restored from backup. Review the scope before starting a new cycle.'; }
    d.approval = null; d.checkpointId = null;
  }
  for (const r of state.routines) { if (!projects.has(r.projectId) || !agents.has(r.agentId)) throw invalid('Invalid routine reference.'); r.enabled = false; }
  for (const t of state.workflowTemplates) if (typeof t.title !== 'string' || !Array.isArray(t.steps) || t.steps.length < 2 || t.steps.length > 8) throw invalid('Invalid workflow template.');
  for (const c of state.comparisons) if (!Array.isArray(c.taskIds) || c.taskIds.some(id=>!tasks.has(id))) throw invalid('Invalid comparison reference.');
  // Git object IDs and worktree files are machine-local; keep the historical reports.
  state.checkpoints = [];
  state.counter = state.tasks.reduce((max,t)=>Math.max(max,Number(t.number)||0),state.counter);
  return state;
}

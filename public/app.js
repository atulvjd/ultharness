import { gatewayUI } from './gateway.js';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const glyphs = {
  expand:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  shrink:'M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5',
  usage:'M4 19V9 M10 19V4 M16 19v-7 M22 19V7',
  boxes:'M12 3l9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  connections:'M6 14l-3 3 4 4 3-3 M14 6l3-3 4 4-3 3 M8 16l8-8 M3 3l3 3 M18 18l3 3',
  workflow:'M3 3h7v7H3z M14 14h7v7h-7z M10 6.5h5a3 3 0 0 1 3 3V14 M6 14v4h4',
  history:'M3 12a9 9 0 1 0 2-5.7L3 9 M3 4v5h5 M12 7v5l3 2',
  collapse:'M7 9l5-5 5 5 M7 15l5 5 5-5',
  downCaret:'M6 9l6 6 6-6',
  problem:'M12 8v5 M12 16h.01 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  newFile:'M14 2H5v20h14V7z M14 2v5h5 M9 14h6 M12 11v6',
  save:'M5 3h12l4 4v14H3V3z M7 3v6h9V3 M7 21v-8h10v8',
  wrap:'M3 6h18M3 12h14a3 3 0 0 1 0 6h-6m3-3-3 3 3 3 M3 18h3',
  sidebar:'M3 4h18v16H3z M9 4v16', split:'M3 4h18v16H3z M12 4v16',
  command:'M9 9H6a3 3 0 1 1 3-3v12a3 3 0 1 1-3-3h12a3 3 0 1 1-3 3V6a3 3 0 1 1 3 3H9z',
  bug:'M7 9h10v6a5 5 0 0 1-10 0z M9 9V7a3 3 0 1 1 6 0v2 M9 5L7 3 M15 5l2-2 M4 7l3 3 M20 7l-3 3 M3 13h4 M17 13h4 M4 20l4-3 M20 20l-4-3 M12 14v6',
  git:'M6 8v8 M6 16c0-6 12-1 12-8 M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  list:'M4 6h1 M4 12h1 M4 18h1 M9 6h11 M9 12h11 M9 18h11',
  newFolder:'M3 5h7l2 2h9v13H3z M12 10v7 M8.5 13.5h7',
  diff:'M4 3h16v18H4z M8 8h8 M12 5v6 M8 16h8', clear:'M3 6h18 M3 12h13 M3 18h8',
  stop:'M5 5h14v14H5z',trash:'M3 6h18 M6 6l1 15h10l1-15 M9 6V3h6v3 M10 10v7 M14 10v7',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  spark: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
  branch: 'M6 3v12a4 4 0 0 0 4 4h4 M6 9h8a4 4 0 0 0 4-4 M9 3a3 3 0 1 1-6 0 M21 3a3 3 0 1 1-6 0 M21 19a3 3 0 1 1-6 0',
  database: 'M20 6c0 2-3.6 3-8 3S4 8 4 6s3.6-3 8-3 8 1 8 3z M4 6v12c0 2 3.6 3 8 3s8-1 8-3V6 M4 12c0 2 3.6 3 8 3s8-1 8-3',
  design: 'M8 3h8v6H8z M8 9h8v6H8z M8 15h4v6H8z M12 9h7v6h-7',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c5 5 5 13 0 18 M12 3c-5 5-5 13 0 18',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tasks: 'M9 6h12 M9 12h12 M9 18h12 M3 6l1 1 2-2 M3 12l1 1 2-2 M3 18l1 1 2-2',
  team: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  routine: 'M20 7v5h-5 M4 17v-5h5 M5.3 7a7.5 7.5 0 0 1 12.4-2L20 8 M4 16l2.3 3A7.5 7.5 0 0 0 18.7 17',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h5',
  activity: 'M2 12h4l3-8 5 16 3-8h5',
  folder: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  plus: 'M12 5v14 M5 12h14', arrow: 'M5 12h14 M13 6l6 6-6 6',
  search: 'M21 21l-5-5 M18 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  close: 'M6 6l12 12 M6 18L18 6', play: 'M8 4l13 8-13 8z',
  check: 'M5 12l4 4L19 6', clock: 'M12 8v4l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  terminal: 'M4 6l6 6-6 6 M12 18h8', down: 'M12 3v12 M6 9l6 6 6-6 M4 17v4h16v-4',
  shield: 'M12 2l9 4v6c0 5-9 10-9 10S3 17 3 12V6z M8 12l3 3 5-6',
  chevron: 'M9 5l7 7-7 7', pause: 'M8 5v14 M16 5v14', link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  monitor: 'M3 3h18v14H3z M8 21h8 M12 17v4', code: 'M8 5l-7 7 7 7 M16 5l7 7-7 7 M14 3l-4 18'
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[name] || glyphs.grid}"/></svg>`;
let state;
let view = location.hash.slice(1) || 'overview';
let lane = 'all';
let query = '';
let modalTaskId = null;
let detailTab = 'activity';
let connected = true;
let refreshTimer;
let modelQuery = '';
let providerFilter = '';
let deliveryFilter = 'all';
let liveDeliveryId = sessionStorage.getItem('uh-live-delivery') || '';
let mobileMenuOpen = false;
let missionDraft = '';
let composerIntent = 'ask';
const compactNavigation = window.matchMedia('(max-width: 860px)');
compactNavigation.addEventListener('change', () => { mobileMenuOpen = false; if (state) render(); });
const nav = [['overview', 'grid', 'Overview'], ['live', 'activity', 'Live workspace'], ['deliveries', 'shield', 'Client deliveries'], ['tasks', 'tasks', 'Tasks'], ['workflows', 'workflow', 'Workflows'], ['team', 'team', 'Team'], ['routines', 'routine', 'Routines'], ['artifacts', 'file', 'Artifacts'], ['activity', 'history', 'Activity'], ['usage', 'usage', 'Token usage'], ['projects', 'folder', 'Projects'], ['connections', 'connections', 'Connections'], ['routing', 'code', 'Model routing'], ['integrations', 'boxes', 'Apps & gateways']];
if (!nav.some(([key]) => key === view)) view = 'overview';
const agent = id => state.agents.find(a => a.id === id);
const project = id => state.projects.find(p => p.id === id);
const taskName = t => `UH-${String(t.number).padStart(3, '0')}`;
const isNative = a => ['workspace', 'health', 'verification'].includes(a.kind);
const finished = t => ['done', 'failed', 'cancelled'].includes(t.status);
const date = value => value ? new Date(value).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const gateway = gatewayUI({getState:()=>state,e,icon,openDialog,closeDialog,api,toast,refresh,render,taskForm,navigate,date});
let editor, editingProject;
async function openEditor(id) {
  const p = project(id);
  if (!p?.available) return toast('Reconnect the project folder first.', true);
  const { createEditor } = await import('./editor.js');
  editor ??= createEditor({ e,icon,toast,taskForm,openDialog,closeDialog,getState:()=>state });
  if (view !== "projects") navigate("projects");
  editingProject = id;
  try { localStorage.setItem('last-editor-project',id); } catch {}
  render();
  window.scrollTo(0,0);
}
function ago(value) {
  const n = Math.max(0, (Date.now() - Date.parse(value)) / 1000);
  return n < 60 ? 'just now' : n < 3600 ? `${Math.floor(n / 60)}m ago` : n < 86400 ? `${Math.floor(n / 3600)}h ago` : `${Math.floor(n / 86400)}d ago`;
}
const statusLabels = { queued: 'Queued', approval: 'Needs approval', ready: 'Waiting for runner', running: 'Working', done: 'Done', failed: 'Failed', cancelled: 'Cancelled', blocked: 'Needs attention', paused: 'Paused' };
const badge = status => `<span class="badge ${e(status)}"><span class="dot"></span>${e(statusLabels[status] || status)}</span>`;
const avatar = (a, small = false) => `<span class="avatar ${e(a?.color || 'lime')} ${small ? 'small' : ''}">${a?.kind === 'codex' ? icon('code') : a?.kind === 'claude' ? '✳' : icon(a?.kind === 'health' ? 'activity' : 'search')}</span>`;
const empty = (title, description, action = '', symbol = 'tasks') => `<div class="empty"><div class="empty-symbol">${icon(symbol)}</div><h3>${e(title)}</h3><p>${e(description)}</p>${action}</div>`;
const button = (label, action, symbol = 'plus', cls = '') => `<button class="button ${cls}" data-action="${action}">${icon(symbol)}${label}</button>`;

async function api(endpoint, body) {
  const response = await fetch(`/api/${endpoint}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The request failed');
  return result;
}
function toast(message, error = false) {
  const el = $('#toast'); el.textContent = message; el.className = `visible ${error ? 'error' : ''}`;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.className = '', 4500);
}
async function refresh() {
  try { state = await api('state'); render(); if (modalTaskId) renderDetail(); }
  catch (err) { toast(err.message, true); }
}
function navigate(next) { mobileMenuOpen = false; view = next; query = ''; location.hash = next; render(); window.scrollTo(0, 0); }

function render() {
  window.ultharnessTaskStatuses = state?.tasks?.map(t=>({id:t.id,title:t.title,status:t.status})) || [];
  const editorFocus = editingProject && document.activeElement?.closest('#project-editor') ? document.activeElement : null;
  const filter = document.activeElement?.id === 'gw-search' ? document.activeElement : null;
  const mapScroll = $('.gw-map')?.scrollLeft;
  if (view !== 'projects') editingProject = null;
  const liveLog = $('.mission-log');
  const logPosition = liveLog ? { top: liveLog.scrollTop, follow: liveLog.scrollHeight - liveLog.scrollTop - liveLog.clientHeight < 60 } : null;
  const expandedDetails = $$('main details[data-preserve-key][open]').map(el => el.dataset.preserveKey);
  const routingFocus = document.activeElement?.closest('#routing-form') && document.activeElement?.tagName === 'INPUT' ? document.activeElement.name : null;
  const routingDraft = $('#routing-form') ? Object.fromEntries(new FormData($('#routing-form'))) : null;
  const approvals = state.tasks.filter(t => t.status === 'approval');
  const running = state.tasks.filter(t => t.status === 'running');
  const current = nav.find(n => n[0] === view) || nav[0];
  const searchFocused = document.activeElement?.id === 'search';
  const aimFocused = document.activeElement?.id === 'overview-aim';
  const aimSelection = aimFocused ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  $('#app').innerHTML = `<a class="skip-link" href="#main-content">Skip to content</a>
  ${sidebar()}
  <div class="shell"><header class="topbar"><div class="topbar-start"><button class="icon-button mobile-menu-toggle" data-action="toggle-menu" aria-label="${mobileMenuOpen ? 'Close navigation' : 'Open navigation'}" aria-expanded="${mobileMenuOpen}" aria-controls="workspace-navigation">${icon(mobileMenuOpen ? 'close' : 'menu')}</button><div class="breadcrumbs">Workspace ${icon('chevron')} <span>${current[2]}</span></div></div><div class="topbar-right"><button class="workspace-search" data-action="open-search" aria-label="Search workspace">${icon('search')}<span>Search workspace</span><kbd>⌘ K</kbd></button><span class="connection ${connected ? '' : 'offline'}"><span class="dot"></span>${connected ? 'Local server online' : 'Reconnecting…'}</span><button class="icon-button notification ${approvals.length ? 'has-notification' : ''}" data-action="approvals" aria-label="View approvals">${icon('bell')}${approvals.length ? `<b>${approvals.length}</b>` : ''}</button><span class="top-avatar" title="Workspace owner">Y</span></div></header>
  <main id="main-content" tabindex="-1"><div class="page-content" data-view="${e(view)}">${view === 'overview' ? overview(approvals, running) : view === 'live' ? livePage() : view === 'deliveries' ? deliveriesPage() : view === 'connections' ? connectionsPage() : view === 'tasks' ? tasksPage() : view === 'workflows' ? workflowsPage() : view === 'team' ? teamPage() : view === 'routines' ? routinesPage() : view === 'artifacts' ? artifactsPage() : view === 'activity' ? activityPage() : view === 'integrations' ? integrationsPage() : view === 'routing' ? routingPage() : view === 'usage' ? usagePage() : projectsPage()}</div><footer><span><span class="tiny-brand">uh</span> A little focus. A lot of possibility.</span><span><span class="dot"></span>LOCAL WORKSPACE <span class="mono">v${e(state.server.version)}</span></span></footer></main></div>`;
  if (editingProject) {
    const host=$('#project-editor');
    editor.mount(host,project(editingProject));
    // Move the original controls, preserving notifications and compact navigation.
    for (const selector of ['.mobile-menu-toggle','.notification','.connection'])
      host.querySelector('[data-slot="'+selector.slice(1)+'"]').replaceChildren($('.topbar '+selector));
  }
  if (editorFocus?.isConnected) editorFocus.focus({preventScroll:true});
  if (filter && $('#gw-search')) {
    $('#gw-search').focus({preventScroll:true});
    $('#gw-search').setSelectionRange(filter.selectionStart,filter.selectionEnd);
  }
  if (mapScroll && $('.gw-map')) $('.gw-map').scrollLeft = mapScroll;
  document.body.classList.toggle('menu-open', mobileMenuOpen);
  $('.sidebar').inert = compactNavigation.matches && !mobileMenuOpen;
  $('.shell').inert = compactNavigation.matches && mobileMenuOpen;
  if (aimFocused) { const field = $('#overview-aim'); field?.focus({ preventScroll: true }); if (field && aimSelection) field.setSelectionRange(...aimSelection); }
  if (searchFocused) { const field = $('#search'); field?.focus(); field?.setSelectionRange(query.length, query.length); }
  if (routingDraft && $('#routing-form')) {
    for (const [name, value] of Object.entries(routingDraft)) { const field = $('#routing-form').elements.namedItem(name); if (field) { if (field.type === 'checkbox') field.checked = value === 'on'; else field.value = value; } }
    if (routingFocus) $('#routing-form').elements.namedItem(routingFocus)?.focus();
  }
  for (const key of expandedDetails) $$('main details[data-preserve-key]').find(el => el.dataset.preserveKey === key)?.setAttribute('open', '');
  if (view === 'routing') filterModels();
  const updatedLog = $('.mission-log'); if (updatedLog) updatedLog.scrollTop = !logPosition || logPosition.follow ? updatedLog.scrollHeight : logPosition.top;
}

function sidebar() {
  const groups = [ ['WORKSPACE', ['overview', 'live', 'deliveries', 'tasks', 'workflows']], ['RESOURCES', ['team', 'projects', 'artifacts', 'usage']], ['SETUP & OPERATIONS', ['integrations', 'connections', 'routing', 'routines', 'activity']] ];
  const navCount = key => key === 'tasks' ? state.tasks.filter(t => !finished(t)).length : key === 'deliveries' ? state.deliveries.filter(d => !['accepted', 'draft'].includes(d.status)).length : 0;
  return `<aside class="sidebar ${mobileMenuOpen ? 'is-open' : ''}" id="workspace-navigation"><a class="brand" href="#overview" aria-label="Ultharness home"><span class="brand-mark">u<span>h</span></span><span class="brand-word">ultharness</span></a><button class="icon-button sidebar-close" data-action="toggle-menu" aria-label="Close navigation">${icon('close')}</button><div class="workspace-switch"><span class="workspace-icon">${icon('grid')}</span><div>Personal workspace<small><span class="dot"></span> Local environment</small></div></div><div class="sidebar-actions"><button class="button primary sidebar-create" title="Quick Ask" aria-label="Quick Ask" data-action="new-ask">${icon('spark')}Quick Ask</button><button class="button subtle sidebar-build" title="Build mission" aria-label="Build mission" data-action="new-mission">${icon('plus')}Build mission</button></div><nav aria-label="Main navigation">${groups.map(([title, keys]) => `<div class="nav-label">${title}</div>${keys.map(key => { const [, symbol, label] = nav.find(n => n[0] === key), count = navCount(key); return `<a href="#${key}" title="${e(label)}" class="nav-item ${view === key ? 'selected' : ''}" ${view === key ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span>${count ? `<span class="nav-count">${count}</span>` : ''}</a>`; }).join('')}`).join('')}</nav><div class="sidebar-bottom"><div class="local-note">${icon('shield')}<div>Made to stay local<small>Your work, on your machine.</small></div></div><div class="profile"><span class="profile-avatar">Y</span><div>Your workspace<small>Personal account</small></div><span class="profile-dot"></span></div></div></aside>${mobileMenuOpen ? '<button class="sidebar-backdrop" data-action="toggle-menu" aria-label="Close navigation"></button>' : ''}`;
}
function openSearch() {
  mobileMenuOpen = false; render();
  openDialog('Search workspace', `<div class="command-input">${icon('search')}<input id="command-search" type="search" placeholder="Find a page, task, or client delivery…" autocomplete="off" aria-label="Find pages, tasks and deliveries" autofocus><kbd>ESC</kbd></div><div id="command-results"></div><div class="command-footer">${icon('arrow')}Select a result to open it<span>↑ ↓ to navigate · Enter to open</span></div>`);
  $('dialog').classList.add('command-dialog'); renderSearch('');
}
function renderSearch(value) {
  const q = value.trim().toLowerCase();
  const pages = nav.filter(([, , label]) => label.toLowerCase().includes(q)).slice(0, q ? 6 : 5);
  const tasks = q ? state.tasks.filter(t => `${t.title} ${taskName(t)}`.toLowerCase().includes(q)).slice(0, 5) : [];
  const deliveries = q ? state.deliveries.filter(d => `${d.title} ${d.client}`.toLowerCase().includes(q)).slice(0, 5) : [];
  $('#command-results').innerHTML = `${pages.length ? `<div class="command-label">PAGES</div>${pages.map(([key, symbol, label]) => `<button class="command-result" data-action="search-navigate" data-view="${key}">${icon(symbol)}<span>${e(label)}</span>${icon('chevron')}</button>`).join('')}` : ''}${deliveries.length ? `<div class="command-label">CLIENT DELIVERIES</div>${deliveries.map(d => `<button class="command-result" data-action="open-delivery" data-id="${d.id}">${icon('shield')}<span>${e(d.title)}<small>${e(d.client || 'Client project')}</small></span>${deliveryBadge(d)}</button>`).join('')}` : ''}${tasks.length ? `<div class="command-label">TASKS</div>${tasks.map(t => `<button class="command-result" data-task="${t.id}">${icon('tasks')}<span>${e(t.title)}<small>${taskName(t)}</small></span>${badge(t.status)}</button>`).join('')}` : ''}${!pages.length && !tasks.length && !deliveries.length ? '<div class="command-empty">No matches. Try a page name, client, or task number.</div>' : ''}`;
}

function heading(eyebrow, title, description, actions = '') {
  return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${description}</p></div><div class="heading-actions">${actions}</div></div>`;
}
function missionBudgetField(d = {}) {
  return `<label>Shared mission token budget <span class="optional">optional</span><input name="tokenBudget" type="number" min="1000" max="100000000" step="1" value="${d.tokenBudget || ''}" placeholder="e.g. 200000"><small>Input + output across planning, building, reviews, repairs and recoveries. Blank means unlimited. Delayed or missing CLI reports can cause overshoot.</small></label>`;
}
function missionBudgetSummary(d) {
  const u = reportedUsage(state.tasks.filter(t=>t.deliveryId === d.id));
  return `<p class="route-form-help"><strong>Shared mission budget:</strong> ${(u.input+u.output).toLocaleString()} reported tokens used / ${d.tokenBudget ? d.tokenBudget.toLocaleString() : 'unlimited'}. ${u.reported}/${u.runs} runs reported. Cached input counts once; missing usage is unknown.</p>`;
}
function recoveryPanel() {
  const tasks = state.tasks.filter(t=>t.interruptedAt && t.status === 'failed' && !t.deliveryId);
  const missions = state.deliveries.filter(d=>d.status === 'blocked' && /restarted/i.test(d.error || ''));
  if (!tasks.length && !missions.length) return '';
  return `<section class="panel project-card"><h2>Recover interrupted work</h2><p>Saved logs, reports and project changes are retained. Review partial changes before retrying. A new attempt may repeat work and consume more tokens.</p>${tasks.map(t=>`<p><button class="text-button" data-task="${t.id}">${e(t.title)} · Review & retry</button></p>`).join('')}${missions.map(d=>`<p><button class="text-button" data-action="delivery-review-scope" data-id="${d.id}">${e(d.title)} · Review & restart mission</button></p>`).join('')}</section>`;
}
function projectShortcuts() {
  if (!state.server.desktop) return '';
  let last;
  try { last = localStorage.getItem('last-editor-project'); } catch {}
  const folders = state.projects.filter(p => p.available)
    .sort((a,b) => Number(b.id === last) - Number(a.id === last)).slice(0,3);
  return `<section class="project-shortcuts" aria-label="Open in editor">
    <div class="shortcut-head"><h2>Open in editor</h2><a href="#projects" class="text-link">All projects ${icon('chevron')}</a></div>
    <div class="shortcut-list">${folders.map(p => {
      const label = editor?.dirty(p.id) ? 'In progress' : p.id === last ? 'Last opened' : '';
      return `<button class="shortcut-folder" data-action="project-open" data-id="${e(p.id)}" title="${e(p.path)}">
        ${icon('folder')}<span><strong>${e(p.name)}</strong><small>${e(p.path)}</small></span>
        ${label ? `<em>${label}</em>` : ''}${icon('chevron')}</button>`;
    }).join('')}
    <button data-action="new-project" class="shortcut-add">${icon('plus')} Connect folder</button></div>
  </section>`;
}
function overview(approvals, running) {
  const deliveries = state.deliveries || [];
  const active = deliveries.filter(d => ['planning', 'building', 'checking', 'reviewing'].includes(d.status));
  const waiting = deliveries.filter(d => ['blocked', 'awaiting_acceptance'].includes(d.status));
  const accepted = deliveries.filter(d => d.status === 'accepted');
  const team = state.agents.filter(a => !a.internal);
  return `${heading('LOCAL WORKSPACE', 'Overview', '', button('New task', 'new-task', 'plus', 'subtle'))}
  ${projectShortcuts()}
  <div class="overview-bento">${missionLaunchPanel(team, running)}${completionTile()}</div>
  <div class="summary-grid">
    <div class="summary-card"><div class="summary-label"><span class="metric-number">01</span>Active deliveries <span class="stat-icon">${icon('folder')}</span></div><div class="summary-value">${active.length}<span>in progress</span></div><div class="summary-caption"><span class="dot lime-dot"></span>${deliveries.length} ${deliveries.length === 1 ? 'client brief' : 'client briefs'} in your workspace</div></div>
    <div class="summary-card"><div class="summary-label"><span class="metric-number">02</span>Agents working <span class="stat-icon">${icon('team')}</span></div><div class="summary-value">${running.length}<span>running now</span></div><div class="summary-caption">${team.filter(a => a.available && a.enabled).length} of ${team.length} team members available</div></div>
    <div class="summary-card"><div class="summary-label"><span class="metric-number">03</span>Needs attention <span class="stat-icon amber">${icon('shield')}</span></div><div class="summary-value ${approvals.length + waiting.length ? 'amber-text' : ''}">${approvals.length + waiting.length}<span>to review</span></div><div class="summary-caption">${approvals.length} task approvals · ${waiting.length} delivery reviews</div></div>
    <div class="summary-card"><div class="summary-label"><span class="metric-number">04</span>Accepted deliveries <span class="stat-icon">${icon('check')}</span></div><div class="summary-value">${accepted.length}<span>accepted by you</span></div><div class="summary-caption">${state.tasks.filter(t => t.status === 'done').length} completed tasks across your workspace</div></div>
  </div>
  ${recoveryPanel()}${starterPanel()}<a class="overview-usage" href="#usage"><span>${icon('activity')}Model usage</span><strong>${(state.usageTotals?.input_tokens || 0).toLocaleString()} input <span> / </span> ${(state.usageTotals?.output_tokens || 0).toLocaleString()} output</strong><span>View usage ${icon('arrow')}</span></a>
  ${approvals.length ? `<div class="attention-banner">${icon('shield')}<div><strong>Your team is ready for the next step</strong><span>${approvals.length} ${approvals.length === 1 ? 'task is' : 'tasks are'} waiting for your approval.</span></div><button class="text-button" data-action="approvals">Review approvals</button></div>` : ''}
  ${state.projects.some(p => !p.available) ? `<div class="attention-banner">${icon('folder')}<div><strong>A project folder needs reconnecting</strong><span>Update its location to keep work moving.</span></div><a class="text-link" href="#projects">Open projects</a></div>` : ''}
  <section class="section"><div class="section-title"><div><h2>Client deliveries <span class="count-label">${deliveries.length}</span></h2><p>From the first brief to your final review.</p></div><a class="text-link" href="#deliveries">View all deliveries</a></div>${deliveries.length ? `<div class="project-preview-grid">${deliveries.slice(0, 3).map(d => `<button class="delivery-preview panel" data-action="open-delivery" data-id="${d.id}"><div class="preview-top"><span class="project-monogram">${e((d.client || d.title).slice(0, 2).toUpperCase())}</span>${deliveryBadge(d)}</div><small>${e(d.client || 'CLIENT PROJECT')}</small><h3>${e(d.title)}</h3><p>${e(project(d.projectId)?.name)} · ${d.criteria.length} acceptance criteria</p><div class="preview-bottom"><span>${e(deliveryLabels[d.status])}</span>${icon('arrow')}</div></button>`).join('')}</div>` : `<div class="delivery-empty-inline"><span class="empty-symbol">${icon('folder')}</span><div><h3>Your next project starts with a brief.</h3><p>Bring the client’s idea, connect the context, and define a result you can verify.</p></div><button class="button subtle" data-action="new-delivery">Create your first brief ${icon('plus')}</button></div>`}</section>
  <div class="overview-bottom"><section class="panel work-panel"><div class="panel-heading"><h2>Recent tasks</h2><a href="#tasks" class="text-link">All tasks</a></div><div class="tabs"><button class="tab ${lane === 'all' ? 'active' : ''}" data-lane="all">All work</button><button class="tab ${lane === 'coding' ? 'active' : ''}" data-lane="coding">${icon('code')} Coding</button><button class="tab ${lane === 'operations' ? 'active' : ''}" data-lane="operations">${icon('monitor')} Operations</button></div>${taskTable(state.tasks.filter(t => lane === 'all' || t.lane === lane).slice(0, 5), true)}</section><section class="panel activity-panel"><div class="panel-heading"><h2>Workspace activity</h2><span class="live-label"><span class="dot"></span>LIVE</span></div>${state.events.length ? activityList(state.events.slice(0, 4)) : `<div class="quiet-activity">${icon('activity')}<h3>All quiet for now</h3><p>Tasks, reviews, and milestones will appear here as your team works.</p></div>`}<a href="#activity" class="activity-footer">View all activity</a></section></div>
  <section class="get-started"><div class="get-started-icon">${icon('terminal')}</div><div><h3>Know your workspace before you build.</h3><p>Run a local project inspection or check your system’s health.</p></div><button class="button subtle" data-action="quick-health">${icon('activity')}System health</button><button class="button" data-action="quick-scout">Inspect workspace</button></section>`;
}
function completionTile() {
  const total = state.tasks.length;
  const done = state.tasks.filter(t => t.status === 'done').length;
  const percent = total ? Math.round(done / total * 100) : 0;
  const circumference = 2 * Math.PI * 54;
  return `<section class="completion-tile panel" aria-labelledby="completion-title"><div class="tile-heading"><h2 id="completion-title">Tasks completed</h2>${icon('activity')}</div><div class="completion-dial"><svg viewBox="0 0 144 144" role="img" aria-label="${done} of ${total} tasks completed"><defs><linearGradient id="completion-gradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#74e4f2"/><stop offset="48%" stop-color="#9296ff"/><stop offset="100%" stop-color="#d88af2"/></linearGradient></defs><circle class="dial-track" cx="72" cy="72" r="54"/><circle class="dial-progress" cx="72" cy="72" r="54" stroke="url(#completion-gradient)" stroke-dasharray="${(percent / 100 * circumference).toFixed(2)} ${circumference.toFixed(2)}" transform="rotate(-90 72 72)"/></svg><div class="dial-label"><strong>${total ? percent + '%' : '—'}</strong><span>${total ? 'complete' : 'No tasks yet'}</span></div></div><div class="completion-legend"><span><i></i>${done} done</span><span><i></i>${total - done} other statuses</span></div><p>All workspace tasks, including drafts.</p></section>`;
}
function missionLaunchPanel(team, running) {
  const ready = team.filter(a => a.available && a.enabled);
  return `<section class="mission-launch" aria-labelledby="mission-launch-title">
    <div class="mission-launch-main">
      <div class="mission-launch-kicker">${icon('spark')}AGENT WORKSPACE</div>
      <h2 id="mission-launch-title">Start a task</h2>
      <p>Ask about your code or plan a change with an agent.</p>
      <form id="aim-launch-form" class="aim-composer"><fieldset class="composer-modes"><legend class="sr-only">Choose Ask or Build mode</legend><label><input type="radio" name="intent" value="ask" ${composerIntent === 'ask' ? 'checked' : ''}><span>${icon('spark')}Ask<small>One focused answer</small></span></label><label><input type="radio" name="intent" value="build" ${composerIntent === 'build' ? 'checked' : ''}><span>${icon('code')}Build<small>Implement & verify</small></span></label></fieldset>
        <label class="sr-only" for="overview-aim">Describe your next mission</label>
        <textarea id="overview-aim" name="aim" rows="3" maxlength="16000" required placeholder="Ask a question or describe what you want to build…">${e(missionDraft)}</textarea>
        <div class="aim-composer-bottom"><span>${icon('link')}Choose project and agent next</span><button type="submit" class="button primary">Continue ${icon('arrow')}</button></div>
      </form>
    </div>
    <aside class="mission-launch-side" aria-label="Available team">
      <div class="mission-team-heading"><span>Your agents</span><a href="#team" class="text-link">Manage</a></div>
      <div class="mission-team-list">${team.slice(0, 5).map(a => `<div class="mission-team-member">${avatar(a, true)}<div><strong>${e(a.name)}</strong><span>${e(a.role)}</span></div><span class="mission-team-state ${a.enabled && a.available ? 'online' : ''} ${a.activeTaskId ? 'working' : ''}">${!a.enabled ? 'Paused' : a.activeTaskId ? 'Working' : a.available ? 'Ready' : 'Offline'}</span></div>`).join('') || '<p class="muted">Add an agent to get started.</p>'}</div>
      <a class="mission-live-link" href="#live">${icon('activity')}<span>${running.length ? `${running.length} ${running.length === 1 ? 'task' : 'tasks'} running` : `${ready.length} ${ready.length === 1 ? 'agent' : 'agents'} ready`}<small>Open live workspace</small></span>${icon('chevron')}</a>
    </aside>
  </section>`;
}

function agentCard(a, compact = false) {
  const active = a.activeTaskId ? state.tasks.find(t => t.id === a.activeTaskId) : null;
  const status = active?.stopping ? 'Stopping' : !a.enabled ? 'Paused' : active ? 'Working' : !a.available ? 'Not installed' : 'Ready';
  return `<article class="agent-card ${compact ? '' : 'expanded'}"><div class="agent-top">${avatar(a)}<span class="agent-state ${active ? 'working' : ''}"><span class="dot"></span>${status}</span></div><h3>${e(a.name)}</h3><p class="agent-role">${e(a.role)}</p>${compact ? '' : `<p class="agent-description">${e(a.description)}</p>`}<div class="agent-bottom"><span class="runner-label">${isNative(a) ? 'LOCAL CHECK' : `${e(a.kind.toUpperCase())} CLI`}</span>${compact ? `<button class="mini-arrow" data-action="agent-task" data-id="${a.id}" ${!a.enabled || !a.available ? 'disabled' : ''} aria-label="Assign task to ${e(a.name)}">${icon('arrow')}</button>` : `<button class="text-button" data-action="agent-toggle" data-id="${a.id}">${a.enabled ? 'Pause' : 'Resume'} ${icon(a.enabled ? 'pause' : 'play')}</button>`}</div>${active ? `<button class="agent-current" data-task="${active.id}">${icon('activity')}${e(active.title)}</button>` : ''}${!compact ? `<button class="button wide" data-action="agent-task" data-id="${a.id}" ${a.internal || !a.enabled || !a.available ? 'disabled' : ''}>${icon('plus')}Assign task</button>` : ''}</article>`;
}
function taskTable(tasks, compact = false) {
  if (!tasks.length) return empty(query ? 'No matching tasks' : 'A clear desk. A fresh start.', query ? 'Try a different title or task number.' : 'Create a task, pick an agent, and turn an idea into progress.', button('Create a task', 'new-task', 'plus', 'subtle'));
  return `<div class="table-scroll"><table class="task-table ${compact ? 'compact' : ''}"><thead><tr><th>Task</th><th>Agent</th><th>Status</th>${compact ? '' : '<th>Workspace</th><th>Updated</th>'}<th><span class="sr-only">Open</span></th></tr></thead><tbody>${tasks.map(t => `<tr data-task="${t.id}" tabindex="0" role="button" aria-label="Open ${e(t.title)}"><td data-label="Task"><div class="task-title"><span class="task-id">${taskName(t)}</span><strong>${e(t.title)}</strong>${t.priority === 'high' ? '<span class="priority-mark" title="High priority">↑</span>' : ''}</div><div class="task-secondary">${icon(t.lane === 'coding' ? 'code' : 'monitor')}${t.lane === 'coding' ? 'Coding' : 'Operations'}${t.parentId ? ` <span>· Follow-up</span>` : ''}</div></td><td data-label="Agent"><div class="agent-inline">${avatar(agent(t.agentId), true)}${e(agent(t.agentId)?.name)}</div></td><td data-label="Status">${badge(t.status)}</td>${compact ? '' : `<td data-label="Project"><span class="muted">${e(project(t.projectId)?.name)}</span></td><td class="muted nowrap" data-label="Updated">${ago(t.updatedAt)}</td>`}<td class="table-arrow">${icon('chevron')}</td></tr>`).join('')}</tbody></table></div>`;
}
function tasksPage() {
  const tasks = state.tasks.filter(t => (lane === 'all' || t.lane === lane) && `${t.title} ${taskName(t)} ${t.description}`.toLowerCase().includes(query.toLowerCase()));
  const ready = tasks.filter(t => t.status === 'ready').sort((a, b) => ({ high: 0, normal: 1, low: 2 }[a.priority] - { high: 0, normal: 1, low: 2 }[b.priority]) || Date.parse(a.submittedAt || a.createdAt) - Date.parse(b.submittedAt || b.createdAt) || a.number - b.number);
  return `${heading('MAKE THINGS HAPPEN', 'Tasks', 'Coding projects and operations, with clear ownership at every step.', button('New task', 'new-task', 'plus', 'primary'))}
  ${ready.length ? `<section class="panel queue-panel"><div class="panel-heading"><h2>Waiting to run <span class="count-label">${ready.length}</span></h2><span class="muted">High priority first · oldest submission first within each priority</span></div>${ready.map(t => `<button class="queue-row" data-task="${t.id}"><span class="priority-pill ${e(t.priority)}">${e(t.priority)}</span><strong>${e(t.title)}</strong><span>${e(t.waitReason)}</span>${icon('chevron')}</button>`).join('')}</section>` : ''}
  <section class="panel"><div class="task-toolbar"><div class="tabs"><button class="tab ${lane === 'all' ? 'active' : ''}" data-lane="all">All work <span>${state.tasks.length}</span></button><button class="tab ${lane === 'coding' ? 'active' : ''}" data-lane="coding">Coding</button><button class="tab ${lane === 'operations' ? 'active' : ''}" data-lane="operations">Operations</button></div><label class="search-field">${icon('search')}<input id="search" type="search" aria-label="Search tasks" placeholder="Find a task…" value="${e(query)}"></label></div>${taskTable(tasks)}</section>`;
}
function browseGatewayModels(){
  const {provider,models,baseUrl}=state.routing;
  if(provider!=='omniroute'||state.routing.locked)return;
  const categories=[
    ['labeled','Free label',m=>/(?:-free|:free|\/free)$/.test(m)&&!m.startsWith('auto/')&&m.includes('/')],
    ['community','Community',m=>m.startsWith('horde-free/')],
    ['local','Local',m=>m.startsWith('ollama-local/')],
    ['auto','Free combos',m=>['ultharness-free','auto/best-free','auto/coding:free'].includes(m)]
  ];
  const groups=categories.map(([id,name,match])=>({id,name,items:models.filter(match)})).filter(g=>g.items.length);
  if(!groups.length)return toast('No free labels or local routes found. Check Model routing.',true);
  openDialog('Choose an OmniRoute model',`<div class="form-content">
    <p>${e(baseUrl)} · These labels come from your gateway. Confirm pricing and tool support before approval. Community workers can see your prompts. Combos may switch providers.</p>
    <div class="form-row"><label>Source<select id="omni-category">${groups.map(g=>`<option value="${g.id}">${g.name} (${g.items.length})</option>`).join('')}</select></label>
    <label>Filter models<input id="omni-query" type="search" placeholder="Search model or provider" autofocus></label></div>
    <div id="omni-results"></div></div>`);
  const list=$('#omni-results'),query=$('#omni-query'),category=$('#omni-category');
  function draw(){
    const matches=groups.find(g=>g.id===category.value).items.filter(m=>m.toLowerCase().includes(query.value.trim().toLowerCase()));
    list.innerHTML=matches.map((m,i)=>`<div class="library-row"><code>${e(m)}</code><button type="button" class="button subtle" data-pick="${i}">New task</button></div>`).join('')||'<p>No matches in this source.</p>';
    for(const b of $$('[data-pick]',list))b.onclick=()=>{
      const model=matches[Number(b.dataset.pick)];
      if(state.routing.locked||state.routing.provider!==provider||state.routing.baseUrl!==baseUrl||!state.routing.models.includes(model))return toast('Gateway changed. Refresh models first.',true);
      if(!agent('agent_codex')?.enabled||!agent('agent_codex')?.available)return toast('Enable and install Codex for routed tasks.',true);
      taskForm({agentId:'agent_codex',ask:true,routing:{provider,model}});
    };
  }
  query.oninput=category.onchange=draw;
  draw();
}

async function localLibrary(){
  async function call(action,id){
    const r=await fetch('/api/model-library/local',{method:'POST',headers:{'Content-Type':'application/json',
      'X-Ultharness-Control':window.ultharnessGatewayControl||''},body:JSON.stringify({action,id})});
    const data=await r.json();
    if(!r.ok)throw Error(data.error||'Ollama did not respond.');
    return data;
  }
  let data=await call('list'),confirmId='',busy=false,timer;
  openDialog('Local model library',`<div class="form-content local-library">
    <p>Install from Ollama on this Mac. Sizes are estimates from the registry. Memory use varies. Check each license before downloading. Assistants accept text only.</p>
    <div class="local-filters"><label>Search<input type="search" id="local-search" placeholder="Qwen, Gemma, DeepSeek…" autofocus></label>
    <label>Category<select id="local-group"><option>All</option><option>Installed</option><option>Coding</option><option>Reasoning</option><option>Chat</option><option>Vision</option></select></label>
    <label>Download size<select id="local-size"><option value="0">Any size</option><option value="1">Under 1 GB</option><option value="3">Under 3 GB</option><option value="5">Under 5 GB</option></select></label></div>
    <div id="local-job" aria-live="polite"></div><div id="local-rows"></div></div>
    <div class="dialog-footer"><button class="button" id="local-refresh">Refresh</button><button class="button primary" data-action="close-dialog">Done</button></div>`,true);
  const box=$('.local-library'),list=$('#local-rows'),notice=$('#local-job');
  const size=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':Math.ceil(n/1e6)+' MB';
  const existing=id=>state.agents.find(a=>a.adapter?.command==='ollama'&&JSON.stringify(a.adapter.reviewArgs)===JSON.stringify(['run',id]));
  const active=()=>['starting','downloading','verifying'].includes(data.job?.phase);
  function draw(){
    clearTimeout(timer);
    if(!box.isConnected)return;
    const q=$('#local-search').value.toLowerCase().trim(),group=$('#local-group').value,limit=Number($('#local-size').value)*1e9;
    const matches=data.models.filter(m=>m.id.includes(q)&&(!limit||m.bytes<limit)&&
      (group==='All'||group===m.group||group==='Installed'&&data.installed.includes(m.id)));
    const job=data.job;
    notice.innerHTML=!data.cli?'Install Ollama CLI to enable local assistants.':!data.online?'Start Ollama from Model Services and refresh.':
      job?`<strong>${e(job.id)}</strong> · ${e(job.phase)} ${job.phase==='downloading'?' · current layer '+job.layerPercent+'%':''}
      ${active()?'<button class="button" data-local="cancel">Cancel download</button>':job.phase==='failed'?'Check network, free space and Ollama version.':''}`:'Ollama connected';
    list.innerHTML=`<p>${matches.length} of ${data.models.length} variants</p>`+matches.map(m=>{
      const installed=data.installed.includes(m.id),saved=existing(m.id),confirm=confirmId===m.id;
      const disabled=busy||!data.cli||!data.online||(!installed&&active());
      return `<div class="library-row" data-model="${e(m.id)}"><div><strong>${e(m.id)}</strong>
        <p>${m.group} · ${installed?'Installed':'~'+size(m.bytes)} · <a class="text-link" href="https://ollama.com/library/${e(m.id)}">Model details ↗</a></p></div>
        <button class="button ${confirm?'primary':'subtle'}" data-local="${installed?saved?'ask':'add':confirm?'pull':'confirm'}" ${disabled?'disabled':''}>
        ${installed?saved?'Ask':'Add to team':confirm?'Download '+size(m.bytes):'Install'}</button>
        ${confirm?'<button class="button" data-local="back">Cancel</button>':''}</div>`;
    }).join('');
    if(active())timer=setTimeout(async()=>{
      if(!box.isConnected)return;
      try{
        data.job=(await call('status')).job;
        if(!active())data=await call('list');
        draw();
      }catch{notice.textContent='Status unavailable. Refresh to reconnect.';}
    },1200);
  }
  async function handle(action,id){
    if(busy||!action)return;
    busy=true;
    clearTimeout(timer);
    confirmId='';
    try{
      if(action==='confirm')confirmId=id;
      if(action==='pull'||action==='cancel')data.job=(await call(action,id)).job;
      if(action==='refresh'||data.job?.phase==='installed'&&action==='pull')data=await call('list');
      if(action==='add'&&!existing(id)){
        await api('adapters',await call('adapter',id));
        await refresh();
      }
      if(action==='ask')taskForm({agentId:existing(id).id,ask:true,routing:{provider:'direct'}});
    }catch(err){toast(err.message,true);}
    finally{busy=false;draw();}
  }
  box.onclick=ev=>{
    const b=ev.target.closest('[data-local]');
    if(b)handle(b.dataset.local,b.closest('[data-model]')?.dataset.model||data.job?.id);
  };
  $('#local-refresh').onclick=()=>handle('refresh');
  for(const input of $$('input,select',box))input.oninput=()=>{confirmId='';draw();};
  draw();
}

function modelLibrary(){
  if(!state.server.desktop || state.routing.locked)return '';
  const free=state.integrations.find(p=>p.preset==='openrouter-free');
  const models=free?.models||[];
  return `<section class="panel project-card model-library">
    <div class="section-title"><h2>Free & local models</h2><a class="text-link" href="https://openrouter.ai/settings/keys">OpenRouter sign-in ↗</a></div>
    <div class="omni-library"><div><h3>Local model library</h3><p>Explore coding, chat and reasoning models by size. Download only the ones you want.</p></div>
    <button class="button primary" data-action="local-library">Browse local models</button></div>
    <div class="integration-grid">
    ${[['ollama','Ollama','Local text assistants for questions and pasted code. Start Ollama first.'],
      ['opencode','OpenCode Zen','Hosted coding agents with Plan and Build modes. Free providers may retain inputs. Use non-sensitive projects.']].map(([source,name,detail])=>`
      <div><h3>${name}</h3><p>${detail}</p><button class="button subtle" data-action="discover-agents" data-id="${source}">Find ${source==='ollama'?'installed':'free'} models</button></div>`).join('')}
    <div><h3>OpenRouter · Codex</h3><p>Free variants with a personal API key. Rate limits apply. Refresh checks the public catalog only.</p>
      <button class="button subtle" data-action="free-refresh">${free?'Refresh':'Load'} free models</button>
      ${free?`<button class="text-button" data-action="keychain-key" data-id="${e(free.id)}">${free.keyConfigured?'Manage':'Add'} key</button>`:''}
    </div></div>
    ${models.length?`<div class="free-choices"><label>OpenRouter · ${models.length} options<select id="free-choice">${models.map(m=>`<option ${m==='openrouter/free'?'selected':''}>${e(m)}</option>`).join('')}</select></label>
      <button class="button primary" data-action="free-task" data-id="${e(free.id)}">${free.keyConfigured?'New task':'Set up key'}</button></div>`:''}
    ${state.routing.provider==='omniroute'?`<div class="omni-library">
      <div><h3>OmniRoute</h3><p>Browse free labels, local models and community workers. Prices are unverified. Adding agents requires an OpenCode provider named omniroute.</p></div>
      <div class="integration-card-actions">
        <button class="button primary" data-action="omni-browse">Browse models</button>
        <button class="button subtle" data-action="discover-agents" data-id="omniroute">Find coding agents</button>
      </div></div>`:''}
    <p>Adding an agent does not start a run. Catalog availability and usage limits can change. CLI text output does not report token counts.</p>
  </section>`;
}

async function discoverAgents(source){
  const response=await fetch('/api/model-library',{method:'POST',headers:{'Content-Type':'application/json',
    'X-Ultharness-Control':window.ultharnessGatewayControl||''},body:JSON.stringify({source})});
  const entries=await response.json();
  if(!response.ok)throw new Error(entries.error||'Discovery failed.');
  if(!entries.length)return toast('No matching models found. Check the provider and try again.',true);
  const installed=a=>state.agents.find(t=>t.adapter?.command===a.command &&
    JSON.stringify(t.adapter.reviewArgs)===JSON.stringify(a.reviewArgs));
  openDialog('Add assistants',`<div class="form-content">
    <p>${e(entries[0].description)} Runs require approval. These agents use the installed CLI and your Mac account permissions.</p>
    ${entries.map((a,i)=>`<div class="library-row"><div><strong>${e(a.name)}</strong><br><code>${e([a.command,...a.reviewArgs].join(' '))}</code></div>
      <button class="button subtle" data-library-index="${i}">${installed(a)?'Ask':'Add to team'}</button></div>`).join('')}
    </div><div class="dialog-footer"><button class="button" data-action="close-dialog">Done</button>
      <button id="add-library" class="button primary">Add all missing agents</button></div>`);
  const addAll=$('#add-library');
  addAll.onclick=async()=>{
    const buttons=$$('[data-library-index]');
    addAll.disabled=true;
    buttons.forEach(b=>b.disabled=true);
    try{
      for(const a of entries)if(!installed(a)){
        const saved=await api('adapters',a);
        if(!state.agents.some(t=>t.id===saved.id))state.agents.push(saved);
      }
      closeDialog();
      toast('Agents added to Team');
    }catch(err){toast(err.message,true);}
    finally{await refresh();buttons.forEach(b=>b.disabled=false);addAll.disabled=false;}
  };
  for(const button of $$('[data-library-index]')) button.onclick=async()=>{
    const a=entries[Number(button.dataset.libraryIndex)],existing=installed(a);
    if(existing)return taskForm({agentId:existing.id,ask:true,routing:{provider:'direct'}});
    button.disabled=true;
    try{
      await api('adapters',a);
      await refresh();
      button.textContent='Ask';
      toast(a.name+' added to Team');
    }catch(err){toast(err.message,true);}
    finally{button.disabled=false;}
  };
}

function teamPage() {
  return `${heading('THE RIGHT AGENT FOR THE WORK', 'Meet your team', 'Local tools for routine checks. AI agents for the work that needs reasoning.')}
  <div class="info-strip">${icon('link')}<span>CLI availability is detected on this machine. Provider sign-in is checked when a run starts.</span></div>
  ${modelLibrary()}
  <div class="agent-grid team-grid">${state.agents.map(a => agentCard(a)).join('')}</div>
  <section class="panel scope-panel"><div>${icon('shield')}</div><div><h3>You set the scope.</h3><p>AI tasks wait for your approval. Review mode asks for analysis; edit mode allows workspace changes. Codex uses its CLI sandbox. Claude has a fixed file-tool allowlist. Scout and Pulse inspect locally. Verifier runs the checks approved in a delivery cycle.</p><p>Pausing an agent stops new work from starting. Cancel its active task to stop a current run.</p></div></section>`;
}
const workflowRecipes = {
  review: { name: 'Inspect & review', description: 'Map the project, then ask a coding agent for a focused review.', steps: [
    { title: 'Inspect workspace', agentId: 'agent_scout', description: 'Map the project structure and declared checks.' },
    { title: 'Review the project', agentId: 'agent_codex', requireTools: true, description: 'Use the inspection report to review the project. Identify concrete issues and recommend the next change.', mode: 'review' }
  ] },
  build: { name: 'Inspect, build & review', description: 'Give Codex an implementation task, then hand its report to Claude.', steps: [
    { title: 'Inspect workspace', agentId: 'agent_scout', description: 'Map the project structure and declared checks.' },
    { title: 'Implement the goal', agentId: 'agent_codex', requireTools: true, description: 'Implement the requested goal and run appropriate checks. Report the files changed and validation.', mode: 'edit' },
    { title: 'Review the implementation', agentId: 'agent_claude', requireTools: true, description: 'Review the preceding implementation and its report. Read changed files and report defects or missing validation.', mode: 'review' }
  ] },
  verified: { name: 'Build, verify & review', description: 'Implement, run a declared local check, then review the result.', steps:[
    {title:'Implement the goal',agentId:'agent_codex',mode:'edit',description:'Implement the goal and summarize the changes.',tokenBudget:50000},
    {title:'Run project verification',agentId:'agent_verify',script:'check',description:'Run the configured npm script.'},
    {title:'Review the changes',agentId:'agent_claude',mode:'review',description:'Review the changed files and check evidence. Report remaining issues.',tokenBudget:30000}
  ] },
  operations: { name: 'Operations review', description: 'Collect system health and project context for an AI assessment.', steps: [
    { title: 'Check local system health', agentId: 'agent_pulse', description: 'Collect disk, memory and CPU load measurements.' },
    { title: 'Assess health and next actions', agentId: 'agent_codex', description: 'Review the health report. Explain any concerns and suggest concrete next actions. Do not modify system settings.', mode: 'review', lane: 'operations' }
  ] }
};
function workflowsPage() {
  return `${heading('ONE GOAL, A CLEAR SEQUENCE', 'Workflows', 'Pass each step’s report to the next agent. AI steps request approval when their turn arrives.', button('New workflow', 'new-workflow', 'plus', 'primary'))}
  ${workflowTemplatePanel()}<div class="recipe-grid">${Object.entries(workflowRecipes).map(([key, recipe]) => `<article class="panel recipe-card"><span class="routine-icon">${icon(key === 'operations' ? 'monitor' : 'link')}</span><h3>${e(recipe.name)}</h3><p>${e(recipe.description)}</p><button class="text-button" data-action="workflow-recipe" data-recipe="${key}">Use recipe</button></article>`).join('')}</div>
  ${state.workflows.length ? `<div class="workflow-list">${state.workflows.map(w => `<article class="panel workflow-card"><div class="panel-heading"><div><h2>${e(w.title)}</h2><p>${e(project(w.projectId)?.name)} · ${w.completedSteps} of ${w.taskIds.length} steps complete</p></div>${badge(w.status)}${w.status !== 'done' ? `<button class="button subtle" data-action="workflow-toggle" data-id="${w.id}">${icon(w.enabled ? 'pause' : 'play')}${w.enabled ? 'Pause' : 'Resume'}</button>` : ''}</div>${w.error ? `<div class="workflow-error">${e(w.error)}. Resolve the issue, then pause and resume this workflow to retry.</div>` : ''}<ol class="workflow-steps">${w.taskIds.map((id, index) => { const t = state.tasks.find(t => t.id === id); return `<li><button data-task="${t.id}"><span class="step-number ${t.status === 'done' ? 'complete' : ''}">${t.status === 'done' ? icon('check') : index + 1}</span><div><strong>${e(t.title)}</strong><small>${e(agent(t.agentId)?.name)} · ${e(t.waitReason || (t.status === 'done' ? 'Report handed to the next step' : statusLabels[t.status]))}</small></div>${badge(t.status)}${icon('chevron')}</button></li>`; }).join('')}</ol></article>`).join('')}</div>` : `<div class="info-strip">${icon('link')}<span>Start with a recipe or customize up to eight steps. A failed or cancelled step holds the rest of the workflow until you retry it. Pausing holds future steps and leaves active work running.</span></div>`}`;
}
function workflowStep(step = {}) {
  return `<fieldset class="workflow-step-form" data-step-lane="${e(step.lane || (agent(step.agentId)?.kind === 'health' ? 'operations' : 'coding'))}"><legend>Workflow step</legend><div class="form-row"><label>Step name<input name="stepTitle" required maxlength="160" value="${e(step.title || '')}" placeholder="What should this step do?"></label><label>Agent<select name="stepAgent" required><option value="" ${step.agentId === '' ? 'selected' : ''}>Choose an agent</option>${options(state.agents.filter(a => a.enabled && (!a.internal || a.kind === 'verification')), step.agentId ?? 'agent_codex')}</select></label></div><label>Verification npm script (Verifier only)<input name="stepScript" placeholder="check" value="${e(step.script)}"></label><label>Token budget (optional)<input name="stepBudget" type="number" min="1000" max="100000000" step="1" value="${e(step.tokenBudget)}"></label><label>Instructions<textarea name="stepDescription" rows="2">${e(step.description || '')}</textarea></label><label class="checkbox-label"><input type="checkbox" name="stepRequireTools" ${step.requireTools ? 'checked' : ''}>Require recorded tool activity from an AI agent</label><p class="route-form-help">A report without tool activity will hold the workflow. Review its accuracy separately.</p><div class="form-row"><label>Access<select name="stepMode"><option value="review">Review</option><option value="edit" ${step.mode === 'edit' ? 'selected' : ''}>Edit project files</option></select></label><button type="button" class="text-button remove-step" data-action="workflow-remove-step">${icon('close')}Remove step</button></div></fieldset>`;
}
function workflowForm(recipeId = 'review', custom = null) {
  const template = custom || null;
  const recipe = template ? {name:template.title,steps:template.steps.map(step=>{
    const preferred = state.agents.find(a=>a.enabled && (!a.internal || a.kind === 'verification') && (a.id === step.agentId || a.name === step.agentName));
    return {...step,agentId:preferred?.id || ''};
  })} : workflowRecipes[recipeId] || workflowRecipes.review;
  openDialog('Create a workflow', `<form id="workflow-form"><div class="form-content"><label>Workflow name<input name="title" required maxlength="160" value="${e(recipe.name)}" autofocus></label><label>Goal and shared context<textarea name="goal" rows="3" placeholder="Describe the outcome. This context is included in every step’s instructions.">${e(template?.goal)}</textarea></label><label>Project<select name="projectId">${options(state.projects, state.projects.find(p => p.available)?.id)}</select></label>${routingFields(template?.route ? defaultRouting(template) : { provider: state.routing.defaultModel ? state.routing.provider : 'direct' })}<div id="workflow-step-list">${recipe.steps.map(workflowStep).join('')}</div><button type="button" class="button subtle wide" data-action="workflow-add-step">${icon('plus')}Add a step</button><p class="route-form-help">Steps run in order and receive the preceding report. Choosing Verifier authorizes its named npm script to execute in the connected project. AI steps require separate approval.</p><label class="checkbox-label"><input name="startNow" type="checkbox" checked>Start the first step after creating</label></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button subtle" value="template">Save as template</button><button type="submit" class="button primary">Create workflow</button></div></form>`, true);
}
function routinesPage() {
  return `${heading('A RHYTHM FOR REPEAT WORK', 'Routines', 'Schedule checks and AI tasks. Keep the local server running for scheduled work.', button('New routine', 'new-routine', 'plus', 'primary'))}
  ${state.routines.length ? `<div class="routine-grid">${state.routines.map(r => `<article class="panel routine-card"><div class="routine-top"><span class="routine-icon">${icon('routine')}</span><button class="switch ${r.enabled ? 'on' : ''}" role="switch" aria-checked="${r.enabled}" aria-label="${r.enabled ? 'Pause' : 'Enable'} ${e(r.title)}" data-action="routine-toggle" data-id="${r.id}"><span></span></button></div><h3>${e(r.title)}</h3><p>${e(r.description || 'A recurring task for your team.')}</p><div class="routine-meta"><span>${icon('clock')}Every ${r.intervalMinutes < 60 ? `${r.intervalMinutes} min` : `${+(r.intervalMinutes / 60).toFixed(1)} hours`}</span><span>${avatar(agent(r.agentId), true)}${e(agent(r.agentId)?.name)}</span></div>${['omniroute','openrouter','compatible'].includes(r.routing?.provider) ? `<div class="routine-route">${icon('link')}<code>${e(r.routing.model)}</code></div>` : ''}<div class="routine-next"><span>${r.enabled ? 'Next run' : 'Schedule paused'}</span><strong>${r.enabled ? date(r.nextRunAt) : '—'}</strong></div>${(() => { const latest = state.tasks.find(t => t.routineId === r.id); return latest ? `<button class="routine-latest" data-task="${latest.id}"><span>Latest run</span>${badge(latest.status)}${icon('chevron')}</button>` : ''; })()}<div class="routine-actions"><button class="text-button" data-action="routine-edit" data-id="${r.id}">Edit routine</button><button class="button subtle" data-action="routine-run" data-id="${r.id}">${icon('play')}Run now</button></div></article>`).join('')}</div>` : `<section class="panel">${empty('Good habits, on a schedule.', 'Check disk space hourly, inspect a project daily, or queue a recurring AI review.', button('Create your first routine', 'new-routine', 'plus', 'primary'), 'routine')}</section>`}
  <div class="info-strip">${icon('clock')}<span>Schedules use elapsed intervals. After downtime, an overdue routine runs once. An unfinished run prevents duplicates.</span></div>`;
}
function artifactsPage() {
  return `${heading('THE WORK, ALL IN ONE PLACE', 'Artifacts', 'Reports and final responses, linked to the tasks that produced them.')}
  ${state.artifacts.length ? `<div class="artifact-grid">${state.artifacts.map(a => { const t = state.tasks.find(t => t.id === a.taskId); return `<article class="panel artifact-card"><div class="artifact-icon">${icon('file')}</div><span class="file-type">MARKDOWN</span><h3>${e(a.name)}</h3><p>${e(a.content.replace(/^#+\s*/gm, '').slice(0, 130))}…</p><div class="artifact-meta">${avatar(agent(a.agentId), true)}${e(agent(a.agentId)?.name)}<span>${ago(a.createdAt)}</span></div><div class="artifact-actions"><button class="text-button" data-task="${a.taskId}">View ${t ? taskName(t) : 'task'}</button><a class="icon-button" aria-label="Download ${e(a.name)}" href="/api/artifacts/${a.id}">${icon('down')}</a></div></article>`; }).join('')}</div>` : `<section class="panel">${empty('Something to show for the work.', 'Completed checks and AI tasks save their reports here. Run a workspace inspection to create your first artifact.', button('Inspect workspace', 'quick-scout', 'search', 'subtle'), 'file')}</section>`}`;
}
function activityList(events) {
  return `<div class="activity-list">${events.map(item => `<${item.taskId ? 'button' : 'div'} class="activity-item" ${item.taskId ? `data-task="${item.taskId}"` : ''}><span class="event-icon ${e(item.type)}">${icon(item.type === 'success' ? 'check' : item.type === 'warning' ? 'shield' : item.type === 'error' ? 'close' : 'activity')}</span><div><p>${e(item.message)}</p><time>${ago(item.at)}</time></div></${item.taskId ? 'button' : 'div'}>`).join('')}</div>`;
}
function activityPage() {
  return `${heading('A RECORD YOU CAN FOLLOW', 'Activity', 'Task changes, decisions, and completed work in one timeline.')}<section class="panel full-activity">${state.events.length ? activityList(state.events) : empty('Your story starts here.', 'Task activity appears here as you use your workspace.', '', 'activity')}</section>`;
}
function projectsPage() {
  if (editingProject && project(editingProject)) return '<div id="project-editor"></div>';
  editingProject = null;
  return `${heading('CONTEXT FOR YOUR AGENTS', 'Projects', 'Connect local folders. Each task runs inside its assigned project.', button('Connect folder', 'new-project', 'folder', 'primary'))}
  ${comparisonPanel()}${backupPanel()}<div class="project-grid">${state.projects.map(p => `<article class="panel project-card"><span class="project-icon">${icon('folder')}</span><h3>${e(p.name)}</h3><p>${e(p.description || 'Local project workspace')}</p><code>${e(p.path)}</code>${!p.available ? '<div class="folder-missing">Folder unavailable. Update its location to continue.</div>' : ''}<p class="route-form-help">${p.memory ? `${e(p.memory.length)} / 4,000 memory characters` : 'No project memory yet'}</p><div class="project-card-bottom">${state.server.desktop && p.available ? `<button class="text-button" data-action="project-open" data-id="${e(p.id)}">${icon('code')}Open editor${editor?.dirty(p.id) ? ' •' : ''}</button>`:''}<button class="text-button" data-action="project-edit" data-id="${p.id}">${p.available ? 'Edit project' : 'Reconnect folder'}</button><button class="text-button" data-action="project-task" data-id="${p.id}" ${p.available ? '' : 'disabled'}>Create task</button><button class="text-button" data-action="checkpoint-new" data-id="${p.id}">Save checkpoint</button></div><details><summary>Changes & rollback</summary><p class="route-form-help">Git repository root required. Includes tracked and nonignored files; ignored files and the staging index are left alone.</p>${(state.checkpoints || []).filter(c => c.projectId === p.id).map(c => `<p><button class="text-button" data-action="checkpoint-diff" data-id="${c.id}">${e(c.label)} · ${date(c.at)}</button></p>`).join('') || '<p>No saved checkpoints.</p>'}</details></article>`).join('')}</div>`;
}

const providerDetails = {
  'kilo-free': ['Kilo Free', 'Configured free model routes', 'Cloud'],
  'ovh-free': ['OVHcloud Anonymous', 'Anonymous access with provider rate limits', 'Cloud'],
  'horde-free': ['AI Horde', 'Community workers · best for text demos', 'Community'],
  'ollama-local': ['Ollama', 'Runs on this machine', 'Local'],
  combos: ['Model combinations', 'Fallback and routing rules managed in OmniRoute', 'Routing']
};
function modelProvider(model) { return model.includes('/') ? model.split('/')[0] : 'combos'; }
function providerCards() {
  const groups = new Map();
  for (const model of state.routing.models) { const key = modelProvider(model); groups.set(key, [...(groups.get(key) || []), model]); }
  return [...groups].map(([prefix, models]) => {
    const [name, description, kind] = providerDetails[prefix] || [prefix, 'Models discovered from your gateway', 'Provider'];
    return `<button class="panel provider-card ${providerFilter === prefix ? 'selected' : ''}" data-action="provider-filter" data-prefix="${e(prefix)}" aria-pressed="${providerFilter === prefix}"><span class="provider-kind">${e(kind)}</span><strong>${e(name)}</strong><span class="provider-count">${models.length}<small>${models.length === 1 ? 'entry' : 'entries'}</small></span><p>${e(description)}</p></button>`;
  }).join('');
}
function filterModels() {
  let visible = 0;
  for (const row of document.querySelectorAll('[data-model-id]')) {
    row.hidden = !row.dataset.modelId.toLowerCase().includes(modelQuery.toLowerCase()) || !!providerFilter && modelProvider(row.dataset.modelId) !== providerFilter;
    if (!row.hidden) visible++;
  }
  const count = $('#catalog-visible'); if (count) count.textContent = `${visible} shown`;
  const noMatches = $('#catalog-no-matches'); if (noMatches) noMatches.hidden = visible > 0;
}
function routingPage() {
  const r = state.routing.locked ? { ...state.routing, models: [state.routing.defaultModel] } : state.routing;
  const gatewayLabel = r.provider === 'openrouter' ? 'OpenRouter' : 'OmniRoute';
  const dashboard = r.provider === 'openrouter' ? 'https://openrouter.ai/' : r.baseUrl.replace(/\/v1$/, '');
  return `<div class="routing-saved-link"><a href="#integrations" class="text-link">${icon('plus')}Add apps & saved gateways</a></div>${heading('ONE GATEWAY, YOUR CHOICE OF MODELS', 'Model routing', 'Connect OpenRouter or OmniRoute, then choose a model for your mission.', `<a class="button" href="${e(dashboard)}" target="_blank" rel="noopener noreferrer">${icon('link')}Open ${gatewayLabel}</a>`)}
    ${gateway.section('routing')}
    ${r.locked ? '<div class="info-strip">OmniRoute-only mode is enabled. This server blocks direct CLI accounts and other models. Gateway settings are fixed by the local environment.</div>' : ''}
    <div class="routing-flow"><div>${icon('tasks')}<span>Ultharness task</span></div>${icon('arrow')}<div>${icon('terminal')}<span>Codex or Claude</span></div>${icon('arrow')}<div class="flow-accent">${icon('link')}<span>${gatewayLabel}</span></div>${icon('arrow')}<div>${icon('code')}<span>Your chosen model</span></div></div>
    ${r.models.length ? `<div class="provider-grid">${providerCards()}</div><div class="catalog-controls"><span>Catalog access does not verify model availability or remaining quota.</span><button class="text-button" data-action="provider-filter" data-prefix="">Show all providers</button></div>` : ''}
    ${r.defaultModel ? `<div class="default-route panel"><span class="routine-icon">${icon('link')}</span><div><small>DEFAULT MODEL OR COMBO</small><strong>${e(r.defaultModel)}</strong><p>Try a short response through your coding agent and save the result as a task report.</p></div><button class="button primary" data-action="model-demo" data-model="${e(r.defaultModel)}">${icon('play')}Create demo task</button></div>` : ''}
    <div class="routing-layout"><section class="panel routing-settings"><div class="panel-heading"><h2>${gatewayLabel} connection</h2><span class="badge ${r.status === 'connected' ? 'done' : r.status === 'error' ? 'failed' : 'queued'}"><span class="dot"></span>${r.status === 'connected' ? 'Last check passed' : r.status === 'error' ? 'Needs attention' : 'Not tested'}</span></div>
      <form id="routing-form"><div class="form-content"><label>Provider<select name="provider"><option value="omniroute" ${r.provider !== 'openrouter' ? 'selected' : ''}>OmniRoute · local or hosted router</option><option value="openrouter" ${r.provider === 'openrouter' ? 'selected' : ''}>OpenRouter · direct API through Codex</option></select></label><label>Gateway base URL<input name="baseUrl" type="url" required value="${e(r.baseUrl)}" placeholder="http://127.0.0.1:20128/v1"><small>A local HTTP endpoint or a remote HTTPS endpoint. The /v1 suffix is added automatically.</small></label>
      <label>Default model or combo <span class="optional">optional</span><input name="defaultModel" list="routing-default-models" maxlength="200" value="${e(r.defaultModel)}" placeholder="Choose from the catalog or enter an exact ID"><datalist id="routing-default-models">${r.models.map(model => `<option value="${e(model)}"></option>`).join('')}</datalist><small>Used when a task selects OmniRoute without its own model ID.</small></label>
      <label>Gateway API key <span class="optional">optional</span><input name="apiKey" type="password" autocomplete="new-password" placeholder="${r.keyConfigured ? 'A key is configured; leave blank to keep it' : 'Only if your gateway requires authentication'}"><small>New keys stay in this server session. For restarts, set ${r.provider === 'openrouter' ? 'OPENROUTER_API_KEY' : 'OMNIROUTE_API_KEY'} in your local .env file.</small></label>
      ${state.server.desktop ? '<button type="button" class="button subtle" data-action="keychain-key" data-id="current">Manage Keychain key</button>' : ''}
      ${r.keyConfigured ? '<label class="checkbox-label"><input type="checkbox" name="clearKey">Remove the configured session key</label>' : ''}
      ${r.error ? `<div class="error-box">${icon('close')}<span>${e(r.error)}</span></div>` : ''}
      <div class="routing-check-meta">${r.checkedAt ? `Last checked ${date(r.checkedAt)}` : 'A connection test reads the model catalog; it does not generate text.'}</div></div>
      <div class="dialog-footer"><button class="button" type="submit" value="save">Save settings</button><button class="button primary" type="submit" value="test">${icon('link')}Save & test connection</button></div></form></section>
    <section class="panel routing-catalog"><div class="panel-heading"><h2>Model catalog <span class="count-label">${r.models.length}</span></h2><span id="catalog-visible" class="muted"></span></div>${r.models.length ? `<label class="search-field catalog-search">${icon('search')}<input id="model-search" type="search" value="${e(modelQuery)}" placeholder="Find a model or combo…" aria-label="Filter model catalog"></label><div class="model-catalog">${r.models.map(model => `<div class="model-row" data-model-id="${e(model)}"><code>${e(model)}</code><div class="model-actions"><button class="text-button" data-action="model-demo" data-model="${e(model)}">Try model</button><button class="${model === r.defaultModel ? 'model-selected' : 'text-button'}" ${model === r.defaultModel ? 'disabled' : ''} data-action="routing-model" data-model="${e(model)}">${model === r.defaultModel ? `${icon('check')}Default` : 'Use default'}</button></div></div>`).join('')}<p id="catalog-no-matches" class="tab-empty" hidden>No matching models. Clear the search or show all providers.</p></div>` : empty('Bring your models into the workspace.', 'Start OmniRoute, connect your providers there, then test the connection to load its model catalog.', '', 'link')}</section></div>
    <div class="info-strip">${icon('shield')}<span>Each AI task still requires approval. Its approval screen shows the gateway and model. Provider credentials and fallback policies are managed in your selected gateway. OpenRouter requires a key; model support and free quotas vary.</span></div>`;
}

function routingFields(routing = { provider:'direct' }, allowCombos = false) {
  if (state.routing.locked) return `<div data-routing-fields><input type="hidden" name="route" value="omniroute"><input type="hidden" name="model" value="${e(state.routing.defaultModel)}"><p class="route-form-help">OmniRoute-only mode · ${e(state.routing.defaultModel)}. Other connections and CLI accounts are disabled on this server.</p></div>`;
  const selected = routing.comboId ? 'combo:'+routing.comboId : routing.integrationId ? `profile:${routing.integrationId}` : routing.provider;
  const profile = (state.integrations || []).find(p=>p.id === routing.integrationId);
  const models = profile?.models || state.routing.models;
  return `<div data-routing-fields><div class="form-row"><label>Model connection<select name="route"><option value="direct" ${selected === 'direct' ? 'selected':''}>CLI account · no gateway</option><option value="${e(state.routing.provider)}" ${selected === state.routing.provider ? 'selected':''}>${state.routing.provider === 'openrouter' ? 'OpenRouter':'OmniRoute'} · current gateway</option>${allowCombos && !state.routing.locked && state.gateway.running ? state.gateway.combos.filter(c=>c.enabled&&!c.targets.some(t=>t.missing)).map(c=>`<option value="combo:${c.id}" ${selected==='combo:'+c.id?'selected':''}>${e(c.name)} · local combo (Codex)</option>`).join(''):''}${routing.integrationId && !profile ? `<option value="profile:${e(routing.integrationId)}" selected>Removed connection · choose another</option>`:''}${(state.integrations || []).map(p=>`<option value="profile:${e(p.id)}" ${selected === `profile:${p.id}` ? 'selected':''}>${e(p.name)} · saved connection</option>`).join('')}</select></label><label data-model-field ${selected === 'direct' ? 'hidden':''}>Model or combo<input name="model" list="task-route-models" maxlength="200" value="${e(routing.model || (routing.integrationId ? profile?.model || '' : state.routing.defaultModel))}" placeholder="Exact model ID"><datalist id="task-route-models">${models.slice(0,1000).map(model=>`<option value="${e(model)}"></option>`).join('')}</datalist></label></div><p class="route-form-help">Saved connections keep their own endpoint and model. Add more under Apps & gateways. Antigravity uses its own CLI account.</p></div>`;
}
function syncRoutingFields(form) {
  if (!form?.elements.agentId) return;
  const fields = $('[data-routing-fields]', form);
  if (!fields) return;
  fields.hidden = isNative(agent(form.elements.agentId.value));
  if (form.elements.route?.tagName === 'SELECT') {
    const ownAccount = ['antigravity','custom'].includes(agent(form.elements.agentId.value)?.kind);
    for (const option of form.elements.route.options) option.disabled = ownAccount && option.value !== 'direct' || option.value.startsWith('combo:') && agent(form.elements.agentId.value)?.kind!=='codex';
    if (ownAccount || form.elements.route.selectedOptions[0]?.disabled) form.elements.route.value = 'direct';
  }
  for (const field of $$('[data-tool-requirement], [data-tool-requirement-help]', form)) field.hidden = fields.hidden || form.elements.intent?.value === 'ask';
  const picker = $('[data-context-picker]', form);
  if (picker) { picker.hidden = fields.hidden; for (const control of $$('input, select, button', picker)) control.disabled = fields.hidden; }
  const isolation = $('[data-isolation-field]',form);
  if (isolation) {
    isolation.hidden = fields.hidden || form.elements.mode?.value !== 'edit';
    isolation.querySelector('input').disabled = isolation.hidden;
  }
  const modelField = $('[data-model-field]', form);
  if (modelField) modelField.hidden = form.elements.route.value === 'direct' || form.elements.route.value.startsWith('combo:');
}

function openDialog(title, content, wide = false) {
  closeDialog();
  $('#overlay').innerHTML = `<dialog aria-labelledby="dialog-title" class="dialog ${wide ? 'detail-dialog' : ''}"><div class="dialog-heading"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="close-dialog" aria-label="Close dialog">${icon('close')}</button></div><div id="dialog-content">${content}</div></dialog>`;
  const dialog = $('dialog'); dialog.showModal(); dialog.scrollTop = 0;
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeDialog(); } });
}
function closeDialog() { modalTaskId = null; $('dialog')?.close(); $('#overlay').innerHTML = ''; }
function options(items, selected, label = 'name') { return items.map(item => `<option value="${e(item.id)}" ${item.id === selected ? 'selected' : ''}>${e(item[label])}${item.available === false ? ' (not installed)' : ''}</option>`).join(''); }
function taskForm({ agentId, projectId = state.projects.find(p => p.available)?.id || state.projects[0]?.id, parentId = '', routine = false, routineId = '', title = '', description = '', taskLane, routing, requireTools = false, ask = false, tokenBudget, handoffId = '', contextPaths = [], mode = 'review' } = {}) {
  const defaults = !routine && !handoffId ? project(projectId)?.defaults?.[ask ? 'ask' : 'task'] : null;
  const defaultAgent = agent(defaults?.agentId);
  const defaultAllowed = defaultAgent?.enabled && defaultAgent.available && (!state.routing.locked || ['codex','claude'].includes(defaultAgent.kind));
  const explicitAgent = !!agentId;
  agentId ??= defaultAllowed ? defaultAgent.id : ask
    ? state.agents.find(a => !isNative(a) && a.enabled && a.available && (!state.routing.locked || ['codex','claude'].includes(a.kind)))?.id
    : 'agent_scout';
  tokenBudget ??= defaults?.tokenBudget ?? '';
  if (!routing && defaults?.route && !explicitAgent && agentId !== 'agent_scout') routing = defaultRouting(defaults);
  if (ask && !agentId) return toast('Connect an available coding agent first.',true);
  const saved = routineId ? state.routines.find(r => r.id === routineId) : null;
  if (saved) { ({ agentId, projectId, title, description, routing, requireTools } = saved); taskLane = saved.lane; routine = true; }
  const a = agent(agentId);
  const parent = state.tasks.find(t => t.id === parentId);
  const content = `<form id="${routine ? 'routine-form' : 'task-form'}" data-id="${e(routineId)}" data-handoff="${e(handoffId)}"><div class="form-content">
    ${handoffId ? `<input type="hidden" name="handoffId" value="${e(handoffId)}"><p>Review and edit the transfer brief below. It will go to the selected agent after approval. The previous task and its evidence stay linked.</p>` : ''}
    ${ask ? '<input type="hidden" name="intent" value="ask"><p class="route-form-help">One read-only answer. No planner, reviewer or automatic repairs. The agent may read relevant project files.</p>' : ''}<label>${ask ? 'Question' : routine ? 'Routine' : 'Task'} name<input name="title" required maxlength="160" placeholder="What would you like to get done?" value="${e(title)}" autofocus></label>
    <label>Instructions<textarea name="description" rows="4" placeholder="Describe the goal, context, and what a good result looks like…">${e(description)}</textarea></label>
    <div class="form-row"><label>Assign to<select name="agentId">${options(state.agents.filter(a => a.enabled && !a.internal && (!handoffId || !isNative(a)) && (!state.routing.locked || !['custom','antigravity'].includes(a.kind)) && (!ask || ['codex','claude','antigravity','custom'].includes(a.kind))), agentId)}</select></label><label>Project<select name="projectId" ${handoffId ? 'disabled' : ''}>${options(state.projects, projectId)}</select>${handoffId ? `<input type="hidden" name="handoffProjectId" value="${e(projectId)}">` : ''}</label></div>
    ${!routine ? contextPickerMarkup() : ''}
    ${!routine ? `<label>Task token budget <span class="optional">optional</span><input name="tokenBudget" type="number" min="1000" max="100000000" step="1" value="${e(tokenBudget)}" placeholder="e.g. 50000"><small>Total reported input + output across all attempts. Cached input counts once. Blank means unlimited. Usage may arrive late, so this is not an exact billing cap.</small></label>` : ''}
    <div class="form-row"><label>Workstream<select name="lane"><option value="coding" ${(taskLane || (a?.kind === 'health' ? 'operations' : 'coding')) === 'coding' ? 'selected' : ''}>Coding</option><option value="operations" ${(taskLane || (a?.kind === 'health' ? 'operations' : 'coding')) === 'operations' ? 'selected' : ''}>Operations</option></select></label><label>${routine ? 'Repeat every (minutes)' : 'Priority'}${routine ? `<input name="intervalMinutes" type="number" min="1" max="43200" step="1" required value="${saved?.intervalMinutes || 60}" list="routine-intervals"><datalist id="routine-intervals"><option value="60">Hourly</option><option value="360">Every 6 hours</option><option value="1440">Daily</option><option value="10080">Weekly</option></datalist><small>1 minute to 30 days. Changing the interval starts a new countdown.</small>` : '<select name="priority"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select>'}</label></div>
    <label ${ask ? 'hidden' : ''}>AI access mode<select name="mode"><option value="review">Review — analysis without file edits</option><option value="edit">Edit — allow changes in the project</option></select><small>Applies to CLI agents. Built-in checks always read only.</small></label>
    ${!routine && !ask ? '<label class="checkbox-label" data-isolation-field hidden><input type="checkbox" name="isolated">Run in an isolated Git worktree<small>Starts from committed HEAD. Noncommitted and ignored files are excluded. Review and apply changes separately.</small></label>' : ''}
    <label class="checkbox-label" data-tool-requirement ${ask ? 'hidden' : ''}><input type="checkbox" name="requireTools" ${requireTools ? 'checked' : ''}>Require recorded tool activity</label><p class="route-form-help" data-tool-requirement-help>Fail this AI run if it responds without using tools. This does not verify report accuracy.</p>
    ${routingFields(routing,!routine)}
    ${parent ? `<div class="form-note">${icon('link')}Follow-up to ${taskName(parent)}: ${e(parent.title)}<input type="hidden" name="parentId" value="${e(parentId)}"></div>` : ''}
    ${!routine && state.tasks.length ? `<label>Depends on <span class="optional">optional</span><select name="dependsOnId"><option value="">No dependency</option>${options(state.tasks.map(t => ({ id: t.id, name: `${taskName(t)} · ${t.title}` })), '')}</select></label>` : ''}
    <div class="form-note">${icon('shield')} ${routine ? 'Local checks run on schedule. AI routines create a task for your approval each time.' : 'AI runs require your approval. CLI defaults use your CLI account; saved connections use their displayed gateway. Antigravity runs in its native plan/edit mode and uses its own tool settings.'}</div>
     ${routine ? '' : `<label class="checkbox-label"><input name="omitProjectMemory" type="checkbox" ${handoffId ? 'checked' : ''}>Omit project memory from this run</label>
    <button type="button" class="button subtle" data-action="prompt-preview">Preview initial context</button><div data-prompt-preview></div>
    <label class="checkbox-label"><input type="checkbox" name="runNow" checked>Submit for approval after creating</label>`}
    </div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button class="button primary" type="submit">${icon(saved ? 'check' : 'plus')}${saved ? 'Save routine' : routine ? 'Create routine' : 'Create task'}</button></div></form>`;
  openDialog(ask ? 'Quick Ask' : saved ? 'Edit routine' : routine ? 'Create a routine' : parent ? 'Create a follow-up task' : 'Create a task', content);
  const form = $('form', $('#dialog-content'));
  form.elements.mode.value = saved?.mode || (ask ? 'review' : mode);
  if (contextPaths.length && form.elements.contextMode) {
    form.elements.contextMode.value = 'selected';
    form.elements.contextMode.dispatchEvent(new Event('change', {bubbles:true}));
    for (const path of contextPaths) form.contextPicker?.selected.add(path);
    renderContextSelection(form);
  }
  syncRoutingFields($('form', $('#dialog-content')));
}
function projectForm(projectId) {
  const p = projectId ? project(projectId) : null;
  openDialog(p ? 'Edit project' : 'Connect a project', `<form id="project-form" data-id="${e(projectId || '')}"><div class="form-content"><label>Project name<input name="name" value="${e(p?.name)}" placeholder="e.g. Website redesign" required maxlength="80" autofocus></label><label>Local folder path<input name="path" placeholder="/Users/you/Projects/my-project" required value="${e(p?.path || state.server.root)}"><small>The folder must already exist. Changing it resets pending approvals so you can review the new location.</small></label><label>Description<textarea name="description" rows="3" placeholder="What is this project for?">${e(p?.description)}</textarea></label><label>Project memory<textarea name="memory" rows="6" maxlength="4000" placeholder="Architecture, conventions, client preferences, known issues…">${e(p?.memory)}</textarea><small>Up to 4,000 characters, included in future AI runs. Keep this summary short and free of secrets. Memory is saved locally and sent to the selected model.</small></label>${projectDefaultsFields(p)}</div><div class="dialog-footer"><button class="button" type="button" data-action="close-dialog">Cancel</button><button class="button primary" type="submit">${icon('folder')}${p ? 'Save project' : 'Connect folder'}</button></div></form>`);
}
function openTask(taskId) {
  detailTab = 'activity';
  openDialog('Task details', '', true);
  modalTaskId = taskId;
  renderDetail();
}
function renderDetail() {
  const t = state.tasks.find(t => t.id === modalTaskId);
  if (!t || !$('#dialog-content')) return;
  const a = agent(t.agentId);
  const artifacts = state.artifacts.filter(item => item.taskId === t.id);
  const children = state.tasks.filter(item => item.parentId === t.id);
  const commentValue = $('#comment-text')?.value || '';
  const focusedComment = document.activeElement?.id === 'comment-text';
  const oldScroll = $('.log-output')?.scrollTop;
  const content = `<div class="detail-content"><div class="detail-kicker"><span class="mono muted">${taskName(t)}</span>${badge(t.status)}<span class="workstream">${e(t.lane)}</span></div><h2 class="task-detail-title">${e(t.title)}</h2><p class="task-description">${e(t.description || 'No additional instructions.')}</p>
    <div class="detail-meta"><span>${avatar(a, true)}${e(a.name)}</span><span>${icon('folder')}${e(project(t.projectId)?.name)}</span><span>${icon('clock')}${date(t.createdAt)}</span></div>
    <div class="task-scheduling"><label>Priority<select name="taskPriority" data-task-id="${t.id}" ${finished(t) ? 'disabled' : ''}>${['high', 'normal', 'low'].map(p => `<option value="${p}" ${t.priority === p ? 'selected' : ''}>${p[0].toUpperCase() + p.slice(1)}</option>`).join('')}</select></label>${t.waitReason ? `<span>${icon('clock')}${e(t.waitReason)}</span>` : ''}${t.workflowId ? '<a class="text-link" href="#workflows" data-action="close-dialog">View workflow</a>' : ''}</div>
    ${!isNative(a) ? tokenBudgetPanel(t) : ''}
    ${t.deliveryId ? `<div class="form-note">${icon('shield')}Managed by a client delivery. Use delivery controls to restart or change scope. <a href="#deliveries" data-action="close-dialog">Open deliveries</a></div>` : ''}
    ${!isNative(a) && t.intent !== 'ask' ? `<div class="task-scheduling"><label class="checkbox-label"><input type="checkbox" name="taskRequireTools" data-task-id="${t.id}" ${t.requireTools ? 'checked' : ''} ${t.deliveryId || !['queued', 'done', 'failed', 'cancelled'].includes(t.status) || t.stopping ? 'disabled' : ''}>Require tool activity for this task’s next run</label>${t.runs ? `<span>${t.toolActivityCount == null ? 'Tool activity was not recorded for this run' : `${t.toolActivityCount} recorded tool actions`}</span>` : ''}</div>` : ''}
    ${['omniroute','openrouter','compatible'].includes((t.routeSnapshot || t.routing)?.provider) ? `<div class="task-route">${icon('link')}${e((t.routeSnapshot || t.routing).name || (t.routeSnapshot || t.routing).provider)} <code>${e((t.routeSnapshot || t.routing).model)}</code><span>${e(t.routeSnapshot?.baseUrl || t.routing?.baseUrl || state.routing.baseUrl)}</span></div>` : ''}
    ${t.routeSnapshot?.comboId ? `<div class="form-note">Combo · ${e(t.routeSnapshot.strategy)}. Requests may reach each listed destination.<ul>${t.routeSnapshot.targets.map(p=>`<li>${e(p.baseUrl)} · ${e(p.model)}</li>`).join('')}</ul></div>`:''}
    ${t.adapterSnapshot ? `<details class="panel project-card"><summary>Approved custom executable & permissions</summary><p>This executable uses its own tools and account. Review mode is an instruction and configured CLI mode, not an Ultharness filesystem sandbox. ${t.adapterSnapshot.input === 'argument' ? 'Prompt text is passed as an argument and may be visible in process listings.' : 'The prompt is delivered on stdin.'}</p><code>${e(t.adapterSnapshot.command)}</code><pre class="report-output">${e(JSON.stringify(t.mode === 'edit' ? t.adapterSnapshot.editArgs : t.adapterSnapshot.reviewArgs,null,2))}</pre><p>Output: ${e(t.adapterSnapshot.output)} · Environment references: ${e(Object.values(t.adapterSnapshot.environment).join(', ') || 'None')}</p></details>` : ''}
    ${isolatedTaskPanel(t)}
    ${t.handoffId ? `<p class="form-note">Continued from <button class="text-button" data-task="${e(t.handoffId)}">${e(state.tasks.find(item=>item.id === t.handoffId)?.title || 'previous task')}</button></p>` : ''}
    ${finished(t) && !t.stopping && !isNative(a) && (!t.isolated || t.appliedAt) ? `<button class="button subtle" data-action="task-handoff" data-id="${t.id}">Continue with another agent</button>` : ''}
    ${t.contextMode === 'selected'  ? `<div class="task-context-summary"><strong>Focused context</strong>${t.contextPaths.map(p => `<code>${e(p)}</code>`).join('')}</div>` : ''}${t.checkpointError ? `<p class="route-form-help">${e(t.checkpointError)}</p>` : ''}${t.checkpointId ? `<button class="button" data-action="checkpoint-diff" data-id="${t.checkpointId}">View changes & rollback</button>` : ''}${t.memorySnapshot ? `<details><summary>Project memory used for this run</summary><pre class="report-output">${e(t.memorySnapshot)}</pre></details>` : ''}${t.error ? `<div class="error-box">${icon('close')}<span>${e(t.error)}</span></div>` : ''}
    ${t.status === 'approval' ? `<div class="approval-box"><div class="approval-title">${icon('shield')}Review this run</div><p><strong>${e(a.name)}</strong> will receive these instructions and run in <code>${e(project(t.projectId)?.path)}</code>.</p><p>${t.mode === 'edit' ? 'This task permits workspace file changes.' : 'This task is configured for review without file edits.'} ${['omniroute','openrouter','compatible'].includes(t.routeSnapshot?.provider) ? 'Model requests go through the gateway endpoint shown above using its configured providers.' : 'Provider usage uses your existing CLI account.'}</p>${tokenBudgetWarning(t)}<button class="button subtle" data-action="approved-prompt" data-id="${t.id}">See initial context</button><div data-approved-prompt></div><div class="approval-actions"><button class="button primary" data-action="task-approve" data-id="${t.id}">${icon('check')}Approve & run</button><button class="button" data-action="task-reject" data-id="${t.id}">Decline</button></div></div>` : ''}
    ${t.dependsOnId ? `<button class="dependency" data-task="${t.dependsOnId}">${icon('link')}Depends on ${e(state.tasks.find(item => item.id === t.dependsOnId)?.title)}</button>` : ''}
    <div class="detail-actions">${!t.deliveryId && !t.appliedAt && !t.workspaceUnavailable && ['queued', 'failed', 'cancelled', 'done'].includes(t.status) ? `<button class="button ${t.status === 'queued' ? 'primary' : ''}" data-action="task-run" data-id="${t.id}" ${t.stopping ? 'disabled' : ''}>${icon('play')}${t.stopping ? 'Stopping previous run…' : t.status === 'queued' ? 'Run task' : 'Run again'}</button>` : ''}${!finished(t) && t.status !== 'approval' ? `<button class="button danger-text" data-action="task-cancel" data-id="${t.id}">${icon('close')}Cancel task</button>` : ''}<button class="button" data-action="follow-up" data-id="${t.id}">${icon('plus')}Create follow-up</button>${t.usage ? `<span class="cost">${Number(t.usage.input_tokens || 0).toLocaleString()} input · ${Number(t.usage.cached_input_tokens || 0).toLocaleString()} cached · ${Number(t.usage.output_tokens || 0).toLocaleString()} output</span>` : '<span class="cost">Tokens not reported yet</span>'}${Number.isFinite(t.costUsd) ? `<span class="cost">Reported cost: $${t.costUsd.toFixed(4)}</span>` : ''}</div>
    ${children.length ? `<div class="subtasks"><h4>Follow-up tasks</h4>${children.map(child => `<button data-task="${child.id}">${icon('tasks')}<span>${e(child.title)}</span>${badge(child.status)}</button>`).join('')}</div>` : ''}
    <div class="tabs detail-tabs"><button class="tab ${detailTab === 'activity' ? 'active' : ''}" data-detail-tab="activity">${icon('terminal')}Live log <span>${t.logs.length}</span></button><button class="tab ${detailTab === 'output' ? 'active' : ''}" data-detail-tab="output">${icon('file')}Output <span>${artifacts.length}</span></button><button class="tab ${detailTab === 'notes' ? 'active' : ''}" data-detail-tab="notes">Notes <span>${t.comments.length}</span></button></div>
    ${detailTab === 'activity' ? `<div class="log-output">${t.logs.length ? t.logs.map(l => `<div class="log-line ${e(l.channel)}"><time>${new Date(l.at).toLocaleTimeString([], { hour12: false })}</time><pre>${e(l.text)}</pre></div>`).join('') : `<div class="log-empty">${icon('terminal')} ${t.status === 'approval' ? 'Logs will appear after you approve this run.' : 'No output yet. Submit this task to get started.'}</div>`}</div>` : detailTab === 'output' ? (artifacts.length ? artifacts.map(item => `<div class="report-toolbar"><strong>${e(item.name)}</strong><a class="button subtle" href="/api/artifacts/${item.id}">${icon('down')}Download</a></div><pre class="report-output">${e(item.content)}</pre>`).join('') : '<div class="tab-empty">Completed tasks save their report here.</div>') : `<div class="notes-list">${t.comments.map(comment => `<div class="note"><strong>You <time>${date(comment.at)}</time></strong><p>${e(comment.text)}</p></div>`).join('')}</div><form id="comment-form" data-id="${t.id}"><textarea id="comment-text" name="text" required placeholder="Add context, a decision, or a note…" rows="3">${e(commentValue)}</textarea><button class="button subtle" type="submit">Add note</button></form>`}
    </div>`;
  $('#dialog-content').innerHTML = content;
  if (focusedComment) { $('#comment-text')?.focus(); $('#comment-text')?.setSelectionRange(commentValue.length, commentValue.length); }
  const log = $('.log-output');
  if (log && oldScroll != null) log.scrollTop = oldScroll;
}

document.addEventListener('click', async event => {
  const task = event.target.closest('[data-task]');
  if (task) { openTask(task.dataset.task); return; }
  const laneButton = event.target.closest('[data-lane]');
  if (laneButton) { lane = laneButton.dataset.lane; render(); return; }
  const tab = event.target.closest('[data-detail-tab]');
  if (tab) { detailTab = tab.dataset.detailTab; renderDetail(); return; }
  const trigger = event.target.closest('[data-action]');
  if (!trigger || trigger.disabled) return;
  const action = trigger.dataset.action; const id = trigger.dataset.id;
  try {
    if (action === 'project-open') return await openEditor(id);
    if (action === 'project-list') { editingProject = null; render(); return; }
    if (action.startsWith('gw-')) {
      event.preventDefault();
      if (trigger.tagName==='BUTTON') trigger.disabled=true;
      return await gateway.click(trigger);
    }
    if (action === 'toggle-menu') { mobileMenuOpen = !mobileMenuOpen; render(); (mobileMenuOpen ? $('.nav-item.selected') : $('.mobile-menu-toggle'))?.focus(); return; }
    if (action === 'open-search') return openSearch();
    if (action === 'search-navigate') { closeDialog(); mobileMenuOpen = false; navigate(trigger.dataset.view); return; }
    if (action === 'open-delivery') { closeDialog(); mobileMenuOpen = false; deliveryFilter = 'all'; navigate('deliveries'); document.getElementById(id)?.scrollIntoView({ block: 'center' }); return; }
    if (action === 'delivery-filter') { deliveryFilter = trigger.dataset.filter; render(); return; }
    if (action === 'close-dialog') return closeDialog();
    if (action === 'new-mission') return missionForm();
    if (action === 'watch-mission') { liveDeliveryId = id; sessionStorage.setItem('uh-live-delivery', id); closeDialog(); navigate('live'); return; }
    if (action === 'mission-preview') {
      const result = await api(`deliveries/${id}/preview`);
      openDialog('Live site preview', `<div class="preview-note">Static websites and built output reload when files change. Interactive development servers are not started by this preview.</div><iframe class="mission-preview-frame" sandbox="allow-scripts" src="${e(result.url)}" title="Live project preview"></iframe>`, true); return;
    }
    if (action === 'new-delivery' || action === 'delivery-example') return deliveryForm(null, action === 'delivery-example');
    if (action === 'new-connection') return connectionForm();
    if (action === 'delivery-revise') return deliveryForm(state.deliveries.find(d => d.id === id));
    if (action === 'delivery-review-scope') return deliveryScope(state.deliveries.find(d => d.id === id));
    if (action === 'delivery-request-changes') return openDialog('Request changes', `<form id="delivery-feedback-form" data-id="${id}"><div class="form-content"><label>What needs to change?<textarea name="feedback" rows="5" required maxlength="10000" autofocus></textarea></label><p class="route-form-help">The next cycle will use this feedback and require a new run approval.</p></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button primary">Save feedback</button></div></form>`);
    if (action === 'context-browse') return loadContext(trigger.closest('form'), trigger.dataset.path);
    if (action === 'context-remove') { const form = trigger.closest('form'); form.contextPicker.selected.delete(trigger.dataset.path); renderContextSelection(form); return; }
    if (action === 'task-template') {
      const preset = starterPresets()[id];
      const runner = state.agents.find(a=>a.kind === 'codex' && a.available && a.enabled) || state.agents.find(a=>!isNative(a) && a.available && a.enabled);
      if (!runner) return toast('Connect and enable a coding agent first.',true);
      return taskForm({agentId:runner.id,title:preset.title,description:preset.description,tokenBudget:preset.budget,ask:preset.ask});
    }
    if (action === 'comparison-new') return comparisonForm();
    if (action === 'comparison-open') return showComparison(id);
    if (action === 'worktree-review') return reviewWorktree(id);
    if (action === 'worktree-apply') {
      await api(`tasks/${id}/worktree-apply`,{tree:trigger.dataset.tree,target:trigger.dataset.target,targetHead:trigger.dataset.head});
      closeDialog(); await refresh(); openTask(id); return toast('Changes applied to the main workspace. A recovery checkpoint was saved.');
    }
    if (action === 'worktree-verify') return openDialog('Run local verification', `<form id="worktree-verify-form" data-id="${e(id)}"><div class="form-content"><p>Runs the project npm script inside this task’s worktree. Review the script first. It can execute project code with your Mac user’s permissions.</p><label>npm script<input name="script" required placeholder="check" value="check"></label></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button primary">Run script</button></div></form>`);
    if (action === 'template-use') return workflowForm(null,state.workflowTemplates.find(t=>t.id === id));
    if (action === 'template-export') {
      const template = state.workflowTemplates.find(t=>t.id === id);
      return openDialog('Share workflow template',`<div class="form-content"><p>Copy or save this JSON. Review instructions for private information before sharing.</p><textarea rows="16" readonly>${e(JSON.stringify({format:'ultharness-workflow',version:1,template},null,2))}</textarea></div>`,true);
    }
    if (action === 'template-import') return openDialog('Import workflow template',`<form id="template-import-form"><div class="form-content"><label>Template JSON<textarea name="json" rows="12" required></textarea></label><p>Review imported instructions and choose agents and a model connection before creating a workflow.</p></div><div class="dialog-footer"><button class="button primary" type="submit">Review template</button></div></form>`,true);
    if (action === 'backup-restore') return openDialog('Restore workspace backup',`<form id="backup-restore-form"><div class="form-content"><p>This replaces your task history, project settings, and templates. A recovery copy of your current workspace is saved locally. All restored routines and workflows will be paused. Project files, Git worktrees and keys are separate from the backup.</p><label>Workspace JSON<input name="file" type="file" accept=".json,application/json" required></label><label>Type RESTORE to confirm<input name="confirm" required autocomplete="off"></label></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button danger-text">Restore workspace</button></div></form>`,true);
    if (action === 'setup-guide') return connectionGuide();
    if (action === 'setup-agent') return connectionGuide(id);
    if (action === 'setup-trial') {
      const runner = agent(id || 'agent_codex');
      if (!runner?.available || !runner.enabled) return toast('Install and enable the selected agent first.',true);
      const gateway = state.integrations.find(p=>p.id === trigger.dataset.gateway);
      return taskForm({agentId:runner.id, ask:true, title:'Check model access', description:'Reply with ULTHARNESS_READY. Keep the response to one line. Do not read files or use tools.',
        tokenBudget:1000, routing:gateway ? {provider:gateway.provider,integrationId:gateway.id,model:gateway.model} : {provider:'direct'}});
    }
    if (action === 'prompt-preview') {
      const form = trigger.closest('form');
      const payload = taskPayload(form);
      const result = await api('tasks/preview', payload);
      if (!form.isConnected || JSON.stringify(payload) !== JSON.stringify(taskPayload(form))) return;
      const target = $('[data-prompt-preview]', form);
      target.innerHTML = result.local ? '<p>This local check sends no model prompt.</p>' : promptMarkup(result);
      return;
    }
    if (action === 'approved-prompt') {
      const result = await api(`tasks/${id}/prompt`);
      const target = $('[data-approved-prompt]');
      if (target) target.innerHTML = result.local ? '<p>This local check sends no model prompt.</p>' : promptMarkup(result);
      return;
    }
    if (action === 'task-handoff') {
      const result = await api(`tasks/${id}/handoff`);
      const source = state.tasks.find(t=>t.id === id);
      const runners = state.agents.filter(a=>a.available && a.enabled && !isNative(a) && (!state.routing.locked || ['codex','claude'].includes(a.kind)));
      const next = runners.find(a=>a.id !== source.agentId) || runners[0];
      if (!next) return toast('Connect an available agent first.',true);
      return taskForm({agentId:next.id,projectId:result.projectId,handoffId:id,title:`Continue: ${source.title}`.slice(0,160),description:result.brief,ask:result.intent === 'ask',mode:result.mode,contextPaths:result.contextPaths});
    }
    if (action === 'keychain-key') {
      const bridge = window.webkit?.messageHandlers?.gatewayCredential;
      if (!bridge) return toast('Install the Mac app to use Keychain.',true);
      bridge.postMessage(id);
      return;
    }
    if (action === 'adapter-add') return adapterForm();
    if (action === 'adapter-edit') return adapterForm(id);
    if (action === 'adapter-import') return openDialog('Import an agent adapter', `<form id="adapter-import-form"><div class="form-content"><label>Adapter JSON<textarea name="configuration" rows="12" required></textarea></label><p>Import opens a reviewable form. It does not run commands or import account credentials.</p></div><div class="dialog-footer"><button class="button primary">Review configuration</button></div></form>`,true);
    if (action === 'adapter-export') return openDialog('Export agent configuration', `<div class="form-content"><p>Metadata and environment variable names only. Review before sharing; paths and arguments may contain private information.</p><textarea rows="16" readonly>${e(JSON.stringify(agent(id).adapter,null,2))}</textarea></div>`,true);
    if(action==='local-library')return await localLibrary();
    if(['discover-agents','free-refresh','omni-browse'].includes(action)){
      const label=trigger.textContent;
      trigger.disabled=true;trigger.textContent='Checking catalog…';
      try{
        if(action==='omni-browse'||id==='omniroute'){
          await api('routing/test',{});
          await refresh();
          if(action==='omni-browse')return browseGatewayModels();
        }
        if(action==='discover-agents')return await discoverAgents(id);
        const free=state.integrations.find(p=>p.preset==='openrouter-free') ||
          await api('integrations',{preset:'openrouter-free',model:'openrouter/free'});
        const result=await api('integrations/'+free.id+'/test',{});
        toast(result.models.length+' free options found.');
      }finally{trigger.textContent=label;trigger.disabled=false;await refresh();}
      return;
    }
    if(action==='free-task'){
      const p=state.integrations.find(t=>t.id===id);
      if(!p.keyConfigured){window.webkit.messageHandlers.gatewayCredential.postMessage(id);return;}
      return taskForm({agentId:'agent_codex',ask:true,routing:{provider:p.provider,integrationId:p.id,model:$('#free-choice').value}});
    }
    if (action === 'integration-add') return integrationForm(trigger.dataset.preset || 'custom');
    if (action === 'integration-edit') return integrationForm(null,id);
    if (action === 'integration-test') { await api(`integrations/${id}/test`,{}); await refresh(); return toast('Model catalog reachable. Inference has not been tested.'); }
    if (action === 'integration-delete') { await api(`integrations/${id}/delete`,{}); await refresh(); return toast('Saved connection removed. Existing task approvals retain their endpoint.'); }
    if (action === 'integration-use') { const p = state.integrations.find(p=>p.id === id); return taskForm({agentId:'agent_codex',ask:true,routing:{provider:p.provider,integrationId:p.id,model:p.model}}); }
    if (action === 'integration-import') return openDialog('Import gateway connections', `<form id="integration-import-form"><div class="form-content"><label>Connection JSON<textarea name="connections" rows="10" required placeholder='[{"preset":"ollama","name":"My local models","baseUrl":"http://127.0.0.1:11434/v1","model":"your-model-id"}]'></textarea></label><p class="route-form-help">Import up to 20 connection objects. Include metadata and optional credentialEnv names; add secret keys separately after import. This does not import accounts, install apps or read their credentials.</p></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button primary">Import connections</button></div></form>`,true);
    if (action === 'mission-budget-save') {
      await api(`deliveries/${id}/budget`, {tokenBudget: $('#mission-token-budget').value});
      await refresh(); return deliveryScope(state.deliveries.find(d=>d.id === id));
    }
    if (action === 'task-budget-save') {
      await api(`tasks/${id}/budget`, { tokenBudget: $('#task-token-budget').value });
      await refresh(); return openTask(id);
    }
    if (action === 'new-ask') return quickAsk();
    if (action === 'checkpoint-new') { await api(`projects/${id}/checkpoint`, {}); await refresh(); return toast('Checkpoint saved.'); }
    if (action === 'checkpoint-diff') return showCheckpoint(id);
    if (action === 'checkpoint-confirm-restore') {
      return openDialog('Restore project files?', `<div class="form-content"><p>Restore all changes from the reviewed diff, including manual edits. A recovery checkpoint is saved first.</p></div><div class="dialog-footer"><button class="button" data-action="checkpoint-diff" data-id="${e(id)}">Back to review</button><button class="button danger-text" data-action="checkpoint-restore" data-id="${e(id)}" data-tree="${e(trigger.dataset.tree)}">Restore files</button></div>`);
    }
    if (action === 'checkpoint-keep') { await api(`checkpoints/${id}/keep`, {currentTree:trigger.dataset.tree}); closeDialog(); await refresh(); return toast('Review recorded. Files kept as shown.'); }
    if (action === 'checkpoint-restore') { await api(`checkpoints/${id}/restore`, { currentTree: trigger.dataset.tree }); closeDialog(); await refresh(); return toast('Checkpoint restored. A recovery checkpoint was saved.'); }
    if (action === 'new-task') return taskForm();
    if (action === 'agent-task') return taskForm({ agentId: id });
    if (action === 'project-task') return taskForm({ projectId: id });
    if (action === 'new-routine') return taskForm({ routine: true, agentId: 'agent_pulse', title: 'Hourly system health', description: 'Check local disk space, memory, and system load.' });
    if (action === 'new-project') return projectForm();
    if (action === 'project-edit') return projectForm(id);
    if (action === 'routine-edit') return taskForm({ routineId: id });
    if (action === 'new-workflow' || action === 'workflow-recipe') return workflowForm(trigger.dataset.recipe);
    if (action === 'workflow-add-step') {
      if ($$('#workflow-step-list .workflow-step-form').length >= 8) return toast('A workflow supports up to eight steps.', true);
      $('#workflow-step-list').insertAdjacentHTML('beforeend', workflowStep({ agentId: 'agent_codex', requireTools: true })); return;
    }
    if (action === 'workflow-remove-step') {
      if ($$('#workflow-step-list .workflow-step-form').length <= 2) return toast('Keep at least two steps.', true);
      trigger.closest('fieldset').remove(); return;
    }
    if (action === 'provider-filter') { providerFilter = trigger.dataset.prefix; render(); return; }
    if (action === 'model-demo') {
      const runner = state.agents.find(a => a.kind === 'codex' && a.available && a.enabled) || state.agents.find(a => a.kind === 'claude' && state.routing.provider === 'omniroute' && a.available && a.enabled);
      if (!runner) return toast('Install and enable Codex or Claude to run a model demo.', true);
      return taskForm({ agentId: runner.id, title: `Try ${trigger.dataset.model}`.slice(0, 160), description: 'Reply with ULTHARNESS_READY and one short sentence introducing yourself. Do not use tools, read files, or change anything. This is a short model connection demo.', routing: { provider: state.routing.provider || 'omniroute', model: trigger.dataset.model } });
    }
    if (action === 'follow-up') { const t = state.tasks.find(t => t.id === id); return taskForm({ projectId: t.projectId, agentId: t.agentId, parentId: id, taskLane: t.lane, routing: t.routing, requireTools: t.requireTools }); }
    if (action === 'approvals') {
      const awaiting = state.tasks.filter(t => t.status === 'approval');
      if (awaiting.length) openDialog('Approval inbox', `<div class="approvals-list">${awaiting.map(t => `<button data-task="${t.id}"><span class="event-icon warning">${icon('shield')}</span><div><strong>${e(t.title)}</strong><small>${e(agent(t.agentId)?.name)} · ${e(t.mode)} · ${e(project(t.projectId)?.name)}</small></div>${icon('chevron')}</button>`).join('')}</div>`);
      else toast('No tasks are waiting for approval.');
      return;
    }
    trigger.disabled = true;
    if (['delivery-approve', 'delivery-pause', 'delivery-accept'].includes(action)) { await api(`deliveries/${id}/${action.slice(9)}`, {}); closeDialog(); await refresh(); toast(action === 'delivery-approve' ? 'Delivery cycle started. Follow progress and evidence here.' : action === 'delivery-accept' ? 'Delivery accepted.' : 'Delivery stopped.'); }
    else if (action.startsWith('connection-')) { await api(`connections/${id}/${action.slice(11)}`, {}); await refresh(); }
    else if (action === 'routing-model') { await api('routing', { defaultModel: trigger.dataset.model }); if ($('#routing-form')) $('#routing-form').elements.defaultModel.value = trigger.dataset.model; await refresh(); toast('Default model updated.'); }
    else if (action.startsWith('task-')) { await api(`tasks/${id}/${action.slice(5)}`, {}); await refresh(); }
    else if (action === 'agent-toggle') { await api(`agents/${id}/toggle`, {}); await refresh(); }
    else if (action === 'workflow-toggle') { await api(`workflows/${id}/toggle`, {}); await refresh(); }
    else if (action === 'routine-toggle') { await api(`routines/${id}/toggle`, {}); await refresh(); }
    else if (action === 'routine-run') { const t = await api(`routines/${id}/run`, {}); await refresh(); openTask(t.id); }
    else if (action === 'quick-health' || action === 'quick-scout') {
      const t = await api('tasks', { title: action === 'quick-health' ? 'Check local system health' : 'Inspect workspace', description: action === 'quick-health' ? 'Read local disk, memory, and load metrics.' : 'Map the workspace structure, package scripts, and Git status.', agentId: action === 'quick-health' ? 'agent_pulse' : 'agent_scout', lane: action === 'quick-health' ? 'operations' : 'coding', projectId: state.projects[0].id, runNow: true });
      await refresh(); openTask(t.id);
    }
  } catch (err) { toast(err.message, true); }
  finally { if (trigger.isConnected) trigger.disabled = false; }
});
document.addEventListener('input', event => {
  gateway.input(event.target);
  const preview = event.target.form?.querySelector('[data-prompt-preview]');
  if (preview?.innerHTML) preview.replaceChildren();
  if (event.target.id === 'context-filter') renderContextEntries(event.target.form);
  if (event.target.id === 'overview-aim') missionDraft = event.target.value;
  if (event.target.id === 'command-search') renderSearch(event.target.value);
  if (event.target.id === 'search') { query = event.target.value; render(); }
  if (event.target.id === 'model-search') { modelQuery = event.target.value; filterModels(); }
});
document.addEventListener('change', async event => {
  const form = event.target.form;
  if (form?.id === 'task-form' && event.target.name === 'contextMode') {
    $('[data-context-browser]', form).hidden = event.target.value !== 'selected';
    if (event.target.value === 'selected') await loadContext(form, '');
  }
  if (form?.id === 'task-form' && event.target.name === 'projectId') {
    const defaults = project(form.elements.projectId.value)?.defaults?.[form.elements.intent?.value === 'ask' ? 'ask' : 'task'];
    if (defaults) {
      const preferred = agent(defaults.agentId);
      if (preferred?.available && preferred.enabled && [...form.elements.agentId.options].some(option=>option.value === preferred.id)) form.elements.agentId.value = preferred.id;
      if (form.elements.route.tagName === 'SELECT' && defaults.route && [...form.elements.route.options].some(option=>option.value === defaults.route)) {
        form.elements.route.value = defaults.route;
        form.elements.route.dispatchEvent(new Event('change',{bubbles:true}));
        if (defaults.model) form.elements.model.value = defaults.model;
      }
      if (defaults.tokenBudget) form.elements.tokenBudget.value = defaults.tokenBudget;
      syncRoutingFields(form);
    }
    form.contextPicker = null; renderContextSelection(form);
    if (form.elements.contextMode.value === 'selected') await loadContext(form, '');
  }
  if (event.target.matches('[data-context-choice]')) {
    const selected = form.contextPicker.selected;
    if (event.target.checked && selected.size >= 20) { event.target.checked = false; return toast('Select at most 20 files or folders.', true); }
    if (event.target.checked) selected.add(event.target.value); else selected.delete(event.target.value);
    renderContextSelection(form);
  }
  if (event.target.name === 'intent' && event.target.closest('#aim-launch-form')) composerIntent = event.target.value;
  if (event.target.name === 'provider' && event.target.form?.id === 'routing-form') {
    const form = event.target.form;
    form.elements.baseUrl.value = event.target.value === 'openrouter' ? 'https://openrouter.ai/api/v1' : 'http://127.0.0.1:20128/v1';
    form.elements.defaultModel.value = ''; form.elements.apiKey.value = '';
  }
  if (event.target.form?.id === 'connection-form') syncConnectionForm(event.target.form);
  if (event.target.name === 'route') {
    const profile = (state.integrations || []).find(p=>`profile:${p.id}` === event.target.value);
    const model = event.target.form?.elements.model;
    if (model) { model.value = profile ? profile.model : (event.target.value === 'direct' || event.target.value.startsWith('profile:') ? '' : state.routing.defaultModel); const list = $('#task-route-models',event.target.form); if(list) list.innerHTML = (profile?.models || state.routing.models).slice(0,1000).map(m=>`<option value="${e(m)}"></option>`).join(''); }
  }
  if (event.target.name === 'route' && ['delivery-form','mission-form'].includes(event.target.form?.id)) $('[data-model-field]', event.target.form).hidden = event.target.value === 'direct';
  if (['agentId', 'route','mode'].includes(event.target.name)) syncRoutingFields(event.target.form);
  if (['builderId','reviewerId'].includes(event.target.name) && form?.elements.route?.tagName === 'SELECT') {
    const ownAccount = [form.elements.builderId?.value,form.elements.reviewerId?.value].some(id=>agent(id)?.kind === 'antigravity');
    for (const option of form.elements.route.options) option.disabled = ownAccount && option.value !== 'direct';
    if (ownAccount) { form.elements.route.value = 'direct'; $('[data-model-field]',form).hidden = true; }
  }
  if (event.target.name === 'route' && event.target.form?.id === 'workflow-form') $('[data-model-field]', event.target.form).hidden = event.target.value === 'direct';
  if (event.target.name === 'taskRequireTools') {
    try { await api(`tasks/${event.target.dataset.taskId}/requirements`, { requireTools: event.target.checked }); await refresh(); }
    catch (err) { toast(err.message, true); await refresh(); }
  }
  if (event.target.name === 'taskPriority') {
    try { await api(`tasks/${event.target.dataset.taskId}/priority`, { priority: event.target.value }); await refresh(); }
    catch (err) { toast(err.message, true); await refresh(); }
  }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id==='gw-form') { event.preventDefault(); return gateway.submit(form); }
  if (form.id === 'aim-launch-form') {
    event.preventDefault();
    missionDraft = form.elements.aim.value;
    if (form.elements.intent.value === 'ask') quickAsk(missionDraft); else missionForm(missionDraft);
    return;
  }
  if (!['comparison-form','worktree-verify-form','template-import-form','backup-restore-form','daily-budget-form','adapter-form','adapter-import-form','integration-form','integration-import-form','mission-form', 'task-form', 'routine-form', 'project-form', 'workflow-form', 'comment-form', 'routing-form', 'delivery-form', 'connection-form', 'delivery-feedback-form'].includes(form.id)) return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const submitButtons = [...form.querySelectorAll('button[type="submit"]')]; submitButtons.forEach(button => button.disabled = true);
  try {
    if (form.id === 'daily-budget-form') {
      await api('settings/daily-budget',{tokenBudget:values.tokenBudget}); await refresh(); return toast('Daily token allowance saved.');
    }
    if (form.id === 'comparison-form') {
      const candidates = ['a','b'].map(key=>({agentId:values[key+'Agent'],route:values[key+'Route'],model:values[key+'Model']}));
      const comparison = await api('comparisons',{...values,candidates});
      closeDialog(); await refresh(); navigate('projects'); return showComparison(comparison.id);
    }
    if (form.id === 'worktree-verify-form') {
      const result = await api(`tasks/${form.dataset.id}/worktree-verify`,{script:values.script});
      closeDialog(); await refresh(); return openTask(result.id);
    }
    if (form.id === 'template-import-form') {
      const data = JSON.parse(values.json);
      if (data.format !== 'ultharness-workflow' || data.version !== 1 || !data.template?.title || !Array.isArray(data.template.steps) || data.template.steps.length < 2 || data.template.steps.length > 8) throw new Error('Choose a valid Ultharness workflow template.');
      return workflowForm(null,data.template);
    }
    if (form.id === 'backup-restore-form') {
      if(editor?.dirty()) throw new Error('Save or discard edits and end active terminals before restoring a backup.');
      if (values.confirm !== 'RESTORE') throw new Error('Type RESTORE to confirm.');
      if (!values.file || values.file.size > 49*1024*1024) throw new Error('Choose a workspace backup smaller than 49 MB.');
      const document = JSON.parse(await values.file.text());
      const result = await api('workspace/restore',{document,confirm:values.confirm});
      closeDialog(); await refresh(); navigate('overview'); return toast('Workspace restored. Recovery copy: '+result.backupPath);
    }
    if (form.id === 'integration-import-form') {
      let connections; try { connections = JSON.parse(values.connections); } catch { throw new Error('Enter valid connection JSON.'); }
      await api('integrations/import',Array.isArray(connections) ? {connections} : {connection:connections}); closeDialog(); await refresh(); return toast('Connections imported. Add keys and test their catalogs.');
    }
    if (form.id === 'adapter-form') {
      let reviewArgs, editArgs, environment;
      try { reviewArgs = JSON.parse(values.reviewArgs); editArgs = values.editArgs.trim() ? JSON.parse(values.editArgs) : null; environment = JSON.parse(values.environment || '{}'); } catch { throw new Error('Arguments and environment mappings must be valid JSON.'); }
      await api(form.dataset.id ? `adapters/${form.dataset.id}/update` : 'adapters', {...values,reviewArgs,editArgs,environment});
      closeDialog(); await refresh(); return toast('Agent saved. Its CLI account and permissions remain managed by the installed tool.');
    }
    if (form.id === 'adapter-import-form') {
      let configuration; try { configuration = JSON.parse(values.configuration); } catch { throw new Error('Paste a valid JSON adapter object.'); }
      return adapterForm(null,configuration);
    }
    if (form.id === 'integration-form') {
      const p = await api(form.dataset.id ? `integrations/${form.dataset.id}/update` : 'integrations',{...values,clearKey:values.clearKey === 'on'});
      form.elements.apiKey.value = ''; closeDialog(); await refresh(); return toast(`${p.name} saved. Choose it when creating a task.`);
    }
    if (form.id === 'mission-form') {
      const delivery = await api('missions', { ...values, references: values.references.split('\n').map(v => v.trim()).filter(Boolean), connectionIds: new FormData(form).getAll('connectionIds'), maxRepairs: values.runPolicy === 'persistent' ? 100 : 3, maxMinutes: Number(values.maxMinutes) });
      missionDraft = ''; liveDeliveryId = delivery.id; sessionStorage.setItem('uh-live-delivery', delivery.id); closeDialog(); await refresh(); navigate('live'); return;
    }
    if (form.id === 'delivery-form') {
      const lines = value => value.split('\n').map(v => v.trim()).filter(Boolean);
      await api('deliveries', { ...values, criteria: lines(values.criteria), checks: [...lines(values.files).map(line => { const [file, ...rest] = line.split(' :: '); return { kind: 'file', file, contains: rest.join(' :: ') }; }), ...lines(values.scripts).map(script => ({ kind: 'npm', script }))], connectionIds: new FormData(form).getAll('connectionIds'), maxRepairs: Number(values.maxRepairs) });
      closeDialog(); await refresh(); navigate('deliveries'); toast('Brief saved. Review & start when ready.'); return;
    }
    if (form.id === 'connection-form') {
      let args = [];
      if (values.kind === 'mcp' && values.transport === 'stdio') { try { args = JSON.parse(values.args); } catch { throw new Error('MCP arguments must be a valid JSON array.'); } }
      await api('connections', { ...values, args, tools: values.tools.split(',').map(v => v.trim()).filter(Boolean) });
      closeDialog(); await refresh(); navigate('connections'); toast('Connection saved. Select it in a client brief.'); return;
    }
    if (form.id === 'delivery-feedback-form') { await api(`deliveries/${form.dataset.id}/reject`, values); closeDialog(); await refresh(); return; }
    if (form.id === 'routing-form') {
      await api('routing', { ...values, clearKey: values.clearKey === 'on' });
      // Clear the entered secret before any render or connection error.
      form.elements.apiKey.value = '';
      if (event.submitter?.value === 'test') await api('routing/test', {});
      await refresh(); toast(event.submitter?.value === 'test' ? 'Gateway connected. Model catalog loaded.' : 'Routing settings saved.'); return;
    }
    if (form.id === 'comment-form') { await api(`tasks/${form.dataset.id}/comment`, values); $('#comment-text').value = ''; await refresh(); return; }
    let result;
    if (form.id === 'task-form') { result = await api('tasks', taskPayload(form)); form.editorCreated?.(result); }
    if (form.id === 'routine-form') result = await api(form.dataset.id ? `routines/${form.dataset.id}/update` : 'routines', { ...values, intervalMinutes: Number(values.intervalMinutes), requireTools: values.requireTools === 'on' });
    if (form.id === 'project-form' && form.dataset.id && project(form.dataset.id)?.path!==values.path && editor?.dirty(form.dataset.id)) throw new Error('Save or discard edits and end active terminals before changing folders.');
    if (form.id === 'project-form') result = await api(form.dataset.id ? `projects/${form.dataset.id}/update` : 'projects', values);
    if (form.id === 'workflow-form') {
      const steps = $$('#workflow-step-list .workflow-step-form').map(card => ({
        title:$('[name="stepTitle"]',card).value,agentId:$('[name="stepAgent"]',card).value,
        description:$('[name="stepDescription"]',card).value, mode:$('[name="stepMode"]',card).value,
        requireTools:$('[name="stepRequireTools"]',card).checked,script:$('[name="stepScript"]',card).value,tokenBudget:$('[name="stepBudget"]',card).value,
        route:values.route,model:values.model,lane:card.dataset.stepLane
      }));
      if (event.submitter?.value === 'template') {
        await api('workflow-templates',{title:values.title,goal:values.goal,route:values.route,model:values.model,steps});
        closeDialog(); await refresh(); navigate('workflows'); return toast('Workflow template saved.');
      }
      const expanded = steps.map(step=>({...step,description:(values.goal ? 'Shared goal: '+values.goal+'\n\n' : '')+step.description}));
      result = await api('workflows',{title:values.title,projectId:values.projectId,startNow:values.startNow === 'on',steps:expanded});
    }
    closeDialog(); await refresh();
    if (form.id === 'task-form') openTask(result.id);
    else { navigate(form.id === 'workflow-form' ? 'workflows' : form.id === 'routine-form' ? 'routines' : 'projects'); toast(form.id === 'workflow-form' ? 'Workflow created. Open a step to see its report or review an approval.' : form.id === 'routine-form' ? 'Routine saved.' : 'Project saved.'); }
  } catch (err) { if (form.id === 'routing-form') await refresh(); toast(err.message, true); }
  finally { for (const button of submitButtons) if (button.isConnected) button.disabled = false; }
});
window.addEventListener('hashchange', () => { const next = location.hash.slice(1); if (nav.some(n => n[0] === next)) { mobileMenuOpen = false; view = next; query = ''; render(); window.scrollTo(0, 0); } });
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('dialog[open]')) { event.preventDefault(); closeDialog(); return; }
  if (mobileMenuOpen && event.key === 'Tab') {
    const links = $$('a, button:not(:disabled)', $('.sidebar')); const index = links.indexOf(document.activeElement);
    if (event.shiftKey && index <= 0) { event.preventDefault(); links.at(-1)?.focus(); }
    else if (!event.shiftKey && index === links.length - 1) { event.preventDefault(); links[0]?.focus(); }
  }

  if (event.target.closest?.('.xterm')) return;
  if ((event.metaKey || event.ctrlKey) && event.key === 'k') { event.preventDefault(); if (!$('.command-dialog')) openSearch(); else $('#command-search')?.focus(); }
  if (mobileMenuOpen && event.key === 'Escape') { mobileMenuOpen = false; render(); $('.mobile-menu-toggle')?.focus(); }
  if ($('.command-dialog') && ['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) {
    const results = $$('.command-result'); const index = results.indexOf(document.activeElement);
    if (event.key === 'Enter' && document.activeElement?.id === 'command-search') { event.preventDefault(); results[0]?.click(); }
    else if (event.key !== 'Enter') { event.preventDefault(); results[(index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length]?.focus(); }
  }
  const row = event.target.closest?.('tr[data-task]');
  if (row && ['Enter', ' '].includes(event.key)) { event.preventDefault(); openTask(row.dataset.task); }
});

const deliveryLabels = { planning: 'Planning standards', draft: 'Brief saved', building: 'Building', checking: 'Running checks', reviewing: 'Reviewing', awaiting_acceptance: 'Ready for your review', accepted: 'Accepted', blocked: 'Needs attention', paused: 'Stopped' };
const deliveryBadge = d => `<span class="badge ${['accepted', 'awaiting_acceptance'].includes(d.status) ? 'done' : d.status === 'blocked' ? 'failed' : ['draft', 'paused'].includes(d.status) ? 'queued' : 'running'}"><span class="dot"></span>${e(deliveryLabels[d.status])}</span>`;
const checkLabel = c => c.kind === 'npm' ? `npm run ${c.script}` : `${c.file}${c.contains ? ` contains “${c.contains}”` : ' exists'}`;
function deliveryStageRail(d) {
  const stages = ['Brief', 'Build', 'Checks', 'Review', 'Your acceptance'];
  const position = d.status === 'accepted' ? 5 : d.status === 'awaiting_acceptance' ? 4 : d.status === 'draft' ? 0 : ({ building: 1, checking: 2, reviewing: 3 }[d.phase || d.status] || 0);
  return `<ol class="delivery-stage-rail" aria-label="Delivery progress">${stages.map((label, index) => `<li class="${index < position ? 'complete' : index === position ? 'current' : ''}"><span>${index < position ? icon('check') : String(index + 1).padStart(2, '0')}</span><strong>${label}</strong></li>`).join('')}</ol>`;
}
function deliveriesPage() {
  const matchesFilter = d => deliveryFilter === 'all' || deliveryFilter === 'active' && ['planning','building','checking','reviewing'].includes(d.status) || deliveryFilter === 'review' && ['awaiting_acceptance','blocked'].includes(d.status) || deliveryFilter === 'accepted' && d.status === 'accepted';
  const visible = state.deliveries.filter(matchesFilter);
  const filterCounts = { all: state.deliveries.length, active: state.deliveries.filter(d => ['planning','building','checking','reviewing'].includes(d.status)).length, review: state.deliveries.filter(d => ['awaiting_acceptance','blocked'].includes(d.status)).length, accepted: state.deliveries.filter(d => d.status === 'accepted').length };
  return `${heading('FROM CLIENT BRIEF TO ACCEPTED WORK', 'Client deliveries', 'Define what good looks like. Build, verify, review, and repair against the same brief.', button('New client brief', 'new-delivery', 'plus', 'primary'))}
  <section class="delivery-intro panel"><span class="intro-emblem">${icon('shield')}</span><div><div class="eyebrow">A CLEAR PATH TO DONE</div><h2>Built to meet the brief.</h2><p>Define the goal. Let your agents build, verify, and refine. Accept the work when it meets your requirements.</p></div><button class="button subtle" data-action="delivery-example">${icon('file')}Try a website brief</button></section>
  <div class="delivery-flow" aria-label="Delivery stages">${['Your brief', 'Build', 'Check', 'Review', 'Repair if needed', 'You accept'].map((label, i) => `<span><b>${String(i + 1).padStart(2,'0')}</b>${label}${i < 5 ? icon('chevron') : icon('shield')}</span>`).join('')}</div>
  <div class="delivery-filterbar"><div class="segmented-tabs" aria-label="Filter deliveries">${[['all','All deliveries'],['active','In progress'],['review','Needs review'],['accepted','Accepted']].map(([key,label]) => `<button class="segment ${deliveryFilter === key ? 'active' : ''}" data-action="delivery-filter" data-filter="${key}" aria-pressed="${deliveryFilter === key}">${label}<span>${filterCounts[key]}</span></button>`).join('')}</div><span class="filter-total">${visible.length} ${visible.length === 1 ? 'delivery' : 'deliveries'}</span></div>
  ${visible.length ? `<div class="delivery-list">${visible.map(d => {
    const latest = d.attempts.at(-1), current = state.tasks.find(t => t.id === d.currentTaskId);
    return `<article class="panel delivery-card" id="${d.id}"><div class="panel-heading"><div><div class="eyebrow">${e(d.client || 'CLIENT PROJECT')}</div><h2>${e(d.title)}</h2><p>${e(project(d.projectId)?.name)} · ${d.criteria.length} criteria · ${d.checks.length} checks · ${Math.min(d.repairs, d.maxRepairs)}/${d.maxRepairs} repairs</p></div>${deliveryBadge(d)}</div>
      <div class="delivery-body">${deliveryStageRail(d)}<p class="delivery-brief">${e(d.brief)}</p>${d.retryAt ? `<div class="info-strip">Temporary provider failure. Recovery ${d.recoveryAttempts}/${d.maxRecoveries} scheduled for ${date(d.retryAt)}. Stop remains available.</div>` : ''}${d.error ? `<div class="error-box">${icon('shield')}<span>${e(d.error)}</span></div>` : ''}
      <details data-preserve-key="${d.id}-criteria"><summary>Acceptance criteria & checks</summary><ol class="criteria-list">${d.criteria.map(c => { const result = latest?.criteria.find(r => r.id === c.id); return `<li><span class="criterion-id">${e(c.id)}</span><div><strong>${e(c.text)}</strong>${result ? `<p class="${result.status === 'pass' ? 'pass-text' : 'fail-text'}">${result.status.toUpperCase()} · ${e(result.evidence)}</p>` : '<p>Awaiting recorded review</p>'}</div></li>`; }).join('')}</ol><div class="check-chips">${d.checks.map(c => `<code>${e(checkLabel(c))}</code>`).join('')}</div><p class="route-form-help">Builder: ${e(agent(d.builderId)?.name)} · Reviewer: ${e(agent(d.reviewerId)?.name)} (separate run) · ${['omniroute','openrouter','compatible'].includes(d.routing.provider) ? `${e(d.routing.provider)} / ${e(d.routing.model)}` : 'CLI account defaults'}<br>${d.connections.length ? `Connections: ${d.connections.map(c => e(c.name)).join(', ')}. Snapshots are kept with this brief.` : 'No connections selected.'}</p></details>
      ${latest ? `<div class="review-summary ${latest.verdict === 'pass' ? 'pass' : 'reject'}"><strong>Latest review: ${latest.verdict === 'pass' ? 'Pass' : 'Changes required'}</strong><p>${e(latest.summary)}</p></div>` : ''}
      ${current ? `<button class="delivery-current" data-task="${current.id}">${icon('terminal')}<span>${e(current.title)}</span>${badge(current.status)}${icon('chevron')}</button>` : ''}
      ${d.taskIds.length ? `<details data-preserve-key="${d.id}-history"><summary>Run history · ${d.taskIds.length} steps</summary><div class="delivery-history">${d.taskIds.map(id => { const t = state.tasks.find(t => t.id === id); return `<button data-task="${id}"><span>${e(t?.title)}</span>${badge(t?.status)}</button>`; }).join('')}</div></details>` : ''}
      <div class="delivery-actions"><button class="button subtle" data-action="watch-mission" data-id="${d.id}">${icon('activity')}Watch live</button>${['draft', 'paused', 'blocked'].includes(d.status) && !d.repairLimitReached ? `<button class="button primary" data-action="delivery-review-scope" data-id="${d.id}">${icon('shield')}${d.status === 'draft' ? 'Review & start' : 'Review & restart'}</button>` : ''}${['planning', 'building', 'checking', 'reviewing'].includes(d.status) ? `<button class="button" data-action="delivery-pause" data-id="${d.id}">${icon('pause')}Stop cycle</button>` : ''}${d.status === 'awaiting_acceptance' ? `<button class="button primary" data-action="delivery-accept" data-id="${d.id}">${icon('check')}Accept delivery</button><button class="button" data-action="delivery-request-changes" data-id="${d.id}">Request changes</button>` : ''}<button class="text-button" data-action="delivery-revise" data-id="${d.id}">Revise brief</button><a class="text-link" href="/api/deliveries/${d.id}/report">${icon('down')}Evidence report</a></div>
      ${d.status === 'awaiting_acceptance' ? '<p class="route-form-help">Checks passed and the AI reviewer approved each criterion. Inspect the website and evidence before accepting. Publication is a separate action.</p>' : ''}</div></article>`;
  }).join('')}</div>` : state.deliveries.length ? empty('No deliveries in this view.', 'Choose another filter to see the rest of your client work.', '<button class="button subtle" data-action="delivery-filter" data-filter="all">Show all deliveries</button>', 'folder') : empty('Start with the client’s actual brief.', 'Capture pages, content, design direction, behavior, constraints, and measurable requirements in one place.', button('Create a client brief', 'new-delivery', 'plus', 'subtle'), 'file')}`;
}
function missionForm(aim = missionDraft) {
  const preferred = state.projects.find(p => p.available)?.id;
  openDialog('Tell Ultharness your aim', `<form id="mission-form"><div class="form-content"><div class="brief-form-intro">${icon('spark')}<div><strong>Your aim is the starting point.</strong><p>The harness derives standards, builds, checks, reviews, and repairs while you watch.</p></div></div><label>What do you want to achieve?<textarea name="aim" rows="6" maxlength="16000" required autofocus placeholder="Build a complete website for my architecture client. Use the attached references, make it elegant and responsive, and make sure every interaction works.">${e(aim)}</textarea></label><label>References <span class="optional">optional</span><textarea name="references" rows="3" placeholder="https://example.com/design-reference\ndocs/client-brief.md"></textarea><small>One URL or project-relative document per line. Include design and content preferences in your aim.</small></label><label>Work in this project<select name="projectId">${options(state.projects, preferred)}</select><small>${e(state.projects.find(p => p.id === preferred)?.path || '')}</small></label><details class="mission-options"><summary>Run settings & connected tools</summary><div class="form-row"><label>Builder<select name="builderId">${options(state.agents.filter(a => !isNative(a) && a.enabled && (a.kind !== 'custom' || (a.adapter.output === 'jsonl' && a.adapter.editArgs))), state.agents.find(a => a.kind === 'codex' && a.available && a.enabled)?.id || state.agents.find(a => !isNative(a) && a.available && a.enabled)?.id)}</select></label><label>Reviewer<select name="reviewerId"><option value="">Same as builder</option>${options(state.agents.filter(a => !isNative(a) && a.enabled && (a.kind !== 'custom' || (a.adapter.output === 'jsonl' && a.adapter.editArgs))))}</select></label></div><label>Persistence<select name="runPolicy"><option value="persistent">Keep working · up to 100 repairs + 3 recovery attempts</option><option value="bounded">Short run · up to 3 repairs</option></select></label>${missionBudgetField()}<label>Time budget (minutes)<input name="maxMinutes" type="number" min="1" max="1440" value="720" required><small>Progress is saved. Stops on a verified result, missing access, stalled progress, the time budget, or your Stop command.</small></label>${routingFields({ provider: 'direct' })}<fieldset class="connection-picker"><legend>Connected context and inspection tools</legend>${state.connections.filter(c => c.enabled).map(c => `<label class="checkbox-label"><input name="connectionIds" type="checkbox" value="${c.id}">${e(c.name)}</label>`).join('') || '<p>Add reusable tools and context under Connections.</p>'}</fieldset></details><p class="route-form-help mission-consent">Start authorizes planning, project edits, and finite local verification scripts derived from this aim, plus automatic repairs within the displayed run and time budgets. Uses an available coding agent and your selected model account; provider usage may be billed. Your references and files read by the agent go to that provider. Stop the cycle at any time. Passing work comes back for your acceptance.</p></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button primary">${icon('play')}Start & watch live</button></div></form>`, true);
}
function livePage() {
  const d = state.deliveries.find(d => d.id === liveDeliveryId) || state.deliveries.find(d => d.mission) || state.deliveries[0];
  if (!d) return `${heading('ONE AIM. A COMPLETE CYCLE.', 'Live workspace', 'Describe the goal and references. Follow the work from planning to review.', button('Start with an aim', 'new-mission', 'spark', 'primary'))}${empty('Your next aim starts here.', 'The harness will derive a plan and measurable standards, build, verify and repair.', button('Give it an aim', 'new-mission', 'plus'))}`;
  liveDeliveryId = d.id;
  const tasks = d.taskIds.map(id => state.tasks.find(t => t.id === id)).filter(Boolean), current = state.tasks.find(t => t.id === d.currentTaskId);
  const entries = tasks.flatMap(t => [{ at: t.createdAt, text: t.title, channel: 'phase' }, ...t.logs]);
  const latest = state.artifacts.find(a => a.taskId === current?.id);
  return `${heading('YOUR AIM, IN MOTION', 'Live workspace', 'Actual runner output and recorded checks, updated while the harness works.', button('New aim', 'new-mission', 'spark', 'subtle'))}<section class="panel mission-header"><div><span class="eyebrow">${d.mission ? 'AIM-DRIVEN RUN' : 'CLIENT DELIVERY'}</span><h2>${e(d.title)}</h2><p>${e(project(d.projectId)?.name)} · ${e(agent(d.builderId)?.name)} builds · ${e(agent(d.reviewerId)?.name)} reviews · ${d.repairs}/${d.maxRepairs} repairs · ${d.runPolicy === 'persistent' ? 'Persistent mode' : 'Bounded mode'}${d.deadlineAt ? ` · budget ends ${date(d.deadlineAt)}` : ''}</p></div>${deliveryBadge(d)}<div class="mission-header-actions">${['planning','building','checking','reviewing'].includes(d.status) ? `<button class="button" data-action="delivery-pause" data-id="${d.id}">${icon('pause')}Stop cycle</button>` : ''}${d.status === 'awaiting_acceptance' ? `<button class="button primary" data-action="delivery-accept" data-id="${d.id}">Accept result</button><button class="button" data-action="delivery-request-changes" data-id="${d.id}">Request changes</button>` : ''}${['blocked','paused'].includes(d.status) && !d.repairLimitReached ? `<button class="button" data-action="delivery-review-scope" data-id="${d.id}">Review & restart</button>` : ''}<button class="button subtle" data-action="mission-preview" data-id="${d.id}">${icon('monitor')}Live site preview</button><a class="text-link" href="/api/deliveries/${d.id}/report">Evidence report</a></div></section>${d.retryAt ? `<div class="info-strip">Temporary provider failure. Recovery ${d.recoveryAttempts}/${d.maxRecoveries} scheduled for ${date(d.retryAt)}. Stop remains available.</div>` : ''}${d.error ? `<div class="error-box">${icon('shield')}<span>${e(d.error)}</span></div>` : ''}<div class="mission-grid"><section class="panel"><div class="panel-heading"><h2>Live activity</h2><span class="live-label"><span class="dot"></span>${current?.status === 'running' ? 'STREAMING' : e(deliveryLabels[d.status]).toUpperCase()}</span></div><div class="mission-log log-output" role="log" aria-label="Live runner output">${entries.slice(-180).map(l => `<div class="log-line ${e(l.channel)}"><time>${new Date(l.at).toLocaleTimeString([], { hour12: false })}</time><pre>${e(l.text)}</pre></div>`).join('') || '<p class="log-empty">Waiting for the first runner output…</p>'}</div>${current ? `<button class="delivery-current mission-task-link" data-task="${current.id}">${icon('terminal')}<span>${e(current.title)}</span>${badge(current.status)}</button>` : ''}</section><aside class="mission-evidence panel"><div class="panel-heading"><h2>The standard to meet</h2><span class="count-label">${d.planned || !d.mission ? d.criteria.length : 'Planning'}</span></div><div class="delivery-body"><details data-preserve-key="mission-aim"><summary>Original aim & references</summary><p class="delivery-brief">${e(d.brief)}</p>${d.connections.map(c => `<p class="route-form-help">${e(c.url || c.file || c.name)}</p>`).join('')}</details>${d.checkpointId ? `<button class="button subtle" data-action="checkpoint-diff" data-id="${d.checkpointId}">Changes & rollback</button>` : ''}${missionBudgetSummary(d)}${usageSummary(state.tasks.filter(t => t.deliveryId === d.id), true)}${d.plan ? `<h3 class="mission-plan-title">Implementation plan</h3><p class="delivery-brief">${e(d.plan.summary)}</p>` : d.mission ? '<p class="route-form-help">The planner is inspecting the workspace and deriving measurable requirements. The original aim remains the authority.</p>' : ''}<ol class="criteria-list">${d.criteria.map(c => { const r = d.attempts.at(-1)?.criteria.find(r => r.id === c.id); return `<li><span class="criterion-id">${e(c.id)}</span><div><strong>${e(c.text)}</strong>${r ? `<p class="${r.status === 'pass' ? 'pass-text' : 'fail-text'}">${e(r.status.toUpperCase())} · ${e(r.evidence)}</p>` : ''}</div></li>`; }).join('')}</ol>${d.planned || !d.mission ? `<div class="check-chips">${d.checks.map(c => `<code>${e(checkLabel(c))}</code>`).join('')}</div>` : ''}${d.attempts.length ? `<p class="route-form-help">${d.checkpoints?.length || d.taskIds.length} saved phase checkpoints · ${d.attempts.length} recorded reviews · latest: ${e(d.attempts.at(-1).verdict)}</p>` : ''}${latest ? `<details data-preserve-key="mission-report"><summary>Latest report</summary><pre class="report-output">${e(latest.content)}</pre></details>` : ''}</div></aside></div>`;
}

function deliveryForm(saved, example = false) {
  const runners = state.agents.filter(a => !isNative(a) && a.enabled && (a.kind !== 'custom' || (a.adapter.output === 'jsonl' && a.adapter.editArgs)));
  const defaultAgent = runners.find(a => a.available)?.id || runners[0]?.id;
  const sample = { title: 'Studio website', client: 'Example client', brief: 'Build a polished website for an independent design studio. Use a warm neutral palette, strong typography, and clear navigation. Include Home, Work, About, and Contact sections. The main CTA should lead to Contact. Use honest placeholder copy where client material is missing and document what still needs their input. Create a complete local implementation and run instructions.', criteria: [{ text: 'Home, Work, About, and Contact are reachable through navigation.' }, { text: 'Layout works at 390px and 1440px without horizontal overflow.' }, { text: 'The primary call to action leads to Contact.' }, { text: 'Forms have visible labels and accessible validation feedback.' }, { text: 'No placeholder integration is presented as a working submission service.' }], checks: [{ kind: 'file', file: 'index.html' }] };
  const d = saved || (example ? sample : {});
  openDialog(saved ? 'Revise client brief' : 'New client brief', `<form id="delivery-form"><div class="form-content"><div class="brief-form-intro">${icon('file')}<div><strong>Great work starts with clear context.</strong><p>Capture the goal, define the finish line, and choose your team.</p></div></div><div class="form-section-heading"><span>01</span><h3>The project</h3></div><div class="form-row"><label>Project title<input name="title" required maxlength="160" value="${e(d.title)}" placeholder="Client website redesign" autofocus></label><label>Client<input name="client" maxlength="120" value="${e(d.client)}" placeholder="Client or company name"></label></div>
    <label>Full client brief<textarea name="brief" rows="7" required maxlength="16000" placeholder="Purpose, audience, pages, user flows, content, visual references, tech stack, accessibility, responsive behavior, constraints, and what must be delivered…">${e(d.brief)}</textarea></label>
    <div class="form-section-heading"><span>02</span><h3>What success looks like</h3></div><label>Acceptance criteria<textarea name="criteria" rows="5" required placeholder="One measurable requirement per line">${e(d.criteria?.map(c => c.text).join('\n'))}</textarea><small>Each line gets its own pass/fail review and evidence. An unverifiable criterion must fail.</small></label>
    <div class="form-section-heading"><span>03</span><h3>Workspace & team</h3></div><label>Project folder<select name="projectId">${options(state.projects, d.projectId || state.projects.find(p => p.available)?.id)}</select><small>Use a dedicated connected folder for the client’s work.</small></label>
    <div class="form-row"><label>Builder<select name="builderId">${options(runners, d.builderId || defaultAgent)}</select></label><label>Reviewer<select name="reviewerId">${options(runners, d.reviewerId || defaultAgent)}</select><small>Always runs in a separate session with file tools. You can choose another agent.</small></label></div>
    ${missionBudgetField(d)}${routingFields(d.routing)}
    <div class="form-section-heading"><span>04</span><h3>Checks & connections</h3></div><div class="form-row"><label>Required files<textarea name="files" rows="3" placeholder="One relative file path per line; optionally path :: required text">${e(d.checks?.filter(c => c.kind === 'file').map(c => c.file + (c.contains ? ' :: ' + c.contains : '')).join('\n'))}</textarea></label><label>npm verification scripts<textarea name="scripts" rows="3" placeholder="build\ntest\ntest:e2e">${e(d.checks?.filter(c => c.kind === 'npm').map(c => c.script).join('\n'))}</textarea><small>Script names from package.json; no npm run prefix. Finite checks only.</small></label></div>
    <p class="route-form-help">Add at least one automated check. npm scripts run as your Mac user for up to 120 seconds each. Include real browser or accessibility tests in a project script when the brief requires them.</p>
    <label>Maximum automatic repairs<select name="maxRepairs">${[0,1,2,3,4,5].map(n => `<option value="${n}" ${n === (d.maxRepairs ?? 2) ? 'selected' : ''}>${n} repairs · up to ${2*(n+1)} agent runs per approval</option>`).join('')}</select></label>
    <fieldset class="connection-picker"><legend>Connect context & tools</legend>${state.connections.filter(c => c.enabled).map(c => `<label class="checkbox-label"><input type="checkbox" name="connectionIds" value="${c.id}" ${d.connections?.some(selected => selected.id === c.id) ? 'checked' : ''}>${e(c.name)} <small>${e(c.category)} · ${c.kind === 'mcp' ? 'MCP tools for builder' : 'Reference only'}</small></label>`).join('') || '<p>No connections yet. Save this brief, then add connections and revise it.</p>'}</fieldset>
    <p class="route-form-help">Saving creates a draft. Review the full run scope before any files change or model requests start.${saved ? ' Your previous brief and evidence remain in history.' : ''}</p></div><div class="dialog-footer"><button class="button" type="button" data-action="close-dialog">Cancel</button><button class="button primary" type="submit">Save client brief</button></div></form>`, true);
}
function deliveryScope(d) {
  openDialog('Approve a delivery cycle', `<div class="form-content"><h3>${e(d.title)}</h3><p class="task-description">${e(d.brief)}</p><div class="approval-box"><p><strong>Folder:</strong> ${e(project(d.projectId)?.path)}</p><p><strong>Agents:</strong> ${e(agent(d.builderId)?.name)} edits files; ${e(agent(d.reviewerId)?.name)} reviews in a separate session.</p><p><strong>Model route:</strong> ${['omniroute','openrouter','compatible'].includes(d.routing.provider) ? `${e(d.routing.baseUrl || state.routing.baseUrl)} · ${e(d.routing.model)}` : 'Your installed CLI’s configured account and model'}. Instructions and files read by the agent go to this provider.</p>${[d.builderId,d.reviewerId].filter(id=>agent(id)?.kind === 'custom').map(id=>`<p><strong>Custom agent:</strong> ${e(agent(id).name)} · <code>${e(agent(id).adapter.command)}</code>. Uses its own tools and filesystem permissions. Review its adapter configuration before approving.</p>`).join('')}${missionBudgetSummary(d)}<label>Shared token budget<input id="mission-token-budget" type="number" min="1000" max="100000000" step="1" value="${d.tokenBudget || ''}" placeholder="Unlimited"></label><button class="button subtle" data-action="mission-budget-save" data-id="${d.id}">Save budget</button><p><strong>Limit:</strong> ${d.maxRepairs} automatic repairs; at most ${(d.mission && !d.planned ? 1 : 0) + 2*(d.maxRepairs+1) + (d.maxRecoveries || 0)} AI runs on this approval. ${d.maxRecoveries || 0} recovery attempts; ${d.maxMinutes || 120} minutes total. Model usage may be billed by your provider.</p><p><strong>Local checks:</strong> ${d.checks.map(c => e(checkLabel(c))).join('; ')}. npm scripts execute project code as your Mac user; each is limited to 120 seconds.</p><p><strong>Connections:</strong> ${d.connections.map(c => e(c.name + ' (' + (c.kind === 'mcp' ? 'MCP: ' + c.tools.join(', ') + '; ' + (c.url || c.command + ' ' + JSON.stringify(c.args)) : c.url || c.file) + ')')).join('; ') || 'None'}. MCP read tool names are chosen by you; the connected server controls their behavior.</p><p>The same brief, connection snapshot, project path, model and gateway are used throughout. Stop the cycle at any time. Your final acceptance is required. Deployment and external writes are outside this cycle.</p></div>${d.feedback ? `<h4>Feedback for this attempt</h4><pre class="report-output">${e(d.feedback)}</pre>` : ''}</div><div class="dialog-footer"><button class="button" data-action="close-dialog">Cancel</button><button class="button primary" data-action="delivery-approve" data-id="${d.id}">${icon('shield')}Approve & build</button></div>`, true);
}
function connectionsPage() {
  const services = [['GitHub', 'Repository and issue context'], ['Figma', 'Design references and read tools'], ['Project files', 'Briefs, content and brand guides'], ['CMS & databases', 'Schema, documentation and read tools'], ['APIs', 'API documentation and MCP services'], ['Deployment', 'Hosting references and status tools']];
  return `${heading('BRING YOUR WORK INTO THE LOOP', 'Connections', 'Attach project context or connect selected MCP tools to the builder.', button('Add connection', 'new-connection', 'plus', 'primary'))}
    <div class="connection-categories">${services.map(([name, description], index) => `<div><span class="service-symbol service-${index}">${icon(['branch','design','folder','database','code','globe'][index])}</span><strong>${name}</strong><p>${description}</p></div>`).join('')}</div>
    <div class="info-strip">${icon('shield')}<span>References provide context; saving a link does not authenticate to that service. MCP connections configure the selected CLI for that run. Use locally configured credentials or an authenticated local proxy. Keep secrets out of these fields.</span></div>
    <div class="connection-list">${state.connections?.length ? state.connections.map(c => `<article class="panel connection-card"><div class="panel-heading"><div><h2>${e(c.name)}</h2><p>${e(c.category)} · ${c.kind === 'mcp' ? 'MCP · not yet verified by a live agent run' : 'Reference · no service authentication'}</p></div><span class="badge ${c.enabled ? 'ready' : 'paused'}">${c.enabled ? 'Enabled' : 'Disabled'}</span></div><div class="delivery-body"><code>${e(c.url || c.file || `${c.command} ${JSON.stringify(c.args)}`)}</code>${c.kind === 'mcp' ? `<p class="route-form-help">Allowed read tools: ${c.tools.map(e).join(', ')}</p>` : ''}<p class="delivery-brief">${e(c.notes)}</p><div class="delivery-actions"><button class="button subtle" data-action="connection-toggle" data-id="${c.id}">${c.enabled ? 'Disable for new briefs' : 'Enable for new briefs'}</button><button class="text-button" data-action="connection-delete" data-id="${c.id}">Remove</button></div></div></article>`).join('') : empty('Add the context your client work needs.', 'Start with a design link, a repository, a local brief, or a read-only MCP tool server.', button('Add a connection', 'new-connection', 'plus', 'subtle'), 'link')}</div>
    <section class="panel delivery-intro"><div><h2>Extend the checks with your own tools.</h2><p>Add build, test, browser, accessibility, or integration checks as npm scripts in each client project, then select their names in the brief. Exit code and output become part of the evidence report. Configure authenticated services outside the brief; production changes remain a separate decision.</p></div><a class="button subtle" href="#routing">Model routing</a></section>`;
}
function connectionForm() {
  openDialog('Add a connection', `<form id="connection-form"><div class="form-content"><label>Connection name<input name="name" required maxlength="100" placeholder="Client Figma / GitHub / CMS" autofocus></label><div class="form-row"><label>Category<select name="category">${['github','figma','files','cms','database','deployment','api','mcp','other'].map(v => `<option value="${v}">${v}</option>`).join('')}</select></label><label>Connection type<select name="kind"><option value="reference">Reference link or local document</option><option value="mcp">MCP tool server</option><option value="openclaw">OpenClaw · research & browser inspection</option></select></label></div><label data-connection-transport hidden>MCP transport<select name="transport"><option value="http">Streamable HTTP</option><option value="stdio">Local stdio command</option></select></label><label data-connection-url>URL<input name="url" type="url" placeholder="https://…"><small>No embedded credentials or authentication tokens.</small></label><label data-openclaw-key hidden>OpenClaw gateway token <span class="optional">optional</span><input name="apiKey" type="password" autocomplete="new-password"><small>Session only. For restarts set OPENCLAW_GATEWAY_TOKEN in .env. Uses your local gateway, managed browser profile, and selected inspection tools.</small></label><label data-connection-file>Local document path<input name="file" placeholder="docs/client-brief.md"><small>Relative to the selected client project. Provide this or a URL.</small></label><div data-connection-command hidden><label>Installed MCP command<input name="command" placeholder="/path/to/mcp-server"></label><label>Arguments (JSON array)<textarea name="args" rows="2" placeholder='["--read-only"]'>[]</textarea></label></div><label data-connection-tools hidden>Exact allowed read tool names<input name="tools" placeholder="get_file, search, get_schema"><small>Comma separated. Choose tools that cannot change external data. Server behavior is not independently verified by Ultharness.</small></label><label>Context and usage notes<textarea name="notes" rows="3" maxlength="2000" placeholder="What this connection contains and how it should inform the work. No secrets."></textarea></label><p class="route-form-help">Saving does not start a server, install packages, or make a service request. Enabled connections become selectable in a new or revised client brief.</p></div><div class="dialog-footer"><button class="button" type="button" data-action="close-dialog">Cancel</button><button class="button primary" type="submit">Save connection</button></div></form>`);
}
function syncConnectionForm(form) {
  const claw = form.elements.kind.value === 'openclaw';
  const mcp = form.elements.kind.value === 'mcp', stdio = form.elements.transport.value === 'stdio';
  $('[data-connection-transport]', form).hidden = !mcp;
  $('[data-connection-file]', form).hidden = mcp || claw;
  $('[data-openclaw-key]', form).hidden = !claw;
  $('[data-connection-url]', form).hidden = mcp && stdio;
  $('[data-connection-command]', form).hidden = !mcp || !stdio;
  $('[data-connection-tools]', form).hidden = !mcp && !claw;
  if (claw && !form.elements.url.value) form.elements.url.value = 'http://127.0.0.1:18789';
  if (claw && !form.elements.tools.value) form.elements.tools.value = 'web_search, web_fetch, memory_search, memory_get, browser';
}

try {
  state = await api('state'); render();
  const stream = new EventSource('/api/events');
  stream.onmessage = () => { connected = true; if (!refreshTimer) refreshTimer = setTimeout(() => { refreshTimer = null; refresh(); }, 150); };
  stream.onerror = () => { connected = false; render(); };
  stream.onopen = () => { connected = true; refresh(); };
} catch (err) {
  $('#app').innerHTML = `<div class="connection-error"><h1>Couldn’t reach your workspace.</h1><p>${e(err.message)}</p><p>Start the local server with <code>npm start</code>, then reload this page.</p></div>`;
}

function quickAsk(question = '') {
  taskForm({ ask:true, title:question.slice(0,160), description:question.length > 160 ? question : '' });
}
function reportedUsage(tasks) {
  const runs = tasks.filter(t => ['codex','claude','antigravity','custom'].includes(agent(t.agentId)?.kind)).flatMap(t => [...(t.runHistory || []), ...(t.runs && !t.runArchived ? [{ usage: t.usage, costUsd: t.costUsd }] : [])]);
  const sum = key => runs.reduce((n, r) => n + (Number(r.usage?.[key]) || 0), 0);
  return { input: sum('input_tokens'), cached: sum('cached_input_tokens'), output: sum('output_tokens'), runs: runs.length, reported: runs.filter(r => r.usage).length, costs: runs.filter(r => Number.isFinite(r.costUsd)).length, cost: runs.reduce((n, r) => n + (Number.isFinite(r.costUsd) ? r.costUsd : 0), 0) };
}
function usageSummary(tasks, compact = false) {
  const u = reportedUsage(tasks), n = value => value.toLocaleString();
  return `<div class="usage-summary ${compact ? 'usage-compact' : ''}"><span><strong>${n(u.input)}</strong> input</span><span><strong>${n(u.cached)}</strong> cached input</span><span><strong>${n(u.output)}</strong> output</span><span><strong>${u.costs ? '$' + u.cost.toFixed(4) : 'Not reported'}</strong> reported cost</span><p class="route-form-help">${compact ? `${u.runs} AI ${u.runs === 1 ? 'run' : 'runs'} · ${u.reported} with token data` : `Token data: ${u.reported}/${u.runs} runs · Cost data: ${u.costs}/${u.runs}. Cached tokens are part of input. Missing data is unknown. Updates when the CLI reports usage.`}</p></div>`;
}
function tokenBudgetWarning(t) {
  const u = reportedUsage([t]), spent = u.input + u.output;
  const previous = (t.runHistory || []).filter(r => r.usage).map(r => (r.usage.input_tokens || 0) + (r.usage.output_tokens || 0));
  const estimate = previous.length ? Math.max(...previous) : null;
  const remaining = t.tokenBudget ? Math.max(0, t.tokenBudget - spent) : null;
  return `<p class="route-form-help"><strong>${t.tokenBudget ? `${remaining.toLocaleString()} reported tokens remaining.` : 'No token budget set.'}</strong> ${estimate ? `Largest previous attempt: ${estimate.toLocaleString()} tokens.${remaining !== null && estimate >= remaining ? ' Warning: a similar run could exhaust the remaining budget.' : ''}` : 'First-run cost is unknown; project files and tool output can substantially increase usage.'} ${u.reported < u.runs ? 'Some attempts have unknown usage; remaining allowance may be overstated.' : ''} Usage can arrive after a turn finishes and exceed the limit.</p>`;
}
function tokenBudgetPanel(t) {
  const u = reportedUsage([t]), spent = u.input + u.output;
  const editable = !t.deliveryId && !t.stopping && ['queued','done','failed','cancelled'].includes(t.status);
  return `<section class="panel project-card"><h3>Task token budget</h3><p>${spent.toLocaleString()} reported tokens used${t.tokenBudget ? ` / ${t.tokenBudget.toLocaleString()} budget` : ' · unlimited'} across all attempts</p>${t.tokenBudget ? `<progress style="width:100%" max="${t.tokenBudget}" value="${Math.min(spent,t.tokenBudget)}" aria-label="Reported token budget used"></progress>` : ''}${tokenBudgetWarning(t)}${editable ? `<label>Budget (input + output tokens)<input id="task-token-budget" type="number" min="1000" max="100000000" step="1" value="${t.tokenBudget || ''}" placeholder="Unlimited"></label><button class="button subtle" data-action="task-budget-save" data-id="${t.id}">Save budget</button>` : ''}</section>`;
}
function usageBreakdown() {
  const rows = state.agents.filter(a => !isNative(a)).map(a => ({name:a.name, u:reportedUsage(state.tasks.filter(t=>t.agentId === a.id))})).sort((a,b)=>(b.u.input+b.u.output)-(a.u.input+a.u.output));
  const steps = state.tasks.filter(t=>!isNative(agent(t.agentId))).map(t=>({t,u:reportedUsage([t])})).sort((a,b)=>(b.u.input+b.u.output)-(a.u.input+a.u.output)).slice(0,10);
  return `<h2 class="usage-heading">By agent · highest usage first</h2><div class="project-grid">${rows.map(({name,u})=>`<section class="panel project-card"><h3>${e(name)}</h3><strong>${(u.input+u.output).toLocaleString()} tokens</strong><p>${u.reported}/${u.runs} runs with token data</p></section>`).join('')}</div><h2 class="usage-heading">Most expensive tasks & mission steps</h2>${steps.map(({t,u})=>`<section class="panel project-card"><button class="text-button" data-task="${t.id}">${e(t.title)}</button><p>${e(agent(t.agentId)?.name)}${t.deliveryPhase ? ' · '+e(t.deliveryPhase) : ''} · ${(u.input+u.output).toLocaleString()} reported tokens · ${u.reported}/${u.runs} runs reported${t.tokenBudget ? ' · budget '+t.tokenBudget.toLocaleString() : ''}</p></section>`).join('') || '<p>No AI tasks yet.</p>'}`;
}
function usagePage() {
  return `${heading('MODEL USAGE', 'Token usage', 'Reported usage across questions, tasks and delivery missions, including previous attempts.', button('Quick Ask', 'new-ask', 'spark', 'primary'))}<section class="panel">${usageSummary(state.tasks)}</section>${dailyBudgetPanel()}${gateway.section('usage')}${usageBreakdown()}<h2 class="usage-heading">By project</h2><div class="project-grid">${state.projects.map(p => `<article class="panel project-card"><h3>${e(p.name)}</h3>${usageSummary(state.tasks.filter(t => t.projectId === p.id), true)}</article>`).join('')}</div><h2 class="usage-heading">By mission</h2><div class="project-grid">${state.deliveries.map(d => `<article class="panel project-card"><h3>${e(d.title)}</h3>${missionBudgetSummary(d)}${usageSummary(state.tasks.filter(t => t.deliveryId === d.id), true)}</article>`).join('') || '<p>No missions yet.</p>'}</div><h2 class="usage-heading">By task</h2>${state.tasks.filter(t => ['codex','claude','antigravity','custom'].includes(agent(t.agentId)?.kind)).map(t => `<section class="panel project-card"><button class="text-button" data-task="${t.id}">${e(t.title)}</button>${usageSummary([t], true)}</section>`).join('') || '<p>No AI tasks yet.</p>'}`;
}
async function showCheckpoint(checkpointId) {
  const checkpoint = state.checkpoints.find(c => c.id === checkpointId);
  const diff = await api(`checkpoints/${checkpointId}`);
  const delivery = state.deliveries.find(d=>d.checkpointId === checkpointId);
  const verification = delivery ? state.tasks.find(t=>t.deliveryId === delivery.id && t.checkResults?.length) : null;
  const checks = verification?.checkResults || [];
  const reviewed = checkpoint.review?.tree === diff.currentTree;
  const files = diff.patch.split(/(?=^diff --git )/m).filter(Boolean);
  openDialog('Review changes', `<div class="form-content">
    <h3>${e(checkpoint.label)}</h3><p>Changes since ${date(checkpoint.at)}. ${reviewed ? 'This file state was marked reviewed.' : ''}</p>
    <pre class="report-output">${e(diff.summary || 'No changes since this checkpoint.')}</pre>
    ${checks.length ? `<details><summary>Latest recorded verification · ${checks.filter(c=>c.passed).length}/${checks.length} passed</summary>
      <p>Recorded ${date(verification.completedAt || verification.updatedAt)}. Later file changes may require verification again.</p>
      ${checks.map(check=>`<details><summary>${check.passed ? 'Pass' : 'Fail'} · ${e(check.file || check.command || check.script)}</summary><pre class="report-output">${e(check.output)}</pre></details>`).join('')}</details>` : ''}
    ${files.map((file,index)=>`<details class="change-file" ${index === 0 ? 'open' : ''}><summary><code>${e(file.split('\n',1)[0].replace(/^diff --git /,''))}</code></summary>${sideBySideDiff(file)}</details>`).join('')}
    </div><div class="dialog-footer"><button class="button" data-action="close-dialog">Close</button>
    ${delivery?.status === 'awaiting_acceptance' ? `<button class="button" data-action="delivery-request-changes" data-id="${e(delivery.id)}">Request changes</button>` : ''}
    ${diff.patch ? `<button class="button primary" data-action="checkpoint-keep" data-id="${e(checkpointId)}" data-tree="${e(diff.currentTree)}">Keep changes</button><button class="button danger-text" data-action="checkpoint-confirm-restore" data-id="${e(checkpointId)}" data-tree="${e(diff.currentTree)}">Roll back…</button>` : ''}
    </div>`, true);
}
function sideBySideDiff(file) {
  const lines = file.split('\n');
  const rows = [];
  let removed = [], added = [], inHunk = false;
  const flush = () => {
    for (let i = 0; i < Math.max(removed.length,added.length); i++) {
      rows.push(`<tr><td class="removed">${e(removed[i])}</td><td class="added">${e(added[i])}</td></tr>`);
    }
    removed = []; added = [];
  };
  for (const line of lines.slice(0, 1500)) {
    if (line.startsWith('@@')) { flush(); inHunk = true; rows.push(`<tr><td colspan="2" class="diff-hunk">${e(line)}</td></tr>`); }
    else if (inHunk && line.startsWith('-')) removed.push(line.slice(1));
    else if (inHunk && line.startsWith('+')) added.push(line.slice(1));
    else if (inHunk && line.startsWith(' ')) { flush(); rows.push(`<tr><td>${e(line.slice(1))}</td><td>${e(line.slice(1))}</td></tr>`); }
    else if (inHunk && line.startsWith('\\')) { flush(); rows.push(`<tr><td colspan="2">${e(line)}</td></tr>`); }
  }
  flush();
  if (!rows.length) return `<pre class="report-output">${e(lines.slice(0,16).join('\n').slice(0,2000))}</pre>`;
  return `<div class="split-diff"><table><thead><tr><th>Before</th><th>After</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>${lines.length > 1500 ? '<p>Preview limited to the first 1,500 patch lines for this file. Rollback applies to the complete diff.</p>' : ''}`;

}

function contextPickerMarkup() {
  return `<fieldset class="context-picker" data-context-picker><legend>Project context</legend><label>Scope<select name="contextMode"><option value="auto">Automatic · relevant files</option><option value="selected">Selected files & folders</option></select></label><div data-context-browser hidden><p class="route-form-help">Pick up to 20 files or folders. Folder selections include their contents. This guides the agent’s focus; it does not restrict CLI file access.</p><div data-context-selection aria-live="polite"></div><div class="context-browser-top"><button type="button" class="text-button" data-action="context-browse" data-path="">Project root</button><code data-context-location>/</code></div><label class="context-filter">Filter this folder<input id="context-filter" type="search" placeholder="Find a file or folder…"></label><div data-context-entries class="context-entries" aria-live="polite"></div><p class="route-form-help">Hidden files, common generated folders, symlinks and private or binary file types are excluded.</p></div></fieldset>`;
}
async function loadContext(form, folder) {
  const projectId = form.elements.projectId.value;
  if (!form.contextPicker || form.contextPicker.projectId !== projectId) form.contextPicker = { projectId, selected: new Set(), entries: [] };
  const picker = form.contextPicker, request = (picker.request || 0) + 1; picker.request = request;
  $('[data-context-entries]', form).textContent = 'Loading files…';
  try {
    const result = await api(`projects/${encodeURIComponent(projectId)}/context?path=${encodeURIComponent(folder)}`);
    if (!form.isConnected || form.contextPicker !== picker || picker.request !== request) return;
    Object.assign(picker, result); $('#context-filter', form).value = '';
    $('[data-context-location]', form).textContent = result.path || '/';
    renderContextSelection(form); renderContextEntries(form);
  } catch (error) {
    if (form.isConnected && form.contextPicker === picker && picker.request === request) $('[data-context-entries]', form).textContent = error.message;
  }
}
function renderContextSelection(form) {
  const selected = form.contextPicker?.selected || new Set();
  $('[data-context-selection]', form).innerHTML = `<div class="context-selection-count">${selected.size} / 20 selected</div>${[...selected].map(p => `<span class="context-chip"><code>${e(p)}</code><input type="hidden" name="contextPaths" value="${e(p)}"><button type="button" data-action="context-remove" data-path="${e(p)}" aria-label="Remove ${e(p)}">${icon('close')}</button></span>`).join('')}`;
  for (const checkbox of $$('[data-context-choice]', form)) checkbox.checked = selected.has(checkbox.value);
}
function renderContextEntries(form) {
  const picker = form.contextPicker;
  if (!picker) return;
  const query = $('#context-filter', form).value.toLowerCase();
  const entries = picker.entries.filter(item => item.name.toLowerCase().includes(query));
  const parent = picker.path?.includes('/') ? picker.path.slice(0, picker.path.lastIndexOf('/')) : '';
  $('[data-context-entries]', form).innerHTML = `${picker.path ? `<button type="button" class="context-parent text-button" data-action="context-browse" data-path="${e(parent)}">${icon('arrow')}Up one folder</button>` : ''}${entries.map(item => `<div class="context-entry"><label><input type="checkbox" data-context-choice value="${e(item.path)}" ${picker.selected.has(item.path) ? 'checked' : ''}>${icon(item.kind === 'directory' ? 'folder' : 'file')}<span>${e(item.name)}</span></label>${item.kind === 'directory' ? `<button type="button" class="icon-button" data-action="context-browse" data-path="${e(item.path)}" aria-label="Open ${e(item.name)}">${icon('chevron')}</button>` : ''}</div>`).join('') || '<p class="context-empty">No matching source files or folders.</p>'}${picker.truncated ? '<p class="context-empty">This listing is limited to 300 entries from at most 2,000 scanned names.</p>' : ''}`;
}

function integrationsPage() {
  const locked = state.routing.locked;
  return `${heading('YOUR TOOLS, CONNECTED','Apps & gateways','Use installed coding apps, save multiple model endpoints, and choose the right connection for each task.', locked ? '' : button('Import JSON','integration-import','file','subtle'))}
    ${modelLibrary()}
    <section class="panel project-card"><h2>Set up a connection</h2><p>Choose a signed-in CLI, a model gateway, or your own installed agent.</p><button class="button primary" data-action="setup-guide">Open setup guide</button></section>
    ${gateway.section('integrations')}${connectionDiagnostics()}${adapterHub()}${locked ? '<div class="info-strip">OmniRoute-only mode is enabled. To use other apps or gateways, set ULTHARNESS_OMNIROUTE_ONLY=0 in the backend environment and restart. The existing lock has not been changed.</div>':''}
    <section class="section"><div class="section-title"><div><h2>Coding applications</h2><p>Installation is detected on this machine. Sign in within each app before using it.</p></div></div><div class="integration-grid app-grid">${(state.installedApps || []).map(app=>{
      const a = agent(app.agentId);
      return `<article class="panel integration-card"><div class="integration-card-top"><span class="integration-mark">${icon(app.id === 'antigravity' ? 'spark' : 'terminal')}</span><span class="badge ${app.installed ? 'done':'queued'}">${app.installed ? 'Installed':'Not found'}</span></div><h3>${e(app.name)}</h3><p>${e(app.description)}</p><code>${e(app.command)}</code><div class="integration-card-actions">${a ? `<button class="button subtle" data-action="agent-task" data-id="${a.id}" ${!app.installed || !a.enabled || locked ? 'disabled':''}>Use in task</button><button class="text-button" data-action="agent-toggle" data-id="${a.id}" ${locked ? 'disabled':''}>${a.enabled ? 'Pause':'Enable'}</button>` : '<span class="integration-manual">Interactive setup only</span>'}<a class="text-link" target="_blank" rel="noopener noreferrer" href="${e(app.docs)}">Setup guide ${icon('link')}</a></div></article>`;
    }).join('')}</div></section>
    <section class="section"><div class="section-title"><div><h2>Add a model gateway</h2><p>Connect an existing server. No installation or model request is performed when saving.</p></div></div><div class="integration-presets">${(state.integrationPresets || []).map(p=>`<button class="panel integration-preset" data-action="integration-add" data-preset="${e(p.id)}" ${locked ? 'disabled':''}><span>${icon('link')}<strong>${e(p.name)}</strong></span><p>${e(p.description)}</p><span class="text-link">Add connection ${icon('plus')}</span></button>`).join('')}</div></section>
    <section class="section"><div class="section-title"><div><h2>Saved connections <span class="count-label">${state.integrations.length}</span></h2><p>Each task pins its selected endpoint. Switching connections leaves approved runs unchanged.</p></div></div><div class="integration-grid">${state.integrations.map(p=>`<article class="panel integration-card"><div class="integration-card-top"><span class="integration-mark">${icon('database')}</span><span class="badge ${p.status === 'connected' ? 'done' : p.status === 'error' ? 'failed':'queued'}">${p.status === 'connected' ? 'Catalog reachable' : p.status === 'error' ? 'Needs attention':'Not tested'}</span></div><h3>${e(p.name)}</h3><code>${e(p.baseUrl)}</code><p>${p.model ? `Default: ${e(p.model)}`:'Choose a model before running'}<br>${p.models?.length || 0} discovered models · ${p.keyConfigured ? 'Key configured':'No key configured'}</p>${p.error ? `<p class="integration-error">${e(p.error)}</p>`:''}<div class="integration-card-actions"><button class="button primary" data-action="integration-use" data-id="${p.id}" ${locked ? 'disabled':''}>Use connection</button><button class="text-button" data-action="integration-test" data-id="${p.id}" ${locked ? 'disabled':''}>Test catalog</button>${state.server.desktop && !locked ? `<button class="text-button" data-action="keychain-key" data-id="${e(p.id)}">Manage Keychain key</button>` : ''}<button class="text-button" data-action="integration-edit" data-id="${p.id}" ${locked ? 'disabled':''}>Edit</button><button class="text-button danger-text" data-action="integration-delete" data-id="${p.id}" ${locked ? 'disabled':''}>Remove</button></div></article>`).join('') || '<div class="panel">' + empty('Keep your connections together.','Add OmniRoute, a local model server, or another compatible gateway above.','','link') + '</div>'}</div></section>
    <div class="info-strip">${icon('shield')}<span>Catalog discovery does not prove inference, tool support or free quota. Custom and local gateways use Codex with the Responses API; Claude requires an OmniRoute Anthropic endpoint. Antigravity uses its own account and configured tools. Freebuff is listed for interactive setup, not automated mission execution.</span></div>`;
}
function integrationForm(presetId, integrationId) {
  const saved = state.integrations.find(p=>p.id === integrationId);
  const preset = state.integrationPresets.find(p=>p.id === (saved?.preset || presetId)) || state.integrationPresets.find(p=>p.id === 'custom');
  const p = saved || {...preset,model:preset.id==='openrouter-free'?'openrouter/free':'',credentialEnv:''};
  openDialog(saved ? 'Edit gateway connection' : `Connect ${preset.name}`,`<form id="integration-form" data-id="${e(integrationId || '')}"><div class="form-content"><input type="hidden" name="preset" value="${e(preset.id)}"><input type="hidden" name="provider" value="${e(p.provider)}"><label>Connection name<input name="name" required maxlength="80" value="${e(p.name)}"></label><label>API base URL<input name="baseUrl" type="url" required value="${e(p.baseUrl)}" placeholder="http://127.0.0.1:PORT/v1"><small>The /v1 suffix is added if absent. Use HTTPS for remote endpoints.</small></label><label>Default model or combo<input name="model" maxlength="200" value="${e(p.model)}" list="integration-models" placeholder="Exact model ID"><datalist id="integration-models">${(p.models || []).slice(0,1000).map(m=>`<option value="${e(m)}"></option>`).join('')}</datalist></label><label>API key <span class="optional">session only</span><input type="password" name="apiKey" autocomplete="new-password" placeholder="${p.keyConfigured ? 'Leave blank to keep the configured key':'Optional for unauthenticated local servers'}"><small>Keys are held in server memory and scoped to this endpoint. They are not saved to the workspace database.</small></label><label>Environment variable for restarts <span class="optional">optional</span><input name="credentialEnv" maxlength="80" pattern="[A-Z][A-Z0-9_]*" value="${e(p.credentialEnv)}" placeholder="MY_GATEWAY_API_KEY"><small>Enter the variable name, not its secret value. Configure it in the backend environment or private settings.env.</small></label>${p.keyConfigured ? '<label class="checkbox-label"><input type="checkbox" name="clearKey">Clear the endpoint’s session key</label>':''}<p class="route-form-help">Requires a running server and an installed coding CLI. A model in the catalog must support Responses and tool calls to work with Codex. Saving does not start inference.</p>${preset.docs ? `<a class="text-link" href="${e(preset.docs)}" target="_blank" rel="noopener noreferrer">Connection documentation ${icon('link')}</a>`:''}</div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button primary">Save connection</button></div></form>`);
}

window.addEventListener('ultharness-open-task', event => { if (typeof event.detail === 'string' && state?.tasks.some(t=>t.id === event.detail)) openTask(event.detail); });

function adapterHub() {
  const custom = state.agents.filter(a=>a.kind === 'custom');
  return `<section class="panel project-card"><span class="eyebrow">CONNECT YOUR OWN AGENT</span><h2>Your subscriptions. Your tools. One workspace.</h2><p>Use a supported signed-in CLI account, connect an API gateway, or configure another installed headless agent. A subscription works here only when its provider allows access through that CLI or API.</p><div class="integration-card-actions"><button class="button primary" data-action="adapter-add" ${state.routing.locked ? 'disabled' : ''}>Add CLI agent</button><button class="button" data-action="adapter-import" ${state.routing.locked ? 'disabled' : ''}>Import adapter</button></div><div class="integration-grid">${custom.map(a=>`<article class="panel integration-card"><h3>${e(a.name)}</h3><span class="badge ${a.available ? 'done' : 'failed'}">${a.available ? 'Executable found' : 'Executable missing'}</span><p>${e(a.description)}</p><code>${e(a.adapter.command)}</code><p>Review${a.adapter.editArgs ? ' + edit' : ' only'} · ${a.adapter.output === 'jsonl' ? 'Structured events' : 'Text report; usage unknown'}</p><p>Authentication must be completed in the vendor CLI. No inference check has been performed.</p><div class="integration-card-actions"><button class="button" data-action="agent-task" data-id="${a.id}" ${!a.enabled || !a.available || state.routing.locked ? 'disabled' : ''}>Create task</button><button class="text-button" data-action="adapter-edit" data-id="${a.id}">Configure</button><button class="text-button" data-action="adapter-export" data-id="${a.id}">Export</button><button class="text-button" data-action="agent-toggle" data-id="${a.id}">${a.enabled ? 'Pause' : 'Enable'}</button></div></article>`).join('')}</div></section>`;
}
function adapterForm(id = null, imported = null) {
  const a = id ? agent(id)?.adapter : imported || {};
  openDialog(id ? 'Configure CLI agent' : 'Connect a CLI agent', `<form id="adapter-form" data-id="${e(id || '')}"><div class="form-content"><p>For installed headless command-line agents. Saving never starts a command. Use the vendor’s documented noninteractive modes and complete sign-in in its own CLI first.</p><label>Agent name<input name="name" required maxlength="80" value="${e(a.name)}" placeholder="My coding agent"></label><label>Executable<input name="command" required value="${e(a.command)}" placeholder="/absolute/path/to/agent or command-on-PATH"><small>No shell command string. Configure flags separately below.</small></label><label>Description<textarea name="description" maxlength="1000">${e(a.description)}</textarea></label><div class="form-row"><label>Prompt transport<select name="input"><option value="stdin">Standard input</option><option value="argument" ${a.input === 'argument' ? 'selected' : ''}>A standalone {prompt} argument</option></select></label><label>Output protocol<select name="output"><option value="text">Plain text report</option><option value="jsonl" ${a.output === 'jsonl' ? 'selected' : ''}>Ultharness JSONL wrapper</option></select></label></div><label>Review arguments (JSON array)<textarea name="reviewArgs" rows="3" required placeholder='["your-headless-review-flag"]'>${e(JSON.stringify(a.reviewArgs || [],null,2))}</textarea></label><label>Edit arguments (optional JSON array)<textarea name="editArgs" rows="3" placeholder="Leave blank to disable editing">${a.editArgs ? e(JSON.stringify(a.editArgs,null,2)) : ''}</textarea><small>Set the CLI’s own workspace permissions explicitly. Ultharness does not add a sandbox to a custom executable.</small></label><label>Environment references (JSON object)<textarea name="environment" rows="3" placeholder='{"VENDOR_API_KEY":"MY_VENDOR_KEY"}'>${e(JSON.stringify(a.environment || {},null,2))}</textarea><small>Map target variable names to variable names in your private settings.env. Never put secret values in arguments or this form.</small></label><details><summary>Structured output contract</summary><p>For JSONL, provide a local wrapper that emits one JSON object per line:</p><pre class="report-output">${e(`Darwin/macOS executable; prompt on stdin or argument.
{"type":"text","text":"Assistant report"}
{"type":"tool","name":"read_file","detail":"path"}
{"type":"usage","usage":{"input_tokens":100,"cached_input_tokens":20,"output_tokens":30}}
{"type":"error","message":"Provider failed"}`)}</pre><p>Usage events are incremental deltas. Cached input is included in input_tokens. Plain text adapters cannot report token usage or satisfy required-tool tasks. Interactive-only applications need a documented headless interface or wrapper.</p></details><p class="route-form-help">This local executable can use its own configured tools, account and filesystem permissions. Review the command before approving a task. Saving an adapter does not grant a subscription, install software, or establish authentication.</p></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button class="button primary">Save agent</button></div></form>`,true);
}

function starterPresets() { return {
  question:{title:'Explain a focused part of this project',description:'Answer the question I add below. Read only the relevant files. Give a concise answer with file references. Do not edit files or run tests.',budget:10000,ask:true},
  bug:{title:'Diagnose a bug',description:'Investigate the bug described below. Trace the relevant code, identify the likely cause and suggest a focused fix. Do not edit files or run tests. State uncertainty and the evidence supporting your diagnosis.',budget:30000},
  review:{title:'Review my changes',description:'Review the current diff for correctness, regressions and maintainability. Prioritize concrete issues, cite file paths and explain their impact. Do not edit files or run tests. Say explicitly if you find no actionable issues.',budget:40000},
  docs:{title:'Draft project documentation',description:'Read the relevant entry points and existing documentation. Draft a clear usage guide with prerequisites, setup, configuration and common errors. Do not invent commands or results. Return a proposed document without editing files.',budget:25000}
}; }
function starterPanel() {
  return `<section class="panel project-card"><h2>Start with a focused task</h2><p>Editable instructions and a starting token budget. Review the scope before submitting.</p><div class="integration-presets">${Object.entries(starterPresets()).map(([id,t])=>`<button class="panel integration-preset" data-action="task-template" data-id="${id}"><strong>${e(t.title)}</strong><p>${t.budget.toLocaleString()} token allowance · review only</p></button>`).join('')}</div></section>`;
}
function connectionDiagnostics() {
  const enabled = state.agents.filter(a=>!isNative(a) && a.enabled);
  return `<section class="panel project-card"><h2>Connection readiness</h2><p>Local configuration checks only. These do not execute an agent, call a model, or confirm a subscription’s entitlement.</p><div class="integration-grid">${enabled.map(a=>`<article class="panel integration-card"><h3>${e(a.name)}</h3><p>${a.available ? '✓ Executable available' : 'Executable missing: install the vendor CLI or correct its path'}</p><p>${a.kind === 'custom' ? `${a.adapter.editArgs ? 'Review and edit configured' : 'Review mode only'} · ${a.adapter.output === 'jsonl' ? 'Structured usage contract configured' : 'Token usage unavailable'}` : 'Native runner integration'}</p><p>${state.routing.locked ? 'OmniRoute-only policy applies' : 'Authentication: managed in the CLI; not verified here'}</p></article>`).join('') || '<p>Enable an agent or connect your own CLI below.</p>'}</div><p>Model API access, CLI subscription access and interactive app subscriptions are different connection paths. Choose the one your provider supports. Use Connections for project references and MCP tools; use Apps & gateways for model credentials.</p></section>`;
}


function defaultRouting(defaults) {
  return defaults.route.startsWith('profile:')
    ? { integrationId: defaults.route.slice(8), model: defaults.model }
    : { provider: defaults.route, model: defaults.model };
}
function projectDefaultsFields(p) {
  const runners = state.agents.filter(a => !isNative(a) && !a.internal);
  const profiles = [{id:'direct',name:'CLI default'},{id:state.routing.provider,name:'Current gateway'}, ...state.integrations.map(g=>({id:'profile:'+g.id,name:g.name}))];
  return ['ask','task'].map(type=>{
    const defaults = p?.defaults?.[type] || {};
    return `<fieldset><legend>${type === 'ask' ? 'Quick Ask defaults' : 'Task defaults'}</legend><div class="form-row"><label>Agent<select name="${type}AgentId"><option value="">Choose per task</option>${options(runners,defaults.agentId)}</select></label><label>Model connection<select name="${type}Route"><option value="">Use app default</option>${defaults.route && !profiles.some(g=>g.id === defaults.route) ? `<option value="${e(defaults.route)}" selected>Previously saved connection</option>` : ''}${options(profiles,defaults.route)}</select></label></div><div class="form-row"><label>Model ID<input name="${type}Model" maxlength="200" value="${e(defaults.model)}"></label><label>Token budget<input name="${type}TokenBudget" type="number" min="1000" max="100000000" value="${e(defaults.tokenBudget)}"></label></div></fieldset>`;
  }).join('');
}
function taskPayload(form) {
  const fields = new FormData(form);
  const values = Object.fromEntries(fields);
  return { ...values, projectId: values.handoffProjectId || values.projectId,
    contextPaths: fields.getAll('contextPaths'), omitProjectMemory: fields.has('omitProjectMemory'),
    requireTools: fields.has('requireTools'), isolated:fields.has('isolated'), runNow: fields.has('runNow') };
}
function promptMarkup(result) {
  const route = result.routing || {};
  return `<div class="approval-box"><p><strong>${e(result.agent)}</strong> · ${e(route.baseUrl || 'CLI account')}${route.model ? ' · ' + e(route.model) : ''}</p><p>${e(result.projectPath)}${result.isolated ? ' · isolated worktree'+(result.base ? ' from '+e(result.base.slice(0,12)) : ' from committed HEAD') : ''} · ${result.prompt.length.toLocaleString()} characters</p><p>About ${result.estimatedInput} input tokens (4 characters per token). Task allowance ${result.budget??'unset'} · remaining ${result.remaining??'uncapped'} · workspace today ${result.daily??'uncapped'} remaining.</p>
    <p>${result.mode==='edit'?'Edits requested':'Review only'} · Memory ${result.memory?'included':'off'} · Parent report ${result.parent?'included':'none'} · Files ${e(result.contextPaths?.join(', ')||'automatic')}</p>
    <p>Route ${e(route.provider||'CLI')} · Fallback options ${e(route.targets?.map(t=>[t.name,t.model].filter(Boolean).join(' / ')).join(', ')||'unknown or none')}</p>
    <p>Initial prompt only. CLI tools, extra reads, output limits and pricing depend on the agent. Reported usage can lag and exceed allowances. Review the prompt and adjust context before submitting.</p><pre class="report-output">${e(result.prompt)}</pre></div>`;
}
function connectionGuide(selectedId) {
  const selected = agent(selectedId);
  const app = state.installedApps.find(app=>app.agentId === selectedId);
  const cli = state.installedApps.filter(app=>app.agentId).map(app=>`<button class="button" data-action="setup-agent" data-id="${e(app.agentId)}">${e(app.name)} · ${app.installed ? 'Found' : 'Missing'}</button>`).join('');
  openDialog('Connect an agent', `<div class="form-content">
    <section><h3>Use a CLI subscription</h3><p>Select the vendor CLI you use for your subscription.</p><div class="integration-card-actions">${cli}</div>
    ${selected && app ? `<div class="approval-box"><h4>${e(app.name)}</h4><p>${app.installed ? 'Executable found. Complete sign-in in the vendor CLI before continuing.' : 'Install the vendor CLI, sign in, and return to this screen.'}</p><a class="text-link" target="_blank" rel="noopener noreferrer" href="${e(app.docs)}">Vendor setup guide</a> ${app.installed && selected.enabled && !state.routing.locked ? `<button class="button" data-action="setup-trial" data-id="${e(selected.id)}">Create optional trial task</button>` : ''}</div>` : ''}</section>
    <section><h3>Use an API key or local model</h3><p>Save the endpoint and model, then use Test catalog to check access. Trial tasks require approval and can use provider quota.</p><div class="integration-card-actions">${state.integrationPresets.map(p=>`<button class="button" data-action="integration-add" data-preset="${e(p.id)}" ${state.routing.locked ? 'disabled' : ''}>${e(p.name)}</button>`).join('')}</div>
    ${state.integrations.filter(p=>p.status === 'connected').map(p=>`<p>${e(p.name)} · catalog reachable <button class="text-button" data-action="setup-trial" data-gateway="${e(p.id)}" ${state.routing.locked ? 'disabled' : ''}>Create trial task</button></p>`).join('')}</section>
    <section><h3>Use another installed agent</h3><p>Choose a headless executable and its supported account settings.</p><button class="button" data-action="adapter-add" ${state.routing.locked ? 'disabled' : ''}>Configure CLI adapter</button></section>
    ${state.routing.locked ? '<p>OmniRoute-only policy limits setup options for this workspace.</p>' : ''}</div>`,true);
}

function comparisonPanel() {
  return `<section class="panel project-card"><h2>Compare agents</h2><p>Give two coding agents the same edit task and committed Git snapshot. Approve each run separately, then review both candidates.</p><button class="button primary" data-action="comparison-new">New comparison</button><div class="integration-grid">${(state.comparisons || []).map(c=>`<article class="panel integration-card"><h3>${e(c.title)}</h3><p>${e(project(c.projectId)?.name)} · ${e(c.base?.slice(0,12))}</p><p>${c.taskIds.map(id=>state.tasks.find(t=>t.id===id)).filter(Boolean).map(t=>e(agent(t.agentId)?.name)+': '+e(statusLabels[t.status])).join(' · ')}</p><button class="button subtle" data-action="comparison-open" data-id="${e(c.id)}">Compare results</button></article>`).join('')}</div></section>`;
}
function comparisonForm() {
  const runners = state.agents.filter(a=>a.enabled && a.available && !isNative(a) && (a.kind !== 'custom' || a.adapter?.editArgs) && (!state.routing.locked || ['codex','claude'].includes(a.kind)));
  if (runners.length < 2) return toast('Connect two available coding agents with edit support first.',true);
  const routes = [{id:'direct',name:'CLI account'},{id:state.routing.provider,name:'Current gateway'},...state.integrations.map(p=>({id:'profile:'+p.id,name:p.name}))];
  const candidate = (label,key,index)=>`<fieldset><legend>${label}</legend><label>Agent<select name="${key}Agent">${options(runners,runners[index].id)}</select></label>${state.routing.locked ? `<input type="hidden" name="${key}Route" value="omniroute"><input type="hidden" name="${key}Model" value="${e(state.routing.defaultModel)}"><p>OmniRoute-only · ${e(state.routing.defaultModel)}</p>` : `<label>Model connection<select name="${key}Route">${options(routes,'direct')}</select></label><label>Model ID (gateway)<input name="${key}Model" placeholder="Connection default"></label>`}</fieldset>`;
  openDialog('Compare two agents',`<form id="comparison-form"><div class="form-content"><label>Task title<input name="title" required maxlength="160"></label><label>Same instructions for both agents<textarea name="description" rows="5" required></textarea></label><label>Git project<select name="projectId">${options(state.projects.filter(p=>p.available))}</select></label><label>Token limit per candidate<input name="tokenBudget" type="number" min="1000" max="100000000" value="30000"></label><div class="form-row">${candidate('Candidate A','a',0)}${candidate('Candidate B','b',1)}</div><p>Both tasks start from the same committed HEAD. Each needs your approval. Both runs can consume provider quota.</p></div><div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button primary">Create candidates</button></div></form>`,true);
}
async function showComparison(id) {
  await refresh();
  const c = state.comparisons.find(item=>item.id === id);
  if (!c) return toast('Comparison not found.',true);
  const previews = await Promise.all(c.taskIds.map(async id=>{
    const task = state.tasks.find(t=>t.id === id);
    if (!task?.worktree || !finished(task) || task.stopping) return null;
    try { return await api(`tasks/${id}/worktree`); } catch { return null; }
  }));
  openDialog('Compare results',`<div class="form-content"><h3>${e(c.title)}</h3><p>Committed base ${e(c.base?.slice(0,12))}. Refresh results after a candidate finishes.</p><div class="form-row">${c.taskIds.map((taskId,index)=>{
    const t = state.tasks.find(item=>item.id===taskId);
    const usage = reportedUsage([t]);
    const elapsed = t.startedAt && (Date.parse(t.completedAt || t.updatedAt)-Date.parse(t.startedAt))/1000;
    const checks = state.tasks.filter(item=>item.verificationFor === t.id && item.checkResults?.length);
    const preview = previews[index];
    return `<article class="panel project-card"><h3>${e(agent(t.agentId)?.name)}</h3>${badge(t.status)}<p>${e(t.routeSnapshot?.model || t.routing?.model || 'CLI default')}</p><p>${(usage.input+usage.output).toLocaleString()} reported tokens · ${usage.reported}/${usage.runs} attempts reported</p><p>${elapsed > 0 ? Math.round(elapsed)+' seconds (latest attempt)' : 'Duration unavailable'}</p>${checks.length ? `<p>Latest verification: ${checks[0].checkResults.every(c=>c.passed) ? 'Passed' : 'Failed'} ${preview?.tree === checks[0].verificationTree ? '(matching file state)' : '(earlier or unavailable file state)'} · <button class="text-button" data-task="${e(checks[0].id)}">Output</button></p>` : '<p>Verification not recorded</p>'}${preview ? `<pre class="report-output">${e(preview.summary || 'No changes')}</pre>` : ''}<button class="button" data-task="${e(t.id)}">Open candidate</button>${isolatedTaskPanel(t)}</article>`;
  }).join('')}</div></div><div class="dialog-footer"><button class="button" data-action="comparison-open" data-id="${e(id)}">Refresh</button><button class="button" data-action="close-dialog">Close</button></div>`,true);
}
function isolatedTaskPanel(t) {
  if (!t.isolated) return '';
  const checks = state.tasks.filter(item=>item.verificationFor === t.id);
  return `<div class="task-context-summary"><strong>Isolated workspace</strong><p>${e(t.workspaceBase?.head?.slice(0,12) || 'Committed HEAD at submission')} ${t.appliedAt ? ' · Applied to main workspace' : ''}</p>${t.worktree ? `<code>${e(t.worktree.path)}</code>` : ''}${t.workspaceUnavailable ? '<p>Worktree files were outside the backup. Original reports are retained.</p>' : ''}
  ${t.worktree && finished(t) && !t.stopping ? `<button class="button subtle" data-action="worktree-review" data-id="${e(t.id)}">Review isolated changes</button><button class="text-button" data-action="worktree-verify" data-id="${e(t.id)}">Run local verification</button>` : ''}
  ${checks.map(c=>`<p><button class="text-button" data-task="${e(c.id)}">${e(c.title)} · ${e(statusLabels[c.status])}</button></p>`).join('')}</div>`;
}
async function reviewWorktree(id) {
  const t = state.tasks.find(item=>item.id === id);
  const diff = await api(`tasks/${id}/worktree`);
  const files = diff.patch.split(/(?=^diff --git )/m).filter(Boolean);
  const checks = state.tasks.filter(item=>item.verificationFor === id && item.checkResults?.length);
  openDialog('Review isolated changes',`<div class="form-content"><h3>${e(t.title)}</h3><p>Base ${e(diff.base.slice(0,12))}. ${diff.targetHead !== diff.base ? 'Main HEAD has advanced. Integrate this worktree manually.' : 'Applying uses the reviewed patch and preserves nonconflicting main workspace changes.'}</p><pre class="report-output">${e(diff.summary || 'No changes')}</pre>${checks.map(check=>`<p>${check.verificationTree === diff.tree ? 'Matching file state' : 'Earlier file state'} · <button class="text-button" data-task="${e(check.id)}">${e(check.title)} · ${check.checkResults.every(c=>c.passed) ? 'Passed' : 'Failed'}</button></p>`).join('')}
  ${files.map((file,index)=>`<details class="change-file" ${index===0 ? 'open' : ''}><summary><code>${e(file.split('\n',1)[0])}</code></summary>${sideBySideDiff(file)}</details>`).join('')}</div><div class="dialog-footer"><button class="button" data-action="close-dialog">Close</button>${diff.patch && !t.appliedAt && diff.base === diff.targetHead && !state.tasks.some(other=>t.comparisonId && other.comparisonId===t.comparisonId && other.appliedAt) ? `<button class="button primary" data-action="worktree-apply" data-id="${e(id)}" data-tree="${e(diff.tree)}" data-target="${e(diff.target)}" data-head="${e(diff.targetHead)}">Apply reviewed changes</button>` : ''}</div>`,true);
}
function workflowTemplatePanel() {
  return `<section class="panel project-card"><h2>Saved templates</h2><p>Save a workflow from its creation form and reuse its instructions and budgets on another project.</p><button class="button subtle" data-action="template-import">Import template JSON</button><div class="integration-grid">${(state.workflowTemplates || []).map(t=>`<article class="panel integration-card"><h3>${e(t.title)}</h3><p>${t.steps.length} steps</p><button class="button" data-action="template-use" data-id="${e(t.id)}">Use template</button><button class="text-button" data-action="template-export" data-id="${e(t.id)}">Export JSON</button></article>`).join('')}</div></section>`;
}
function backupPanel() {
  return `<section class="panel project-card"><h2>Workspace backup</h2><p>Save tasks, reports, settings and workflow templates to a local JSON file. Keys and repository files are managed separately.</p><div class="integration-card-actions"><a class="button" href="/api/workspace/backup" download="ultharness-workspace.json">Download backup</a><button class="button subtle" data-action="backup-restore">Restore backup</button></div></section>`;
}
function dailyBudgetPanel() {
  const usage = state.dailyUsage;
  if (!usage) return '';
  return `<section class="panel project-card"><h2>Daily token allowance</h2><p>${e(usage.day)} · ${usage.tokens.toLocaleString()} reported tokens · ${usage.reported}/${usage.runs} attempts reported</p>${state.dailyTokenBudget ? `<progress max="${state.dailyTokenBudget}" value="${Math.min(usage.tokens,state.dailyTokenBudget)}"></progress><p>${Math.max(state.dailyTokenBudget-usage.tokens,0).toLocaleString()} remaining. ${usage.tokens>=state.dailyTokenBudget ? 'New AI runs are paused.' : ''}</p>` : ''}
  <form id="daily-budget-form"><label>Total daily budget<input name="tokenBudget" type="number" min="1000" max="100000000" value="${e(state.dailyTokenBudget)}" placeholder="Unlimited"></label><button class="button primary" type="submit">Save daily allowance</button></form>
  <p>Attempts count toward their local start date. Delayed or missing provider reports can exceed the allowance. Local checks remain available.</p><div class="form-row"><div><h3>By project today</h3>${usage.projects.map(row=>`<p>${e(project(row.id)?.name || row.id)} · ${row.tokens.toLocaleString()}</p>`).join('') || '<p>No reported usage.</p>'}</div><div><h3>By connection today</h3>${usage.connections.map(row=>`<p>${e(row.id)} · ${row.tokens.toLocaleString()}</p>`).join('') || '<p>No reported usage.</p>'}</div></div></section>`;
}

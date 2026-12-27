export function layout(project,e,icon) {
  const button=(key,title,glyph,text='')=>`<button class="ide-button" data-tool="${key}" aria-label="${title}" title="${title}">${icon(glyph)}${text}</button>`;
  return `<div class="code-toolbar">
    <div class="ide-project-switch">
      <span data-slot="mobile-menu-toggle"></span>
      ${button('sidebar','Toggle sidebar · ⌘B','sidebar')}
      <button class="ide-back" data-action="project-list" title="Back to Projects" aria-label="Back to Projects">${icon('folder')}<strong>${e(project.name)}</strong>${icon('downCaret')}</button>
    </div>
    <div class="ide-launch">
      <button class="ide-jump" data-tool="files">${icon('search')}<span>Go to file</span><kbd>⌘P</kbd></button>
      ${button('commands','All commands · ⇧⌘P','command')}
    </div>
    <div class="ide-actions">
      <button class="ide-button" data-tool="recover">Recovery</button>
      <div class="ide-file-actions">${button('run','Run file · ⌃R','play')}${button('debug','Debug file','bug')}</div>
      ${button('terminal','Toggle terminal · ⌃`','terminal')}
      <span data-slot="notification"></span>
      ${button('assistant','Agent panel · ⌘L','spark','Agent')}
      <button class="button primary" data-edit="save" aria-label="Save" title="Save file · ⌘S" disabled>${icon('save')}Save</button>
    </div></div>
    <div class="code-side">
      <div class="ide-modes">${button('tree','Explorer','folder')}${button('search','Project search · ⇧⌘F','search')}${button('git','Source control','git')}${button('outline','Outline and problems','list')}</div>
      <div data-mode="tree">
        <div class="code-side-head"><strong>Explorer</strong>
          <button class="icon-button" data-edit="new" title="New file" aria-label="New file">${icon('newFile')}</button>
          ${button('mkdir','New folder','newFolder')}
          <button class="icon-button" data-edit="refresh" title="Refresh files" aria-label="Refresh files">${icon('routine')}</button>
        </div>
        <div class="ide-filter">${icon('search')}<input type="search" aria-label="Filter explorer" placeholder="Filter files"></div>
        <div class="code-location"></div><div class="code-files"></div>
      </div>
      <div data-mode="search" hidden><div class="code-side-head"><strong>Search</strong></div>
        <input class="ide-query" type="search" placeholder="Find in project…" aria-label="Search project">
        <div class="ide-search-options"><label><input type="checkbox" class="ide-case">Match case</label><button class="text-button" data-tool="find">Search</button></div>
        <div class="ide-results"><p>Press Return to search saved source files.</p></div>
      </div>
      <div data-mode="git" hidden><div class="code-side-head"><strong>Source control</strong>${button('git','Refresh Git status','routine')}</div>
        <div class="ide-git-body"></div>
      </div>
      <div data-mode="outline" hidden><div class="code-side-head"><strong>Outline</strong></div><div class="ide-symbols"></div></div>
      <button class="ide-global-search" data-action="open-search">${icon('grid')}Search workspace<kbd>⌘K</kbd></button>
      <div class="ide-resize" data-resize="left"></div>
    </div>
    <div class="code-main">
      <div class="code-tabs"></div>
      <div class="ide-crumb"><span></span>${button('wrap','Toggle word wrap','wrap')}${button('select-file','Reveal in explorer','folder')}${button('compare','Compare unsaved changes','diff')}${button('split','Split editor · ⌘\\','split')}${button('reload','Reload from disk','routine')}</div>
      <div class="ide-panes"><div class="code-canvas"></div><div class="code-canvas second" hidden></div></div>
      <div class="ide-bottom" hidden>
        <div class="ide-resize" data-resize="bottom"></div>
        <div class="ide-strip"><strong>Terminal</strong><select class="ide-term-select" aria-label="Terminal session"></select>
          ${button('term-add','New terminal','plus')}${button('term-clear','Clear terminal','clear')}${button('interrupt','Interrupt process','stop')}${button('term-close','End terminal','trash')}${button('term-hide','Hide terminal','close')}</div>
        <div class="ide-debug" hidden>${['continue','next','step','out','where'].map(k=>`<button class="text-button" data-tool="debug-${k}">${k}</button>`).join('')}</div>
        <div class="ide-term"></div>
      </div>
    </div>
    <aside class="ide-assistant" hidden><div class="ide-resize" data-resize="right"></div>
      <div class="code-side-head">${icon('spark')}<strong>Project agent</strong>${button('assistant','Close agent panel','close')}</div>
      <div class="ide-thread"></div>
      <div class="ide-compose">
        <div class="ide-context-line">${icon("file")}<span class="ide-context"></span></div>
        <textarea rows="4" placeholder="Ask a question or describe a change…" maxlength="2500" aria-label="Instructions for agent"></textarea>
        <div><select aria-label="Agent mode"><option value="ask">Ask</option><option value="edit">Suggest edit</option></select>
          <button class="button primary" data-tool="prepare">Review ${icon('arrow')}</button></div>
        <small>Review the model and budget before approval.</small>
      </div>
    </aside>
    <div class="code-status">
      <button data-tool="git">${icon('git')}<span class="ide-branch">Source control</span></button>
      <button data-tool="outline" title="Show problems">${icon('problem')}<span class="ide-issues"></span></button>
      <span class="ide-save-state"></span>
      <button data-tool="goto" title="Go to line"></button><span class="ide-lang"></span>
      <span data-slot="connection"></span>
      ${button('focus','Focus mode · ⇧⌘E','expand')}
    </div>`;
}

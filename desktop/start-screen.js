// Static artwork stays inside the editor bundle. No image or font requests.
function horizon() {
  const stars=Array.from({length:126},(_,i)=>{
    const x=(i*313)%859, y=(i*i*59+27)%233;
    return `<circle cx="${x}" cy="${y}" r="${i%7===0?1.3:.7}" opacity="${.25+(i%6)*.12}"/>`;
  }).join('');
  const contours=Array.from({length:31},(_,i)=>{
    const t=i/30;
    return `<path opacity="${(.76-.65*t).toFixed(2)}" d="M0 310 Q180 225 285 ${250+t*84} T500 ${228+t*110} C660 ${135+t*172} 730 ${277+t*45} 880 ${157+t*175}"/>`;
  }).join('');
  return `<svg class="ide-sky" viewBox="0 0 860 340" fill="none" aria-hidden="true" preserveAspectRatio="xMaxYMid slice">
    <defs>
      <radialGradient id="uh-halo"><stop stop-color="#afa3ff" stop-opacity=".64"/><stop offset=".45" stop-color="#7164e1" stop-opacity=".33"/><stop offset="1" stop-color="#4756cb" stop-opacity="0"/></radialGradient>
      <linearGradient id="uh-moon" x1=".24" y1=".04" x2=".68" y2=".9">
        <stop stop-color="#e3ffff"/><stop offset=".12" stop-color="#90dff9"/><stop offset=".4" stop-color="#9594fb"/><stop offset=".8" stop-color="#5c57b6"/><stop offset="1" stop-color="#483584"/>
      </linearGradient>
      <linearGradient id="uh-mist"><stop stop-color="#5477d5" stop-opacity="0"/><stop offset=".7" stop-color="#9fbff8"/><stop offset="1" stop-color="#d090ff"/></linearGradient>
      <linearGradient id="uh-ridge" x2="0" y2="1"><stop stop-color="#534e91"/><stop offset=".7" stop-color="#181f37"/></linearGradient>
      <linearGradient id="uh-slope" x2="0" y2="1"><stop stop-color="#252f58"/><stop offset="1" stop-color="#141a2a"/></linearGradient>
    </defs>
    <ellipse cx="635" cy="155" rx="352" ry="262" fill="url(#uh-halo)"/>
    <g fill="#d8edff">${stars}</g>
    <g transform="translate(655 130) rotate(-17)">
      <circle r="112" stroke="#b1defb" opacity=".16" stroke-dasharray="1 5"/>
      <ellipse rx="176" ry="24" stroke="#acafff" opacity=".56"/>
      <circle r="77" fill="url(#uh-moon)" stroke="#dcf4ff" stroke-opacity=".4"/>
      <path d="M-176 0a176 24 0 0 0 352 0" stroke="#e8edff" stroke-width="1.8"/>
      <path d="M-197 0a197 29 0 0 0 394 0" stroke="#c0cdfc" opacity=".47"/>
      <circle cx="-151" cy="15" r="3.5" fill="#d4f8ff"/>
    </g>
    <g stroke="#e1f6ff" stroke-width="1.1"><path d="M491 91h12m-6-6v12m275-45h8m-4-4v8m-246 111h8m-4-4v8"/></g>
    <path d="M180 280L420 222L471 206L488 210L524 183L547 196L587 171L640 203L708 170L740 183L784 153L860 178V340H180Z" fill="url(#uh-ridge)"/>
    <path d="M230 270L420 222L471 206L488 210L524 183L547 196L587 171L640 203L708 170L740 183L784 153L860 178" stroke="url(#uh-mist)" opacity=".56"/>
    <path d="M320 277L445 231L523 203L554 218L628 187L669 204L682 201L725 217L779 186L798 187L860 143V340H320Z" fill="url(#uh-slope)"/>
    <g stroke="url(#uh-mist)" stroke-width="1">${contours}</g>
  </svg>`;
}
const sky=horizon();

export function startScreen(project,recent,e,icon,fileIcon){
  const row=([tool,glyph,name,shortcut])=>`<button ${tool==='projects'?'data-action="project-list"':`data-tool="${tool}"`}>${icon(glyph)}<span>${name}</span>${shortcut?`<kbd>${shortcut}</kbd>`:icon('chevron')}</button>`;
  const folder=project.path.replace(/^\/Users\/[^/]+(?=\/|$)/,'~');
  return `<div class="code-empty">
    <div class="ide-landscape">${sky}
      <div class="ide-project-intro">
        <div class="ide-overline">${icon('code')} Ultharness IDE</div>
        <h2 title="${e(project.name)}">${e(project.name)}</h2>
        <p title="${e(project.path)}">${icon('folder')}<span>${e(folder)}</span></p>
        <div class="ide-start-actions">
          <button class="button primary" data-tool="new">${icon('plus')}New file</button>
          <button class="button" data-tool="files">${icon('search')}Go to file<kbd>⌘P</kbd></button>
        </div>
      </div>
    </div>
    <div class="ide-home-body">
      ${recent.length?`<div class="ide-recent"><h3>Recently opened</h3>
      ${recent.map(path=>`<button data-edit="file" data-path="${e(path)}">${fileIcon(path)}<span>${e(path)}</span>${icon('arrow')}</button>`).join('')}</div>`:''}
      <div class="ide-shortcuts">
        <section><h3>Project</h3>
          ${[['search','search','Search project','⇧⌘F'],['terminal','terminal','Toggle terminal','⌃`'],['git','git','Source control']].map(row).join('')}
        </section>
        <section><h3>Workspace</h3>
          ${[['assistant','spark','Project agent','⌘L'],['commands','command','All commands','⇧⌘P'],['projects','grid','Switch project']].map(row).join('')}
        </section>
      </div>
    </div>
  </div>`;
}

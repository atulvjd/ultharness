import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, chmodSync, existsSync, readdirSync, lstatSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
if (process.platform !== 'darwin') throw new Error('Build the disk image on macOS with Xcode Command Line Tools installed.');
if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Packaging requires Node.js 24 or later.');
const outputOption = process.argv.indexOf('--out');
const output = path.resolve(outputOption >= 0 ? process.argv[outputOption + 1] : path.join(root, 'dist'));
if ([root, os.homedir(), '/'].includes(output)) throw new Error('Choose a dedicated build output directory.');
const arch = process.arch === 'arm64' ? 'arm64' : process.arch === 'x64' ? 'x86_64' : null;
if (!arch) throw new Error('Only Apple Silicon and Intel macOS runtimes are supported.');
const identity=process.env.UH_DEVELOPER_ID;
const profile=process.env.UH_NOTARY_PROFILE;
if(identity&&!identity.startsWith('Developer ID Application:'))throw new Error('Expected Developer ID Application identity.');
if(profile&&!identity)throw new Error('Developer ID required to notarize.');
const signing=identity?['--options','runtime','--timestamp','--sign',identity]:['--sign','-'];
const minimum = '14.0';
const node = process.execPath;
const license = path.resolve(node, '../../LICENSE');
const npmRoot = path.resolve(node, '../../lib/node_modules/npm');
if (!existsSync(path.join(npmRoot, 'bin/npm-cli.js'))) throw new Error('npm is required beside the official Node installation to bundle project verification tools.');
const npmVersion = JSON.parse(readFileSync(path.join(npmRoot, 'package.json'), 'utf8')).version;
if (!existsSync(license)) throw new Error('Node runtime LICENSE not found next to its installation. Use an official Node distribution.');
const work = mkdtempSync(path.join(os.tmpdir(), 'ultharness-macos-build-'));
const app = path.join(output, 'Ultharness.app');
const contents = path.join(app, 'Contents');
const resources = path.join(contents, 'Resources');
const run = (command, args, env = {}) => {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.error?.message})`);
};
try {
  mkdirSync(output, { recursive: true });
  rmSync(app, { recursive: true, force: true });
  for (const dir of ['MacOS', 'Resources/app/public', 'Resources/app/desktop', 'Resources/app/scripts', 'Resources/app/docs', 'Resources/runtime', 'Resources/licenses']) mkdirSync(path.join(contents, dir), { recursive: true });
  for (const file of ['server.mjs', 'assistant-catalog.mjs', 'local-downloads.mjs', 'local-models.mjs', 'language.mjs', 'desktop/language-service.mjs', 'editor.mjs', 'recovery.mjs', 'ide.mjs', 'terminal.mjs', 'public/editor.css', 'gateway.mjs', 'public/gateway.js', 'public/gateway.css', 'worktrees.mjs', 'workspace-backup.mjs', 'integrations.mjs', 'adapters.mjs', 'context.mjs', 'checkpoints.mjs', 'usage.mjs', 'preview.mjs', 'delivery.mjs', 'routing.mjs', 'openclaw.mjs', 'scripts/openclaw-mcp.mjs', 'package.json', 'README.md', 'docs/AGENT_ADAPTERS.md', 'public/index.html', 'public/app.js', 'public/style.css', 'public/workspace.css', 'desktop/server-entry.mjs', 'scripts/aim.mjs']) {
    cpSync(path.join(root, file), path.join(resources, 'app', file));
  }
  const compiler=path.join(root,'node_modules/typescript');
  const target=path.join(resources,'app/node_modules/typescript');
  mkdirSync(path.join(target,'lib'),{recursive:true});
  for(const file of ['LICENSE.txt','ThirdPartyNoticeText.txt','package.json','lib/typescript.js',...readdirSync(path.join(compiler,'lib')).filter(f=>f.startsWith('lib.')&&f.endsWith('.d.ts')).map(f=>'lib/'+f)])
    cpSync(path.join(compiler,file),path.join(target,file));
  const bundle = await build({entryPoints:[path.join(root,'desktop/editor.js')],bundle:true,minify:true,format:'esm',
    // xterm creates its theme and renderer styles at runtime. Keep the desktop CSP intact.
    plugins:[{name:'terminal-style-nonce',setup(builder){
      builder.onLoad({filter:/xterm\.m?js$/},args=>({
        contents:readFileSync(args.path,'utf8').replace(/([\w$.]+\.createElement\(["']style["']\))/g,
          "Object.assign($1,{nonce:document.querySelector('meta[name=editor-style-nonce]').content})"),
        loader:'js'
      }));
    }}],
    target:'safari17',metafile:true,outfile:path.join(resources,'app/public/editor.js')});
  const sheet=path.join(resources,'app/public/editor.css');
  writeFileSync(sheet,readFileSync(path.join(root,'node_modules/@xterm/xterm/css/xterm.css'),'utf8')+'\n'+readFileSync(path.join(root,'public/editor.css'),'utf8'));
  run('/usr/bin/xcrun',['clang','-O2','-Wall','-target',`${arch}-apple-macosx${minimum}`,'desktop/pty.c','-o',path.join(resources,'runtime/uh-pty')]);
  run('/usr/bin/codesign',['--force',...signing,path.join(resources,'runtime/uh-pty')]);
  const licenses = new Set();
  for (const input of Object.keys(bundle.metafile.inputs)) {
    let dir = path.dirname(path.resolve(input));
    while (dir !== root && dir !== path.dirname(dir) && !existsSync(path.join(dir,'package.json'))) dir=path.dirname(dir);
    if (dir!==root && existsSync(path.join(dir,'LICENSE'))) licenses.add(dir);
  }
  writeFileSync(path.join(resources,'licenses/Editor-LICENSES.txt'),[...licenses].map(dir=>path.relative(root,dir)+'\n'+readFileSync(path.join(dir,'LICENSE'),'utf8')).join('\n\n'));
  cpSync(node, path.join(resources, 'runtime/node'));
  chmodSync(path.join(resources, 'runtime/node'), 0o755);
  cpSync(npmRoot, path.join(resources, 'runtime/lib/node_modules/npm'), { recursive: true });
  symlinkSync('lib/node_modules/npm/bin/npm-cli.js', path.join(resources, 'runtime/npm'));
  symlinkSync('lib/node_modules/npm/bin/npx-cli.js', path.join(resources, 'runtime/npx'));
  cpSync(license, path.join(resources, 'licenses/Node-LICENSE.txt'));
  writeFileSync(path.join(contents, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Ultharness</string>
<key>CFBundleDisplayName</key><string>Ultharness</string>
<key>CFBundleIdentifier</key><string>local.ultharness.desktop</string>
<key>CFBundleExecutable</key><string>Ultharness</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>${pkg.version}</string>
<key>CFBundleVersion</key><string>${pkg.version}</string>
<key>CFBundleIconFile</key><string>Ultharness.icns</string>
<key>LSMinimumSystemVersion</key><string>${minimum}</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
<key>NSHumanReadableCopyright</key><string>Ultharness</string>
</dict></plist>`);
  writeFileSync(path.join(contents, 'PkgInfo'), 'APPL????');
  const cache = path.join(output, '.swift-module-cache'); mkdirSync(cache, { recursive: true });
  console.log('Compiling native macOS window…');
  run('/usr/bin/xcrun', ['swiftc', '-parse-as-library', '-swift-version', '5', '-O', '-target', `${arch}-apple-macosx${minimum}`, '-module-cache-path', cache, '-framework', 'AppKit', '-framework', 'WebKit', '-framework', 'UserNotifications', '-framework', 'Security', path.join(root, 'desktop/Ultharness.swift'), '-o', path.join(contents, 'MacOS/Ultharness')]);
  const iconset = path.join(work, 'Ultharness.iconset');
  run('/usr/bin/xcrun', ['swift', '-module-cache-path', cache, path.join(root, 'desktop/make-icon.swift'), iconset]);
  run('/usr/bin/iconutil', ['-c', 'icns', iconset, '-o', path.join(resources, 'Ultharness.icns')]);
  // Leave the official Node binary's signature and JIT entitlements intact.
  run('/usr/bin/codesign', ['--force', ...signing, app]);
  run('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]);
  run(path.join(resources, 'runtime/node'), ['--version']);
  run(path.join(resources, 'runtime/node'), [path.join(resources, 'runtime/lib/node_modules/npm/bin/npm-cli.js'), '--version']);
  const forbidden = [];
  function check(dir) {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (name === '.env' || name.startsWith('.env.') || name === '.ultharness' || /\.(sqlite|sqlite-wal|sqlite-shm|log)$/.test(name)) forbidden.push(full);
      if (lstatSync(full).isDirectory()) check(full);
    }
  }
  check(app);
  if (forbidden.length) throw new Error('Private runtime data appeared in the package.');
  const image = path.join(work, 'image'); mkdirSync(image);
  run('/usr/bin/ditto', [app, path.join(image, 'Ultharness.app')]);
  symlinkSync('/Applications', path.join(image, 'Applications'));
  cpSync(path.join(root, 'desktop/INSTALL.txt'), path.join(image, 'Read Me.txt'));
  const name = `Ultharness-${pkg.version}-${process.arch === 'arm64' ? 'arm64' : 'x64'}.dmg`;
  const dmg = path.join(output, name);
  console.log('Creating drag-to-Applications disk image…');
  run('/usr/bin/hdiutil', ['create', '-volname', 'Ultharness', '-srcfolder', image, '-format', 'UDZO', '-imagekey', 'zlib-level=9', '-ov', dmg]);
  if(identity)run('/usr/bin/codesign',['--timestamp','--sign',identity,dmg]);
  if(profile){
    run('/usr/bin/xcrun',['notarytool','submit',dmg,'--keychain-profile',profile,'--wait']);
    run('/usr/bin/xcrun',['stapler','staple',dmg]);
    run('/usr/bin/xcrun',['stapler','validate',dmg]);
    run('/usr/sbin/spctl',['--assess','--type','open','--context','context:primary-signature',dmg]);
  }
  run('/usr/bin/hdiutil', ['verify', dmg]);
  const sha256 = createHash('sha256').update(readFileSync(dmg)).digest('hex');
  writeFileSync(`${dmg}.sha256`, `${sha256}  ${name}\n`);
  writeFileSync(path.join(output, 'build-info.json'), JSON.stringify({ version: pkg.version, architecture: arch, minimumMacOS: minimum, bundledNode: process.version, bundledNpm: npmVersion, signing: profile?'Developer ID + stapled':identity?'Developer ID (not notarized)':'ad-hoc (not notarized)', privateDataIncluded: false, sha256, builtAt: new Date().toISOString() }, null, 2) + '\n');
  console.log(`Created ${dmg}`);
} finally { rmSync(work, { recursive: true, force: true }); }

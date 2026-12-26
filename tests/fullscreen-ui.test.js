'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const commonPages = [
  'public/index.html',
  'public/file.html',
  'public/games.html',
  'public/dokumentasi.html'
];
const standaloneMenuPages = [
  'game/block-blast/index.html',
  'game/catur/catur.html'
];
const raftPage = 'game/raft/index.html';

for (const page of commonPages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  if (!html.includes('/assets/css/fullscreen.css')) throw new Error(`${page}: fullscreen CSS missing`);
  if (!html.includes('/assets/js/fullscreen.js')) throw new Error(`${page}: fullscreen JS missing`);
  if (!html.includes('id="siteMenu"')) throw new Error(`${page}: navigation menu missing`);
  if (!html.includes('id="menuToggle"')) throw new Error(`${page}: hamburger trigger missing`);
}

for (const page of standaloneMenuPages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  if (!html.includes('/assets/css/fullscreen.css')) throw new Error(`${page}: fullscreen CSS missing`);
  if (!html.includes('/assets/js/fullscreen.js')) throw new Error(`${page}: fullscreen JS missing`);
  if (!html.includes('data-page-menu-trigger')) throw new Error(`${page}: page menu trigger missing`);
  if (!html.includes('data-page-menu')) throw new Error(`${page}: page settings menu missing`);
  if (!html.includes('data-fullscreen-toggle')) throw new Error(`${page}: fullscreen switch missing`);
}

const raftHtml = fs.readFileSync(path.join(root, raftPage), 'utf8');
if (!raftHtml.includes('id="tp"')) throw new Error('Raft HUD toolbar missing');
if (!raftHtml.includes('/assets/js/fullscreen.js')) throw new Error('Raft fullscreen script missing');

const script = fs.readFileSync(path.join(root, 'public/assets/js/fullscreen.js'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'public/assets/css/fullscreen.css'), 'utf8');
for (const token of ['requestFullscreen', 'exitFullscreen', 'fullscreenchange', 'webkitRequestFullscreen', 'data-fullscreen-toggle', 'addSwitchToSiteMenu', 'request.call(root, { navigationUI: \'hide\' })']) {
  if (!script.includes(token)) throw new Error(`fullscreen.js missing ${token}`);
}
if (!script.includes("if (raft)")) throw new Error('Raft-specific menu branch missing');
if (!script.includes('initPageMenu()')) throw new Error('Standalone page menu initialization missing');
if (!script.includes("var PREF_KEY = 'faturdev.fullscreen.auto.v1'")) throw new Error('Persistent fullscreen preference key missing');
if (!script.includes("return saved === null ? true : saved === 'on'")) throw new Error('Non-Raft pages do not default to auto fullscreen ON');
if (!script.includes('installFirstInteractionAutoStart()')) throw new Error('First-interaction fullscreen activation missing');
if (!script.includes('!event.isTrusted')) throw new Error('Automatic activation must ignore synthetic clicks');
if (!script.includes('isNavigationClick(event)') || !script.includes('isFormEntryClick(event)')) throw new Error('Auto activation must skip navigation and form-entry clicks');
if (!script.includes('window.localStorage.setItem(PREF_KEY')) throw new Error('Fullscreen ON/OFF preference is not persisted');
const raftBranch = script.indexOf('if (raft) {');
const autoInstall = script.indexOf('installFirstInteractionAutoStart();');
if (raftBranch < 0 || autoInstall < raftBranch || !script.slice(raftBranch, autoInstall).includes('return;')) throw new Error('Raft must remain excluded from automatic fullscreen startup');
if (!styles.includes('#tp .site-fullscreen-toggle')) throw new Error('Raft HUD fullscreen placement missing');
if (!styles.includes('.page-settings-menu[hidden]')) throw new Error('Standalone settings menu hidden state missing');
if (!styles.includes('.fullscreen-menu-toggle.is-on::after')) throw new Error('ON switch state styling missing');
if (!styles.includes('.fullscreen-menu-hint')) throw new Error('First-interaction fullscreen hint styling missing');

const fileHtml = fs.readFileSync(path.join(root, 'public/file.html'), 'utf8');
if (!fileHtml.includes('id="menuToggle"') || !fileHtml.includes('id="siteMenu"')) throw new Error('File & Tugas does not provide the shared navigation menu');
console.log(`Fullscreen menu tests passed (${commonPages.length + standaloneMenuPages.length} non-Raft pages + dedicated Raft HUD).`);

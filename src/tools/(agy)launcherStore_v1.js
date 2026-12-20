// (agy) launcherStore v1 — 인터넷 즐겨찾기·내 앱 목록 저장소 (userData/launcher.json)
// 렌더러는 항목 id 만 보낸다. 주소와 경로는 여기서 검사한 값만 저장하고, 실행 직전에 main 이 다시 검사한다.
const fs = require('fs');
const path = require('path');
const { readJson, writeJson, isBlocked } = require('../jsonStore');

const MAX_ITEMS = 30;
const MAX_TITLE = 40;
const MAX_URL = 2000;
const DEFAULT_SITES = [
  { title: '구글', url: 'https://www.google.com/' },
  { title: '네이버', url: 'https://www.naver.com/' },
  { title: '유튜브', url: 'https://www.youtube.com/' },
];

// 사용자가 친 주소를 http/https 주소로 바꾼다. 안 되면 null.
function normalizeUrl(text) {
  if (typeof text !== 'string') return null;
  let t = text.trim();
  if (!t || t.length > MAX_URL || /[\s<>"\\]/.test(t)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t) && !/^(javascript|data|file|mailto|vbscript|blob|about):/i.test(t)) t = 'https://' + t;
  let u;
  try { u = new URL(t); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username || u.password) return null; // user:pass@ 로 주소를 속이는 형태
  if (!u.hostname.includes('.') && u.hostname !== 'localhost') return null;
  return u.href.length <= MAX_URL ? u.href : null;
}

// 실행해도 되는 파일 경로인가: 드라이브 절대경로의 .exe/.lnk 파일 (UNC·폴더·그 밖의 확장자는 거부)
function isLaunchablePath(p, exists = (f) => fs.existsSync(f) && fs.statSync(f).isFile()) {
  if (typeof p !== 'string' || p.length > 260 || p.includes('\0')) return false;
  if (!/^[A-Za-z]:\\/.test(p)) return false;
  if (!/\.(exe|lnk)$/i.test(p)) return false;
  if (p.includes('/') || p.slice(2).includes(':') || p.split('\\').some((seg) => seg === '..' || seg === '.')) return false; // 슬래시·ADS(:스트림)·상대 구간 거부
  try { return exists(p); } catch { return false; }
}

const cleanTitle = (t, fallback = '') => (typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE) : '') || fallback;
const newId = (taken) => { for (;;) { const id = 'l' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7); if (!taken.has(id)) return id; } };

const isKakaoExe = (p) => typeof p === 'string' && /^[A-Za-z]:\\/.test(p) && path.win32.basename(p).toLowerCase() === 'kakaotalk.exe';

class LauncherStore {
  constructor(filePath, { exists } = {}) {
    this.filePath = filePath;
    this.exists = exists;
    this.load();
  }

  load() {
    this.sites = [];
    this.apps = [];
    this.kakaoPath = '';
    const raw = readJson(this.filePath, v => Array.isArray(v.sites) && Array.isArray(v.apps));
    if (isBlocked(this.filePath)) return;
    if (!raw) {
      DEFAULT_SITES.forEach((s) => this.addSite(s, false));
      this.save();
      return;
    }
    const ids = new Set();
    for (const s of Array.isArray(raw.sites) ? raw.sites : []) {
      const url = normalizeUrl(s?.url);
      if (!url || typeof s.id !== 'string' || ids.has(s.id) || this.sites.length >= MAX_ITEMS) continue;
      ids.add(s.id);
      this.sites.push({ id: s.id, title: cleanTitle(s.title, url), url });
    }
    for (const a of Array.isArray(raw.apps) ? raw.apps : []) {
      if (typeof a?.path !== 'string' || !/^[A-Za-z]:\\/.test(a.path) || !/\.(exe|lnk)$/i.test(a.path)) continue; // 존재 여부는 실행할 때 확인
      if (typeof a.id !== 'string' || ids.has(a.id) || this.apps.length >= MAX_ITEMS) continue;
      ids.add(a.id);
      this.apps.push({ id: a.id, title: cleanTitle(a.title, path.basename(a.path)), path: a.path });
    }
    if (isKakaoExe(raw.kakaoPath)) this.kakaoPath = raw.kakaoPath;
  }

  ids() { return new Set([...this.sites, ...this.apps].map((i) => i.id)); }
  save() { return writeJson(this.filePath, { version: 1, sites: this.sites, apps: this.apps, kakaoPath: this.kakaoPath }); }
  // 렌더러에는 경로 대신 이름만 보낸다
  view() {
    return {
      sites: this.sites.map(({ id, title, url }) => ({ id, title, url })),
      apps: this.apps.map(({ id, title }) => ({ id, title })),
    };
  }
  getSite(id) { return this.sites.find((s) => s.id === id) || null; }
  getApp(id) { return this.apps.find((a) => a.id === id) || null; }

  addSite(raw, save = true) {
    const url = normalizeUrl(raw?.url);
    if (!url) return { error: 'bad-url' };
    if (this.sites.length >= MAX_ITEMS) return { error: 'full' };
    let host = '';
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { /* 위에서 검사됨 */ }
    const site = { id: newId(this.ids()), title: cleanTitle(raw?.title, host), url };
    this.sites.push(site);
    if (save && !this.save()) { this.sites.pop(); return { error: 'save' }; }
    return { ok: true, id: site.id };
  }

  addApp(filePath, title) {
    if (!isLaunchablePath(filePath, this.exists)) return { error: 'bad-path' };
    if (this.apps.length >= MAX_ITEMS) return { error: 'full' };
    if (this.apps.some((a) => a.path.toLowerCase() === filePath.toLowerCase())) return { error: 'duplicate' };
    const app = { id: newId(this.ids()), title: cleanTitle(title, path.basename(filePath).replace(/\.(exe|lnk)$/i, '')), path: filePath };
    this.apps.push(app);
    if (!this.save()) { this.apps.pop(); return { error: 'save' }; }
    return { ok: true, id: app.id };
  }

  remove(id) {
    const { sites, apps } = this;
    const n = this.sites.length + this.apps.length;
    this.sites = this.sites.filter((s) => s.id !== id);
    this.apps = this.apps.filter((a) => a.id !== id);
    if (this.sites.length + this.apps.length === n) return false;
    if (!this.save()) { this.sites = sites; this.apps = apps; return false; }
    return true;
  }

  setKakaoPath(p) {
    if (!isKakaoExe(p) || !isLaunchablePath(p, this.exists)) return false;
    const previous = this.kakaoPath;
    this.kakaoPath = p;
    if (!this.save()) { this.kakaoPath = previous; return false; }
    return true;
  }
}

// 카카오톡이 보통 깔리는 자리
function kakaoCandidates(env = process.env) {
  const out = [];
  for (const base of [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA]) {
    if (base) out.push(path.win32.join(base, 'Kakao', 'KakaoTalk', 'KakaoTalk.exe'));
  }
  return out;
}

module.exports = { LauncherStore, normalizeUrl, isLaunchablePath, kakaoCandidates, MAX_ITEMS, DEFAULT_SITES };

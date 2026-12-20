// (agy) notesStore v1 — 포스트잇 저장소 (userData/notes.json). 입력은 모두 여기서 검사한다.
const { readJson, writeJson, writeDeferred, isBlocked } = require('../jsonStore');

const COLORS = ['yellow', 'pink', 'green', 'blue', 'purple'];
const MAX_NOTES = 100;
const MAX_TEXT = 10000;
const SIZE = { minW: 160, minH: 120, maxW: 800, maxH: 900, defW: 240, defH: 240 };

const isInt = (n) => Number.isInteger(n) && Math.abs(n) < 100000;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function sanitizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !/^n[0-9a-z]{6,16}$/.test(raw.id)) return null;
  return {
    id: raw.id,
    ...(raw.hidden === true ? { hidden: true } : {}),
    text: typeof raw.text === 'string' ? raw.text.slice(0, MAX_TEXT) : '',
    color: COLORS.includes(raw.color) ? raw.color : 'yellow',
    x: isInt(raw.x) ? raw.x : null,
    y: isInt(raw.y) ? raw.y : null,
    w: isInt(raw.w) ? clamp(raw.w, SIZE.minW, SIZE.maxW) : SIZE.defW,
    h: isInt(raw.h) ? clamp(raw.h, SIZE.minH, SIZE.maxH) : SIZE.defH,
  };
}

// 렌더러가 보낸 변경 요청: 허용된 키만, 검사를 통과한 값만 받는다
function sanitizePatch(raw) {
  const patch = {};
  if (!raw || typeof raw !== 'object') return patch;
  if (typeof raw.hidden === 'boolean') patch.hidden = raw.hidden;
  if (typeof raw.text === 'string') patch.text = raw.text.slice(0, MAX_TEXT);
  if (COLORS.includes(raw.color)) patch.color = raw.color;
  for (const k of ['x', 'y']) if (isInt(raw[k])) patch[k] = raw[k];
  if (isInt(raw.w)) patch.w = clamp(raw.w, SIZE.minW, SIZE.maxW);
  if (isInt(raw.h)) patch.h = clamp(raw.h, SIZE.minH, SIZE.maxH);
  return patch;
}

function newId(taken = new Set()) {
  for (;;) {
    const id = 'n' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
    if (!taken.has(id)) return id;
  }
}

class NotesStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.notes = [];
    this.load();
  }

  load() {
    this.revision = (this.revision || 0) + 1;
    this.dirty = false;
    const raw = readJson(this.filePath, v => Array.isArray(v.notes));
    const list = Array.isArray(raw?.notes) ? raw.notes : [];
    const seen = new Set();
    this.notes = [];
    for (const item of list) {
      const note = sanitizeNote(item);
      if (!note || seen.has(note.id) || this.notes.length >= MAX_NOTES) continue;
      seen.add(note.id);
      this.notes.push(note);
    }
  }

  save(backup = true) {
    this.revision++;
    this.dirty = !writeJson(this.filePath, { version: 1, notes: this.notes }, backup);
    return !this.dirty;
  }

  // 자주 바뀌는 글·위치는 메모리에만 반영해 두고 flush() 로 한꺼번에 저장한다
  flush() {
    return !this.dirty || this.save(false);
  }

  async flushAsync() {
    if (!this.dirty) return true;
    if (this.pending?.revision === this.revision) return this.pending.promise;
    const revision = this.revision;
    const current = () => revision === this.revision;
    const promise = writeDeferred(this.filePath, { version: 1, notes: this.notes }, current);
    this.pending = { revision, promise };
    const saved = await promise;
    if (this.pending?.promise === promise) this.pending = null;
    if (saved && current()) this.dirty = false;
    return saved;
  }

  list() {
    return this.notes.map((n) => ({ ...n }));
  }

  get(id) {
    const note = this.notes.find((n) => n.id === id);
    return note ? { ...note } : null;
  }

  create(bounds = {}) {
    if (isBlocked(this.filePath) || this.notes.length >= MAX_NOTES) return null;
    const color = COLORS[this.notes.length % COLORS.length];
    const note = sanitizeNote({ id: newId(new Set(this.notes.map((n) => n.id))), text: '', color, ...bounds });
    this.notes.push(note);
    this.save();
    return { ...note };
  }

  update(id, rawPatch, { defer = false } = {}) {
    const note = this.notes.find((n) => n.id === id);
    if (!note) return null;
    Object.assign(note, sanitizePatch(rawPatch));
    if (defer) { this.revision++; this.dirty = true; }
    else this.save(false);
    return { ...note };
  }

  remove(id) {
    const before = this.notes.length;
    const previous = this.notes;
    this.notes = this.notes.filter((n) => n.id !== id);
    if (this.notes.length === before) return false;
    if (!this.save()) { this.notes = previous; return false; }
    return true;
  }
}

module.exports = { NotesStore, sanitizeNote, sanitizePatch, COLORS, MAX_NOTES, MAX_TEXT, SIZE };

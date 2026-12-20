// (agy) calendarStore v1 — 달력 일정 저장소 (userData/calendar.json)
const { readJson, writeJson } = require('../jsonStore');
const { isValidKey } = require('./(agy)calendarMath_v1');

const MAX_EVENTS = 3000;
const MAX_TITLE = 100;

function sanitizeEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !/^e[0-9a-z]{6,16}$/.test(raw.id)) return null;
  if (!isValidKey(raw.date)) return null;
  const title = typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE) : '';
  if (!title) return null;
  const time = typeof raw.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) ? raw.time : '';
  return { id: raw.id, date: raw.date, title, time };
}

function newId(taken) {
  for (;;) {
    const id = 'e' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
    if (!taken.has(id)) return id;
  }
}

const byDateTime = (a, b) => (a.date + (a.time || '99:99')).localeCompare(b.date + (b.time || '99:99'));

class CalendarStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.events = [];
    this.load();
  }

  load() {
    const raw = readJson(this.filePath, v => Array.isArray(v.events));
    const list = Array.isArray(raw?.events) ? raw.events : [];
    const seen = new Set();
    this.events = [];
    for (const item of list) {
      const ev = sanitizeEvent(item);
      if (!ev || seen.has(ev.id) || this.events.length >= MAX_EVENTS) continue;
      seen.add(ev.id);
      this.events.push(ev);
    }
    this.events.sort(byDateTime);
  }

  save() {
    return writeJson(this.filePath, { version: 1, events: this.events });
  }

  // from~to(포함) 날짜 키 범위의 일정
  list(from, to) {
    if (!isValidKey(from) || !isValidKey(to)) return [];
    return this.events.filter((e) => e.date >= from && e.date <= to).map((e) => ({ ...e }));
  }

  add(raw) {
    if (this.events.length >= MAX_EVENTS) return { error: 'full' };
    const ev = sanitizeEvent({ id: newId(new Set(this.events.map((e) => e.id))), date: raw?.date, title: raw?.title, time: raw?.time });
    if (!ev) return { error: 'invalid' };
    const previous = this.events.slice();
    this.events.push(ev);
    this.events.sort(byDateTime);
    if (!this.save()) { this.events = previous; return { error: 'save' }; }
    return { event: { ...ev } };
  }

  update(id, raw) {
    const index = this.events.findIndex((e) => e.id === id);
    if (index < 0) return { error: 'missing' };
    const old = this.events[index];
    const ev = sanitizeEvent({ id, date: raw?.date ?? old.date, title: raw?.title ?? old.title, time: raw?.time ?? old.time });
    if (!ev) return { error: 'invalid' };
    const previous = this.events.slice();
    this.events[index] = ev;
    this.events.sort(byDateTime);
    if (!this.save()) { this.events = previous; return { error: 'save' }; }
    return { event: { ...ev } };
  }

  remove(id) {
    const before = this.events.length;
    const previous = this.events;
    this.events = this.events.filter((e) => e.id !== id);
    if (this.events.length === before) return false;
    if (!this.save()) { this.events = previous; return false; }
    return true;
  }
}

module.exports = { CalendarStore, sanitizeEvent, MAX_EVENTS, MAX_TITLE };

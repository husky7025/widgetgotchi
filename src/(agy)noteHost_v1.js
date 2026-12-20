// (agy) noteHost v1 — one private pipe for all Windows notes and fullscreen detection.
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { createInterface } = require('readline');

function createNoteHost({ electron, onChange, onFailure }) {
  const { app, screen } = electron;
  const exe = app?.isPackaged ? path.join(process.resourcesPath,'WidgetNotes.exe') :
    path.join(__dirname,'..','build','WidgetNotes.exe');
  if (process.platform !== 'win32' || !app || !fs.existsSync(exe)) return null;

  const ids = new Set();
  let child, watch, disabled = false, serial = 0;
  const pending = new Map();
  function send(...fields) {
    child?.stdin.write(fields.join('\t') + '\n');
  }
  function stop() {
    const old = child;
    child = null;
    if (old && !old.stdin.destroyed) old.stdin.end('stop\n');
    for (const done of pending.values()) done(false);
    pending.clear();
  }
  function idle() {
    if (!ids.size && !watch) stop();
  }
  function receive(line) {
    const [op, id, ...data] = line.split('\t');
    if (op === 'synced') return pending.get(id)?.(true);
    if (op === 'full') return watch?.(id === '1');
    if (!ids.has(id)) return;
    if (op === 'text') onChange(id, {text:Buffer.from(data[0],'base64').toString('utf8')});
    if (op === 'color') onChange(id, {color:data[0]});
    if (op === 'bounds') {
      const [x,y,width,height] = data.map(Number);
      if (![x,y,width,height].every(Number.isSafeInteger) || width<1 || height<1) return;
      const r = screen.screenToDipRect(null,{x,y,width,height});
      onChange(id, {x:r.x,y:r.y,w:r.width,h:r.height});
    }
    if (op === 'new') onChange(id, null, 'new');
    if (op === 'delete') {
      if (!onChange(id, null, 'delete')) return send('failed',id);
      send('removed',id);
    }
    if (op === 'hide') onChange(id, {hidden:true});
    if (op === 'hide' || op === 'delete') {
      ids.delete(id);
      idle();
    }
  }
  function ensure() {
    if (disabled) return false;
    if (child) return true;
    let proc;
    try { proc = spawn(exe,[],{stdio:['pipe','pipe','ignore']}); }
    catch { disabled = true; return false; }
    child = proc;
    const timer = setTimeout(fail,10000);
    function fail() {
      clearTimeout(timer);
      if (child !== proc) return;
      disabled = true;
      const lost = [...ids];
      ids.clear();
      stop();
      proc.kill();
      onFailure(lost,watch);
      watch = null;
    }
    proc.once('error',fail);
    proc.once('close',fail);
    proc.stdout.on('error',fail);
    proc.stdin.on('error',fail);
    createInterface({input:proc.stdout}).on('line',line=>{
      if (child !== proc) return;
      if (line === 'ready') clearTimeout(timer);
      else receive(line);
    });
    return true;
  }
  return {
    ids,
    open(note, bounds, focus) {
      if (!ensure()) return false;
      const r = screen.dipToScreenRect(null,bounds);
      ids.add(note.id);
      send('open',note.id,r.x,r.y,r.width,r.height,note.color,Buffer.from(note.text,'utf8').toString('base64'),focus?1:0);
      return true;
    },
    watch(callback) {
      if (callback && !ensure()) return false;
      watch = callback;
      send('watch',watch?1:0);
      idle();
      return true;
    },
    sync() {
      if (!ids.size) return null;
      return new Promise(resolve=>{
        const key = String(++serial);
        const timeout = setTimeout(()=>pending.get(key)?.(false),4000);
        pending.set(key,ok=>{clearTimeout(timeout);pending.delete(key);resolve(ok);});
        send('sync',key);
      });
    },
    reset() {
      ids.clear();
      stop();
      if (watch && ensure()) send('watch',1);
    },
  };
}
module.exports = { createNoteHost };

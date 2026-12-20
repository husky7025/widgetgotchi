// (agy) deskStore v1 — only explicit saves go to disk. No clipboard history in JSON.
const { readJson, writeJson, isBlocked } = require('../jsonStore');
const { randomUUID } = require('crypto');
const path = require('path');
const day = (now = Date.now()) => {
  const d = new Date(now);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
};
const docs = new Set('.txt .md .csv .pdf .hwp .hwpx .xlsx .xls .docx .doc .pptx .ppt .png .jpg .jpeg .gif .webp .bmp .mp3 .mp4 .wav .mov .zip .odt .ods .odp'.split(' '));
function validTarget(file,kind) {
  if (typeof file !== 'string' || !/^[a-z]:\\/i.test(file) || file.length>512 ||
      /[\/:\x00-\x1f]/.test(file.slice(2)) || file.split('\\').some(s=>/[. ]$/.test(s))) return false;
  return kind==='folder' || (kind==='file' && docs.has(path.win32.extname(file).toLowerCase()));
}
function empty() { return {tasks:[],pins:[],links:[],focusDay:'',minutes:0}; }
function clean(raw) {
  if (!raw) return empty();
  const seen = new Set();
  const data = empty();
  for(const [group,max,len] of [['tasks',200,150],['pins',50,4000],['links',60,120]]) {
    if(!Array.isArray(raw[group]) || raw[group].length>max) throw Error('invalid list');
    for(const item of raw[group]) {
      const { id,text } = item;
      if(typeof id!=='string' || !/^[a-f0-9-]{36}$/.test(id) || seen.has(id) ||
         typeof text!=='string' || !text.trim() || text.length>len) throw Error('invalid entry');
      seen.add(id);
      const next = {id,text};
      if(group==='tasks') {
        if(!/^\d{4}-\d\d-\d\d$/.test(item.date)) throw Error('invalid date');
        Object.assign(next,{date:item.date,done:item.done===true,rewarded:item.rewarded===true});
      }
      if(group==='links') {
        if(!validTarget(item.path,item.kind)) throw Error('invalid file');
        Object.assign(next,{kind:item.kind,path:item.path});
      }
      data[group].push(next);
    }
  }
  if(Number.isInteger(raw.minutes) && raw.minutes>=0 && raw.minutes<=1440 && typeof raw.focusDay==='string'){
    data.focusDay=raw.focusDay; data.minutes=raw.minutes;
  }
  return data;
}
class DeskStore {
  constructor(filePath) { this.filePath=filePath; this.load(); }
  load() {
    const raw=readJson(this.filePath, value => Boolean(clean(value)));
    this.invalid=isBlocked(this.filePath);
    this.data=clean(raw);
  }
  change(op,arg={},now=Date.now()) {
    if(this.invalid) return {error:'파일을 읽지 못했어요. 백업을 확인해 주세요.'};
    const data=structuredClone(this.data);
    const today=day(now);
    const task=data.tasks.find(t=>t.id===arg.id);
    let reward=false;
    const text=typeof arg.text==='string'?arg.text:'';
    if(op==='focus') {
      data.minutes=Math.min(1440,(data.focusDay===today?data.minutes:0)+arg.minutes);
      data.focusDay=today;
    } else if(op==='task' || op==='edit') {
      if(!text.trim() || text.length>150) return {error:'할 일을 150자 이내로 입력해 주세요.'};
      if(op==='edit' && task) task.text=text.trim();
      else if(op==='task') {
        if(data.tasks.length>=200) return {error:'완료한 일을 정리해 주세요.'};
        data.tasks.push({id:randomUUID(),text:text.trim(),date:today,done:false,rewarded:false});
      } else return {error:'할 일을 찾지 못했어요.'};
    } else if(op==='toggle' && task) {
      task.done=!task.done;
      reward=task.done && !task.rewarded;
      if(task.done) { task.date=today; task.rewarded=true; }
    } else if(op==='pin') {
      if(!text.trim() || text.length>4000) return {error:'상용구는 1~4,000자까지 저장할 수 있어요.'};
      if(data.pins.length>=50 || data.pins.some(p=>p.text===text)) return {error:'이미 저장했거나 50개가 찼어요.'};
      data.pins.unshift({id:randomUUID(),text});
    } else if(op==='link') {
      if(!validTarget(arg.path,arg.kind)) return {error:'폴더 또는 지원하는 문서·이미지·미디어 파일을 골라 주세요.'};
      if(data.links.length>=60 || data.links.some(p=>p.path.toLowerCase()===arg.path.toLowerCase())) return {error:'이미 등록했거나 60개가 찼어요.'};
      data.links.push({id:randomUUID(),kind:arg.kind,path:arg.path,text:(path.win32.basename(arg.path)||arg.path).slice(0,120)});
    } else if(op==='remove' && ['tasks','pins','links'].includes(arg.group)) {
      data[arg.group]=data[arg.group].filter(x=>x.id!==arg.id);
    } else if(op==='clearDone') data.tasks=data.tasks.filter(t=>!t.done);
    else return {error:'항목을 확인하세요.'};
    if(!writeJson(this.filePath,data)) return {error:'저장하지 못했어요.'};
    this.data=data;
    return {reward};
  }
  view(now=Date.now()) {
    const {tasks,links,pins,focusDay,minutes}=this.data;
    const today=day(now);
    return {today,tasks:tasks.filter(t=>!t.done||t.date===today),completed:tasks.filter(t=>t.done).length,
      links:links.map(({id,kind,text})=>({id,kind,text})),pins,minutes:today===focusDay?minutes:0};
  }
}

class Clock {
  constructor(finish,now=Date.now) { this.now=now; this.finish=finish; this.reset(); }
  reset() {
    clearTimeout(this.timeout);
    this.mode='timer'; this.duration=300000; this.elapsed=0; this.started=null;
  }
  view() {
    const running=this.started!==null;
    const elapsed=this.elapsed+(running?Math.max(0,this.now()-this.started):0);
    return {mode:this.mode,duration:this.duration,running,elapsed};
  }
  start(mode,minutes) {
    if(!['timer','focus','watch','break'].includes(mode) || !Number.isInteger(minutes)|| minutes<1 || minutes>180) return false;
    this.reset(); this.mode=mode; this.duration=mode==='watch'?0:minutes*60000;
    this.resume(); return true;
  }
  resume() {
    if(this.started!==null || (this.duration && this.elapsed>=this.duration)) return;
    this.started=this.now();
    this.check();
  }
  pause() {
    if(this.started===null) return;
    const elapsed=this.view().elapsed;
    // Completion may start another timer synchronously.
    if(this.duration && elapsed>=this.duration) return this.check();
    this.elapsed=elapsed;
    this.started=null; clearTimeout(this.timeout);
  }
  check() {
    if(this.started===null || !this.duration) return;
    clearTimeout(this.timeout);
    const remaining=this.duration-this.view().elapsed;
    if(remaining>0) { this.timeout=setTimeout(()=>this.check(),remaining); this.timeout.unref?.(); return; }
    this.elapsed=this.duration; this.started=null;
    this.finish(this.mode,this.duration/60000);
  }
}
module.exports={DeskStore,clean,validTarget,Clock,day};

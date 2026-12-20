// (agy) recovery v1 — 저장 실패와 복원 회귀 검사
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {createTools} = require('../src/(agy)tools_v1');
const {transfer} = require('../src/(agy)preferences_v1');
const {Growth} = require('../src/growth');

function fixture(t, electron = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'wg-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const file = path.join(dir,'backup.json');
  const dialog = {
    showOpenDialog: async () => ({filePaths:[file]}),
    showSaveDialog: async () => ({filePath:file}),
    showMessageBox: async () => ({response:1}),
  };
  const growth = new Growth(path.join(dir,'growth.json'));
  const open = () => createTools({electron,userDataDir:dir,getPetWindow:()=>null});
  return {dir,file,dialog,open,tools:open(),growth,configFile:path.join(dir,'config.json'),config:{petName:'별이'}};
}

test('메모와 돌봄은 파일 잠금 해제 후 재저장한다',t=>{
  const {tools,open,growth} = fixture(t);
  const n = tools.notes.create();
  const rename = fs.renameSync;
  t.mock.method(fs,'renameSync',()=>{throw Error('busy');});
  tools.notes.update(n.id,{text:'저장 대기'},{defer:true});
  assert.equal(tools.flush(),false);
  growth.care('pet');
  assert.ok(growth.dirty);
  fs.renameSync = rename;
  assert.ok(tools.flush() && growth.flush());
  assert.equal(open().notes.get(n.id).text,'저장 대기');
  assert.equal(new Growth(growth.filePath).state.points,1);
});

test('저장 실패한 일정과 실행 목록 변경은 취소한다',t=>{
  const {tools:{calendar:c,launcher:l,notes:n}} = fixture(t);
  const event = c.add({date:'2026-12-19',title:'원본'}).event;
  const note = n.create();
  const old = l.view();
  c.save = l.save = n.save = () => false;
  assert.equal(c.update(event.id,{title:'수정'}).error,'save');
  assert.equal(c.remove(event.id),false);
  assert.equal(c.add(event).error,'save');
  assert.deepEqual(c.events,[event]);
  assert.equal(l.addSite({url:'example.com'}).error,'save');
  l.exists = () => true;
  assert.equal(l.addApp('C:\\a.exe').error,'save');
  assert.equal(l.setKakaoPath('C:\\KakaoTalk.exe'),false);
  assert.equal(l.remove(old.sites[0].id),false);
  assert.deepEqual(l.view(),old);
  assert.equal(n.remove(note.id),false);
  assert.ok(n.get(note.id));
});

test('전체 백업은 숨긴 메모, 일정, 앱, 이미지까지 복원하고 기존 이미지 파일을 보존한다',async t=>{
  const ctx = fixture(t);
  const {notes,calendar,launcher} = ctx.tools;
  const image = 'custom-character-123.png';
  ctx.config = {petName:'별이',character:'custom',customImage:image,images:[{file:image,label:'사진'}]};
  fs.writeFileSync(path.join(ctx.dir,image),'original');
  const note = notes.create({hidden:true,text:'수업'});
  calendar.add({date:'2026-12-19',title:'회의'});
  launcher.exists = () => true;
  launcher.addApp('C:\\a.exe');
  launcher.setKakaoPath('C:\\KakaoTalk.exe');
  launcher.addSite({url:'example.org'});
  await transfer('backup',ctx);
  notes.remove(note.id);
  calendar.remove(calendar.events[0].id);
  launcher.remove(launcher.apps[0].id);
  fs.writeFileSync(path.join(ctx.dir,image),'changed');
  const {next} = await transfer('restore',ctx);
  assert.deepEqual(notes.get(note.id),note);
  assert.equal(calendar.events[0].title,'회의');
  assert.equal(launcher.apps[0].path,'C:\\a.exe');
  assert.equal(launcher.kakaoPath,'C:\\KakaoTalk.exe');
  assert.equal(launcher.sites.at(-1).url,'https://example.org/');
  assert.equal(next.customImage,next.images[0].file);
  assert.equal(fs.readFileSync(path.join(ctx.dir,next.customImage),'utf8'),'original');
  assert.equal(fs.readFileSync(path.join(ctx.dir,image),'utf8'),'changed');
});

test('복원 마지막 단계 실패 시 먼저 교체한 파일도 되돌린다',async t=>{
  const ctx = fixture(t);
  await transfer('backup',ctx);
  const n = ctx.tools.notes.create({hidden:true,text:'유지'});
  ctx.growth.care('pet');
  ctx.configFile = path.join(ctx.dir,'missing','config.json');
  await assert.rejects(transfer('restore',ctx));
  assert.deepEqual(ctx.open().notes.get(n.id),n);
  assert.equal(new Growth(ctx.growth.filePath).state.points,1);
});

test('메모 100장 중 숨긴 창은 제외하고 시작 창을 8개로 제한한다',t=>{
  let count = 0;
  class Window extends require('node:events').EventEmitter {
    webContents = {id:++count,on(){},setWindowOpenHandler(){}};
    setMenuBarVisibility(){}
    loadFile(){}
  }
  const {tools} = fixture(t,{BrowserWindow:Window,screen:{
    getCursorScreenPoint(){}, getDisplayNearestPoint(){return {workArea:{x:0,y:0,width:1280,height:720}};}
  }});
  tools.notes.notes = Array.from({length:100},(_,i)=>({id:'n'+i,hidden:i<20,w:240,h:240}));
  tools.restoreNotes();
  assert.equal(count,8);
  assert.deepEqual(Array.from(tools.registry.values(),e=>e.noteId),Array.from({length:8},(_,i)=>'n'+(20+i)));
});

test('일시적인 접근 실패 시 원본과 백업을 건드리지 않고 다시 읽을 때까지 저장을 막는다',t=>{
  const {tools}=fixture(t);
  const store=tools.desk.store;
  store.change('pin',{text:'old'});
  store.change('pin',{text:'new'});
  const file=store.filePath;
  const read=fs.readFileSync;
  const before=read(file), backup=read(file+'.bak1');
  const mock=t.mock.method(fs,'readFileSync',(name,...args)=>{
    if(name===file) throw Object.assign(Error('busy'),{code:'EBUSY'});
    return read(name,...args);
  });
  store.load();
  mock.mock.restore();
  assert.ok(store.invalid);
  assert.ok(store.change('task',{text:'new task'}).error);
  assert.deepEqual(read(file),before);
  assert.deepEqual(read(file+'.bak1'),backup);
  store.load();
  assert.equal(store.data.pins.length,2);
  assert.equal(store.change('task',{text:'ok'}).error,undefined);
});

test('깨진 원본을 보존하고 형식이 맞는 가장 최근 자동 백업을 복원한다',t=>{
  const store=fixture(t).tools.desk.store;
  store.change('pin',{text:'recover'});
  const file=store.filePath;
  fs.copyFileSync(file,file+'.bak2');
  fs.writeFileSync(file+'.bak1','{"tasks":42}');
  fs.writeFileSync(file,'{broken');
  store.load();
  assert.equal(store.data.pins[0].text,'recover');
  assert.deepEqual(JSON.parse(fs.readFileSync(file)),store.data);
  const copy=fs.readdirSync(path.dirname(file)).find(n=>n.startsWith('desk.json.broken-'));
  assert.equal(fs.readFileSync(path.join(path.dirname(file),copy),'utf8'),'{broken');
});

test('복구할 수 없는 메모는 빈 값으로 백업하지 않고 수동 복원 후 다시 저장한다',async t=>{
  const ctx=fixture(t), notes=ctx.tools.notes;
  const note=notes.create({hidden:true,text:'saved'});
  await transfer('backup',ctx);
  fs.writeFileSync(notes.filePath,'{broken');
  notes.load();
  assert.equal(notes.create(),null);
  assert.equal(notes.save(),false);
  assert.equal(fs.readFileSync(notes.filePath,'utf8'),'{broken');
  notes.load();
  await assert.rejects(transfer('backup',ctx));
  await transfer('restore',ctx);
  assert.equal(notes.get(note.id).text,'saved');
  assert.ok(notes.save());
});

test('비동기 저장 도중 새 편집·종료 저장·복원이 먼저 끝나도 이전 내용으로 덮지 않는다',async t=>{
  const ctx=fixture(t), notes=ctx.tools.notes;
  const note=notes.create({hidden:true,text:'original'});
  const change=text=>notes.update(note.id,{text},{defer:true});
  change('pending');
  const first=notes.flushAsync();
  change('latest');
  assert.equal(await first,false);
  assert.ok(notes.dirty);
  assert.deepEqual(await Promise.all([notes.flushAsync(),notes.flushAsync()]),[true,true]);
  change('old');
  const second=notes.flushAsync();
  change('final');
  assert.ok(notes.flush());
  assert.equal(await second,false);
  assert.equal(ctx.open().notes.get(note.id).text,'final');
  change('stale');
  const third=notes.flushAsync();
  notes.load();
  assert.equal(await third,false);
  assert.equal(ctx.open().notes.get(note.id).text,'final');
  assert.ok(!fs.readdirSync(ctx.dir).some(name=>name.endsWith('.tmp')));
});

test('성장·일정·실행 목록은 읽기 실패 뒤 쓰기를 차단하고 정상 재시작하면 원본을 사용한다',t=>{
  const ctx=fixture(t);
  ctx.growth.care('pet');
  ctx.tools.calendar.add({date:'2026-12-19',title:'기존'});
  ctx.tools.launcher.addSite({url:'example.org'});
  const files=[ctx.growth.filePath,ctx.tools.calendar.filePath,ctx.tools.launcher.filePath];
  const before=files.map(file=>fs.readFileSync(file));
  const read=fs.readFileSync;
  const mock=t.mock.method(fs,'readFileSync',(file,...args)=>{
    if(files.includes(file)) throw Object.assign(Error('locked'),{code:'EACCES'});
    return read(file,...args);
  });
  const temp=ctx.open(), growth=new Growth(ctx.growth.filePath);
  mock.mock.restore();
  assert.equal(growth._save(),false);
  assert.equal(temp.calendar.add({date:'2026-12-20',title:'새 일정'}).error,'save');
  assert.equal(temp.launcher.addSite({url:'test.org'}).error,'save');
  assert.deepEqual(files.map(file=>read(file)),before);
  const ok=ctx.open();
  assert.equal(ok.calendar.events[0].title,'기존');
  assert.equal(ok.launcher.sites.at(-1).url,'https://example.org/');
  assert.equal(new Growth(files[0]).state.points,1);
});

test('메모 비동기 파일 잠금 실패 시 다음 저장에서 재시도하고 임시 파일을 정리한다',async t=>{
  const ctx=fixture(t), notes=ctx.tools.notes;
  const note=notes.create({hidden:true,text:'old'});
  notes.update(note.id,{text:'new'},{defer:true});
  const mock=t.mock.method(fs,'renameSync',()=>{throw Error('busy');});
  assert.equal(await notes.flushAsync(),false);
  assert.ok(notes.dirty);
  assert.equal(JSON.parse(fs.readFileSync(notes.filePath)).notes[0].text,'old');
  mock.mock.restore();
  assert.ok(await notes.flushAsync());
  assert.equal(ctx.open().notes.get(note.id).text,'new');
  assert.ok(!fs.readdirSync(ctx.dir).some(name=>name.endsWith('.tmp')));
});

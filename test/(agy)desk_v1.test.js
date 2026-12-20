// (agy) desk v1 — use a fake clock and clipboard only
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),os=require('os');
const {DeskStore,validTarget,Clock,clean}=require('../src/tools/(agy)deskStore_v1');
const {Growth}=require('../src/growth');
const {createDesk}=require('../src/(agy)desk_v1');
const {sanitize,MENU_IDS,transfer}=require('../src/(agy)preferences_v1');
const {createTools}=require('../src/(agy)tools_v1');
function folder(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wg-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
test('legacy menu upgrades to eight tools and new choices keep their order',()=>{
  assert.deepEqual(sanitize({menuItems:['calc','web','app','kakao']}).menuItems,MENU_IDS);
  assert.deepEqual(sanitize({menuItems:['timer','clipboard','todo']}).menuItems,['timer','clipboard','todo']);
});
test('timer accounts for pause, sleep, completion once, stopwatch and reset',()=>{
  let now=0;
  const done=[];
  const clock=new Clock((...args)=>done.push(args),()=>now);
  assert.equal(clock.start('timer',0),false);
  clock.start('focus',25);
  now=1000;clock.pause();now+=10000;
  assert.equal(clock.view().elapsed,1000);
  clock.resume();now+=1500000;clock.check();clock.check();
  assert.deepEqual(done,[['focus',25]]);
  clock.start('watch',1);now+=20000000;clock.pause();
  assert.equal(clock.view().elapsed,20000000);
  clock.reset();assert.equal(clock.view().elapsed,0);
});
test('unfinished tasks roll over, rewards survive restart, invalid saves do not mutate',t=>{
  const file=path.join(folder(t),'desk.json');
  const store=new DeskStore(file);
  const a=+new Date(2026,11,19),b=+new Date(2026,11,20);
  store.change('task',{text:'보고서'},a);
  store.change('task',{text:'수업'},a);
  const id=store.data.tasks[0].id;
  assert.ok(store.change('toggle',{id},a).reward);
  assert.equal(store.view(b).tasks.length,1);
  assert.equal(new DeskStore(file).view(b).tasks[0].text,'수업');
  store.change('toggle',{id},b);
  assert.equal(store.change('toggle',{id},b).reward,false);
  store.change('focus',{minutes:25},a);
  assert.equal(store.view(a).minutes,25);
  assert.equal(store.view(b).minutes,0);
  store.filePath=path.join(file,'absent.json');
  assert.ok(store.change('task',{text:'추가'}).error);
  assert.equal(store.data.tasks.length,2);
});
test('daily reward cap and reset',t=>{
  const file=path.join(folder(t),'growth');
  const g=new Growth(file),d=+new Date(2026,11,10);
  for(let i=0;i<10;i++) assert.equal(g.rewardDesk(d),true);
  assert.equal(new Growth(file).rewardDesk(d),false);
  assert.equal(g.rewardDesk(d+86400000),true);
});
test('local document targets and backup validation',()=>{
  assert.ok(validTarget('C:\\work\\수업.hwpx','file'));
  assert.ok(validTarget('C:\\work','folder'));
  for(const p of ['C:\\x.cmd','C:\\..\\x.pdf','\\\\host\\a.pdf','C:\\foo:bad.pdf']) assert.ok(!validTarget(p,'file'));
  assert.throws(()=>clean({tasks:[],pins:[],links:[{path:'bad'}]}));
});
test('opt-in clipboard is ephemeral, bounded, and isolated from tool windows',async t=>{
  const dir=folder(t);
  let text='before', reads=0, run;
  const clipboard={availableFormats:()=>['text/plain'],readText:()=>{reads++;return text;},writeText:s=>text=s};
  const w={webContents:{send(){}},isDestroyed:()=>false};
  const desk=createDesk({electron:{clipboard},userDataDir:dir,getPetWindow:()=>w});
  t.mock.method(global,'setInterval',fn=>{run=fn;return {unref(){}};});
  const call=(op,arg)=>desk.handle({sender:w.webContents},'clipboard',op,arg);
  assert.equal((await desk.handle({sender:{}},'clipboard','view')).error,'denied');
  assert.equal((await call('view')).enabled,false);
  assert.equal(reads,0);
  await call('observe',{enabled:true});
  for(let i=0;i<30;i++){text='sensitive'+i;run();}
  assert.equal((await call('view')).history.length,20);
  await call('pin',{text:'상용구'});
  assert.ok(!fs.readFileSync(desk.store.filePath,'utf8').includes('sensitive'));
  assert.deepEqual((await call('observe',{enabled:false})).history,[]);
  await call('copy',{id:desk.store.data.pins[0].id});assert.equal(text,'상용구');
  desk.stop();
});
test('full backup restores tasks, phrases and folders without recent clipboard',async t=>{
  const dir=folder(t),file=path.join(dir,'backup.json');
  const tools=createTools({electron:{},userDataDir:dir,getPetWindow:()=>null});
  const store=tools.desk.store;
  const ctx={tools,growth:new Growth(path.join(dir,'g.json')),configFile:path.join(dir,'cfg.json'),config:{petName:'냥이'},
    dialog:{showSaveDialog:async()=>({filePath:file}),showOpenDialog:async()=>({filePaths:[file]}),showMessageBox:async()=>({response:1})}};
  store.change('task',{text:'a'});store.change('pin',{text:'b'});store.change('link',{kind:'folder',path:'C:\\work'});
  await transfer('backup',ctx);
  const copy=JSON.parse(fs.readFileSync(file,'utf8')).desk;
  assert.equal(copy.history,undefined);
  store.change('task',{text:'c'});
  await transfer('restore',ctx);
  assert.deepEqual(store.data,copy);
});

test('집중 종료 순간 일시정지해도 새 휴식 타이머는 계속 돈다',()=>{
  let now=0;
  const done=[];
  const clock=new Clock(mode=>{
    done.push(mode);
    if(mode==='focus') clock.start('break',5);
  },()=>now);
  clock.start('focus',5);
  now=300000;
  clock.pause();
  assert.equal(clock.view().mode,'break');
  assert.equal(clock.view().running,true);
  now+=300000;
  clock.check();
  assert.deepEqual(done,['focus','break']);
});

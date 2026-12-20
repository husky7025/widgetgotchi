// (agy) smoke tools v1 — 계산기·포스트잇·달력 창을 실제 Electron에서 열어 저장·복원·권한 검사를 확인한다
const {app,BrowserWindow,ipcMain} = require('electron');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const dir = fs.mkdtempSync(path.join(root,'.qa-'));
app.setPath('userData',dir);
app.setPath('sessionData',dir);
const source = process.argv.includes('--asar-test') ? path.join(root,'dist','win-unpacked','resources','app.asar','src') : path.join(root,'src');
const get = name=>require(path.join(source,name));
// Exercise the Electron fallback even when the native helper is installed.
const toolModule=get('(agy)tools_v1');
const factory=toolModule.createTools;
toolModule.createTools=options=>factory({...options,nativeNotes:false});
get('startup').createStartup=()=>({isOn:()=>false});
function end(error) {
  console.log(error ? 'SMOKE FAILED '+error.stack : 'SMOKE PASSED');
  app.exit(error?1:0);
}
setTimeout(()=>end(Error('timeout')),60000);
process.on('uncaughtException',end);
process.on('unhandledRejection',end);
BrowserWindow.prototype.showInactive = ()=>{};
const opened=[];
const {shell}=require('electron');
shell.openExternal=async u=>{opened.push(u);};
shell.openPath=async p=>{opened.push(p);return '';};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const find=part=>BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed()&&w.webContents.getURL().includes(part));
const waitFor=async(part,n=1)=>{for(let i=0;i<80;i++){const w=find(part);if(w.length>=n&&!w.some(x=>x.webContents.isLoading()))return w;await wait(100);}throw Error('window not found '+part);};
const json=f=>{try{return JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));}catch{return null;}};
let started=false;
app.on('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.on('console-message',(_,level,msg)=>{if (level===3) end(Error(msg));});
  wc.once('did-finish-load',async()=>{
    if (started || wc.getURL().includes('/tools/')) return;
    started=true;
    try {
      const run=s=>wc.executeJavaScript(s);
      // 펫 창에서 메모 열기
      await run("window.widgetgotchi.openTool('memo')");
      const [note]=await waitFor('note_v1');
      const nrun=s=>note.webContents.executeJavaScript(s);
      await nrun("(()=>{const t=document.getElementById('text');t.value='안녕 <b>메모</b>';t.dispatchEvent(new Event('input'));})()");
      await wait(900);
      let saved=json('notes.json');
      assert.ok(JSON.stringify(saved).includes('안녕 <b>메모</b>'),'note saved');
      assert.equal(await nrun("document.querySelector('#text').value"),'안녕 <b>메모</b>');
      assert.equal(await nrun("document.querySelectorAll('b').length"),0,'no html injection');
      // 새 포스트잇
      await nrun("document.getElementById('new').click()");
      await waitFor('note_v1',2);
      await nrun("document.getElementById('hide').click()");
      await wait(300);
      assert.equal(find('note_v1').length,1);
      assert.equal(json('notes.json').notes[0].hidden,true);
      await run("window.widgetgotchi.openTool('memo')");
      await waitFor('note_v1',2);
      assert.equal(json('notes.json').notes[0].hidden,false);
      // 모두 닫고 복원
      for (const w of find('note_v1')) w.destroy();
      await wait(300);
      const tools=require(path.join(source,'(agy)tools_v1.js'));
      assert.ok(tools.TOOL_IDS.includes('memo'));
      await run("window.widgetgotchi.openTool('bogus')");
      await wait(200);
      assert.equal(find('bogus').length,0);
      // 도구를 열면 캐릭터가 말한다 (반응 간격 8초가 지난 뒤에 확인)
      await wait(8200);
      await run("window.widgetgotchi.openTool('web')");
      await wait(400);
      assert.ok(await run("document.querySelector('#speech-bubble').classList.contains('visible')"));
      assert.ok(/🌐|구경|나들이/.test(await run("document.querySelector('#speech-bubble').textContent")));
      // 계산기
      await run("window.widgetgotchi.openTool('calc')");
      const [calc]=await waitFor('calc_v1');
      const crun=s=>calc.webContents.executeJavaScript(s);
      for (const k of '12+30%='.split('')) await crun(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)}}))`);
      await crun("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))");
      await wait(200);
      assert.equal((await crun("document.getElementById('result').textContent")).trim(),'15.6');
      await run("window.widgetgotchi.openTool('calc')");
      await wait(200);
      assert.equal(find('calc_v1').length,1,'calc single instance');
      // 달력
      await run("window.widgetgotchi.openTool('calendar')");
      const [cal]=await waitFor('calendar_v1');
      const lrun=s=>cal.webContents.executeJavaScript(s);
      await wait(300);
      assert.equal(await lrun("document.querySelectorAll('.cal-cell').length"),42);
      await lrun("(()=>{document.getElementById('what').value='회의 <i>x</i>';document.getElementById('time').value='09:30';document.getElementById('form').requestSubmit();})()");
      await wait(500);
      assert.ok(JSON.stringify(json('calendar.json')).includes('회의 <i>x</i>'),'event saved');
      assert.equal(await lrun("document.querySelectorAll('i').length"),0);
      assert.ok((await lrun("document.getElementById('day-list').textContent")).includes('09:30'));
      await lrun("document.querySelector('#day-list .del').click()");
      await wait(400);
      assert.ok(!JSON.stringify(json('calendar.json')).includes('회의'),'event removed');
      // 다른 종류 창이 보낸 요청은 거부된다 (달력 창이 메모 API 호출)
      assert.equal(await lrun("window.tool.noteGet()"),null);
      assert.equal(await crun("window.tool.calList('2026-01-01','2026-12-31').then(r=>r.length)"),0);
      // 인터넷 즐겨찾기
      await run("window.widgetgotchi.openTool('web')");
      const [web]=await waitFor('web_v1');
      const wrun=s=>web.webContents.executeJavaScript(s);
      await wait(300);
      assert.equal(await wrun("document.querySelectorAll('#list .go').length"),3);
      await wrun("document.querySelector('#list .go').click()"); await wait(300);
      assert.deepEqual(opened,['https://www.google.com/']);
      await wrun("(()=>{document.getElementById('site-url').value='javascript:alert(1)';document.getElementById('form').requestSubmit();})()"); await wait(300);
      assert.equal(await wrun("document.querySelectorAll('#list .go').length"),3);
      assert.ok((await wrun("document.getElementById('msg').textContent")).length>0);
      await wrun("(()=>{document.getElementById('site-title').value='<b>학교</b>';document.getElementById('site-url').value='school.kr';document.getElementById('form').requestSubmit();})()"); await wait(400);
      assert.equal(await wrun("document.querySelectorAll('#list .go').length"),4);
      assert.equal(await wrun("document.querySelectorAll('b').length"),0);
      // 다른 종류 창은 거부, 모르는 id는 실행 안 됨
      assert.deepEqual(await lrun("window.tool.launchRun('x')"),{error:'denied'});
      assert.deepEqual(await wrun("window.tool.launchRun('nope')"),{error:'bad-url'});
      assert.equal(opened.length,1);
      // 내 앱 창은 목록만 (파일 선택창은 main 이 열므로 여기서는 열지 않는다)
      await run("window.widgetgotchi.openTool('app')");
      const [apps]=await waitFor('apps_v1');
      assert.equal(await apps.webContents.executeJavaScript("document.querySelectorAll('#list .go').length"),0);
      assert.deepEqual(await wrun("window.tool.launchAddApp()"),{error:'denied'});
      assert.deepEqual(await wrun("window.tool.launchList().then(r=>r.apps)"),[]);
      // 재시작 복원: 저장된 메모(2장)가 다시 열린다 (IPC는 등록하지 않고 복원만 확인)
      const count=(json('notes.json')?.notes||json('notes.json')||[]);
      const expected=Array.isArray(count)?count.length:Object.keys(count).length;
      assert.ok(expected>=2,'two notes persisted');
      const again=require(path.join(source,'(agy)tools_v1.js')).createTools({electron:require('electron'),userDataDir:dir,getPetWindow:()=>win});
      again.restoreNotes();
      await waitFor('note_v1',2);
      assert.equal(find('note_v1').length,expected);
      again.closeAll();
      const { dialog } = require('electron');
      const file = path.join(dir,'transfer.json');
      dialog.showSaveDialog = async () => ({filePath:file});
      dialog.showOpenDialog = async () => ({filePaths:[file]});
      dialog.showMessageBox = async () => ({response:1});
      assert.equal((await run("window.widgetgotchi.transfer('backup')")).saved,true);
      assert.equal(json('transfer.json').format,'WidgetGotchi/2');
      assert.ok((await run("window.widgetgotchi.transfer('restore')")).growth);
      await waitFor('note_v1',2);
      assert.equal(find('note_v1').length,expected);
      assert.equal(find('apps_v1').length,0);
      end();
    } catch(e){ end(e); }
  });
});
get('main');

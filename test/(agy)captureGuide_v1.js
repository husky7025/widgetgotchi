// (agy) captureGuide v1 — 사용법 그림용: 계산기·포스트잇·달력 창과 캐릭터 첫 화면을 캡처한다.
// 실행: node_modules\.bin\electron.cmd "test/(agy)captureGuide_v1.js" [출력폴더]   (기본 docs/guide)
// 임시 프로필과 합성 데이터만 쓴다.
const {app,BrowserWindow,shell} = require('electron');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname,'..');
const out = path.resolve(process.argv[2] || path.join(root,'docs','guide'));
const dir = fs.mkdtempSync(path.join(root,'.qa-'));
fs.mkdirSync(out,{recursive:true});
app.setPath('userData',dir);
app.setPath('sessionData',dir);
const get = name=>require(path.join(root,'src',name));
get('startup').createStartup=()=>({isOn:()=>false});
const toolModule=get('(agy)tools_v1');
const factory=toolModule.createTools;
toolModule.createTools=options=>factory({...options,nativeNotes:false});
BrowserWindow.prototype.showInactive = ()=>{};
shell.openExternal=async()=>{};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const find=part=>BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed()&&w.webContents.getURL().includes(part));
const waitFor=async part=>{for(let i=0;i<80;i++){const w=find(part);if(w.length&&!w.some(x=>x.webContents.isLoading()))return w[0];await wait(100);}throw Error('window not found '+part);};
const end=e=>{console.log(e?'CAPTURE FAILED '+e.stack:'CAPTURE DONE '+out);app.exit(e?1:0);};
setTimeout(()=>end(Error('timeout')),60000);
process.on('uncaughtException',end);
process.on('unhandledRejection',end);
const save=async(wc,name)=>{
  await wc.capturePage(undefined,{stayHidden:true});
  await wait(400);
  fs.writeFileSync(path.join(out,name+'.png'),(await wc.capturePage(undefined,{stayHidden:true})).toPNG());
};
let started=false;
app.on('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.once('did-finish-load',async()=>{
    if (started || wc.getURL().includes('/tools/')) return;
    started=true;
    try {
      const run=s=>wc.executeJavaScript(s);
      await wait(900);
      await save(wc,'pet');
      await run("window.widgetgotchi.openTool('calc')");
      const calc=await waitFor('calc_v1');
      const crun=s=>calc.webContents.executeJavaScript(s);
      await wait(300);
      for (const k of ['1','2','×','3','+','4','5']) await crun(`document.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k==='×'?'*':k)},bubbles:true}))`);
      await crun("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))");
      await wait(300);
      await save(calc.webContents,'calc');
      await run("window.widgetgotchi.openTool('memo')");
      const note=await waitFor('note_v1');
      await wait(300);
      await note.webContents.executeJavaScript("(()=>{const t=document.getElementById('text');t.value='내일 준비물\\n- 수업 자료\\n- 출석부';t.dispatchEvent(new Event('input'));})()");
      await wait(900);
      await save(note.webContents,'memo');
      await run("window.widgetgotchi.openTool('calendar')");
      const cal=await waitFor('calendar_v1');
      await wait(400);
      await cal.webContents.executeJavaScript("(()=>{document.getElementById('what').value='학년 회의';document.getElementById('time').value='09:30';document.getElementById('form').requestSubmit();})()");
      await wait(700);
      await save(cal.webContents,'calendar');
      end();
    } catch (e) { end(e); }
  });
});
get('main');

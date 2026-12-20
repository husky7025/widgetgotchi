// (agy) smoke desk v1 — operate via the pet renderer in a clean profile
const electron=require('electron');
const {app,BrowserWindow,clipboard,shell,dialog}=electron;
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dir=fs.mkdtempSync(path.join(root,'.qa-desk-'));
app.setPath('userData',dir); app.setPath('sessionData',dir);
const source=process.argv.includes('--asar-test')?path.join(root,'dist/win-unpacked/resources/app.asar/src'):path.join(root,'src');
require(path.join(source,'startup')).createStartup=()=>({isOn:()=>false});
let clip='before',opened='';
clipboard.readText=()=>clip;
clipboard.writeText=s=>clip=s;
clipboard.availableFormats=()=>['text/plain'];
shell.openPath=async f=>{opened=f;return '';};
shell.openExternal=async u=>{opened=u;};
dialog.showOpenDialog=async()=>({filePaths:[dir]});
function fail(e){console.error(e); app.exit(1);}
process.on('uncaughtException',fail);
process.on('unhandledRejection',fail);
setTimeout(()=>fail(Error('timeout')),75000);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.once('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.on('console-message',(_,level,msg)=>{if(level===3) fail(Error(msg));});
  wc.once('did-finish-load',async()=>{
    console.log(dir);
    const run=s=>wc.executeJavaScript(s);
    const take=async name=>{if(process.argv.includes('--memory')) return; await wait(650);fs.writeFileSync(path.join(dir,name+'.png'),(await wc.capturePage()).toPNG());};
    const click=async text=>{await run("[...document.querySelectorAll('#desk button')].find(b=>b.textContent==="+JSON.stringify(text)+").click()");await wait(200);};
    const field=(name,value)=>run("(()=>{const e=document.querySelector('[data-field="+name+"]');e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('input'));})()");
    const open=async id=>{
      wc.send('pet-command',{type:'open-radial'});await wait(400);
      await run("document.querySelector('.radial-item[data-id="+id+"]').click()");await wait(350);
      assert.equal(await run('document.querySelector("#desk").hidden'),false);
    };
    const close=async()=>{await run("document.querySelector('#desk header button').click()");await wait(350);};
    const measure=label=>{
      const metrics=app.getAppMetrics();
      console.log(label,metrics.filter(m=>m.type==='Tab').length,'tabs',
        Math.round(metrics.reduce((sum,m)=>sum+m.memory.workingSetSize,0)/1024),'MB working set');
    };
    await wait(600);
    measure('before');
    wc.send('pet-command',{type:'open-radial'});await take('radial');
    await open('timer');await take('timer');
    await click('5분');await close();
    assert.ok(await run("!document.querySelector('#desk-clock').hidden"));
    await open('timer');await click('일시 정지');await click('초기화');await click('스톱워치');await click('일시 정지');await click('초기화');await close();
    await open('todo');await field('task','수업 자료 정리');await click('추가');await click('○');
    await field('task','학년 회의');await click('추가');await take('todo');
    assert.equal(await run("document.querySelector('#desk .done').textContent"),'수업 자료 정리');
    await close();
    await open('clipboard');await field('pin','안녕하세요');await click('저장');await click('안녕하세요');assert.equal(clip,'안녕하세요');
    await click('기록 켜기');clip='복사한 글';await wait(1300);await take('clipboard');
    assert.ok(await run("document.querySelector('#desk').textContent.includes('복사한 글')"));
    await click('기록 중 · 끄기');await close();
    await open('favorites');await field('url','example.org');await click('추가');await click('example.org');
    assert.equal(opened,'https://example.org/');
    await click('＋ 폴더');await click(path.basename(dir));assert.equal(opened,dir);
    await take('favorites');await close();
    await wait(1500);measure('after');
    for(let round=2;round<=(process.argv.includes('--memory')?5:2);round++) {
      for(const id of ['timer','todo','clipboard','favorites']) {
      await open(id);
      assert.equal(BrowserWindow.getAllWindows().length,1);
      await close();
    }
      await wait(1500);measure('round '+round);
    }
    assert.equal(BrowserWindow.getAllWindows().length,1);
    assert.equal(app.getAppMetrics().filter(m=>m.type==='Tab').length,1);
    console.log('DESK PASS');app.quit();
  });
});
require(path.join(source,'main'));

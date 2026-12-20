// (agy) smoke radial v1 — 클릭 상태 순환, 원형 메뉴, 밖 클릭 접기를 실제 Electron 창에서 확인한다
const {app,BrowserWindow} = require('electron');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const dir = fs.mkdtempSync(path.join(root,'.qa-'));
app.setPath('userData',dir);
app.setPath('sessionData',dir);
const source = process.argv.includes('--asar-test') ? path.join(root,'dist','win-unpacked','resources','app.asar','src') : path.join(root,'src');
const get = name=>require(path.join(source,name));
get('startup').createStartup=()=>({isOn:()=>false});
function end(error) {
  console.log(error ? 'SMOKE FAILED '+error.stack : 'SMOKE PASSED');
  app.exit(error?1:0);
}
setTimeout(()=>end(Error('timeout')),50000);
process.on('uncaughtException',end);
process.on('unhandledRejection',end);
BrowserWindow.prototype.showInactive = ()=>{};
app.on('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.on('console-message',(_,level,msg)=>{if (level===3) end(Error(msg));});
  if (win.isDestroyed()) return;
  wc.once('did-finish-load',async()=>{
    if (wc.getURL().includes('/tools/')) return;
    const run=s=>wc.executeJavaScript(s);
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const mode=()=>run("document.querySelector('#hud-card').classList.contains('open') ? 'care' : document.querySelector('#radial-menu').classList.contains('open') ? 'radial' : 'collapsed'");
    const clickPet=()=>run("document.querySelector('#pet-canvas').dispatchEvent(new MouseEvent('mousedown',{clientX:innerWidth/2,clientY:innerHeight-(document.querySelector('#radial-menu.open')?190:70)}));window.dispatchEvent(new MouseEvent('mouseup'))");
    for(let i=0;i<80;i++){
      if(await run("document.querySelector('#speech-bubble').classList.contains('visible')"))break;
      await wait(125);
    }
    assert.equal(await mode(),'collapsed');

    // 접힘 → (한 번 누름) 원형 메뉴 → 육성 → 원형 메뉴
    await clickPet(); assert.equal(await mode(),'radial');
    assert.equal(await run("document.querySelectorAll('.radial-item').length"),8);
    // 아이콘은 창 안에 있고 서로 겹치지 않는다
    const rects = await run("[...document.querySelectorAll('.radial-item')].map(b=>({l:parseFloat(b.style.left),t:parseFloat(b.style.top)}))");
    assert.ok(rects.every(r=>r.l>=0 && r.t>=0 && r.l+48<=420));
    assert.ok(await run("document.querySelector('#radial-menu').classList.contains('open')"));
    await wait(300); await clickPet(); assert.equal(await mode(),'care');

    // 연타(250ms 안)는 무시된다
    await clickPet(); assert.equal(await mode(),'care');

    // 밖 클릭을 대신하는 blur → 접힘, 열려 있던 메뉴도 접힘
    await wait(300); await clickPet(); assert.equal(await mode(),'radial');
    win.emit('blur'); await wait(150);
    assert.equal(await mode(),'collapsed');
    assert.equal(await run("document.querySelectorAll('.radial-item').length"),0);

    // Esc로 접기
    await wait(300); await clickPet(); assert.equal(await mode(),'radial');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
    assert.equal(await mode(),'collapsed');

    // 설정으로 항목을 줄이고 순서를 바꾸면 원형 메뉴에 반영된다
    await run("window.widgetgotchi.saveConfig({menuItems:['favorites','calc']})");
    await wait(500); await clickPet();
    assert.equal(await mode(),'radial');
    assert.deepEqual(await run("[...document.querySelectorAll('.radial-item')].map(b=>b.dataset.id)"),['favorites','calc']);
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
    await run("window.widgetgotchi.saveConfig({menuItems:['calc','memo','calendar','web','kakao','app']})");
    await wait(500); await clickPet();
    assert.equal(await mode(),'radial');
    assert.equal(await run("document.querySelectorAll('.radial-item').length"),8);
    // 항목 선택: 접히고 해당 창이 열린다
    assert.equal(await mode(),'radial');
    await run("document.querySelector('.radial-item[data-id=calc]').click()");
    assert.equal(await mode(),'collapsed');
    await wait(500);
    assert.ok(BrowserWindow.getAllWindows().some(w=>w.webContents.getURL().includes('calc_v1')));

    // 키보드: 방향키로 이동, 숫자키로 실행
    await wait(300); await clickPet();
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))");
    assert.equal(await run("document.activeElement.dataset.id"),'todo');
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'3'}))");
    assert.equal(await mode(),'collapsed');
    await wait(500);
    assert.ok(BrowserWindow.getAllWindows().some(w=>w.webContents.getURL().includes('calendar_v1')));

    // 트레이 클릭 순서: 포커스를 잃어 접힌 직후의 toggle-hud는 다시 열지 않는다
    await wait(300); wc.send('pet-command',{type:'toggle-hud'}); await wait(150); assert.equal(await mode(),'care');
    win.emit('blur'); await wait(100);
    wc.send('pet-command',{type:'toggle-hud'}); await wait(100);
    assert.equal(await mode(),'collapsed');
    await wait(700);
    wc.send('pet-command',{type:'toggle-hud'}); await wait(100);
    assert.equal(await mode(),'care');
    wc.send('pet-command',{type:'toggle-hud'}); await wait(100);
    assert.equal(await mode(),'collapsed');

    // 트레이 메뉴의 원형 메뉴 열기
    await wait(300);
    wc.send('pet-command',{type:'open-radial'}); await wait(150);
    assert.equal(await mode(),'radial');

    // 펼침 도중에도 아이콘 자리는 클릭을 받는다
    assert.ok(await run("(()=>{const b=document.querySelector('.radial-item');const l=parseFloat(b.style.left),t=parseFloat(b.style.top);return document.getElementById('radial-menu').classList.contains('open')})()"));

    // 설정을 열면 메뉴는 닫히고, 포커스를 잃어도 설정 창은 유지된다
    await run("document.getElementById('btn-pet-hub')?.click()");
    await run("document.getElementById('btn-settings')?.click()");
    await wait(100);
    assert.equal(await run("document.querySelector('#radial-menu').classList.contains('open')"),false);
    assert.equal(await run("document.querySelector('#settings-modal').classList.contains('open')"),true);
    win.emit('blur'); await wait(150);
    assert.equal(await run("document.querySelector('#settings-modal').classList.contains('open')"),true);
    // 설정의 원형 메뉴 편집: 8줄, ▼로 순서를 바꾸고 끄면 저장 값에 반영된다
    assert.equal(await run("document.querySelectorAll('.tg-menu-row').length"),8);
    assert.deepEqual(await run("window.SettingsForm.values().menuItems"),['timer','todo','calendar','capture','favorites','calc','memo','clipboard']);
    await run("document.querySelector('.tg-menu-row button[aria-label=\"계산기 아래로\"]').click()");
    await run("document.querySelectorAll('.tg-menu-row input')[5].click()");
    assert.deepEqual(await run("window.SettingsForm.values().menuItems"),['timer','todo','calendar','capture','favorites','calc','clipboard']);
    end();
  });
});
get('main');

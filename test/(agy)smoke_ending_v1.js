// (agy) smoke ending v1
// 별도 임시 프로필과 합성 데이터만 사용하는 Electron 통합 검사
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
fs.writeFileSync(path.join(dir,'widgetgotchi-growth.json'),JSON.stringify({points:220,collection:{coins:7}}));
function end(error) {
  console.log(error ? 'SMOKE FAILED '+error.stack : 'SMOKE PASSED');
  app.exit(error?1:0);
}
setTimeout(()=>end(Error('timeout')),55000);
process.on('uncaughtException',end);
process.on('unhandledRejection',end);
BrowserWindow.prototype.showInactive = ()=>{};
app.on('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.on('console-message',(_,level,msg)=>{if (level===3) end(Error(msg));});
  wc.once('did-finish-load',async()=>{
    const run=s=>wc.executeJavaScript(s);
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const click=id=>run("document.getElementById('"+id+"').click()");
    for(let i=0;i<80;i++){
      if(await run("document.querySelector('#speech-bubble').classList.contains('visible')"))break;
      await wait(125);
    }
    await run("document.querySelector('#pet-canvas').dispatchEvent(new MouseEvent('mousedown',{clientX:innerWidth/2,clientY:innerHeight-(document.querySelector('#radial-menu.open')?190:70)}));window.dispatchEvent(new MouseEvent('mouseup'))");
    await wait(300); // 처음 누르면 편의목록, 한 번 더 누르면 육성 카드
    await run("document.querySelector('#pet-canvas').dispatchEvent(new MouseEvent('mousedown',{clientX:innerWidth/2,clientY:innerHeight-(document.querySelector('#radial-menu.open')?190:70)}));window.dispatchEvent(new MouseEvent('mouseup'))");
    assert.ok(await run("document.querySelector('#hud-card').classList.contains('open')"));
    await click('btn-pet-hub');await wait(300);
    assert.equal(await run("document.querySelector('#tg-ending').hidden"),false);
    assert.ok(await run("document.querySelector('#tg-ending').textContent.includes('만능 히어로')"));
    await run("document.querySelector('#tg-ending [data-choice=keep]').click()");await wait(300);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'widgetgotchi-growth.json'))).training.choice,'keep');
    await run("document.querySelector('#tg-ending [data-choice=reset]').click()");await wait(200);
    assert.ok(await run("document.querySelector('#tg-ending').textContent.includes('정말')"));
    await run("document.querySelector('#tg-ending [data-choice=cancel]').click()");await wait(200);
    assert.equal((await run("window.widgetgotchi.getGrowth()")).level,99);
    await run("document.querySelector('#tg-ending [data-choice=reset]').click()");await wait(200);
    await run("document.querySelector('#tg-ending [data-choice=reset]').click()");await wait(400);
    const saved = JSON.parse(fs.readFileSync(path.join(dir,'widgetgotchi-growth.json')));
    assert.equal(saved.points,0);
    assert.equal(saved.training.generation,2);
    assert.equal(saved.collection.coins,7+30+20+20); // 최종 진화·첫 엔딩·새 출발 업적
    assert.ok(saved.collection.owned.includes('herocape')); // 만능 히어로 엔딩의 전설 아이템
    assert.ok(saved.collection.memories.some(m=>m.k==='ending'&&m.ref==='all-g1'));
    assert.ok(await run("document.querySelector('#tg-endings').textContent.includes('만능 히어로')"));
    assert.equal(await run("document.querySelector('#tg-ending').hidden"),true);
    // 칭호 고르기와 추억 목록
    assert.ok(await run("document.querySelector('#tg-memories').textContent.includes('엔딩 · 만능 히어로')"));
    await run("document.querySelector('#tg-titles [data-title=first_ending]').click()");await wait(300);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'widgetgotchi-growth.json'))).collection.title,'first_ending');
    assert.ok(await run("document.querySelector('#tg-title-now').textContent.includes('첫 졸업생')"));
    fs.writeFileSync(path.join(dir,'hub-legacy.png'),(await win.webContents.capturePage()).toPNG());
    end();
  });
});
get('main');

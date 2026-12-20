// (agy) smoke sync v1 — 설정 창의 연동 영역과 메인의 동기화 연결을 가짜 서버로 검사한다(실제 서버로는 나가지 않음)
const electron=require('electron');
const {app,dialog}=electron;
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dir=fs.mkdtempSync(path.join(root,'.qa-sync-'));
app.setPath('userData',dir); app.setPath('sessionData',dir);
const source=process.argv.includes('--asar-test')?path.join(root,'dist/win-unpacked/resources/app.asar/src'):path.join(root,'src');
require(path.join(source,'startup')).createStartup=()=>({isOn:()=>false});
const TOKEN='wg_'+'b'.repeat(43);
const docs={}; const seen=[]; let polls=0, opened='';
electron.shell.openExternal=async u=>{opened=u;};
dialog.showMessageBox=async()=>({response:1});
const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
electron.net.fetch=async(url,init={})=>{
  const route=url.replace('https://widgetgotchi-sync.vercel.app',''); const body=init.body?JSON.parse(init.body):null;
  seen.push(init.method+' '+route);
  if(route==='/api/device/start') return json(200,{deviceCode:'d'.repeat(40),userCode:'WXYZ-1234',verifyUrl:'https://widgetgotchi-sync.vercel.app/link',expiresIn:300,interval:3});
  if(route==='/api/device/poll') return ++polls<2?json(202,{status:'pending'}):json(200,{token:TOKEN,deviceId:'dev-1'});
  assert.equal(init.headers.authorization,'Bearer '+TOKEN);
  if(route==='/api/sync') return json(200,{serverToday:new Date(Date.now()+9*3600e3).toISOString().slice(0,10),docs});
  if(route.startsWith('/api/sync/')){const k=decodeURIComponent(route.slice(10));const c=docs[k];
    if((body.rev===0&&c)||(body.rev!==0&&c?.rev!==body.rev)) return json(409,{rev:c?.rev||0,body:c?.body});
    docs[k]={rev:(c?.rev||0)+1,body:body.body}; return json(200,{rev:docs[k].rev});}
  if(route==='/api/logout') return json(200,{});
  if(route==='/api/account') return json(200,{});
  return json(404,{});
};
function fail(e){console.error(e); app.exit(1);}
process.on('uncaughtException',fail);
process.on('unhandledRejection',fail);
setTimeout(()=>fail(Error('timeout')),75000);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.once('browser-window-created',(_,win)=>{
  const wc=win.webContents;
  wc.on('console-message',(_,level,msg)=>{if(level===3) fail(Error(msg));});
  wc.once('did-finish-load',async()=>{
    const run=s=>wc.executeJavaScript(s);
    await wait(800);
    assert.ok(await run("!!document.getElementById('sync-box')"));
    await run("document.getElementById('sync-privacy').click()"); await wait(300);
    assert.equal(opened,'https://widgetgotchi-sync.vercel.app/privacy');
    opened='';
    let s=await run('window.widgetgotchi.sync.status()');
    assert.equal(s.loggedIn,false); assert.equal(s.supported,true);
    assert.equal(await run("getComputedStyle(document.getElementById('sync-out')).display!=='none'"),true);
    await run("document.getElementById('sync-login').click()"); await wait(500);
    assert.equal(await run("document.getElementById('sync-code').textContent"),'WXYZ-1234');
    assert.equal(opened,'https://widgetgotchi-sync.vercel.app/link');
    for(let i=0;i<20&&!(await run('window.widgetgotchi.sync.status()')).loggedIn;i++) await wait(1000);
    await wait(1500);
    s=await run('window.widgetgotchi.sync.status()');
    assert.equal(s.loggedIn,true); assert.equal(s.error,null,JSON.stringify(s));
    assert.ok(!JSON.stringify(s).includes(TOKEN));
    const edition=/-public$/.test(require(path.join(root,'package.json')).name)?'public':'full';
    for(const k of ['settings:'+edition,'growth','desk','calendar','sites']) assert.ok(docs[k],'uploaded '+k);
    assert.ok(fs.existsSync(path.join(dir,'sync-auth.bin')));
    assert.ok(!fs.readFileSync(path.join(dir,'sync-auth.bin')).includes(TOKEN),'token is encrypted');
    assert.equal(await run("getComputedStyle(document.getElementById('sync-in')).display!=='none'"),true);
    // 다른 PC가 올린 성장 기록이 이 화면에 반영된다
    const g=JSON.parse(JSON.stringify(docs.growth.body)); const coins0=g.collection.coins; g.collection.coins=coins0+50;
    docs.growth={rev:docs.growth.rev+1,body:g};
    await run('window.widgetgotchi.sync.now()'); await wait(500);
    const local=JSON.parse(fs.readFileSync(path.join(dir,'widgetgotchi-growth.json'),'utf8'));
    assert.equal(local.collection.coins,coins0+50);
    assert.equal((await run('window.widgetgotchi.getGrowth()')).collection.coins,coins0+50,'renderer sees it');
    // 연결 해제
    s=await run('window.widgetgotchi.sync.logout()');
    assert.equal(s.loggedIn,false);
    assert.ok(!fs.existsSync(path.join(dir,'sync-auth.bin')));
    assert.ok(seen.includes('POST /api/logout'));
    console.log('SMOKE SYNC PASS',seen.length);
    app.exit(0);
  });
});
require(path.join(source,'main.js'));

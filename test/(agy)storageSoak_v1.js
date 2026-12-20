// (agy) storage soak v1 — Electron with a disposable profile and 100 synthetic notes.
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os');
const assert = require('node:assert/strict');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-soak-'));
app.setPath('userData', dir);
app.setPath('sessionData', dir);
const notes = Array.from({length:100}, (_,i)=>({id:'nsample'+i,text:'가'.repeat(9900),hidden:true}));
fs.writeFileSync(path.join(dir,'notes.json'),JSON.stringify({notes}));
const src = process.argv.includes('--asar-test') ? '../dist/win-unpacked/resources/app.asar/src/' : '../src/';
const mod = require(src+'(agy)tools_v1');
const create = mod.createTools;
let tools;
mod.createTools = opts => tools = create({...opts,nativeNotes:false});
require(src+'startup').createStartup=()=>({isOn:()=>false});
BrowserWindow.prototype.showInactive=()=>{};
const seconds = Number(process.env.WG_SOAK_SECONDS || 180);
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
function fail(e){console.error(e);app.exit(1);}
process.on('uncaughtException',fail);
process.on('unhandledRejection',fail);
setTimeout(()=>fail(Error('timeout')), (seconds+45)*1000);
app.once('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
  console.log(dir);
  const {dialog}=require('electron');
  const filePath=path.join(dir,'backup.json');
  dialog.showSaveDialog=async()=>({filePath});
  const start=performance.now();
  let count=0, report=0;
  while(performance.now()-start < seconds*1000) {
    tools.notes.update('nsample0',{text:'sample '+ ++count},{defer:true});
    assert.ok(await tools.notes.flushAsync() || !tools.notes.dirty);
    if (performance.now()-start >= report) {
      const metrics=app.getAppMetrics();
      console.log('s',Math.round((performance.now()-start)/1000),'MB',Math.round(metrics.reduce((n,m)=>n+m.memory.workingSetSize,0)/1024),
        'CPU%',metrics.reduce((n,m)=>n+m.cpu.percentCPUUsage,0).toFixed(2));
      assert.ok((await win.webContents.executeJavaScript("window.widgetgotchi.transfer('backup')")).saved);
      assert.equal(JSON.parse(fs.readFileSync(filePath)).notes[0].text,'sample '+count);
      report+=30000;
    }
    await wait(500);
  }
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'notes.json'))).notes[0].text,'sample '+count);
  console.log('SOAK PASS',count);
  app.quit();
}));
require(src+'main');

// (agy) nativeNotes v1 — measure an isolated pet + 8 native notes and test shutdown.
const {app,BrowserWindow} = require('electron');
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const dir = fs.mkdtempSync(path.resolve(__dirname,'../.qa-native-'));
app.setPath('userData',dir);
app.setPath('sessionData',dir);
const notes = Array.from({length:100},(_,i)=>({id:'nsample'+i,text:'메모\n'+i,color:'yellow',w:240,h:240,hidden:i>=10}));
fs.writeFileSync(path.join(dir,'notes.json'),JSON.stringify({notes}));
const {createTools} = require('../src/(agy)tools_v1');
const mod = require('../src/(agy)tools_v1');
let tools;
mod.createTools = opts => tools = createTools(opts);
require('../src/startup').createStartup=()=>({isOn:()=>false});
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
function fail(e) { console.error(e);app.exit(1); }
process.on('uncaughtException',fail);
process.on('unhandledRejection',fail);
setTimeout(()=>fail(Error('timeout')),45000);
app.on('browser-window-created',(_,win)=>{
  win.webContents.once('did-finish-load',async()=>{
    if(win.webContents.getURL().includes('/tools/')) return;
    await wait(3500);
    assert.equal(await tools.sync(),true);
    assert.equal(BrowserWindow.getAllWindows().length,1);
    assert.ok(tools.notes.list().slice(0,8).every(n=>Number.isInteger(n.x)));
    const unwatch=tools.watchFullscreen(()=>{});
    await wait(3500);
    const metrics=app.getAppMetrics();
    console.log(metrics.map(m=>[m.type,Math.round(m.memory.workingSetSize/1024),Math.round(m.memory.privateBytes/1024)]));
    console.log('Electron MB', Math.round(metrics.reduce((n,m)=>n+m.memory.workingSetSize,0)/1024));
    unwatch();
    tools.flush();
    tools.reload();
    assert.equal(await tools.sync(),true);
    assert.equal(tools.notes.list().length,100);
    console.log('NATIVE PASS');
    app.quit();
  });
});
require('../src/main');

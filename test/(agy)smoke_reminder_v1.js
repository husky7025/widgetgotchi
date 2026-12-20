// (agy) reminder smoke — isolated profile, real renderer and IPC.
const {app}=require('electron');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.resolve('.qa-desk-'));
app.setPath('userData',dir);
app.setPath('sessionData',dir);
const src=path.resolve(process.argv[2]||'src');
require(path.join(src,'startup')).createStartup=()=>({isOn:()=>false});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function fail(e){console.error(e);app.exit(1);}
process.on('unhandledRejection',fail);
setTimeout(()=>fail(Error('timeout')),30000);
app.once('browser-window-created',(_,win)=>{
  const wc=win.webContents, run=s=>wc.executeJavaScript(s);
  wc.once('did-finish-load',async()=>{
    await wait(750);
    await run("window.widgetgotchi.desk('todo','task',{text:'자료 정리'})");
    await wait(10500);
    const pos=await run(`(()=>{
      const b=document.querySelector('#speech-bubble.clickable.visible');
      if(!b) throw Error(document.querySelector('#speech-bubble').outerHTML);
      const r=b.getBoundingClientRect();
      return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),text:b.textContent};
    })()`);
    assert.match(pos.text,/자료 정리/);
    for(const type of ['mouseMove','mouseDown','mouseUp']){
      wc.sendInputEvent({type,x:pos.x,y:pos.y,button:'left',clickCount:1});
      await wait(150);
    }
    assert.ok(await run("!document.querySelector('#desk').hidden"));
    await run("[...document.querySelectorAll('#desk button')].find(b=>b.textContent==='○').click()");
    await wait(350);
    await run("document.querySelector('#desk header button').click()");
    await wait(300);
    assert.match(await run("document.querySelector('#speech-bubble.visible').textContent"),/고생/);
    wc.send('pet-command',{type:'open-settings'});
    await wait(350);
    await run("document.querySelector('#todo-reminder').value='off';document.querySelector('#btn-save').click()");
    await wait(500);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'widgetgotchi-config.json'))).todoReminder,'off');
    console.log('REMINDER PASS');
    app.quit();
  });
});
require(path.join(src,'main'));

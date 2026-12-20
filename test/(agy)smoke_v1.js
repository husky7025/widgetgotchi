// (agy) smoke v1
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
fs.writeFileSync(path.join(dir,'widgetgotchi-growth.json'),JSON.stringify({points:2}));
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
    assert.equal(await run("document.querySelector('#hub-home').getAttribute('aria-pressed')"),'true');
    assert.equal(await run("document.querySelector('#hub-rare').disabled"),true);
    await click('hub-pet');await wait(250);
    assert.equal(await run("document.querySelector('#hub-count').textContent"),'1 / 2 완료');
    assert.ok(await run("document.querySelector('#hub-pet').disabled"));
    assert.equal(await run("document.querySelector('#hub-rare').disabled"),false);
    assert.ok(await run("document.querySelector('#hub-achieved').textContent.includes('1 / 18')"));
    if (process.argv.includes('--preview')) {
      await wc.capturePage(undefined,{stayHidden:true});
      await wait(250);
      const screenshot = await wc.capturePage(undefined,{stayHidden:true});
      fs.writeFileSync(path.join(dir,'hub.png'),screenshot.toPNG());
    }
    const shot=async name=>{
      if(!process.argv.includes('--preview'))return;
      await wc.capturePage(undefined,{stayHidden:true});
      await wait(280);
      const snapshot=await wc.capturePage(undefined,{stayHidden:true});
      fs.writeFileSync(path.join(dir,name+'.png'),snapshot.toPNG());
    };
    await click('hub-friends');
    let packs=false;
    assert.equal(await run("document.querySelectorAll('[data-friend]').length"),packs?9:7);
    await run("document.querySelector('[data-friend=rabbit]').click()");
    await wait(200);
    await shot('friends');
    const tabs=[];
    for (const [tab,id] of tabs) {
      await run(`[...document.querySelectorAll('#friend-picker .shop-nav button')].find(b=>b.textContent==='${tab}').click()`);
      assert.equal(await run("document.querySelectorAll('[data-friend]').length"),id==='otter'?9:8);
      if(id==='otter')break;
      await run(`document.querySelector('[data-friend=${id}]').click()`);
      await wait(250);
      assert.equal(await run(`document.querySelector('[data-friend=${id}]').getAttribute('aria-pressed')`),'true');
      await shot(id);
    }
    await run("document.querySelector('[data-friend=otter]').click()");
    await wait(200);
    await shot('mates');
    const renders=await run(`(()=>{
      const canvas=document.createElement('canvas');canvas.width=220;canvas.height=220;
      const c=canvas.getContext('2d');
      let count=0;
      const list=['cat','bot','slime','rabbit','puppy','panda','otter'];
      for(const character of list){
        for(const state of ['idle','work','happy','sleep','overheat','drag','eat','expect','stroll']){
          c.clearRect(0,0,220,220);
          PetSprites.drawPet(c,{character,state,time:620,pixelSize:10,x:30,y:30,look:{}});
          const pixels=c.getImageData(0,0,220,220).data;
          let opaque=0;
          for(let i=3;i<pixels.length;i+=4)if(pixels[i]>200)opaque++;
          if(opaque<2000)throw Error(character+' '+state+' missing');
          count++;
        }
      }
      return count;
    })()`);
    assert.equal(renders,(packs?25:7)*9);
    // v1.8.2: 모든 캐릭터·상태·시간·장식 조합에서 오류 없이 그려지고, 비교용 시트를 남긴다
    const sheet=await run(`(()=>{
      const states=['stroll','work','happy','eat','rest'],times=[0,160,320,480];
      const chars=['cat','bot','slime','rabbit','otter'];
      const cell=110,canvas=document.createElement('canvas');
      canvas.width=chars.length*times.length*cell;canvas.height=states.length*cell;
      const c=canvas.getContext('2d');c.fillStyle='#fff8e8';c.fillRect(0,0,canvas.width,canvas.height);
      let n=0;
      chars.forEach((character,ci)=>states.forEach((state,si)=>times.forEach((t,ti)=>{
        const look={glasses:'round',prop:'balloon',hat:'cap'};
        const time=(state==='stroll'?0.0065:state==='work'?0.02:0.015)>0?t*5:t;
        PetSprites.drawPet(c,{character,state,time:time+300,pixelSize:5.5,x:(ci*times.length+ti)*cell+10,y:si*cell+4,look,flipX:ti%2===1});
        n++;
      })));
      window.__sheet=canvas.toDataURL('image/png');
      return n;
    })()`);
    assert.equal(sheet,(packs?7:5)*5*4);
    fs.mkdirSync(path.join(root,'docs','v1.8.2'),{recursive:true});
    fs.writeFileSync(path.join(root,'docs','v1.8.2','motion.png'),Buffer.from((await run('window.__sheet')).split(',')[1],'base64'));
    // 내 이미지에도 안경·목·모자·의상이 그려지고, 위치 보정이 그림을 바꾼다
    const customDraw=await run(`(async()=>{
      const src=document.createElement('canvas');src.width=80;src.height=100;
      const sc=src.getContext('2d');sc.fillStyle='#8cf';sc.fillRect(0,0,80,100);
      const img=new Image();img.src=src.toDataURL();await img.decode();
      const look0={...window.Evolution.appearance(40),glasses:'round',neck:'scarf',coat:window.Collection.item('rugby'),fit:{}};
      const shot=(fit)=>{const c=document.createElement('canvas');c.width=160;c.height=160;const x=c.getContext('2d');
        window.PetSprites.drawImagePet(x,{image:img,state:'idle',flipX:false,x:0,y:0,pixelSize:10,time:1000,look:{...look0,fit}});
        return x.getImageData(0,0,160,160).data.join(',');};
      return shot({})!==shot({face:{x:12,y:6,s:120}}) && shot({})!==shot({body:{x:0,y:-10,s:100}}) && shot({})!==shot({head:{x:10,y:0,s:100}});
    })()`);
    assert.equal(customDraw,true);
    // v2.1.0 검수 시트: 캐릭터 × 의상 실루엣 6종, 캐릭터 × v2.0.0 전설·보상 아이템
    const review=await run(`(()=>{
      const chars=['cat','bot','slime','rabbit','otter'];
      const coats=['rugby','hanbok','wizard','forest','space','herocape'];
      const extras=[['cap','explorer'],['cap','showhat'],['cap','guardian'],['charm','heartballoon'],['charm','atom'],['coat','herocape']];
      const cell=120;
      const sheet=(cols)=>{
        const canvas=document.createElement('canvas');canvas.width=cols.length*cell;canvas.height=chars.length*cell;
        const c=canvas.getContext('2d');c.fillStyle='#fff8e8';c.fillRect(0,0,canvas.width,canvas.height);
        chars.forEach((character,ri)=>cols.forEach((look,ci)=>{
          PetSprites.drawPet(c,{character,state:'idle',time:700,pixelSize:6,x:ci*cell+12,y:ri*cell+6,look});
        }));
        return canvas.toDataURL('image/png');
      };
      window.__review1=sheet(coats.map(id=>({coat:Collection.item(id)})));
      window.__review2=sheet(extras.map(([slot,id])=>({[slot]:Collection.item(id)})));
      return chars.length*(coats.length+extras.length);
    })()`);
    assert.equal(review,(packs?7:5)*12);
    fs.mkdirSync(path.join(root,'docs','v2.1.0'),{recursive:true});
    fs.writeFileSync(path.join(root,'docs','v2.1.0','review-coats.png'),Buffer.from((await run('window.__review1')).split(',')[1],'base64'));
    fs.writeFileSync(path.join(root,'docs','v2.1.0','review-legend.png'),Buffer.from((await run('window.__review2')).split(',')[1],'base64'));
    await click('hub-closet');
    assert.equal(await run("document.querySelectorAll('#closet .closet-nav button').length"),13);
    assert.equal(await run("document.querySelectorAll('#closet .closet-special button').length"),4);
    // 여러 부위를 고른 뒤 한 번에 입는다: 의상(구매 4코인) + 머리(무료 베레모)
    await run("document.querySelector('[data-group=coat]').click()");
    assert.equal(await run("document.querySelectorAll('#closet .shop-tile').length"),19);
    assert.equal(await run("document.querySelectorAll('#closet .shop-tile.locked').length"),6); // 보상 6종은 조건 전까지 잠김
    await run("document.querySelector('#closet .shop-grid').scrollTop=9999");await wait(150);
    await shot('closet-coat');
    await run("document.querySelector('#closet .shop-grid').scrollTop=0");
    await run("document.querySelector('[data-group=head]').click()");
    await run("document.querySelector('#closet .shop-grid').scrollTop=9999");await wait(150);
    await shot('closet-head');
    await run("document.querySelector('#closet .shop-grid').scrollTop=0");
    await run("document.querySelector('[data-group=prop]').click()");
    await run("document.querySelector('#closet .shop-grid').scrollTop=9999");await wait(150);
    await shot('closet-charm');
    await run("document.querySelector('[data-group=coat]').click()");
    await run("document.querySelector('[data-item=Srugby]').click()");
    await run("document.querySelector('[data-group=head]').click()");
    assert.equal(await run("document.querySelectorAll('#closet .shop-tile').length"),27);
    await run("document.querySelector('[data-item=Sberet]').click()");
    assert.ok(await run("document.querySelector('#closet-apply').textContent.includes('4')"));
    assert.equal((await run("window.widgetgotchi.getGrowth()")).collection.equipped.coat,undefined);
    await shot('closet');
    await run("document.querySelector('[data-group=sets]').click()");
    assert.equal(await run("document.querySelectorAll('#closet .set-card').length"),6);
    await shot('closet-sets');
    await run("document.querySelector('[data-group=presets]').click()");
    assert.equal(await run("document.querySelectorAll('#closet .preset-row').length"),5);
    // 즐겨찾기: ★을 누르면 찜 탭에 나타나고 저장된다
    await run("document.querySelector('[data-group=coat]').click()");
    await run("document.querySelector('[data-star=Srugby]').click()");await wait(300);
    assert.deepEqual((await run("window.widgetgotchi.getGrowth()")).collection.favorites,['Srugby']);
    assert.equal(await run("document.querySelector('#closet .tile-wrap .shop-tile').dataset.item"),'Srugby'); // 부위 안에서 앞으로
    await run("document.querySelector('[data-group=favs]').click()");
    assert.equal(await run("document.querySelectorAll('#closet .shop-tile').length"),1);
    // 위치 맞추기: 머리를 옮기고 저장하면 config.decorFit 에 남고, 되돌리기는 저장하지 않는다
    await run("document.querySelector('[data-group=fit]').click()");
    await run("document.querySelector('[data-fit=right]').click()");
    await run("document.querySelector('[data-fit=right]').click()");
    await run("document.querySelector('[data-fit=bigger]').click()");
    assert.equal(await run("document.querySelector('#fit-save').disabled"),false);
    await run("document.querySelector('#fit-cancel').click()");
    assert.equal(await run("document.querySelector('#fit-save').disabled"),true);
    await run("document.querySelector('[data-fit=right]').click()");
    await run("document.querySelector('[data-fit=right]').click()");
    await run("document.querySelector('[data-fit=bigger]').click()");
    await shot('closet-fit');
    // 끌기: 미리보기를 끌면 기준점이 움직이고, 패널 숫자도 따라간다(저장 전)
    await run("document.querySelector('#fit-cancel').click()");
    await run(`(()=>{const c=document.getElementById('wardrobe-preview');const o={bubbles:true,button:0,pointerId:1,isPrimary:true};
      c.dispatchEvent(new PointerEvent('pointerdown',{...o,clientX:100,clientY:100}));
      c.dispatchEvent(new PointerEvent('pointermove',{...o,clientX:105,clientY:98}));
      c.dispatchEvent(new PointerEvent('pointerup',{...o,clientX:105,clientY:98}));})()`);
    assert.ok(await run("document.querySelector('.fit-val').textContent==='10, -4'"));
    await run("document.querySelector('[data-fit=reset]').click()");
    // 끌기 안전: 버튼을 누르지 않은 움직임은 아무것도 바꾸지 않는다
    await run(`(()=>{const c=document.getElementById('wardrobe-preview');
      c.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:300,clientY:300,pointerId:1}));})()`);
    assert.ok(await run("document.querySelector('.fit-val').textContent==='0, 0'"));
    await run("document.querySelector('[data-fit=right]').click()");
    await run("document.querySelector('[data-fit=right]').click()");
    await run("document.querySelector('[data-fit=bigger]').click()");
    await run("document.querySelector('#fit-save').click()");await wait(400);
    const fits=(await run("window.widgetgotchi.saveConfig({})")).decorFit;
    assert.deepEqual(Object.values(fits)[0],{head:{x:2,y:0,s:101}});
    await run("document.querySelector('[data-fit=reset]').click()");
    await run("document.querySelector('#fit-save').click()");await wait(400);
    assert.deepEqual((await run("window.widgetgotchi.saveConfig({})")).decorFit,{});
    await run("document.querySelector('[data-group=head]').click()");
    assert.ok(await run("document.querySelector('[data-item=Sberet]').getAttribute('aria-pressed')==='true'")); // 탭을 오가도 고른 것이 남는다
    await click('closet-apply');await wait(300);
    const worn=(await run("window.widgetgotchi.getGrowth()")).collection;
    assert.equal(worn.equipped.coat,'rugby');
    assert.equal(worn.equipped.cap,'beret');
    assert.equal(worn.coins,3);
    assert.ok(await run("document.querySelector('#closet-apply').disabled"));
    await click('hub-play');
    await shot('arcade');
    assert.equal(await run("document.querySelectorAll('.game-pick').length"),5);
    // 숨긴 테스트 창의 프레임 제한과 무관하게 일정한 간격으로 실제 게임 루프 진행
    await run(`(()=>{
      const callbacks=new Map();
      let n=0;
      const original=requestAnimationFrame;
      const cancel=cancelAnimationFrame;
      window.requestAnimationFrame=fn=>{callbacks.set(++n,fn);return n;};
      window.cancelAnimationFrame=id=>callbacks.delete(id);
      const create=MiniGames.create;
      MiniGames.create=id=>{
        let i=0;
        const values=[0,0,.6,.95,.2,.82,.6,.6,.2,.4,.94,.2,.8,.48];
        window.sim=create(id,()=>(id==='merge'||id==='block')?values[i++%values.length]:.25);
        window.clock=performance.now();
        return sim;
      };
      window.stepFrames=count=>{
        for(let j=0;j<count;j++){
          clock+=1000/60;
          const tasks=[...callbacks.values()];callbacks.clear();
          for(const fn of tasks)fn(clock);
        }
      };
      window.press=(x,y)=>{
        const board=document.querySelector('.arcade-board');
        const r=board.getBoundingClientRect();
        board.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+x*r.width/320,clientY:r.top+y*r.height/340,button:0}));
      };
      window.dragTile=(x,y,X,Y)=>{
        const board=document.querySelector('.arcade-board'),r=board.getBoundingClientRect();
        for(const [name,a,b] of [['pointerdown',x,y],['pointermove',X,Y],['pointerup',X,Y]]){
          board.dispatchEvent(new PointerEvent(name,{pointerId:7,clientX:r.left+a*r.width/320,clientY:r.top+b*r.height/340,button:0}));
        }
      };
      window.restoreFrames=()=>{window.requestAnimationFrame=original;window.cancelAnimationFrame=cancel;MiniGames.create=create;};
    })()`);
    for(const id of ['run','merge','fish','block','bubble']){
      await click('play-'+id);
      await run('stepFrames(1)');
      assert.ok(await run("document.querySelector('.arcade-board').offsetHeight>=280"));
      await run("document.querySelector('.game-head button').click();stepFrames(5)");
      assert.equal(await run("document.querySelector('.game-head button').textContent"),'계속하기');
      await run("document.querySelector('.game-head button').click()");
      if(id==='run') await run("press(80,100);stepFrames(16)");
      if(id==='merge') await run("for(const x of [50,50,119,194,244,260,137,85,66,126,200,164,235]){press(x,140);stepFrames(45);}");
      if(id==='fish') await run("press(80,140);stepFrames(73)");
      if(id==='block'){
        await run("dragTile(50,275,46,15);dragTile(154,275,165,108);press(258,275);press(46,190);stepFrames(25)");
        assert.ok(await run("sim.score===3 && !sim.reason"));
      }
      if(id==='bubble') await run("press(92,90);stepFrames(8)");
      await shot(id);
      if(id==='fish'){
        await run(`for(let i=0;i<8 && !sim.reason;i++){
          if(sim.phase==='cast')press(155,180);
          for(let j=0;j<250 && !(sim.phase==='bite'&&Math.abs(sim.target-sim.bar)<.04);j++)stepFrames(1);
          press(155,180);stepFrames(60);
        }`);
        assert.equal(await run("sim.score"),16);
        await run("document.querySelector('.game-retry').click()");
        await wait(350);
        assert.ok(await run("document.querySelector('.game-result')?.textContent.includes('+8')"));
        assert.equal(await run("(async()=> (await window.widgetgotchi.getGrowth()).collection.scores.fish)()"),16);
        assert.equal(await run("(async()=> (await window.widgetgotchi.getGrowth()).collection.coins)()"),11);
      }
      await run("document.querySelector('.game-quit').click()");
    }
    await run("restoreFrames()");
    await click('hub-life');
    await click('hub-rare');await wait(200);
    assert.equal(await run("document.querySelector('#hub-rare').getAttribute('aria-pressed')"),'true');
    await click('hub-house');await wait(150);
    await click('hub-closet');
    assert.ok(await run("document.querySelector('#closet .shop-grid').offsetHeight>0"));
    await click('btn-wardrobe-close');
    await click('btn-settings');await wait(300);
    assert.equal(await run("document.querySelector('[data-option=house]').checked"),false);
    await run("document.querySelector('#input-pet-name').value='테스트'; document.querySelector('[data-option=lowPower]').checked=true");
    await run("document.querySelector('#more-settings').parentElement.open=true");
    assert.ok(await run("document.querySelector('#settings-modal').scrollWidth<=document.querySelector('#settings-modal').clientWidth+2"));
    await click('btn-save');await wait(400);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'widgetgotchi-config.json'))).lowPower,true);
    await click('btn-wardrobe');await wait(200);
    assert.equal(await run("document.querySelector('#hub-closet').getAttribute('aria-pressed')"),'true');
    assert.ok(await run("document.querySelector('#tg-awards').textContent.includes('첫 친구')"));
    await click('btn-wardrobe-close');
    const care = await run("window.widgetgotchi.care('snack')");
    assert.equal(care.growth.points,4);
    assert.equal(care.growth.training.stats.health,1);
    await click('btn-pet-hub');await wait(300);
    assert.ok(await run("document.querySelector('#tg-stats').textContent.includes('친밀도')"));
    assert.equal(await run("document.querySelector('#tg-ending').hidden"),true);
    fs.writeFileSync(path.join(dir,'hub-training.png'),(await win.webContents.capturePage()).toPNG());
    end();
  });
});
get('main');

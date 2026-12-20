// (agy) arcade v1
(() => {
  const {items,slots,games,item} = window.Collection;
  const byId = id=>document.getElementById(id);
  const room = byId('arcade');
  let state, active, submit, busy=false, running=false, epoch=0;
  const make = (tag,text,cls='')=>{
    const n=document.createElement(tag);
    n.className=cls;n.textContent=text;return n;
  };
  function button(label,fn,cls='') {
    const n=make('button',label,'px-btn '+cls);
    n.onclick=fn;
    return n;
  }
  function page(key) {
    stop();
    byId('wardrobe-modal').classList.toggle('playing',key==='play');
    epoch++; running=false; active=key;
    refresh();
  }
  function refresh(next) {
    if(next) state=next;
    if(!state)return;
    byId('game-wallet').textContent='🪙 '+state.coins;
    if(active==='play' && !running) lobby();
  }
  async function transact(action) {
    if(busy)return;
    busy=true;
    try {
      const res=await submit(action);
      if(!res.ok) throw Error();
      return res;
    } catch {
      byId('hub-message').hidden=false;
      byId('hub-message').textContent='저장에 실패했어요. 다시 시도해 주세요.';
    } finally {busy=false;}
  }
  const cards={
    run:['🏃','점프로 장애물을 넘으며 오래 달려요','클릭 또는 스페이스로 점프 · 충돌 3회까지'],
    merge:['🍎','같은 과일을 붙여 더 크게 키워요','합성 +1점 · 수박 두 개는 사라지고 +5점'],
    fish:['🎣','입질을 기다렸다 타이밍에 맞춰 낚아요','클릭으로 던지고 초록에서 다시 클릭 · 3번 놓치면 종료'],
    block:['🧩','가로·세로 줄을 채우고 연속 보너스에 도전해요','끌어서 놓기 또는 선택 후 클릭 · 한 줄당 +2점'],
    bubble:['🫧','같은 무늬 3개 이상을 연결해 터뜨려요','마우스로 조준 후 클릭 · 벽 반사 가능 · 한 묶음 2점']
  };
  let stop=()=>{},paintPet;
  function lobby(){
    room.replaceChildren(make('h3','오늘의 도전 · '+state.daily.length+' / '+Object.keys(games).length));
    for(const [id,name] of Object.entries(games)){
      const btn=button('',()=>start(id),'game-pick');
      btn.id='play-'+id;
      btn.append(make('b',cards[id][0]+' '+name),
        make('span',(state.daily.includes(id)?'✓ ':'')+'최고 '+state.scores[id]+'점'),make('small',cards[id][1]));
      room.append(btn);
    }
    room.append(make('p','3점마다 🪙 1개 · 종목별 하루 첫 8점 이상은 3개 추가'),
      make('p','점수 제한 없음 · 누적 '+state.plays+'판 '+state.wins+'승'));
    if(state.snakeBest)room.append(make('p','이전 최고 기록 · 꼬리 늘리기 '+state.snakeBest+'점'));
    if(state.legacy)room.append(make('p','이전 최고 기록 · 짝 맞추기 '+state.legacy.pairs+' · 순서 기억 '+state.legacy.echo+' · 별 잡기 '+state.legacy.star));
  }
  function start(id){
    if(busy)return;
    stop();
    const token=++epoch;
    running=true;
    const s=window.MiniGames.create(id);
    const board=make('canvas','','arcade-board');
    board.width=640;board.height=680;board.tabIndex=0;
    board.setAttribute('aria-label',games[id]+' · '+cards[id][2]);
    const ctx=board.getContext('2d');
    ctx.scale(2,2);
    const head=make('div','','game-head');
    const score=make('b','');
    const pause=button('일시정지',()=>setPause(!paused));
    head.append(make('strong',cards[id][0]+' '+games[id]),score,pause);
    const help=make('p',cards[id][2]);
    const quit=button('게임 목록으로',()=>page('play'),'game-quit');
    const end=button('점수 저장 후 종료',()=>{
      if(!ended && s.score>0){s.reason='도전 완료';finish();}
    },'game-retry');
    const actions=make('div','','hub-pair');
    actions.append(end,quit);
    room.replaceChildren(head,board,help,actions);
    byId('wardrobe-modal').scrollTop=0;
    board.focus({preventScroll:true});
    let drag=null;
    let raf,paused=false,ended=false,last=performance.now(),lag=0;
    const events=new AbortController();
    const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:events.signal});
    stop=()=>{cancelAnimationFrame(raf);events.abort();};
    const render=()=>{
      score.textContent=s.score+'점';
      end.disabled=!s.score || ended;
      if(id==='block' && s.combo>1)score.textContent+=' · '+s.combo+'연속';
      quit.textContent=s.score?'포기하고 목록으로':'게임 목록으로';
      window.GameArt.draw(ctx,id,s,paintPet);
      if(paused){
        ctx.fillStyle='#17233bb5';ctx.fillRect(0,0,320,340);
        ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 17px "Malgun Gothic"';
        ctx.fillText('잠시 멈춤 · 눌러서 계속',160,174);
      }
    };
    function setPause(value){
      if(ended||paused===value)return;
      drag=null;paused=value;
      pause.textContent=paused?'계속하기':'일시정지';
      if(!paused)board.focus({preventScroll:true});
      cancelAnimationFrame(raf);
      last=performance.now();
      render();
      if(!paused)raf=requestAnimationFrame(loop);
    }
    async function finish(){
      if(ended||epoch!==token)return;
      ended=true;stop();
      pause.disabled=end.disabled=quit.disabled=true;
      const res=await transact({type:'play',id,score:s.score});
      if(epoch!==token)return;
      quit.disabled=false;quit.textContent='게임 목록으로';
      const result=make('div','','game-result');
      result.append(make('b',s.reason+' · '+s.score+'점'),
        make('p',!res?'저장 실패':(res.record?'🏆 최고 기록! ':res.win?'🎉 도전 성공! ':'')+'🪙 +'+res.earned+(res.bonus?' · 첫 승리 보너스 포함':'')));
      if(id==='fish'&&s.caught.length)result.append(make('p',window.MiniGames.fishNames.map((name,k)=>{
        const n=s.caught.filter(f=>f===k).length;
        return n?name+' '+n+'마리':'';
      }).filter(Boolean).join(' · ')));
      if(id==='block')result.append(make('p','지운 줄 '+s.lines+'개'));
      room.replaceChildren(result,button('다시 하기',()=>start(id),'game-retry'),quit);
    }
    function loop(now){
      if(paused||ended||epoch!==token)return;
      lag+=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
      while(lag>=1/120&&!s.reason){s.step(1/120);lag-=1/120;}
      render();
      if(s.reason)finish();
      else raf=requestAnimationFrame(loop);
    }
    function point(e){
      const r=board.getBoundingClientRect();
      return [(e.clientX-r.left)*320/r.width,(e.clientY-r.top)*340/r.height];
    }
    listen(board,'pointermove',e=>{if(!paused)s.aim?.(...point(e));});
    listen(board,'pointerdown',e=>{
      if(e.button!==0)return;
      if(paused){setPause(false);return;}
      board.focus({preventScroll:true});
      const [x,y]=point(e);
      if(id==='block'){
        if(y>=258){
          const i=Math.floor((x-4)/104);
          if(!s.tray[i])return;
          s.select(i);
          drag=e.pointerId;
          if(e.isTrusted)board.setPointerCapture(drag);
        }else{
          s.aim(x,y);
          if(s.show)s.input();
        }
      }else{s.aim?.(x,y);s.input();}
    });
    listen(board,'pointerup',e=>{
      if(drag!==e.pointerId)return;
      drag=null;
      if(paused)return;
      s.aim(...point(e));
      if(s.show)s.input();
    });
    listen(board,'pointercancel',()=>{drag=null;});
    listen(board,'pointerleave',()=>{if(id==='block'&&drag===null)s.show=false;});
    listen(window,'keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      const dirs={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
      if(e.code==='Escape'||e.code==='KeyP'){
        if(!e.repeat)setPause(!paused);
        return;
      }
      if(id==='block' && !paused && /^Digit[123]$/.test(e.code)){
        s.select(Number(e.code.slice(-1))-1);s.show=true;return;
      }
      if(e.code!=='Space'&&!dirs[e.code])return;
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;
      e.preventDefault();
      if(paused)return;
      if(e.code==='Space'){if(!e.repeat)s.input();return;}
      const [dx,dy]=dirs[e.code];
      if(id==='block')s.move(s.col+dx,s.row+dy);
      if(id==='merge')s.aim(s.x+dx*10);
      if(id==='bubble')s.angle=Math.max(-1.19,Math.min(1.19,s.angle+dx*.055));
    });
    listen(document,'visibilitychange',()=>{if(document.hidden)setPause(true);});
    listen(window,'blur',()=>setPause(true));
    render();raf=requestAnimationFrame(loop);
  }
  window.Arcade={page,refresh,bind(fn,draw){submit=fn;paintPet=draw;}};
})();

// (agy) life v1
(() => {
  const prints = [];
  let lastStep = 0, workingSince = 0, nextTalk = Date.now()+180000;
  function moment(cfg,g,usage,mood,say,idle,now=Date.now()) {
    if (mood==='working' || usage?.idleMinutes<5) workingSince ||= now;
    else workingSince=0;
    if (!idle) return;
    if (cfg.breaks!==false && workingSince && now-workingSince>=3000000) {
      workingSince=now;
      say('50분째 작업 중이야. 잠깐 눈을 쉬어 줄까?');
    } else if (cfg.talk!==false && now>=nextTalk && mood==='rest') {
      nextTalk=now+900000;
      const h = new Date(now).getHours();
      say(g?.birthday ? '오늘은 우리 처음 만난 날이야! 🎂' :
        h<6 || h>=22 ? '늦은 시간이야. 우리 슬슬 잘까? 🌙' :
        h<11 ? '기지개 쭉! 오늘도 같이 시작하자 ☀️' :
        usage?.idleMinutes>=20 ? '조용하네. 같이 산책할까?' :
        g?.condition?.line && Math.random()<.5 ? g.condition.line :
        g?.training && Math.random()<.5 ? window.Training.lineFor(g.training.personality) :
        g?.caredToday ? '오늘도 챙겨 줘서 뿌듯해!' : '간식 하나 어때? 🍪');
    }
  }
  function draw(ctx,cfg,g,pet,pos,size,x,y,now) {
    ctx.save();
    const cx=pos.x+size/2, floor=pos.y+size*.94;
    if (cfg.footprints!==false && !cfg.lowPower) {
      if (pet.vx && !pet.dragging && now-lastStep>390) {
        prints.push({x:x+cx,y:y+floor,at:now});
        lastStep=now;
      }
      while (prints.length && now-prints[0].at>1900) prints.shift();
      ctx.fillStyle='#8a5144';
      for (const p of prints) {
        ctx.globalAlpha=Math.max(0,.7-(now-p.at)/2700);
        ctx.fillRect(p.x-x-3,p.y-y-4,7,4);
        for(let k=-1;k<=1;k++)ctx.fillRect(p.x-x+4*k,p.y-y-8,2,2);
      }
      ctx.globalAlpha=1;
    }
    if (pet.state==='sleep' && cfg.house!==false) {
      ctx.fillStyle='#c07856';
      ctx.fillRect(cx-size*.63,floor-size*.83,size*1.26,size*.83);
      ctx.fillStyle='#543946';
      ctx.fillRect(cx-size*.45,floor-size*.74,size*.9,size*.74);
      for(let i=0;i<7;i++) {
        ctx.fillStyle=i===6?'#984454':'#ee7868';
        ctx.fillRect(cx-size*(i+1)/10,floor-size*(1.18-i*.05),size*(i+1)/5,size*.06);
      }
    }
    ctx.font='18px sans-serif';
    const badge = g?.birthday?'🎂':pet.state==='happy'?'✨':pet.state==='drag'?'❗':
      pet.state==='rest' && g?.caredToday?'💗':pet.state==='rest'?'💭':'';
    if (badge) ctx.fillText(badge,cx+size*.32,pos.y+size*.18);
    ctx.restore();
  }
  window.Life={moment,draw};
})();
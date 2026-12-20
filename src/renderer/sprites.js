// 말랑한 파스텔 캐릭터를 캔버스 곡선으로 그린다.
// 모든 좌표는 160×160 기준이며 바닥은 y=152, 오른쪽을 보는 것이 기본 방향이다.
(() => {
  const UNIT = 160;
  const GROUND = 152;
  const TAU = Math.PI * 2;

  const THEMES = {
    cat: {
      line: '#6b4a3f',
      body: '#ffd9a0',
      light: '#fff0d4',
      shade: '#f4b36b',
      belly: '#fff7e8',
      eye: '#3d2b28',
      blush: 'rgba(255, 128, 140, 0.55)',
      inner: '#ffb3bd',
      top: 43, // 머리 꼭대기 (모자 위치)
      neckY: 121,
      gap: 24,
      faceY: 90,
      marks: [[36, 68], [124, 68], [28, 120], [132, 120], [55, 55], [105, 55]],
    },
    bot: {
      line: '#55648a',
      body: '#e3ecfb',
      light: '#ffffff',
      shade: '#b9c9ea',
      screen: '#2b3552',
      eye: '#7dffd2',
      blush: 'rgba(255, 130, 170, 0.75)',
      glow: '#7bdcff',
      top: 47,
      neckY: 123,
      gap: 22,
      faceY: 88,
      marks: [[40, 56], [120, 56], [31, 128], [129, 128], [58, 52], [102, 52]],
    },
    slime: {
      line: '#2f7f9e',
      body: '#8fe0f2',
      light: '#d6f7ff',
      shade: '#55c2e0',
      eye: '#1f3550',
      blush: 'rgba(255, 128, 160, 0.55)',
      top: 53,
      neckY: 134,
      gap: 23,
      faceY: 108,
      marks: [[104, 66], [58, 66], [24, 128], [136, 128], [40, 140], [120, 140]],
    },
  };

  // ---------- 기본 도형 ----------
  function paint(ctx, fill, stroke, width = 4) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function oval(ctx, x, y, rx, ry, fill, stroke, width, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
    paint(ctx, fill, stroke, width);
  }

  function box(ctx, x, y, w, h, r, fill, stroke, width) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    paint(ctx, fill, stroke, width);
  }

  // points: [시작x, 시작y, cp1x, cp1y, cp2x, cp2y, x, y, ...]
  function curve(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 6) {
      ctx.bezierCurveTo(...points.slice(i, i + 6));
    }
  }

  function line(ctx, x1, y1, x2, y2, color, width) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    paint(ctx, null, color, width);
  }

  function soft(ctx, top, bottom, light, base, rainbow = false) {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    if (rainbow) {
      // 최종 진화는 무지갯빛 몸
      ['#ffd0dc', '#ffe2b8', '#fff6b0', '#c9f5cf', '#c3e4ff', '#e0d0ff'].forEach((c, i) => g.addColorStop(i / 5, c));
      return g;
    }
    g.addColorStop(0, light);
    g.addColorStop(0.65, base);
    return g;
  }

  function sparkle(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    paint(ctx, color);
  }

  // ---------- 표정 ----------
  function drawEye(ctx, x, y, state, theme, side, time) {
    const color = theme.eye;
    ctx.beginPath();

    if (state === 'happy' || state === 'eat' || (state === 'rest' && theme.restSmile)) {
      ctx.arc(x, y + 4, 8, Math.PI * 1.12, Math.PI * 1.88); // ^ 눈웃음
      paint(ctx, null, color, 4.5);
      return;
    }
    if (state === 'sleep') {
      ctx.arc(x, y - 3, 8, Math.PI * 0.18, Math.PI * 0.82);
      paint(ctx, null, color, 4);
      return;
    }
    if (state === 'overheat') {
      // > <
      ctx.moveTo(x - 6 * side, y - 6);
      ctx.lineTo(x + 5 * side, y);
      ctx.lineTo(x - 6 * side, y + 6);
      paint(ctx, null, color, 4.5);
      return;
    }
    if (state === 'expect') {
      oval(ctx, x, y, 11, 13, color);
      oval(ctx, x - 3.5, y - 5, 4.5, 4.5, '#fff');
      sparkle(ctx, x + 4, y + 4, 5 + Math.sin(time * 0.012 + side) * 1.2, '#fff');
      return;
    }
    if (state === 'drag') {
      oval(ctx, x, y, 7, 8, '#fff', color, 3.5);
      oval(ctx, x, y + 1, 2.5, 2.5, color);
      return;
    }

    if (window.PetMotion.blinking(state, time)) {
      line(ctx, x - 7, y, x + 7, y, color, 4);
      return;
    }
    oval(ctx, x, y, 7, state === 'work' ? 8 : 9.5, color);
    oval(ctx, x + 2, y - 3.5, 2.8, 2.8, '#fff');
    if (state === 'work') {
      // 집중한 눈썹
      line(ctx, x + 9 * side, y - 17, x - 7 * side, y - 12, color, 4);
    }
  }

  function drawMouth(ctx, x, y, state, color) {
    if (state === 'expect' || state === 'happy') {
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 2);
      ctx.quadraticCurveTo(x, y - 4, x + 9, y - 2);
      ctx.quadraticCurveTo(x + 7, y + 11, x, y + 11);
      ctx.quadraticCurveTo(x - 7, y + 11, x - 9, y - 2);
      paint(ctx, '#ff7b8a', color, 3);
    } else if (state === 'eat') {
      oval(ctx, x, y + 3, 6, 7, '#ff7b8a', color, 3);
    } else if (state === 'work') {
      oval(ctx, x, y + 2, 4.5, 5, '#ff7b8a', color, 2.5);
    } else if (state === 'drag') {
      oval(ctx, x, y + 3, 5, 6.5, color);
    } else if (state === 'sleep') {
      oval(ctx, x, y + 2, 3.5, 3.5, null, color, 2.5);
    } else if (state === 'overheat') {
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 3);
      ctx.quadraticCurveTo(x - 5, y - 3, x, y + 3);
      ctx.quadraticCurveTo(x + 5, y + 9, x + 10, y + 3);
      paint(ctx, null, color, 3);
    } else {
      // ω 입
      ctx.beginPath();
      ctx.arc(x - 4.5, y, 4.5, 0.1, Math.PI * 0.95);
      ctx.moveTo(x + 9, y + 0.5);
      ctx.arc(x + 4.5, y, 4.5, 0.1, Math.PI * 0.95);
      paint(ctx, null, color, 3);
    }
  }

  function drawCheek(ctx, x, y, shape, theme, side, hot) {
    if (hot) {
      oval(ctx, x, y, 12, 7, 'rgba(255, 80, 80, 0.6)');
    } else if (shape === 'coral') {
      oval(ctx, x, y, 11, 7.5, 'rgba(255, 112, 72, 0.7)');
    } else if (shape === 'lines') {
      for (const dx of [-6, 0, 6]) line(ctx, x + dx + 3, y - 5, x + dx - 3, y + 5, '#ff6f8b', 3);
    } else if (shape === 'star') {
      sparkle(ctx, x, y, 11, '#ff8fab');
    } else if (shape === 'heart') {
      oval(ctx, x - 4, y - 2, 5, 5, '#ff7d9c');
      oval(ctx, x + 4, y - 2, 5, 5, '#ff7d9c');
      ctx.beginPath();
      ctx.moveTo(x - 8.5, y);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x + 8.5, y);
      paint(ctx, '#ff7d9c');
    } else {
      oval(ctx, x, y, 9, 5.5, theme.blush);
    }
  }

  function drawFace(ctx, state, theme, time) {
    const { gap } = theme;
    const mouthColor = theme.eye;
    // 달릴 때는 얼굴이 가는 쪽을 향한다
    const cx = 80 + (state === 'work' ? 8 : 0);
    const y = theme.faceY;
    const hot = state === 'overheat';
    for (const side of [-1, 1]) {
      drawCheek(ctx, cx + side * (gap + 12), y + 13, hot ? null : theme.cheek, theme, side, hot);
      drawEye(ctx, cx + side * gap, y, state, theme, side, time);
    }
    drawMouth(ctx, cx, y + 13, state, mouthColor);
  }

  // ---------- 몸 ----------
  // 달릴 때 두 발이 번갈아 올라간다
  const footOffset = (state, time, side) => window.PetMotion.foot(state, time, side);

  function drawFeet(ctx, state, time, fill, stroke, spread = 26) {
    for (const side of [-1, 1]) {
      const move = footOffset(state, time, side);
      oval(ctx, 80 + side * spread + move.x, 143 + move.y, 15, 9, fill, stroke);
    }
  }

  // 손: 확인 대기·기쁨에는 위로 번쩍, 달릴 때는 앞뒤로 흔든다
  function drawPaws(ctx, state, time, theme, y, reach) {
    for (const side of [-1, 1]) {
      let x = 80 + side * reach;
      let py = y;
      if (state === 'expect' || state === 'happy') {
        x += side * 8;
        py -= 22 + Math.sin(time * 0.012 + side) * 4;
      } else if (state === 'work' || state === 'stroll') {
        const arm = window.PetMotion.arm(state, time, side);
        x += arm.x;
        py += arm.y;
      } else if (state === 'drag') {
        x += side * 7;
        py += 8;
      }
      oval(ctx, x, py, 10, 12, theme.body, theme.line, 3.5, side * -0.5);
    }
  }

  function drawCat(ctx, state, time, t) {
    const skin = state === 'overheat' ? '#ffc7a6' : t.body;

    // 꼬리
    const wag = Math.sin(time * (state === 'expect' || state === 'work' ? 0.014 : 0.003)) * 9;
    ctx.lineCap = 'round';
    for (const [color, width] of [[t.line, 21], [t.shade, 13]]) {
      curve(ctx, [42, 130, 8, 132, 4, 102 + wag, 20 + wag, 86]);
      paint(ctx, null, color, width);
    }

    drawFeet(ctx, state, time, t.belly, t.line);

    // 귀
    const droop = state === 'sleep' || state === 'overheat' ? 7 : 0;
    for (const side of [-1, 1]) {
      const x = (dx) => 80 + side * dx;
      curve(ctx, [x(57), 74, x(63), 44, x(56) + side * droop, 20 + droop, x(47) + side * droop, 23 + droop,
        x(37), 27 + droop, x(22), 40, x(14), 50]);
      paint(ctx, skin, t.line);
      curve(ctx, [x(48), 60, x(52), 46, x(50) + side * droop, 33 + droop, x(45) + side * droop, 34 + droop,
        x(39), 36 + droop, x(31), 43, x(27), 48]);
      paint(ctx, t.inner);
    }

    // 몸 (머리와 하나로 된 찹쌀떡 모양)
    curve(ctx, [80, 40, 124, 40, 144, 70, 143, 103, 142, 134, 118, 146, 80, 146,
      42, 146, 18, 134, 17, 103, 16, 70, 36, 40, 80, 40]);
    paint(ctx, soft(ctx, 40, 146, t.light, skin, t.rainbow && state !== 'overheat'), t.line);

    oval(ctx, 80, 129, 31, 15, t.belly);

    // 이마 줄무늬
    ctx.lineCap = 'round';
    line(ctx, 80, 47, 80, 61, t.shade, 7);
    line(ctx, 64, 50, 67, 59, t.shade, 6);
    line(ctx, 96, 50, 93, 59, t.shade, 6);
    window.Accessories.pattern(ctx, t.pattern, t.marks, t.shade);

    // 수염
    for (const side of [-1, 1]) {
      line(ctx, 80 + side * 49, 98, 80 + side * 68, 94, t.line, 2.5);
      line(ctx, 80 + side * 49, 108, 80 + side * 67, 111, t.line, 2.5);
    }

    drawFace(ctx, state, t, time);
    drawCoat(ctx,t,'cat');
    drawPaws(ctx, state, time, t, 125, 40);
  }

  function drawBot(ctx, state, time, t) {
    const hot = state === 'overheat';

    drawFeet(ctx, state, time, t.shade, t.line, 24);

    // 안테나
    const sway = Math.sin(time * (state === 'work' ? 0.02 : 0.003)) * 5;
    line(ctx, 80, 48, 80 + sway, 26, t.line, 5);
    const lamp = hot ? '#ff6b7d' : state === 'expect' ? '#ffe066' : state === 'sleep' ? t.shade : t.glow;
    if (state === 'work' || state === 'expect') {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 0.012);
      oval(ctx, 80 + sway, 22, 16, 16, lamp);
      ctx.restore();
    }
    oval(ctx, 80 + sway, 22, 9, 9, lamp, t.line, 3.5);

    // 귀 볼트
    for (const side of [-1, 1]) {
      box(ctx, 80 + side * 62 - 8, 76, 16, 30, 8, t.shade, t.line, 3.5);
    }

    box(ctx, 22, 44, 116, 96, 40, soft(ctx, 44, 140, t.light, t.body, t.rainbow), t.line, 4);
    window.Accessories.pattern(ctx, t.pattern, t.marks, t.shade);
    box(ctx, 33, 62, 94, 58, 25, hot ? '#52304a' : t.screen, t.line, 3.5);
    // 화면 반사광
    ctx.lineCap = 'round';
    line(ctx, 43, 76, 52, 68, 'rgba(255, 255, 255, 0.35)', 5);

    drawFace(ctx, state, t, time);
    oval(ctx, 80, 130, 7, 4.5, hot ? '#ff6b7d' : t.glow, t.line, 2.5);
    drawCoat(ctx,t,'bot');
    drawPaws(ctx, state, time, t, 123, 56);
  }

  function drawSlime(ctx, state, time, t) {
    const wobble = Math.sin(time * (state === 'work' ? 0.02 : 0.004)) * 4;
    const body = state === 'overheat' ? '#ffb9b0' : t.body;

    curve(ctx, [80, 50, 118 + wobble, 50, 134, 82, 142, 112 - wobble, 154, 138, 136, 150, 80, 150,
      24, 150, 6, 138, 18, 112 + wobble, 26, 82, 42 + wobble, 50, 80, 50]);
    paint(ctx, soft(ctx, 50, 150, t.light, body, t.rainbow && state !== 'overheat'), t.line);
    window.Accessories.pattern(ctx, t.pattern, t.marks, t.shade);

    // 윤기
    oval(ctx, 46, 78, 9, 15, 'rgba(255, 255, 255, 0.85)', null, 0, 0.65);
    oval(ctx, 36, 97, 4, 4, 'rgba(255, 255, 255, 0.85)');
    oval(ctx, 116, 136, 6, 4, 'rgba(255, 255, 255, 0.55)');
    oval(ctx, 128, 126, 3, 3, 'rgba(255, 255, 255, 0.55)');

    drawFace(ctx, state, t, time);
    drawCoat(ctx,t,'slime');
    if (state === 'expect' || state === 'happy' || state === 'work') {
      drawPaws(ctx, state, time, t, 130, 55);
    }
  }


  const newFriends = {
    rabbit: ['#fff5ef','#fffefd','#ffb1c0','#ffbed1'],
    puppy: ['#f7bd77','#ffefb7','#ac633e','#8e5037'],
    panda: ['#f5f5ff','#ffffff','#b7b7d1','#484461'],
    otter: ['#be8b6d','#ede0bc','#ac694e','#6b463f']
  };
  for (const [key,[body,light,shade,ear]] of Object.entries(newFriends)) {
    THEMES[key]={...THEMES.cat,key,body,light,shade,ear,top:44,faceY:87,gap:22};
  }
  function drawFriend(ctx,state,time,t) {
    const hot=state==='overheat';
    const color=hot?'#ffbda1':t.body;
    const sway=Math.sin(time*.006)*.07;
    drawFeet(ctx,state,time,t.ear,t.line);
    for(const s of [-1,1]) {
      if(t.key==='rabbit'){
        const angle=s*(state==='sleep'?.95:.22)+sway;
        oval(ctx,80+s*25,38,15,36,color,t.line,4,angle);
        oval(ctx,80+s*25,36,7,25,t.ear,null,0,angle);
      } else if(t.key!=='puppy'){
        oval(ctx,80+s*42,53,19,19,t.ear,t.line,4);
        if(t.key==='otter')oval(ctx,80+s*42,53,11,11,t.belly);
      }
    }
    oval(ctx,80,94,61,54,soft(ctx,40,146,t.light,color,t.rainbow&&!hot),t.line,4);
    oval(ctx,80,128,38,17,t.belly);
    window.Accessories.pattern(ctx,t.pattern,t.marks,t.shade);
    const cx=80+(state==='work'?8:0);
    for(const s of [-1,1]) {
      if(t.key==='puppy')oval(ctx,80+s*54,74,17,34,t.ear,t.line,4,s*.35+sway);
      if(t.key==='panda'){
        oval(ctx,cx+s*22,86,18,22,t.ear,null,0,-s*.42);
        oval(ctx,cx+s*22,87,11,14,'#fff');
      }
      if(t.key==='otter'){
        oval(ctx,cx+s*11,104,17,11,t.belly);
        for(const dy of [-1,1])line(ctx,cx+s*34,103+dy*3,cx+s*54,103+dy*8,t.line,2);
      }
    }
    if(t.key==='puppy')oval(ctx,cx,102,22,14,t.belly);
    if(t.key!=='rabbit')oval(ctx,cx,97,5,3,t.line);
    drawFace(ctx,state,t,time);
    drawCoat(ctx,t,'friend');
    drawPaws(ctx,state,time,t.key==='panda'?{...t,body:t.ear}:t,126,43);
  }

  // 몸 기준점 보정(장식 위치 맞추기)을 거쳐 의상을 그린다
  // 망토처럼 몸 뒤에 그리는 의상 층. 원본 그림 친구(Playmates)는 목 위치가 계산식이라 앞쪽 의상만 그린다.
  const BODY_KINDS = ['cat','bot','slime'];
  const bodyKind = (name) => (BODY_KINDS.includes(name) ? name : window.FriendPack?.data?.[name] ? 'friend' : null);
  function drawCoatBack(ctx,t,kind,time) {
    if (!kind) return;
    const {x,y,scale}=window.BodyFit.fitFor(kind);
    window.DecorFit.apply(ctx,t.fit,'body',x,y,()=>window.Costumes.drawBack(ctx,t.coat,x,y,scale,time));
  }
  function drawCoat(ctx,t,kind) {
    const {x,y,scale}=window.BodyFit.fitFor(kind);
    window.DecorFit.apply(ctx,t.fit,'body',x,y,()=>window.Costumes.draw(ctx,t.coat,x,y,scale));
  }
  const PAINTERS = { rabbit:drawFriend, puppy:drawFriend, panda:drawFriend, otter:drawFriend, cat: drawCat, bot: drawBot, slime: drawSlime };
  // 목 장식 위에 겹쳐 그릴 손 소품
  // 탄성 강도: 말랑할수록 크고, 단단하거나 원본 그림은 작다
  const SQUASH = { slime: 1.5, bot: 0.2, cat: 1 };
  const squashFor = (name) => SQUASH[name] ?? (window.FriendPack?.data?.[name] ? 0.7 : 0.2);
  const HANDHELD = {};
  // 캐릭터마다 늘 함께 다니는 친구 (성장으로 얻는 친구와 별개)
  const FRIENDS = {};

  // ---------- 성장에 따른 색·눈·볼·무늬 ----------
  function grownTheme(name, look) {
    const base = THEMES[name];
    const theme = { ...base, ...(window.FriendPack?.data?.[name] ? {} : look.color || {}), cheek: look.cheek, pattern: look.pattern };
    // 로봇은 어두운 화면이라 밝은 눈 색을 쓴다
    if (look.eyes) theme.eye = look.eyes[name === 'bot' ? 1 : 0];
    return theme;
  }

  function drawExclaim(ctx, x, y) {
    box(ctx, x, y, 22, 46, 11, '#ffe066', '#8a5a12', 3.5);
    box(ctx, x + 8, y + 8, 6, 19, 3, '#8a5a12');
    oval(ctx, x + 11, y + 35, 4, 4, '#8a5a12');
  }

  // ---------- 그림자·속도선·움직임 ----------
  function drawShadow(ctx, lift = 0) {
    const { rx, alpha } = window.PetMotion.shadow(lift);
    oval(ctx, 80, GROUND, rx, 8, `rgba(40, 30, 50, ${alpha.toFixed(3)})`);
  }

  // 달릴 때 뒤로 흐르는 속도선
  function drawSpeedLines(ctx, flipX, time) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.004 + i * 0.37) % 1;
      const length = 28 - phase * 15;
      const start = -2 - phase * 18;
      const from = flipX ? UNIT - start : start;
      const to = flipX ? from + length : from - length;
      ctx.globalAlpha = 0.9 - phase * 0.7;
      line(ctx, from, 66 + i * 28, to, 66 + i * 28, '#7c9cf5', 5);
    }
    ctx.restore();
  }

  // 공통 틀: 성장 크기 → 바닥 → 뒤 효과 → (움직임을 적용한) 몸과 아이템 → 소품·친구
  function drawScene(ctx, { state, flipX, x, y, pixelSize, time, look = {}, quiet, squash = 1 }, mirror, paintBody, friend) {
    const items = window.Accessories;
    const motion = window.PetMotion.motion(state, flipX, time, squash);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((pixelSize * 16) / UNIT, (pixelSize * 16) / UNIT);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (state === 'work') drawSpeedLines(ctx, flipX, time);

    ctx.save();
    // 바닥 가운데를 기준으로 자란다
    const size = look.size || 1;
    ctx.translate(80, GROUND);
    ctx.scale(size, size);
    ctx.translate(-80, -GROUND);

    if (state !== 'drag') {
      drawShadow(ctx, -motion.dy);
      items.ground(ctx, look.ground);
    }
    items.backEffect(ctx, look.effect, time);

    ctx.save();
    ctx.translate(80 + motion.dx, GROUND + motion.dy);
    ctx.rotate(motion.angle);
    ctx.scale(mirror * motion.scaleX, motion.scaleY);
    ctx.translate(-80, -GROUND);
    items.back(ctx, look.back, time);
    paintBody();
    ctx.restore();

    // 소품은 몸이 뛰는 만큼 같이 오르내린다
    ctx.save();
    ctx.translate(motion.dx, motion.dy);
    if (look.charm) window.Costumes.draw(ctx,look.charm,151,103,1,time);
    else items.prop(ctx, look.prop, time);
    ctx.restore();
    friend?.(ctx, { state, flipX, time, look, quiet });
    items.companion(ctx, look.companion, time);
    items.frontEffect(ctx, look.effect, time);
    ctx.restore();

    // 말풍선에 가리지 않게 머리 왼쪽 옆에 둔다
    if (state === 'expect') drawExclaim(ctx, -14, 38 + motion.dy);
    ctx.restore();
  }

  window.PetSprites = {
    // image 는 오른쪽을 보는 그림이라고 가정한다
    drawImagePet(ctx, scene) {
      const { image, state, flipX, time, look = {} } = scene;
      const fit = Math.min(UNIT / image.naturalWidth, UNIT / image.naturalHeight);
      const width = image.naturalWidth * fit;
      const height = image.naturalHeight * fit;
      // 글자가 있는 그림이 쉬는 동안 뒤집혀 보이지 않게 달릴 때만 뒤집는다
      const mirror = state === 'work' && flipX ? -1 : 1;

      drawScene(ctx, { ...scene, squash: 0.2 }, mirror, () => {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        window.DecorFit.apply(ctx, look.fit, 'body', 80, GROUND - height * .16, () =>
          window.Costumes.drawBack(ctx, look.coat, 80, GROUND - height * .16, Math.min(1, width / 105), time));
        ctx.drawImage(image, 80 - width / 2, GROUND - height, width, height);
        // 내 이미지는 얼굴 위치를 알 수 없어 위쪽 가장자리를 기준으로 어림하고, 어긋나면 사용자가 위치를 맞춘다
        const fit = look.fit, top = GROUND - height;
        const face = top + height * 0.28, neck = top + height * 0.46;
        const faceGap = Math.max(12, Math.min(24, width * 0.17));
        window.DecorFit.apply(ctx, fit, 'body', 80, GROUND - height * .16, () =>
          window.Costumes.draw(ctx, look.coat, 80, GROUND - height * .16, Math.min(1, width / 105)));
        window.DecorFit.apply(ctx, fit, 'body', 80, neck, () => window.Accessories.neck(ctx, look.neck, 80, neck));
        window.DecorFit.apply(ctx, fit, 'face', 80, face, () => window.Accessories.glasses(ctx, look.glasses, 80, face, faceGap));
        window.DecorFit.apply(ctx, fit, 'head', 80, top + 8, () => {
          if(look.cap) window.Costumes.draw(ctx,look.cap,80,top+8);
          else window.Accessories.hat(ctx, look.hat, 80, top + 8, time);
        });
      });
    },

    drawPet(ctx, scene) {
      const { character, state, flipX, time, look = {} } = scene;
      const name = PAINTERS[character] ? character : 'cat';
      const theme = grownTheme(name, look);
      theme.coat=look.coat;
      theme.fit=look.fit;

      drawScene(ctx, { ...scene, squash: squashFor(name) }, flipX ? -1 : 1, () => {
        drawCoatBack(ctx, theme, bodyKind(name), time);
        PAINTERS[name](ctx, state, time, theme);
        const faceX = theme.faceX ?? (80 + (state === 'work' ? (theme.faceShift ?? 8) : 0));
        const fit = look.fit, apply = window.DecorFit.apply;
        apply(ctx, fit, 'body', theme.neckX ?? 80, theme.neckY, () => window.Accessories.neck(ctx, look.neck, theme.neckX ?? 80, theme.neckY));
        HANDHELD[name]?.(ctx, state, time, theme);
        apply(ctx, fit, 'face', faceX, theme.faceY, () => window.Accessories.glasses(ctx, look.glasses, faceX, theme.faceY, theme.gap));
        apply(ctx, fit, 'head', theme.hatX ?? 80, theme.top, () => {
          if(look.cap) window.Costumes.draw(ctx,look.cap,theme.hatX ?? 80,theme.top);
          else window.Accessories.hat(ctx, look.hat, theme.hatX ?? 80, theme.top, time);
        });
      }, FRIENDS[name]);
    },
  };
})();

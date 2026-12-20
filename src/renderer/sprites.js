// 말랑한 파스텔 캐릭터를 캔버스 곡선으로 그린다.
// 모든 좌표는 160×160 기준이며 바닥은 y=152, 오른쪽을 보는 것이 기본 방향이다.
(() => {
  const UNIT = 160;
  const GROUND = 152;
  const TAU = Math.PI * 2;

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

  // 머리와 몸은 별도 레이어로 그리고, 양쪽 귀와 뿔은 중심선을 기준으로 반사한다.
  function drawAnimal(ctx,state,time,t) {
    const {key:k,body,accent,line:ink,belly}=t;
    const pink='#ff9cab', gold='#ffca55';
    const wave=Math.sin(time*.006);
    const dot=(x,y,w,h,c,b,angle=0)=>oval(ctx,x,y,w,h,c,b,3.7,angle);
    function path(d,fill,stroke=ink,width=3.7){
      const shape=new Path2D(d);
      if(fill){ctx.fillStyle=fill;ctx.fill(shape);}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(shape);}
    }
    function pair(draw){
      for(const side of [-1,1]){
        ctx.save();
        if(side===-1){ctx.translate(160,0);ctx.scale(-1,1);}
        draw(side);
        ctx.restore();
      }
    }
    const fur=soft(ctx,35,115,t.light,state==='overheat'?'#ff9878':body,t.rainbow);
    const tail={
      rat:'M110 138 Q150 148 150 120 Q149 108 142 113',
      monkey:'M110 137 C155 150 161 101 140 108 Q131 113 141 120',
      tiger:'M109 135 Q147 144 146 109',
      dog:'M110 135 Q141 142 145 111 Q125 114 110 135',
      horse:'M109 132 Q126 103 147 136 L140 132 Q140 146 109 139',
      pig:'M110 137 C141 143 147 115 135 119 Q124 129 150 131',
      dragon:'M103 132 Q132 142 148 108 Q153 152 103 143Z'
    }[k];
    if(tail){
      ctx.save();ctx.translate(110,136);ctx.rotate(wave*.12);ctx.translate(-110,-136);
      const width=k==='tiger'?14:k==='monkey'?9:5;
      path(tail,['dog','dragon','horse'].includes(k)?accent:null,ink,width+4);
      path(tail,null,k==='rat'||k==='pig'?pink:k==='horse'?accent:body,width);
      if(k==='tiger')line(ctx,138,118,152,122,accent,5);
      ctx.restore();
    }
    if(k==='snake'){
      path('M102 140 Q145 142 145 95 Q163 151 101 149Z',body);
      dot(79,138,53,14,body,ink);
      dot(79,124,39,15,body,ink);
    }else drawFeet(ctx,state,time,k==='horse'||k==='ox'?accent:body,ink,24);
    dot(80,114,39,33,body,ink);
    dot(80,123,24,22,belly);
    if(k==='snake')for(const y of [129,137])line(ctx,64,y,96,y,t.shade,2);
    pair(side=>{
      switch(k){
        case 'rat': case 'monkey': case 'tiger': {
          const x=k==='monkey'?135:122,y=k==='monkey'?78:46,w=k==='rat'?27:19;
          dot(x,y,w,w,k==='tiger'?accent:body,ink);
          dot(x,y,w-8,w-8,k==='monkey'?belly:pink);
          break;
        }
        case 'ox':
          path('M99 45 Q120 41 123 19 Q141 49 115 57Z',gold);
          dot(131,59,21,11,accent,ink,.34);
          break;
        case 'rabbit': {
          const angle=.26+side*wave*.07+(state==='sleep'?.45:0);
          ctx.translate(102,55);ctx.rotate(angle);
          dot(0,-21,14,32,body,ink);
          dot(0,-21,7,23,accent);
          break;
        }
        case 'dragon':
          path('M113 59 L149 45 L142 66 L151 72 L123 87Z',accent);
          path('M102 46 Q118 33 111 15 Q110 6 119 11 L125 25 L134 20 Q143 18 139 28 L127 39 L120 55Z',gold);
          break;
        case 'horse':
          path('M100 46 Q112 6 124 17 Q139 38 121 63Z',body);
          dot(117,39,6,13,pink,null,.18);
          break;
        case 'sheep':
          dot(135,76,18,10,accent,ink,.5);
          break;
        case 'pig':
          path('M99 46 Q148 6 139 47 L130 74Z',body);
          path('M114 48 Q138 25 131 54 L127 63Z',accent,null);
          break;
        case 'rooster':
          dot(116,108,10,17,accent,ink,.4);
          break;
      }
    });
    if(k==='rooster')path('M57 47 C34 12 65 9 71 27 C69 -2 99 0 92 27 C113 3 129 32 103 49Z',accent);
    if(k==='dragon')path('M54 46 L64 24 L77 33 L91 14 L99 43Z',accent);
    if(k==='snake'){
      path('M78 44 Q47 42 54 18 Q78 17 78 44Z',accent);
      path('M79 44 Q79 13 109 17 Q110 42 79 44Z',body);
    }
    const faceShape=k==='sheep'
      ?'M35 110 Q7 106 22 78 Q10 55 37 51 Q38 25 63 33 Q79 14 98 32 Q124 24 125 50 Q150 51 139 78 Q154 104 127 111 Q113 131 80 121 Q48 132 35 110Z'
      :k==='snake'
      ?'M18 82 C18 24 140 23 142 82 Q147 121 80 122 Q13 121 18 82Z'
      :'M21 86 C22 55 40 36 80 36 C120 36 138 55 139 86 Q144 125 80 124 Q16 125 21 86Z';
    path(faceShape,fur);
    if(k==='sheep')dot(80,85,46,34,'#ffd6b1');
    if(k==='monkey')path('M80 68 C38 31 9 106 62 114 Q80 122 98 114 C151 106 122 31 80 68Z',belly,null);
    if(k==='ox'||k==='dog')dot(51,76,23,27,accent,null,.45);
    if(k==='dog')pair(()=>path('M112 43 Q135 32 149 73 C161 114 129 109 126 86Z',accent));
    if(k==='horse'){
      path('M54 45 Q82 13 110 38 Q111 61 81 65 L86 54 Q70 69 48 60Z',accent);
      path('M73 65 L86 65 L92 96 L68 96Z',belly,null);
    }
    if(k==='tiger'){
      for(const x of [63,80,97])dot(x,50,5,x===80?13:10,accent,null,(80-x)*.017);
      pair(()=>path('M137 77 L119 82 L138 87 M137 92 L121 96 L133 102',accent,null));
    }
    if(k==='sheep')pair(()=>{
      dot(127,54,19,19,accent,ink);
      path('M143 58 C139 37 115 45 122 57 Q128 65 132 54',null,ink,3);
    });
    if(k==='dragon'||k==='snake'){
      for(const x of [68,80,92])dot(x,x===80?53:59,4,6,k==='dragon'?gold:accent);
    }
    window.Accessories.pattern(ctx,t.pattern,t.marks,t.shade);
    const x=state==='work'?85:80,y=t.faceY;
    const snout=['ox','pig','horse','dragon'].includes(k);
    if(snout){
      dot(x,98,k==='pig'?16:23,12,k==='pig'||k==='ox'?pink:belly,ink);
      for(const d of [-1,1])dot(x+d*7,97,2.7,4,ink);
    }else if(k==='rooster'){
      path('M66 94 Q80 82 94 94 L80 105Z',gold);
    }else if(k!=='snake'){
      dot(x,99,19,13,belly);
      dot(x,93,5,3.6,k==='rabbit'?pink:ink);
    }
    for(const side of [-1,1]){
      drawCheek(ctx,x+side*37,y+14,t.cheek,t,side,state==='overheat');
      drawEye(ctx,x+side*t.gap,y,state,t,side,time);
      if(k==='rat'||k==='dragon'){
        for(const d of [-1,1])line(ctx,x+side*35,101+d*3,x+side*57,102+d*(7+wave),ink,2);
      }
    }
    if(k==='snake' && (wave>0||state==='eat'))path('M80 102 L80 115 M74 119 L80 115 L86 119',null,'#ea4769',3);
    if(k!=='rooster'||state==='eat')drawMouth(ctx,x,snout?110:99,state,t.eye);
    drawCoat(ctx,t,'friend');
    if(k!=='snake')drawPaws(ctx,state,time,t,128,36);
  }

  function drawCoatBack(ctx,t,kind,time) {
    if (!kind) return;
    const {x,y,scale}=window.BodyFit.fitFor(kind);
    window.DecorFit.apply(ctx,t.fit,'body',x,y,()=>window.Costumes.drawBack(ctx,t.coat,x,y,scale,time));
  }
  function drawCoat(ctx,t,kind) {
    const {x,y,scale}=window.BodyFit.fitFor(kind);
    window.DecorFit.apply(ctx,t.fit,'body',x,y,()=>window.Costumes.draw(ctx,t.coat,x,y,scale));
  }
  const painters=Object.fromEntries(Object.keys(window.Zodiac).map(key=>[key,drawAnimal]));
  function grownTheme(key,look) {
    const [,,,body,accent]=window.Zodiac[key];
    return {
      key,body,accent,light:'#'+body.slice(1).match(/../g).map(c=>Math.round(parseInt(c,16)*.65+89).toString(16)).join(''),shade:accent,belly:'#fff3db',
      line:'#503339',eye:look.eyes?.[0]||'#392430',blush:'rgba(255,102,125,.55)',
      top:key==='sheep'?29:39,neckY:120,gap:23,faceY:81,faceShift:5,
      marks:[[40,65],[120,65],[65,130],[95,130]],
      ...look.color,cheek:look.cheek,pattern:look.pattern
    };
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
  function drawScene(ctx, { state, flipX, x, y, pixelSize, time, look = {}, quiet, squash = 1 }, mirror, paintBody) {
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
      const name = Object.hasOwn(painters,character) ? character : 'rat';
      const theme = grownTheme(name, look);
      theme.coat=look.coat;
      theme.fit=look.fit;

      drawScene(ctx, { ...scene, squash: window.Playmates?.data[name]?0.2:name==='snake'?1.2:0.8 }, flipX ? -1 : 1, () => {
        if(!window.Playmates?.data[name]) drawCoatBack(ctx, theme, 'friend', time);
        painters[name](ctx, state, time, theme);
        const faceX = theme.faceX ?? (80 + (state === 'work' ? (theme.faceShift ?? 8) : 0));
        const fit = look.fit, apply = window.DecorFit.apply;
        apply(ctx, fit, 'body', theme.neckX ?? 80, theme.neckY, () => window.Accessories.neck(ctx, look.neck, theme.neckX ?? 80, theme.neckY));
        apply(ctx, fit, 'face', faceX, theme.faceY, () => window.Accessories.glasses(ctx, look.glasses, faceX, theme.faceY, theme.gap));
        apply(ctx, fit, 'head', theme.hatX ?? 80, theme.top, () => {
          if(look.cap) window.Costumes.draw(ctx,look.cap,theme.hatX ?? 80,theme.top);
          else window.Accessories.hat(ctx, look.hat, theme.hatX ?? 80, theme.top, time);
        });
      });
    },
  };
})();

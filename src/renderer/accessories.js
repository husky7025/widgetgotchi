// 성장하면서 얻는 아이템 그림. 좌표는 캐릭터와 같은 160×160 기준이다.
(() => {
  const TAU = Math.PI * 2;

  // ---------- 기본 도형 ----------
  function paint(ctx, fill, stroke, width = 3) {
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
  function poly(ctx, points, fill, stroke, width) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    paint(ctx, fill, stroke, width);
  }
  function line(ctx, x1, y1, x2, y2, color, width = 3) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    paint(ctx, null, color, width);
  }
  function star(ctx, x, y, r, fill, stroke, width = 2.5) {
    const points = [];
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? r : r * 0.5;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      points.push(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
    }
    poly(ctx, points, fill, stroke, width);
  }
  function heart(ctx, x, y, r, fill, stroke, width = 2.5) {
    ctx.beginPath();
    ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.5, y, x - r * 0.9, y - r * 1.2, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.5, y, x, y + r);
    paint(ctx, fill, stroke, width);
  }
  function flower(ctx, x, y, r, petal, center = '#ffd84d') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      oval(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, r * 0.75, petal);
    }
    oval(ctx, x, y, r * 0.6, r * 0.6, center);
  }

  // ---------- 모자: (0,0) 이 머리 꼭대기 가운데 ----------
  const HATS = {
    sprout(ctx) {
      line(ctx, 0, 3, 0, -10, '#4a9d5b', 4);
      oval(ctx, -10, -14, 11, 6.5, '#8ee59a', '#4a9d5b', 3, 0.45);
      oval(ctx, 10, -14, 11, 6.5, '#8ee59a', '#4a9d5b', 3, -0.45);
    },
    flower(ctx) {
      flower(ctx, -22, -2, 9, '#ff9fc0');
    },
    ribbon(ctx) {
      poly(ctx, [24, 2, 8, -10, 8, 12], '#ff6b8a', '#a83250');
      poly(ctx, [24, 2, 42, -10, 42, 12], '#ff6b8a', '#a83250');
      oval(ctx, 24, 2, 6, 6, '#ff8da3', '#a83250');
    },
    clover(ctx) {
      line(ctx, 0, 4, 3, -9, '#2f8f4e', 3.5);
      for (const [x, y] of [[-6, -15], [6, -15], [-6, -4 - 20], [6, -24]]) oval(ctx, x + 2, y + 2, 7, 6, '#5fd17f', '#2f8f4e', 2);
    },
    cap(ctx) {
      ctx.beginPath();
      ctx.ellipse(0, 6, 34, 26, 0, Math.PI, TAU);
      ctx.closePath();
      paint(ctx, '#5a8dee', '#2f4f9c', 3.5);
      oval(ctx, 30, 6, 22, 5, '#4676d6', '#2f4f9c', 3);
      oval(ctx, 0, -20, 4, 4, '#fff', '#2f4f9c', 2);
    },
    beanie(ctx) {
      ctx.beginPath();
      ctx.ellipse(0, 6, 36, 28, 0, Math.PI, TAU);
      ctx.closePath();
      paint(ctx, '#ff8a65', '#a3472b', 3.5);
      box(ctx, -38, 1, 76, 12, 6, '#ffd0bd', '#a3472b', 3);
      oval(ctx, 0, -26, 10, 10, '#fff3ee', '#a3472b', 3);
    },
    strawberry(ctx) {
      ctx.beginPath();
      ctx.ellipse(0, 7, 34, 30, 0, Math.PI, TAU);
      ctx.closePath();
      paint(ctx, '#ff5d6c', '#a8202f', 3.5);
      for (const [x, y] of [[-18, -6], [0, -13], [18, -5], [-7, 0], [10, 0]]) oval(ctx, x, y, 2, 3, '#ffe9a8');
      poly(ctx, [-14, -21, 0, -33, 14, -21, 3, -23, 0, -17, -3, -23], '#6fcf72', '#2f7d3a', 2.5);
    },
    party(ctx) {
      poly(ctx, [-22, 6, 0, -40, 22, 6], '#b58cff', '#6540b0', 3.5);
      line(ctx, -14, -10, 14, -10, '#ffe066', 5);
      line(ctx, -7, -24, 7, -24, '#7ee0d0', 5);
      oval(ctx, 0, -40, 7, 7, '#ffe066', '#6540b0', 2.5);
    },
    straw(ctx) {
      ctx.beginPath();
      ctx.ellipse(0, 3, 28, 24, 0, Math.PI, TAU);
      ctx.closePath();
      paint(ctx, '#f4d58d', '#a57c2c', 3.5);
      oval(ctx, 0, 5, 52, 9, '#f4d58d', '#a57c2c', 3.5);
      box(ctx, -27, -7, 54, 8, 3, '#e5586b');
    },
    headphones(ctx) {
      ctx.beginPath();
      ctx.ellipse(0, 34, 56, 40, 0, Math.PI * 1.06, Math.PI * 1.94);
      paint(ctx, null, '#454c63', 8);
      for (const side of [-1, 1]) box(ctx, side * 55 - 10, 16, 20, 34, 10, '#ff7b9c', '#454c63', 3.5);
    },
    chef(ctx) {
      for (const [x, y, r] of [[-17, -18, 15], [0, -25, 18], [17, -18, 15]]) oval(ctx, x, y, r, r, '#ffffff', '#8a93a8', 3);
      box(ctx, -22, -16, 44, 22, 5, '#ffffff', '#8a93a8', 3);
    },
    wizard(ctx) {
      poly(ctx, [-27, 4, 4, -44, 14, -34, 8, -30, 27, 4], '#5b4bb7', '#33276f', 3.5);
      oval(ctx, 0, 5, 44, 8, '#6d5ccd', '#33276f', 3.5);
      star(ctx, -2, -14, 8, '#ffe066');
    },
    halo(ctx, time) {
      const y = -24 + Math.sin(time * 0.003) * 3;
      oval(ctx, 0, y, 30, 8, null, '#c99a17', 8);
      oval(ctx, 0, y, 30, 8, null, '#ffe477', 4.5);
    },
    tiara(ctx) {
      poly(ctx, [-26, 6, -22, -8, -12, 0, 0, -18, 12, 0, 22, -8, 26, 6], '#e3ecff', '#6b7fb5', 3);
      oval(ctx, 0, -5, 4.5, 4.5, '#6ec6ff', '#3d6fa8', 2);
    },
    crown(ctx) {
      poly(ctx, [-22, 5, -26, -20, -11, -9, 0, -27, 11, -9, 26, -20, 22, 5], '#ffd84d', '#c98a12', 3.5);
      oval(ctx, 0, -4, 4.5, 4.5, '#ff6b8a');
      oval(ctx, -14, -1, 3, 3, '#6ec6ff');
      oval(ctx, 14, -1, 3, 3, '#6ec6ff');
    },
  };

  // ---------- 안경 ----------
  function drawGlasses(ctx, kind, cx, y, gap) {
    ctx.save();
    const eyes = [cx - gap, cx + gap];
    const bridge = (color) => line(ctx, eyes[0] + 13, y - 2, eyes[1] - 13, y - 2, color, 3.5);
    if (kind === 'round') {
      eyes.forEach((x) => oval(ctx, x, y, 15, 15, 'rgba(255,255,255,0.18)', '#8a5a3b', 3.5));
      bridge('#8a5a3b');
    } else if (kind === 'square') {
      eyes.forEach((x) => box(ctx, x - 16, y - 13, 32, 26, 6, 'rgba(255,255,255,0.18)', '#33415c', 4));
      bridge('#33415c');
    } else if (kind === 'monocle') {
      oval(ctx, eyes[1], y, 16, 16, 'rgba(200,235,255,0.25)', '#c98a12', 4);
      line(ctx, eyes[1] + 11, y + 12, eyes[1] + 20, y + 34, '#c98a12', 2.5);
    } else if (kind === 'heart') {
      eyes.forEach((x) => heart(ctx, x, y, 16, 'rgba(255,120,160,0.28)', '#e0457b', 3.5));
      bridge('#e0457b');
    } else if (kind === 'star') {
      eyes.forEach((x) => star(ctx, x, y, 21, 'rgba(255,224,102,0.3)', '#d89b0c', 3));
      bridge('#d89b0c');
    } else {
      eyes.forEach((x) => box(ctx, x - 17, y - 11, 34, 23, 11, 'rgba(60,80,140,0.28)', '#161a2b', 4));
      bridge('#161a2b');
    }
    ctx.restore();
  }

  // ---------- 목 장식: (0,0) 이 가슴 위 가운데 ----------
  function band(ctx, color, stroke) {
    ctx.beginPath();
    ctx.moveTo(-40, -5);
    ctx.quadraticCurveTo(0, 8, 40, -5);
    ctx.lineTo(37, 6);
    ctx.quadraticCurveTo(0, 20, -37, 6);
    ctx.closePath();
    paint(ctx, color, stroke, 3);
  }
  function beads(ctx, draw) {
    for (let i = -4; i <= 4; i++) draw(i * 9, 8 - i * i * 0.75, i);
  }
  function medal(ctx, color, stroke) {
    line(ctx, -22, -4, 0, 12, '#5a8dee', 6);
    line(ctx, 22, -4, 0, 12, '#ff6b7d', 6);
    oval(ctx, 0, 17, 11, 11, color, stroke, 3);
    star(ctx, 0, 17, 5.5, '#fff');
  }
  const NECKS = {
    bandana(ctx) {
      poly(ctx, [-34, -2, 34, -2, 0, 24], '#ff6565', '#a82f3a', 3);
      for (const x of [-12, 2, 16]) oval(ctx, x, 5, 2.5, 2.5, '#fff');
    },
    bell(ctx) {
      line(ctx, -36, -2, 0, 7, '#e5586b', 5);
      line(ctx, 36, -2, 0, 7, '#e5586b', 5);
      oval(ctx, 0, 14, 10, 10, '#ffd84d', '#b37d0e', 3);
      line(ctx, -7, 15, 7, 15, '#b37d0e', 2.5);
    },
    bowtie(ctx) {
      poly(ctx, [0, 6, -22, -5, -22, 17], '#5aa9ff', '#2a5f9e', 3);
      poly(ctx, [0, 6, 22, -5, 22, 17], '#5aa9ff', '#2a5f9e', 3);
      oval(ctx, 0, 6, 6, 7, '#8cc5ff', '#2a5f9e', 3);
    },
    scarf(ctx) {
      box(ctx, 14, 5, 15, 27, 5, '#63c787', '#2f7d4e', 3);
      band(ctx, '#63c787', '#2f7d4e');
    },
    pearl(ctx) {
      beads(ctx, (x, y) => oval(ctx, x, y, 5, 5, '#ffffff', '#9aa6c4', 2));
    },
    stripeScarf(ctx) {
      box(ctx, -30, 5, 15, 28, 5, '#ffffff', '#a82f3a', 3);
      line(ctx, -28, 17, -17, 17, '#ff6565', 6);
      band(ctx, '#ffffff', '#a82f3a');
      for (const x of [-22, 0, 22]) line(ctx, x, 1, x, 12, '#ff6565', 7);
    },
    tie(ctx) {
      poly(ctx, [-7, -1, 7, -1, 5, 8, -5, 8], '#6b5bd2', '#3d3189', 2.5);
      poly(ctx, [-5, 8, 5, 8, 11, 25, 0, 33, -11, 25], '#7d6ee0', '#3d3189', 2.5);
    },
    lei(ctx) {
      const colors = ['#ff8fb4', '#ffd45c', '#8fd3ff'];
      beads(ctx, (x, y, i) => flower(ctx, x, y, 5, colors[(i + 6) % 3], '#fff'));
    },
    silver(ctx) {
      medal(ctx, '#dfe6f2', '#7f8ba6');
    },
    gold(ctx) {
      medal(ctx, '#ffd84d', '#b37d0e');
    },
  };

  // ---------- 등 장식: 몸 뒤에 그린다 ----------
  function cape(ctx, time, color, stroke) {
    const flap = Math.sin(time * 0.006) * 5;
    ctx.beginPath();
    ctx.moveTo(40, 74);
    ctx.quadraticCurveTo(0, 105, 2 + flap, 148);
    ctx.quadraticCurveTo(40, 137, 80, 150);
    ctx.quadraticCurveTo(120, 137, 158 - flap, 148);
    ctx.quadraticCurveTo(160, 105, 120, 74);
    ctx.closePath();
    paint(ctx, color, stroke, 3.5);
  }
  function wings(ctx, time, size, fill, stroke, layers = 3) {
    const flap = Math.sin(time * 0.006) * 0.12;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(80 + side * 44, 92);
      ctx.scale(side, 1);
      ctx.rotate(-0.25 + flap);
      for (let i = 0; i < layers; i++) {
        oval(ctx, size * (0.75 - i * 0.12), -size * 0.35 + i * size * 0.34, size * (0.85 - i * 0.14), size * 0.27, fill, stroke, 3, -0.3);
      }
      ctx.restore();
    }
  }
  const BACKS = {
    redCape: (ctx, time) => cape(ctx, time, '#ff6b6b', '#a32e3b'),
    backpack(ctx) {
      for (const side of [-1, 1]) box(ctx, 80 + side * 62 - 17, 80, 34, 52, 13, '#ffd45c', '#b3821a', 3.5);
    },
    blueCape: (ctx, time) => cape(ctx, time, '#5a8dee', '#2f4f9c'),
    miniWings: (ctx, time) => wings(ctx, time, 28, '#fff4c2', '#c9a43a', 2),
    butterflyWings(ctx, time) {
      const flap = 1 + Math.sin(time * 0.008) * 0.08;
      for (const side of [-1, 1]) {
        oval(ctx, 80 + side * 66 * flap, 70, 28, 31, '#c7a4ff', '#7048b8', 3.5, side * 0.5);
        oval(ctx, 80 + side * 64 * flap, 117, 20, 21, '#ff9fd0', '#7048b8', 3.5, -side * 0.4);
        oval(ctx, 80 + side * 70 * flap, 66, 8, 9, '#fff0a0');
      }
    },
    jetpack(ctx, time) {
      for (const side of [-1, 1]) {
        const x = 80 + side * 67;
        const flame = 14 + Math.sin(time * 0.03 + side) * 5;
        poly(ctx, [x - 9, 124, x + 9, 124, x, 124 + flame + 10], '#ff9f43', '#e8590c', 2.5);
        box(ctx, x - 13, 70, 26, 56, 13, '#ced8e8', '#5c6b8a', 3.5);
        box(ctx, x - 13, 86, 26, 9, 2, '#ff6b6b');
      }
    },
    starCape(ctx, time) {
      cape(ctx, time, '#4b3b9e', '#2a1f66');
      for (const [x, y] of [[17, 128], [28, 106], [143, 128], [132, 104], [50, 138], [110, 139]]) star(ctx, x, y, 5, '#ffe477');
    },
    angelWings: (ctx, time) => wings(ctx, time, 42, '#ffffff', '#8fa3c9'),
    finalWings(ctx, time) {
      wings(ctx, time, 52, '#fff2b0', '#d49a12', 4);
      wings(ctx, time + 300, 36, '#ffffff', '#d49a12');
    },
  };

  // ---------- 손에 드는 물건: (0,0) 은 몸 오른쪽 아래 ----------
  const PROPS = {
    lollipop(ctx) {
      line(ctx, 0, 24, 0, 0, '#c9a37a', 4);
      oval(ctx, 0, -8, 14, 14, '#ff8fb4', '#a83f68', 3);
      ctx.beginPath();
      ctx.arc(0, -8, 7, 0.3, Math.PI * 1.6);
      paint(ctx, null, '#fff', 3.5);
    },
    balloon(ctx, time) {
      const sway = Math.sin(time * 0.003) * 4;
      line(ctx, 0, 20, sway, -38, '#7a7f8c', 2);
      oval(ctx, sway, -56, 16, 20, '#ff6b6b', '#a32e3b', 3);
      oval(ctx, sway - 6, -63, 4, 6, 'rgba(255,255,255,0.7)');
    },
    flag(ctx, time) {
      const flap = Math.sin(time * 0.008) * 3;
      line(ctx, 0, 26, 0, -24, '#8a6a4a', 4);
      poly(ctx, [2, -24, 28, -17 + flap, 2, -6], '#51cf9a', '#237a55', 2.5);
    },
    coffee(ctx, time) {
      oval(ctx, 14, 10, 7, 8, null, '#7a5238', 3.5);
      box(ctx, -12, -2, 26, 26, 6, '#fff7ec', '#7a5238', 3);
      oval(ctx, 1, 0, 11, 3, '#9c6b47');
      for (const x of [-5, 6]) line(ctx, x, -9, x + Math.sin(time * 0.006 + x) * 4, -20, 'rgba(255,255,255,0.85)', 3);
    },
    book(ctx) {
      box(ctx, -16, -4, 32, 28, 4, '#5a8dee', '#2f4f9c', 3);
      box(ctx, -10, 2, 20, 6, 2, '#fff');
      line(ctx, -10, -3, -10, 23, '#2f4f9c', 2);
    },
    pot(ctx) {
      line(ctx, 0, 6, 0, -12, '#4a9d5b', 3.5);
      flower(ctx, 0, -16, 7, '#ffb0d0');
      poly(ctx, [-14, 6, 14, 6, 10, 25, -10, 25], '#e08a5b', '#96502c', 3);
    },
    wand(ctx, time) {
      line(ctx, -6, 24, 6, -8, '#b58cff', 5);
      star(ctx, 8, -17, 13 + Math.sin(time * 0.008) * 1.5, '#ffe066', '#c98a12');
    },
    trophy(ctx) {
      for (const side of [-1, 1]) oval(ctx, side * 13, -3, 7, 8, null, '#c98a12', 3.5);
      poly(ctx, [-14, -12, 14, -12, 9, 7, -9, 7], '#ffd84d', '#c98a12', 3);
      line(ctx, 0, 7, 0, 17, '#c98a12', 5);
      box(ctx, -11, 17, 22, 8, 3, '#ffd84d', '#c98a12', 3);
    },
  };

  // ---------- 바닥 ----------
  const GROUNDS = {
    grass(ctx) {
      oval(ctx, 80, 153, 70, 9, '#8fdc8a', '#4c9a52', 2.5);
      for (const x of [18, 32, 128, 142]) poly(ctx, [x - 5, 153, x, 141, x + 5, 153], '#6fc873');
    },
    flowerbed(ctx) {
      oval(ctx, 80, 153, 72, 9, '#8fdc8a', '#4c9a52', 2.5);
      [[16, '#ff9fc0'], [34, '#ffd45c'], [126, '#b9a4ff'], [144, '#ff9f80']].forEach(([x, c]) => flower(ctx, x, 148, 5, c, '#fff'));
    },
    cushion(ctx) {
      box(ctx, 12, 144, 136, 16, 8, '#ff9fb6', '#b04a68', 3);
      for (const x of [12, 148]) oval(ctx, x, 156, 5, 5, '#ffe066', '#b04a68', 2);
    },
    cloud(ctx) {
      for (const [x, r] of [[26, 12], [50, 15], [80, 17], [110, 15], [134, 12]]) oval(ctx, x, 153, r, r * 0.65, '#ffffff', '#a9bcdc', 2);
    },
    podium(ctx) {
      box(ctx, 20, 144, 120, 9, 3, '#ffe477', '#b8860b', 2.5);
      box(ctx, 10, 152, 140, 8, 3, '#ffc93c', '#b8860b', 2.5);
    },
  };

  // ---------- 곁에 떠다니는 친구: (0,0) 중심 ----------
  const COMPANIONS = {
    butterfly(ctx, time) {
      const flap = 0.55 + Math.abs(Math.sin(time * 0.012)) * 0.45;
      for (const side of [-1, 1]) oval(ctx, side * 8 * flap, -2, 9 * flap, 11, '#ffb347', '#a85d10', 2.5);
      oval(ctx, 0, 0, 2.5, 10, '#5c3a1c');
    },
    chick(ctx) {
      oval(ctx, 0, 0, 13, 12, '#ffe45c', '#b8930b', 2.5);
      oval(ctx, -4, -3, 2, 2.5, '#3b2b10');
      oval(ctx, 5, -3, 2, 2.5, '#3b2b10');
      poly(ctx, [-3, 2, 4, 2, 0, 7], '#ff9f43');
    },
    bee(ctx, time) {
      const flap = Math.sin(time * 0.03) * 2;
      oval(ctx, -3, -10 - flap, 6, 8, '#e5f6ff', '#6a8fb0', 2, -0.4);
      oval(ctx, 7, -10 + flap, 6, 8, '#e5f6ff', '#6a8fb0', 2, 0.4);
      oval(ctx, 0, 0, 13, 10, '#ffd43b', '#5c4608', 2.5);
      for (const x of [-3, 5]) line(ctx, x, -8, x, 8, '#3b2f0a', 3.5);
      oval(ctx, -8, -1, 2, 2, '#2b2205');
    },
    fish(ctx) {
      poly(ctx, [10, 0, 21, -9, 21, 9], '#ff8a65', '#a3472b', 2.5);
      oval(ctx, 0, 0, 13, 9, '#ff9f80', '#a3472b', 2.5);
      oval(ctx, -6, -2, 2.5, 2.5, '#3b1a10');
    },
    ufo(ctx, time) {
      oval(ctx, 0, -6, 9, 9, '#bff3ff', '#4a7d99', 2.5);
      oval(ctx, 0, 1, 18, 7, '#c9d3e8', '#56648a', 2.5);
      for (let i = -1; i <= 1; i++) oval(ctx, i * 9, 2, 2, 2, Math.sin(time * 0.01 + i * 2) > 0 ? '#ffe066' : '#ff6b8a');
    },
    moon(ctx) {
      ctx.beginPath();
      ctx.arc(0, 0, 13, Math.PI * 0.35, Math.PI * 1.65);
      ctx.quadraticCurveTo(-2, 0, 13 * Math.cos(Math.PI * 0.35), 13 * Math.sin(Math.PI * 0.35));
      paint(ctx, '#ffe477', '#b8930b', 2.5);
      star(ctx, 10, -9, 5, '#fff3a8', '#b8930b', 1.5);
    },
  };

  // ---------- 주변 효과 ----------
  // 몸 주위의 정해진 자리에서 위로 흐른다
  const SPOTS = [[6, 40], [150, 70], [24, 14], [134, 18], [-4, 96], [158, 116]];
  function floating(ctx, time, speed, draw) {
    SPOTS.forEach(([x, y], i) => {
      const phase = (time * speed + i / SPOTS.length) % 1;
      ctx.save();
      ctx.globalAlpha = Math.sin(phase * Math.PI);
      draw(x + Math.sin(phase * TAU + i) * 5, y + 14 - phase * 28, i);
      ctx.restore();
    });
  }
  const FRONT_EFFECTS = {
    sparkles: (ctx, time) => floating(ctx, time, 0.0006, (x, y) => star(ctx, x, y, 6, '#ffe066', '#c98a12', 1.5)),
    bubbles: (ctx, time) => floating(ctx, time, 0.0004, (x, y, i) => oval(ctx, x, y, 5 + (i % 3) * 2, 5 + (i % 3) * 2, 'rgba(200,240,255,0.55)', '#5aa9d6', 1.5)),
    petals: (ctx, time) => floating(ctx, time, 0.0004, (x, y, i) => oval(ctx, x, y, 7, 4, '#ffb7d0', '#d8648f', 1.5, i + time * 0.002)),
    hearts: (ctx, time) => floating(ctx, time, 0.0005, (x, y) => heart(ctx, x, y, 6, '#ff6b8a', '#b02a4c', 1.5)),
    legend: (ctx, time) => floating(ctx, time, 0.0008, (x, y, i) => star(ctx, x, y, 8, ['#ffe066', '#ff9fd0', '#8fe0ff'][i % 3], '#a8760a', 1.5)),
  };

  function aura(ctx, color, alpha) {
    const g = ctx.createRadialGradient(80, 94, 20, 80, 94, 92);
    g.addColorStop(0, `rgba(${color}, ${alpha})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    oval(ctx, 80, 94, 92, 84, g);
  }
  function rainbow(ctx, radius) {
    ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(80, 94, radius - i * 4, Math.PI * 0.9, Math.PI * 2.1);
      paint(ctx, null, c, 4);
    });
  }
  const BACK_EFFECTS = {
    glow: (ctx, time) => aura(ctx, '90, 190, 255', 0.55 + 0.2 * Math.sin(time * 0.004)),
    rainbowRing: (ctx) => rainbow(ctx, 90),
    legend(ctx, time) {
      aura(ctx, '255, 205, 60', 0.65 + 0.2 * Math.sin(time * 0.005));
      ctx.save();
      ctx.translate(80, 90);
      ctx.rotate(time * 0.0004);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        poly(ctx, [-6, -66, 0, -98, 6, -66], 'rgba(255, 225, 110, 0.6)');
      }
      ctx.restore();
    },
  };

  // ---------- 몸 무늬: 캐릭터마다 정해진 자리에 찍는다 ----------
  const MARKS = {
    dots: (ctx, x, y, c) => oval(ctx, x, y, 4.5, 4.5, c),
    stripes(ctx, x, y, c) {
      line(ctx, x - 6, y - 3, x + 6, y - 5, c, 3.5);
      line(ctx, x - 5, y + 5, x + 5, y + 3, c, 3.5);
    },
    diamonds: (ctx, x, y, c) => poly(ctx, [x, y - 7, x + 5, y, x, y + 7, x - 5, y], c),
    flowers: (ctx, x, y) => flower(ctx, x, y, 3.6, '#ffffff', '#ffb02e'),
    hearts: (ctx, x, y) => heart(ctx, x, y, 5.5, '#ff7b9c'),
    stars: (ctx, x, y) => star(ctx, x, y, 7, '#ffe066', '#d89b0c', 1.5),
  };

  window.Accessories = {
    hat(ctx, kind, x, y, time) {
      if (!HATS[kind]) return;
      ctx.save();
      ctx.translate(x, y);
      HATS[kind](ctx, time);
      ctx.restore();
    },
    glasses(ctx, kind, x, y, gap) {
      if (kind) drawGlasses(ctx, kind, x, y, gap);
    },
    neck(ctx, kind, x, y) {
      if (!NECKS[kind]) return;
      ctx.save();
      ctx.translate(x, y);
      NECKS[kind](ctx);
      ctx.restore();
    },
    back(ctx, kind, time) {
      BACKS[kind]?.(ctx, time);
    },
    prop(ctx, kind, time) {
      if (!PROPS[kind]) return;
      ctx.save();
      ctx.translate(152, 112);
      PROPS[kind](ctx, time);
      ctx.restore();
    },
    ground(ctx, kind) {
      GROUNDS[kind]?.(ctx);
    },
    companion(ctx, kind, time) {
      if (!COMPANIONS[kind]) return;
      ctx.save();
      ctx.translate(148 + Math.sin(time * 0.0017) * 8, 34 + Math.sin(time * 0.0031) * 8);
      COMPANIONS[kind](ctx, time);
      ctx.restore();
    },
    backEffect(ctx, kind, time) {
      BACK_EFFECTS[kind]?.(ctx, time);
    },
    frontEffect(ctx, kind, time) {
      FRONT_EFFECTS[kind]?.(ctx, time);
    },
    pattern(ctx, kind, points, color) {
      if (!MARKS[kind]) return;
      for (const [x, y] of points) MARKS[kind](ctx, x, y, color);
    },
  };
})();

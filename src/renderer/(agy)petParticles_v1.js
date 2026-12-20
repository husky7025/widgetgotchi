// (agy) petParticles v1
// 펫 주변 파티클(하트, 토큰, 땀, 먼지, 음표, ZZZ, 반짝임) 생성·갱신·렌더링
(() => {
  function createParticles() {
    const list = [];

    function spawn(type, count, { pos, size, flipX }) {
      for (let i = 0; i < count; i++) {
        const dust = type === 'dust'; // 달릴 때 발 뒤쪽에 생긴다
        const behind = flipX ? 0.85 : 0.15;
        list.push({
          type,
          x: pos.x + size * (dust ? behind : 0.25 + Math.random() * 0.5),
          y: pos.y + size * (dust ? 0.88 : 0.05 + Math.random() * 0.25),
          vx: dust ? (flipX ? 1 : -1) * (25 + Math.random() * 30) : (Math.random() - 0.5) * 35,
          vy:
            type === 'sweat'
              ? 25 + Math.random() * 25
              : dust
              ? -(8 + Math.random() * 12)
              : -(25 + Math.random() * 35),
          life: 1.0,
          decay: 0.7 + Math.random() * 0.5,
          size: 12 + Math.random() * 5,
        });
      }
    }

    function update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= p.decay * dt;
        if (p.life <= 0) list.splice(i, 1);
      }
    }

    function fillDot(ctx, x, y, radius, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    function draw(ctx) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of list) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        if (p.type === 'steam') {
          fillDot(ctx, p.x, p.y, 6, '#ffffff');
          fillDot(ctx, p.x, p.y, 3, '#ff8787');
        } else if (p.type === 'sweat' || p.type === 'water') {
          // 위가 뾰족한 땀방울
          ctx.fillStyle = '#4cc9f0';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 7);
          ctx.quadraticCurveTo(p.x + 6, p.y + 4, p.x, p.y + 4);
          ctx.quadraticCurveTo(p.x - 6, p.y + 4, p.x, p.y - 7);
          ctx.fill();
        } else if (p.type === 'heart') {
          ctx.font = `bold ${Math.round(p.size)}px sans-serif`;
          ctx.fillStyle = '#ff4d6d';
          ctx.fillText('♥', p.x, p.y);
        } else if (p.type === 'token') {
          ctx.font = `bold ${Math.round(p.size)}px sans-serif`;
          ctx.fillStyle = '#f59f00';
          ctx.fillText('⚡', p.x, p.y);
        } else if (p.type === 'dust') {
          fillDot(ctx, p.x, p.y, 5.5, '#ced4da');
        } else if (p.type === 'note') {
          ctx.font = `bold ${Math.round(p.size)}px sans-serif`;
          ctx.fillStyle = '#12b886';
          ctx.fillText('♪', p.x, p.y);
        } else if (p.type === 'zzz') {
          ctx.font = `bold ${Math.round(p.size)}px monospace`;
          ctx.fillStyle = '#4c6ef5';
          ctx.fillText('Z', p.x, p.y);
        } else {
          ctx.font = `bold ${Math.round(p.size)}px sans-serif`;
          ctx.fillStyle = '#ffd43b';
          ctx.fillText('✦', p.x, p.y);
        }
      }
      ctx.restore();
    }

    return { list, spawn, update, draw };
  }

  const api = { createParticles };
  if (typeof window !== 'undefined') window.PetParticles = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

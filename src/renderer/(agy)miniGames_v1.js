// (agy) miniGames v1
// 게임 좌표는 320 × 340, 시간 단위는 초. 렌더링과 분리해 입력과 판정을 재현한다.
(() => {
  const clamp=(n,l,r)=>Math.max(l,Math.min(n,r));
  const base=()=>({score:0,reason:'',time:0});
  function add(s,n){
    s.score+=n;
  }

  function run(random){
    const s={...base(),height:0,vy:0,hearts:3,obstacles:[],distance:0,ready:true};
    function spawn(x){
      s.obstacles.push({x,w:20+random()*10,h:24+random()*21});
    }
    spawn(134); // 출발 점프로 첫 장애물을 넘을 수 있는 거리
    s.input=()=>{if(!s.height){s.ready=false;s.vy=393;}};
    s.step=dt=>{
      if(s.ready)return;
      const speed=Math.min(280,162+s.score*9);
      s.distance+=dt*speed;
      s.vy-=930*dt;
      s.height=Math.max(0,s.height+s.vy*dt);
      for(const a of s.obstacles){
        a.x-=dt*speed;
        if(a.hit||a.passed)continue;
        if(a.x<89 && a.x+a.w>53 && s.height<a.h-4){
          a.hit=true;
          if(--s.hearts===0)s.reason='하트를 모두 썼어요';
        } else if(a.x+a.w<53){
          a.passed=true;
          add(s,1);
        }
      }
      s.obstacles=s.obstacles.filter(o=>o.x>-40);
      if(s.obstacles.at(-1).x<85)spawn(345+random()*55);
    };
    return s;
  }

  const radii=[15,19,24,30,38,47,58];
  function merge(random){
    const next=()=>Math.floor(random()*3);
    const s={...base(),x:160,level:next(),next:next(),balls:[],cool:0,overflow:0,merges:0};
    s.aim=x=>{const r=radii[s.level];s.x=clamp(x,9+r,311-r);};
    s.input=()=>{
      if(s.cool>0)return;
      s.balls.push({x:s.x,y:42,vx:0,vy:24,level:s.level,r:radii[s.level],age:0});
      s.level=s.next;s.next=next();s.aim(s.x);s.cool=.54;
    };
    s.step=dt=>{
      s.cool-=dt;
      for(const b of s.balls){
        b.age+=dt;
        b.vy+=650*dt;b.vx*=.996;
        b.x+=b.vx*dt;b.y+=b.vy*dt;
      }
      for(let pass=0;pass<5;pass++){
        for(let i=0;i<s.balls.length;i++){
          const a=s.balls[i];
          if(a.x<9+a.r||a.x>311-a.r){a.x=clamp(a.x,9+a.r,311-a.r);a.vx*=-.32;}
          if(a.y>331-a.r){a.y=331-a.r;a.vy*=-.16;a.vx*=.93;}
          for(let j=i+1;j<s.balls.length;j++){
            const b=s.balls[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
            if(d>a.r+b.r)continue;
            if(a.level===b.level && a.level===radii.length-1){
              s.balls.splice(j,1);s.balls.splice(i--,1);
              s.merges++;add(s,5);break;
            }
            if(a.level===b.level){
              a.x=(a.x+b.x)/2;a.y=(a.y+b.y)/2;
              a.vx=(a.vx+b.vx)/2;a.vy=-36;a.age=0;
              a.r=radii[++a.level];s.balls.splice(j--,1);
              s.merges++;add(s,1);
              continue;
            }
            const nx=d?dx/d:1,ny=d?dy/d:0,over=a.r+b.r-d;
            const f=b.r*b.r/(a.r*a.r+b.r*b.r);
            const push=Math.max(0,(a.vx-b.vx)*nx+(a.vy-b.vy)*ny)*1.22;
            a.x-=nx*over*f;a.y-=ny*over*f;b.x+=nx*over*(1-f);b.y+=ny*over*(1-f);
            a.vx-=nx*push*f;a.vy-=ny*push*f;b.vx+=nx*push*(1-f);b.vy+=ny*push*(1-f);
          }
        }
      }
      s.overflow=s.balls.some(b=>b.age>.8 && b.y-b.r<74)?s.overflow+dt:0;
      if(!s.reason && s.overflow>.95)s.reason='과일이 선을 넘었어요';

    };
    return s;
  }

  const fishNames=['송사리','붕어','무지개송어','황금잉어'];
  function fish(random){
    const s={...base(),hearts:3,phase:'cast',caught:[],bar:0,target:0,message:'눌러서 낚싯대를 던져요'};
    function resolve(pts){
      add(s,pts);if(!pts)s.hearts--;
      s.lastCatch=pts;
      if(pts)s.caught.push(s.kind);
      s.message=pts?(pts===2?'정확해요! ':'')+fishNames[s.kind]+' +'+pts:'아쉽게 놓쳤어요';
      s.phase='result';s.wait=.85;
      if(!s.hearts)s.reason='낚시 종료 · '+s.caught.length+'마리';
    }
    s.input=()=>{
      if(s.phase==='cast'){
        s.phase='wait';s.wait=.6+random()*1.5;s.kind=Math.floor(random()**1.6*4);
        s.message='찌가 잠길 때까지 기다려요';
      }else if(s.phase==='bite'){
        const d=Math.abs(s.bar-s.target);
        resolve(d<.065?2:d<.17?1:0);
      }else if(s.phase==='wait')resolve(0);
    };
    s.step=dt=>{
      if(s.phase==='cast')return;
      s.wait-=dt;
      if(s.phase==='bite'){
        s.bar=1-Math.abs(1-((4-s.wait)*(.94+s.kind*.16+Math.min(.6,s.score*.025)))%2);
        if(s.wait<=0)resolve(0);
      }else if(s.wait<=0){
        if(s.phase==='wait'){
          s.phase='bite';s.bar=0;s.target=.2+random()*.6;s.wait=4;s.message='입질! 초록 구간에서 한 번 더';
        }else {s.phase='cast';s.message='눌러서 다시 던져요';}
      }
    };
    return s;
  }

  // 각 조각은 왼쪽 위 기준 상대 좌표를 사용한다.
  const pieces=[
    ['1'],['11'],['111'],['1111'],['11111'],['11','11'],['111','010'],
    ['10','11'],['10','10','11'],['110','011'],['111','100','100'],['111','111','111']
  ];
  function block(random){
    const s={...base(),grid:Array(64).fill(0),tray:[],selected:0,col:0,row:0,
      lines:0,combo:0,flash:[],until:0,show:false};
    function piece(){
      const rows=pieces[Math.floor(random()*pieces.length)];
      const cells=[];
      rows.forEach((row,y)=>[...row].forEach((val,x)=>{if(val==='1')cells.push([x,y]);}));
      const turns=Math.floor(random()*4);
      for(let i=0;i<turns;i++){
        const maxY=Math.max(...cells.map(p=>p[1]));
        for(const p of cells)[p[0],p[1]]=[maxY-p[1],p[0]];
      }
      return {cells,w:1+Math.max(...cells.map(p=>p[0])),h:1+Math.max(...cells.map(p=>p[1])),
        color:1+Math.floor(random()*6)};
    }
    const deal=()=>{s.tray=Array.from({length:3},piece);};
    deal();
    s.fits=(p,x,y)=>!!p && x>=0 && y>=0 && x+p.w<=8 && y+p.h<=8 &&
      p.cells.every(([i,j])=>!s.grid[(y+j)*8+x+i]);
    s.playable=p=>!!p && s.grid.some((_,n)=>s.fits(p,n%8,Math.floor(n/8)));
    s.select=i=>{
      if(!s.tray[i])return;
      s.selected=i;s.show=false;
      s.col=clamp(s.col,0,8-s.tray[i].w);s.row=clamp(s.row,0,8-s.tray[i].h);
    };
    s.move=(x,y)=>{
      const p=s.tray[s.selected];
      if(!p)return;
      s.col=clamp(x,0,8-p.w);s.row=clamp(y,0,8-p.h);s.show=true;
    };
    s.aim=(x,y)=>{
      s.show=x>=40&&x<280&&y>=8&&y<248;
      if(s.show)s.move(Math.floor((x-40)/30),Math.floor((y-8)/30));
    };
    s.input=()=>{
      const p=s.tray[s.selected];
      if(!s.fits(p,s.col,s.row))return;
      for(const [x,y] of p.cells)s.grid[(s.row+y)*8+s.col+x]=p.color;
      s.tray[s.selected]=null;
      const cleared=new Set();
      let lines=0;
      for(let k=0;k<8;k++)for(const horizontal of [true,false]){
        const ids=Array.from({length:8},(_,i)=>horizontal?k*8+i:i*8+k);
        if(ids.every(i=>s.grid[i])){lines++;ids.forEach(i=>cleared.add(i));}
      }
      s.flash=[...cleared];s.until=s.time+.28;
      for(const i of cleared)s.grid[i]=0;
      s.lines+=lines;s.combo=lines?s.combo+1:0;
      add(s,1+lines*2+Math.max(0,s.combo-1));
      if(!s.tray.some(Boolean))deal();
      const next=s.tray.findIndex(s.playable);
      s.show=false;
      if(next<0)s.reason='놓을 수 있는 블록이 없어요';
      else s.select(next);
    };
    s.step=()=>{};
    return s;
  }

  // 홀수 행은 반 칸씩 어긋나며 인접한 여섯 칸만 서로 연결된다.
  const cell=(r,k,color)=>({r,k,color,x:20+k*28+(r%2)*14,y:20+r*24.25});
  const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<28.2;
  function flood(all,seeds,match){
    const found=new Set(seeds);
    for(const a of found)for(const b of all)
      if(!found.has(b)&&near(a,b)&&(!match||a.color===b.color))found.add(b);
    return found;
  }
  function bubble(random){
    const s={...base(),balls:[],shot:null,angle:0,round:1,removed:0};
    function refill(){
      for(let r=0;r<Math.min(7,4+s.round);r++)for(let k=0;k<11-r%2;k++)
        s.balls.push(cell(r,k,(Math.floor((k+r%2)/2)+r+s.round-1)%4));
    }
    refill();
    function choose(){
      const choices=[...new Set(s.balls.map(b=>b.color))];
      return choices[Math.floor(random()*choices.length)];
    }
    s.color=choose();s.next=choose();
    s.aim=(x,y)=>{s.angle=clamp(Math.atan2(x-160,Math.max(24,305-y)),-1.19,1.19);};
    s.input=()=>{
      if(s.shot)return;
      s.shot={x:160,y:305,vx:430*Math.sin(s.angle),vy:-430*Math.cos(s.angle),color:s.color};
    };
    function stick(b){
      const candidates=[];
      for(let r=0;r<13;r++)for(let k=0;k<11-r%2;k++){
        const v=cell(r,k,b.color);
        if(s.balls.some(p=>p.r===r&&p.k===k))continue;
        if(!r||s.balls.some(p=>near(p,v)))candidates.push(v);
      }
      const dist=p=>Math.hypot(p.x-b.x,p.y-b.y);
      const v=candidates.sort((a,b)=>dist(a)-dist(b))[0];
      s.shot=null;
      if(!v||dist(v)>41){s.reason='더 놓을 곳이 없어요';return;}
      s.balls.push(v);
      const group=flood(s.balls,[v],true);
      if(group.size>=3){
        const n=s.balls.length;
        const rest=s.balls.filter(p=>!group.has(p));
        s.balls=[...flood(rest,rest.filter(p=>!p.r),false)];
        s.removed+=n-s.balls.length;
        add(s,2);
        if(!s.balls.length){s.round++;refill();}
      }
      if(!s.reason&&s.balls.some(p=>p.r>=10))s.reason='버블이 선에 닿았어요';

      if(!s.reason){s.color=s.balls.some(p=>p.color===s.next)?s.next:choose();s.next=choose();}
    }
    s.step=dt=>{
      const b=s.shot;
      if(!b)return;
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      if(b.x<14||b.x>306){b.x=clamp(b.x,14,306);b.vx*=-1;}
      if(b.y<=20||s.balls.some(a=>Math.hypot(a.x-b.x,a.y-b.y)<27.8))stick(b);
    };
    return s;
  }

  function create(id,random=Math.random){
    const game={run,merge,fish,block,bubble}[id](random);
    const step=game.step, input=game.input;
    game.step=dt=>{if(!game.reason){game.time+=dt;step(dt);}};
    game.input=(...args)=>{if(!game.reason)input(...args);};
    return game;
  }
  const api={create,radii,fishNames};
  if(typeof module!=='undefined')module.exports=api;
  if(typeof window!=='undefined')window.MiniGames=api;
})();
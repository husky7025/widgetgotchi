// (agy) costumes v1
// 160×160 펫의 몸통과 머리에 맞춰 그린다.
(() => {
  // 의상 실루엣. tee 가 기본이고 나머지는 같은 무늬 코드를 다른 모양 안에 그린다.
  const SHAPES = {
    tee: 'M-36 -13 Q0 -6 36 -13 L47 3 L35 10 L30 7 L32 15 Q0 22 -32 15 L-30 7 L-35 10 L-47 3 Z',
    dress: 'M-34 -13 Q0 -6 34 -13 L44 2 L33 8 L30 0 Q38 14 46 24 Q0 31 -46 24 Q-38 14 -30 0 L-33 8 L-44 2 Z',
    robe: 'M-36 -13 Q0 -6 36 -13 L56 12 L44 20 L32 4 L34 21 Q0 28 -34 21 L-32 4 L-44 20 L-56 12 Z',
    overalls: 'M-31 -13 Q0 -6 31 -13 L33 19 Q0 25 -33 19 Z',
    jumpsuit: 'M-36 -13 Q0 -6 36 -13 L47 3 L35 10 L30 7 L32 14 L28 27 L7 27 L0 17 L-7 27 L-28 27 L-32 14 L-30 7 L-35 10 L-47 3 Z',
  };
  const SILHOUETTES = ['tee', 'dress', 'robe', 'overalls', 'cape', 'jumpsuit'];

  // 망토는 몸 뒤에 먼저 그린다. 앞쪽에는 기본 셔츠 위에 목깃과 문양이 나온다.
  function drawBack(c, item, x, y, scale=1, time=0) {
    if (!item || item.silhouette !== 'cape') return;
    const ink='#493345';
    c.save();
    c.translate(x,y);
    c.scale(scale,scale);
    c.lineJoin='round';
    const sway=Math.sin(time*.004)*3;
    const p=new Path2D('M-30 -14 Q0 -22 30 -14 L'+(52+sway)+' 28 Q0 38 '+(-52-sway)+' 28 Z');
    c.fillStyle=item.base;c.fill(p);
    c.strokeStyle=ink;c.lineWidth=3;c.stroke(p);
    c.strokeStyle=item.trim;c.lineWidth=3;
    c.beginPath();c.moveTo(-48-sway,26);c.quadraticCurveTo(0,35,48+sway,26);c.stroke();
    c.restore();
  }

  function draw(c, item, x, y, scale=1, time=0) {
    if (!item) return;
    const {id,base:b,trim:t,slot}=item;
    const ink='#493345', white='#fffaf0';
    c.save();
    c.translate(x,y);
    c.scale(scale,scale);
    c.lineJoin='round';
    c.lineCap='round';
    function paint(color,edge=ink,width=3) {
      if(color){c.fillStyle=color;c.fill();}
      if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
    }
    function path(d,color,edge=ink,width=3) {
      const p = new Path2D(d);
      if(color){c.fillStyle=color;c.fill(p);}
      if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p);}
    }
    function dot(x,y,r,col,edge=null) {
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);paint(col,edge,2);
    }
    if(slot==='coat') {
      const shirt=SHAPES[item.silhouette]||SHAPES.tee;
      if(item.silhouette==='overalls') { path(SHAPES.tee,t); path('M-22 -13 V-2 M22 -13 V-2',null,ink,2); }
      path(shirt,b);
      c.save(); c.clip(new Path2D(shirt));
      switch(id){
        case 'rugby': case 'bee':
          for(const k of [-8,4,16]) path('M-48 '+k+' q48 6 96 0',null,t,id==='bee'?6:4);
          if(id==='rugby') path('M-14 -13 L0 -1 L14 -13',null,white,5);
          break;
        case 'sailor': case 'tux':
          path('M-25 -12 L0 13 L25 -12 Z',t);
          if(id==='sailor') path('M-31 -10 L-3 3 L-12 16 L0 11 L11 16 L3 3 L31 -10', '#ff6c68',ink,2);
          else path('M-12 -7 L12 3 L12 -7 L-12 3Z','#dd496c',ink,2);
          break;
        case 'berry': case 'denim':
          path('M-45 -15 H45 V12 H-45Z',t,null);
          path('M-25 -15 H-16 V-4 H16 V-15 H25 V20 H-25Z',b,ink,2);
          for(const side of [-1,1]) dot(20*side,0,2.5,'#ffdc65',ink);
          if(id==='berry')path('M0 3 C-10 -4 -13 7 0 13 C13 7 10 -4 0 3',white,null);
          else path('M-10 2 H10 V10 L0 14 L-10 10Z',null,t,2);
          break;
        case 'hanbok':
          path('M-48 -15 H48 V3 H-48Z',t);
          path('M-18 -11 L6 4 L17 -12 M6 4 L-9 18',null,white,5);
          path('M6 4 L22 -1 L20 6 L6 4 L12 19',null,'#c83d70',4);
          break;
        case 'rain': case 'chef': case 'forest':
          path('M-29 -13 L-11 0 L0 -10 L12 0 L29 -13',t,ink,2);
          if(id==='forest')path('M-27 5 H-9 V13 H-27Z M9 5 H27 V13 H9Z',t,ink,2);
          for(const k of [3,11]) for(const i of id==='chef'?[-6,6]:[0]) dot(i,k,2.5,id==='chef'?t:white,ink);
          break;
        case 'wizard':
          path('M-30 -12 L0 16 L30 -12',null,t,4);
          for(const i of [-23,0,23]) path('M'+i+' -4 l3 6 6 2 -6 2 -3 6 -3 -6 -6 -2 6 -2Z',t,null);
          break;
        case 'space':
          path('M-27 -14 Q0 3 27 -14 M-22 2 H-13 M14 2 H24',null,t,5);
          path('M-12 -2 H12 V13 H-12Z',t);
          dot(-5,5,3,'#ff846e'); dot(5,5,3,'#9affe7');
          break;
        case 'hoodheart':
          path('M-28 -13 Q0 0 28 -13 L22 -4 Q0 8 -22 -4Z',t);
          path('M0 13 C-10 5 -9 -4 0 1 C9 -4 10 5 0 13Z',t,null);
          break;
        case 'tracksuit':
          path('M-35 -10 V17 M35 -10 V17',null,t,6);
          path('M0 -9 V18',null,t,3); dot(0,-8,2.5,t);
          break;
        case 'labcoat':
          path('M-27 -13 L-4 16 M27 -13 L4 16',null,t,4);
          path('M-24 3 H-12 V13 H-24Z',null,t,2); path('M-20 3 V-1',null,'#e8563f',3);
          dot(0,1,2,t); dot(0,9,2,t);
          break;
        case 'stagejacket':
          path('M-27 -13 L-3 16 M27 -13 L3 16',null,t,5);
          for(const [x,y] of [[-34,0],[-20,9],[20,9],[34,0],[0,-6]]) path('M'+x+' '+(y-4)+' l1.5 3 3 .5 -2.3 2 .7 3.2 -2.9 -1.7 -2.9 1.7 .7 -3.2 -2.3 -2 3 -.5Z',t,null);
          break;
        case 'poncho':
          ['#ff7b7b','#ffd25a','#7bdc8a','#7cd6ff','#b58bfa'].forEach((col,i)=>path('M-48 '+(-12+i*7)+' q48 6 96 0',null,col,6));
          break;
        case 'pajama':
          for(const [x,y] of [[-26,0],[-8,9],[14,-2],[28,8],[2,-8]]) { dot(x,y,3,t,null); dot(x+1.5,y-1,2.2,b,null); }
          path('M-14 -12 L0 -2 L14 -12',null,t,3);
          break;
        case 'herocape':
          path('M-30 -13 Q0 -2 30 -13',null,t,6);
          path('M0 -6 l5 9 10 1.5 -7.5 6.5 2.2 10 -9.7 -5.5 -9.7 5.5 2.2 -10 -7.5 -6.5 10 -1.5Z',t,ink,2);
          path('M-8 4 L2 -2 L0 5 L8 5 L-2 14 L0 7 Z',b,null);
      }
      c.restore();path(shirt,null);
    } else if(slot==='cap') {
      if(id==='beret'){
        c.rotate(-.19);path('M-38 4 C-58 -24 15 -35 38 -8 Q49 8 29 9 H-29Z',b);
        path('M-28 8 H28 M-5 -22 L1 -30',null,ink,5);dot(22,-6,5,t);
      } else if(id==='baker'){
        path('M-29 9 V-7 C-53 -14 -39 -40 -18 -33 C-12 -54 16 -50 20 -33 C43 -40 51 -14 29 -7 V9Z',b);
        path('M-25 1 H25 M-11 -10 V-21 M11 -10 V-21',null,t,4);
      } else if(id==='frog'){
        path('M-38 7 Q-34 -34 0 -29 Q34 -34 38 7Z',b);
        for(const side of [-1,1]) {dot(side*19,-22,12,t,ink);dot(side*19,-22,5,ink);}
        path('M-7 -9 Q0 -2 7 -9',null);
      } else if(id==='rabbit'){
        for(const side of [-1,1]){
          c.save(); c.scale(side,1);
          path('M5 1 C3 -64 44 -57 23 4Z',b);path('M13 -5 L21 -30',null,t,7);
          c.restore();
        }
        path('M-30 7 Q0 -7 30 7',null,b,7);
      } else if(id==='mage'){
        path('M-39 2 L-23 -6 Q-18 -40 17 -46 L9 -30 L26 -5 L43 5 Q2 16 -39 2Z',b);
        path('M-23 -6 Q0 2 24 -6',null,t,6);dot(1,-21,8,t);dot(5,-24,7,b);
      } else if(id==='headband'){
        path('M-34 6 Q0 -9 34 6',null,ink,12);path('M-34 6 Q0 -9 34 6',null,b,8);
        path('M0 -8 l3 6 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1Z',t,ink,2);
      } else if(id==='gradcap'){
        path('M-22 -8 V6 Q0 16 22 6 V-8Z',b);
        path('M-44 -14 L0 -30 L44 -14 L0 2Z',b);
        path('M30 -13 V8',null,t,3);dot(30,10,4,t,ink);dot(0,-14,3,t);
      } else if(id==='explorer'){
        path('M-52 6 Q0 -4 52 6 Q0 14 -52 6Z',b);
        path('M-30 4 Q-30 -30 0 -32 Q30 -30 30 4Z',b);
        path('M-30 0 Q0 7 30 0 V-8 Q0 -1 -30 -8Z',t);
        dot(22,-4,4,'#ffe066',ink);
      } else if(id==='showhat'){
        path('M-40 8 Q0 -4 40 8 Q0 18 -40 8Z',b);
        path('M-23 4 V-36 Q0 -42 23 -36 V4 Q0 10 -23 4Z',b);
        path('M-23 -8 Q0 -2 23 -8 V-16 Q0 -10 -23 -16Z',t);
        path('M16 -14 l2 5 5 .5 -4 3.5 1.4 5 -4.4 -3 -4.4 3 1.4 -5 -4 -3.5 5 -.5Z','#ffe066',null);
      } else if(id==='guardian'){
        path('M-30 6 L-34 -22 L-16 -8 L0 -30 L16 -8 L34 -22 L30 6 Q0 14 -30 6Z',b);
        path('M-30 6 Q0 14 30 6',null,t,5);
        for(const [x,y,col] of [[-34,-22,'#ff6f91'],[0,-30,'#7cd6ff'],[34,-22,'#ff6f91']]) dot(x,y,5,col,ink);
        dot(0,-2,4.5,'#b58bfa',ink);
        path('M-14 -40 Q0 -50 14 -40',null,t,3);
      } else if(id==='beanie'){
        path('M-36 8 Q-35 -32 0 -34 Q35 -32 36 8Z',b);
        path('M-37 0 H37 V12 H-37Z',t);
        for(const x of [-26,-13,0,13,26]) path('M'+x+' 0 V12',null,ink,1.5);
        dot(0,-38,9,t,ink);
      } else {
        path('M0 1 V-24',null,ink,4);dot(0,-25,14,b,ink);
        c.rotate(-.27);path('M-15 -30 C-39 -24 -26 -14 9 -17 Q34 -19 12 -27',null,t,5);
      }
    } else {
      c.translate(0,Math.sin(time*.004)*4);
      c.rotate(Math.sin(time*.003)*.13);
      if(id==='heart')path('M0 17 C-36 -4 -12 -28 0 -12 C12 -28 36 -4 0 17Z',b);
      if(id==='cookie'){dot(0,0,19,b,ink);for(const [x,y] of [[-8,-5],[5,-9],[9,4],[-5,9],[0,0]])dot(x,y,3,t);}
      if(id==='clover'){path('M0 0 Q-1 14 10 21',null,ink);for(const s of [-1,1])for(const i of [-1,1])dot(9*s,9*i,10,b,ink);dot(0,0,5,t);}
      if(id==='music'){path('M-10 9 V-12 L12 -18 V5 M-10 -5 L12 -11',null,b,6);dot(-15,10,8,b,ink);dot(7,6,8,b,ink);}
      if(id==='moon')path('M8 -20 C-32 -16 -18 33 16 13 C-5 12 -8 -10 8 -20Z',b);
      if(id==='ribbon'){path('M-3 5 L-14 24 M3 5 L14 24',null,b,7);path('M0 0 C-26 -20 -26 20 0 0 C26 -20 26 20 0 0',b);dot(0,0,5,t,ink);}
      if(id==='mic'){path('M-3 8 L-14 28',null,ink,6);path('M-3 8 L-14 28',null,'#6d6d7a',3);dot(2,-6,13,b,ink);path('M-8 -9 H12 M-9 -3 H13',null,t,2);}
      if(id==='flag'){path('M-14 24 V-24',null,ink,4);path('M-14 -24 H20 V0 H-14Z',t,ink,2);for(const [x,y] of [[-14,-24],[3,-24],[-6,-12],[11,-12]]) path('M'+x+' '+y+' h8.5 v12 h-8.5Z',ink,null);}
      if(id==='melon'){path('M-22 -6 H22 Q18 22 0 22 Q-18 22 -22 -6Z',t,ink,3);path('M-22 -6 Q-18 22 0 22 Q18 22 22 -6',null,b,6);for(const [x,y] of [[-9,3],[0,9],[9,3]]) dot(x,y,2,ink);}
      if(id==='puffer'){for(const a of [0,1,2,3,4,5,6,7]) path('M'+Math.cos(a*.785)*15+' '+Math.sin(a*.785)*15+' L'+Math.cos(a*.785)*23+' '+Math.sin(a*.785)*23,null,ink,3);dot(0,0,17,b,ink);dot(0,5,10,t);dot(-6,-4,3.5,white,ink);dot(-6,-4,1.5,ink);path('M4 6 Q9 9 12 5',null,ink,2);path('M17 0 L27 -7 L27 7Z',b,ink,2);}
      if(id==='cube'){path('M-17 -7 L0 -16 L17 -7 L0 2Z',t);path('M-17 -7 V11 L0 20 V2Z',b);path('M17 -7 V11 L0 20 V2Z','#2f60b8');path('M0 2 V20 M-17 -7 L0 2 L17 -7',null,ink,2);}
      if(id==='bubbles'){for(const [x,y,r] of [[-6,8,14],[14,-10,8],[-17,-14,6]]){dot(x,y,r,'rgba(143,217,245,.55)',b);dot(x-r*.32,y-r*.35,r*.22,white);}}
      if(id==='heartballoon'){path('M-2 12 Q6 22 -3 34',null,ink,2);path('M0 12 C-34 -10 -12 -34 0 -18 C12 -34 34 -10 0 12Z',b);path('M-12 -12 Q-8 -19 -2 -16',null,t,3);}
      if(id==='atom'){for(const a of [0,1,2]){c.save();c.rotate(a*1.047);c.beginPath();c.ellipse(0,0,22,8,0,0,Math.PI*2);c.strokeStyle=b;c.lineWidth=3;c.stroke();dot(22,0,3.5,t,ink);c.restore();}dot(0,0,6,t,ink);}
      if(id==='gem'){path('M-21 -5 L-12 -16 H12 L21 -5 L0 18Z',b);path('M-17 -5 H17 M0 13 L-7 -6 L0 -14 L7 -6Z',null,t,3);}
    }
    c.restore();
  }
  const api = {draw,drawBack,SILHOUETTES,SHAPES};
  if (typeof window !== 'undefined') window.Costumes = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
// (agy) gameArt v1
(() => {
  const ink='#302638', milk='#fff8e6';
  const fruit=['🍒','🍓','🍊','🍎','🍐','🍇','🍉'];
  const skins=['#f49091','#ffa9ad','#ffbd69','#ff8d72','#b5e56d','#c899fa','#69ddac'];
  const colors=['#f76c85','#69c8fa','#ffd459','#70deb0'];
  function draw(c,id,s,pet){
    const t=s.time;
    function paint(fill,line,width=2){
      if(fill){c.fillStyle=fill;c.fill();}
      if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke();}
    }
    function rect(x,y,w,h,r,color,line){
      c.beginPath();c.roundRect(x,y,w,h,r);paint(color,line);
    }
    function oval(x,y,w,h,color,line){
      c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);paint(color,line);
    }
    function line(x,y,X,Y,color,width=2){
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);paint(null,color,width);
    }
    function text(label,x,y,size=12,color=ink){
      c.fillStyle=color;c.font='bold '+size+'px "Malgun Gothic","Segoe UI Emoji",sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillText(label,x,y);
    }
    function sky(a,b){
      const g=c.createLinearGradient(0,0,0,340);g.addColorStop(0,a);g.addColorStop(1,b);
      c.fillStyle=g;c.fillRect(0,0,320,340);
    }
    function cloud(x,y){
      oval(x,y,27,7,'#fffdf2');oval(x-8,y-4,11,9,'#fffdf2');oval(x+6,y-5,13,12,'#fffdf2');
    }
    function dash(y){
      c.setLineDash([5,5]);line(8,y,312,y,'#db5860',1.7);c.setLineDash([]);
    }
    function bead(x,y,k,r=13){
      oval(x,y,r,r,colors[k],ink);
      oval(x-r*.34,y-r*.41,r*.25,r*.16,'#ffffffce');
      text(['♥','◆','★','✚'][k],x+1,y+2,r*.85,'#392643c4');
    }
    function piece(x,y,r,k){
      oval(x,y,r,r,skins[k],ink);
      text(fruit[k],x,y+1,r*1.35);
    }
    c.save();c.lineCap='round';
    if(id==='run'||id==='fish'){
      sky('#8bd9fb','#ffefce');
      oval(256,51,24,24,'#ffe487');
      for(let i=0;i<3;i++)cloud(((i*149+60-(s.distance||t*30)*.16)%450+450)%450-46,48+i*32);
      const h=id==='run'?239:155;
      for(let i=-1;i<5;i++){
        const x=i*124-((s.distance||0)*.35%124);
        oval(x,h+10,103,88+16*Math.sin(i*12.7),'#8cd5b0');
        oval(x+63,h+16,108,59,'#5eb49b');
      }
    }
    if(id==='run'){
      for(let i=0;i<7;i++){
        const x=i*69-s.distance*.6%69;
        rect(x-3,208,7,61,2,'#886245');
        oval(x,203,19,35,'#408866');oval(x-4,196,13,25,'#7cc366');
      }
      rect(0,259,320,90,0,'#da9868');rect(0,259,320,17,0,'#a6db56','#5a493d');
      for(let i=0;i<13;i++){
        const x=i*30-s.distance%30;
        rect(x,282,15,5,2,'#efb97b');rect(x-13,308,11,5,2,'#b77750');
      }
      for(const a of s.obstacles){
        c.save();c.globalAlpha=a.hit?.36:1;
        rect(a.x,259-a.h,a.w,a.h,4,'#f28242',ink);
        rect(a.x+1,268-a.h,a.w-2,7,0,milk);
        rect(a.x-3,253,a.w+6,6,2,'#b04b32',ink);c.restore();
      }
      oval(70,261,24-s.height*.11,4,'#3b293e42');
      pet(c,70,261-s.height,72,s.ready?'idle':s.height?'happy':'work',t);
      text('♥'.repeat(s.hearts),43,24,20,'#c63558');
      text(Math.floor(s.distance/10)+' m',270,24,14);
      if(s.ready){rect(57,96,206,38,12,milk,ink);text('클릭 또는 스페이스로 출발',160,115,14);}
    }else if(id==='merge'){
      sky('#ffe7b7','#fff9e3');
      for(let x=0;x<320;x+=20)rect(x,0,10,340,0,'#ffffff38');
      rect(0,70,9,270,3,'#ba7141');rect(311,70,9,270,3,'#ba7141');
      rect(0,331,320,9,2,'#ba7141');
      dash(74);
      if(s.overflow)rect(8,70,304*s.overflow,4,2,'#e74657');
      if(s.cool<=0){
        c.setLineDash([3,6]);line(s.x,50,s.x,326,'#98604088');c.setLineDash([]);
        piece(s.x,42,window.MiniGames.radii[s.level],s.level);
      }
      for(const a of s.balls)piece(a.x,a.y,a.r,a.level);
      text('합성 '+s.merges+'회',45,12);
      text('다음 '+fruit[s.next],275,12);
    }else if(id==='fish'){
      const g=c.createLinearGradient(0,154,0,340);g.addColorStop(0,'#43bec7');g.addColorStop(1,'#126386');
      rect(0,154,320,186,0,g);
      for(let i=0;i<19;i++){
        const x=(i*71+t*16)%360-25;
        line(x,161+i*7,x+15+i%3*5,161+i*7,'#c4ffff68',2);
      }
      for(let i=0;i<3;i++){
        const x=350-(t*(19+i*8)+i*119)%390,y=211+i*26+Math.sin(t*3+i)*4;
        oval(x,y,17,8,'#06436f80');oval(x+18,y,4,9,'#06436f80');
        oval(x-9,y-2,2,2,'#d8fffa');
      }
      for(let i=0;i<4;i++)rect(i*31,155,30,15,3,'#d79859',ink);
      rect(14,170,11,34,2,'#a65e38',ink);rect(100,170,11,34,2,'#a65e38',ink);
      pet(c,58,157,88,s.phase==='result'?'happy':'idle',t);
      line(70,137,163,63,ink,5);line(70,137,163,63,'#eeae50',2);
      const y=s.phase==='bite'?197+Math.sin(t*18)*4:s.phase==='wait'?172+Math.cos(t*4)*3:98;
      line(163,63,208,y,'#364859',1.5);oval(208,y,7,11,'#ff6857',ink);rect(201,y-2,14,4,0,milk);
      if(s.phase==='result'&&s.lastCatch){
        const col=['#b2d3da','#f49759','#d998f3','#ffcf44'][s.kind];
        c.save();c.translate(208,124);c.rotate(Math.sin(t*18)*.24);
        oval(0,17,9,7,col,ink);oval(0,0,11,17,col,ink);
        oval(-4,-7,3,3,milk);oval(-4,-7,1.6,1.6,ink);
        line(-6,4,5,6,milk,2);c.restore();
      }
      if(s.phase==='bite'){
        text('!',208,152,27,'#fff');rect(20,287,280,26,9,'#17445f',ink);
        rect(20+280*(s.target-.17),288,95,24,6,'#73ea9e');
        rect(20+280*(s.target-.065),288,36,24,4,'#ffdb63');
        rect(17+280*s.bar,281,6,38,3,milk,ink);
      }
      rect(13,10,294,32,10,milk,ink);text(s.message,160,26,13);
      text('♥'.repeat(s.hearts),70,325,15,'#ffb9c7');text('잡은 물고기 '+s.caught.length+'마리',243,325,13,milk);
    }else if(id==='block'){
      sky('#18283f','#273850');
      const palette=['#384960','#56d2ae','#ffbc53','#fd7f91','#8399fc','#bc8ced','#4cc9ed'];
      function tile(x,y,u,col){
        rect(x+1,y+1,u-2,u-2,u*.15,palette[col],null);
        if(!col)return;
        rect(x+3,y+2,u-6,Math.max(2,u*.12),2,'#ffffff68');
        rect(x+3,y+u*.73,u-6,u*.16,2,'#14214d38');
      }
      rect(36,4,248,248,8,'#101b2d');
      s.grid.forEach((v,i)=>tile(40+(i%8)*30,8+Math.floor(i/8)*30,30,v));
      const piece=s.tray[s.selected];
      if(s.show&&piece){
        const valid=s.fits(piece,s.col,s.row);
        for(const [dx,dy] of piece.cells){
          const x=40+(s.col+dx)*30,y=8+(s.row+dy)*30;
          c.save();c.globalAlpha=.72;
          tile(x,y,30,valid?piece.color:3);c.restore();
          rect(x+2,y+2,26,26,4,null,valid?'#fff':'#fc6475');
          if(!valid)text('×',x+15,y+15,18,milk);
        }
      }
      if(s.until>s.time){
        c.save();c.globalAlpha=Math.min(1,(s.until-s.time)*4);
        for(const n of s.flash)rect(41+(n%8)*30,9+Math.floor(n/8)*30,28,28,4,'#ffec9c');
        c.restore();
      }
      text('줄',18,86,11,'#c2cfe6');text(s.lines,18,103,13,milk);
      if(s.combo>1){text('연속',301,86,11,'#ffdf83');text(s.combo,301,103,14,'#ffdf83');}
      for(let i=0;i<3;i++){
        const x=6+i*104,p=s.tray[i],selected=i===s.selected;
        rect(x,261,100,72,9,selected?'#495e77':'#18283f',selected?'#ffdf83':'#435470');
        text(i+1,x+11,272,10,selected?'#ffdf83':'#b7cadb');
        if(!p){text('✓',x+50,297,18,'#68c9ab');continue;}
        const size=Math.min(20,77/p.w,60/p.h);
        c.save();if(!s.playable(p))c.globalAlpha=.36;
        for(const [dx,dy] of p.cells)tile(x+50+(dx-p.w/2)*size,297+(dy-p.h/2)*size,size,p.color);
        c.restore();
      }
    }else{
      sky('#353466','#77548c');
      for(let i=0;i<37;i++)oval(i*41%320,i*79%340,1.2,1.2,'#ffffff66');
      dash(249);
      if(!s.shot){
        let x=160,y=305,dx=Math.sin(s.angle)*10,dy=-Math.cos(s.angle)*10;
        for(let i=0;i<42;i++){
          if(x+dx<14||x+dx>306)dx=-dx;
          x+=dx;y+=dy;
          if(y<=19||s.balls.some(b=>Math.hypot(b.x-x,b.y-y)<26))break;
          oval(x,y,2,2,'#fff9');
        }
      }
      for(const b of s.balls)bead(b.x,b.y,b.color);
      if(s.shot)bead(s.shot.x,s.shot.y,s.shot.color);
      oval(160,305,24,24,'#f5e7cd',ink);
      if(!s.shot)bead(160,305,s.color,15);
      text('다음',36,305,12,milk);bead(74,305,s.next,12);
      text(s.round+'단계',264,305,13,milk);
    }
    c.restore();
  }
  window.GameArt={draw};
})();
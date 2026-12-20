// (agy) collection v1
(() => {
  // 키는 저장 파일과 호환되도록 유지한다.
  const slots = {coat:'의상',cap:'모자',charm:'소품'};
  const items = [
    ['coat','sailor','⚓','마린 세일러',0,'#29578b','#faf6dc'],
    ['coat','berry','🍓','딸기 멜빵',0,'#e75673','#ffe7ce'],
    ['coat','rugby','🏉','민트 럭비티',4,'#238d85','#f7ffd9'],
    ['coat','bee','🐝','꿀벌 니트',5,'#ffcc40','#533f42'],
    ['coat','rain','☔','레몬 우비',6,'#ffcb36','#fff1a4'],
    ['coat','denim','🧵','데님 오버롤',6,'#4876b2','#eef4ff'],
    ['coat','chef','🥐','파티시에',8,'#fff6e7','#b84645'],
    ['coat','hanbok','🌸','봄빛 한복',8,'#ec81a0','#b4eedb'],
    ['coat','forest','🌿','숲속 탐험가',9,'#638254','#ffce70'],
    ['coat','tux','🎩','달밤 턱시도',10,'#33344f','#ffffff'],
    ['coat','wizard','🔮','별자리 로브',12,'#644998','#ffe982'],
    ['coat','space','🚀','은하 우주복',14,'#d2efff','#356491'],
    ['cap','beret','🎨','화가 베레모',0,'#e65c63','#ffc64a'],
    ['cap','baker','🥖','셰프 모자',5,'#fffdf6','#ffc9aa'],
    ['cap','frog','🐸','개구리 모자',6,'#89ce68','#d6f688'],
    ['cap','rabbit','🐰','토끼 귀',8,'#fff3e8','#ff98ad'],
    ['cap','mage','🌙','초승달 마법모',10,'#63489b','#ffdc60'],
    ['cap','planet','🪐','행성 안테나',12,'#b58bfa','#fbd472'],
    ['charm','heart','💗','두근두근 하트',0,'#ff6889','#ffe3ec'],
    ['charm','cookie','🍪','초코 쿠키',4,'#edb362','#804425'],
    ['charm','clover','🍀','행운 클로버',5,'#53c777','#fcf899'],
    ['charm','music','🎵','춤추는 음표',6,'#649ced','#aee9ff'],
    ['charm','moon','🌙','졸린 달',8,'#ffcf54','#fffbce'],
    ['charm','gem','💎','얼음 보석',10,'#6ee8ef','#ebffff']
  ].map(([slot,id,icon,name,price,base,trim])=>({slot,id,icon,name,price,base,trim}));
  // v1.10.0 신규: 코인이 아니라 조건을 채우면 받는다(reward). 두 가지는 코인으로 산다.
  const stat=(key,at,label)=>({stat:key,at,text:label+' '+at});
  const rewards = [
    ['charm','ribbon','🎀','우정 리본',stat('bond',50,'친밀도'),'#ff7fa8','#ffe3ee'],
    ['cap','headband','🏅','스포츠 헤어밴드',stat('health',50,'건강'),'#2fa77a','#ffffff'],
    ['cap','gradcap','🎓','학사모',stat('smart',50,'지능'),'#2f3a5c','#ffcf4d'],
    ['charm','mic','🎤','무대 마이크',stat('talent',50,'재주'),'#8b5fd6','#ffdc7a'],
    ['coat','hoodheart','💗','하트 후드',{persona:'bond',text:'애교쟁이가 되기'},'#ff8fb0','#ffffff'],
    ['coat','tracksuit','🏃','트레이닝복',{persona:'health',text:'튼튼이가 되기'},'#2f8bd0','#ffffff'],
    ['coat','labcoat','🔬','연구 가운',{persona:'smart',text:'학자가 되기'},'#f4f7ff','#5aa9e6'],
    ['coat','stagejacket','🎭','무대 재킷',{persona:'talent',text:'장난꾸러기가 되기'},'#6a2f9c','#ffd45a'],
    ['coat','poncho','🌈','오색 판초',{persona:'all',text:'만능이가 되기'},'#ff8f6b','#7cd6ff'],
    ['charm','flag','🏁','결승 깃발',{game:'run',at:12,text:'달리기 12점'},'#e8493f','#ffffff'],
    ['charm','melon','🍉','수박 조각',{game:'merge',at:12,text:'과일 합치기 12점'},'#59b95a','#ff6f7d'],
    ['charm','puffer','🐡','꼬마 복어',{game:'fish',at:12,text:'낚시 12점'},'#ffbb4d','#fff0c4'],
    ['charm','cube','🧩','블록 큐브',{game:'block',at:12,text:'블록 퍼즐 12점'},'#4f8be8','#bcd8ff'],
    ['charm','bubbles','🫧','비눗방울',{game:'bubble',at:12,text:'버블 슈터 12점'},'#8fd9f5','#ffffff'],
    // v2.0.0 전설: 엔딩을 처음 보면 영구히 받는다
    ['charm','heartballoon','💞','단짝 풍선',{ending:'bond',text:'엔딩 평생 단짝'},'#ff6f91','#ffd1dc'],
    ['cap','explorer','🏔️','모험가 모자',{ending:'health',text:'엔딩 씩씩한 모험가'},'#7a5a37','#9ad66b'],
    ['charm','atom','⚛️','원자 모형',{ending:'smart',text:'엔딩 AI 연구원'},'#4f8be8','#ffe066'],
    ['cap','showhat','🎩','무대 모자',{ending:'talent',text:'엔딩 무대 위 스타'},'#2b2b3a','#ff4f81'],
    ['coat','herocape','🦸','히어로 망토',{ending:'all',text:'엔딩 만능 히어로'},'#d9363e','#ffd23f'],
    ['cap','guardian','👑','수호신 관',{ending:'legend',text:'엔딩 전설의 수호신'},'#ffd23f','#fff4b0'],
  ].map(([slot,id,icon,name,reward,base,trim])=>({slot,id,icon,name,price:0,reward,base,trim}));
  items.push(...rewards,
    {slot:'coat',id:'pajama',icon:'🌙',name:'별빛 잠옷',price:12,base:'#9aa8ff',trim:'#fff3a8'},
    {slot:'cap',id:'beanie',icon:'🧶',name:'털 비니',price:10,base:'#ee6b6b',trim:'#ffffff'});
  // v2.1.0 의상 실루엣. 적지 않은 의상은 기본 tee 다.
  const SILHOUETTES=['tee','dress','robe','overalls','cape','jumpsuit'];
  const SILHOUETTE_OF={hanbok:'dress',pajama:'dress',wizard:'robe',labcoat:'robe',rain:'robe',forest:'overalls',chef:'overalls',space:'jumpsuit',tracksuit:'jumpsuit',herocape:'cape'};
  for(const it of items) if(it.slot==='coat') it.silhouette=SILHOUETTE_OF[it.id]||'tee';
  const PRESET_SLOTS = 5;
  // 조건을 채웠는지: ctx = {stats, personality, scores}
  const earned = (it,ctx={}) => {
    const r=it.reward;
    if(!r) return false;
    if(r.stat) return (ctx.stats?.[r.stat]||0)>=r.at;
    if(r.persona) return ctx.personality===r.persona;
    if(r.game) return (ctx.scores?.[r.game]||0)>=r.at;
    if(r.ending) return !!ctx.endings?.includes(r.ending);
    return false;
  };
  const rewardIds = ctx => items.filter(i=>earned(i,ctx)).map(i=>i.id);
  const games = {run:'장애물 달리기',merge:'과일 합치기',fish:'낚시하기',block:'블록 퍼즐',bubble:'버블 슈터'};
  const item = id => items.find(x=>x.id===id);
  // 저장된 코디 한 칸을 검사한다. 이름 8자 이하, 부위 이름과 아이템 id 모양만 허용.
  function preset(raw) {
    if(!raw || typeof raw!=='object' || typeof raw.name!=='string' || !raw.picks || typeof raw.picks!=='object') return null;
    const picks={};
    for(const [k,v] of Object.entries(raw.picks)) {
      if(Object.keys(picks).length<16 && /^[a-z]{2,12}$/.test(k) && typeof v==='string' && /^(auto|none|[LS][A-Za-z0-9_-]{1,24})$/.test(v)) picks[k]=v;
    }
    return {name:raw.name.trim().slice(0,8)||'코디',picks};
  }
  const Legacy = typeof window!=='undefined' ? window.Legacy : require('./(agy)legacy_v1');
  const MAX_FAVORITES=40;
  // 즐겨찾기 id: 도감은 L<레벨>, 옷가게는 S<아이템 id>(실제 있는 것만)
  const favoriteId = x => typeof x==='string' && (/^L([1-9]\d?)$/.test(x) || (x[0]==='S' && !!item(x.slice(1))));
  function initial(raw={}) {
    const natural = n => Number.isSafeInteger(n) && n>=0 ? n : 0;
    const owned = items.filter(i=>(!i.price && !i.reward) || (Array.isArray(raw?.owned) && raw.owned.includes(i.id))).map(i=>i.id);
    const equipped = {};
    for (const key of Object.keys(slots)) {
      const id = raw?.equipped?.[key];
      if (owned.includes(id) && item(id).slot===key) equipped[key]=id;
    }
    const scores={};
    for (const key of Object.keys(games)) scores[key]=natural(raw?.scores?.[key]);
    const old=raw?.legacy || raw?.scores;
    const legacy=old && Object.hasOwn(old,'pairs')
      ? Object.fromEntries(['pairs','echo','star'].map(key=>[key,Math.min(12,natural(old[key]))])) : null;
    const snakeBest=natural(raw?.snakeBest ?? raw?.scores?.snake);
    const veteran=raw?.veteran===true ||
      (raw?.scores?.snake>=12 && ['run','merge','fish','bubble'].every(k=>scores[k]>=12));
    const presets=Array.from({length:PRESET_SLOTS},(_,k)=>preset(raw?.presets?.[k]));
    const seen=Array.isArray(raw?.seen)?[...new Set(raw.seen.filter(x=>typeof x==='string' && /^[LS][A-Za-z0-9_-]{1,24}$/.test(x)))].slice(0,300):[];
    const favorites=Array.isArray(raw?.favorites)?[...new Set(raw.favorites.filter(favoriteId))].slice(0,MAX_FAVORITES):[];
    const achievements=[], got=new Set();
    for(const a of Array.isArray(raw?.achievements)?raw.achievements:[]) {
      if(a && Legacy.ACHIEVEMENT_IDS.includes(a.id) && !got.has(a.id) && /^\d{4}-\d{1,2}-\d{1,2}$/.test(a.day)) { got.add(a.id); achievements.push({id:a.id,day:a.day}); }
    }
    const title=got.has(raw?.title)?raw.title:'';
    const memories=Legacy.sanitizeMemories(raw?.memories);
    return {owned,equipped,presets,seen,favorites,achievements,title,memories,legacy,snakeBest,veteran,coins:raw?.coins===undefined?6:natural(raw.coins),
      scores,plays:natural(raw?.plays),wins:natural(raw?.wins),daily:Object.keys(games).filter(k=>Array.isArray(raw?.daily) && raw.daily.includes(k))};
  }
  function change(state,action) {
    const {type,id,score} = action || {};
    if (type==='play' && Object.hasOwn(games,id) && Number.isSafeInteger(score) && score>=0) {
      state.plays++;
      const record = score>state.scores[id];
      state.scores[id]=Math.max(score,state.scores[id]);
      const win=score>=8;
      if (win) state.wins++;
      const bonus = win && !state.daily.includes(id);
      if (bonus) state.daily.push(id);
      const earned = Math.floor(score/3)+(bonus?3:0);
      state.coins+=earned;
      return {ok:true,record,earned,bonus,win};
    }
    if (type==='preset') {
      const slotNo=action.slot, next=preset({name:action.name,picks:action.picks});
      if(!Number.isInteger(slotNo) || slotNo<0 || slotNo>=PRESET_SLOTS || !next || !Object.keys(next.picks).length) return {ok:false};
      state.presets[slotNo]=next;
      return {ok:true};
    }
    if (type==='preset-delete') {
      if(!Number.isInteger(action.slot) || action.slot<0 || action.slot>=PRESET_SLOTS) return {ok:false};
      state.presets[action.slot]=null;
      return {ok:true};
    }
    if (type==='favorite') {
      if(!favoriteId(id) || typeof action.on!=='boolean') return {ok:false};
      const has=state.favorites.includes(id);
      if(action.on && !has) {
        if(state.favorites.length>=MAX_FAVORITES) return {ok:false,full:true};
        state.favorites.push(id);
      }
      if(!action.on) state.favorites=state.favorites.filter(x=>x!==id);
      return {ok:true};
    }
    if (type==='title') {
      if(id!=='' && !state.achievements.some(a=>a.id===id)) return {ok:false};
      state.title=id;
      return {ok:true};
    }
    if (type==='seen') {
      const ids=Array.isArray(action.ids)?action.ids.filter(x=>typeof x==='string' && /^[LS][A-Za-z0-9_-]{1,24}$/.test(x)):[];
      state.seen=[...new Set([...state.seen,...ids])].slice(-300);
      return {ok:true};
    }
    if (type==='remove' && Object.hasOwn(slots,id)) {
      delete state.equipped[id];
      return {ok:true};
    }
    const target=item(id);
    if (type!=='equip' || !target) return {ok:false};
    if (!state.owned.includes(id)) {
      if (target.reward || state.coins<target.price || action.buy!==true) return {ok:false};
      state.coins-=target.price;
      state.owned.push(id);
    }
    state.equipped[target.slot]=id;
    return {ok:true};
  }
  const api={slots,items,games,item,initial,change,earned,rewardIds,PRESET_SLOTS,MAX_FAVORITES,SILHOUETTES};
  if (typeof window!=='undefined') window.Collection=api;
  if (typeof module!=='undefined') module.exports=api;
})();
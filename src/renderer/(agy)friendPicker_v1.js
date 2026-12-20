// (agy) friendPicker v1
(() => {
  const root=document.getElementById('friend-picker');
  const groups={};
  groups['기본 친구']={cat:['냥이'],bot:['로봇'],slime:['슬라임'],
    rabbit:['솜토끼'],puppy:['단추멍'],panda:['밤판다'],otter:['보리수달']};
  const catalog=Object.assign({},...Object.values(groups));
  let active='기본 친구',selected,choose;
  const label=id=>catalog[id]?.[0]||'내 이미지';
  function mark(config){
    if (!root.childElementCount || selected !== config.character) {
      const key=Object.keys(groups).find(k=>Object.hasOwn(groups[k],config.character));
      if (!root.childElementCount || (key && key!==active)) group(key || active);
    }
    selected=config.character;
    for(const btn of root.querySelectorAll('[data-friend]'))btn.setAttribute('aria-pressed',btn.dataset.friend===selected);
    document.getElementById('wardrobe-preview-name').title=label(selected);
  }
  function group(key){
    active=key;
    const nav=document.createElement('div');
    nav.className='shop-nav';
    for(const name of Object.keys(groups)){
      const btn=document.createElement('button');
      btn.className='px-btn';btn.textContent=name;
      btn.setAttribute('aria-pressed',name===active);
      btn.onclick=()=>group(name);nav.append(btn);
    }
    const grid=document.createElement('div');
    grid.className='friends-grid';
    for(const id of Object.keys(groups[active])){
      const btn=document.createElement('button');
      btn.className='px-btn';btn.dataset.friend=id;
      btn.setAttribute('aria-pressed',selected===id);
      const canvas=document.createElement('canvas');
      canvas.width=164;canvas.height=144;
      window.PetSprites.drawPet(canvas.getContext('2d'),{character:id,state:'idle',time:520,x:12,y:0,pixelSize:8.75,look:{}});
      btn.append(canvas,label(id));
      btn.onclick=()=>choose(id);
      grid.append(btn);
    }
    root.replaceChildren(...(Object.keys(groups).length>1?[nav]:[]),grid);
  }
  window.FriendPicker={mark,label,bind(fn){
    choose=fn;
  }};
})();
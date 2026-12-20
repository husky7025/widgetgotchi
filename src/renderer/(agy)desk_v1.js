// (agy) desk v1 — mount only the current tool inside the pet window.
window.createDeskPanel = ({open,close}) => {
  const api=window.widgetgotchi;
  function el(tag,text,cls) {
    const e=document.createElement(tag);
    if(text!=null) e.textContent=text;
    if(cls) e.className=cls;
    return e;
  }
  function button(text,click,cls,title) {
    const b=el('button',text,cls);
    b.type='button'; b.onclick=click;
    if(title) {b.title=title;b.setAttribute('aria-label',title);}
    return b;
  }
  const root=el('section'),badge=el('span');
  root.id='desk'; badge.id='desk-clock'; root.hidden=badge.hidden=true;
  document.body.append(root,badge);
  const main=el('div',null,'desk-body'), status=el('div',null,'desk-status');
  status.setAttribute('role','status');
  let active='', generation=0, timer=null, tick=null, stamp=0, filter='전체', editing='', minute=25;
  let draft='',url='',siteName='',search='';
  let completed = false;
  function finish() { close(completed); }
  function hide() {
    completed = false;
    active=''; paint(); generation++; root.hidden=true; main.replaceChildren();root.replaceChildren();
    draft=url=siteName=search=editing='';
  }
  function msg(text) {status.textContent=text||'';}
  async function call(op,arg) {
    const id=active, token=++generation;
    const scroll=main.scrollTop;
    try {
      const result=await api.desk(id,op,arg);
      if(token!==generation||!active) return;
      if(result.error) { msg(result.error); return; }
      if(id==='todo') {
        if(result.tasks.some(t=>!t.done)) completed=false;
        else if(op==='toggle') completed=true;
      }
      if(op==='remove' && arg?.id===editing) editing=draft='';
      if(['task','edit','pin','site'].includes(op)) draft=url=siteName=editing='';
      const field=document.activeElement?.dataset.field;
      const caret=document.activeElement?.selectionStart;
      main.replaceChildren();
      msg(result.message);
      ({todo:tasks,clipboard:clips,favorites:favorites,timer:time})[id](result);
      if(field) {
        const input=main.querySelector('[data-field="'+field+'"]');
        input?.focus();
        if(input && caret!=null && input.type!=='number') input.setSelectionRange(caret,caret);
      }
      main.scrollTop=scroll;
    } catch {if(token===generation) msg('처리하지 못했어요. 다시 시도해 주세요.');}
  }
  function input(name,placeholder,value,limit,change,submit,multi=false) {
    const e=el(multi?'textarea':'input');
    e.dataset.field=name; e.placeholder=placeholder;e.setAttribute('aria-label',placeholder);
    e.value=value;e.maxLength=limit;e.oninput=()=>change(e.value);
    e.onkeydown=event=>{
      if(event.key==='Enter'&&!event.isComposing && (!multi||event.ctrlKey) && submit) {
        event.preventDefault();submit();
      }
    };
    return e;
  }
  function row(...items) {const r=el('div',null,'desk-row');r.append(...items);return r;}
  function note(text) {return el('p',text);}
  function remove(group,id) {return button('×',()=>call('remove',{group,id}),'small','삭제');}
  function tasks({tasks,today,completed}) {
    const done=tasks.filter(t=>t.done).length;
    const add=()=>call(editing?'edit':'task',{text:draft,id:editing});
    const field=input('task','할 일을 입력하세요',draft,150,v=>draft=v,add);
    main.append(row(el('strong',today.replaceAll('-','. ')),el('b',done+' / '+tasks.length+' 완료')),
      row(field,button(editing?'저장':'추가',add,'primary')));
    if(editing) main.append(button('수정 취소',()=>{editing=draft='';call('view');},'cancel'));
    const meter=el('progress'); meter.max=tasks.length||1;meter.value=done;main.append(meter);
    main.append(note('남은 일은 내일로 이월돼요. 처음 완료하면 코인 +1'));
    if(!tasks.length) main.append(el('div','오늘 꼭 하고 싶은 일 하나부터 시작해요.','empty'));
    for(const t of tasks.sort((a,b)=>Number(a.done)-Number(b.done))) {
      const title=el('span',t.text,t.done?'done':'');
      if(t.date<today) title.prepend(el('small','이월 '));
      const edit=button('수정',()=>{editing=t.id;draft=t.text;field.value=draft;field.focus();field.select();field.nextElementSibling.textContent='저장';
        const cancel=button('취소',()=>{editing=draft='';call('view');});
        if(!main.querySelector('.cancel')) {cancel.className='cancel';field.parentNode.after(cancel);}
      },'small');
      main.append(row(button(t.done?'✓':'○',()=>call('toggle',{id:t.id}),t.done?'checked':'','완료 전환'),title,edit,remove('tasks',t.id)));
    }
    if(completed) main.append(button('완료한 일 정리 · '+completed+'개',e=>{
      if(e.target.dataset.sure) call('clearDone');
      else {e.target.dataset.sure='1';e.target.textContent='지난 기록까지 삭제할까요? 한 번 더 누르세요';}
    },'light'));
  }
  function clips({pins,enabled,history}) {
    const save=()=>call('pin',{text:draft});
    main.append(row(el('strong','최근 복사 기록'),button(enabled?'기록 중 · 끄기':'기록 켜기',()=>call('observe',{enabled:!enabled}),enabled?'checked':'')),
      note('켜면 암호 등 민감한 내용도 포함될 수 있어요. 이후 복사한 글 20개를 임시 보관하고 끄거나 종료하면 비워요.'),
      row(input('pin','자주 쓰는 문구',draft,4000,v=>draft=v,save,true),button('저장',save,'primary')),
      note('저장한 상용구는 백업에 포함돼요. 항목을 누르면 복사돼요.'));
    main.append(el('strong','상용구 · '+pins.length));
    for(const p of pins) main.append(row(button(p.text,()=>call('copy',{id:p.id}),'item',p.text),remove('pins',p.id)));
    if(enabled) {
      main.append(row(el('strong','최근 기록 · '+history.length),button('비우기',()=>call('clear'),'small')));
      for(const text of history) main.append(row(button(text,()=>call('copy',{text}),'item',text),
        button('저장',()=>call('pin',{text}),'small'),button('×',()=>call('forget',{text}),'small','기록 삭제')));
    }
  }
  function favorites({sites,apps,links}) {
    const add=()=>call('site',{title:siteName,url});
    const pick=kind=>call('pick',{kind});
    main.append(row(input('title','이름',siteName,40,v=>siteName=v,add),input('url','사이트 주소',url,2000,v=>url=v,add),button('추가',add,'primary')),
      row(...[['app','프로그램'],['folder','폴더'],['file','파일']].map(([kind,label])=>button('＋ '+label,()=>pick(kind),'grow'))));
    const list=el('div');
    const entries=[
      {kind:'앱',text:'카카오톡',op:'kakao'},
      ...sites.map(s=>({...s,kind:'웹',text:s.title})),
      ...apps.map(s=>({...s,kind:'앱',text:s.title})),
      ...links.map(s=>({...s,group:'links',kind:s.kind==='file'?'파일':'폴더'}))];
    function refresh() {
      list.replaceChildren();
      for(const e of entries) {
        if(filter!=='전체'&&filter!==e.kind) continue;
        if(!(e.text+' '+(e.url||'')).toLowerCase().includes(search.toLowerCase())) continue;
        const r=row(el('small',e.kind),button(e.text,()=>call(e.op||'run',{id:e.id}),'item',e.url||e.text));
        if(e.id) r.append(remove(e.group,e.id));
        list.append(r);
      }
      if(!list.childElementCount) list.append(el('div','표시할 즐겨찾기가 없어요.','empty'));
    }
    main.append(input('search','즐겨찾기 검색',search,100,v=>{search=v;refresh();}),
      row(...['전체','웹','앱','폴더','파일'].map(k=>button(k,()=>{filter=k;call('view');},k===filter?'primary grow':'grow'))),list);
    refresh();
  }
  function format(ms) {
    const n=Math.max(0,Math.floor(ms/1000));
    return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');
  }
  function paint() {
    if(!timer) return;
    const elapsed=timer.elapsed+(timer.running?Date.now()-stamp:0);
    const text=format(timer.duration?timer.duration-elapsed+999:elapsed);
    badge.hidden=!timer.running||!!active;
    badge.textContent=(timer.mode==='focus'?'집중 ':timer.mode==='break'?'휴식 ':'')+text;
    const face=root.querySelector('output');
    if(face) face.textContent=text;
  }
  function clock(value) {
    timer=value;stamp=Date.now();clearInterval(tick);paint();
    if(timer.running) tick=setInterval(paint,500);
  }
  function time(data) {
    const c=data.clock;
    const start=(mode,minutes)=>call('start',{mode,minutes});
    const face=el('output');
    const title={focus:'집중 시간',break:'쉬는 시간',watch:'스톱워치',timer:'타이머'}[c.mode];
    main.append(row(el('strong',title),el('b','오늘 집중 '+data.minutes+'분')),face);
    clock(c);
    const finished=c.duration>0 && c.elapsed>=c.duration;
    main.append(row(button(c.running?'일시 정지':finished?'다시 시작':c.elapsed?'계속':'시작',
      ()=>finished?start(c.mode,c.duration/60000):call(c.running?'pause':'resume'),'primary grow'),
      button('초기화',()=>call('reset'),'grow')));
    const controls=el('fieldset');
    controls.disabled=c.running;
    const num=input('minute','분',String(minute),3,v=>minute=Number(v),()=>start('timer',minute));
    num.type='number';num.min='1';num.max='180';
    controls.append(row(...[5,10,30].map(n=>button(n+'분',()=>start('timer',n),'grow'))),
      row(num,el('small','분'),button('타이머',()=>start('timer',minute)),button('집중',()=>start('focus',minute))),
      row(button('25분 집중 + 5분 휴식',()=>start('focus',25),'grow'),button('스톱워치',()=>start('watch',1))));
    main.append(controls,note('시작한 뒤 창을 닫아도 계속돼요. 5분 이상 집중을 마치면 코인 +1, 이어서 5분 쉬어요. 할 일과 합쳐 하루 최대 10코인이에요.'));
  }
  window.addEventListener('keydown',e=>{if(active && e.key==='Escape') {e.preventDefault();finish();}});
  return {root,active:()=>!!active,focusing:()=>timer?.running && timer.mode==='focus',hide,open(id){
    hide(); active=id;filter='전체';badge.hidden=true;
    const item=window.RadialMenu.DEFAULT_ITEMS.find(i=>i.id===id);
    const head=el('header');head.append(el('strong',item.icon+'  '+item.label),button('×',finish,'small','닫기'));
    root.append(head,main,status);root.hidden=false;msg('');
    open(root);call('view');
  },clock(value){clock(value);if(active==='timer') call('view');},
  clips(){if(active==='clipboard') call('view');}};
};

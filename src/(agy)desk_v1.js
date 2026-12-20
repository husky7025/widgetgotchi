// (agy) desk v1 — shared pet window tools. Only the pet may issue these commands.
const fs=require('fs');
const path=require('path');
const {DeskStore,Clock,validTarget}=require('./tools/(agy)deskStore_v1');
const {normalizeUrl}=require('./tools/(agy)launcherStore_v1');
const ids=['timer','todo','favorites','clipboard'];
function createDesk({electron,userDataDir,getPetWindow,launcher,checkRunnable,runPath,openKakao,restorePet,award=()=>false,notify=()=>{}}) {
  const {clipboard,dialog,shell}=electron;
  const store=new DeskStore(path.join(userDataDir,'desk.json'));
  let history=[],watch=null,last='',capture=null;
  const send=cmd=>{
    const w=getPetWindow();
    if(w && !w.isDestroyed()) w.webContents.send('pet-command',cmd);
  };
  function alert(text,reward) {
    const paid=reward && award();
    const message=text+(paid?' · 코인 +1':'');
    send({type:'desk-done',text:message});
    return message;
  }
  const clock=new Clock((mode,minutes)=>{
    const focus=mode==='focus';
    const saved=focus?store.change('focus',{minutes}):{};
    const text=saved.error?'집중 완료 · 기록 저장 실패':focus?'집중 완료! 5분 쉬어 볼까요?':mode==='break'?'휴식 끝!':'타이머가 끝났어요!';
    const message=alert(text,focus && !saved.error && minutes>=5);
    notify(message);
    if(focus) clock.start('break',5);
    send({type:'desk-clock',clock:clock.view()});
  });
  function sample() {
    try {
      const formats=clipboard.availableFormats();
      if(formats.some(f=>/ExcludeClipboardContentFromMonitorProcessing|CanIncludeInClipboardHistory|password|KeePass/i.test(f))) return '';
      if(!formats.includes('text/plain')) return '';
      const text=clipboard.readText();
      return text.length<=4000 && text.trim()?text:'';
    } catch {return '';}
  }
  function observe(enabled) {
    clearInterval(watch); watch=null; history=[]; last='';
    if(!enabled) return;
    last=sample();
    watch=setInterval(()=>{
      const text=sample();
      if(text===last) return;
      last=text;
      if(!text) return;
      history=[text,...history.filter(t=>t!==text)].slice(0,20);
      send({type:'desk-clips'});
    },1000);
    watch.unref?.();
  }
  function view(id) {
    const data=store.view();
    if(id==='timer') return {clock:clock.view(),minutes:data.minutes};
    if(id==='todo') return {today:data.today,tasks:data.tasks,completed:data.completed};
    if(id==='clipboard') return {pins:data.pins,history,enabled:Boolean(watch)};
    if(id==='favorites') return {...launcher.view(),links:data.links};
    return {};
  }
  async function favorites(op,arg) {
    if(op==='kakao') {await openKakao();return {message:'카카오톡 실행 요청을 처리했어요.'};}
    if(op==='site') return launcher.addSite(arg);
    if(op==='remove') return arg.group==='links'?store.change(op,arg):launcher.remove(arg.id)?{}:{error:'삭제하지 못했어요.'};
    if(op==='pick' && ['file','folder','app'].includes(arg.kind)) {
      const kind=arg.kind;
      const pick=await dialog.showOpenDialog(getPetWindow(),{
        title:{app:'프로그램 선택',file:'파일 선택',folder:'폴더 선택'}[kind],
        properties:[kind==='folder'?'openDirectory':'openFile'],
        ...(kind==='app'?{filters:[{name:'프로그램',extensions:['exe','lnk']}]}:{})
      });
      if(pick.canceled||!pick.filePaths[0]) return {};
      const file=pick.filePaths[0];
      if(kind==='app') {
        const checked=checkRunnable(file);
        return checked.error?checked:launcher.addApp(file);
      }
      return store.change('link',{path:file,kind});
    }
    if(op==='run') {
      const site=launcher.getSite(arg.id);
      const url=site && normalizeUrl(site.url);
      if(url) {await shell.openExternal(url);return {};}
      const app=launcher.getApp(arg.id);
      if(app) return runPath(app.path);
      const target=store.data.links.find(i=>i.id===arg.id);
      if(!target||!validTarget(target.path,target.kind)) return {error:'항목을 확인하세요.'};
      const stat=await fs.promises.stat(target.path);
      if(target.kind==='folder'?!stat.isDirectory():!stat.isFile()) return {error:'경로가 바뀌었어요.'};
      return (await shell.openPath(target.path))?{error:'열지 못했어요.'}:{};
    }
    return {error:'잘못된 요청이에요.'};
  }
  async function handle(event,id,op,arg={}) {
    const w=getPetWindow();
    if(!w||w.isDestroyed()||event.sender!==w.webContents||!ids.includes(id)||!arg||typeof arg!=='object') return {error:'denied'};
    try {
      let result={};
      if(op==='view') return view(id);
      if(id==='favorites') result=await favorites(op,arg);
      if(id==='todo' && ['task','edit','toggle','remove','clearDone'].includes(op)){
        result=store.change(op,{...arg,group:'tasks'});
        if(result.reward) {
          const all=store.view().tasks.every(t=>t.done);
          result.message=alert(all?'오늘 할 일을 모두 마쳤어요!':'하나 해냈어요!',true);
        }
      }
      if(id==='timer') {
        if(op==='start'&&!clock.start(arg.mode,arg.minutes)) result.error='1~180분 사이 정수를 입력하세요.';
        if(op==='pause') clock.pause();
        if(op==='resume') clock.resume();
        if(op==='reset') clock.reset();
      }
      if(id==='clipboard'){
        if(op==='observe') observe(arg.enabled===true);
        if(op==='clear') {history=[];last=watch?sample():'';}
        if(op==='pin') result=store.change('pin',arg);
        if(op==='remove') result=store.change('remove',{group:'pins',id:arg.id});
        if(op==='forget') history=history.filter(t=>t!==arg.text);
        if(op==='copy') {
          const text=store.data.pins.find(p=>p.id===arg.id)?.text || history.find(t=>t===arg.text);
          if(!text) return {error:'항목을 다시 선택하세요.'};
          clipboard.writeText(text);
          result.message='복사했어요. 원하는 곳에서 Ctrl+V를 누르세요.';
        }
      }
      const errors={'bad-url':'웹 주소를 확인하세요.',duplicate:'이미 추가했어요.',full:'목록이 가득 찼어요.',missing:'파일을 찾을 수 없어요.',save:'저장하지 못했어요.','bad-link':'옵션 없는 프로그램 바로가기만 지원해요.','bad-path':'지원하지 않는 경로예요.',failed:'열지 못했어요.'};
      return {...view(id),message:result?.message,error:errors[result?.error]||result?.error};
    } catch {return {error:'열거나 저장하지 못했어요. 경로와 권한을 확인하세요.'};}
  }
  function open(id) {
    if(ids.includes(id)) {send({type:'desk-open',id});return true;}
    if(id!=='capture') return false;
    if(capture) return true;
    const exe=electron.app.isPackaged?path.join(process.resourcesPath,'WidgetCapture.exe'):path.join(__dirname,'../build/WidgetCapture.exe');
    const pet=getPetWindow();
    const visible=pet?.isVisible();
    if(visible) pet.hide();
    const done=code=>{
      if(!capture) return;
      capture=null;
      if(visible && !pet.isDestroyed()) { if(restorePet) restorePet(); else pet.showInactive(); }
      if(code) send({type:'say',text:'캡처를 열지 못했어요.'});
    };
    try {
      capture=require('child_process').spawn(exe,[],{stdio:'ignore'});
      capture.once('error',()=>done(1)); capture.once('close',done);
    } catch {capture=true;done(1);}
    return true;
  }
  return {store,handle,open,clock,observe,stop(){observe(false);clock.reset();capture?.kill();},
    reload(){store.load();observe(false);clock.reset();send({type:'desk-clock',clock:clock.view()});}};
}
module.exports={createDesk};

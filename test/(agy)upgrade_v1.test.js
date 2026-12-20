// (agy) upgrade test v2 — 사용량 시험은 포크에서 제거했다
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const {transfer,sanitize} = require('../src/(agy)preferences_v1');
const {Growth} = require('../src/growth');
const {writeJson,readJson} = require('../src/jsonStore');
const temp = t=>{
  const home = fs.mkdtempSync(path.join(os.tmpdir(),'wg-test-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  return home;
};
test('저장본 3개 순환',t=>{
  const f=path.join(temp(t),'x');
  for(let i=1;i<=5;i++)writeJson(f,{i});
  assert.deepEqual([1,2,3].map(n=>readJson(f+'.bak'+n).i),[4,3,2]);
});
test('백업과 복원은 취소 시 기존 값을 유지한다',async t=>{
  const dir=temp(t), file=path.join(dir,'transfer.json');
  const growth=new Growth(path.join(dir,'growth.json'));
  const dialog={showSaveDialog:async()=>({filePath:file}),showOpenDialog:async()=>({filePaths:[file]}),showMessageBox:async()=>({response:0})};
  const ctx={growth,configFile:path.join(dir,'c'),config:{petName:'냥이'},dialog};
  await transfer('backup',ctx);
  growth.care('pet');
  await transfer('restore',ctx);
  assert.equal(growth.state.points,1);
  dialog.showMessageBox=async()=>({response:1});
  await transfer('restore',ctx);
  assert.equal(growth.state.points,0);
  assert.equal(readJson(ctx.configFile).petName,'냥이');
  assert.deepEqual(sanitize({customImage:'../x',opacity:-1,scale:800}),{opacity:.35});
});
test('성장 기록은 재시작 후에도 생일과 업적을 유지한다',t=>{
  const f=path.join(temp(t),'pet.json');
  const g=new Growth(f);
  g.care('pet');
  const restored=new Growth(f);
  const d=new Date(g.state.born);
  d.setFullYear(d.getFullYear()+1);
  assert.ok(restored.snapshot(+d).birthday);
});
test('저장 중 파일 잠금이 한 번 발생하면 재시도한다',t=>{
  const f=path.join(temp(t),'lock.json');
  const rename=fs.renameSync;
  let attempts=0;
  try {
    fs.renameSync=(...args)=>{ if (!attempts++) throw Error('busy'); return rename(...args); };
    assert.equal(writeJson(f,{ok:true}),true);
    assert.equal(attempts,2);
  } finally { fs.renameSync=rename; }
});
test('TokenGotchi 백업 파일은 거부하고 이유를 알려 준다',async t=>{
  const dir=temp(t), file=path.join(dir,'old.json');
  const growth=new Growth(path.join(dir,'growth.json'));
  fs.writeFileSync(file,JSON.stringify({format:'TokenGotchi/1',config:{petName:'냥이'},growth:{points:5}}));
  const dialog={showOpenDialog:async()=>({filePaths:[file]}),showMessageBox:async()=>({response:1})};
  const result=await transfer('restore',{growth,configFile:path.join(dir,'c'),config:{petName:'냥이'},dialog});
  assert.equal(result.reason,'other-app');
  assert.equal(growth.state.points,0);
});

// (agy) arcade_v1.test.js
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const os=require('os');
const {Growth}=require('../src/growth');
const {initial,items,change,games}=require('../src/renderer/(agy)collection_v1');
const {sanitize}=require('../src/(agy)preferences_v1');
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tg-arcade-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return path.join(dir,'growth.json');
}
test('기존 레벨과 출석을 보존하며 첫 코인과 무료 옷 지급',t=>{
  const f=fixture(t);
  fs.writeFileSync(f,JSON.stringify({points:99,bestStreak:42}));
  const g=new Growth(f).snapshot();
  assert.equal(g.points,99);assert.equal(g.bestStreak,42);
  assert.equal(g.collection.coins,6+60); // 연속 42일 기록이 업적(7일 10 + 30일 50)으로 소급 지급된다
  assert.equal(g.collection.owned.length,4);
  assert.equal(new Set(items.map(i=>i.id)).size,46);
});
test('보유, 잔액, 구매 동의 확인과 재구매 방지',()=>{
  const s=initial();
  assert.ok(!change(s,{type:'equip',id:'tux',buy:true}).ok);
  assert.ok(!change(s,{type:'equip',id:'rugby'}).ok);
  for(let i=0;i<2;i++)assert.ok(change(s,{type:'equip',id:'rugby',buy:true}).ok);
  assert.equal(s.coins,2);assert.equal(s.equipped.coat,'rugby');
  assert.ok(change(s,{type:'remove',id:'coat'}).ok);
  assert.equal(s.equipped.coat,undefined);
  assert.ok(s.owned.includes('rugby'));
});
test('다섯 게임의 하루 첫 승 보너스, 자정 초기화, 최고 기록, 재실행',t=>{
  const f=fixture(t),g=new Growth(f);
  const now=+new Date(2026,10,15,12);
  for(const id of Object.keys(games)){
    const play={type:'play',id,score:12};
    assert.equal(g.game(play,now).earned,7);
    assert.equal(g.game({...play,score:8},now).earned,2);
  }
  const restored=new Growth(f);
  const s=restored.snapshot(now).collection;
  assert.equal(s.coins,51+30+1);assert.equal(s.daily.length,5); // + 게임 마스터 업적 30 + 컨디션 최고 보너스 1
assert.equal(s.daily.length,5);
  assert.equal(s.wins,10);assert.equal(s.scores.run,12);
  const res=restored.game({type:'play',id:'fish',score:9},now+86400000);
  assert.equal(res.earned,6);assert.deepEqual(res.growth.collection.daily,['fish']);
});
test('의상, 모자, 소품 동시 착용과 저장, 손상된 장비 무시',t=>{
  const f=fixture(t),g=new Growth(f);
  for(const id of ['berry','beret','heart'])g.game({type:'equip',id});
  const eq=new Growth(f).snapshot().collection.equipped;
  assert.deepEqual(eq,{coat:'berry',cap:'beret',charm:'heart'});
  assert.deepEqual(initial({equipped:{cap:'berry',coat:'tux'}}).equipped,{});
});
test('점수 위조 범위와 잘못된 종목은 무시하고 재화 유지',()=>{
  const s=initial();
  for(const score of [-1,Infinity,'9',1.5,NaN,Number.MAX_SAFE_INTEGER+1]) assert.ok(!change(s,{type:'play',id:'run',score}).ok);
  assert.ok(!change(s,{type:'play',id:'constructor',score:12}).ok);
  assert.deepEqual(s,initial());
});
test('돌봄에 성공했을 때만 1코인 추가',t=>{
  const g=new Growth(fixture(t));
  g.care('pet');g.care('pet');g.care('snack');
  assert.equal(g.snapshot().collection.coins,8);
});
test('친구 설정과 안전한 이미지 목록 유지',()=>{
  const ids='rat ox tiger rabbit dragon snake horse sheep monkey rooster dog pig'.split(' ');
  assert.deepEqual(Object.keys(require('../src/renderer/(agy)zodiac_v1')),ids);
  assert.equal(sanitize({character:'puppy'}).character,'dog');
  for(const character of ids){
    assert.equal(sanitize({character}).character,character);
  }
  assert.deepEqual(sanitize({images:[{file:'../a.png'},{file:'custom-character-1234.png',label:'펫'}]}).images,[{file:'custom-character-1234.png',label:'펫'}]);
});

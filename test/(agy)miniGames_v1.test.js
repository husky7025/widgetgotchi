// (agy) miniGames_v1.test.js
const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../src/renderer/(agy)miniGames_v1');
const {initial,games}=require('../src/renderer/(agy)collection_v1');
const game=id=>create(id,()=>.5);
function advance(s,seconds){
  for(let i=0;i<Math.round(seconds*120);i++)s.step(1/120);
}
test('v1.5 기록을 보존하고 새 다섯 종목에 반영하지 않는다',()=>{
  const old={scores:{pairs:12,echo:9,star:10},daily:['pairs'],plays:16,wins:5,coins:28,owned:['tux'],equipped:{coat:'tux'}};
  const s=initial(old);
  assert.deepEqual(s.legacy,old.scores);
  assert.deepEqual(initial(s),s);
  assert.deepEqual(s.daily,[]);
  assert.equal(s.coins,28);
  assert.equal(s.equipped.coat,'tux');
  assert.equal(s.plays,16);
  assert.deepEqual(Object.keys(games),['run','merge','fish','block','bubble']);
  assert.ok(Object.values(s.scores).every(n=>!n));
});
test('달리기 출발 점프, 공중 연타 차단, 충돌당 하트 한 개',()=>{
  const s=game('run');
  advance(s,2);assert.equal(s.distance,0);
  s.input();advance(s,.4);const dy=s.vy;s.input();assert.equal(s.vy,dy);
  advance(s,.5);assert.equal(s.score,1);
  advance(s,9);assert.equal(s.hearts,0);assert.ok(s.reason);
});
test('달리기 가속 후에도 12개 이상 연속 통과 가능',()=>{
  const s=game('run');s.input();
  for(let i=0;i<3600&&!s.reason;i++){
    if(s.obstacles.some(o=>!o.hit&&!o.passed&&o.x<148))s.input();
    s.step(1/120);
  }
  assert.ok(s.score>12);assert.equal(s.reason,'');assert.equal(s.hearts,3);
});
test('과일 투하 대기, 벽 제한과 연쇄 합성',()=>{
  const s=game('merge');s.aim(-100);s.input();s.input();
  assert.equal(s.balls.length,1);assert.equal(s.balls[0].x,28);
  advance(s,1.1);s.input();advance(s,1.2);
  assert.equal(s.score,1);assert.equal(s.balls[0].level,2);
  s.level=2;s.aim(34);s.input();advance(s,1.2);assert.equal(s.score,2);
});
test('다른 과일은 합쳐지지 않고 횟수 제한 없이 계속한다',()=>{
  const s=game('merge');s.input();advance(s,1);
  s.level=0;s.input();advance(s,3);assert.equal(s.score,0);assert.equal(s.reason,'');
});
test('낚시는 조기 입력 및 시간 초과 시 실패하고 정확도별 점수 지급',()=>{
  const s=game('fish');
  s.input();s.input();assert.equal(s.hearts,2);advance(s,1);
  s.input();advance(s,6.5);assert.equal(s.hearts,1);
  for(const error of [.1,0]){
    s.input();advance(s,1.8);s.bar=s.target+error;s.input();advance(s,1);
  }
  assert.equal(s.score,3);assert.equal(s.caught.length,2);
});
test('블록은 가로와 세로를 동시에 지우고 연속 보너스를 적용한다',()=>{
  const s=create('block',()=>0);
  for(let i=1;i<8;i++)s.grid[i]=s.grid[i*8]=2;
  s.input();
  assert.equal(s.lines,2);assert.equal(s.score,5);assert.equal(s.flash.length,15);
  assert.ok(!s.grid.some(Boolean));
  s.grid.fill(1,1,8);s.input();
  assert.equal(s.score,9);assert.equal(s.combo,2);
  s.input();assert.equal(s.combo,0);assert.ok(s.tray.every(Boolean));
});
test('겹치는 곳은 거부하고 세 조각 모두 놓지 못할 때만 종료한다',()=>{
  const s=create('block',()=>0);
  s.grid=s.grid.map((_,i)=>(i+Math.floor(i/8))%2);
  const pair={w:2,h:1,cells:[[0,0],[1,0]],color:1};
  s.tray[0]=s.tray[2]=pair;
  s.input();assert.equal(s.score,0);
  s.select(1);s.input();assert.equal(s.score,1);assert.ok(s.reason);
});
test('기존 꼬리 기록, 전 종목 업적과 12점 초과 고득점을 보존한다',()=>{
  const s=initial({scores:{run:12,merge:12,fish:12,snake:12,bubble:12},daily:['snake','run']});
  assert.equal(s.snakeBest,12);assert.equal(s.scores.block,0);assert.ok(s.veteran);
  assert.deepEqual(s.daily,['run']);s.scores.block=142;
  assert.deepEqual(initial(s),s);
});
test('낚시는 8회 성공 후에도 계속하고 세 번 놓치면 종료한다',()=>{
  const s=game('fish');
  for(let i=0;i<9;i++){s.input();advance(s,1.6);s.bar=s.target;s.input();advance(s,1);}
  assert.equal(s.score,18);assert.equal(s.reason,'');
  for(let i=0;i<3;i++){s.input();s.input();advance(s,1);}
  assert.ok(s.reason);
});
test('최대 과일 두 개가 만나면 공간을 비우고 12점을 넘긴다',()=>{
  const s=game('merge');s.score=10;
  for(let i=0;i<2;i++){s.level=6;s.input();advance(s,1.2);}
  assert.equal(s.balls.length,0);assert.equal(s.score,15);assert.equal(s.reason,'');
});
test('버블은 같은 색 3개 이상일 때 터지고 천장과 떨어진 공도 제거된다',()=>{
  const s=game('bubble');
  s.balls=s.balls.filter(b=>!b.r&&[0,4,5].includes(b.k)||b.r===1&&b.k===4);
  s.balls.find(b=>b.r===1).color=1;
  s.color=2;s.aim(181,0);s.input();s.input();advance(s,1);
  assert.equal(s.shot,null);assert.equal(s.score,2);assert.equal(s.balls.length,1);
});
test('버블의 벽 반사와 계속 발사',()=>{
  const s=game('bubble');s.aim(0,300);s.input();
  advance(s,.42);assert.ok(s.shot.vx>0);
  advance(s,2);assert.equal(s.reason,'');s.input();assert.ok(s.shot);
});
test('빈 버블 판은 다음 단계로 이어진다',()=>{
  const s=game('bubble');
  s.score=11;s.balls=s.balls.filter(b=>!b.r&&[4,5].includes(b.k));
  s.color=2;s.aim(145,0);s.input();advance(s,1);
  assert.equal(s.round,2);assert.equal(s.score,13);assert.ok(s.balls.length>30);assert.equal(s.reason,'');
});

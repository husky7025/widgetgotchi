// (agy) todo reminder v1
const test=require('node:test'), assert=require('node:assert/strict');
const {due,prompt,modes}=require('../src/renderer/(agy)todoReminder_v1');
const {sanitize}=require('../src/(agy)preferences_v1');
const at=(h,m=0,d=5)=>new Date(2026,6,d,h,m);
test('reminder settings accept only documented choices',()=>{
  for(const mode of modes) assert.equal(sanitize({todoReminder:mode}).todoReminder,mode);
  assert.deepEqual(sanitize({todoReminder:0}),{});
  assert.equal(due('off',null,at(8)),false);
});
test('local schedule skips missed slots and avoids adjacent prompts',()=>{
  assert.ok(due('auto',null,at(8)));
  assert.ok(!due('auto',+at(8),at(9,59)));
  assert.ok(due('auto',+at(8),at(10)));
  assert.ok(!due('auto',+at(9,59),at(10)));
  assert.ok(due('auto',+at(10),at(14)));
  assert.ok(due('auto',+at(14),at(16,30)));
  assert.ok(!due('auto',+at(17),at(20)));
  assert.ok(!due('daily',+at(8),at(19)));
  assert.ok(due('daily',+at(19),at(8,0,6)));
});
test('repeat interval starts from actual display',()=>{
  for(const m of [30,60,120]){
    assert.ok(!due(String(m),+at(9),at(9,m-1)));
    assert.ok(due(String(m),+at(9),at(9,m)));
  }
});
test('rotate pending titles, skip complete, truncate safely',()=>{
  const tasks=[{done:true},{id:'a',text:'회의'},{id:'b',text:'🐾'.repeat(80)}];
  assert.equal(prompt([tasks[0]],null,at(9)),null);
  assert.match(prompt(tasks,'b',at(9)).text,/2개.*\n「회의」/);
  assert.match(prompt(tasks,'a',at(17)).text,/내일.*\n「🐾{28}…」/u);
});

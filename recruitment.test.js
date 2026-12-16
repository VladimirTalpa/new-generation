const test=require('node:test');
const assert=require('node:assert/strict');
const {gamesFor,readAnswers}=require('./recruitment');
const games={aa:{name:'Anime Adventures',roleId:'1'},acx:{name:'Anime Crusaders X',aliases:['ACX']},link:{name:'Link Start'}};
const visible=roles=>gamesFor(games,new Map(roles.map(([id,name])=>[id,{name}]))).map(([key])=>key);

test('configured role IDs take priority over name matches',()=>{
  assert.deepEqual(visible([['2','Anime Adventures']]),[]);
  assert.deepEqual(visible([['1','Renamed']]),['aa']);
});
test('multiple game roles, no unrelated roles',()=>{
  assert.deepEqual(visible([['2','ACX'],['3','🎮 Link Start'],['4','Anime Adventures Applicant']]),['acx','link']);
  assert.deepEqual(visible([]),[]);
});
const answer=overrides=>readAnswers({getTextInputValue:key=>({
  username:'Player1',character_name:'Name',player_level:'23',lives_left:'0',hero_class:'Mage',...overrides
})[key]});
test('five answers, zero lives allowed',()=>{
  assert.deepEqual(answer().values,['Player1','Name','23','0','Mage']);
});
test('invalid answers are rejected',()=>{
  for(const invalid of [{username:'a b'}, {character_name:' '}, {player_level:'1.5'}, {lives_left:'-1'}, {hero_class:''}])
    assert.ok(answer(invalid).error);
});

const test=require('node:test');
const assert=require('node:assert/strict');
const Database=require('better-sqlite3');
const {register}=require('./guilds');
const config=()=>({guildId:'server',games:{game:{name:'Game',divisions:{base:{name:'Main',captainRoleId:'cap',officerRoleId:'officer',memberRoleId:'shared'}}}}});
test('only captains can create, duplicate submissions are safe and divisions survive a restart',async t=>{
 const db=new Database(':memory:');
 t.after(()=>db.close());
 const cfg=config(),handle=register({cfg,db});
 let created=0,deleted=0;
 const submit=(role,name)=>handle({
  guildId:cfg.guildId,user:{id:'creator'},customId:'create:game',member:{roles:{cache:new Set([role])}},
  isStringSelectMenu:()=>false,isChatInputCommand:()=>false,fields:{getTextInputValue:()=>name},
  guild:{roles:{fetch:async()=>new Map(),create:async opts=>{
   assert.deepEqual(opts.permissions,[]);
   return {id:String(++created),delete:async()=>deleted++};
  }}},
  reply:x=>x.content,editReply:async x=>x.content||x,deferReply:async x=>assert.ok(x.ephemeral)
 });
 assert.match(await submit('officer','Guild'),/captain/);
 assert.match(await submit('cap','Main'),/exists/);
 await Promise.all([submit('cap','Moon Light'),submit('cap',' MOON  LIGHT ')]);
 assert.equal(created,1);
 const fresh=config();
 register({cfg:fresh,db});
 const entry=fresh.games.game.divisions.custom1;
 assert.equal(entry.createdBy,'creator');
 assert.equal(entry.divisionRoleId,'1');
 assert.equal(entry.memberRoleId,'shared');
 assert.equal(entry.assignmentOnly,true);
 db.exec("CREATE TRIGGER fail BEFORE INSERT ON divisions BEGIN SELECT RAISE(ABORT,'test failure'); END;");
 assert.match(await submit('cap','Sun'),/failed/);
 assert.equal(deleted,1);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM divisions').get().n,1);
});

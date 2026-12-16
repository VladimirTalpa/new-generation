const test=require('node:test');
const assert=require('node:assert/strict');
const Database=require('better-sqlite3');
const {commands,postPanel}=require('./commands');
const cfg=require('./config');

test('short commands and admin-only panel selection',async()=>{
 const list=commands(cfg);
 assert.deepEqual(list.map(c=>c.name),['create','setup','embed','manage','profile','roblox','timezone','stats']);
 const panels=[];
 const interaction={memberPermissions:{has:()=>false},reply:p=>p,channel:{send:async p=>{panels.push(p);return {url:'link'}}},
  deferReply:async p=>assert.ok(p.ephemeral),editReply:p=>p};
 assert.ok((await postPanel(interaction)).ephemeral);
 assert.equal(panels.length,0);
 interaction.memberPermissions.has=()=>true;
 for(const type of ['recruitment','captains']){
  interaction.options={getString:()=>type};
  await postPanel(interaction,async()=>({content:'Apply'}));
 }
 assert.equal(panels[0].content,'Apply');
 assert.ok(panels[1].files.length);
 assert.deepEqual(panels[1].components[0].toJSON().components.map(c=>c.custom_id),['mg:open','mg:incomplete','create:open']);
});

test('private guide restricts division choices and rechecks permissions',async t=>{
 const db=new Database(':memory:');
 t.after(()=>db.close());
 const manager=require('./manageguild')({cfg,db});
 const create=require('./guilds').register({cfg,db});
 const {main,sub1}=cfg.games.animeCrusadersX.divisions;
 const cache=new Set([main.divisionRoleId]);
 const i={customId:'mg:open',user:{id:'staff'},member:{roles:{cache}},guildId:cfg.guildId,
  guild:{id:cfg.guildId,members:{fetch:async()=>{},cache:new Map()}},
  isChatInputCommand:()=>false,deferReply:async p=>assert.equal(p.ephemeral,true),
  editReply:p=>p,reply:p=>p};
 assert.equal((await manager.handle(i)).components.length,0);
 cache.add(main.officerRoleId);
 assert.match((await manager.handle(i)).embeds[0].data.title,/MOHGS Main/);
 assert.ok((await create({...i,customId:'create:open'})).ephemeral);
 cache.add(main.captainRoleId);
 assert.equal((await create({...i,customId:'create:open'})).components[0].toJSON().components[0].custom_id,'create:game');
 cache.add(sub1.divisionRoleId);
 const picker=await manager.handle({...i,customId:'mg:incomplete'});
 const select=picker.components[0].toJSON().components[0];
 assert.deepEqual(select.options.map(x=>x.value),['animeCrusadersX:main','animeCrusadersX:sub1']);
 const choose={...i,customId:select.custom_id,values:['animeCrusadersX:sub1'],deferUpdate:async()=>{}};
 assert.match((await manager.handle(choose)).embeds[0].data.title,/Missing info/);
 cache.delete(sub1.divisionRoleId);
 assert.match((await manager.handle(choose)).content,/denied/);
});

test('review guide links to the current review channels, including Link Start overrides',async()=>{
 const live=structuredClone(cfg);
 live.games.linkStart.reviewChannelId='123456789012345678';
 const option=commands(live).find(c=>c.name==='embed').options[0].choices.find(c=>c.value==='reviews');
 let sent;
 await postPanel({memberPermissions:{has:()=>true},options:{getString:()=>option.value},
  deferReply:async p=>assert.ok(p.ephemeral),editReply:async()=>{},
  channel:{send:async p=>{sent=p;return {url:'link'}}}},null,live);
 const links=sent.components[0].toJSON().components;
 assert.equal(links.length,3);
 for(const game of Object.values(live.games)){
  const link=links.find(b=>b.label===game.name);
  assert.equal(link.style,5);
  assert.equal(link.url,'https://discord.com/channels/'+live.guildId+'/'+game.reviewChannelId);
 }
 assert.ok(sent.files?.length);
 assert.match(sent.embeds[0].toJSON().description,/24 hours after submission/);
 assert.deepEqual(sent.allowedMentions.parse,[]);
});

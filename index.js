const {gamesFor,questions,readAnswers}=require('./recruitment');
const {Client,GatewayIntentBits,EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,StringSelectMenuBuilder,ModalBuilder,TextInputBuilder,TextInputStyle,ChannelType,PermissionFlagsBits,AttachmentBuilder}=require('discord.js');
const {art}=require('./visuals');
const brandEmojis=require('./brand-emojis');
class BrandEmbed extends EmbedBuilder {
  setTitle(value){return super.setTitle(brandEmojis.replace(value));}
  setDescription(value){return super.setDescription(brandEmojis.replace(value));}
  addFields(...fields){return super.addFields(...fields.map(f=>Array.isArray(f)?f.map(x=>({...x,name:brandEmojis.replace(x.name),value:brandEmojis.replace(x.value)})):{...f,name:brandEmojis.replace(f.name),value:brandEmojis.replace(f.value)}));}
}

const {normalizeTimezone}=require('./timezone');
const Database=require('better-sqlite3');const fs=require('fs');const path=require('path');require('dotenv').config();const cfg=require('./config');
fs.mkdirSync('data',{recursive:true});const db=new Database('data/applications.sqlite');db.pragma('journal_mode = WAL');
db.exec("CREATE TABLE IF NOT EXISTS applications(id INTEGER PRIMARY KEY,user_id TEXT,guild_id TEXT,game TEXT,division TEXT,username TEXT,status TEXT,channel_id TEXT,review_id TEXT,ticket_id TEXT,captain_id TEXT,reason TEXT,created_at INTEGER);CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY,application_id INTEGER,filename TEXT,filepath TEXT)");
if(!db.prepare('PRAGMA table_info(applications)').all().some(c=>c.name==='timezone'))db.exec('ALTER TABLE applications ADD COLUMN timezone TEXT');
for(const [column,type] of [...questions.slice(1).map(([key])=>[key,'TEXT']),['ticket_opened_at','INTEGER'],['ticket_warned_at','INTEGER'],['screenshot_at','INTEGER'],['captain_reminded_at','INTEGER'],['submitted_at','INTEGER'],['draft_activity_at','INTEGER'],['draft_reminded_at','INTEGER'],['crusader_hunt','TEXT'],['sentry_onslaught','TEXT'],['guild_events_participated','INTEGER'],['screenshot_count','INTEGER'],['review_sync_pending','INTEGER'],['decision_log_pending','INTEGER'],['decision_transcript','TEXT']])if(!db.prepare('PRAGMA table_info(applications)').all().some(c=>c.name===column))db.exec('ALTER TABLE applications ADD COLUMN '+column+' '+type);
// Keep the actual assigned role for historical admissions; preserve Casual preference for applications still in progress.
db.prepare("UPDATE applications SET division='casual' WHERE game='animeCrusadersX' AND division IN ('casual6','sub2') AND status IN ('draft','pending','review')").run();
db.prepare("UPDATE applications SET division='sub2' WHERE game='animeCrusadersX' AND division='casual6'").run();
db.exec("CREATE TABLE IF NOT EXISTS channel_cleanup (channel_id TEXT PRIMARY KEY);CREATE INDEX IF NOT EXISTS applications_active_idx ON applications(user_id,status);CREATE INDEX IF NOT EXISTS applications_status_idx ON applications(status,created_at);CREATE INDEX IF NOT EXISTS images_application_idx ON images(application_id)");
const APPLICANT_ROLES={animeCrusadersX:'1573595849957834922',animeAdventures:'1573596083672588288'};
const EXTRA_REVIEW_ROLE='1569966400062226512';
const WELCOME_ROLES=new Set(['1567572521782480977','1571768396897456220']);
const RECRUITMENT_LINK='https://discord.com/channels/1259733702280216638/1573248921021579374';
const isFull=(g,d)=>/\bfull\b/i.test(requirementText(g,d));
const reviewStaffRoles=a=>[div(a).captainRoleId,div(a).officerRoleId,a.game==='linkStart'?null:EXTRA_REVIEW_ROLE].filter(Boolean);
async function staffOverwrites(guild,a){
 const ids=[...new Set(reviewStaffRoles(a))];
 const roles=await guild.roles.fetch();
 const valid=ids.filter(id=>roles.has(id));
 for(const id of ids.filter(id=>!roles.has(id)))console.warn('Missing reviewer role in guild:',id,'application:',a.id);
 return valid.map(id=>({id,type:0,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]}));
}
process.on('unhandledRejection',err=>console.error('[Unhandled rejection]',err));
process.on('uncaughtException',err=>{console.error('[Uncaught exception]',err);process.exit(1);});

async function clearApplicantRole(a){
 const guild=await client.guilds.fetch(a.guild_id).catch(()=>null);
 const member=await guild?.members.fetch(a.user_id).catch(()=>null);
 if(db.prepare("SELECT id FROM applications WHERE user_id=? AND game=? AND id<>? AND status IN ('draft','pending','review')").get(a.user_id,a.game,a.id))return;
 const role=APPLICANT_ROLES[a.game];
 if(member&&role&&member.roles.cache.has(role))await member.roles.remove(role,'Application completed').catch(e=>console.warn('Applicant role removal failed:',e.message));
}
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent]});
const setup=require('./setup');
const configure=setup.setup(db,cfg.games);
const guilds=require('./guilds');
const createGuild=guilds.register({cfg,db});
const guildManager=require('./manageguild')({client,cfg,db});
const statistics=require('./statistics')({cfg,db,ensureRoster:guildManager.ensureRoster});
const get=id=>db.prepare('SELECT * FROM applications WHERE id=?').get(id), pics=id=>db.prepare('SELECT * FROM images WHERE application_id=?').all(id),game=a=>cfg.games[a.game],div=a=>game(a).divisions[a.division];
const publicName=d=>d.publicName||d.name;
const applicationDivision=a=>['draft','pending','review'].includes(a.status)?publicName(div(a)):div(a).name;
const eventParticipation=a=>a.guild_events_participated===0?'No':a.guild_events_participated===1||a.crusader_hunt!=null||a.sentry_onslaught!=null?'Yes':'Not recorded';
const applicationFields=a=>{
 if(a.game==='linkStart')return questions.slice(1).map(([key,name])=>({name,value:a[key]||'—',inline:true}));
 if(a.game!=='animeCrusadersX')return [];
 const participation=eventParticipation(a);
 const fields=[{name:'Participated in Guild Events',value:participation,inline:false}];
 if(participation==='Yes')fields.push({name:'Crusader Hunt kills',value:a.crusader_hunt??'Not recorded',inline:true},{name:'Sentry Onslaught kills',value:a.sentry_onslaught??'Not recorded',inline:true});
 return fields;
};
const normalizeKills=value=>typeof value==='string'&&/^\d{1,20}$/.test(value.trim())?value.trim().replace(/^0+(?=\d)/,''):null;
const busyApplications=new Set(),busyApplicants=new Set();
const isReviewer=(i,a)=>[div(a).captainRoleId,div(a).officerRoleId].some(id=>i.member.roles.cache.has(id));
const queueChannel=id=>{if(id)db.prepare('INSERT OR IGNORE INTO channel_cleanup(channel_id) VALUES(?)').run(id);};
async function deleteQueuedChannel(id){if(!id)return;queueChannel(id);try{const ch=await client.channels.fetch(id);if(ch)await ch.delete('Application channel cleanup');db.prepare('DELETE FROM channel_cleanup WHERE channel_id=?').run(id);}catch(e){if(e.code===10003)db.prepare('DELETE FROM channel_cleanup WHERE channel_id=?').run(id);else console.warn('Channel cleanup will retry:',id,e.message);}}
const button=(id,label,style=ButtonStyle.Secondary)=>{const custom=brandEmojis.buttonEmoji(label);const b=new ButtonBuilder().setCustomId(id).setLabel(custom?custom.label:label).setStyle(style);if(custom)b.setEmoji(custom.emoji);return b;};
const say=brandEmojis.replace;
const row=(...xs)=>new ActionRowBuilder().addComponents(...xs);
const channelUrl=(guildId,channelId)=>'https://discord.com/channels/'+guildId+'/'+channelId;
const channelLinkReply=(guildId,channelId,message,label)=>({content:message+'\n[Open channel]('+channelUrl(guildId,channelId)+')',components:[row(new ButtonBuilder().setLabel(label).setEmoji(brandEmojis.icon('arrow')).setStyle(ButtonStyle.Link).setURL(channelUrl(guildId,channelId)))],allowedMentions:{parse:[]}});
const embed=a=>new BrandEmbed().setColor(a.status==='accepted'?0x42c889:a.status==='rejected'||a.status==='closed'?0xed6071:a.status==='review'?0xe9bb3e:0x4c9fff).setTitle('📋 MOHGS Application #'+a.id).addFields({name:'👤 Player',value:'<@'+a.user_id+'>',inline:true},{name:'🎮 Roblox',value:a.username||'—',inline:true},...(a.game==='linkStart'?[]:[{name:'🕒 Timezone',value:a.timezone||'Not set',inline:true}]),{name:'🕹️ Game',value:game(a).name,inline:true},{name:'🛡️ Division',value:applicationDivision(a),inline:true},{name:'📌 Status',value:a.status.toUpperCase(),inline:true},...applicationFields(a)).setTimestamp(a.created_at);
const panelEmbed=()=>new BrandEmbed().setColor(0xB266F2).setTitle(brandEmojis.token('spark')+' MOHGS | Guild Recruitment').setDescription('🎟️ **Guild applications**\nApply to a guild or view the recruitment requirements.').setImage('attachment://mohgs-recruitment.gif').setFooter({text:'Hosted by Daenerys'});
const available=i=>gamesFor(cfg.games,i.member.roles.cache);
const eligible=(i,key)=>available(i).some(([k])=>k===key);
const roleNotice='Select your game role on the server first, then try again. If you already have a role, contact a captain.';
const gameMenu=(games,id)=>row(new StringSelectMenuBuilder().setCustomId(id).setPlaceholder('Select your game').addOptions(games.map(([value,g])=>({label:g.name,value}))));
function chooseGame(i,key,initial){
 const respond=payload=>initial?i.reply({...payload,ephemeral:true}):i.update(payload);
 const games=available(i);
 if(!games.length)return respond({content:roleNotice,components:[]});
 if(!key&&games.length>1)return respond({content:say('🎮 Choose your game'),components:[gameMenu(games,'choosegame')]});
 key??=games[0][0];
 if(!eligible(i,key))return respond({content:roleNotice,components:[]});
 const game=cfg.games[key];
 if(key==='linkStart'){
  const d=game.divisions.main;
  if(![game.reviewChannelId,game.logsChannelId,d.captainRoleId].every(Boolean))
   return respond({content:'Link Start applications are not configured yet. Please contact a server administrator.',components:[]});
  const modal=new ModalBuilder().setCustomId('linkApply').setTitle('Link Start • Guild Application');
  for(const [id,label,max] of questions)modal.addComponents(row(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setMaxLength(max).setRequired(true)));
  return i.showModal(modal);
 }
 return respond({content:say('🛡️ **'+game.name+'** — Choose a division'),components:[row(new StringSelectMenuBuilder().setCustomId('choosediv:'+key).setPlaceholder('Division').addOptions(Object.entries(game.divisions).filter(([,d])=>!d.assignmentOnly).map(([value,d])=>({label:publicName(d),value}))))]});
}

async function createLinkTicket(i,values){
 const guild=i.guild,g=cfg.games.linkStart,d=g.divisions.main;
 const [category,review,logs,roles]=await Promise.all([
  ...[cfg.ticketCategoryId,g.reviewChannelId,g.logsChannelId].map(id=>guild.channels.fetch(id)),
  guild.roles.fetch()
 ]);
 if(category?.type!==ChannelType.GuildCategory||!review?.send||!logs?.send||
    !d.captainRoleId||![d.captainRoleId,d.officerRoleId].filter(Boolean).every(id=>id!==guild.id&&roles.has(id)))
  return i.editReply('Link Start setup is incomplete. Please contact an administrator.');
 const now=Date.now();
 const id=db.prepare(`INSERT INTO applications(user_id,guild_id,game,division,username,character_name,player_level,lives_left,hero_class,status,created_at,submitted_at,screenshot_count)
  VALUES(?,?,'linkStart','main',?,?,?,?,?,'pending',?,?,0)`).run(i.user.id,guild.id,...values,now,now).lastInsertRowid;
 busyApplications.add(id);
 let ch;
 try{
  const allow=[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory];
  ch=await guild.channels.create({name:'ticket-'+id,type:ChannelType.GuildText,parent:category.id,permissionOverwrites:[
   {id:guild.id,type:0,deny:[PermissionFlagsBits.ViewChannel]},
   {id:i.user.id,type:1,allow},
   {id:client.user.id,type:1,allow:[...allow,PermissionFlagsBits.ManageChannels]},
   ...[...new Set([d.captainRoleId,d.officerRoleId].filter(Boolean))].map(id=>({id,type:0,allow}))
  ]});
  db.prepare("UPDATE applications SET status='review',ticket_id=?,ticket_opened_at=?,review_sync_pending=1 WHERE id=?").run(ch.id,now,id);
  await ch.send({content:'<@'+i.user.id+'> Your Link Start application is ready for review.',allowedMentions:{users:[i.user.id]},
   embeds:[embed(get(id))],components:[row(button('accept:'+id,'Accept',ButtonStyle.Success),button('reject:'+id,'Reject',ButtonStyle.Danger),button('close:'+id,'Close'))]});
 }catch(e){
  db.prepare("UPDATE applications SET status='cancelled',review_sync_pending=0 WHERE id=?").run(id);
  await deleteQueuedChannel(ch?.id);
  throw e;
 }finally{busyApplications.delete(id);}
 await refresh(get(id));
 return i.editReply(channelLinkReply(guild.id,ch.id,'Your Link Start application has been submitted.','Open Ticket'));
}

const requirementText=(gameKey,divisionKey)=>{
 if(gameKey==='animeAdventures')return 'Information coming soon.';
 if(gameKey==='animeCrusadersX'){
  if(divisionKey==='main')return 'Recruitment is open.';
  if(divisionKey==='sub1')return 'Applicants must own the required meta Crusaders for guild events and remain active.';
  if(divisionKey==='casual')return 'Casual gameplay is welcome, but event participation is required.';
 }
 return 'Requirements coming soon.';
};
const infoEmbed=key=>{
 const g=cfg.games[key];
 if(key==='linkStart')return new BrandEmbed().setColor(0x8469ed).setTitle('Link Start • Guild Application').setDescription('Enter your Roblox username, character name, level, remaining lives and hero class. Your private ticket opens immediately. No screenshots required.');
 const list=Object.entries(g.divisions).filter(([,d])=>!d.assignmentOnly).map(([divisionKey,d])=>'**'+publicName(d)+'**\n'+requirementText(key,divisionKey)+(d.requirementsUrl?'\n'+d.requirementsUrl:'')).join('\n\n');
 return new BrandEmbed().setColor(key==='animeAdventures'?0x8469ed:0xe65fa8).setTitle(brandEmojis.token('info')+' '+g.name+' | Guild Information').setDescription(brandEmojis.token('shield')+' **Divisions & Requirements**\n\n'+list+'\n\n'+brandEmojis.token('form')+' **How to Apply**\n• Select a division\n• Enter your Roblox username and timezone'+(key==='animeCrusadersX'?'\n• Answer whether you have participated in guild events. If yes, enter your Crusader Hunt and Sentry Onslaught kill counts':'')+'\n• Upload 1–5 unit screenshots\n• Press **Submit Application**').setFooter({text:'Hosted by Daenerys'});
};
const cardFile=async (kind,a)=>new AttachmentBuilder(await art(kind,a?{discord:a.user_id,username:a.username,game:game(a).name,division:applicationDivision(a),status:a.status.toUpperCase()}:{}),{name:kind==='panel'?'mohgs-recruitment.gif':kind==='draft'?'mohgs-draft.png':kind==='review'?'mohgs-review.png':'mohgs-application.png'});
const reviewEmbed=a=>new BrandEmbed().setColor(a.status==='accepted'?0x42c889:a.status==='rejected'||a.status==='closed'?0xed6071:a.status==='review'?0xe9bb3e:0x4c9fff).setTitle((a.status==='pending'?'🕒':a.status==='review'?'🔎':a.status==='accepted'?'✅':'❌')+' Application #'+a.id+'  •  '+(a.status==='review'?'IN REVIEW':a.status.toUpperCase())).setDescription('👤 Applicant: <@'+a.user_id+'>\n📸 Screenshots: **'+(a.screenshot_count??pics(a.id).length)+'**\n🕒 Timezone: **'+(a.timezone||'Not set')+'**').addFields(...applicationFields(a)).setImage('attachment://mohgs-review.png').setFooter({text:'Hosted by Daenerys'});
const reviewButtons=a=>a.game==='linkStart'?row(button('watch:'+a.id,'Open Ticket',ButtonStyle.Primary).setDisabled(a.status!=='review'||!a.ticket_id)):row(button('open:'+a.id,'Open Ticket',ButtonStyle.Primary).setDisabled(a.status!=='pending'),button('units:'+a.id,'View Units',ButtonStyle.Secondary).setDisabled(!['pending','review'].includes(a.status)),button('watch:'+a.id,'Watch Ticket',ButtonStyle.Secondary).setDisabled(a.status!=='review'||!a.ticket_id));
const shotName=(p,id,index)=>'unit-'+id+'-'+index+(p.filepath.endsWith('.webp')?'.webp':'.png');
const screenshotPayload=id=>{const files=[],embeds=[];const shots=pics(id).filter(p=>fs.existsSync(p.filepath)).slice(0,5);for(let index=0;index<shots.length;index++){const p=shots[index];const name=shotName(p,id,index);files.push(new AttachmentBuilder(p.filepath,{name}));embeds.push(new BrandEmbed().setColor(0xB266F2).setTitle(brandEmojis.token('camera')+' Unit Screenshot '+(index+1)+' / '+shots.length).setImage('attachment://'+name));}return {files,embeds};};
const unitPage=(id,page=0)=>{
  const shots=pics(id).filter(p=>fs.existsSync(p.filepath)).slice(0,5);
  if(!shots.length)return null;
  const index=Math.max(0,Math.min(shots.length-1,Number(page)||0));
  const filename=shotName(shots[index],id,index);
  return {
    embeds:[new BrandEmbed().setColor(0xB266F2).setTitle('📸 Unit Screenshot '+(index+1)+' / '+shots.length).setImage('attachment://'+filename).setFooter({text:'Hosted by Daenerys'})],
    files:[new AttachmentBuilder(shots[index].filepath,{name:filename})],
    components:[row(
      button('unitpage:'+id+':'+(index-1),'◀ Previous',ButtonStyle.Secondary).setDisabled(index===0),
      button('unitpage:'+id+':'+(index+1),'Next ▶',ButtonStyle.Primary).setDisabled(index===shots.length-1)
    )]
  };
};
const active=user=>db.prepare("SELECT * FROM applications WHERE user_id=? AND status IN ('draft','pending','review')").get(user);
const activeMessage=(a,guildId)=>a.status==='review'&&a.ticket_id?channelLinkReply(guildId,a.ticket_id,'You already have an open ticket.','Open Ticket'):a.status==='draft'&&a.channel_id?channelLinkReply(guildId,a.channel_id,'**You already have an unfinished application.**\nOpen your private channel to complete it.','Continue Application'):{content:'You already have an active application. Please wait for the recruitment team to review it.'};
async function reviewPayload(a){
 if(a.game==='linkStart')return {embeds:[embed(a)],components:[reviewButtons(a)],allowedMentions:{parse:[]}};
 const e=reviewEmbed(a);try{return {embeds:[e],files:[await cardFile('review',a)],components:[reviewButtons(a)],allowedMentions:{parse:[]}};}catch(err){console.warn('Review artwork failed:',err.message);return {embeds:[e.setImage(null).addFields({name:'Division',value:applicationDivision(a)},{name:'Roblox',value:a.username||'—'})],components:[reviewButtons(a)],allowedMentions:{parse:[]}};}
}
async function refresh(a){
 try{
  const live=['pending','review'].includes(a.status);
  if(!a.review_id&&!live)return;
  const c=await client.channels.fetch(game(a).reviewChannelId);
  let message=null;
  if(a.review_id){try{message=await c.messages.fetch(a.review_id);}catch(e){if(e.code!==10008)throw e;}}
  if(message)await message.edit({...await reviewPayload(a),attachments:[]});
  else if(live){message=await c.send(await reviewPayload(a));db.prepare('UPDATE applications SET review_id=? WHERE id=?').run(message.id,a.id);}
  db.prepare('UPDATE applications SET review_sync_pending=0 WHERE id=?').run(a.id);
 }catch(e){db.prepare('UPDATE applications SET review_sync_pending=1 WHERE id=?').run(a.id);console.warn('Review refresh failed:',a.id,e.message);}
}
async function collectTranscript(a,status,reason,actor){
 const lines=['Application #'+a.id,'Player '+a.user_id,'Roblox '+a.username,...(a.game==='linkStart'?[]:['Timezone '+(a.timezone||'Not set')]),'Game '+game(a).name,'Division '+div(a).name,'Status '+status,'Reviewer '+actor.id,'Reason '+(reason||''),...applicationFields(a).map(field=>field.name+': '+field.value)];
 try{if(a.ticket_id){const ch=await client.channels.fetch(a.ticket_id);let before;const pages=[];for(let n=0;n<10;n++){const batch=await ch.messages.fetch({limit:100,...(before?{before}:{})});if(!batch.size)break;pages.unshift([...batch.values()].reverse().map(m=>new Date(m.createdTimestamp).toISOString()+' '+m.author.tag+': '+m.content+' '+[...m.attachments.values()].map(x=>x.url).join(' ')));before=batch.last().id;if(batch.size<100)break;}lines.push(...pages.flat());}}catch(e){lines.push('Transcript incomplete: '+e.message);}
 return lines.join('\n').slice(0,250000);
}
async function sendDecisionLog(a){
 if(!a.decision_log_pending)return true;
 try{const log=await client.channels.fetch(game(a).logsChannelId);await log.send({embeds:[embed(a).setTitle('Application '+a.status.toUpperCase()).addFields({name:'Reviewed by',value:a.captain_id?'<@'+a.captain_id+'>':'Automatic'},{name:'Reason',value:(a.reason||'—').slice(0,1024)})],files:[new AttachmentBuilder(Buffer.from(a.decision_transcript||'Application #'+a.id),{name:'application-'+a.id+'.txt'})],allowedMentions:{parse:[]}});db.prepare('UPDATE applications SET decision_log_pending=0,decision_transcript=NULL WHERE id=?').run(a.id);return true;}catch(e){console.warn('Decision log queued for retry:',a.id,e.message);return false;}
}
const admissionRoles=a=>[...new Set([div(a).divisionRoleId,div(a).memberRoleId].filter(Boolean))];
const manualAdmission=a=>a.game==='linkStart'&&!div(a).divisionRoleId&&!div(a).memberRoleId;
async function resolve(a,status,reason,actor){
 const transcript=await collectTranscript(a,status,reason,actor);
 if(status==='accepted'&&!manualAdmission(a)){
  const guild=await client.guilds.fetch(a.guild_id);
  const member=await guild.members.fetch({user:a.user_id,force:true});
  const ids=admissionRoles(a);
  if(!div(a).divisionRoleId||(a.game!=='linkStart'&&ids.length!==2))throw Error('Check the division role configuration.');
  const roles=await guild.roles.fetch();
  if(!member.manageable||ids.some(id=>!roles.get(id)?.editable))throw Error('Cannot assign roles. Check bot permissions and role hierarchy.');
  await member.roles.add(ids,'Guild admission by '+actor.id);
 }
 const changed=db.prepare("UPDATE applications SET status=?,reason=?,captain_id=?,division=?,review_sync_pending=1,decision_log_pending=1,decision_transcript=? WHERE id=? AND status='review'").run(status,reason||'',actor.id,a.division,transcript,a.id);
 if(!changed.changes)throw Error('Application is no longer in review.');
 a=get(a.id);queueChannel(a.ticket_id);queueChannel(a.channel_id);
 await clearApplicantRole(a).catch(e=>console.warn('Applicant role cleanup failed:',e.message));
 await refresh(a).catch(e=>console.warn('Review refresh failed:',e.message));
 await deleteQueuedChannel(a.ticket_id);await deleteQueuedChannel(a.channel_id);
 const logged=await sendDecisionLog(a);
 await client.users.fetch(a.user_id).then(u=>u.send('Your '+game(a).name+' application was **'+status+'**.'+(reason?' Reason: '+reason:''))).catch(()=>{});
 return logged;
}
client.on('guildMemberUpdate',async(oldMember,newMember)=>{try{
 if(newMember.guild.id!==cfg.guildId||newMember.user.bot)return;
 const gained=[...WELCOME_ROLES,...Object.values(cfg.games).map(g=>g.roleId).filter(Boolean)].some(id=>!oldMember.roles.cache.has(id)&&newMember.roles.cache.has(id));
 if(!gained)return;
 const embed=new BrandEmbed().setColor(0x9872e7).setTitle('Welcome to MOHGS!')
 .setDescription('Hello and welcome to **MOHGS**!\n\nInterested in joining a guild for your selected games? Visit our [Guild Recruitment channel]('+RECRUITMENT_LINK+') and submit an application.')
 .setFooter({text:'MOHGS • Guild Recruitment'});
 await newMember.send({embeds:[embed]}).catch(e=>console.warn('Welcome DM not delivered:',e.message));
}catch(err){console.error('Member welcome handler failed:',err);}
});
const sharp=require('sharp');
const MAX_IMAGE_BYTES=10*1024*1024;
async function downloadImage(file){
 if(file.size>MAX_IMAGE_BYTES)throw Error('Image exceeds 10 MB.');
 const response=await fetch(file.url,{signal:AbortSignal.timeout(20000)});
 if(!response.ok||!response.body)throw Error('Image download failed.');
 if(Number(response.headers.get('content-length'))>MAX_IMAGE_BYTES){await response.body.cancel();throw Error('Image exceeds 10 MB.');}
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_IMAGE_BYTES){await reader.cancel();throw Error('Image exceeds 10 MB.');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return sharp(Buffer.concat(chunks,size),{limitInputPixels:25000000}).rotate().resize({width:2000,height:2000,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer();
}
client.on('messageCreate',async m=>{try{if(!m.guild||m.guild.id!==cfg.guildId||m.author.bot)return;const a=db.prepare("SELECT * FROM applications WHERE channel_id=? AND status='draft'").get(m.channel.id);if(!a||a.user_id!==m.author.id||Date.now()-a.created_at>=DRAFT_LIFETIME)return;db.prepare("UPDATE applications SET draft_activity_at=?,draft_reminded_at=NULL WHERE id=? AND status='draft'").run(Date.now(),a.id);let saved=0;for(const file of m.attachments.values()){if(!file.contentType?.startsWith('image/')||pics(a.id).length>=5)continue;try{const bytes=await downloadImage(file);if(get(a.id)?.status!=='draft'||busyApplications.has(a.id)||pics(a.id).length>=5)break;const dir='data/images/'+a.id;fs.mkdirSync(dir,{recursive:true});const dest=path.join(dir,file.id+'.webp');fs.writeFileSync(dest,bytes);db.prepare('INSERT INTO images(application_id,filename,filepath) VALUES(?,?,?)').run(a.id,file.name,dest);saved++;}catch(e){await m.reply(e.message);}}
 if(saved){
  const count=pics(a.id).length;
  await m.channel.send({content:'**'+count+'/5 screenshots received.** Press **Submit Application** to finish. This draft expires one hour after it was opened.',allowedMentions:{parse:[]}}).catch(console.error);
  db.prepare('UPDATE applications SET screenshot_at=COALESCE(screenshot_at,?) WHERE id=? AND status=\'draft\'').run(Date.now(),a.id);
 }
 }catch(err){console.error('Screenshot message handler failed:',err);}
});
client.on('interactionCreate',async i=>{let lockedId=null,lockedUser=null;try{if(!i.inGuild()||i.guildId!==cfg.guildId){if(i.isRepliable())await i.reply({content:'This bot is available only on the MOHGS Discord server.',ephemeral:true}).catch(()=>{});return;}
if((i.isChatInputCommand()&&i.commandName==='createguild')||i.customId?.startsWith('create:'))return await createGuild(i);
if(i.isChatInputCommand()&&i.commandName==='recruitmentsetup')return await configure(i);
if((i.isChatInputCommand()&&['guildmanagement','guildsetroblox','guildsettimezone','guildprofile'].includes(i.commandName))||i.customId?.startsWith('mg:')){await guildManager.handle(i);return;}
if(i.isChatInputCommand()&&i.commandName==='statistic'){await statistics.show(i);return;}
if(i.isChatInputCommand()&&(i.commandName==='createguildapp'||i.commandName==='panel')){if(!i.memberPermissions.has(PermissionFlagsBits.Administrator))return i.reply({content:'Admins only',ephemeral:true});await i.deferReply({ephemeral:true});await i.channel.send({embeds:[panelEmbed()],files:[await cardFile('panel')],components:[row(button('apply','🎟️ Apply',ButtonStyle.Primary),button('guildinfo','📋 Requirements',ButtonStyle.Secondary))]});return i.editReply('Recruitment panel posted successfully.');}
if(i.isButton()&&i.customId==='guildinfo'||i.isStringSelectMenu()&&i.customId==='guildinfo:choose'){
 const games=available(i),key=i.values?.[0]||games[0]?.[0];
 const payload=!eligible(i,key)?{content:roleNotice,components:[],embeds:[]}:
  {content:null,embeds:[infoEmbed(key)],components:games.length>1?[gameMenu(games,'guildinfo:choose')]:[]};
 return i.isButton()?i.reply({...payload,ephemeral:true}):i.update(payload);
}
if(i.isButton()&&['apply','notread'].includes(i.customId)||i.isStringSelectMenu()&&i.customId==='choosegame'){
 const existing=active(i.user.id);
 if(existing)return i.reply({...activeMessage(existing,i.guildId),ephemeral:true});
 return await chooseGame(i,i.values?.[0],i.customId==='apply');
}
if(i.isModalSubmit()&&i.customId==='linkApply'){
 if(!eligible(i,'linkStart'))return i.reply({content:roleNotice,ephemeral:true});
 const answer=readAnswers(i.fields);
 if(answer.error)return i.reply({content:answer.error,ephemeral:true});
 if(busyApplicants.has(i.user.id))return i.reply({content:'Your application is being created.',ephemeral:true});
 busyApplicants.add(i.user.id);lockedUser=i.user.id;
 await i.deferReply({ephemeral:true});
 const existing=active(i.user.id);
 if(existing)return i.editReply(activeMessage(existing,i.guildId));
 return await createLinkTicket(i,answer.values);
}
if(/^(choosediv|read|guild-events|name):/.test(i.customId)){
 const key=i.customId.split(':')[1];
 if(key==='linkStart'||!eligible(i,key))return i.reply({content:roleNotice,ephemeral:true});
}



if(i.isStringSelectMenu()&&i.customId.startsWith('choosediv:')){const g=i.customId.split(':')[1],d=i.values[0],v=cfg.games[g].divisions[d];if(!v||v.assignmentOnly||isFull(g,d))return i.update({content:'This division is currently full and is not accepting applications.',components:[]});return i.update({content:say('📋 Requirements for **'+publicName(v)+'**\n\n'+requirementText(g,d)+(v.requirementsUrl?'\n'+v.requirementsUrl:'')+'\n\nPlease confirm that you have read the requirements.'),components:[row(button('read:'+g+':'+d,'Continue',ButtonStyle.Success),button('notread','Go Back'))]});}

if(i.isButton()&&(i.customId.startsWith('read:')||i.customId.startsWith('guild-events:'))){
 const [step,g,d,answer]=i.customId.split(':');
 if(!cfg.games[g]?.divisions[d]||cfg.games[g].divisions[d].assignmentOnly||isFull(g,d))return i.reply({content:'This division is not accepting applications.',ephemeral:true});
 const existing=active(i.user.id);if(existing)return i.reply({...activeMessage(existing,i.guildId),ephemeral:true});
 if(g==='animeCrusadersX'&&step==='read')return i.update({content:say('🎮 **Guild Event Experience**\n\nHave you participated in guild events before, such as **Crusader Hunt** or **Sentry Onslaught**?\n\nIf you have never participated, select No. You can still apply.'),components:[row(button('guild-events:'+g+':'+d+':yes','Yes',ButtonStyle.Success),button('guild-events:'+g+':'+d+':no','No',ButtonStyle.Secondary),button('notread','Go Back'))]});
 if(step==='guild-events'&&(g!=='animeCrusadersX'||!['yes','no'].includes(answer)))return i.reply({content:'Please start a new application.',ephemeral:true});
 const modal=new ModalBuilder().setCustomId('name:'+g+':'+d+(g==='animeCrusadersX'?':'+answer:'')).setTitle('Guild Application');
 modal.addComponents(row(new TextInputBuilder().setCustomId('username').setLabel('Roblox username').setStyle(TextInputStyle.Short).setRequired(true)),row(new TextInputBuilder().setCustomId('timezone').setLabel('Timezone (example: GMT+3)').setPlaceholder('GMT+3').setStyle(TextInputStyle.Short).setMinLength(4).setMaxLength(9).setRequired(true)));
 if(g==='animeCrusadersX'&&answer==='yes')for(const [id,label] of [['crusader_hunt','Crusader Hunt kills'],['sentry_onslaught','Sentry Onslaught kills']])modal.addComponents(row(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setPlaceholder('Enter 0 if none').setMinLength(1).setMaxLength(20).setRequired(true)));
 return i.showModal(modal);
}
if(i.isModalSubmit()&&i.customId.startsWith('name:')){const existing=active(i.user.id);if(existing)return i.reply({...activeMessage(existing,i.guildId),ephemeral:true});const [,g,d,answer]=i.customId.split(':');if(!cfg.games[g]?.divisions[d]||cfg.games[g].divisions[d].assignmentOnly||isFull(g,d))return i.reply({content:'This division is currently full and cannot accept applications.',ephemeral:true});const username=i.fields.getTextInputValue('username').trim();if(!/^[a-zA-Z0-9_]{3,20}$/.test(username))return i.reply({content:'Invalid Roblox username.',ephemeral:true});const timezone=normalizeTimezone(i.fields.getTextInputValue('timezone'));if(!timezone)return i.reply({content:'Invalid timezone. Use a format such as GMT+3, GMT-5, or GMT+5:30.',ephemeral:true});let participated=null,hunt=null,onslaught=null;
 if(g==='animeCrusadersX'){
  // Old forms opened before the update had both kill fields and no answer suffix.
  if(answer==='no')participated=0;
  else if(answer==='yes'||(!answer&&i.fields.fields.has('crusader_hunt')&&i.fields.fields.has('sentry_onslaught'))){
   participated=1;hunt=normalizeKills(i.fields.getTextInputValue('crusader_hunt'));onslaught=normalizeKills(i.fields.getTextInputValue('sentry_onslaught'));
   if(hunt===null||onslaught===null)return i.reply({content:'Enter a non-negative whole number for each event (e.g. 0, 25, 1500). Please reopen the application form and try again.',ephemeral:true});
  }else return i.reply({content:'Please reopen the application and answer the guild event question.',ephemeral:true});
 }if(busyApplicants.has(i.user.id))return i.reply({content:'Your application is being created.',ephemeral:true});busyApplicants.add(i.user.id);lockedUser=i.user.id;await i.deferReply({ephemeral:true});const existingAfterLock=active(i.user.id);if(existingAfterLock)return i.editReply(activeMessage(existingAfterLock,i.guildId));const category=await i.guild.channels.fetch(cfg.ticketCategoryId).catch(()=>null);if(!category||category.type!==ChannelType.GuildCategory)return i.editReply('Ticket category is missing or invalid. Please contact an administrator.');const id=db.prepare("INSERT INTO applications(user_id,guild_id,game,division,username,timezone,crusader_hunt,sentry_onslaught,guild_events_participated,status,created_at,draft_activity_at) VALUES(?,?,?,?,?,?,?,?,?,'draft',?,?)").run(i.user.id,i.guildId,g,d,username,timezone,hunt,onslaught,participated,Date.now(),Date.now()).lastInsertRowid;let ch;try{ch=await i.guild.channels.create({name:'apply-'+id,type:ChannelType.GuildText,parent:cfg.ticketCategoryId,permissionOverwrites:[{id:i.guild.roles.everyone.id,type:0,deny:[PermissionFlagsBits.ViewChannel]},{id:i.user.id,type:1,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.AttachFiles]},{id:client.user.id,type:1,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ManageChannels,PermissionFlagsBits.SendMessages]}]});db.prepare('UPDATE applications SET channel_id=? WHERE id=?').run(ch.id,id);const applicantRole=APPLICANT_ROLES[g];
 if(applicantRole)await i.member.roles.add(applicantRole,'Opened guild application').catch(e=>console.warn('Could not assign applicant role:',e.message));
 await ch.send({content:'<@'+i.user.id+'>',allowedMentions:{users:[i.user.id]},embeds:[new BrandEmbed().setColor(0xB266F2).setTitle('📋 Your Guild Application').setDescription('🕒 **Timezone:** '+timezone+'\n📸 Upload **1–5 screenshots** of your units in this private channel. When ready, press **Submit Application**. This draft expires in 1 hour.').addFields(...applicationFields(get(id))).setImage('attachment://mohgs-draft.png')],files:[new AttachmentBuilder(await art('draft',{username,game:cfg.games[g].name,division:publicName(cfg.games[g].divisions[d])}),{name:'mohgs-draft.png'})],components:[row(button('submit:'+id,'✅ Submit Application',ButtonStyle.Success),button('cancel:'+id,'Cancel',ButtonStyle.Danger))]});}catch(e){db.prepare("UPDATE applications SET status='cancelled',reason='Draft creation failed' WHERE id=?").run(id);await clearApplicantRole(get(id)).catch(()=>{});await deleteQueuedChannel(ch?.id);throw e;}return i.editReply(channelLinkReply(i.guildId,ch.id,say('📸 **Your application channel is ready.**\nUpload 1–5 unit screenshots, then press **Submit Application**.'),'Upload Screenshots'));}
if(!i.isButton()&&!i.isModalSubmit()&&!i.isStringSelectMenu())return;
const parts=i.customId.split(':'),action=parts[0],id=Number(action==='reason'?parts[2]:parts[1]),a=get(id);if(!a)return;
if((a.status==='draft'&&Date.now()-a.created_at>=DRAFT_LIFETIME)||( ['pending','review'].includes(a.status)&&Date.now()-(a.submitted_at??a.created_at)>=TICKET_LIFETIME))return i.reply({content:'This application has expired and will be removed automatically.',ephemeral:true});
if(['cancel','submit','open','confirm','reason','move'].includes(action)){if(busyApplications.has(id))return i.reply({content:'This application is being processed. Try again.',ephemeral:true});busyApplications.add(id);lockedId=id;}
if(action==='cancel'){if(i.user.id!==a.user_id||a.status!=='draft'||i.channelId!==a.channel_id)return i.reply({content:'You cannot perform this action.',ephemeral:true});db.prepare("UPDATE applications SET status='cancelled' WHERE id=?").run(id);await i.reply({content:'Application cancelled.',ephemeral:true});await clearApplicantRole(a).catch(e=>console.warn('Applicant role cleanup failed:',e.message));return deleteQueuedChannel(a.channel_id);}
if(action==='submit'){if(!eligible(i,a.game))return i.reply({content:roleNotice,ephemeral:true});if(i.user.id!==a.user_id||a.status!=='draft'||i.channelId!==a.channel_id)return i.reply({content:'You cannot perform this action.',ephemeral:true});if(!pics(id).some(p=>fs.existsSync(p.filepath)))return i.reply({content:'Upload at least one screenshot first.',ephemeral:true});await i.deferReply({ephemeral:true});const review=await client.channels.fetch(game(a).reviewChannelId);const submittedAt=Date.now(),count=pics(id).filter(p=>fs.existsSync(p.filepath)).length;const current={...a,status:'pending',submitted_at:submittedAt,screenshot_count:count};const msg=await review.send(await reviewPayload(current));try{db.prepare("UPDATE applications SET status='pending',submitted_at=?,screenshot_count=?,review_id=? WHERE id=?").run(submittedAt,count,msg.id,id);}catch(e){await msg.delete().catch(()=>{});throw e;}queueChannel(a.channel_id);await i.editReply(say('✅ Application submitted successfully. The recruitment team will review it within 24 hours, or it will expire.')).catch(()=>{});return deleteQueuedChannel(a.channel_id);}
const allowed=i.memberPermissions.has(PermissionFlagsBits.Administrator)||reviewStaffRoles(a).some(role=>i.member.roles.cache.has(role));if(a.game==='linkStart'&&(!isReviewer(i,a)||i.user.id===a.user_id))return i.reply({content:'Only another Link Start captain or officer can review this ticket.',ephemeral:true});if(!allowed)return i.reply({content:'Only authorized recruitment staff can perform this action.',ephemeral:true});
if(action==='units'||action==='unitpage'){if(!['pending','review'].includes(a.status))return i.reply({content:'Screenshots unavailable.',ephemeral:true});const page=unitPage(id,action==='unitpage'?Number(parts[2]):0);if(!page)return i.reply({content:'No screenshots uploaded.',ephemeral:true});if(action==='unitpage')return i.update({...page,attachments:[],allowedMentions:{parse:[]}});return i.reply({...page,ephemeral:true,allowedMentions:{parse:[]}});}
if(action==='watch'){
 if(!isReviewer(i,a))return i.reply({content:'Only captains and officers for this game can watch tickets.',ephemeral:true});
 if(a.status!=='review'||!a.ticket_id)return i.reply({content:'This ticket is no longer active.',ephemeral:true});
 await i.deferReply({ephemeral:true});
 const ch=await i.guild.channels.fetch(a.ticket_id).catch(()=>null);
 if(!ch)return i.editReply('Ticket unavailable.');
 if(!ch.permissionsFor(i.member)?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ReadMessageHistory])){
  const roleIds=[div(a).captainRoleId,div(a).officerRoleId].filter(id=>i.member.roles.cache.has(id));
  for(const role of roleIds)await ch.permissionOverwrites.edit(role,{ViewChannel:true,ReadMessageHistory:true});
 }
 if(!ch.permissionsFor(i.member)?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ReadMessageHistory]))return i.editReply('Ticket access is blocked by channel permissions. Contact an administrator.');
 return i.editReply(channelLinkReply(i.guildId,ch.id,a.captain_id?'**Currently reviewing:** <@'+a.captain_id+'>':'**Link Start application**','Go to Ticket'));
}
if(action==='open'){if(a.status!=='pending')return i.reply({content:'This application is already being reviewed or is no longer active.',ephemeral:true});await i.deferReply({ephemeral:true});const category=await i.guild.channels.fetch(cfg.ticketCategoryId).catch(()=>null);if(!category||category.type!==ChannelType.GuildCategory)throw Error('Configured ticket category is missing or is not a category');let ch;try{ch=await i.guild.channels.create({name:'ticket-'+id,type:ChannelType.GuildText,parent:category.id,permissionOverwrites:[{id:i.guild.roles.everyone.id,type:0,deny:[PermissionFlagsBits.ViewChannel]},{id:a.user_id,type:1,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]},...(await staffOverwrites(i.guild,a)),{id:i.user.id,type:1,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]},{id:client.user.id,type:1,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ManageChannels,PermissionFlagsBits.SendMessages]}]});await ch.send({content:'<@'+a.user_id+'> <@'+i.user.id+'>',embeds:[embed({...a,status:'review'})],components:[row(button('accept:'+id,'Accept & Assign Roles',ButtonStyle.Success),button('reject:'+id,'Reject',ButtonStyle.Danger),button('transfer:'+id,'Transfer').setDisabled(Object.entries(game(a).divisions).filter(([key,d])=>key!==a.division&&!d.assignmentOnly&&!isFull(a.game,key)).length===0),button('close:'+id,'Close'))]});db.prepare("UPDATE applications SET status='review',ticket_id=?,captain_id=?,ticket_opened_at=?,ticket_warned_at=NULL,captain_reminded_at=NULL WHERE id=?").run(ch.id,i.user.id,Date.now(),id);}catch(e){await deleteQueuedChannel(ch?.id);throw e;}await refresh(get(id));const ticketShots=screenshotPayload(id);for(let n=0;n<ticketShots.files.length;n++)await ch.send({embeds:[ticketShots.embeds[n]],files:[ticketShots.files[n]],allowedMentions:{parse:[]}}).catch(e=>console.warn('Ticket screenshot failed:',id,e.message));return i.editReply(channelLinkReply(i.guildId,ch.id,'**Review ticket opened.**\nYou can now review the application.','Go to Ticket'));}
if(a.status!=='review'||i.channelId!==a.ticket_id)return i.reply({content:'This review ticket is no longer active.',ephemeral:true});
// All authorized division reviewers can resolve the shared ticket.
if(action==='accept'||action==='dest'){
 const choices=Object.entries(game(a).divisions).filter(([,d])=>d.divisionRoleId||a.game!=='linkStart');
 if(!choices.length&&a.game==='linkStart')return i.reply({content:'Accept <@'+a.user_id+'> into Link Start? No roles will be assigned automatically.',components:[row(button('confirm:'+a.id+':main','Confirm admission',ButtonStyle.Success))],ephemeral:true,allowedMentions:{parse:[]}});
 const page=action==='accept'?0:Number(parts[2]);
 const components=[row(new StringSelectMenuBuilder().setCustomId('assign:'+id).setPlaceholder('Select destination division')
  .addOptions(choices.slice(page*25,page*25+25).map(([value,d])=>({label:d.name,value,emoji:brandEmojis.icon('shield')}))))];
 if(choices.length>25)components.push(row(button('dest:'+id+':'+(page-1),'Previous').setDisabled(!page),button('dest:'+id+':'+(page+1),'Next').setDisabled((page+1)*25>=choices.length)));
 const payload={content:'**Accept application**\nChoose the guild to assign.',components};
 return action==='accept'?i.reply({...payload,ephemeral:true}):i.update(payload);
}
if(action==='assign'){
 const next=i.values[0],selected=game(a).divisions[next];
 if(!selected)return i.reply({content:'Invalid division selection.',ephemeral:true});
 const roles=admissionRoles({...a,division:next}).map(id=>'<@&'+id+'>').join(' ');
 return i.update({content:'**Confirm admission**\nGuild: **'+selected.name+'**\nRoles: '+roles,components:[row(button('confirm:'+id+':'+next,'Confirm admission',ButtonStyle.Success),button('accept:'+id,'Change division'))],allowedMentions:{parse:[]}});
}
if(action==='confirm'){
 const next=parts[2],selected=game(a).divisions[next];
 if(!selected)return i.reply({content:'Please select a division first.',ephemeral:true});
 await i.deferReply({ephemeral:true});
 const target={...a,division:next};
 const logged=await resolve(target,'accepted','',i.user);
 return i.editReply('Accepted into **'+selected.name+'**. '+(manualAdmission(target)?'No roles assigned. ':'Roles assigned. ')+(logged?'Logged.':'Log queued for retry.'));
}
if(action==='reject'||action==='close'){const modal=new ModalBuilder().setCustomId('reason:'+action+':'+id).setTitle('Ticket Decision');modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('why').setLabel('Reason').setMaxLength(1000).setRequired(true).setStyle(TextInputStyle.Paragraph)));return i.showModal(modal);}
if(action==='reason'){await i.deferReply({ephemeral:true});const logged=await resolve(a,parts[1]==='reject'?'rejected':'closed',i.fields.getTextInputValue('why').slice(0,1000),i.user);return i.editReply(logged?'Resolved and logged.':'Resolved. Log queued for retry.');}
if(action==='transfer'){const options=Object.entries(game(a).divisions).filter(([key,d])=>key!==a.division&&!d.assignmentOnly&&!isFull(a.game,key)).map(([value,d])=>({label:publicName(d),value}));if(!options.length)return i.reply({content:'No other division is available for transfer.',ephemeral:true});return i.reply({content:say('🛡️ Choose a new division'),components:[row(new StringSelectMenuBuilder().setCustomId('move:'+id).addOptions(options))],ephemeral:true});}
if(action==='move'){const next=i.values[0];if(!game(a).divisions[next]||game(a).divisions[next].assignmentOnly||isFull(a.game,next))return i.reply({content:'Invalid division.',ephemeral:true});db.prepare("UPDATE applications SET division=?,status='pending',ticket_id=NULL,captain_id=NULL,ticket_opened_at=NULL,ticket_warned_at=NULL WHERE id=?").run(next,id);queueChannel(a.ticket_id);await i.deferReply({ephemeral:true});await refresh(get(id));await i.editReply('Transferred to '+publicName(game(a).divisions[next])).catch(()=>{});return deleteQueuedChannel(a.ticket_id);}
}catch(e){console.error(e);if(i.isRepliable())await (i.deferred&&!i.replied?i.editReply({content:'Error: '+e.message}):i.replied?i.followUp({content:'Error: '+e.message,ephemeral:true}):i.reply({content:'Error: '+e.message,ephemeral:true})).catch(()=>{});}finally{if(lockedId!==null)busyApplications.delete(lockedId);if(lockedUser!==null)busyApplicants.delete(lockedUser);}});
const TICKET_LIFETIME=24*60*60*1000;
const DRAFT_LIFETIME=60*60*1000,DRAFT_REMINDER=20*60*1000;
let cleaningApplications=false;
async function deleteExpiredArtifacts(a){
 for(const column of ['channel_id','ticket_id']){
  if(!a[column])continue;
  try{
   const ch=await client.channels.fetch(a[column]);
   if(ch)await ch.delete('Application expired');
   db.prepare('UPDATE applications SET '+column+'=NULL WHERE id=?').run(a.id);
  }catch(e){if(e.code===10003)db.prepare('UPDATE applications SET '+column+'=NULL WHERE id=?').run(a.id);else console.warn('Expired channel cleanup failed:',a.id,e.message);}
 }
 if(a.review_id){
  try{
   const ch=await client.channels.fetch(game(a).reviewChannelId);
   const message=await ch.messages.fetch(a.review_id);
   await message.delete();
   db.prepare('UPDATE applications SET review_id=NULL WHERE id=?').run(a.id);
  }catch(e){if(e.code===10008||e.code===10003)db.prepare('UPDATE applications SET review_id=NULL WHERE id=?').run(a.id);else console.warn('Expired review cleanup failed:',a.id,e.message);}
 }
}
async function cleanupApplications(){
 if(cleaningApplications)return;
 cleaningApplications=true;
 try{
  const now=Date.now();
  const overdue=db.prepare("SELECT * FROM applications WHERE (status='draft' AND created_at<=?) OR (status IN ('pending','review') AND COALESCE(submitted_at,created_at)<=?)").all(now-DRAFT_LIFETIME,now-TICKET_LIFETIME);
  for(const a of overdue){
   if(busyApplications.has(a.id))continue;
   busyApplications.add(a.id);
   try{
    const reason=a.status==='draft'?'Draft expired after 1 hour':'Application expired after 24 hours';
    const changed=db.prepare("UPDATE applications SET status=?,reason=?,captain_id=NULL,screenshot_count=COALESCE(screenshot_count,(SELECT COUNT(*) FROM images WHERE application_id=?)) WHERE id=? AND status=?").run(a.status==='draft'?'expired':'closed',reason,a.id,a.id,a.status);
    if(!changed.changes)continue;
    await clearApplicantRole(a);
    await deleteExpiredArtifacts(a);
    await client.users.fetch(a.user_id).then(u=>u.send('Your guild application expired. You may submit a new application.')).catch(()=>{});
    const log=await client.channels.fetch(game(a).logsChannelId).catch(()=>null);
    await log?.send({embeds:[new BrandEmbed().setColor(0xed6071).setTitle('Application auto-closed #'+a.id).setDescription('Applicant: <@'+a.user_id+'>\nDivision: '+publicName(div(a))+'\nReason: '+reason)],allowedMentions:{parse:[]}}).catch(()=>{});
   }catch(e){console.error('Application expiry failed:',a.id,e);}
   finally{busyApplications.delete(a.id);}
  }
  const reminders=db.prepare("SELECT * FROM applications WHERE status='draft' AND draft_reminded_at IS NULL AND created_at>? AND COALESCE(draft_activity_at,screenshot_at,created_at)<=?").all(now-DRAFT_LIFETIME,now-DRAFT_REMINDER);
  for(const a of reminders){
   if(busyApplications.has(a.id))continue;
   try{
    const ch=await client.channels.fetch(a.channel_id).catch(()=>null);
    if(!ch||get(a.id)?.status!=='draft')continue;
    await ch.send({content:'<@'+a.user_id+'> **Reminder:** Upload your unit screenshots and press **Submit Application**. Your application channel closes <t:'+Math.floor((a.created_at+DRAFT_LIFETIME)/1000)+':R>.',allowedMentions:{users:[a.user_id]}});
    db.prepare("UPDATE applications SET draft_reminded_at=? WHERE id=? AND status='draft' AND COALESCE(draft_activity_at,screenshot_at,created_at)=?").run(Date.now(),a.id,a.draft_activity_at??a.screenshot_at??a.created_at);
   }catch(e){console.warn('Draft reminder failed:',a.id,e.message);}
  }
  const stale=db.prepare("SELECT * FROM applications WHERE (status='expired' OR (status='closed' AND reason IN ('Application expired after 24 hours','No review within 24 hours','Automatically closed after 24 hours'))) AND (channel_id IS NOT NULL OR ticket_id IS NOT NULL OR review_id IS NOT NULL)").all();
  for(const a of stale)if(!busyApplications.has(a.id))await deleteExpiredArtifacts(a);
  const finished=db.prepare("SELECT * FROM applications WHERE status IN ('accepted','rejected','closed','cancelled','expired') AND (channel_id IS NOT NULL OR ticket_id IS NOT NULL OR review_sync_pending=1 OR decision_log_pending=1)").all();
  for(const a of finished){if(busyApplications.has(a.id))continue;busyApplications.add(a.id);try{if(a.review_sync_pending)await refresh(a);if(a.channel_id){await deleteQueuedChannel(a.channel_id);db.prepare('UPDATE applications SET channel_id=NULL WHERE id=?').run(a.id);}if(a.ticket_id){await deleteQueuedChannel(a.ticket_id);db.prepare('UPDATE applications SET ticket_id=NULL WHERE id=?').run(a.id);}if(a.decision_log_pending)await sendDecisionLog(a);}finally{busyApplications.delete(a.id);}}
  for(const entry of db.prepare('SELECT channel_id FROM channel_cleanup LIMIT 100').all())await deleteQueuedChannel(entry.channel_id);
  const submittedDrafts=db.prepare("SELECT * FROM applications WHERE status IN ('pending','review') AND channel_id IS NOT NULL").all();for(const a of submittedDrafts)if(!busyApplications.has(a.id)){await deleteQueuedChannel(a.channel_id);db.prepare('UPDATE applications SET channel_id=NULL WHERE id=?').run(a.id);}
  const retryReviews=db.prepare("SELECT * FROM applications WHERE status IN ('pending','review') AND (review_sync_pending=1 OR review_id IS NULL)").all();for(const a of retryReviews)if(!busyApplications.has(a.id)){busyApplications.add(a.id);try{await refresh(a);}finally{busyApplications.delete(a.id);}}
  const terminal=db.prepare("SELECT DISTINCT im.application_id AS id FROM images im LEFT JOIN applications a ON im.application_id=a.id WHERE a.id IS NULL OR a.status IN ('accepted','rejected','closed','cancelled','expired')").all();
  const dirs=fs.existsSync(path.join('data','images'))?fs.readdirSync(path.join('data','images'),{withFileTypes:true}):[];
  const ids=new Set(terminal.map(a=>a.id));
  for(const dir of dirs)if(dir.isDirectory()&&/^\d+$/.test(dir.name)){const id=Number(dir.name),a=get(id);if(!a||['accepted','rejected','closed','cancelled','expired'].includes(a.status))ids.add(id);}
  for(const id of ids){
   if(busyApplications.has(id)||!Number.isSafeInteger(id)||id<1)continue;
   try{
    db.prepare("UPDATE applications SET screenshot_count=COALESCE(screenshot_count,(SELECT COUNT(*) FROM images WHERE application_id=?)) WHERE id=?").run(id,id);
    fs.rmSync(path.join('data','images',String(id)),{recursive:true,force:true});
    db.prepare('DELETE FROM images WHERE application_id=?').run(id);
   }catch(e){console.error('Screenshot cleanup failed:',id,e);}
  }
 }finally{cleaningApplications=false;}
}
async function refreshExistingReviewButtons(){
 const applications=db.prepare("SELECT * FROM applications WHERE status IN ('pending','review') AND review_id IS NOT NULL").all();
 for(const a of applications){
  if(busyApplications.has(a.id)||Date.now()-(a.submitted_at??a.created_at)>=TICKET_LIFETIME)continue;
  busyApplications.add(a.id);
  try{
   const ch=await client.channels.fetch(game(a).reviewChannelId);
   const message=await ch.messages.fetch(a.review_id);
   const current=get(a.id);
   if(current&&['pending','review'].includes(current.status))await message.edit({components:[reviewButtons(current)]});
  }catch(e){console.warn('Existing review buttons refresh failed:',a.id,e.message);}
  finally{busyApplications.delete(a.id);}
 }
}
async function remindOpenTickets(){
 const now=Date.now(),interval=2*60*60*1000;
 const rows=db.prepare("SELECT * FROM applications WHERE status='review' AND ticket_id IS NOT NULL AND (captain_id IS NOT NULL OR game='linkStart') AND ticket_opened_at<=? AND (captain_reminded_at IS NULL OR captain_reminded_at<=?) AND COALESCE(submitted_at,created_at)>?").all(now-interval,now-interval,now-TICKET_LIFETIME);
 for(const a of rows){try{
  const ch=await client.channels.fetch(a.ticket_id).catch(()=>null);
  if(!ch||get(a.id)?.status!=='review')continue;
  const target=a.captain_id?'<@'+a.captain_id+'> ':'';
  await ch.send({content:target+'**Staff reminder:** Please review this application before it expires.',allowedMentions:{parse:[],users:a.captain_id?[a.captain_id]:[]}});
  db.prepare("UPDATE applications SET captain_reminded_at=? WHERE id=? AND status='review'").run(Date.now(),a.id);
 }catch(e){console.warn('Captain reminder failed:',a.id,e.message);}}
}
client.on('guildCreate',async guild=>{try{if(guild.id!==cfg.guildId){console.warn('Leaving unauthorized server:',guild.id);await guild.leave().catch(e=>console.error('Failed to leave unauthorized server',e));}}catch(err){console.error('guildCreate handler failed:',err);}});
async function refreshPanels(guild){
 const targets=new Set([cfg.applicationChannelId,RECRUITMENT_LINK.split('/').pop()]);
 for(const channelId of targets){
  try{
   const channel=await guild.channels.fetch(channelId);
   const messages=await channel.messages.fetch({limit:50});
   for(const msg of messages.values()){
    if(msg.author.id!==client.user.id||msg.components.length!==1)continue;
    if(msg.components[0].components.map(c=>c.customId).join(',')!=='apply,guildinfo')continue;
    if(msg.components[0].components[0].emoji?.name==='dt_gem_ticket'||brandEmojis.ready()!==18)continue;
    const embeds=msg.embeds.map(e=>EmbedBuilder.from(e).setTitle(panelEmbed().data.title));
    await msg.edit({embeds,components:[row(button('apply','🎟️ Apply',ButtonStyle.Primary),button('guildinfo','📋 Requirements'))]});
   }
  }catch(e){console.warn('Panel refresh skipped:',channelId,e.message);}
 }
}
client.once('ready',async()=>{try{console.log('Ready: '+client.user.tag);for(const [,g] of client.guilds.cache){if(g.id!==cfg.guildId){console.warn('Leaving unauthorized server:',g.id);await g.leave().catch(e=>console.error('Failed to leave unauthorized server',e));}}setInterval(()=>cleanupApplications().catch(console.error),60*1000);const cleaned=cleanupApplications().catch(console.error);setInterval(()=>remindOpenTickets().catch(console.error),60*1000);setInterval(()=>{try{db.pragma('optimize');db.pragma('wal_checkpoint(PASSIVE)');}catch(e){console.warn('SQLite maintenance:',e.message);}},24*60*60*1000);const guild=await client.guilds.fetch(cfg.guildId);Promise.all([cleaned,brandEmojis.install(guild)]).then(()=>Promise.all([refreshPanels(guild),refreshExistingReviewButtons()])).catch(console.error);await guild.commands.set([guilds.command,setup.command,{name:'createguildapp',description:'Post a guild application panel in this channel',default_member_permissions:PermissionFlagsBits.Administrator.toString()},{name:'panel',description:'Post recruitment panel (legacy)',default_member_permissions:PermissionFlagsBits.Administrator.toString()},{name:'guildmanagement',description:'Manage members of your assigned guild division'},
{name:'guildprofile',description:'View an illustrated MOHGS division member profile',options:[{name:'member',description:'Member to view (defaults to yourself)',type:6,required:false},{name:'game',description:'Show profile for a specific game',type:3,required:false,choices:Object.entries(cfg.games).map(([value,g])=>({name:g.name,value}))}]},
{name:'guildsetroblox',description:'Set your Roblox username in your division roster',options:[{name:'username',description:'Your Roblox username',type:3,required:true},{name:'game',description:'Only update this game (optional if you belong to multiple games)',type:3,required:false,choices:Object.entries(cfg.games).map(([value,g])=>({name:g.name,value}))}]},
{name:'guildsettimezone',description:'Set your GMT timezone in your division roster',options:[{name:'timezone',description:'Example: GMT+3 or GMT-5:30',type:3,required:true},{name:'game',description:'Only update this game (optional if you belong to multiple games)',type:3,required:false,choices:Object.entries(cfg.games).map(([value,g])=>({name:g.name,value}))}]},{name:'statistic',description:'View illustrated recruitment and guild statistics'} ]);}catch(err){console.error('Bot initialization failed:',err);}});
client.on('error',err=>console.error('Discord client error:',err));
client.login(process.env.DISCORD_TOKEN).catch(err=>{console.error('Discord login failed:',err);process.exitCode=1;});

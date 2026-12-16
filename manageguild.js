const brand=require('./brand-emojis');
const {panel}=require('./panels');
const {EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,StringSelectMenuBuilder,ModalBuilder,TextInputBuilder,TextInputStyle,AttachmentBuilder}=require('discord.js');
const {art}=require('./visuals');
const {normalizeTimezone}=require('./timezone');
const PAGE=10;
module.exports=({client,cfg,db})=>{
 const all=()=>Object.entries(cfg.games).flatMap(([gameKey,g])=>Object.entries(g.divisions).map(([divisionKey,d])=>({gameKey,divisionKey,g,d})));
 db.exec('CREATE TABLE IF NOT EXISTS guild_member_profiles (guild_id TEXT NOT NULL, game TEXT NOT NULL, user_id TEXT NOT NULL, roblox_username TEXT NOT NULL, updated_by TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(guild_id,game,user_id))');
 const columns=db.prepare('PRAGMA table_info(guild_member_profiles)').all().map(c=>c.name);
 if(!columns.includes('timezone'))db.exec('ALTER TABLE guild_member_profiles ADD COLUMN timezone TEXT');
 const profile=db.prepare('SELECT roblox_username,timezone FROM guild_member_profiles WHERE guild_id=? AND game=? AND user_id=?');
 const saveTimezone=db.prepare('INSERT INTO guild_member_profiles(guild_id,game,user_id,roblox_username,updated_by,updated_at,timezone) VALUES(?,?,?,?,?,?,?) ON CONFLICT(guild_id,game,user_id) DO UPDATE SET timezone=excluded.timezone,updated_by=excluded.updated_by,updated_at=excluded.updated_at');
 const timezone=(guildId,e,userId)=>profile.get(guildId,e.gameKey,userId)?.timezone||db.prepare("SELECT timezone FROM applications WHERE user_id=? AND game=? AND status='accepted' AND timezone IS NOT NULL ORDER BY id DESC LIMIT 1").get(userId,e.gameKey)?.timezone||null;
 const saveProfile=db.prepare('INSERT INTO guild_member_profiles(guild_id,game,user_id,roblox_username,updated_by,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(guild_id,game,user_id) DO UPDATE SET roblox_username=excluded.roblox_username,updated_by=excluded.updated_by,updated_at=excluded.updated_at');
 const roblox=(guildId,e,userId)=>profile.get(guildId,e.gameKey,userId)?.roblox_username||db.prepare("SELECT username FROM applications WHERE user_id=? AND game=? AND status='accepted' ORDER BY id DESC LIMIT 1").get(userId,e.gameKey)?.username||null;
 const roles=i=>i.member?.roles?.cache;
 const rosterState=new Map();
 const pendingRemovals=new Map();
 const ROSTER_TTL=60*1000;
 const ensureRoster=async(guild,force=false)=>{
   const now=Date.now();let state=rosterState.get(guild.id);
   if(state?.promise)return state.promise;
   if(state?.loadedAt&&now-state.loadedAt<ROSTER_TTL)return;
   // Gateway opcode 8 (Request Guild Members) is heavily rate limited.
   // Reuse the existing cache and never bulk-fetch for page navigation.
   const promise=guild.members.fetch({withPresences:false,force:true}).then(()=>{rosterState.set(guild.id,{loadedAt:Date.now()});}).catch(err=>{
     rosterState.set(guild.id,{loadedAt:Date.now()});
     console.warn('Guild roster refresh failed; using cached members:',err.message);
   });
   rosterState.set(guild.id,{loadedAt:state?.loadedAt||0,promise});
   return promise;
 };

 const permitted=(i,entry)=>{
   const r=roles(i);if(!r)return false;
   const staff=r.has(entry.d.captainRoleId)||r.has(entry.d.officerRoleId);
   return staff&&(r.has(entry.d.divisionRoleId)||(entry.d.createdBy===i.user.id&&r.has(entry.d.captainRoleId)));
 };
 const entries=i=>all().filter(e=>permitted(i,e));

 const find=(g,d)=>all().find(e=>e.gameKey===g&&e.divisionKey===d);
 const key=e=>e.gameKey+':'+e.divisionKey;
 const memberRank=(m,e)=>m.roles.cache.has(e.d.captainRoleId)?'Captain':m.roles.cache.has(e.d.officerRoleId)?'Officer':'Member';
 const rankOrder={Captain:0,Officer:1,Member:2};
 const canRemove=(i,e,member)=>member.id!==i.user.id&&rankOrder[memberRank(i.member,e)]<rankOrder[memberRank(member,e)];
 const divisionMembers=async(i,e)=>{
   await ensureRoster(i.guild);
   return [...i.guild.members.cache.values()].filter(m=>!m.user.bot&&m.roles.cache.has(e.d.divisionRoleId)).sort((a,b)=>rankOrder[memberRank(a,e)]-rankOrder[memberRank(b,e)]||a.displayName.localeCompare(b.displayName));
 };
 const btn=(id,label,icon,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId('mg:'+id).setLabel(label).setEmoji(brand.icon(icon)).setStyle(style);
 const row=(...items)=>new ActionRowBuilder().addComponents(...items);
 const missing=(i,e,m)=>!roblox(i.guild.id,e,m.id)||!timezone(i.guild.id,e,m.id);
 const back=e=>btn('home:'+key(e),'Back','back');
 const close=()=>new ButtonBuilder().setCustomId('private-close').setLabel('Close').setEmoji(brand.icon('cross')).setStyle(ButtonStyle.Secondary);
 const simple=(embed,components)=>({content:'',embeds:[embed],components,attachments:[],allowedMentions:{parse:[]}});
 async function home(i,e){
   const members=await divisionMembers(i,e);
   const gaps=members.filter(m=>missing(i,e,m)).length;
   const title=e.d.name+'  •  '+e.g.name;
   const view=await panel('manage',title,brand.token('user')+'  **'+members.length+'** members     '+brand.token('info')+'  **'+gaps+'** incomplete profiles');
   const actions=[btn('stats:'+key(e),'Statistics','chart'),btn('refresh:'+key(e),'Refresh','refresh')];
   if(entries(i).length>1)actions.push(btn('switch:'+key(e),'Back','back'));
   return {...view,content:'',components:[
    row(btn('list:'+key(e)+':0','Members','user',ButtonStyle.Primary),btn('search:'+key(e),'Search','search'),btn('missing:'+key(e)+':0','Missing info','info')),
    row(...actions,close())]};
 }
 async function openDivision(i,e,mode){
   return mode==='missing'?render(i,e,0,'missing'):home(i,e);
 }
 async function picker(i,page=0,mode='home'){
   const allowed=entries(i);
   if(!allowed.length)return {content:'You need a captain or officer role and access to a division.',components:[],embeds:[],attachments:[]};
   if(allowed.length===1)return openDivision(i,allowed[0],mode);
   page=Math.min(page,Math.ceil(allowed.length/25)-1);
   const components=[row(new StringSelectMenuBuilder().setCustomId('mg:division:'+mode).setPlaceholder('Choose your guild')
    .addOptions(allowed.slice(page*25,page*25+25).map(e=>({label:(e.g.name+' • '+e.d.name).slice(0,100),description:e.d.section||'Custom guild',value:key(e)}))))];
   if(allowed.length>25)components.push(row(btn('picker:'+Math.max(0,page-1)+':'+mode,'Previous','back').setDisabled(!page),btn('picker:'+(page+1)+':'+mode,'Next','arrow').setDisabled((page+1)*25>=allowed.length)));
   components.push(row(close()));
   return {...await panel('manage','Your guilds','Choose the roster you want to manage.'),content:'',components};
 }
 async function render(i,e,page=0,mode='list',query=''){
   const all=await divisionMembers(i,e);
   const members=all.filter(m=>mode==='missing'?missing(i,e,m):mode!=='results'||[m.id,m.displayName,m.user.username,roblox(i.guild.id,e,m.id)].some(x=>x&&x.toLowerCase().includes(query)));
   const pages=Math.max(1,Math.ceil(members.length/PAGE));
   page=Math.min(Math.max(0,page),pages-1);
   const shown=members.slice(page*PAGE,(page+1)*PAGE);
   const lines=shown.map(m=>{
     const username=roblox(i.guild.id,e,m.id);
     const tz=timezone(i.guild.id,e,m.id);
     const extra=mode==='missing'?[!username&&'Roblox',!tz&&'timezone'].filter(Boolean).join(' + ')+' missing':username||'Roblox not set';
     return '<@'+m.id+'>  ·  '+extra;
   });
   const embed=new EmbedBuilder().setColor(0x9980ef).setTitle(brand.token('user')+' '+e.d.name+' • '+({missing:'Missing info',results:'Search results',list:'Members'})[mode])
     .setDescription(lines.join('\n')||(mode==='missing'?'All profiles are complete.':'No members found.'))
     .setFooter({text:members.length+' members  •  Page '+(page+1)+' / '+pages});
   const components=[];
   if(shown.length)components.push(row(new StringSelectMenuBuilder().setCustomId('mg:select:'+key(e)+':'+page)
    .setPlaceholder('View a member').addOptions(shown.map(m=>({label:m.displayName.slice(0,75),description:(memberRank(m,e)+' • '+(roblox(i.guild.id,e,m.id)||'No Roblox name')+' • '+(timezone(i.guild.id,e,m.id)||'No timezone')).slice(0,100),value:m.id})))));
   const nav=[back(e),btn('search:'+key(e),'Search','search')];
   if(pages>1)for(const delta of [-1,1]){
    const next=page+delta;
    nav.push(btn(mode+':'+key(e)+':'+next+':'+query,delta<0?'Previous':'Next',delta<0?'back':'arrow').setDisabled(next<0||next>=pages));
   }
   components.push(row(...nav,close()));
   return simple(embed,components);
 }
 async function selfProfile(i){
   const memberships=all().filter(e=>i.member?.roles?.cache?.has(e.d.divisionRoleId));
   if(!memberships.length)return i.reply({content:'You must have a division role to update your guild profile.',ephemeral:true});
   const games=[...new Set(memberships.map(e=>e.gameKey))];
   const requested=i.options.getString('game');
   const selected=requested?[requested]:games;
   if(selected.some(g=>!games.includes(g)))return i.reply({content:'You do not belong to a division in that game.',ephemeral:true});
   const input=i.options.getString(i.commandName==='roblox'?'username':'timezone',true).trim();
   if(i.commandName==='roblox'&&!/^[a-zA-Z0-9_]{3,20}$/.test(input))return i.reply({content:'Roblox usernames must contain 3–20 letters, numbers or underscores.',ephemeral:true});
   const value=i.commandName==='timezone'?normalizeTimezone(input):input;
   if(!value)return i.reply({content:'Invalid timezone. Examples: GMT+3, GMT-5, GMT+5:30.',ephemeral:true});
   const save=db.transaction(()=>{
     for(const gameKey of selected){
       const e=memberships.find(x=>x.gameKey===gameKey);
       const old=profile.get(i.guild.id,gameKey,i.user.id);
       const username=i.commandName==='roblox'?value:(old?.roblox_username||roblox(i.guild.id,e,i.user.id)||'Not set');
       const tz=i.commandName==='timezone'?value:(old?.timezone||timezone(i.guild.id,e,i.user.id));
       db.prepare('INSERT INTO guild_member_profiles(guild_id,game,user_id,roblox_username,updated_by,updated_at,timezone) VALUES(?,?,?,?,?,?,?) ON CONFLICT(guild_id,game,user_id) DO UPDATE SET roblox_username=excluded.roblox_username,timezone=excluded.timezone,updated_by=excluded.updated_by,updated_at=excluded.updated_at').run(i.guild.id,gameKey,i.user.id,username,i.user.id,Date.now(),tz);
     }
   });
   save();
   const destinations=memberships.filter(e=>selected.includes(e.gameKey)).map(e=>e.g.name+' / '+e.d.name);
   return i.reply({content:'Profile updated. '+(i.commandName==='roblox'?'Roblox: **':'Timezone: **')+value+'**\nVisible in captain/officer rosters for: '+destinations.join(', '),ephemeral:true});
 }
 async function showGuildProfile(i){
   await i.deferReply();
   const target=i.options.getUser('member')||i.user;
   const member=await i.guild.members.fetch(target.id).catch(()=>null);
   if(!member)return i.editReply('Member not found on this server.');
   const memberships=all().filter(e=>member.roles.cache.has(e.d.divisionRoleId));
   if(!memberships.length)return i.editReply('This member does not have a configured guild division role.');
   const requested=i.options.getString('game');
   const matches=requested?memberships.filter(e=>e.gameKey===requested):memberships;
   if(!matches.length)return i.editReply('This member has no division role for that game.');
   const selected=matches[0];
   const username=roblox(i.guild.id,selected,target.id)||'Not set';
   const tz=timezone(i.guild.id,selected,target.id)||'Not set';
   const joined=member.joinedTimestamp?'<t:'+Math.floor(member.joinedTimestamp/1000)+':D>':'Unknown';
   const image=await art('guildprofile',{display:member.displayName,username,timezone:tz,division:selected.d.name,game:selected.g.name});
   const embed=new EmbedBuilder().setColor(0x9872d9)
     .setTitle(brand.token('shield')+' MOHGS  |  Guild Profile')
     .setDescription('<@'+target.id+'>  •  '+selected.g.name)
     .addFields(
       {name:'Member since',value:joined,inline:true},
       {name:'Profile status',value:username==='Not set'||tz==='Not set'?'Incomplete':'Complete',inline:true}
     )
     .setImage('attachment://mohgs-guild-profile.png')
     .setFooter({text:'MOHGS  /  MEMBER DIRECTORY'});
   if(matches.length>1)embed.addFields({name:'Other divisions',value:matches.slice(1).map(e=>e.g.name+' / '+e.d.name).join('\n').slice(0,1000),inline:false});
   return i.editReply({embeds:[embed],files:[new AttachmentBuilder(image,{name:'mohgs-guild-profile.png'})],allowedMentions:{parse:[]}});
 }
 async function handle(i){
   if(i.isChatInputCommand()&&i.commandName==='profile')return showGuildProfile(i);
   if(i.isChatInputCommand()&&['roblox','timezone'].includes(i.commandName))return selfProfile(i);
   if((i.isChatInputCommand()&&i.commandName==='manage')||['mg:open','mg:incomplete'].includes(i.customId)){
     await i.deferReply({ephemeral:true});
     return i.editReply(await picker(i,0,i.customId==='mg:incomplete'?'missing':'home'));
   }
   if(!i.customId?.startsWith('mg:'))return false;
   const parts=i.customId.split(':');const action=parts[1];
   if(action==='dismiss'){await i.deferUpdate();return i.deleteReply();}
   if(action==='picker'){await i.deferUpdate();return i.editReply(await picker(i,Number(parts[2]),parts[3]));}
   if(action==='division'){
     const [g,d]=i.values[0].split(':');const e=find(g,d);
     if(!e||!permitted(i,e))return i.reply({content:'Access denied.',ephemeral:true});
     await i.deferUpdate();return i.editReply(await openDivision(i,e,parts[2]));
   }
   if(action==='confirm'){
     const token=parts[2],pending=pendingRemovals.get(token);
     if(!pending||pending.expires<Date.now()||pending.guildId!==i.guild.id||pending.actor!==i.user.id)return i.update({content:'This confirmation has expired. Please start again.',components:[]});
     const e=find(pending.game,pending.division);
     if(!e||!permitted(i,e))return i.update({content:'You no longer have access to this division.',components:[]});
     pendingRemovals.delete(token);
     const id=pending.id,reason=pending.reason;
     await i.deferUpdate();
     const member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member?.roles.cache.has(e.d.divisionRoleId))return i.editReply({content:'Member is no longer in this division.',components:[]});
     if(!canRemove(i,e,member))return i.editReply({content:'You cannot remove yourself or a member of equal or higher guild rank.',components:[]});
     const role=await i.guild.roles.fetch(e.d.divisionRoleId);
     if(!role?.editable)return i.editReply({content:'Bot cannot manage this division role. Check role hierarchy.',components:[]});
     await member.roles.remove(e.d.divisionRoleId,'Removed by '+i.user.id+'; reason: '+reason.slice(0,300));
     i.guild.members.cache.delete(id);
     await i.guild.members.fetch(id).catch(()=>null);
     const other=Object.values(e.g.divisions).some(d=>d.divisionRoleId!==e.d.divisionRoleId&&member.roles.cache.has(d.divisionRoleId));
     let sharedRemoved=false;
     if(!other&&e.d.memberRoleId&&member.roles.cache.has(e.d.memberRoleId)){
       const common=await i.guild.roles.fetch(e.d.memberRoleId).catch(()=>null);
       if(common?.editable){await member.roles.remove(e.d.memberRoleId,'No remaining division membership');sharedRemoved=true;}
     }
     const username=roblox(i.guild.id,e,id)||'Not recorded';
     let dmSent=false;
     try{await member.send({embeds:[new EmbedBuilder().setColor(0xe45468).setTitle(brand.token('info')+' MOHGS | Division Removal Notice').setDescription('You have been removed from **'+e.d.name+'** in **'+e.g.name+'**.').addFields({name:'Reason',value:reason}).setTimestamp()]});dmSent=true;}catch(err){console.warn('Unable to DM removed member',id,err.message);}
     let logged=false;
     try{
       const log=await client.channels.fetch(e.g.logsChannelId);
       await log.send({embeds:[new EmbedBuilder().setColor(0xe45468).setTitle(brand.token('cross')+' Division Member Removed').addFields({name:'Member',value:'<@'+id+'> (`'+id+'`)'},{name:'Roblox username',value:username},{name:'Game / Division',value:e.g.name+' / '+e.d.name},{name:'Reason',value:reason},{name:'Removed by',value:'<@'+i.user.id+'> (`'+i.user.id+'`)'},{name:'Roles',value:'Division role removed'+(sharedRemoved?' • Shared member role removed':'')},{name:'DM notification',value:dmSent?'Sent':'Not delivered'}).setTimestamp()],allowedMentions:{parse:[]}});logged=true;
     }catch(err){console.error('Removal log failed',err);}
     return i.editReply({content:'Removed <@'+id+'> from **'+e.d.name+'**.\nReason: '+reason+'\nDM: '+(dmSent?'Sent':'Could not deliver')+' • Log: '+(logged?'Saved':'Failed'),components:[],allowedMentions:{parse:[]}});
   }
   const [g,d]=[parts[2],parts[3]],e=find(g,d);
   if(!e||!permitted(i,e))return i.reply({content:'Access denied for this division.',ephemeral:true});
   if(action==='search'){
     const field=new TextInputBuilder().setCustomId('query').setLabel('Discord name, ID or Roblox username').setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(40).setRequired(true);
     return i.showModal(new ModalBuilder().setCustomId('mg:results:'+key(e)).setTitle('Find a member').addComponents(row(field)));
   }
   if(['switch','home','refresh','stats','list','missing','results','page'].includes(action)){
     const query=action==='results'?(i.isModalSubmit()?i.fields.getTextInputValue('query').trim().toLowerCase().slice(0,40):parts.slice(5).join(':')):'';
     if(action==='results'&&!query)return i.reply({content:'Enter a name or ID.',ephemeral:true});
     await i.deferUpdate();
     if(action==='switch')return i.editReply(await picker(i));
     if(action==='refresh'||action==='home')return i.editReply(await home(i,e));
     if(action==='stats'){
       const members=await divisionMembers(i,e);
       const data=['Captain','Officer','Member'].map(rank=>[rank+'s',members.filter(m=>memberRank(m,e)===rank).length]);
       data.push(['Missing Roblox',members.filter(m=>!roblox(i.guild.id,e,m.id)).length],['Missing timezone',members.filter(m=>!timezone(i.guild.id,e,m.id)).length]);
       const embed=new EmbedBuilder().setColor(0x9480ed).setTitle(brand.token('chart')+' '+e.d.name+' • '+members.length+' total')
         .addFields(data.map(([name,n])=>({name,value:String(n),inline:true})));
       return i.editReply(simple(embed,[row(back(e),btn('missing:'+key(e)+':0','Missing info','info'),close())]));
     }
     return i.editReply(await render(i,e,Number(parts[4])||0,action==='page'?'list':action,query));
   }
   if(action==='select'){
     const id=i.values[0],member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member||!member.roles.cache.has(e.d.divisionRoleId))return i.reply({content:'This member is no longer in the division.',ephemeral:true});
     return i.reply({content:brand.token('user')+' **Manage division member**\nMember: <@'+id+'>\nRoblox: **'+(roblox(i.guild.id,e,id)||'Not set')+'**\nTimezone: **'+(timezone(i.guild.id,e,id)||'Not set')+'**\nDivision: **'+e.d.name+'**',components:[new ActionRowBuilder().addComponents(
       new ButtonBuilder().setCustomId('mg:nickname:'+key(e)+':'+id).setLabel('Set Roblox Username').setEmoji(brand.icon('game')).setStyle(ButtonStyle.Primary),
       new ButtonBuilder().setCustomId('mg:timezone:'+key(e)+':'+id).setLabel('Set Timezone').setEmoji(brand.icon('clock')).setStyle(ButtonStyle.Secondary),
       new ButtonBuilder().setCustomId('mg:remove:'+key(e)+':'+id).setLabel('Remove from Division').setEmoji(brand.icon('cross')).setStyle(ButtonStyle.Danger).setDisabled(!canRemove(i,e,member)),
       btn('dismiss','Back','back'),close()
     )],ephemeral:true,allowedMentions:{parse:[]}});
   }
   if(action==='nickname'){
     const id=parts[4],member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member?.roles.cache.has(e.d.divisionRoleId))return i.reply({content:'Member no longer belongs to this division.',ephemeral:true});
     return i.showModal(new ModalBuilder().setCustomId('mg:save:'+key(e)+':'+id).setTitle('Set Roblox Username').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('username').setLabel('Roblox username').setStyle(TextInputStyle.Short).setMinLength(3).setMaxLength(20).setRequired(true).setValue((roblox(i.guild.id,e,id)||'').slice(0,20)))));
   }
   if(action==='save'){
     const id=parts[4],member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member?.roles.cache.has(e.d.divisionRoleId))return i.reply({content:'Member no longer belongs to this division.',ephemeral:true});
     const username=i.fields.getTextInputValue('username').trim();
     if(!/^[A-Za-z0-9_]{3,20}$/.test(username))return i.reply({content:'Invalid Roblox username. Use 3–20 letters, numbers or underscores.',ephemeral:true});
     saveProfile.run(i.guild.id,e.gameKey,id,username,i.user.id,Date.now());
     return i.reply({content:'Saved Roblox username **'+username+'** for <@'+id+'>. Use Refresh to see the change in the roster.',ephemeral:true,allowedMentions:{parse:[]}});
   }
   if(action==='timezone'){
     const id=parts[4],member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member?.roles.cache.has(e.d.divisionRoleId))return i.reply({content:'Member no longer belongs to this division.',ephemeral:true});
     const field=new TextInputBuilder().setCustomId('timezone').setLabel('Timezone (example: GMT+3)').setPlaceholder('GMT+3').setStyle(TextInputStyle.Short).setMinLength(4).setMaxLength(9).setRequired(true);
     const current=timezone(i.guild.id,e,id);if(current)field.setValue(current);
     return i.showModal(new ModalBuilder().setCustomId('mg:savetz:'+key(e)+':'+id).setTitle('Set Member Timezone').addComponents(new ActionRowBuilder().addComponents(field)));
   }
   if(action==='savetz'){
     const id=parts[4],member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member?.roles.cache.has(e.d.divisionRoleId))return i.reply({content:'Member no longer belongs to this division.',ephemeral:true});
     const tz=normalizeTimezone(i.fields.getTextInputValue('timezone'));
     if(!tz)return i.reply({content:'Invalid timezone. Example: GMT+3, GMT-5, GMT+5:30. Use an offset from GMT.',ephemeral:true});
     saveTimezone.run(i.guild.id,e.gameKey,id,roblox(i.guild.id,e,id)||'',i.user.id,Date.now(),tz);
     return i.reply({content:'Timezone **'+tz+'** saved for <@'+id+'>. Refresh the roster to see it.',ephemeral:true,allowedMentions:{parse:[]}});
   }
   if(action==='remove'){
     const id=parts[4],member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member?.roles.cache.has(e.d.divisionRoleId))return i.reply({content:'Member no longer belongs to this division.',ephemeral:true});
     return i.showModal(new ModalBuilder().setCustomId('mg:reason:'+key(e)+':'+id).setTitle('Reason for Division Removal').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('reason').setLabel('Reason for removal').setStyle(TextInputStyle.Paragraph).setMinLength(3).setMaxLength(500).setRequired(true))));
   }
   if(action==='reason'){
     const id=parts[4],member=await i.guild.members.fetch(id).catch(()=>null);
     if(!member?.roles.cache.has(e.d.divisionRoleId))return i.reply({content:'Member no longer belongs to this division.',ephemeral:true});
     const reason=i.fields.getTextInputValue('reason').trim();
     if(reason.length<3)return i.reply({content:'Please provide a reason.',ephemeral:true});
     const token=Math.random().toString(36).slice(2,10);
     for(const [k,v] of pendingRemovals)if(v.expires<Date.now())pendingRemovals.delete(k);
     pendingRemovals.set(token,{guildId:i.guild.id,actor:i.user.id,game:e.gameKey,division:e.divisionKey,id,reason,expires:Date.now()+5*60*1000});
     return i.reply({content:'**Confirm division removal**\nMember: <@'+id+'>\nRoblox: **'+(roblox(i.guild.id,e,id)||'Not recorded')+'**\nDivision: **'+e.d.name+'**\nReason: **'+reason+'**\n\nThis removes their division role, not their Discord server membership. A DM notification will be attempted.',components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('mg:confirm:'+token).setLabel('Confirm Removal').setEmoji(brand.icon('cross')).setStyle(ButtonStyle.Danger),new ButtonBuilder().setCustomId('mg:cancel:'+key(e)+':'+id).setLabel('Cancel').setEmoji(brand.icon('back')).setStyle(ButtonStyle.Secondary))],ephemeral:true,allowedMentions:{parse:[]}});
   }
   if(action==='cancel')return i.update({content:'Cancelled.',components:[]});
   return false;
 }
 return {handle,ensureRoster};
};

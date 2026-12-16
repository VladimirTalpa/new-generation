const {ButtonBuilder,ButtonStyle,ModalBuilder,TextInputBuilder,TextInputStyle,ActionRowBuilder,StringSelectMenuBuilder}=require('discord.js');
const {panel}=require('./panels');
const normalize=name=>name.normalize('NFKC').trim().replace(/\s+/gu,' ');
const key=name=>normalize(name).toLowerCase();
const row=x=>new ActionRowBuilder().addComponents(x);
const command={name:'create',description:'Create a guild and its Discord division role (game captains only)'};

function register({cfg,db}){
 db.exec(`CREATE TABLE IF NOT EXISTS divisions (
  id INTEGER PRIMARY KEY, server TEXT NOT NULL, game TEXT NOT NULL, name TEXT NOT NULL,
  normalized TEXT NOT NULL, role_id TEXT NOT NULL UNIQUE, creator TEXT NOT NULL, created INTEGER NOT NULL,
  UNIQUE(server,game,normalized))`);
 const insert=db.prepare('INSERT INTO divisions(server,game,name,normalized,role_id,creator,created) VALUES(?,?,?,?,?,?,?)');
 const pending=new Set();
 function mount(record){
  const g=cfg.games[record.game];
  if(!g)return;
  const base=Object.values(g.divisions)[0];
  g.divisions['custom'+record.id]={
   name:record.name,divisionRoleId:record.role_id,createdBy:record.creator,assignmentOnly:true,
   get captainRoleId(){return base.captainRoleId},
   get officerRoleId(){return base.officerRoleId},
   get memberRoleId(){return base.memberRoleId}
  };
 }
 for(const record of db.prepare('SELECT * FROM divisions WHERE server=? ORDER BY id').all(cfg.guildId))mount(record);
 return async function handle(i){
  const choices=Object.entries(cfg.games).filter(([,g])=>Object.values(g.divisions).some(d=>d.captainRoleId&&i.member.roles.cache.has(d.captainRoleId)));
  const deny=()=>i.reply({content:'Only a captain of this game can create a guild.',ephemeral:true});
  if(!choices.length)return deny();
  if(i.isChatInputCommand()||i.customId==='create:open'){
   await i.deferReply({ephemeral:true});
   const view=await panel('create','Create a guild','Choose your game, then enter the guild name. Submitting creates a new Discord role with no server permissions.');
   return i.editReply({...view,components:[row(new StringSelectMenuBuilder().setCustomId('create:game').setPlaceholder('Choose a game').addOptions(choices.map(([value,g])=>({label:g.name,value})))),row(new ButtonBuilder().setCustomId('private-close').setLabel('Close').setEmoji(require('./brand-emojis').icon('cross')).setStyle(ButtonStyle.Secondary))]});
  }
  const game=i.isStringSelectMenu()?i.values[0]:i.customId.split(':')[1];
  const g=choices.find(([id])=>id===game)?.[1];
  if(!g)return deny();
  if(i.isStringSelectMenu())return i.showModal(new ModalBuilder().setCustomId('create:'+game).setTitle('Create • '+g.name).addComponents(
   row(new TextInputBuilder().setCustomId('name').setLabel('New guild name').setPlaceholder('Example: Moonlight').setStyle(TextInputStyle.Short).setMinLength(2).setMaxLength(40).setRequired(true))));
  const name=normalize(i.fields.getTextInputValue('name'));
  if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} '&.\-]{1,39}$/u.test(name)||['everyone','here'].includes(key(name)))
   return i.reply({content:'Use 2–40 letters, numbers, spaces or simple punctuation. Start with a letter or number.',ephemeral:true});
  const roleName=g.name+' • '+name,lock=game+':'+key(name);
  if(pending.has(lock)||Object.values(g.divisions).some(d=>[d.name,d.publicName].some(n=>n&&key(n)===key(name))))
   return i.reply({content:'That guild already exists or is being created.',ephemeral:true});
  pending.add(lock);
  let role,saved=false;
  try{
   await i.deferReply({ephemeral:true});
   const roles=await i.guild.roles.fetch();
   if([...roles.values()].some(r=>key(r.name)===key(roleName)))return i.editReply('A role with that name already exists. Choose another name.');
   role=await i.guild.roles.create({name:roleName,permissions:[],mentionable:false,hoist:false,reason:'Guild created by captain '+i.user.id});
   const result=insert.run(i.guildId,game,name,key(name),role.id,i.user.id,Date.now());
   saved=true;
   mount({id:result.lastInsertRowid,game,name,role_id:role.id,creator:i.user.id});
   return await i.editReply({content:'**'+name+'** created for **'+g.name+'**. Division role <@&'+role.id+'> is ready. Open /manage to see the roster.',allowedMentions:{parse:[]}});
  }catch(err){
   if(saved)throw err;
   console.error('Guild creation failed',err);
   let cleanup='';
   if(role)try{await role.delete('Division could not be saved');}catch{cleanup=' Ask an administrator to remove role '+role.id+'.';}
   return i.editReply('Guild creation failed. Check Manage Roles and the server role limit.'+cleanup);
  }finally{pending.delete(lock);}
 };
}
module.exports={register,command};

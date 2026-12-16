const {ActionRowBuilder,ButtonBuilder,ButtonStyle,EmbedBuilder}=require('discord.js');
const brand=require('./brand-emojis');
const {panel}=require('./panels');

function link(label,url){
 return new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link)
  .setURL(url).setLabel(label).setEmoji(brand.icon('arrow')));
}

module.exports=({client,cfg,db,recruitmentUrl})=>{
 db.exec(`CREATE TABLE IF NOT EXISTS welcome_delivery(
  guild_id TEXT,user_id TEXT,joined_at INTEGER NOT NULL,PRIMARY KEY(guild_id,user_id));
  CREATE INDEX IF NOT EXISTS ticket_lookup ON applications(ticket_id,status)`);
 if(!db.prepare('PRAGMA table_info(applications)').all().some(c=>c.name==='review_started_at'))
  db.exec('ALTER TABLE applications ADD COLUMN review_started_at INTEGER');
 const claim=db.prepare(`INSERT INTO welcome_delivery VALUES(?,?,?)
  ON CONFLICT(guild_id,user_id) DO UPDATE SET joined_at=excluded.joined_at
  WHERE excluded.joined_at>joined_at`);
 const eligible=member=>Object.values(cfg.games).some(g=>g.roleId&&member.roles.cache.has(g.roleId));
 async function welcome(member){
  try{
   if(member.guild.id!==cfg.guildId||member.user.bot||!eligible(member))return;
   if(!claim.run(member.guild.id,member.id,member.joinedTimestamp||0).changes)return;
   const {embeds,files}=await panel('welcome','Welcome to MOHGS!',
    'Open **Guild Recruitment**, tap **Apply** and complete the form. We’ll DM you when a captain opens your ticket.');
   await member.send({embeds,files,components:[link('Guild Recruitment',recruitmentUrl)]});
  }catch(e){console.warn('Welcome DM unavailable:',e.message);}
 }
 client.on('guildMemberAdd',welcome);
 client.on('guildMemberUpdate',(old,member)=>{
  if(!eligible(old)&&eligible(member))return welcome(member);
 });

 async function send(a,title,message,color,button){
  try{
   const embed=new EmbedBuilder().setColor(color).setTitle(title).setDescription(message)
    .setFooter({text:'MOHGS • '+cfg.games[a.game].name+' • #'+a.id});
   const user=await client.users.fetch(a.user_id);
   await user.send({embeds:[embed],components:button?[button]:[],allowedMentions:{parse:[]}});
  }catch(e){console.warn('Ticket DM unavailable:',a.id,e.message);}
 }
 const jump=a=>link('Open Ticket','https://discord.com/channels/'+a.guild_id+'/'+a.ticket_id);
 function submitted(a){
  return send(a,brand.token('ticket')+' Ticket created',
   'Your application is waiting for a captain to review it. We’ll message you when the review starts.',
   0x9579ee,a.ticket_id?jump(a):null);
 }
 function opened(a){
  if(!a.ticket_id||!db.prepare("UPDATE applications SET review_started_at=? WHERE id=? AND ticket_id=? AND status='review' AND review_started_at IS NULL").run(Date.now(),a.id,a.ticket_id).changes)return;
  return send(a,brand.token('search')+' Your ticket is open',
   'A reviewer opened your ticket. Join the conversation below.',0x74cbef,jump(a));
 }
 function expired(a){
  const draft=a.status==='draft';
  const message=draft?'Your draft expired before you submitted it. You can start again anytime.':
   a.status==='pending'||(a.game==='linkStart'&&!a.review_started_at)
    ?'We’re sorry no captain picked up your application within 24 hours. You’re welcome to apply again.'
    :'We’re sorry we couldn’t finish your review within 24 hours. You’re welcome to apply again.';
  return send(a,brand.token('clock')+(draft?' Draft expired':' Ticket expired'),message,0xf0b569,link('Apply Again',recruitmentUrl));
 }
 return {submitted,opened,expired};
};

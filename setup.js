const { PermissionFlagsBits, ChannelType } = require('discord.js');

const options = {
  aa: 'Anime Adventures game role',
  acx: 'Anime Crusaders X game role',
  link: 'Link Start game role',
  captain: 'Link Start captain role',
  officer: 'Link Start officer role',
  division: 'Link Start division role assigned on acceptance',
  member: 'Link Start guild member role assigned on acceptance',
  review: 'Private Link Start review channel',
  logs: 'Private Link Start log channel'
};
const command = {
  name:'recruitmentsetup', description:'Configure game roles and private Link Start recruitment channels',
  default_member_permissions:PermissionFlagsBits.Administrator.toString(),
  options:Object.entries(options).map(([name,description])=>({
    name,description,required:true,...(['review','logs'].includes(name)
      ? {type:7,channel_types:[ChannelType.GuildText]} : {type:8})
  }))
};

function setup(db,games) {
  db.exec('CREATE TABLE IF NOT EXISTS recruitment_setup (id INTEGER PRIMARY KEY, settings TEXT NOT NULL)');
  function apply(s) {
    games.animeAdventures.roleId=s.aa;
    games.animeCrusadersX.roleId=s.acx;
    Object.assign(games.linkStart,{roleId:s.link,reviewChannelId:s.review,logsChannelId:s.logs,officerRoleId:s.officer});
    Object.assign(games.linkStart.divisions.main,{
      captainRoleId:s.captain,officerRoleId:s.officer,divisionRoleId:s.division,memberRoleId:s.member
    });
  }
  const saved=db.prepare('SELECT settings FROM recruitment_setup WHERE id=1').get();
  if(saved)apply(JSON.parse(saved.settings));
  return async i=>{
    const reply=content=>i.reply({content,ephemeral:true});
    if(!i.memberPermissions.has(PermissionFlagsBits.Administrator))return reply('Administrators only.');
    const s={};
    for(const opt of command.options){
      if(opt.type===8){
        const role=i.options.getRole(opt.name,true);
        if(role.id===i.guildId||role.managed)return reply('Choose a regular server role for '+opt.name+'.');
        if(['division','member'].includes(opt.name)&&(!role.editable||role.permissions.has(PermissionFlagsBits.Administrator)))
          return reply('Choose assignable, non-admin membership roles below the bot.');
        s[opt.name]=role.id;
      }else{
        const ch=i.options.getChannel(opt.name,true);
        if(ch.permissionsFor(i.guild.roles.everyone)?.has(PermissionFlagsBits.ViewChannel)||
           !ch.permissionsFor(i.guild.members.me)?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AttachFiles,PermissionFlagsBits.EmbedLinks]))
          return reply('Choose a private '+opt.name+' channel where the bot can read and send messages, embeds and files.');
        s[opt.name]=ch.id;
      }
    }
    if(new Set(Object.values(s)).size!==Object.keys(s).length)return reply('Select distinct roles and channels.');
    const review=i.options.getChannel('review');
    if(!['captain','officer'].every(k=>review.permissionsFor(i.options.getRole(k))?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ReadMessageHistory])))
      return reply('Allow Link Start captains and officers to see the review channel and read its history.');
    if(db.prepare("SELECT id FROM applications WHERE game='linkStart' AND (status IN ('pending','review') OR decision_log_pending=1 OR review_sync_pending=1)").get())
      return reply('Finish open Link Start reviews before changing recruitment settings.');
    db.prepare('INSERT OR REPLACE INTO recruitment_setup(id,settings) VALUES(1,?)').run(JSON.stringify(s));
    apply(s);
    return reply('Game roles saved. Link Start applications are open.');
  };
}
module.exports={command,setup};

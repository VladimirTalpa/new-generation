const {ActionRowBuilder,ButtonBuilder,ButtonStyle,PermissionFlagsBits}=require('discord.js');
const brand=require('./brand-emojis');
const {panel}=require('./panels');

function commands(cfg){
 const game={name:'game',type:3,description:'Choose a game',required:false,
  choices:Object.entries(cfg.games).map(([value,g])=>({name:g.name,value}))};
 return [
  require('./guilds').command,require('./setup').command,
  {name:'embed',description:'Post a MOHGS panel in this channel',
   default_member_permissions:PermissionFlagsBits.Administrator.toString(),
   options:[{name:'type',type:3,required:true,description:'Choose the panel to post',choices:[
    {name:'Guild Recruitment',value:'recruitment'},{name:'Captain Guide',value:'captains'}]}]},
  {name:'manage',description:'Manage your division in a private window'},
  {name:'profile',description:'View a division member profile',options:[
   {name:'member',type:6,description:'Member to view (defaults to you)',required:false},game]},
  {name:'roblox',description:'Set your Roblox username in the roster',options:[
   {name:'username',type:3,description:'Your Roblox username',required:true},game]},
  {name:'timezone',description:'Set your time zone in the roster',options:[
   {name:'timezone',type:3,description:'Example: GMT+3 or GMT-5:30',required:true},game]},
  {name:'stats',description:'View recruitment and guild statistics'}
 ];
}

async function captainGuide(){
 const view=await panel('captains','MOHGS • Captain Guide',
  'Press **Manage Division** to open your private roster. If you manage several divisions, choose one first.');
 view.embeds[0].addFields(
  {name:brand.token('user')+'  Manage members',value:'`/manage` → **Members** or **Search** → select a player. Edit their Roblox name or time zone. Removal requires a reason and confirmation.'},
  {name:brand.token('info')+'  Complete profiles',value:'**Missing Info** shows incomplete profiles. Members can update their own details with `/roblox` and `/timezone`.'},
  {name:brand.token('ticket')+'  Accept a recruit',value:'In the ticket, press **Accept** and choose the exact guild. This grants the roles and closes the ticket.'},
  {name:brand.token('crown')+'  Quick commands',value:'`/create`  Create a guild (captains only)\n`/profile`  View a player\n`/stats`  View recruitment statistics'}
 ).setFooter({text:'MOHGS  •  Captains & Officers'});
 const btn=(id,label,icon,style=ButtonStyle.Secondary)=>new ButtonBuilder()
  .setCustomId(id).setLabel(label).setEmoji(brand.icon(icon)).setStyle(style);
 return {...view,allowedMentions:{parse:[]},components:[new ActionRowBuilder().addComponents(
  btn('mg:open','Manage Division','shield',ButtonStyle.Primary),
  btn('mg:incomplete','Missing Info','info'),btn('create:open','Create Guild','crown'))]};
}

async function postPanel(i,recruitment){
 if(!i.memberPermissions.has(PermissionFlagsBits.Administrator))return i.reply({content:'Admins only.',ephemeral:true});
 const type=i.options.getString('type',true);
 if(!['recruitment','captains'].includes(type))return i.reply({content:'Choose a valid panel.',ephemeral:true});
 await i.deferReply({ephemeral:true});
 const message=await i.channel.send(type==='captains'?await captainGuide():await recruitment());
 return i.editReply('Panel posted. [View panel]('+message.url+')');
}
module.exports={commands,captainGuide,postPanel};

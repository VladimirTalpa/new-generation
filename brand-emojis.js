// Original MOHGS icon set. PNGs are generated from vector SVGs and registered as application emojis.
const sharp=require('sharp');
const icons={
 crown:['#ffce69','<path d="M10 17L22 27L32 10L42 27L54 17L48 44H16Z"/><path d="M19 52H45"/>'],
 refresh:['#6be8d7','<path d="M51 27A20 20 0 1 0 50 41M51 12V27H36"/>'],
 back:['#aac2ff','<path d="M53 32H11M27 15L11 32L27 49"/>'],
 ticket:['#d999ff','<path d="M10 20H54V29Q47 32 54 36V44H10V36Q17 32 10 29Z"/><path d="M25 22V42" stroke-dasharray="3 4"/>'],
 form:['#f8ce89','<rect x="16" y="12" width="32" height="43" rx="5"/><path d="M25 24H39M25 32H39M25 40H34"/><path d="M26 9H38V17H26Z"/>'],
 user:['#91d8ff','<circle cx="32" cy="23" r="9"/><path d="M15 51Q16 37 32 37Q48 37 49 51Z"/>'],
 game:['#88eed5','<path d="M17 26Q13 27 10 42Q8 52 17 51L26 44H38L47 51Q56 52 54 42Q51 27 47 26Z"/><path d="M22 31V43M16 37H28"/><circle cx="42" cy="34" r="2"/><circle cx="47" cy="40" r="2"/>'],
 clock:['#ffc679','<circle cx="32" cy="32" r="21"/><path d="M32 19V33L42 39"/>'],
 shield:['#c49bff','<path d="M32 8L51 16V29Q51 46 32 56Q13 46 13 29V16Z"/><path d="M23 32L30 39L42 25"/>'],
 pin:['#ff849f','<path d="M32 8C20 8 15 17 15 27C15 42 32 56 32 56S49 42 49 27C49 17 44 8 32 8Z"/><circle cx="32" cy="27" r="7"/>'],
 check:['#66f7bb','<circle cx="32" cy="32" r="22"/><path d="M19 32L28 41L46 23"/>'],
 search:['#85dbff','<circle cx="27" cy="27" r="14"/><path d="M38 38L52 52"/>'],
 cross:['#ff7791','<circle cx="32" cy="32" r="22"/><path d="M23 23L41 41M41 23L23 41"/>'],
 camera:['#ffaabe','<rect x="9" y="19" width="46" height="32" rx="6"/><path d="M20 19L24 12H40L44 19"/><circle cx="32" cy="35" r="10"/>'],
 spark:['#ffe18c','<path d="M32 8L37 26L56 32L37 38L32 56L26 38L8 32L26 26Z"/>'],
 info:['#80caff','<circle cx="32" cy="32" r="22"/><path d="M32 28V43M32 20V21"/>'],
 arrow:['#9de4ff','<path d="M10 32H51M37 18L51 32L37 46"/>'],
 chart:['#f6c16f','<path d="M11 51H54M17 45V32H26V45M29 45V23H38V45M41 45V13H50V45"/>']
};
const fallback={crown:'👑',refresh:'🔄',back:'⬅️',ticket:'🎟️',form:'📋',user:'👤',game:'🎮',clock:'🕒',shield:'🛡️',pin:'📌',check:'✅',search:'🔎',cross:'❌',camera:'📸',spark:'✨',info:'ℹ️',arrow:'➡️',chart:'📊'};
const emojiToIcon={'🎟️':'ticket','🎟':'ticket','📋':'form','👤':'user','🎮':'game','🕹️':'game','🕹':'game','🕒':'clock','⏳':'clock','🛡️':'shield','🛡':'shield','📌':'pin','✅':'check','🔎':'search','❌':'cross','📸':'camera','✨':'spark','ℹ️':'info','➡️':'arrow','📊':'chart'};
const names=Object.fromEntries(Object.keys(icons).map(k=>[k,'dt_gem_'+k]));
const ids=new Map();
const token=name=>ids.has(name)?'<:'+names[name]+':'+ids.get(name)+'>':fallback[name]||'✦';
const replace=text=>typeof text==='string'?text.replace(/🎟️|🕹️|🛡️|ℹ️|➡️|🎟|🕹|🛡|📋|👤|🎮|🕒|⏳|📌|✅|🔎|❌|📸|✨|📊/gu,e=>token(emojiToIcon[e])):text;
const ready=()=>ids.size;
const icon=key=>ids.has(key)?{id:ids.get(key),name:names[key]}:fallback[key];
const actions={
 'Open Ticket':'ticket','Watch Ticket':'search','View Units':'camera','Continue':'arrow','Go Back':'back',
 'Accept':'check','Accept & Assign Roles':'check','Reject':'cross','Close':'cross','Transfer':'arrow',
 'Cancel':'cross','Yes':'check','No':'cross','Confirm admission':'check','Change division':'shield',
 'Previous':'back','Next':'arrow','◀ Previous':'back','Next ▶':'arrow'
};
function buttonEmoji(text){
 const prefix=Object.keys(emojiToIcon).find(e=>text.startsWith(e+' '));
 const key=prefix?emojiToIcon[prefix]:actions[text];
 if(!key)return null;
 return {label:prefix?text.slice(prefix.length).trim():text.replace(/[◀▶]/g,'').trim(),emoji:icon(key)};
}
function badge(name){
 const [color,paths]=icons[name];
 return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">
 <defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="16" y2="54"><stop stop-color="#ffffff"/><stop offset=".45" stop-color="${color}"/><stop offset="1" stop-color="${color}"/></linearGradient>
 <linearGradient id="night" x2="0" y2="1"><stop stop-color="#35284d"/><stop offset="1" stop-color="#100f25"/></linearGradient></defs>
 <path d="M13 3H51L61 13V51L51 61H13L3 51V13Z" fill="url(#night)" stroke="${color}" stroke-width="3.6"/>
 <path d="M13 5H51L59 13V22L5 39V13Z" fill="${color}" opacity=".13"/>
 <path d="M12 5H31M34 59H52" stroke="white" stroke-opacity=".65" stroke-width="2"/>
 <g transform="translate(3.2 3.2) scale(.9)" fill="none" stroke="url(#g)" stroke-width="5.4" stroke-linejoin="round" stroke-linecap="round">${paths}</g></svg>`;
}
async function install(guild){
 try{
  const manager=guild.client.application.emojis;
  const existing=await manager.fetch();
  for(const [key,name] of Object.entries(names)){
   const match=existing.find(e=>e.name===name);
   if(match){ids.set(key,match.id);continue;}
   try{
    const attachment=await sharp(Buffer.from(badge(key))).png().toBuffer();
    const created=await manager.create({attachment,name});
    ids.set(key,created.id);
   }catch(e){console.warn('Icon unavailable:',name,e.message);}
  }
  console.log('Recruitment application emojis:',ids.size+'/'+Object.keys(icons).length);
 }catch(e){console.warn('Using standard emoji fallback:',e.message);}
}
module.exports={install,replace,buttonEmoji,token,ready,icon,badge};

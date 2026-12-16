const {AttachmentBuilder,EmbedBuilder}=require('discord.js');
const sharp=require('sharp');
const {token}=require('./brand-emojis');
const cache=new Map();
function landscape(create){
 const light=create?'#ffd899':'#94ecff',sky=create?'#b9608e':'#6648cd';
 const towers=[[686,161,34],[733,126,42],[778,71,52],[835,117,38],[886,150,32]];
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="240" viewBox="0 0 1000 240">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#100d30"/><stop offset=".63" stop-color="${sky}"/><stop offset="1" stop-color="${light}"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="${light}"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
 <linearGradient id="shade"><stop stop-color="#100d25"/><stop offset=".36" stop-color="#15102e" stop-opacity=".97"/><stop offset=".76" stop-color="#20153b" stop-opacity="0"/></linearGradient>
 </defs>
 <rect width="1000" height="240" fill="url(#sky)"/>
 <circle cx="772" cy="117" r="210" fill="url(#halo)"/>
 <circle cx="772" cy="117" r="88" fill="#fff6ed"/>
 <circle cx="772" cy="117" r="99" fill="none" stroke="${light}" stroke-dasharray="70 5 2 5"/>
 ${Array.from({length:90},(_,j)=>`<circle cx="${(j*117)%1000}" cy="${(j*j*13)%157}" r="${j%4===0?1.7:.85}" fill="white" opacity=".65"/>`).join('')}
 <path fill="#634d9c" d="M240 190L401 92L505 160L566 119L650 178L709 146L817 195L960 99L1000 148V240H240Z"/>
 <path fill="#372961" d="M320 187L482 126L632 198L676 165L831 205L945 155L1000 86V240H320Z"/>
 ${towers.map(([x,y,w])=>`<g transform="translate(${x} ${y})">
 <path fill="#211739" d="M0 0H${w}V160H0Z"/><path fill="#4a326b" d="M0 0H${w*.3}V124H0Z"/>
 <path fill="#17122e" d="M-5 2L${w/2} -52L${w+5} 2Z"/>
 <path fill="#9271b9" d="M-5 2L${w/2} -52L6 2Z"/>
 ${[9,24,39].map(y=>`<path stroke="${light}" stroke-width="4" d="M${w*.45} ${y}v7m9 -7v7"/>`).join('')}
 </g>`).join('')}
 <path fill="${light}" d="M804 20V5Q826 12 846 5L832 14L847 18Q829 24 806 14V24Z"/>
 <path fill="#151129" d="M0 130L510 199L610 218L676 184L726 187L778 149L851 178L932 202L1000 163V240H0Z"/>
 <path fill="#0d0c21" d="M0 210L620 238L709 211L797 193L932 222L1000 205V240H0Z"/>
 <rect width="1000" height="240" fill="url(#shade)"/>
 ${create?`<g transform="translate(581 28)">
 <path d="M-10 8H135" stroke="#feca83" stroke-width="6" stroke-linecap="round"/>
 <path d="M4 7H121V176L62 143L4 176Z" fill="#471b48" stroke="#ffcf86" stroke-width="3"/>
 <path d="M14 10H111V158L62 131L14 158Z" fill="#75264d" stroke="#e69678" stroke-width="2"/>
 <path d="M62 10H111V158L62 131Z" fill="#421333" opacity=".45"/>
 <path d="M62 28L72 62L99 75L72 87L62 118L52 87L25 75L52 62Z" fill="#ffcf86"/>
 <path d="M62 56L73 75L62 94L51 75Z" fill="#fff8da"/>
 </g>`:''}
 <path stroke="${light}" fill="none" opacity=".5" d="M31 14H969L986 31V209L969 226H31L14 209V31Z"/>
 <path fill="${light}" d="M60 49L66 61L78 67L66 73L60 85L54 73L42 67L54 61Z"/>
 </svg>`;
}
async function panel(kind,title,description){
 const create=kind==='create',welcome=kind==='welcome',guide=kind==='captains',reviews=kind==='reviews';
 const e=new EmbedBuilder().setColor(create?0xe59391:0x9d87ff).setTitle(token(create?'crown':'shield')+' '+title).setDescription(description);
 try{
  if(!cache.has(kind)){
   const {textPath}=require('./visuals');
   const svg=landscape(create).replace('</svg>',textPath('M O H G S',94,76,24,create?'#ffd899':'#94ecff','bold',3)+
    textPath(reviews?'Recruitment desk':guide?'Captain guide':welcome?'Join our guild':create?'Guild creation':'Guild management',47,149,48,'#fffaff','bold')+
    textPath(reviews?'APPLICATION REVIEW':guide?'DIVISION MANAGEMENT':welcome?'GUILD RECRUITMENT':create?'CAPTAIN ACCESS':'PRIVATE ROSTER',50,193,18,'#cabdea','bold',3)+'</svg>');
   cache.set(kind,sharp(Buffer.from(svg)).png().toBuffer());
  }
  const file=new AttachmentBuilder(await cache.get(kind),{name:'guild.png'});
  return {embeds:[e.setImage('attachment://guild.png')],attachments:[],files:[file]};
 }catch(err){cache.delete(kind);console.warn('Guild illustration unavailable',err.message);return {embeds:[e],attachments:[]};}
}
module.exports={panel,landscape};

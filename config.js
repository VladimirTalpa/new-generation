// Division keys are persisted in SQLite. Keep them stable when roles change sections.
// One entry per section is the public application choice. Staff choose the exact role.
function divisions(staff, sections) {
  const result = {};
  for (const [section, { entry, roles }] of Object.entries(sections)) {
    for (const [key, name, divisionRoleId] of roles) {
      result[key] = {
        ...staff, name, divisionRoleId, section,
        publicName: section,
        assignmentOnly: key !== entry
      };
    }
  }
  return result;
}

module.exports = {
  guildId: '1259733702280216638',
  applicationChannelId: '1572875035775996035',
  draftCategoryId: '',
  ticketCategoryId: '1441500200173572298',
  games: {
    linkStart: {
      name: 'Link Start',
      roleId: '1582664700024463420',
      reviewChannelId: '1582673393159905451',
      logsChannelId: '1582673500794261504',
      officerRoleId: process.env.LS_OFFICER_ROLE_ID,
      divisions: divisions({
        captainRoleId: '1582673181615984752',
        officerRoleId: process.env.LS_OFFICER_ROLE_ID,
        memberRoleId: process.env.LS_MEMBER_ROLE_ID
      }, {
        Main: { entry: 'main', roles: [
          ['main', 'MOHGS Main Guild', '1582685309680750633']
        ] }
      })
    },
    animeAdventures: {
      name: 'Anime Adventures',
      roleId: '1567572521782480977', aliases: ['AA'],
      reviewChannelId: '1572875096937336842',
      logsChannelId: '1572875367679533106',
      officerRoleId: '1566616473269706932',
      divisions: divisions({
        captainRoleId: '1566615964374671440',
        officerRoleId: '1566616473269706932',
        memberRoleId: '1519110690416361493'
      }, {
        Main: { entry: 'zero', roles: [
          ['zero', 'MOHGS Main Guild', '1519110843114061845']
        ] },
        Divisions: { entry: 'division1', roles: [
          ['division1', 'Division 1', '1418102529312424037'],
          ['division2', 'Division 2', '1519110788277731529'],
          ['division3', 'Division 3', '1568615745124958319'],
          ['division4', 'Division 4', '1566616770012254428'],
          ['division5', 'Division 5', '1568102018029977660'],
          ['division6', 'Division 6', '1568102052993695906'],
          ['division8', 'Division 8', '1570068932562395216'],
          ['division12', 'Division 12', '1570932500715405362'],
          ['division13', 'Division 13', '1570209223369957527']
        ] }
      })
    },
    animeCrusadersX: {
      name: 'Anime Crusaders X',
      roleId: '1571768396897456220', aliases: ['ACX','Anime Crusaders'],
      reviewChannelId: '1572875165036183593',
      logsChannelId: '1572875327187722341',
      officerRoleId: '1572467415575695421',
      divisions: divisions({
        captainRoleId: '1572467317257015316',
        officerRoleId: '1572467415575695421',
        memberRoleId: '1572467647042420756'
      }, {
        Main: { entry: 'main', roles: [
          ['main', 'MOHGS Main Guild', '1572468620557025341']
        ] },
        Competitive: { entry: 'sub1', roles: [
          ['main2', 'Voxtech Main', '1576026430813376654'],
          ['sub2', 'Moggers Guild', '1573785638711332936'],
          ['sub1', 'Division 1', '1572468489380167750'],
          ['sub3', 'Voxtech Division 1', '1576028532004491395'],
          ['casual2', 'Division 2', '1573958613276303390'],
          ['cyralis', 'Cyralis Division', '1576684530235080844']
        ] },
        Casual: { entry: 'casual', roles: [
          ['casual4', 'Division 4', '1574342166816489502'],
          ['casual3', 'Voxtech Division 3', '1576029195988115557'],
          ['voxtech2', 'Voxtech Division 2', '1576655072736190534'],
          ['casual', 'Division 3', '1572469015035781222'],
          ['gilga', 'Gilga Division', '1578703888322789437'],
          ['crimson', 'Crimson Division', '1576711683949334608']
        ] }
      })
    }
  }
};

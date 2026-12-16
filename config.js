// Mohgs Discord IDs. Divisions are managed directly in this file.
module.exports = {
  guildId: '1259733702280216638',
  applicationChannelId: '1572875035775996035',
  draftCategoryId: '',
  ticketCategoryId: '1441500200173572298',
  games: {
    linkStart: {
      name: 'Link Start',
      roleId: process.env.LS_GAME_ROLE_ID,
      reviewChannelId: process.env.LS_REVIEW_CHANNEL_ID,
      logsChannelId: process.env.LS_LOGS_CHANNEL_ID,
      officerRoleId: process.env.LS_OFFICER_ROLE_ID,
      divisions: {
        main: {
          name: 'Link Start Guild',
          captainRoleId: process.env.LS_CAPTAIN_ROLE_ID,
          officerRoleId: process.env.LS_OFFICER_ROLE_ID,
          divisionRoleId: process.env.LS_DIVISION_ROLE_ID,
          memberRoleId: process.env.LS_MEMBER_ROLE_ID
        }
      }
    },
    animeAdventures: {
      name: 'Anime Adventures',
      roleId: process.env.AA_GAME_ROLE_ID, aliases: ['AA'],
      reviewChannelId: '1572875096937336842',
      logsChannelId: '1572875367679533106',
      officerRoleId: '1566616473269706932',
      divisions: {
        zero: {
          name: 'Division Zero',
          requirementsUrl: '',
          captainRoleId: '1566615964374671440',
          officerRoleId: '1566616473269706932',
          divisionRoleId: '1519110843114061845',
          memberRoleId: '1519110690416361493'
        }
      }
    },
    animeCrusadersX: {
      name: 'Anime Crusaders X',
      roleId: process.env.ACX_GAME_ROLE_ID, aliases: ['ACX','Anime Crusaders'],
      reviewChannelId: '1572875165036183593',
      logsChannelId: '1572875327187722341',
      officerRoleId: '1572467415575695421',
      divisions: {
        main: {
          name: 'Main Guild 1',
          publicName: 'Main',
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1572468620557025341',
          memberRoleId: '1572467647042420756'
        },
        main2: {
          name: 'Main Guild 2',
          assignmentOnly: true,
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1576026430813376654',
          memberRoleId: '1572467647042420756'
        },
        sub1: {
          name: 'Sub Guild 1',
          publicName: 'Sub',
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1572468489380167750',
          memberRoleId: '1572467647042420756'
        },
        sub2: {
          name: 'Sub Guild 2',
          assignmentOnly: true,
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1573785638711332936',
          memberRoleId: '1572467647042420756'
        },
        sub3: {
          name: 'Sub Guild 3',
          assignmentOnly: true,
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1576028532004491395',
          memberRoleId: '1572467647042420756'
        },
        casual: {
          name: 'Casual Guild 1',
          publicName: 'Casual',
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1572469015035781222',
          memberRoleId: '1572467647042420756'
        },
        casual2: {
          name: 'Casual Guild 2',
          assignmentOnly: true,
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1573958613276303390',
          memberRoleId: '1572467647042420756'
        },
        casual3: {
          name: 'Casual Guild 3',
          assignmentOnly: true,
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1576029195988115557',
          memberRoleId: '1572467647042420756'
        },
        casual4: {
          name: 'Casual Guild 4',
          assignmentOnly: true,
          requirementsUrl: '',
          captainRoleId: '1572467317257015316',
          officerRoleId: '1572467415575695421',
          divisionRoleId: '1574342166816489502',
          memberRoleId: '1572467647042420756'
        }
      }
    }
  }
};

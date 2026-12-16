const roleName = name => name.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g, '');

function gamesFor(games, roles) {
  return Object.entries(games).filter(([, game]) => {
    if (game.roleId) return roles.has(game.roleId);
    const aliases = [game.name, ...(game.aliases || [])].map(roleName);
    return [...roles.values()].some(role => aliases.includes(roleName(role.name)));
  });
}

const questions = [
  ['username', 'Roblox username', 20],
  ['character_name', 'In-game character name', 64],
  ['player_level', 'Current level', 9],
  ['lives_left', 'Remaining lives', 9],
  ['hero_class', 'Hero class', 64]
];

function readAnswers(fields) {
  const values = questions.map(([key]) => fields.getTextInputValue(key).trim());
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(values[0])) return {error:'Invalid Roblox username.'};
  for (const [index, [, label, max]] of questions.entries()) {
    const value = values[index];
    if (!value || value.length > max || /[\r\n]/.test(value))
      return {error:'Please check the field “'+label+'”.'};
    if ([2,3].includes(index) && !/^\d+$/.test(value))
      return {error:label+' must be a whole number, 0 or higher.'};
  }
  return {values};
}

module.exports = {gamesFor, questions, readAnswers};

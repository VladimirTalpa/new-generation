# Mohgs Ticket Bot

Discord recruitment system for **Anime Adventures**, **Anime Crusaders X** and **Link Start**.

## Features
- One public recruitment panel: `/embed type:Guild Recruitment` (administrator only)
- Use `/embed` → **Recruitment Guide • Captains** in a staff channel for ticket instructions and direct links to the three review channels. Repost after changing a review channel.
- Post `/embed type:Captain Guide` in a staff channel. Buttons open private division management, incomplete profiles or guild creation. Only administrators can publish panels.
- Use `/profile`, `/roblox`, `/timezone` and `/stats` for profiles and statistics.
- Game and division selection, requirements confirmation, mandatory Roblox username
- Private screenshot upload for AA and ACX. Link Start opens a ticket directly after five answers.
- Separate application review channels and acceptance/rejection logs for each game
- Private tickets for captains and officers. Transfer is available when another division is open.
- Accept assigns the selected guild role and the shared member role when configured. Existing roles are preserved.
- Rejection reason and DM notifications
- SQLite application history and text transcripts in logs
- Duplicate active application prevention; 1-hour draft expiration and 24-hour submitted application expiration
- Private illustrated `/manage` with roster, search, incomplete profiles and statistics
- Captains use `/create` to register a guild for their game. The bot creates a zero-permission role named “Game • Guild”. The creator retains management access while holding that game’s captain role. Other staff need the division role and the appropriate game staff role.
- New divisions appear in the acceptance menu. Players continue to select broad recruitment categories. Link Start uses the new division role alone until a shared member role is configured.
- Static divisions live in `config.js`. Captain-created divisions persist in the SQLite divisions table. Back up the data volume before moving the bot.

## Installation
1. Install **Node.js 20+** and run `npm install`.
2. Copy `.env.example` to `.env` and put your Discord bot token in `DISCORD_TOKEN`. **Never commit the token.**
3. Set all IDs in `config.js`: server, review channels, log channels, division captain roles, numbered division roles and member roles. Optionally configure draft and ticket categories.
4. Enable **Message Content Intent** in the Discord Developer Portal.
5. Invite the bot with Manage Channels, Manage Roles, View Channels, Send Messages, Read Message History, Attach Files and slash-command permissions. Its highest role must be above the roles it assigns.
6. Run `npm start`, then use `/embed type:Guild Recruitment` in the public recruitment channel.

## Game roles and Link Start

Game roles, Link Start captain, review and log channels are already configured in config.js. Link Start admissions assign MOHGS Main Guild by default. ACX applicants choose Main, Competitive or Casual. Anime Adventures applicants choose Main or Divisions. To add the optional roles, run /setup as an administrator. Choose the three public game roles, four separate Link Start roles (captain, officer, division and member), and two private text channels (review and logs). Give captains and officers access to review. Keep both channels hidden from applicants. The bot needs to assign the division and member roles. Settings persist in SQLite and take precedence over config.js. Existing panels keep working.

The bot checks the configured game role IDs on each application step.

## Hosting
Persist the `data/` directory across deployments; it contains the SQLite database and screenshots. This is particularly important on Railway, where ephemeral storage is not durable.

## Testing
This is the initial implementation and has not yet been tested against a live Discord server. Before production, verify permissions, screenshot upload, captain access, acceptance, rejection, transfers, and logging. Configure actual channel/role IDs first.

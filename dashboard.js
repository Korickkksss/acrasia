const crypto = require('crypto');
const express = require('express');
const session = require('express-session');

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  log: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  login: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4"/><path d="m10 8 4 4-4 4"/><path d="M14 12H4"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  toggle: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="2"/>',
  userplus: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M19 8v6M16 11h6"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  ticket: '<path d="M3 9V6h18v3a2 2 0 0 0 0 6v3H3v-3a2 2 0 0 0 0-6z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 5v3"/><circle cx="12" cy="4" r="1"/><circle cx="9" cy="14" r="1"/><circle cx="15" cy="14" r="1"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M5 12v9h14v-9"/><path d="M12 8c-2 0-4-1-4-3s3-2 4 1c1-3 4-3 4-1s-2 3-4 3z"/>',
  coins: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9a3 3 0 0 0-2.5-1c-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2a3 3 0 0 1-2.5-1"/><path d="M12 6v2M12 16v2"/>',
  game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v4M5 12h4"/><path d="M16 11h.01M18 13.5h.01"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.2l-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3"/><path d="M13 15h4"/>',
  pin: '<path d="M12 17v5"/><path d="M8 3h8l-1 6 3 4H6l3-4z"/>',
  tool: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M3 13h18"/>',
  headset: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  heart: '<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M16 4a4 4 0 0 1 0 8"/><path d="M18 14c2.5.8 4 3.2 4 7"/>',
  send: '<path d="M21 3 10.5 13.5"/><path d="M21 3l-6.5 18-4-7.5L3 9.5z"/>',
};
const ic = (n, s = 18) => `<svg class=i width="${s}" height="${s}" viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=1.8 stroke-linecap=round stroke-linejoin=round aria-hidden=true>${ICONS[n] || ''}</svg>`;
const CATICON = { info: 'info', mod: 'ban', fun: 'game', eco: 'coins', gw: 'gift', panel: 'ticket', util: 'tool' };

const G = ['General', 'Onboarding', 'Essentials', 'Server', 'Utilities', 'Community'];
const SYSTEMS = [
  { id: 'settings', g: G[0], i: 'settings', n: 'Settings', d: 'Prefix, accent color and embed footer.', f: [
    { k: 'prefix', t: 'text', l: 'Prefix', max: 3, req: 1 }, { k: 'color', t: 'color', l: 'Accent / embed color', h: 'Also themes this dashboard.' }, { k: 'footer', t: 'text', l: 'Embed footer', max: 100 }] },
  { id: 'logging', g: G[0], i: 'log', n: 'Logging', d: 'Logs automod actions, warnings, bans and raids.', a: c => !!c.logChannel, f: [{ k: 'logChannel', t: 'chan', l: 'Log channel' }] },
  { id: 'access', g: G[0], i: 'lock', n: 'Dashboard Access', d: 'Choose who is allowed to open and change this dashboard.', owner: 1, a: c => c.dashMode !== 'manage', f: [
    { k: 'dashMode', t: 'sel', l: 'Who can use the dashboard', o: [['manage', 'Anyone with Manage Server (default)'], ['admin', 'Administrators only'], ['trusted', 'Only the trusted people below']], h: 'The server owner always has access. Only the owner can change this page.' },
    { k: 'dashTrusted', t: 'ids', l: 'Trusted members (user IDs)', h: 'One ID per line. Used when "Only the trusted people" is selected.' },
    { k: 'dashRole', t: 'role', l: 'Trusted role', h: 'Everyone with this role is trusted too (trusted mode only).' }] },
  { id: 'info', g: G[0], i: 'info', n: 'Info & Stats', d: 'Look up users, servers, channels and bot stats.', cmds: ['help', 'ping', 'botinfo', 'uptime', 'avatar', 'banner', 'userinfo', 'serverinfo', 'channelinfo', 'roleinfo', 'membercount', 'snipe', 'servericon', 'roles', 'invite', 'serverbanner', 'boosters', 'bots', 'inrole @role', 'emojis', 'joinpos', 'permissions', 'channels', 'snowflake <id>', 'firstmessage', 'editsnipe'], f: [] },
  { id: 'welcome', g: G[1], i: 'login', n: 'Welcome & Goodbye', d: 'Greet arrivals, DM them and mark departures.', a: c => !!c.welcomeChannel, f: [
    { k: 'welcomeChannel', t: 'chan', l: 'Channel' }, { k: 'welcomeMsg', t: 'area', l: 'Welcome message', h: 'Variables: {user} {username} {server} {count}' },
    { k: 'leaveMsg', t: 'area', l: 'Goodbye message' }, { k: 'welcomeDM', t: 'text', l: 'Welcome DM', h: 'Empty = off' }] },
  { id: 'verify', g: G[1], i: 'shield', n: 'Verify System', d: 'Members press a button to get access.', a: c => !!c.verifyRole, cmds: ['verifypanel'], f: [{ k: 'verifyRole', t: 'role', l: 'Role given on verify' }] },
  { id: 'buttonroles', g: G[1], i: 'toggle', n: 'Button Roles', d: 'Members tap a button to get or drop a role.', cmds: ['buttonrole @role Label'], f: [] },
  { id: 'autorole', g: G[1], i: 'userplus', n: 'Auto Roles', d: 'Give a role to everyone who joins.', a: c => !!c.autorole, f: [{ k: 'autorole', t: 'role', l: 'Role' }] },
  { id: 'levels', g: G[1], i: 'trend', n: 'Levels', d: 'XP from chat, rank cards and a leaderboard.', a: c => c.leveling, cmds: ['rank', 'leaderboard'], f: [
    { k: 'leveling', t: 'tog', l: 'Enable leveling', h: '15-25 XP per message, once a minute' }, { k: 'levelMsg', t: 'text', l: 'Level-up message', max: 200, h: 'Variables: {user} {level}' }] },
  { id: 'tickets', g: G[2], i: 'ticket', n: 'Ticketing', d: 'Private support channels opened with a button.', a: c => !!c.ticketRole, cmds: ['ticketpanel'], f: [
    { k: 'ticketRole', t: 'role', l: 'Support role' }, { k: 'ticketCategory', t: 'cat', l: 'Category for tickets' }] },
  { id: 'automod', g: G[2], i: 'bot', n: 'Auto Moderation', d: 'Links, spam, caps, raids and banned words.', a: c => c.antiLink || c.antiSpam || c.antiCaps || c.antiRaid || c.maxMentions > 0 || c.bannedWords.length > 0, f: [
    { k: 'antiLink', t: 'tog', l: 'Anti-link', h: 'Deletes links and invites' }, { k: 'antiSpam', t: 'tog', l: 'Anti-spam', h: '6 messages in 5s = 1 min timeout' },
    { k: 'antiCaps', t: 'tog', l: 'Anti-caps', h: 'Deletes shouting (70%+ capitals)' }, { k: 'antiRaid', t: 'tog', l: 'Anti-raid', h: '8+ joins in 10s = joiners timed out 10 min' },
    { k: 'maxMentions', t: 'num', l: 'Mention limit', min: 0, max: 50, h: '0 = off' }, { k: 'bannedWords', t: 'list', l: 'Banned words', h: 'Separate with commas. Manage Messages members are exempt.' }] },
  { id: 'moderation', g: G[2], i: 'ban', n: 'Moderation', d: 'Staff commands with role-hierarchy checks.', cmds: ['kick', 'ban', 'hardban', 'unban', 'timeout', 'unmute', 'warn', 'warnings', 'clearwarns', 'purge', 'slowmode', 'lock', 'unlock', 'nuke confirm', 'role', 'nick', 'softban', 'unwarn <@user> 1', 'topic text', 'hide', 'unhide', 'rename name', 'dehoist', 'pin', 'unpin', 'botclear', 'purgeuser @user 20'], f: [] },
  { id: 'giveaways', g: G[3], i: 'gift', n: 'Giveaways', d: 'Button entry, automatic draws and rerolls.', a: c => Object.keys(c.giveaways).length > 0, cmds: ['gstart 1h 1 Prize', 'gend <message id>', 'greroll <message id>'], f: [] },
  { id: 'economy', g: G[3], i: 'coins', n: 'Economy', d: 'Currency, daily rewards, work, slots and robbing.', a: c => c.ecoEnabled, cmds: ['balance', 'daily', 'work', 'gamble 100', 'slots 100', 'rob @user', 'pay @user 50', 'richest', 'weekly', 'beg', 'deposit all', 'withdraw 100', 'crime', 'fish'], f: [
    { k: 'ecoEnabled', t: 'tog', l: 'Enable economy', h: 'Balances are saved per server' }, { k: 'ecoSymbol', t: 'text', l: 'Currency symbol', max: 8 }, { k: 'dailyAmount', t: 'num', l: 'Daily reward', min: 1, max: 100000 }] },
  { id: 'games', g: G[3], i: 'game', n: 'Fun & Games', d: 'Quick games, jokes and silly commands.', cmds: ['rps rock', 'dice', 'roll 2d20', '8ball', 'coinflip', 'choose a | b', 'poll question', 'joke', 'fact', 'ship @user', 'rate pizza', 'hug @user', 'slap @user', 'reverse text', 'wyr', 'mock text', 'pat @user', 'iq', 'roast @user', 'compliment @user', 'kiss @user', 'cuddle @user', 'bite @user', 'highfive @user', 'truth', 'dare', 'question', 'emojify text', 'clap text', 'simp'], f: [] },
  { id: 'starboard', g: G[3], i: 'star', n: 'Starboard', d: 'Pin popular messages to a hall of fame.', a: c => !!c.starboardChannel, f: [
    { k: 'starboardChannel', t: 'chan', l: 'Channel' }, { k: 'starThreshold', t: 'num', l: 'Stars needed', min: 1, max: 50 }] },
  { id: 'custom', g: G[3], i: 'terminal', n: 'Custom Commands', d: 'Your own commands and phrase auto-responders.', a: c => Object.keys(c.customCmds).length + Object.keys(c.responders).length > 0, f: [
    { k: 'customCmds', t: 'lines', strip: 1, l: 'Commands (name=reply)' }, { k: 'responders', t: 'lines', l: 'Auto-responders (phrase=reply)' }] },
  { id: 'sticky', g: G[4], i: 'pin', n: 'Sticky Messages', d: 'A note that stays at the bottom of a channel.', a: c => Object.keys(c.stickies).length > 0, cmds: ['sticky <text>', 'unsticky'], f: [] },
  { id: 'utility', g: G[4], i: 'tool', n: 'Utility Tools', d: 'Reminders, AFK, calculator, announcements and embeds.', cmds: ['remind 10m take a break', 'afk reason', 'calc 2*(3+4)', 'announce #channel text', 'say text', 'embed Title | text', 'qr text', 'color #5865F2', 'password 20', 'base64 encode text', 'enlarge <emoji>'], f: [] },
  { id: 'tempvoice', g: G[4], i: 'headset', n: 'Temporary Voice', d: 'Join a hub to get a private voice room.', a: c => !!c.joinVc, f: [{ k: 'joinVc', t: 'voice', l: 'Hub voice channel' }] },
  { id: 'suggestions', g: G[5], i: 'bulb', n: 'Suggestions', d: 'Members suggest ideas, everyone votes.', a: c => !!c.suggestChannel, cmds: ['suggest <idea>'], f: [{ k: 'suggestChannel', t: 'chan', l: 'Suggestions channel' }] },
  { id: 'boost', g: G[5], i: 'heart', n: 'Boost Messages', d: 'Thank members who boost the server.', a: c => !!c.boostChannel, f: [
    { k: 'boostChannel', t: 'chan', l: 'Channel' }, { k: 'boostMsg', t: 'area', l: 'Message', h: 'Variables: {user} {username} {server}' }] },
];

const CSS = `:root{--bg:#0a0b0e;--line:#262a33;--mut:#8d919c;--tx:#eceef2;--ease:cubic-bezier(.2,.8,.2,1)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}html{scroll-behavior:smooth}
body{margin:0;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--tx);min-height:100vh;overflow-x:hidden}
body.lock{overflow:hidden}
body:before,body:after{content:"";position:fixed;z-index:-1;border-radius:50%;filter:blur(90px);pointer-events:none}
body:before{width:420px;height:420px;background:rgba(var(--rgb),.45);top:-150px;right:-130px;animation:drift 14s ease-in-out infinite alternate}
body:after{width:360px;height:360px;background:rgba(var(--rgb),.22);bottom:-130px;left:-130px;animation:drift 18s ease-in-out infinite alternate-reverse}
.wrap{max-width:760px;margin:auto;padding:0 16px 120px;animation:fade .5s both}
a{color:var(--c);text-decoration:none}h1,h2,h3{margin:0}
.rise{animation:rise .6s var(--ease) backwards;animation-delay:calc(var(--i,0)*45ms)}
.top{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:10px;margin:0 -16px 8px;padding:10px 16px;background:rgba(10,11,14,.72);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-bottom:1px solid rgba(255,255,255,.05)}
.top .tt{flex:1;color:#fff;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.top button{display:inline-flex;align-items:center}.top .tt{display:flex;align-items:center;gap:10px}.top .tt span{overflow:hidden;text-overflow:ellipsis}
.i{flex:none;vertical-align:-.2em}.ph{display:flex;align-items:center;justify-content:center;font-weight:700;color:#cfd2d9;letter-spacing:.02em}
.ph.sm{width:30px;height:30px;border-radius:9px;font-size:12px;animation:none;box-shadow:none;flex:none}
.dh b{display:flex;align-items:center;gap:10px;min-width:0}.dh b span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.quick a{display:inline-flex;align-items:center;gap:7px}.chips button{display:inline-flex;align-items:center;gap:7px}
.cgroup h3 span{display:flex;align-items:center;gap:8px}.perm{display:inline-flex;align-items:center;gap:5px}
.top button,.ghost{background:rgba(255,255,255,.05);border:1px solid var(--line);color:#fff;border-radius:11px;padding:8px 12px;font:inherit;font-size:16px;cursor:pointer;transition:background .2s,transform .15s}
.top button:active,.ghost:active{transform:scale(.92)}.ghost{font-size:13px;color:#cfd2d9}
.bd{position:fixed;inset:0;z-index:19;background:rgba(0,0,0,.55);backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .3s}.bd.open{opacity:1;pointer-events:auto}
.drawer{position:fixed;inset:0 auto 0 0;width:82%;max-width:310px;z-index:20;overflow-y:auto;padding:16px 12px;background:rgba(17,18,22,.96);border-right:1px solid var(--line);transform:translateX(-104%);transition:transform .38s var(--ease)}
.drawer.open{transform:none}
.drawer a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;color:#cfd2d9;transition:background .2s,transform .2s,color .2s}
.drawer a:hover{background:rgba(255,255,255,.06);transform:translateX(3px)}.drawer a.cur{background:rgba(var(--rgb),.16);color:#fff}
.drawer h4{margin:16px 12px 4px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#6c707b}
.dh{display:flex;justify-content:space-between;align-items:center;margin:0 6px 10px}.dh button{background:0;border:0;color:#aaa;font-size:20px;cursor:pointer}
.dot{width:7px;height:7px;border-radius:50%;background:var(--c);margin-left:auto;animation:pulse 2s infinite}
.hero{display:flex;gap:14px;align-items:center;margin:8px 0 16px}
.hero img,.ph{width:60px;height:60px;border-radius:18px;background:#1c1f26;object-fit:cover;box-shadow:0 8px 28px -8px rgba(var(--rgb),.7);animation:float 4s ease-in-out infinite}.hero .ph{font-size:22px}
.hero h2{font-size:24px;letter-spacing:-.02em}.hero .em{display:inline-flex;color:var(--c);background:none;animation:none}
small{color:#7f838e;display:block;margin-top:4px}.eyebrow{color:var(--c);font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin:0}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.card,.stat,.sys{background:linear-gradient(160deg,rgba(255,255,255,.05),rgba(255,255,255,.014));border:1px solid var(--line);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.stat{border-radius:16px;padding:14px;color:var(--mut);font-size:12px}.stat b{display:block;font-size:26px;color:#fff;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.meter{display:block;height:5px;border-radius:5px;background:rgba(255,255,255,.08);margin-top:8px;overflow:hidden}.meter b{display:block;height:100%;font-size:0;border-radius:5px;background:linear-gradient(90deg,rgba(var(--rgb),.5),var(--c));animation:widen 1.1s var(--ease) .3s backwards}
.card{border-radius:18px;padding:16px;margin:12px 0}
.card h3{font-size:12px;text-transform:uppercase;letter-spacing:.09em;color:var(--mut);margin-bottom:8px}
.live{display:inline-block;width:8px;height:8px;border-radius:50%;background:#3ddc84;margin-right:6px;animation:pulseg 1.8s infinite}
.mini{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}.mini div{font-size:12px;color:var(--mut)}.mini b{display:block;font-size:17px;color:#fff}
.chart{display:flex;align-items:flex-end;gap:3px;height:84px;margin-top:12px}
.chart i{flex:1;border-radius:4px 4px 0 0;background:linear-gradient(to top,rgba(var(--rgb),.25),var(--c));transform-origin:bottom;animation:grow .8s var(--ease) backwards;animation-delay:calc(var(--i)*28ms);transition:filter .2s}.chart i:hover{filter:brightness(1.4)}
.axis{display:flex;justify-content:space-between;font-size:10px;color:#666a75;margin-top:6px}
.tools{display:flex;flex-direction:column;gap:10px;margin:18px 0 10px}
.search{position:relative}.search svg{position:absolute;left:13px;top:50%;transform:translateY(-50%);opacity:.6;pointer-events:none}.search input{margin:0;padding-left:38px;border-radius:14px}
.chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px}.chips::-webkit-scrollbar{display:none}
.chips button{flex:none;background:rgba(255,255,255,.04);border:1px solid var(--line);color:#a3a7b1;padding:7px 14px;border-radius:999px;font:inherit;font-size:13px;cursor:pointer;transition:all .25s var(--ease)}
.chips button.on{background:var(--c);border-color:var(--c);color:#fff;box-shadow:0 6px 18px -6px rgba(var(--rgb),.8)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:400px){.grid{grid-template-columns:1fr}}
.sys{position:relative;overflow:hidden;border-radius:18px;padding:15px;color:#fff;display:flex;flex-direction:column;gap:6px;transition:transform .3s var(--ease),border-color .3s,box-shadow .3s}
.sys[hidden]{display:none}.sys b{font-size:15px}.sys small{margin:0;line-height:1.35}.sys .ic{display:inline-flex;color:#d6d9e0;background:none;transition:transform .35s var(--ease),color .3s}.sys:hover .ic{color:var(--c)}
.sys .st{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:8px;font-size:12px;color:#6c707b}
@media(hover:hover){.sys:hover{transform:translateY(-4px);border-color:rgba(var(--rgb),.65);box-shadow:0 14px 34px -14px rgba(var(--rgb),.6)}.sys:hover .ic{transform:scale(1.18) rotate(-6deg)}}
.sys:active{transform:scale(.97)}
.srv{flex-direction:row;align-items:center;gap:14px;margin:10px 0}.srv .ph{width:46px;height:46px;border-radius:14px;animation:none;box-shadow:none}.srv b{flex:1}
.pill{padding:4px 10px;border-radius:999px;border:1px solid #2d313a;color:#9ea2ad;font-size:12px}
.pill.on{border-color:rgba(var(--rgb),.6);color:var(--c);background:rgba(var(--rgb),.1)}.pill.on:before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--c);margin-right:6px;animation:pulse 1.8s infinite}
.empty{text-align:center;color:var(--mut);padding:30px 0}.empty[hidden]{display:none}
label.f{display:block;font-size:13px;color:#a8acb7;margin-top:12px}
input,select,textarea{width:100%;margin-top:5px;padding:11px 12px;background:rgba(0,0,0,.35);color:#f1f2f5;border:1px solid #2d313a;border-radius:12px;font:inherit;transition:border-color .2s,box-shadow .2s,background .2s}
input:focus,select:focus,textarea:focus{outline:0;border-color:var(--c);box-shadow:0 0 0 3px rgba(var(--rgb),.22);background:rgba(0,0,0,.5)}
input[type=color]{height:46px;padding:3px;cursor:pointer}textarea{resize:vertical}
label.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 0;border-top:1px solid var(--line);cursor:pointer}label.row:first-child{border-top:0}label.row small{margin:0}label.row input{display:none}
label.row i{flex:none;width:48px;height:28px;border-radius:14px;background:#343842;position:relative;transition:background .3s}
label.row i:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.4);transition:left .35s cubic-bezier(.34,1.56,.64,1)}
label.row input:checked+i{background:var(--c)}label.row input:checked+i:after{left:23px}
code{background:rgba(0,0,0,.4);border:1px solid #2a2e37;padding:5px 10px;border-radius:9px;display:inline-block;margin:5px 5px 0 0;font-size:13px;cursor:pointer;transition:all .2s}
code:hover{border-color:rgba(var(--rgb),.6);transform:translateY(-1px)}code.copied{background:rgba(var(--rgb),.25);border-color:var(--c)}
.cmdrow{display:flex;flex-direction:column;gap:3px;padding:11px 0;border-top:1px solid var(--line)}.cmdrow:first-of-type{border-top:0}.cmdrow span{color:var(--mut);font-size:13px}.cmdrow code{align-self:flex-start;margin:0}.cmdrow[hidden]{display:none}
.bar{position:fixed;left:0;right:0;bottom:0;z-index:9;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(to top,var(--bg) 60%,transparent);display:flex;justify-content:center;animation:barup .55s var(--ease) both}
.bar button,.btn{position:relative;overflow:hidden;background:linear-gradient(135deg,var(--c),rgba(var(--rgb),.7));color:#fff;border:0;border-radius:14px;padding:14px 28px;font:650 16px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;max-width:728px;cursor:pointer;box-shadow:0 10px 30px -10px rgba(var(--rgb),.8);transition:transform .2s,filter .2s}
.bar button:hover,.btn:hover{filter:brightness(1.1)}.bar button:active,.btn:active{transform:scale(.97)}
form.dirty .bar button{animation:pulse 1.8s infinite}.bar button:disabled{filter:grayscale(.3) brightness(.9)}
.sp{width:16px;height:16px;border-radius:50%;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;animation:spin .7s linear infinite}
.rp{position:absolute;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:rgba(255,255,255,.35);transform:scale(0);animation:ripple .6s linear;pointer-events:none}
.toast{background:linear-gradient(135deg,#1f7a4a,#176a3f);border:1px solid #2b9c61;padding:11px 15px;border-radius:12px;margin:8px 0;animation:toast 3.2s var(--ease) both}.toast.out{display:none}
.login{text-align:center;padding:90px 0 24px}.logo{display:inline-flex;color:var(--c);animation:float 3.5s ease-in-out infinite}
.login h1{font-size:36px;margin:8px 0;letter-spacing:-.03em}.login h1 span{background:linear-gradient(90deg,var(--c),#fff,var(--c));background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 5s linear infinite}
.login p{color:var(--mut);margin:0 0 26px}.feat{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:22px}.feat span{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);color:#a8acb7;background:rgba(255,255,255,.03)}
@keyframes rise{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes drift{from{transform:translate3d(0,0,0) scale(1)}to{transform:translate3d(-50px,70px,0) scale(1.2)}}
@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes widen{from{width:0}}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(var(--rgb),.55)}100%{box-shadow:0 0 0 11px rgba(var(--rgb),0)}}
@keyframes pulseg{0%{box-shadow:0 0 0 0 rgba(61,220,132,.6)}100%{box-shadow:0 0 0 9px rgba(61,220,132,0)}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes toast{0%{opacity:0;transform:translateY(-12px) scale(.96)}10%{opacity:1;transform:none}85%{opacity:1}100%{opacity:0}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes shine{from{background-position:0 0}to{background-position:200% 0}}
@keyframes ripple{to{transform:scale(5);opacity:0}}
@keyframes barup{from{transform:translateY(100%);opacity:0}to{transform:none;opacity:1}}
/* v4 */
.wrap{transition:none}body.leaving .wrap{animation:out .17s ease forwards}
body:before,body:after{opacity:.9}
.banner{padding:18px;border-radius:22px;border:1px solid var(--line);background:linear-gradient(135deg,rgba(var(--rgb),.22),rgba(255,255,255,.02) 70%);position:relative;overflow:hidden}
.banner:after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.07) 50%,transparent 70%);transform:translateX(-100%);animation:sheen 5s ease-in-out 1s infinite;pointer-events:none}
.quick{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.quick a{color:#dfe1e7;font-size:13px;padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.04);transition:all .25s var(--ease)}
.quick a:hover{border-color:rgba(var(--rgb),.7);background:rgba(var(--rgb),.14);transform:translateY(-2px)}
.sys:before,.card:before{content:"";position:absolute;inset:0;border-radius:inherit;background:radial-gradient(240px circle at var(--mx,50%) var(--my,50%),rgba(var(--rgb),.16),transparent 65%);opacity:0;transition:opacity .3s;pointer-events:none}
.card{position:relative;overflow:hidden}
@media(hover:hover){.sys:hover:before,.card:hover:before{opacity:1}}
.stat{transition:transform .3s var(--ease),border-color .3s}@media(hover:hover){.stat:hover{transform:translateY(-3px);border-color:rgba(var(--rgb),.5)}}
.bars{margin-top:6px}.br{display:grid;grid-template-columns:minmax(70px,110px) 1fr 38px;gap:10px;align-items:center;font-size:13px;margin-top:10px;color:#cfd2d9}
.br span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.br b{text-align:right;color:#fff;font-variant-numeric:tabular-nums}
.br i{display:block;height:8px;border-radius:8px;background:rgba(255,255,255,.07);position:relative;overflow:hidden}
.br i:after{content:"";position:absolute;inset:0;width:var(--w);border-radius:8px;background:linear-gradient(90deg,rgba(var(--rgb),.45),var(--c));animation:widen 1s var(--ease) .4s backwards}
.cgroup h3{display:flex;justify-content:space-between;align-items:center;cursor:pointer;margin-bottom:0;user-select:none}
.cgroup h3:after{content:"⌄";margin-left:10px;font-size:16px;transition:transform .35s var(--ease)}.cgroup.collapsed h3:after{transform:rotate(-90deg)}
.cgroup h3 span{flex:1}.cgroup h3 em{font-style:normal;font-size:11px;background:rgba(var(--rgb),.16);color:var(--c);padding:2px 9px;border-radius:999px;letter-spacing:0}
.cgroup[hidden]{display:none}
.acc{display:grid;grid-template-rows:1fr;transition:grid-template-rows .38s var(--ease);margin-top:8px}.acc>div{overflow:hidden}.cgroup.collapsed .acc{grid-template-rows:0fr}
.crow1{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.perm{font-size:11px!important;color:#e6c36a!important;background:rgba(230,195,106,.1);border:1px solid rgba(230,195,106,.25);padding:1px 8px;border-radius:999px}
.ds{position:absolute;top:-12px;left:50%;transform:translate(-50%,8px);opacity:0;background:#1c1f26;border:1px solid var(--line);padding:4px 12px;border-radius:999px;font-size:12px;color:#d8dae0;transition:all .3s var(--ease);pointer-events:none;white-space:nowrap}
form.dirty .ds{opacity:1;transform:translate(-50%,0)}
#cp{position:fixed;left:50%;bottom:90px;z-index:50;transform:translate(-50%,20px);opacity:0;background:#1c1f26;border:1px solid rgba(var(--rgb),.6);color:#fff;padding:9px 16px;border-radius:999px;font-size:13px;max-width:86vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:all .3s var(--ease);pointer-events:none;box-shadow:0 10px 30px -10px rgba(var(--rgb),.8)}
#cp.show{opacity:1;transform:translate(-50%,0)}
.srv small{font-size:12px;margin-top:2px}
.toast{position:relative;overflow:hidden}.toast:after{content:"";position:absolute;left:0;bottom:0;height:3px;width:100%;background:rgba(255,255,255,.55);transform-origin:left;animation:bar 3.2s linear forwards}
@keyframes out{to{opacity:0;transform:translateY(8px)}}
@keyframes sheen{0%,60%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
@keyframes bar{to{transform:scaleX(0)}}
@media(min-width:700px){.stats{grid-template-columns:repeat(4,1fr)}.grid{grid-template-columns:repeat(3,1fr)}}
@media(min-width:960px){
.drawer{transform:none!important;width:272px;max-width:none;z-index:8;background:rgba(14,15,19,.88);backdrop-filter:blur(14px)}
.bd,.top #mb,.dh button{display:none!important}
body:has(.drawer) .wrap{max-width:none;margin-left:272px;padding:0 32px 120px}
body:has(.drawer) .wrap>.top{margin:0 -32px 8px}
body:has(.drawer) .wrap>:not(.top):not(.drawer):not(.bd):not(form){max-width:1000px;margin-left:auto;margin-right:auto}
body:has(.drawer) .wrap>form{max-width:1000px;margin:0 auto}
body:has(.drawer) .bar{left:272px}
.grid{grid-template-columns:repeat(3,1fr)}}
/* v5 control center */
.acard{scroll-margin-top:76px;overflow:visible}.acard h3{font-size:16px;text-transform:none;letter-spacing:0;color:#fff;margin-bottom:2px}.acard>p{margin:0 0 4px;color:var(--mut);font-size:13px}
.acard .btn{margin-top:16px;max-width:none;padding:12px 20px;font-size:15px}.acard .btn:disabled{filter:grayscale(.3) brightness(.9)}
.acard .btn.danger{background:linear-gradient(135deg,#ed4245,#b3272b);box-shadow:0 10px 30px -12px rgba(237,66,69,.8)}
.toast{position:sticky;top:64px;z-index:6;white-space:pre-line;cursor:pointer}.toast a{color:#fff;text-decoration:underline;margin-left:10px;white-space:nowrap}
.toast.keep{animation:none}.toast.keep:after{display:none}.toast.err{background:linear-gradient(135deg,#8a2a2d,#6e2023);border-color:#c0383c}
.mem{position:relative;display:block}.mres{position:absolute;left:0;right:0;top:100%;z-index:7;margin-top:4px;display:block;background:#14161b;border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:0 14px 34px -10px rgba(0,0,0,.7)}.mres:empty{display:none}
.mres button{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;background:0;border:0;color:#e8eaee;font:inherit;text-align:left;cursor:pointer}.mres button:hover{background:rgba(var(--rgb),.16)}
.mres img{width:24px;height:24px;border-radius:50%}.mres small{margin:0 0 0 auto}.pick{display:block;margin-top:5px;font-size:12px;color:var(--c)}
.pvwrap{margin-top:16px;max-width:540px}.pvc{margin-bottom:6px;color:#dcdee3;white-space:pre-wrap;word-break:break-word}
.pv{display:flex;border-radius:8px;overflow:hidden;background:#2b2d31;color:#dcdee3;font-size:14px}.pv:before{content:"";width:4px;flex:none;background:var(--ec,#5865F2)}
.pvb{padding:10px 14px 12px;min-width:0;flex:1;overflow:hidden;word-break:break-word}.pvb>div:empty{display:none}.pvb img[hidden]{display:none}
.pvth{float:right;width:64px;height:64px;border-radius:6px;object-fit:cover;margin:2px 0 8px 12px}.pva{font-size:13px;font-weight:600;margin-bottom:4px;color:#fff}
.pvt{font-weight:700;color:#fff;margin-bottom:4px;font-size:15px}.pvd{white-space:pre-wrap}.pvf{display:grid;gap:8px;margin-top:8px}.pvf b{display:block;font-size:13px;color:#fff}.pvf span{white-space:pre-wrap}
.pvi{display:block;max-width:100%;border-radius:6px;margin-top:10px}.pvft{margin-top:8px;font-size:12px;color:#a3a6ae;clear:both}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}`;

const SCRIPT = `<script>(function(){
var $=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var D=$('#dr'),B=$('#bd');
function openD(v){D.classList.toggle('open',v);B.classList.toggle('open',v);document.body.classList.toggle('lock',v)}
$('#mb').onclick=function(){openD(true)};$('#mx').onclick=function(){openD(false)};B.onclick=function(){openD(false)};
document.addEventListener('keydown',function(e){if(e.key==='Escape')openD(false)});
var q=$('#q');
function apply(){var on=$('.chips .on'),g=on?on.dataset.g:'',t=q?q.value.trim().toLowerCase():'';
$$('.sys[data-g]').forEach(function(s){s.hidden=!((!g||s.dataset.g===g)&&(!t||s.dataset.s.indexOf(t)>-1))});
var n=$('#none');if(n)n.hidden=$$('.sys[data-g]:not([hidden])').length>0}
$$('.chips button').forEach(function(b){b.onclick=function(){$$('.chips button').forEach(function(x){x.classList.toggle('on',x===b)});apply()}});
if(q)q.oninput=apply;
var cq=$('#cq');
function capply(){var t=cq?cq.value.trim().toLowerCase():'',on=$('.cchips .on'),g=on?on.dataset.c:'',vis=0;
$$('.cmdrow').forEach(function(r){r.hidden=!!t&&r.dataset.s.indexOf(t)<0});
$$('.cgroup').forEach(function(c){var has=!!c.querySelector('.cmdrow:not([hidden])');c.hidden=!has||(!!g&&c.dataset.c!==g);if(!c.hidden)vis++;if(t&&has)c.classList.remove('collapsed')});
var n=$('#cnone');if(n)n.hidden=vis>0}
if(cq)cq.oninput=capply;
$$('.cchips button').forEach(function(b){b.onclick=function(){$$('.cchips button').forEach(function(x){x.classList.toggle('on',x===b)});capply()}});
$$('.cgroup h3').forEach(function(h){h.onclick=function(){h.parentNode.classList.toggle('collapsed')}});
$$('[data-count]').forEach(function(el){var to=+el.dataset.count,t0=performance.now();
(function step(t){var p=Math.min(1,(t-t0)/1000),e=1-Math.pow(1-p,3);el.textContent=Math.round(to*e).toLocaleString();if(p<1)requestAnimationFrame(step)})(t0)});
var t=$('.toast');if(t){t.onclick=function(e){if(e.target.tagName!=='A')t.classList.add('out')};if(!t.classList.contains('keep'))setTimeout(function(){t.classList.add('out')},3200)}
$$('.mem').forEach(function(w){var hid=w.querySelector('input[type=hidden]'),inp=w.querySelector('.ms'),res=w.querySelector('.mres'),pk=w.querySelector('.pick'),tm;
function clr(){res.innerHTML=''}
inp.addEventListener('input',function(){var v=inp.value.trim();hid.value=/^[0-9]{17,20}$/.test(v)?v:'';pk.textContent=hid.value?'Using ID '+hid.value:'';clearTimeout(tm);if(v.length<1||hid.value){clr();return}
tm=setTimeout(function(){fetch(w.dataset.url+'?q='+encodeURIComponent(v),{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(l){clr();l.forEach(function(u){var b=document.createElement('button');b.type='button';if(u.av){var im=document.createElement('img');im.src=u.av;im.alt='';b.appendChild(im)}var s=document.createElement('span');s.textContent=u.name;b.appendChild(s);var sm=document.createElement('small');sm.textContent=u.user;b.appendChild(sm);b.onclick=function(ev){ev.preventDefault();ev.stopPropagation();hid.value=u.id;inp.value=u.name;pk.textContent='Selected: '+u.user;clr()};res.appendChild(b)})}).catch(clr)},250)});
document.addEventListener('click',function(e){if(!w.contains(e.target))clr()})});
var pv=$('#pv');if(pv){var F=pv.closest('form'),NL=String.fromCharCode(10);
var gv=function(n){return F.elements[n]?F.elements[n].value:''},st=function(k,v){var el=pv.querySelector('[data-e='+k+']');if(el)el.textContent=v},im2=function(k,v){var el=pv.querySelector('[data-e='+k+']');if(el){el.hidden=!/^https?:/i.test(v);if(!el.hidden)el.src=v}};
function up(){pv.style.setProperty('--ec',gv('color')||'#5865F2');st('author',gv('author'));st('title',gv('title'));st('desc',gv('description'));st('content',gv('content'));
st('footer',gv('footer')+(F.elements.stamp&&F.elements.stamp.checked?(gv('footer')?' \u2022 ':'')+'Today':''));im2('image',gv('image'));im2('thumb',gv('thumbnail'));
var fb=pv.querySelector('[data-e=fields]');fb.innerHTML='';gv('fields').split(NL).slice(0,10).forEach(function(l){var p=l.split('|');if(p.length<2||!p[0].trim()||!p[1].trim())return;var d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');b.textContent=p[0].trim();s.textContent=p[1].trim();d.appendChild(b);d.appendChild(s);fb.appendChild(d)})}
F.addEventListener('input',up);F.addEventListener('change',up);up()}
$$('form[data-a]').forEach(function(f){f.addEventListener('submit',function(e){if(f.dataset.confirm&&!confirm(f.dataset.confirm)){e.preventDefault();return}var b=f.querySelector('.btn');if(b){b.dataset.l=b.textContent;b.disabled=true;b.innerHTML='<span class=sp></span>Working\u2026'}})});
var f=$('form[data-f]');if(f){f.addEventListener('input',function(){f.classList.add('dirty')});
f.addEventListener('submit',function(){f.dataset.sub=1;var b=f.querySelector('.bar button');b.disabled=true;b.innerHTML='<span class=sp></span>Saving…'})}
document.addEventListener('click',function(e){var c=e.target.closest('code');
if(c&&navigator.clipboard){navigator.clipboard.writeText(c.textContent).then(function(){c.classList.add('copied');say('Copied '+c.textContent);setTimeout(function(){c.classList.remove('copied')},700)}).catch(function(){})}});
document.addEventListener('pointerdown',function(e){var b=e.target.closest('.bar button,.btn,.sys');if(!b||b.disabled)return;
var r=b.getBoundingClientRect(),s=document.createElement('span');s.className='rp';s.style.left=(e.clientX-r.left)+'px';s.style.top=(e.clientY-r.top)+'px';b.appendChild(s);setTimeout(function(){s.remove()},650)});

var cp=document.createElement('div');cp.id='cp';document.body.appendChild(cp);var cpT;
function say(t){cp.textContent=t;cp.classList.add('show');clearTimeout(cpT);cpT=setTimeout(function(){cp.classList.remove('show')},1400)}
document.addEventListener('pointermove',function(e){var s=e.target.closest&&e.target.closest('.sys,.card');if(!s)return;var r=s.getBoundingClientRect();s.style.setProperty('--mx',(e.clientX-r.left)+'px');s.style.setProperty('--my',(e.clientY-r.top)+'px')});
document.addEventListener('click',function(e){var a=e.target.closest('a[href]');
if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.button||a.target||a.origin!==location.origin||(a.hash&&a.pathname===location.pathname))return;
e.preventDefault();document.body.classList.add('leaving');setTimeout(function(){location.href=a.href},170)});
window.addEventListener('pageshow',function(){document.body.classList.remove('leaving');$$('form[data-a] .btn').forEach(function(b){if(b.dataset.l){b.disabled=false;b.textContent=b.dataset.l}})});
window.addEventListener('beforeunload',function(e){var f=$('form[data-f]');if(f&&f.classList.contains('dirty')&&!f.dataset.sub){e.preventDefault();e.returnValue=''}});
})()</script>`;

const fmtDur = ms => { const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`; };

module.exports = ({ client, cfg, setCfg, DEFAULTS, activity, cmdUse = new Map(), help = {}, actions: A }) => {
  const app = express();
  const { CLIENT_ID, CLIENT_SECRET, BASE_URL, SESSION_SECRET } = process.env;
  const REDIRECT = `${BASE_URL}/callback`;
  app.set('trust proxy', 1);
  // uptime monitors can ping this to keep a free host awake and to alert you when the bot is down
  app.get('/health', (req, res) => res.status(client.isReady() ? 200 : 503).json({ ok: client.isReady(), ping: Math.round(client.ws.ping), uptime: Math.round(process.uptime()) }));
  app.use(express.urlencoded({ extended: true }));
  app.use(session({ secret: SESSION_SECRET || 'change-me', resave: false, saveUninitialized: false, cookie: { sameSite: 'lax', maxAge: 6048e5 } }));

  const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
  const page = (body, accent, title = 'Dashboard') => { const a = /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#5865F2';
    return `<!doctype html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name=theme-color content="#0a0b0e"><title>${esc(title)}</title>
<style>:root{--c:${a};--rgb:${rgb(a)}}${CSS}</style></head><body><div class=wrap>${body}</div></body></html>`; };
  // server icon: real icon when set, otherwise the server's initials (never an empty box)
  const gIcon = (g, size = 64, cls = 'ph') => { const u = g.iconURL({ extension: 'png', size: 128, forceStatic: true });
    return u ? `<img class=\"${cls}\" src=\"${u}\" width=${size} height=${size} alt=\"\" referrerpolicy=no-referrer>` : `<div class=\"${cls}\">${esc((g.nameAcronym || g.name || '?').slice(0, 2).toUpperCase())}</div>`; };
  const need = (req, res, next) => req.session.user ? next() : res.redirect('/login');
  const clamp = (v, lo, hi, d) => { const n = parseInt(v); return Number.isNaN(n) ? d : Math.min(hi, Math.max(lo, n)); };
  const lines = o => Object.entries(o).map(([k, v]) => `${k}=${v}`).join('\n');
  const parse = (s, strip) => {
    const o = {};
    String(s || '').split('\n').slice(0, 50).forEach(l => {
      const i = l.indexOf('='); if (i < 1) return;
      let k = l.slice(0, i).trim().toLowerCase(); if (strip) k = k.replace(/\s+/g, '');
      const v = l.slice(i + 1).trim().slice(0, 1000); if (k && v) o[k.slice(0, 50)] = v;
    });
    return o;
  };

  const sel = (n, items, cur) => `<select name=${n}><option value="">None</option>${items.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select>`;
  const field = (l, inner, h) => `<label class=f>${l}${inner}${h ? `<small>${esc(h)}</small>` : ''}</label>`;
  const render = (f, c, L) => {
    const v = c[f.k];
    switch (f.t) {
      case 'tog': return `<label class=row><span>${f.l}<small>${esc(f.h || '')}</small></span><input type=checkbox name=${f.k} ${v ? 'checked' : ''}><i></i></label>`;
      case 'text': return field(f.l, `<input name=${f.k} maxlength=${f.max || 500} value="${esc(v)}">`, f.h);
      case 'area': return field(f.l, `<textarea name=${f.k} rows=3>${esc(v)}</textarea>`, f.h);
      case 'num': return field(f.l, `<input type=number name=${f.k} min=${f.min} max=${f.max} value=${v}>`, f.h);
      case 'color': return field(f.l, `<input type=color name=${f.k} value="${esc(v)}">`, f.h);
      case 'chan': return field(f.l, sel(f.k, L.text, v), f.h);
      case 'voice': return field(f.l, sel(f.k, L.voice, v), f.h);
      case 'cat': return field(f.l, sel(f.k, L.cat, v), f.h);
      case 'role': return field(f.l, sel(f.k, L.roles, v), f.h);
      case 'sel': return field(f.l, `<select name=${f.k}>${f.o.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`, f.h);
      case 'ids': return field(f.l, `<textarea name=${f.k} rows=3>${esc(v.join('\n'))}</textarea>`, (f.h || '') + (v.length ? ' Currently: ' + v.map(i => L.g.members.cache.get(i)?.user.username || i).join(', ') : ''));
      case 'lines': return field(f.l, `<textarea name=${f.k} rows=5>${esc(lines(v))}</textarea>`, f.h);
      case 'list': return field(f.l, `<textarea name=${f.k} rows=3>${esc(v.join(', '))}</textarea>`, f.h);
    }
  };
  const read = (f, b, g) => {
    const x = b[f.k];
    switch (f.t) {
      case 'tog': return !!x;
      case 'text': case 'area': return String(x || '').slice(0, f.max || 500) || (f.req ? DEFAULTS[f.k] : '');
      case 'num': return clamp(x, f.min, f.max, DEFAULTS[f.k]);
      case 'color': return /^#[0-9a-f]{6}$/i.test(x) ? x : DEFAULTS[f.k];
      case 'chan': case 'voice': case 'cat': return g.channels.cache.has(x) ? x : '';
      case 'role': return g.roles.cache.has(x) ? x : '';
      case 'sel': return f.o.some(([k]) => k === x) ? x : DEFAULTS[f.k];
      case 'ids': return [...new Set(String(x || '').split(/[\s,]+/).filter(v => /^\d{17,20}$/.test(v)))].slice(0, 50);
      case 'lines': return parse(x, f.strip);
      case 'list': return String(x || '').split(',').map(w => w.trim().toLowerCase()).filter(Boolean).slice(0, 100);
    }
  };

  // ---- auth ----
  app.get('/login', (req, res) => {
    req.session.state = crypto.randomBytes(16).toString('hex');
    res.redirect(`https://discord.com/oauth2/authorize?client_id=${CLIENT_ID}&response_type=code&scope=identify%20guilds&redirect_uri=${encodeURIComponent(REDIRECT)}&state=${req.session.state}`);
  });
  app.get('/callback', async (req, res) => {
    if (!req.query.code || req.query.state !== req.session.state) return res.status(400).send('Bad state');
    const t = await (await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, grant_type: 'authorization_code', code: req.query.code, redirect_uri: REDIRECT }) })).json();
    if (!t.access_token) return res.status(400).send('Login failed');
    const h = { Authorization: `Bearer ${t.access_token}` };
    const user = await (await fetch('https://discord.com/api/users/@me', { headers: h })).json();
    const guilds = await (await fetch('https://discord.com/api/users/@me/guilds', { headers: h })).json();
    req.session.user = { id: user.id, name: user.username };
    req.session.guilds = guilds.map(g => g.id); // real access is checked live per server by A.access
    req.session.csrf = crypto.randomBytes(16).toString('hex');
    res.redirect('/');
  });
  app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

  app.get('/', async (req, res) => {
    if (!req.session.user) return res.send(page(`<div class=login><div class=logo>${ic('bot', 56)}</div><h1>Bot <span>Dashboard</span></h1><p>Manage every system from your phone.</p>
<a class=btn href=/login>Login with Discord</a><div class=feat><span>${ic('zap', 14)}Live settings</span><span>${ic('shield', 14)}Moderation</span><span>${ic('users', 14)}Community</span><span>${ic('coins', 14)}Economy</span></div></div>`, '#5865F2', 'Bot Dashboard'));
    const mine = [...client.guilds.cache.filter(g => (req.session.guilds || []).includes(g.id)).values()];
    const ok = await Promise.all(mine.map(g => A.access(g, req.session.user.id).catch(() => null)));
    const list = mine.filter((g, i) => ok[i]);
    res.send(page(`<div class="hero rise"><span class=em>${ic('home', 38)}</span><div><p class=eyebrow>Welcome back</p><h2>Your servers</h2><small>${esc(req.session.user.name)} · <a href=/logout>Logout</a></small></div></div>` +
      (list.map((g, i) => `<a class="sys srv rise" style="--i:${i + 1}" href="/g/${g.id}">${gIcon(g, 46)}<b>${esc(g.name)}<small>${g.memberCount.toLocaleString()} members</small></b><span>›</span></a>`).join('') ||
        '<p class=empty>No servers found where you have dashboard access and the bot is added.</p>'), '#5865F2', 'Your servers'));
  });

  const guard = async (req, res, next) => {
    const g = client.guilds.cache.get(req.params.id);
    if (!g || !(req.session.guilds || []).includes(g.id)) return res.status(403).send('No access');
    try {
      if (!(await A.access(g, req.session.user.id))) return res.status(403).send(page(`<div class=login><div class=logo>${ic('lock', 56)}</div><h1>No <span>access</span></h1><p>You are not allowed to use the dashboard for ${esc(g.name)}.<br>Ask the server owner to add you.</p><a class=btn href=/>Back to servers</a></div>`, '#5865F2', 'No access'));
    } catch (e) { console.error(e); return res.status(500).send('Something went wrong'); }
    req.g = g; next();
  };
  const shell = (g, c, body, cur = '', title = g.name) => page(`<header class=top><button type=button id=mb aria-label=Menu>${ic('menu', 20)}</button><a class=tt href="/g/${g.id}">${gIcon(g, 30, 'ph sm')}<span>${esc(g.name)}</span></a><a class=ghost href=/>Servers</a></header>
<div class=bd id=bd></div>
<nav class=drawer id=dr><div class=dh><b>${gIcon(g, 30, 'ph sm')}<span>${esc(g.name)}</span></b><button type=button id=mx aria-label=Close>${ic('x', 20)}</button></div>
<a class="${cur === '' ? 'cur' : ''}" href="/g/${g.id}">${ic('home')} Overview</a><a class="${cur === 'commands' ? 'cur' : ''}" href="/g/${g.id}/commands">${ic('terminal')} All commands</a>
<h4>Control center</h4>${A.PAGES.map(p => `<a class="${cur === 'do:' + p.id ? 'cur' : ''}" href="/g/${g.id}/do/${p.id}">${ic(p.i)} ${p.n}</a>`).join('')}
${G.map(gr => `<h4>${gr}</h4>${SYSTEMS.filter(s => s.g === gr).map(s => `<a class="${cur === s.id ? 'cur' : ''}" href="/g/${g.id}/${s.id}">${ic(s.i)} ${s.n}${s.a && s.a(c) ? '<span class=dot></span>' : ''}</a>`).join('')}`).join('')}</nav>
${body}${SCRIPT}`, c.color, `${title} · Dashboard`);

  // ---- overview ----
  app.get('/g/:id', need, guard, (req, res) => {
    const g = req.g, c = cfg(g.id), h = Math.floor(Date.now() / 36e5), a = activity.get(g.id) || {};
    const v = Array.from({ length: 24 }, (_, i) => a[h - 23 + i] || 0), max = Math.max(1, ...v), total = v.reduce((x, y) => x + y, 0);
    const ch = g.channels.cache, text = ch.filter(x => x.type === 0).size, voice = ch.filter(x => x.type === 2).size;
    const on = SYSTEMS.filter(s => s.a && s.a(c)).length, togglable = SYSTEMS.filter(s => s.a).length;
    let i = 0;
    const tc = [...cmdUse.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5), tmax = Math.max(1, ...tc.map(x => x[1]));
    const topCmds = () => `<div class="card rise" style="--i:${++i}"><h3>${ic('flame', 15)} Top commands · since restart</h3>${tc.length ? `<div class=bars>${tc.map(([n, k]) => `<div class=br><span>${esc(c.prefix + n)}</span><i style="--w:${Math.round(k / tmax * 100)}%"></i><b>${k}</b></div>`).join('')}</div>` : '<small>No commands used yet. Try one in your server!</small>'}</div>`;
    res.send(shell(g, c, `<div class="hero banner rise">${gIcon(g, 60)}<div><p class=eyebrow>Overview</p><h2>${esc(g.name)}</h2></div></div>
<div class="quick rise" style="--i:1"><a href="/g/${g.id}/do/send">${ic('send', 15)} Send embed</a><a href="/g/${g.id}/do/members">${ic('users', 15)} Member actions</a><a href="/g/${g.id}/commands">${ic('terminal', 15)} Commands</a><a href="/g/${g.id}/moderation">${ic('ban', 15)} Moderation</a><a href="/g/${g.id}/automod">${ic('bot', 15)} Auto mod</a><a href="/g/${g.id}/welcome">${ic('login', 15)} Welcome</a><a href="/g/${g.id}/settings">${ic('settings', 15)} Settings</a></div>
<div class=stats>
<div class="stat rise" style="--i:${++i}"><b data-count="${g.memberCount}">${g.memberCount}</b>Members</div>
<div class="stat rise" style="--i:${++i}"><b><span data-count="${on}">${on}</span> / ${togglable}</b>Systems active<span class=meter><b style="width:${Math.round(on / Math.max(1, togglable) * 100)}%"></b></span></div>
<div class="stat rise" style="--i:${++i}"><b>${text} · ${voice}</b>Text · voice channels</div>
<div class="stat rise" style="--i:${++i}"><b data-count="${g.roles.cache.size}">${g.roles.cache.size}</b>Roles</div></div>
<div class="card rise" style="--i:${++i}"><h3><span class=live></span>Bot status</h3>
<div class=mini><div><b>${Math.round(client.ws.ping)}ms</b>Ping</div><div><b>${fmtDur(client.uptime || 0)}</b>Uptime</div><div><b>${client.guilds.cache.size}</b>Servers</div></div></div>
${topCmds()}
<div class="card rise" style="--i:${++i}"><h3>Activity · last 24 hours</h3><b style="font-size:24px" data-count="${total}">${total}</b> <small style="display:inline">messages since the bot last restarted</small>
<div class=chart>${v.map((n, k) => `<i style="--i:${k};height:${Math.max(5, n / max * 100)}%" title="${n} messages"></i>`).join('')}</div><div class=axis><span>24h ago</span><span>12h</span><span>now</span></div></div>
<p class=eyebrow style="margin:20px 2px 8px">Control center · run commands from here</p>
<div class=grid>${A.PAGES.map((p, k) => `<a class="sys rise" style="--i:${k + 6}" href="/g/${g.id}/do/${p.id}"><span class=ic>${ic(p.i, 24)}</span><b>${p.n}</b><small>${esc(p.d)}</small><span class=st><span></span><span>Open ›</span></span></a>`).join('')}</div>
<div class=tools><div class=search>${ic('search', 16)}<input id=q type=search placeholder="Search systems…" autocomplete=off></div>
<div class=chips><button type=button class=on>All systems</button>${G.map(x => `<button type=button data-g="${x}">${x}</button>`).join('')}</div></div>
<div class=grid>${SYSTEMS.map((s, k) => `<a class="sys rise" style="--i:${Math.min(k, 12) + 6}" data-g="${s.g}" data-s="${esc((s.n + ' ' + s.d + ' ' + s.g).toLowerCase())}" href="/g/${g.id}/${s.id}"><span class=ic>${ic(s.i, 24)}</span><b>${s.n}</b><small>${esc(s.d)}</small>
<span class=st>${s.a ? `<span class="pill ${s.a(c) ? 'on' : ''}">${s.a(c) ? 'Active' : '+ Enable'}</span>` : '<span></span>'}<span>Open ›</span></span></a>`).join('')}</div>
<p class=empty id=none hidden>No systems match your search</p>`, ''));
  });

  // ---- all commands ----
  app.get('/g/:id/commands', need, guard, (req, res) => {
    const g = req.g, c = cfg(g.id), { CATS = {}, HELP = [], perms = {} } = help;
    res.send(shell(g, c, `<div class="hero banner rise"><span class=em>${ic('terminal', 38)}</span><div><p class=eyebrow>${HELP.length} commands · ${Object.keys(CATS).length} categories</p><h2>All commands</h2><small>Prefix: <b style="color:#fff">${esc(c.prefix)}</b> · tap a command to copy it · ${ic('lock', 12)} needs permission</small></div></div>
<div class="tools rise" style="--i:1"><div class=search>${ic('search', 16)}<input id=cq type=search placeholder="Search commands…" autocomplete=off></div>
<div class="chips cchips"><button type=button class=on data-c="">All</button>${Object.entries(CATS).map(([k, v]) => `<button type=button data-c="${k}">${ic(CATICON[k] || 'info', 15)} ${esc(v.n)}</button>`).join('')}</div></div>
${Object.entries(CATS).map(([k, v], i) => { const list = HELP.filter(x => x[0] === k);
  return `<div class="card cgroup rise" data-c="${k}" style="--i:${i + 2}"><h3><span>${ic(CATICON[k] || 'info', 16)} ${esc(v.n)}</span><em>${list.length}</em></h3><div class=acc><div>${list.map(([, name, usage, desc]) =>
    `<div class=cmdrow data-s="${esc((name + ' ' + usage + ' ' + desc).toLowerCase())}"><div class=crow1><code>${esc(c.prefix + usage)}</code>${perms[name] ? `<span class=perm>${ic('lock', 11)} ${esc(perms[name])}</span>` : ''}</div><span>${esc(desc)}</span></div>`).join('')}</div></div></div>`; }).join('') || '<p class=empty>Command list unavailable.</p>'}
<p class=empty id=cnone hidden>No commands match your search</p>`, 'commands', 'Commands'));
  });

  // ---- control center: run actions from the dashboard ----
  app.get('/g/:id/api/members', need, guard, async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 32); if (!q) return res.json([]);
    const l = await req.g.members.search({ query: q, limit: 8 }).catch(() => null);
    res.json(l ? [...l.values()].map(m => ({ id: m.id, name: m.displayName, user: m.user.username, av: m.displayAvatarURL({ size: 32, extension: 'png', forceStatic: true }) })) : []);
  });

  app.get('/g/:id/do/:page', need, guard, (req, res) => {
    const p = A.PAGES.find(x => x.id === req.params.page); if (!p) return res.status(404).send('Unknown page');
    const g = req.g, c = cfg(g.id), ch = [...g.channels.cache.values()].sort((a, b) => a.rawPosition - b.rawPosition);
    const L = { text: ch.filter(x => x.type === 0 || x.type === 5), roles: [...g.roles.cache.filter(r => r.id !== g.id && !r.managed).sort((a, b) => b.position - a.position).values()] };
    const fl = req.session.flash; delete req.session.flash;
    const acts = A.ACTIONS.filter(a => a.page === p.id);
    const choose = (k, items) => `<select name=${k} required><option value="" disabled selected>Choose…</option>${items.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</select>`;
    const aField = f => {
      const dv = typeof f.def === 'function' ? f.def(c) : f.def;
      switch (f.t) {
        case 'tog': return `<label class=row><span>${f.l}<small>${esc(f.h || '')}</small></span><input type=checkbox name=${f.k}><i></i></label>`;
        case 'text': return field(f.l, `<input name=${f.k} maxlength=${f.max || 500} value="${esc(dv ?? '')}">`, f.h);
        case 'area': return field(f.l, `<textarea name=${f.k} rows=${f.rows || 3} maxlength=${f.max || 2000}>${esc(dv ?? '')}</textarea>`, f.h);
        case 'num': return field(f.l, `<input type=number name=${f.k} ${f.min != null ? `min=${f.min}` : ''} ${f.max != null ? `max=${f.max}` : ''} value="${esc(dv ?? '')}">`, f.h);
        case 'color': return field(f.l, `<input type=color name=${f.k} value="${esc(dv || '#5865F2')}">`, f.h);
        case 'sel': return field(f.l, `<select name=${f.k}>${f.o.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</select>`, f.h);
        case 'chan': return field(f.l, choose(f.k, L.text.map(x => [x.id, '#' + x.name])), f.h);
        case 'role': return field(f.l, choose(f.k, L.roles.map(x => [x.id, x.name])), f.h);
        case 'gw': { const list = Object.entries(c.giveaways || {}).filter(([, v]) => f.mode === 'active' ? !v.done : v.done);
          return field(f.l, list.length ? choose(f.k, list.map(([id, v]) => [id, `${v.prize} · ${v.entries.length} entries`])) : '<select disabled><option>Nothing here yet</option></select>', f.h); }
        case 'member': return `<label class=f>${f.l}<span class=mem data-url="/g/${g.id}/api/members"><input type=hidden name=${f.k}><input class=ms placeholder="Search by name, or paste a user ID" autocomplete=off><span class=mres></span><span class=pick></span></span>${f.h ? `<small>${esc(f.h)}</small>` : ''}</label>`;
      }
    };
    const preview = '<div class=pvwrap id=pv><div class=pvc data-e=content></div><div class=pv><div class=pvb><img class=pvth data-e=thumb alt="" hidden referrerpolicy=no-referrer><div class=pva data-e=author></div><div class=pvt data-e=title></div><div class=pvd data-e=desc></div><div class=pvf data-e=fields></div><img class=pvi data-e=image alt="" hidden referrerpolicy=no-referrer><div class=pvft data-e=footer></div></div></div></div>';
    const card = (a, i) => `<form class="card acard rise" id="${a.id}" style="--i:${Math.min(i, 8) + 1}" method=post action="/g/${g.id}/do/${p.id}/${a.id}" data-a ${a.confirm ? `data-confirm="${esc(a.confirm)}"` : ''}>
<input type=hidden name=csrf value="${req.session.csrf}"><h3>${a.n}</h3><p>${esc(a.d)}</p>${a.f.map(aField).join('')}${a.pv ? preview : ''}<button class="btn ${a.danger ? 'danger' : ''}">${esc(a.btn || 'Run')}</button></form>`;
    res.send(shell(g, c, `<a class=ghost href="/g/${g.id}" style="display:inline-block;margin-top:6px">← Overview</a>
<div class="hero rise" style="margin-top:14px"><span class=em>${ic(p.i, 38)}</span><div><p class=eyebrow>Control center</p><h2>${p.n}</h2><small>${esc(p.d)} Changes happen on your server instantly.</small></div></div>
${fl ? `<div class="toast ${fl.ok ? '' : 'err'} ${!fl.ok || fl.u ? 'keep' : ''}">${fl.ok ? '✓' : '✕'} ${esc(fl.m)}${fl.u ? `<a href="${esc(fl.u)}" target=_blank rel=noopener>Open in Discord ›</a>` : ''}</div>` : ''}
${acts.length > 1 ? `<div class="quick rise" style="--i:1">${acts.map(a => `<a href="#${a.id}">${esc(a.n)}</a>`).join('')}</div>` : ''}
${acts.map(card).join('')}`, 'do:' + p.id, p.n));
  });

  app.post('/g/:id/do/:page/:action', need, guard, async (req, res) => {
    if (req.body.csrf !== req.session.csrf) return res.status(403).send('Bad token');
    const a = A.ACTIONS.find(x => x.id === req.params.action && x.page === req.params.page); if (!a) return res.status(404).send('Unknown action');
    try {
      const x = await A.context(req.g, req.session.user.id), r = [].concat(await A.exec(a.id, x, req.body));
      req.session.flash = { ok: 1, m: r[0], u: /^https:\/\/discord\.com\//.test(r[1] || '') ? r[1] : '' };
    } catch (e) {
      if (!(e instanceof A.Fail)) console.error(e);
      req.session.flash = { ok: 0, m: e instanceof A.Fail ? e.message : 'Discord refused that. Check my permissions and that my role is above the target.' };
    }
    res.redirect(`/g/${req.g.id}/do/${req.params.page}#${a.id}`);
  });

  // ---- system pages ----
  const sysOf = (req, res, next) => { req.s = SYSTEMS.find(s => s.id === req.params.sys); if (!req.s) return res.status(404).send('Unknown system');
    if (req.s.owner && req.g.ownerId !== req.session.user.id) return res.status(403).send('Only the server owner can change who has dashboard access.'); next(); };
  app.get('/g/:id/:sys', need, guard, sysOf, (req, res) => {
    const g = req.g, c = cfg(g.id), s = req.s, ch = [...g.channels.cache.values()];
    const L = { g, text: ch.filter(x => x.type === 0), voice: ch.filter(x => x.type === 2), cat: ch.filter(x => x.type === 4), roles: [...g.roles.cache.filter(r => r.id !== g.id && !r.managed).values()] };
    res.send(shell(g, c, `<a class=ghost href="/g/${g.id}" style="display:inline-block;margin-top:6px">← Overview</a><div class="hero rise" style="margin-top:14px"><span class=em>${ic(s.i, 38)}</span><div><p class=eyebrow>${s.g}</p><h2>${s.n}</h2><small>${esc(s.d)}</small></div></div>
${req.query.saved ? '<div class=toast>✓ Saved. Changes are live.</div>' : ''}
<form method=post data-f><input type=hidden name=csrf value="${req.session.csrf}">
${s.f.length ? `<div class="card rise" style="--i:1">${s.f.map(f => render(f, c, L)).join('')}</div>` : ''}
${s.cmds ? `<div class="card rise" style="--i:2"><h3>Commands</h3>${s.cmds.map(x => `<code>${esc(c.prefix + x)}</code>`).join('')}<small>Tap a command to copy it.</small></div>` : ''}
${s.f.length ? '<div class=bar><span class=ds>● Unsaved changes</span><button>Save changes</button></div>' : ''}</form>`, s.id, s.n));
  });
  app.post('/g/:id/:sys', need, guard, sysOf, (req, res) => {
    if (req.body.csrf !== req.session.csrf) return res.status(403).send('Bad token');
    const patch = {}; req.s.f.forEach(f => { patch[f.k] = read(f, req.body, req.g); });
    setCfg(req.g.id, patch);
    res.redirect(`/g/${req.g.id}/${req.s.id}?saved=1`);
  });

  app.listen(process.env.PORT || 3000, () => console.log('Dashboard up'));
};

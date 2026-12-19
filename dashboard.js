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
  play: '<path d="M8 5v14l11-7z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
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

// ---------- information architecture: six clear sections, every page lives in exactly one ----------
const GROUPS = [
  { id: 'server', n: 'Server', i: 'server', rgb: '88,101,242', d: 'Core settings, logging and who can use this dashboard.' },
  { id: 'mod', n: 'Moderation', i: 'shield', rgb: '237,66,69', d: 'Keep the server safe with tools and automation.' },
  { id: 'welcome', n: 'Welcome & Roles', i: 'userplus', rgb: '87,242,135', d: 'Greet newcomers, verify them and hand out roles.' },
  { id: 'community', n: 'Community', i: 'users', rgb: '254,231,92', d: 'Levels, tickets, giveaways, suggestions and more.' },
  { id: 'fun', n: 'Economy & Fun', i: 'coins', rgb: '235,69,158', d: 'Currency, games and entertainment.' },
  { id: 'tools', n: 'Tools', i: 'tool', rgb: '69,200,235', d: 'Messages, embeds, stickies and custom commands.' },
];
const SYS_G = { settings: 'server', logging: 'server', access: 'server', info: 'server', moderation: 'mod', automod: 'mod',
  welcome: 'welcome', verify: 'welcome', autorole: 'welcome', buttonroles: 'welcome',
  levels: 'community', tickets: 'community', giveaways: 'community', starboard: 'community', suggestions: 'community', boost: 'community',
  economy: 'fun', games: 'fun', custom: 'tools', sticky: 'tools', utility: 'tools', tempvoice: 'tools' };
const PAGE_G = { send: 'tools', members: 'mod', channels: 'mod', panels: 'welcome', giveaways: 'community', economy: 'fun' };
// system page -> the action page that goes with it
const REL = { moderation: 'members', giveaways: 'giveaways', economy: 'economy', verify: 'panels', tickets: 'panels', buttonroles: 'panels', sticky: 'send', utility: 'send' };
SYSTEMS.forEach(s => { s.g = SYS_G[s.id] || 'tools'; });
const GBY = Object.fromEntries(GROUPS.map(g => [g.id, g]));

// Turn a usage string ("kick @user [reason]") into form fields.
// m = member picker, r = role, c = channel, s = fixed choices, lit = keyword toggle, t = free text
const parseUsage = usage => {
  const rest = usage.split(/\s+/).slice(1).join(' ');
  if (!rest) return [];
  if (/ \| /.test(rest)) return [{ t: 't', ph: rest, opt: /^\[/.test(rest) }];
  return rest.split(/\s+/).map(tok => {
    const opt = /^\[.*\]$/.test(tok), inner = tok.replace(/^[\[<]|[\]>]$/g, '');
    if (/@role/i.test(inner)) return { t: 'r', opt };
    if (/@user/i.test(inner)) return { t: 'm', opt };
    if (/^#channel/i.test(inner)) return { t: 'c', opt };
    if (!tok.startsWith('<') && /^[\w-]+(\|[\w-]+)+$/.test(inner)) return { t: 's', o: inner.split('|'), opt };
    if (!opt && !tok.startsWith('<') && /^[a-z]+$/i.test(inner)) return { t: 'lit', v: inner };
    return { t: 't', ph: inner, opt };
  });
};

const { CSS, SCRIPT } = require('./ui');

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
  // ---- shared building blocks ----
  const CATRGB = { info: '69,200,235', mod: '237,66,69', fun: '235,69,158', eco: '254,231,92', gw: '87,242,135', panel: '170,120,255', util: '88,101,242' };
  const lists = g => {
    const ch = [...g.channels.cache.values()].sort((a, b) => a.rawPosition - b.rawPosition);
    return { text: ch.filter(x => x.type === 0 || x.type === 5), roles: [...g.roles.cache.filter(r => r.id !== g.id && !r.managed).sort((a, b) => b.position - a.position).values()] };
  };
  // every page of the dashboard, grouped (drives the sidebar, the overview and the search palette)
  const items = (g, c) => GROUPS.map(gr => ({ gr, list: [
    ...SYSTEMS.filter(s => s.g === gr.id).map(s => ({ k: s.id, href: `/g/${g.id}/${s.id}`, n: s.n, d: s.d, i: s.i, on: s.a ? !!s.a(c) : null })),
    ...A.PAGES.filter(p => PAGE_G[p.id] === gr.id).map(p => ({ k: 'do:' + p.id, href: `/g/${g.id}/do/${p.id}`, n: p.n, d: p.d, i: p.i, run: 1, on: null }))] }));
  const palette = (g, c) => {
    const { HELP = [], CATS = {} } = help;
    const out = [{ n: 'Overview', d: 'Dashboard home', k: 'Page', h: `/g/${g.id}`, s: 'overview home' }, { n: 'Command center', d: 'Run any command', k: 'Page', h: `/g/${g.id}/commands`, s: 'command center commands run' }];
    items(g, c).forEach(({ gr, list }) => list.forEach(x => out.push({ n: x.n, d: x.d, k: gr.n, h: x.href, s: `${x.n} ${x.d} ${gr.n}`.toLowerCase() })));
    HELP.forEach(([cat, name, usage, desc]) => out.push({ n: c.prefix + name, d: desc, k: (CATS[cat] || {}).n || 'Command', h: `/g/${g.id}/commands#c-${name}`, s: `${name} ${usage} ${desc}`.toLowerCase() }));
    return out;
  };

  const shell = (g, c, body, cur = '', title = g.name) => page(`<header class=top><button type=button id=mb aria-label=Menu>${ic('menu', 20)}</button><a class=tt href="/g/${g.id}">${gIcon(g, 30, 'ph sm')}<span>${esc(g.name)}</span></a><button type=button id=pb>${ic('search', 16)} Search <kbd>Ctrl K</kbd></button><a class=ghost href=/>Servers</a></header>
<div class=bd id=bd></div>
<nav class=drawer id=dr><div class=dh><b>${gIcon(g, 30, 'ph sm')}<span>${esc(g.name)}</span></b><button type=button id=mx aria-label=Close>${ic('x', 20)}</button></div>
<a class="nv ${cur === '' ? 'cur' : ''}" href="/g/${g.id}">${ic('grid')} Overview</a><a class="nv ${cur === 'commands' ? 'cur' : ''}" href="/g/${g.id}/commands">${ic('terminal')} Command center</a>
${items(g, c).map(({ gr, list }) => `<h4 style="--gc:${gr.rgb}">${ic(gr.i, 14)} ${gr.n}</h4>` + list.map(x => `<a class="nv ${cur === x.k ? 'cur' : ''}" href="${x.href}">${ic(x.i)} ${esc(x.n)}${x.run ? `<span class=bolt title="Run actions">${ic('zap', 14)}</span>` : x.on ? '<span class=dot></span>' : ''}</a>`).join('')).join('')}</nav>
<main class=main>${body}</main>
<div class=pal id=pal><div><input id=pi placeholder="Jump to a page or command…" autocomplete=off><div class=pl id=pl></div></div></div>
<script>window.PAL=${JSON.stringify(palette(g, c)).replace(/</g, '\\u003c')}</script>${SCRIPT}`, c.color, `${title} · Dashboard`);

  // One runnable command: expandable card with a generated form. Runs through POST /g/:id/run/:cmd.
  const cmdCard = (g, c, name, L, csrf) => {
    const { HELP = [], perms = {}, ALIASES = {} } = help, h = HELP.find(x => x[1] === name); if (!h) return '';
    const [cat, , usage, desc] = h, al = Object.entries(ALIASES).filter(([, v]) => v === name).map(([k]) => c.prefix + k);
    const style = `--gc:${CATRGB[cat] || '88,101,242'}`, data = esc(`${name} ${usage} ${desc} ${al.join(' ')}`.toLowerCase());
    const head = `<div class=c1><code>${esc(c.prefix + usage)}</code>${perms[name] ? `<span class=perm>${ic('lock', 11)} ${esc(perms[name])}</span>` : ''}</div><span class=cd>${esc(desc)}</span>`;
    if (Object.hasOwn(A.NORUN, name)) {
      const [note, href] = A.NORUN[name];
      return `<div class="cmd lock" id="c-${esc(name)}" style="${style}" data-s="${data}"><div style="padding:12px 14px;display:flex;flex-direction:column;gap:3px">${head}<span class=none style="margin:4px 0 0">${href ? `<a href="/g/${g.id}/do/${href}">${esc(note)} ›</a>` : esc(note)}</span></div></div>`;
    }
    const opts = (arr, opt) => `<option value="">${opt ? 'None' : 'Choose…'}</option>` + arr.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
    const fields = parseUsage(usage).map((f, i) => {
      const req = !f.opt && f.t !== 'lit' ? `<input type=hidden name=q${i} value=1>` : '', tag = f.opt ? ' (optional)' : '';
      switch (f.t) {
        case 'm': return `<label class=f>Member${tag}<span class=mem data-url="/g/${g.id}/api/members"><input type=hidden name=m${i}><input class=ms placeholder="Search by name, or paste a user ID" autocomplete=off><span class=mres></span><span class=pick></span></span></label>${req}`;
        case 'r': return `<label class=f>Role${tag}<select name=r${i}>${opts(L.roles.map(r => [r.id, r.name]), f.opt)}</select></label>${req}`;
        case 'c': return `<label class=f>Channel${tag}<select name=c${i}>${opts(L.text.map(x => [x.id, '#' + x.name]), f.opt)}</select></label>${req}`;
        case 's': return `<label class=f>Choose${tag}<select name=s${i}>${f.opt ? '<option value="">None</option>' : ''}${f.o.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select></label>`;
        case 'lit': return `<label class=row><span>${esc(f.v)}<small>Tick to add this keyword</small></span><input type=checkbox name=t${i} value="${esc(f.v)}"><i></i></label>`;
        default: { const lab = f.ph.length > 40 ? 'Text' : f.ph.charAt(0).toUpperCase() + f.ph.slice(1);
          return `<label class=f>${esc(lab)}${tag}<input name=t${i} maxlength=1500 placeholder="${esc(f.ph)}" autocomplete=off></label>${req}`; }
      }
    }).join('');
    return `<details class=cmd id="c-${esc(name)}" style="${style}" data-s="${data}"><summary>${head}<span class=go>${ic('play', 14)}</span></summary>
<form data-run method=post action="/g/${g.id}/run/${esc(name)}"><input type=hidden name=csrf value="${csrf}"><input type=hidden name=channel>${fields || '<p class=none>No options needed. Just run it.</p>'}${al.length ? `<p class=al>Aliases: ${al.map(esc).join(' ')}</p>` : ''}
<div class=acts><button class=btn>${ic('play', 14)} Run</button><button type=button class=ghost data-copy="${esc(c.prefix + usage)}">${ic('copy', 14)} Copy</button></div></form></details>`;
  };
  const runbar = (g, L) => {
    const me = g.members.me, ok = L.text.filter(x => x.permissionsFor(me)?.has(['ViewChannel', 'SendMessages', 'EmbedLinks']));
    return `<div class=runbar><label>${ic('send', 14)} Run in</label><select id=runch>${ok.map(x => `<option value="${x.id}">#${esc(x.name)}</option>`).join('') || '<option value="">No channel I can talk in</option>'}</select></div>`;
  };

  // ---- overview ----
  app.get('/g/:id', need, guard, (req, res) => {
    const g = req.g, c = cfg(g.id), h = Math.floor(Date.now() / 36e5), a = activity.get(g.id) || {};
    const v = Array.from({ length: 24 }, (_, i) => a[h - 23 + i] || 0), max = Math.max(1, ...v), total = v.reduce((x, y) => x + y, 0);
    const ch = g.channels.cache, text = ch.filter(x => x.type === 0).size, voice = ch.filter(x => x.type === 2).size;
    const on = SYSTEMS.filter(s => s.a && s.a(c)).length, togglable = SYSTEMS.filter(s => s.a).length;
    const grp = items(g, c), bn = g.bannerURL({ size: 1024 }), { HELP = [] } = help;
    let i = 0;
    const tc = [...cmdUse.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5), tmax = Math.max(1, ...tc.map(x => x[1]));
    res.send(shell(g, c, `<div class="hero banner rise ${bn ? 'img' : ''}" ${bn ? `style="background-image:url('${esc(bn)}')"` : ''}>${gIcon(g, 60)}<div><p class=eyebrow>Overview</p><h2>${esc(g.name)}</h2><small>${g.memberCount.toLocaleString()} members · prefix <b style="color:#fff">${esc(c.prefix)}</b> · ${HELP.length} commands</small></div>
<div class=cta><a class=ghost href="/g/${g.id}/commands">${ic('terminal', 15)} Command center</a><a class=ghost href="/g/${g.id}/do/send">${ic('send', 15)} Send embed</a></div></div>
<div class=stats>
<div class="stat rise" style="--i:${++i}"><b data-count="${g.memberCount}">${g.memberCount}</b>Members</div>
<div class="stat rise" style="--i:${++i}"><b><span data-count="${on}">${on}</span> / ${togglable}</b>Systems active<span class=meter><b style="width:${Math.round(on / Math.max(1, togglable) * 100)}%"></b></span></div>
<div class="stat rise" style="--i:${++i}"><b>${text} · ${voice}</b>Text · voice channels</div>
<div class="stat rise" style="--i:${++i}"><b data-count="${g.roles.cache.size}">${g.roles.cache.size}</b>Roles</div></div>
<div class=duo>
<div class="card rise" style="--i:${++i}"><h3><span class=live></span>Bot status</h3>
<div class=mini><div><b>${Math.round(client.ws.ping)}ms</b>Ping</div><div><b>${fmtDur(client.uptime || 0)}</b>Uptime</div><div><b>${client.guilds.cache.size}</b>Servers</div></div></div>
<div class="card rise" style="--i:${++i}"><h3>${ic('flame', 15)} Top commands · since restart</h3>${tc.length ? `<div class=bars>${tc.map(([n, k]) => `<div class=br><span>${esc(c.prefix + n)}</span><i style="--w:${Math.round(k / tmax * 100)}%"></i><b>${k}</b></div>`).join('')}</div>` : '<small>No commands used yet. Try one in your server!</small>'}</div></div>
<div class="card rise" style="--i:${++i}"><h3>Activity · last 24 hours</h3><b style="font-size:24px" data-count="${total}">${total}</b> <small style="display:inline">messages since the bot last restarted</small>
<div class=chart>${v.map((n, k) => `<i style="--i:${k};height:${Math.max(5, n / max * 100)}%" title="${n} messages"></i>`).join('')}</div><div class=axis><span>24h ago</span><span>12h</span><span>now</span></div></div>
<div class=tools><div class=search>${ic('search', 16)}<input id=q type=search placeholder="Filter pages…" autocomplete=off></div>
<div class="chips gchips"><button type=button class=on>Everything</button>${GROUPS.map(x => `<button type=button data-g="${x.id}">${ic(x.i, 15)} ${x.n}</button>`).join('')}</div></div>
${grp.map(({ gr, list }, k) => `<section class="sec rise" style="--i:${Math.min(k, 6) + 6};--gcol:${gr.rgb}"><div class=sec-h><span class=tile>${ic(gr.i, 22)}</span><div><h3>${gr.n}</h3><small>${esc(gr.d)}</small></div><em>${list.length}</em></div>
<div class=grid>${list.map(x => `<a class=sys data-g="${gr.id}" data-s="${esc(`${x.n} ${x.d} ${gr.n}`.toLowerCase())}" href="${x.href}"><div class=top2><span class=tile>${ic(x.i, 22)}</span>${x.run ? '<span class="pill run">Actions</span>' : x.on !== null ? `<span class="pill ${x.on ? 'on' : ''}">${x.on ? 'Active' : 'Off'}</span>` : ''}</div><b>${esc(x.n)}</b><small>${esc(x.d)}</small></a>`).join('')}</div></section>`).join('')}
<p class=empty id=none hidden>No pages match your search</p>`, ''));
  });

  // ---- command center: every command, runnable ----
  app.get('/g/:id/commands', need, guard, (req, res) => {
    const g = req.g, c = cfg(g.id), { CATS = {}, HELP = [] } = help, L = lists(g);
    res.send(shell(g, c, `<div class="hero banner rise"><span class=tile style="--gc:88,101,242;width:56px;height:56px">${ic('terminal', 28)}</span><div><p class=eyebrow>${HELP.length} commands · ${Object.keys(CATS).length} categories</p><h2>Command center</h2><small>Pick a channel, open a command, fill it in and press Run. It runs as you, with your Discord permissions.</small></div></div>
${runbar(g, L)}
<div class="tools rise" style="--i:1"><div class=search>${ic('search', 16)}<input id=cq type=search placeholder="Search commands…" autocomplete=off></div>
<div class="chips cchips"><button type=button class=on data-c="">All</button>${Object.entries(CATS).map(([k, v]) => `<button type=button data-c="${k}">${ic(CATICON[k] || 'info', 15)} ${esc(v.n)}</button>`).join('')}</div></div>
${Object.entries(CATS).map(([k, v], n) => { const list = HELP.filter(x => x[0] === k);
  return `<section class="sec cgroup ${n ? 'collapsed' : ''} rise" data-c="${k}" style="--i:${n + 2};--gcol:${CATRGB[k] || '88,101,242'}"><div class=sec-h><span class=tile>${ic(CATICON[k] || 'info', 22)}</span><div><h3>${esc(v.n)}</h3><small>${esc(v.d)}</small></div><em>${list.length}</em></div><div class=cbody>${list.map(x => cmdCard(g, c, x[1], L, req.session.csrf)).join('')}</div></section>`; }).join('') || '<p class=empty>Command list unavailable.</p>'}
<p class=empty id=cnone hidden>No commands match your search</p>`, 'commands', 'Command center'));
  });

  app.post('/g/:id/run/:cmd', need, guard, async (req, res) => {
    const ajax = req.get('X-Requested-With') === 'fetch';
    if (req.body.csrf !== req.session.csrf) return ajax ? res.status(403).json({ ok: 0, m: 'Your session expired. Refresh the page.' }) : res.status(403).send('Bad token');
    let out;
    try { const x = await A.context(req.g, req.session.user.id); out = { ok: 1, m: await A.runCommand(x, req.params.cmd, req.body) }; }
    catch (e) {
      if (!(e instanceof A.Fail)) console.error(e);
      out = { ok: 0, m: e instanceof A.Fail ? e.message : 'Discord refused that. Check my permissions and that my role is above the target.' };
    }
    if (ajax) return res.json(out);
    req.session.flash = { ok: out.ok, m: out.m, u: '' }; res.redirect(`/g/${req.g.id}/commands#c-${encodeURIComponent(req.params.cmd)}`);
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
    const g = req.g, c = cfg(g.id), s = req.s, ch = [...g.channels.cache.values()], gr = GBY[s.g], RL = lists(g);
    const L = { g, text: ch.filter(x => x.type === 0), voice: ch.filter(x => x.type === 2), cat: ch.filter(x => x.type === 4), roles: [...g.roles.cache.filter(r => r.id !== g.id && !r.managed).values()] };
    const names = [...new Set((s.cmds || []).map(x => x.split(/\s+/)[0].toLowerCase()))];
    const cards = names.map(n => cmdCard(g, c, n, RL, req.session.csrf)).join('');
    const rel = REL[s.id] && A.PAGES.find(p => p.id === REL[s.id]);
    res.send(shell(g, c, `<a class=ghost href="/g/${g.id}" style="display:inline-block;margin-top:6px">← Overview</a><div class="hero rise" style="margin-top:14px"><span class=tile style="--gc:${gr.rgb};width:56px;height:56px">${ic(s.i, 28)}</span><div><p class=eyebrow style="color:rgb(${gr.rgb})">${gr.n}</p><h2>${s.n}</h2><small>${esc(s.d)}</small></div></div>
${req.query.saved ? '<div class=toast>✓ Saved. Changes are live.</div>' : ''}
${rel ? `<a class="rel rise" style="--gc:${gr.rgb}" href="/g/${g.id}/do/${rel.id}"><span class=tile>${ic(rel.i, 22)}</span><span><b>${rel.n}</b><small style="margin:0">${esc(rel.d)}</small></span><span style="margin-left:auto">›</span></a>` : ''}
${s.f.length ? `<form method=post data-f><input type=hidden name=csrf value="${req.session.csrf}"><div class="card rise" style="--i:1">${s.f.map(f => render(f, c, L)).join('')}</div>
<div class=bar><span class=ds>● Unsaved changes</span><button>Save changes</button></div></form>` : ''}
${cards ? `<section class="sec rise" style="--i:2;--gcol:${gr.rgb}"><div class=sec-h><span class=tile>${ic('terminal', 22)}</span><div><h3>Run commands</h3><small>Pick a channel, open a command and press Run.</small></div></div>${runbar(g, RL)}${cards}</section>` : ''}`, s.id, s.n));
  });
  app.post('/g/:id/:sys', need, guard, sysOf, (req, res) => {
    if (req.body.csrf !== req.session.csrf) return res.status(403).send('Bad token');
    const patch = {}; req.s.f.forEach(f => { patch[f.k] = read(f, req.body, req.g); });
    setCfg(req.g.id, patch);
    res.redirect(`/g/${req.g.id}/${req.s.id}?saved=1`);
  });

  app.listen(process.env.PORT || 3000, () => console.log('Dashboard up'));
};

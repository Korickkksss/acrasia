require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const { Client, GatewayIntentBits: I, EmbedBuilder, PermissionsBitField: P } = require('discord.js');

// ---------- storage (JSON file; set DATA_PATH to a persistent volume) ----------
const { createClient } = require('@supabase/supabase-js');
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const db = { guilds: {}, xp: {} };
const logErr = r => r.error && console.error('Supabase:', r.error.message);
async function fetchAll(table) {
  let out = [], from = 0;
  for (;;) {
    const { data, error } = await sb.from(table).select('*').range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out = out.concat(data); if (data.length < 1000) return out; from += 1000;
  }
}
async function load() {
  (await fetchAll('guild_settings')).forEach(r => { db.guilds[r.guild_id] = r.settings; });
  (await fetchAll('xp')).forEach(r => { db.xp[r.key] = r.amount; });
  console.log('Supabase data loaded');
}
const saveXp = k => sb.from('xp').upsert({ key: k, amount: db.xp[k] }).then(logErr);
const DEFAULTS = {
  prefix: ',', color: '#5865F2', footer: '',
  welcomeChannel: '', welcomeMsg: 'Welcome {user} to {server}! You are member #{count}.',
  leaveMsg: '{username} left the server.', autorole: '', logChannel: '',
  antiLink: false, antiSpam: false, leveling: false,
  levelMsg: '{user} reached level {level}!', customCmds: {},
};
const cfg = id => ({ ...DEFAULTS, ...(db.guilds[id] || {}) });
const setCfg = (id, patch) => {
  db.guilds[id] = { ...(db.guilds[id] || {}), ...patch };
  sb.from('guild_settings').upsert({ guild_id: id, settings: db.guilds[id] }).then(logErr);
};
const fmt = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? `{${k}}`);

// ---------- bot ----------
const client = new Client({ intents: [I.Guilds, I.GuildMembers, I.GuildMessages, I.MessageContent] });
const snipes = new Map(), spam = new Map(), xpCool = new Map();
const emb = (c, d, title) => {
  const e = new EmbedBuilder().setColor(c.color).setDescription(d);
  if (title) e.setTitle(title);
  if (c.footer) e.setFooter({ text: c.footer });
  return e;
};
const log = (guild, c, text) => {
  const ch = c.logChannel && guild.channels.cache.get(c.logChannel);
  if (ch) ch.send({ embeds: [emb(c, text)] }).catch(() => {});
};

const commands = {
  help: { run: (m, a, c) => m.reply({ embeds: [emb(c,
    `**Info:** ping, avatar, userinfo, serverinfo, snipe, rank\n**Mod:** kick, ban, timeout, purge\n**Utility:** embed, prefix, cmd add/remove/list\n\nConfigure everything on the dashboard.\nPrefix: \`${c.prefix}\``, 'Help')] }) },
  ping: { run: (m) => m.reply(`${client.ws.ping}ms`) },
  avatar: { run: (m, a, c) => { const u = m.mentions.users.first() || m.author;
    m.reply({ embeds: [emb(c, `[Download](${u.displayAvatarURL({ size: 1024 })})`).setImage(u.displayAvatarURL({ size: 1024 }))] }); } },
  userinfo: { run: (m, a, c) => { const u = m.mentions.members.first() || m.member;
    m.reply({ embeds: [emb(c, `**ID:** ${u.id}\n**Joined:** <t:${Math.floor(u.joinedTimestamp / 1000)}:R>\n**Created:** <t:${Math.floor(u.user.createdTimestamp / 1000)}:R>`, u.user.tag)] }); } },
  serverinfo: { run: (m, a, c) => m.reply({ embeds: [emb(c, `**Members:** ${m.guild.memberCount}\n**Owner:** <@${m.guild.ownerId}>\n**Created:** <t:${Math.floor(m.guild.createdTimestamp / 1000)}:R>`, m.guild.name)] }) },
  snipe: { run: (m, a, c) => { const s = snipes.get(m.channel.id);
    m.reply(s ? { embeds: [emb(c, s.content || '*no text*', `Deleted by ${s.author}`)] } : 'Nothing to snipe.'); } },
  rank: { run: (m, a, c) => { const xp = db.xp[m.guild.id + ':' + m.author.id] || 0;
    m.reply({ embeds: [emb(c, `XP: **${xp}** | Level: **${Math.floor(0.1 * Math.sqrt(xp))}**`)] }); } },
  kick: { perm: P.Flags.KickMembers, run: async (m, a) => { const t = m.mentions.members.first();
    if (!t?.kickable) return m.reply('Cannot kick that user.'); await t.kick(a.slice(1).join(' ')); m.reply('Kicked.'); } },
  ban: { perm: P.Flags.BanMembers, run: async (m, a) => { const t = m.mentions.members.first();
    if (!t?.bannable) return m.reply('Cannot ban that user.'); await t.ban({ reason: a.slice(1).join(' ') }); m.reply('Banned.'); } },
  timeout: { perm: P.Flags.ModerateMembers, run: async (m, a) => { const t = m.mentions.members.first(); const min = parseInt(a[1]) || 10;
    if (!t?.moderatable) return m.reply('Cannot timeout that user.'); await t.timeout(min * 60000); m.reply(`Timed out for ${min} min.`); } },
  purge: { perm: P.Flags.ManageMessages, run: async (m, a) => { const n = Math.min(parseInt(a[0]) || 10, 100);
    await m.channel.bulkDelete(n + 1, true).catch(() => {}); } },
  prefix: { perm: P.Flags.ManageGuild, run: (m, a) => { if (!a[0]) return m.reply('Usage: prefix <new>');
    setCfg(m.guild.id, { prefix: a[0].slice(0, 3) }); m.reply(`Prefix set to \`${a[0].slice(0, 3)}\``); } },
  embed: { perm: P.Flags.ManageMessages, run: (m, a, c) => { const [t, ...d] = a.join(' ').split('|');
    m.channel.send({ embeds: [emb(c, d.join('|').trim() || '\u200b', t.trim())] }); } },
  cmd: { perm: P.Flags.ManageGuild, run: (m, a, c) => { const [sub, name, ...r] = a;
    const cc = { ...c.customCmds };
    if (sub === 'add' && name && r.length) { cc[name.toLowerCase()] = r.join(' '); setCfg(m.guild.id, { customCmds: cc }); return m.reply('Added.'); }
    if (sub === 'remove' && name) { delete cc[name.toLowerCase()]; setCfg(m.guild.id, { customCmds: cc }); return m.reply('Removed.'); }
    m.reply(Object.keys(cc).join(', ') || 'No custom commands. Usage: cmd add <name> <reply>'); } },
};

client.on('messageCreate', async m => {
  if (!m.guild || m.author.bot) return;
  const c = cfg(m.guild.id);
  const isMod = m.member.permissions.has(P.Flags.ManageMessages);

  if (c.antiLink && !isMod && /(https?:\/\/|discord\.gg\/)/i.test(m.content)) {
    await m.delete().catch(() => {}); log(m.guild, c, `Link removed from ${m.author}`); return;
  }
  if (c.antiSpam && !isMod) {
    const k = m.guild.id + m.author.id, now = Date.now();
    const arr = (spam.get(k) || []).filter(t => now - t < 5000); arr.push(now); spam.set(k, arr);
    if (arr.length >= 6) { m.member.timeout(60000, 'spam').catch(() => {}); log(m.guild, c, `${m.author} timed out for spam`); spam.delete(k); return; }
  }
  if (c.leveling) {
    const k = m.guild.id + ':' + m.author.id, now = Date.now();
    if (now - (xpCool.get(k) || 0) > 60000) {
      xpCool.set(k, now);
      const before = Math.floor(0.1 * Math.sqrt(db.xp[k] || 0));
      db.xp[k] = (db.xp[k] || 0) + 15 + Math.floor(Math.random() * 10); saveXp(k);
      const after = Math.floor(0.1 * Math.sqrt(db.xp[k]));
      if (after > before) m.channel.send(fmt(c.levelMsg, { user: `${m.author}`, level: after }));
    }
  }

  if (!m.content.startsWith(c.prefix)) return;
  const args = m.content.slice(c.prefix.length).trim().split(/\s+/);
  const name = args.shift().toLowerCase();
  if (c.customCmds[name]) return m.channel.send(fmt(c.customCmds[name], { user: `${m.author}`, username: m.author.username, server: m.guild.name }));
  const cmd = commands[name]; if (!cmd) return;
  if (cmd.perm && !m.member.permissions.has(cmd.perm)) return m.reply('You lack permission.');
  try { await cmd.run(m, args, c); } catch (e) { console.error(e); m.reply('Something went wrong.').catch(() => {}); }
});

client.on('messageDelete', m => { if (m.guild && !m.author?.bot) snipes.set(m.channel.id, { content: m.content, author: m.author?.tag }); });
client.on('guildMemberAdd', async mem => {
  const c = cfg(mem.guild.id);
  if (c.autorole) mem.roles.add(c.autorole).catch(() => {});
  const ch = c.welcomeChannel && mem.guild.channels.cache.get(c.welcomeChannel);
  if (ch) ch.send(fmt(c.welcomeMsg, { user: `${mem}`, username: mem.user.username, server: mem.guild.name, count: mem.guild.memberCount }));
});
client.on('guildMemberRemove', mem => {
  const c = cfg(mem.guild.id);
  const ch = c.welcomeChannel && mem.guild.channels.cache.get(c.welcomeChannel);
  if (ch) ch.send(fmt(c.leaveMsg, { user: `${mem}`, username: mem.user.username, server: mem.guild.name, count: mem.guild.memberCount }));
});
client.once('ready', () => console.log(`Logged in as ${client.user.tag}`));

// ---------- dashboard ----------
const app = express();
const { CLIENT_ID, CLIENT_SECRET, BASE_URL, SESSION_SECRET } = process.env;
const REDIRECT = `${BASE_URL}/callback`;
app.set('trust proxy', 1);
app.use(express.urlencoded({ extended: true }));
app.use(session({ secret: SESSION_SECRET || 'change-me', resave: false, saveUninitialized: false, cookie: { sameSite: 'lax', maxAge: 6048e5 } }));

const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const page = body => `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Dashboard</title>
<style>body{margin:0;font:16px system-ui;background:#111214;color:#eee;padding:16px;max-width:640px;margin:auto}
a{color:#8ea1ff}input,select,textarea{width:100%;padding:10px;margin:4px 0 14px;background:#1e1f22;color:#eee;border:1px solid #333;border-radius:8px;box-sizing:border-box}
input[type=checkbox]{width:auto;margin-right:8px}input[type=color]{height:44px;padding:2px}
button,.btn{background:#5865F2;color:#fff;border:0;padding:12px 18px;border-radius:8px;font-size:16px;text-decoration:none;display:inline-block}
.card{background:#1e1f22;padding:14px;border-radius:10px;margin:10px 0}h3{margin:22px 0 6px;color:#8ea1ff}</style>${body}`;
const need = (req, res, next) => req.session.user ? next() : res.redirect('/login');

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
  req.session.guilds = guilds.filter(g => g.owner || (BigInt(g.permissions) & 0x20n)).map(g => g.id);
  req.session.csrf = crypto.randomBytes(16).toString('hex');
  res.redirect('/');
});
app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

app.get('/', (req, res) => {
  if (!req.session.user) return res.send(page(`<h1>Bot Dashboard</h1><a class=btn href=/login>Login with Discord</a>`));
  const list = client.guilds.cache.filter(g => req.session.guilds.includes(g.id));
  res.send(page(`<h1>Your servers</h1><p>${esc(req.session.user.name)} · <a href=/logout>Logout</a></p>` +
    (list.map(g => `<div class=card><a href="/g/${g.id}">${esc(g.name)}</a></div>`).join('') || '<p>No servers found where you manage the server and the bot is added.</p>')));
});

const guardGuild = (req, res, next) => {
  const g = client.guilds.cache.get(req.params.id);
  if (!g || !req.session.guilds.includes(g.id)) return res.status(403).send('No access');
  req.g = g; next();
};
const sel = (name, items, cur) => `<select name=${name}><option value="">None</option>${items.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select>`;
const chk = (name, v, label) => `<label><input type=checkbox name=${name} ${v ? 'checked' : ''}>${label}</label><br><br>`;

app.get('/g/:id', need, guardGuild, (req, res) => {
  const c = cfg(req.g.id);
  const chans = [...req.g.channels.cache.filter(x => x.type === 0).values()];
  const roles = [...req.g.roles.cache.filter(r => r.id !== req.g.id && !r.managed).values()];
  const cc = Object.entries(c.customCmds).map(([k, v]) => `${k}=${v}`).join('\n');
  res.send(page(`<a href=/>← Back</a><h1>${esc(req.g.name)}</h1>
<form method=post><input type=hidden name=csrf value=${req.session.csrf}>
<h3>Appearance</h3>Prefix<input name=prefix maxlength=3 value="${esc(c.prefix)}">
Embed color<input type=color name=color value="${esc(c.color)}">Embed footer<input name=footer value="${esc(c.footer)}">
<h3>Welcome & leave</h3>Channel${sel('welcomeChannel', chans, c.welcomeChannel)}
Welcome message<textarea name=welcomeMsg rows=2>${esc(c.welcomeMsg)}</textarea>
Leave message<textarea name=leaveMsg rows=2>${esc(c.leaveMsg)}</textarea>
<small>Variables: {user} {username} {server} {count}</small>
<h3>Autorole & logs</h3>Autorole${sel('autorole', roles, c.autorole)}Log channel${sel('logChannel', chans, c.logChannel)}
<h3>Protection</h3>${chk('antiLink', c.antiLink, 'Anti-link')}${chk('antiSpam', c.antiSpam, 'Anti-spam')}
<h3>Leveling</h3>${chk('leveling', c.leveling, 'Enable leveling')}Level-up message<input name=levelMsg value="${esc(c.levelMsg)}">
<h3>Custom commands</h3><small>One per line: name=reply</small><textarea name=cc rows=5>${esc(cc)}</textarea>
<button>Save</button></form>`));
});
app.post('/g/:id', need, guardGuild, (req, res) => {
  const b = req.body;
  if (b.csrf !== req.session.csrf) return res.status(403).send('Bad token');
  const customCmds = {};
  (b.cc || '').split('\n').forEach(l => { const i = l.indexOf('='); if (i > 0) customCmds[l.slice(0, i).trim().toLowerCase().replace(/\s+/g, '')] = l.slice(i + 1).trim(); });
  setCfg(req.g.id, {
    prefix: (b.prefix || ',').slice(0, 3), color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : DEFAULTS.color,
    footer: (b.footer || '').slice(0, 100), welcomeChannel: b.welcomeChannel || '', welcomeMsg: (b.welcomeMsg || '').slice(0, 500),
    leaveMsg: (b.leaveMsg || '').slice(0, 500), autorole: b.autorole || '', logChannel: b.logChannel || '',
    antiLink: !!b.antiLink, antiSpam: !!b.antiSpam, leveling: !!b.leveling, levelMsg: (b.levelMsg || '').slice(0, 200), customCmds,
  });
  res.redirect(`/g/${req.g.id}`);
});

app.listen(process.env.PORT || 3000, () => console.log('Dashboard up'));
load().then(() => client.login(process.env.TOKEN)).catch(e => { console.error('Startup failed:', e.message); process.exit(1); });

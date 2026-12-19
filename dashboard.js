const crypto = require('crypto');
const express = require('express');
const session = require('express-session');

const G = ['General', 'Onboarding', 'Essentials', 'Server', 'Utilities', 'Community'];
const SYSTEMS = [
  { id: 'settings', g: G[0], i: '⚙️', n: 'Settings', d: 'Prefix, accent color and embed footer.', f: [
    { k: 'prefix', t: 'text', l: 'Prefix', max: 3, req: 1 }, { k: 'color', t: 'color', l: 'Accent / embed color', h: 'Also themes this dashboard.' }, { k: 'footer', t: 'text', l: 'Embed footer', max: 100 }] },
  { id: 'logging', g: G[0], i: '📜', n: 'Logging', d: 'Logs automod actions, warnings and raids.', a: c => !!c.logChannel, f: [{ k: 'logChannel', t: 'chan', l: 'Log channel' }] },
  { id: 'welcome', g: G[1], i: '👋', n: 'Welcome & Goodbye', d: 'Greet arrivals, DM them and mark departures.', a: c => !!c.welcomeChannel, f: [
    { k: 'welcomeChannel', t: 'chan', l: 'Channel' }, { k: 'welcomeMsg', t: 'area', l: 'Welcome message', h: 'Variables: {user} {username} {server} {count}' },
    { k: 'leaveMsg', t: 'area', l: 'Goodbye message' }, { k: 'welcomeDM', t: 'text', l: 'Welcome DM', h: 'Empty = off' }] },
  { id: 'verify', g: G[1], i: '🛡️', n: 'Verify System', d: 'Members press a button to get access.', a: c => !!c.verifyRole, cmds: ['verifypanel'], f: [{ k: 'verifyRole', t: 'role', l: 'Role given on verify' }] },
  { id: 'buttonroles', g: G[1], i: '🎭', n: 'Button Roles', d: 'Members tap a button to get or drop a role.', cmds: ['buttonrole @role Label'], f: [] },
  { id: 'autorole', g: G[1], i: '➕', n: 'Auto Roles', d: 'Give a role to everyone who joins.', a: c => !!c.autorole, f: [{ k: 'autorole', t: 'role', l: 'Role' }] },
  { id: 'levels', g: G[1], i: '📈', n: 'Levels', d: 'XP from chat with level-up messages.', a: c => c.leveling, cmds: ['rank'], f: [
    { k: 'leveling', t: 'tog', l: 'Enable leveling', h: '15-25 XP per message, once a minute' }, { k: 'levelMsg', t: 'text', l: 'Level-up message', max: 200, h: 'Variables: {user} {level}' }] },
  { id: 'tickets', g: G[2], i: '🎫', n: 'Ticketing', d: 'Private support channels opened with a button.', a: c => !!c.ticketRole, cmds: ['ticketpanel'], f: [
    { k: 'ticketRole', t: 'role', l: 'Support role' }, { k: 'ticketCategory', t: 'cat', l: 'Category for tickets' }] },
  { id: 'automod', g: G[2], i: '🤖', n: 'Auto Moderation', d: 'Links, spam, caps, raids and banned words.', a: c => c.antiLink || c.antiSpam || c.antiCaps || c.antiRaid || c.maxMentions > 0 || c.bannedWords.length > 0, f: [
    { k: 'antiLink', t: 'tog', l: 'Anti-link', h: 'Deletes links and invites' }, { k: 'antiSpam', t: 'tog', l: 'Anti-spam', h: '6 messages in 5s = 1 min timeout' },
    { k: 'antiCaps', t: 'tog', l: 'Anti-caps', h: 'Deletes shouting (70%+ capitals)' }, { k: 'antiRaid', t: 'tog', l: 'Anti-raid', h: '8+ joins in 10s = joiners timed out 10 min' },
    { k: 'maxMentions', t: 'num', l: 'Mention limit', min: 0, max: 50, h: '0 = off' }, { k: 'bannedWords', t: 'list', l: 'Banned words', h: 'Separate with commas. Manage Messages members are exempt.' }] },
  { id: 'moderation', g: G[2], i: '🔨', n: 'Moderation', d: 'Staff commands with role-hierarchy checks.', cmds: ['kick', 'ban', 'hardban', 'unban', 'timeout', 'warn', 'warnings', 'clearwarns', 'purge', 'slowmode', 'lock', 'unlock', 'role', 'nick'], f: [] },
  { id: 'giveaways', g: G[3], i: '🎁', n: 'Giveaways', d: 'Button entry, automatic draws and rerolls.', a: c => Object.keys(c.giveaways).length > 0, cmds: ['gstart 1h 1 Prize', 'gend <message id>', 'greroll <message id>'], f: [] },
  { id: 'economy', g: G[3], i: '🪙', n: 'Economy', d: 'Currency, daily rewards, work and gambling.', a: c => c.ecoEnabled, cmds: ['balance', 'daily', 'work', 'gamble 100', 'pay @user 50', 'richest'], f: [
    { k: 'ecoEnabled', t: 'tog', l: 'Enable economy', h: 'Balances are saved per server' }, { k: 'ecoSymbol', t: 'text', l: 'Currency symbol', max: 8 }, { k: 'dailyAmount', t: 'num', l: 'Daily reward', min: 1, max: 100000 }] },
  { id: 'games', g: G[3], i: '🎮', n: 'Games', d: 'Quick games for your members.', cmds: ['rps rock', 'dice', '8ball', 'coinflip', 'choose a | b', 'poll question'], f: [] },
  { id: 'starboard', g: G[3], i: '⭐', n: 'Starboard', d: 'Pin popular messages to a hall of fame.', a: c => !!c.starboardChannel, f: [
    { k: 'starboardChannel', t: 'chan', l: 'Channel' }, { k: 'starThreshold', t: 'num', l: '⭐ needed', min: 1, max: 50 }] },
  { id: 'custom', g: G[3], i: '⌨️', n: 'Custom Commands', d: 'Your own commands and phrase auto-responders.', a: c => Object.keys(c.customCmds).length + Object.keys(c.responders).length > 0, f: [
    { k: 'customCmds', t: 'lines', strip: 1, l: 'Commands (name=reply)' }, { k: 'responders', t: 'lines', l: 'Auto-responders (phrase=reply)' }] },
  { id: 'sticky', g: G[4], i: '📌', n: 'Sticky Messages', d: 'A note that stays at the bottom of a channel.', a: c => Object.keys(c.stickies).length > 0, cmds: ['sticky <text>', 'unsticky'], f: [] },
  { id: 'tempvoice', g: G[4], i: '🎧', n: 'Temporary Voice', d: 'Join a hub to get a private voice room.', a: c => !!c.joinVc, f: [{ k: 'joinVc', t: 'voice', l: 'Hub voice channel' }] },
  { id: 'suggestions', g: G[5], i: '💡', n: 'Suggestions', d: 'Members suggest ideas, everyone votes.', a: c => !!c.suggestChannel, cmds: ['suggest <idea>'], f: [{ k: 'suggestChannel', t: 'chan', l: 'Suggestions channel' }] },
  { id: 'boost', g: G[5], i: '💜', n: 'Boost Messages', d: 'Thank members who boost the server.', a: c => !!c.boostChannel, f: [
    { k: 'boostChannel', t: 'chan', l: 'Channel' }, { k: 'boostMsg', t: 'area', l: 'Message', h: 'Variables: {user} {username} {server}' }] },
];

const CSS = `*{box-sizing:border-box}body{margin:0;font:15px/1.4 system-ui,sans-serif;background:#0e0f11;color:#e8e8ea}
.wrap{max-width:720px;margin:auto;padding:12px 16px 110px}a{color:var(--c)}h2{margin:0}
.top{display:flex;align-items:center;gap:10px;padding:6px 0 12px}.top .tt{flex:1;color:#fff;font-weight:600;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.top button{background:#17181c;border:1px solid #24262b;color:#fff;border-radius:10px;padding:8px 12px;font-size:18px}
.drawer{position:fixed;inset:0 auto 0 0;width:80%;max-width:300px;background:#131417;border-right:1px solid #24262b;z-index:20;overflow-y:auto;padding:14px}.drawer[hidden]{display:none}
.drawer a{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:8px;color:#cfd0d4;text-decoration:none}.drawer a:hover{background:#1e1f24}
.drawer h4{margin:14px 10px 4px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6f7179}
.dh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.dh button{background:0;border:0;color:#aaa;font-size:18px}
.dot{width:6px;height:6px;border-radius:50%;background:var(--c);margin-left:auto}
.hero{display:flex;gap:14px;align-items:center;margin:4px 0 14px}.hero img,.ph{width:56px;height:56px;border-radius:16px;background:#1e1f24}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.stat{background:#17181c;border:1px solid #24262b;border-radius:12px;padding:12px;color:#8b8d95;font-size:12px}.stat b{display:block;font-size:22px;color:#fff}
.card{background:#17181c;border:1px solid #24262b;border-radius:14px;padding:14px;margin:10px 0}
.card h3{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.07em;color:#8b8d95}
.chart{display:flex;align-items:flex-end;gap:3px;height:70px;margin-top:10px}.chart i{flex:1;background:var(--c);border-radius:3px 3px 0 0;opacity:.85}
.chips{display:flex;gap:6px;overflow-x:auto;margin:16px 0 8px;scrollbar-width:none}.chips button{flex:none;background:0;border:0;color:#8b8d95;padding:6px 10px;font:inherit;border-bottom:2px solid transparent}.chips button.on{color:#fff;border-color:var(--c)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:400px){.grid{grid-template-columns:1fr}}
.sys{background:#17181c;border:1px solid #24262b;border-radius:14px;padding:14px;text-decoration:none;color:#fff;display:flex;flex-direction:column;gap:6px}.sys[hidden]{display:none}
.sys .ic{font-size:22px}.sys small{margin:0}.sys .st{display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:12px;color:#6f7179}
.pill{padding:4px 10px;border-radius:8px;border:1px solid #2b2d33;color:#a0a2a8}.pill.on{border-color:var(--c);color:var(--c)}
label.f{display:block;font-size:13px;color:#a0a2a8;margin-top:10px}
input,select,textarea{width:100%;margin-top:4px;padding:10px;background:#0e0f11;color:#eee;border:1px solid #2b2d33;border-radius:10px;font:inherit}
input[type=color]{height:44px;padding:3px}small{color:#7d7f87;display:block;margin-top:4px}
label.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #24262b}label.row small{margin:0}label.row input{display:none}
label.row i{flex:none;width:44px;height:26px;border-radius:13px;background:#34363c;position:relative;transition:.15s}
label.row i:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:.15s}
label.row input:checked+i{background:var(--c)}label.row input:checked+i:after{left:21px}
code{background:#0e0f11;padding:4px 8px;border-radius:6px;display:inline-block;margin:4px 4px 0 0;font-size:13px}
.bar{position:fixed;left:0;right:0;bottom:0;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:#0e0f11ee;border-top:1px solid #24262b;display:flex;justify-content:center}
.bar button,.btn{background:var(--c);color:#fff;border:0;border-radius:12px;padding:13px 28px;font:600 16px system-ui;text-decoration:none;display:block;width:100%;max-width:688px;text-align:center}
.toast{background:#1f6f43;padding:10px 14px;border-radius:10px;margin:8px 0}`;

module.exports = ({ client, cfg, setCfg, DEFAULTS, activity }) => {
  const app = express();
  const { CLIENT_ID, CLIENT_SECRET, BASE_URL, SESSION_SECRET } = process.env;
  const REDIRECT = `${BASE_URL}/callback`;
  app.set('trust proxy', 1);
  app.use(express.urlencoded({ extended: true }));
  app.use(session({ secret: SESSION_SECRET || 'change-me', resave: false, saveUninitialized: false, cookie: { sameSite: 'lax', maxAge: 6048e5 } }));

  const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  const page = (body, accent) => `<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Dashboard</title>
<style>:root{--c:${/^#[0-9a-f]{6}$/i.test(accent) ? accent : '#5865F2'}}${CSS}</style></head><body><div class=wrap>${body}</div></body></html>`;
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
    req.session.guilds = guilds.filter(g => g.owner || (BigInt(g.permissions) & 0x20n)).map(g => g.id);
    req.session.csrf = crypto.randomBytes(16).toString('hex');
    res.redirect('/');
  });
  app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

  app.get('/', (req, res) => {
    if (!req.session.user) return res.send(page(`<div style="text-align:center;padding:90px 0 20px"><h1>Bot Dashboard</h1><p style="color:#8b8d95">Manage every system from your phone.</p></div><a class=btn href=/login>Login with Discord</a>`));
    const list = [...client.guilds.cache.filter(g => req.session.guilds.includes(g.id)).values()];
    res.send(page(`<h2>Your servers</h2><p><small>${esc(req.session.user.name)} · <a href=/logout>Logout</a></small></p>` +
      (list.map(g => `<a class=sys style="flex-direction:row;align-items:center;margin:8px 0" href="/g/${g.id}">${g.iconURL() ? `<img class=ph src="${g.iconURL({ size: 64 })}">` : '<div class=ph></div>'}<b>${esc(g.name)}</b></a>`).join('') ||
        '<p>No servers found where you manage the server and the bot is added.</p>'), '#5865F2'));
  });

  const guard = (req, res, next) => {
    const g = client.guilds.cache.get(req.params.id);
    if (!g || !req.session.guilds.includes(g.id)) return res.status(403).send('No access');
    req.g = g; next();
  };
  const shell = (g, c, body) => page(`<div class=top><button type=button id=mb>☰</button><a class=tt href="/g/${g.id}">${esc(g.name)}</a><a href=/>Servers</a></div>
<div class=drawer id=dr hidden><div class=dh><b>${esc(g.name)}</b><button type=button id=mx>✕</button></div><a href="/g/${g.id}">🏠 Overview</a>
${G.map(gr => `<h4>${gr}</h4>${SYSTEMS.filter(s => s.g === gr).map(s => `<a href="/g/${g.id}/${s.id}">${s.i} ${s.n}${s.a && s.a(c) ? '<span class=dot></span>' : ''}</a>`).join('')}`).join('')}</div>
${body}<script>const D=document.getElementById('dr');document.getElementById('mb').onclick=()=>D.hidden=false;document.getElementById('mx').onclick=()=>D.hidden=true;
document.querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.chips button').forEach(x=>x.classList.toggle('on',x==b));
document.querySelectorAll('.sys[data-g]').forEach(s=>s.hidden=!!b.dataset.g&&s.dataset.g!=b.dataset.g)})</script>`, c.color);

  // ---- overview ----
  app.get('/g/:id', need, guard, (req, res) => {
    const g = req.g, c = cfg(g.id), h = Math.floor(Date.now() / 36e5), a = activity.get(g.id) || {};
    const v = Array.from({ length: 24 }, (_, i) => a[h - 23 + i] || 0), max = Math.max(1, ...v), total = v.reduce((x, y) => x + y, 0);
    const ch = g.channels.cache, text = ch.filter(x => x.type === 0).size, voice = ch.filter(x => x.type === 2).size;
    const on = SYSTEMS.filter(s => s.a && s.a(c)).length;
    res.send(shell(g, c, `<div class=hero>${g.iconURL() ? `<img src="${g.iconURL({ size: 128 })}">` : '<div class=ph></div>'}<div><small>OVERVIEW</small><h2>${esc(g.name)}</h2></div></div>
<div class=stats><div class=stat><b>${g.memberCount}</b>Members</div><div class=stat><b>${on}</b>Systems active</div>
<div class=stat><b>${text} · ${voice}</b>Text · voice channels</div><div class=stat><b>${g.roles.cache.size}</b>Roles</div></div>
<div class=card><h3>Activity · last 24 hours</h3><b style="font-size:22px">${total}</b> <small style="display:inline">messages since the bot last restarted</small>
<div class=chart>${v.map(n => `<i style="height:${Math.max(4, n / max * 100)}%"></i>`).join('')}</div></div>
<div class=chips><button type=button class=on>All systems</button>${G.slice(1).map(x => `<button type=button data-g="${x}">${x}</button>`).join('')}</div>
<div class=grid>${SYSTEMS.map(s => `<a class=sys data-g="${s.g}" href="/g/${g.id}/${s.id}"><span class=ic>${s.i}</span><b>${s.n}</b><small>${esc(s.d)}</small>
<span class=st>${s.a ? `<span class="pill ${s.a(c) ? 'on' : ''}">${s.a(c) ? '● Active' : '+ Enable'}</span>` : '<span></span>'}<span>Open ›</span></span></a>`).join('')}</div>`));
  });

  // ---- system pages ----
  const sysOf = (req, res, next) => { req.s = SYSTEMS.find(s => s.id === req.params.sys); req.s ? next() : res.status(404).send('Unknown system'); };
  app.get('/g/:id/:sys', need, guard, sysOf, (req, res) => {
    const g = req.g, c = cfg(g.id), s = req.s, ch = [...g.channels.cache.values()];
    const L = { text: ch.filter(x => x.type === 0), voice: ch.filter(x => x.type === 2), cat: ch.filter(x => x.type === 4), roles: [...g.roles.cache.filter(r => r.id !== g.id && !r.managed).values()] };
    res.send(shell(g, c, `<a href="/g/${g.id}">← Overview</a><div class=hero style="margin-top:12px"><span style="font-size:34px">${s.i}</span><div><h2>${s.n}</h2><small>${esc(s.d)}</small></div></div>
${req.query.saved ? '<div class=toast>Saved ✓</div>' : ''}
<form method=post><input type=hidden name=csrf value="${req.session.csrf}">
${s.f.length ? `<div class=card>${s.f.map(f => render(f, c, L)).join('')}</div>` : ''}
${s.cmds ? `<div class=card><h3>Commands</h3>${s.cmds.map(x => `<code>${esc(c.prefix + x)}</code>`).join('')}</div>` : ''}
${s.f.length ? '<div class=bar><button>Save changes</button></div>' : ''}</form>`));
  });
  app.post('/g/:id/:sys', need, guard, sysOf, (req, res) => {
    if (req.body.csrf !== req.session.csrf) return res.status(403).send('Bad token');
    const patch = {}; req.s.f.forEach(f => { patch[f.k] = read(f, req.body, req.g); });
    setCfg(req.g.id, patch);
    res.redirect(`/g/${req.g.id}/${req.s.id}?saved=1`);
  });

  app.listen(process.env.PORT || 3000, () => console.log('Dashboard up'));
};

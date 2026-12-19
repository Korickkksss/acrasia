const crypto = require('crypto');
const express = require('express');
const session = require('express-session');

const CSS = `*{box-sizing:border-box}body{margin:0;font:15px/1.4 system-ui,sans-serif;background:#0e0f11;color:#e8e8ea}
.wrap{max-width:680px;margin:auto;padding:16px 16px 110px}a{color:var(--c)}
.hero{display:flex;gap:14px;align-items:center;margin:10px 0 16px}.hero img,.ph{width:56px;height:56px;border-radius:16px;background:#1e1f24}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:6px}
.stat{background:#17181c;border:1px solid #24262b;border-radius:12px;padding:10px;text-align:center;color:#8b8d95;font-size:13px}.stat b{display:block;font-size:20px;color:#fff}
nav{display:flex;gap:6px;overflow-x:auto;position:sticky;top:0;background:#0e0f11;padding:8px 0;z-index:5;scrollbar-width:none}
nav button{flex:none;background:#17181c;color:#aaa;border:1px solid #24262b;padding:9px 14px;border-radius:20px;font:inherit}
nav button.on{background:var(--c);color:#fff;border-color:var(--c)}
.card{background:#17181c;border:1px solid #24262b;border-radius:14px;padding:14px;margin:10px 0}
.card h3{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.07em;color:#8b8d95}
label.f{display:block;font-size:13px;color:#a0a2a8;margin-top:10px}
input,select,textarea{width:100%;margin-top:4px;padding:10px;background:#0e0f11;color:#eee;border:1px solid #2b2d33;border-radius:10px;font:inherit}
input[type=color]{height:44px;padding:3px}small{color:#7d7f87;display:block;margin-top:4px}
label.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #24262b}
label.row small{margin:0}label.row input{display:none}
label.row i{flex:none;width:44px;height:26px;border-radius:13px;background:#34363c;position:relative;transition:.15s}
label.row i:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:.15s}
label.row input:checked+i{background:var(--c)}label.row input:checked+i:after{left:21px}
.bar{position:fixed;left:0;right:0;bottom:0;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:#0e0f11ee;border-top:1px solid #24262b;display:flex;justify-content:center}
.bar button,.btn{background:var(--c);color:#fff;border:0;border-radius:12px;padding:13px 28px;font:600 16px system-ui;text-decoration:none;display:block;width:100%;max-width:648px;text-align:center}
.toast{background:#1f6f43;padding:10px 14px;border-radius:10px;margin:8px 0}.gl{display:flex;gap:12px;align-items:center;text-decoration:none;color:#fff}`;

module.exports = ({ client, cfg, setCfg, DEFAULTS }) => {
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

  const sel = (n, items, cur) => `<select name=${n}><option value="">None</option>${items.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select>`;
  const field = (l, inner, hint) => `<label class=f>${l}${inner}${hint ? `<small>${hint}</small>` : ''}</label>`;
  const tog = (n, v, t, d) => `<label class=row><span>${t}<small>${d}</small></span><input type=checkbox name=${n} ${v ? 'checked' : ''}><i></i></label>`;
  const num = (n, v, lo, hi) => `<input type=number name=${n} min=${lo} max=${hi} value=${v}>`;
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
  const clamp = (v, lo, hi, d) => { const n = parseInt(v); return Number.isNaN(n) ? d : Math.min(hi, Math.max(lo, n)); };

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
    const list = client.guilds.cache.filter(g => req.session.guilds.includes(g.id));
    res.send(page(`<h2>Your servers</h2><p><small>${esc(req.session.user.name)} · <a href=/logout>Logout</a></small></p>` +
      ([...list.values()].map(g => `<div class=card><a class=gl href="/g/${g.id}">${g.iconURL() ? `<img class=ph src="${g.iconURL({ size: 64 })}">` : '<div class=ph></div>'}<b>${esc(g.name)}</b></a></div>`).join('') ||
        '<p>No servers found where you manage the server and the bot is added.</p>'), '#5865F2'));
  });

  const guard = (req, res, next) => {
    const g = client.guilds.cache.get(req.params.id);
    if (!g || !req.session.guilds.includes(g.id)) return res.status(403).send('No access');
    req.g = g; next();
  };

  app.get('/g/:id', need, guard, (req, res) => {
    const g = req.g, c = cfg(g.id);
    const text = [...g.channels.cache.filter(x => x.type === 0).values()];
    const voice = [...g.channels.cache.filter(x => x.type === 2).values()];
    const roles = [...g.roles.cache.filter(r => r.id !== g.id && !r.managed).values()];
    const tabs = ['General', 'Welcome', 'Automod', 'Levels', 'Community'];
    res.send(page(`<a href=/>← Servers</a>
<div class=hero>${g.iconURL() ? `<img src="${g.iconURL({ size: 128 })}">` : '<div class=ph></div>'}<div><h2 style="margin:0">${esc(g.name)}</h2><small>Dashboard</small></div></div>
<div class=stats><div class=stat><b>${g.memberCount}</b>members</div><div class=stat><b>${g.channels.cache.size}</b>channels</div><div class=stat><b>${g.roles.cache.size}</b>roles</div></div>
${req.query.saved ? '<div class=toast>Saved ✓</div>' : ''}
<form method=post><input type=hidden name=csrf value="${req.session.csrf}">
<nav>${tabs.map(t => `<button type=button>${t}</button>`).join('')}</nav>

<section class=tab><div class=card><h3>Appearance</h3>
${field('Prefix', `<input name=prefix maxlength=3 value="${esc(c.prefix)}">`)}
${field('Accent / embed color', `<input type=color name=color value="${esc(c.color)}">`, 'Also themes this dashboard.')}
${field('Embed footer', `<input name=footer maxlength=100 value="${esc(c.footer)}">`)}</div></section>

<section class=tab><div class=card><h3>Welcome & goodbye</h3>
${field('Channel', sel('welcomeChannel', text, c.welcomeChannel))}
${field('Welcome message', `<textarea name=welcomeMsg rows=2>${esc(c.welcomeMsg)}</textarea>`, 'Variables: {user} {username} {server} {count}')}
${field('Goodbye message', `<textarea name=leaveMsg rows=2>${esc(c.leaveMsg)}</textarea>`)}
${field('Welcome DM', `<input name=welcomeDM maxlength=500 value="${esc(c.welcomeDM)}">`, 'Leave empty to turn off.')}</div>
<div class=card><h3>Roles & logs</h3>${field('Autorole', sel('autorole', roles, c.autorole))}${field('Log channel', sel('logChannel', text, c.logChannel))}</div></section>

<section class=tab><div class=card><h3>Filters</h3>
${tog('antiLink', c.antiLink, 'Anti-link', 'Deletes links and invites')}
${tog('antiSpam', c.antiSpam, 'Anti-spam', '6 messages in 5 seconds = 1 min timeout')}
${tog('antiCaps', c.antiCaps, 'Anti-caps', 'Deletes shouting (70%+ capitals)')}
${tog('antiRaid', c.antiRaid, 'Anti-raid', '8+ joins in 10 seconds = new joiners timed out 10 min')}
<small>Members with Manage Messages are exempt.</small></div>
<div class=card><h3>Rules</h3>${field('Mention limit', num('maxMentions', c.maxMentions, 0, 50), '0 = off')}
${field('Banned words', `<textarea name=bannedWords rows=3>${esc(c.bannedWords.join(', '))}</textarea>`, 'Separate with commas.')}</div></section>

<section class=tab><div class=card><h3>Leveling</h3>${tog('leveling', c.leveling, 'Enable leveling', '15-25 XP per message, once a minute')}
${field('Level-up message', `<input name=levelMsg maxlength=200 value="${esc(c.levelMsg)}">`, 'Variables: {user} {level}')}</div></section>

<section class=tab><div class=card><h3>Starboard</h3>${field('Channel', sel('starboardChannel', text, c.starboardChannel))}
${field('⭐ needed', num('starThreshold', c.starThreshold, 1, 50))}</div>
<div class=card><h3>Join to create</h3>${field('Hub voice channel', sel('joinVc', voice, c.joinVc), 'Joining it makes a private room that deletes itself when empty.')}</div>
<div class=card><h3>Auto-responders</h3>${field('One per line: phrase=reply', `<textarea name=responders rows=4>${esc(lines(c.responders))}</textarea>`)}</div>
<div class=card><h3>Custom commands</h3>${field('One per line: name=reply', `<textarea name=cc rows=4>${esc(lines(c.customCmds))}</textarea>`)}</div></section>

<div class=bar><button>Save changes</button></div></form>
<script>const T=[...document.querySelectorAll('nav button')],S=[...document.querySelectorAll('.tab')];
function go(n){T.forEach((t,i)=>t.classList.toggle('on',i==n));S.forEach((s,i)=>s.hidden=i!=n);try{localStorage.t=n}catch(e){}}
T.forEach((t,i)=>t.onclick=()=>go(i));let s=0;try{s=+localStorage.t||0}catch(e){}go(s<T.length?s:0)</script>`, c.color));
  });

  app.post('/g/:id', need, guard, (req, res) => {
    const b = req.body, g = req.g;
    if (b.csrf !== req.session.csrf) return res.status(403).send('Bad token');
    const ch = id => (g.channels.cache.has(id) ? id : '');
    const ro = id => (g.roles.cache.has(id) ? id : '');
    setCfg(g.id, {
      prefix: (b.prefix || ',').slice(0, 3), color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : DEFAULTS.color, footer: (b.footer || '').slice(0, 100),
      welcomeChannel: ch(b.welcomeChannel), welcomeMsg: (b.welcomeMsg || '').slice(0, 500), leaveMsg: (b.leaveMsg || '').slice(0, 500),
      welcomeDM: (b.welcomeDM || '').slice(0, 500), autorole: ro(b.autorole), logChannel: ch(b.logChannel),
      antiLink: !!b.antiLink, antiSpam: !!b.antiSpam, antiCaps: !!b.antiCaps, antiRaid: !!b.antiRaid,
      maxMentions: clamp(b.maxMentions, 0, 50, 0),
      bannedWords: (b.bannedWords || '').split(',').map(w => w.trim().toLowerCase()).filter(Boolean).slice(0, 100),
      leveling: !!b.leveling, levelMsg: (b.levelMsg || '').slice(0, 200),
      starboardChannel: ch(b.starboardChannel), starThreshold: clamp(b.starThreshold, 1, 50, 3), joinVc: ch(b.joinVc),
      responders: parse(b.responders, false), customCmds: parse(b.cc, true),
    });
    res.redirect(`/g/${g.id}?saved=1`);
  });

  app.listen(process.env.PORT || 3000, () => console.log('Dashboard up'));
};

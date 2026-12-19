require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const { Client, GatewayIntentBits: I, Partials, EmbedBuilder, PermissionsBitField: P, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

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
  antiLink: false, antiSpam: false, leveling: false, antiCaps: false, antiRaid: false, maxMentions: 0, bannedWords: [],
  welcomeDM: '', starboardChannel: '', starThreshold: 3, joinVc: '', responders: {}, hardbans: [], warns: {},
  verifyRole: '', ticketCategory: '', ticketRole: '', ecoEnabled: false, ecoSymbol: '🪙', dailyAmount: 200,
  suggestChannel: '', boostChannel: '', boostMsg: 'Thanks {user} for boosting {server}! 💜', stickies: {}, giveaways: {},
  levelMsg: '{user} reached level {level}!', customCmds: {},
};
const cfg = id => ({ ...DEFAULTS, ...(db.guilds[id] || {}) });
const setCfg = (id, patch) => {
  db.guilds[id] = { ...(db.guilds[id] || {}), ...patch };
  sb.from('guild_settings').upsert({ guild_id: id, settings: db.guilds[id] }).then(logErr);
};
const fmt = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? `{${k}}`);

// ---------- bot ----------
const client = new Client({
  intents: [I.Guilds, I.GuildMembers, I.GuildMessages, I.MessageContent, I.GuildMessageReactions, I.GuildVoiceStates],
  partials: [Partials.Message, Partials.Reaction, Partials.Channel],
  allowedMentions: { parse: ['users'], repliedUser: false },
});
const snipes = new Map(), spam = new Map(), xpCool = new Map();
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
    `**Info:** ping, avatar, userinfo, serverinfo, roleinfo, membercount, snipe, rank\n**Mod:** kick, ban, hardban, unban, timeout, warn, warnings, clearwarns, purge, slowmode, lock, unlock, role, nick\n**Fun:** poll, 8ball, coinflip, choose, rps, dice\n**Economy:** balance, daily, work, gamble, pay, richest\n**Giveaways:** gstart, gend, greroll\n**Panels:** ticketpanel, verifypanel, buttonrole\n**Utility:** embed, prefix, sticky, unsticky, suggest, cmd add/remove/list\n\nConfigure everything on the dashboard.\nPrefix: \`${c.prefix}\``, 'Help')] }) },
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
  kick: { perm: P.Flags.KickMembers, hier: true, run: async (m, a) => { const t = m.mentions.members.first();
    if (!t?.kickable) return m.reply('Cannot kick that user.'); await t.kick(a.slice(1).join(' ')); m.reply('Kicked.'); } },
  ban: { perm: P.Flags.BanMembers, hier: true, run: async (m, a) => { const t = m.mentions.members.first();
    if (!t?.bannable) return m.reply('Cannot ban that user.'); await t.ban({ reason: a.slice(1).join(' ') }); m.reply('Banned.'); } },
  timeout: { perm: P.Flags.ModerateMembers, hier: true, run: async (m, a) => { const t = m.mentions.members.first(); const min = parseInt(a[1]) || 10;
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
  warn: { perm: P.Flags.ModerateMembers, hier: true, run: (m, a, c) => { const t = m.mentions.members.first(); if (!t) return m.reply('Mention a user.');
    const w = { ...c.warns }; w[t.id] = [...(w[t.id] || []), { r: a.slice(1).join(' ') || 'No reason', at: Date.now() }];
    setCfg(m.guild.id, { warns: w }); log(m.guild, c, `${t} warned by ${m.author} (warning #${w[t.id].length})`); m.reply(`Warned ${t}. Total warnings: ${w[t.id].length}`); } },
  warnings: { perm: P.Flags.ModerateMembers, run: (m, a, c) => { const t = m.mentions.users.first() || m.author;
    m.reply({ embeds: [emb(c, (c.warns[t.id] || []).map((x, i) => `**${i + 1}.** ${x.r} (<t:${Math.floor(x.at / 1000)}:R>)`).join('\n') || 'No warnings.', `${t.tag} warnings`)] }); } },
  clearwarns: { perm: P.Flags.ModerateMembers, run: (m, a, c) => { const t = m.mentions.users.first(); if (!t) return m.reply('Mention a user.');
    const w = { ...c.warns }; delete w[t.id]; setCfg(m.guild.id, { warns: w }); m.reply('Warnings cleared.'); } },
  unban: { perm: P.Flags.BanMembers, run: (m, a, c) => { setCfg(m.guild.id, { hardbans: c.hardbans.filter(x => x !== a[0]) });
    return m.guild.members.unban(a[0]).then(() => m.reply('Unbanned.')).catch(() => m.reply('Usage: unban <user id>')); } },
  hardban: { perm: P.Flags.BanMembers, hier: true, run: async (m, a, c) => { const id = m.mentions.users.first()?.id || a[0]; if (!id) return m.reply('Usage: hardban <@user|id> [reason]');
    await m.guild.members.ban(id, { reason: 'hardban' }).catch(() => {}); setCfg(m.guild.id, { hardbans: [...new Set([...c.hardbans, id])] });
    m.reply('Banned and added to the hardban list. If someone unbans them in Discord, they get banned again on rejoin. Use `unban` to lift it fully.'); } },
  slowmode: { perm: P.Flags.ManageChannels, run: async (m, a) => { const s = Math.min(parseInt(a[0]) || 0, 21600); await m.channel.setRateLimitPerUser(s); m.reply(`Slowmode set to ${s}s.`); } },
  lock: { perm: P.Flags.ManageChannels, run: async (m) => { await m.channel.permissionOverwrites.edit(m.guild.id, { SendMessages: false }); m.reply('Channel locked.'); } },
  unlock: { perm: P.Flags.ManageChannels, run: async (m) => { await m.channel.permissionOverwrites.edit(m.guild.id, { SendMessages: null }); m.reply('Channel unlocked.'); } },
  role: { perm: P.Flags.ManageRoles, run: async (m, a) => { const t = m.mentions.members.first(), r = m.mentions.roles.first();
    if (!t || !r || !['add', 'remove'].includes(a[0])) return m.reply('Usage: role add|remove @user @role');
    if (m.guild.ownerId !== m.author.id && r.position >= m.member.roles.highest.position) return m.reply('That role is above your highest role.');
    await t.roles[a[0]](r).then(() => m.reply('Done.')).catch(() => m.reply('I cannot manage that role (check my role position).')); } },
  nick: { perm: P.Flags.ManageNicknames, hier: true, run: async (m, a) => { const t = m.mentions.members.first(); if (!t) return m.reply('Usage: nick @user <name>');
    await t.setNickname(a.slice(1).join(' ').slice(0, 32) || null).then(() => m.reply('Nickname updated.')).catch(() => m.reply('Cannot change that nickname.')); } },
  poll: { run: async (m, a, c) => { if (!a.length) return m.reply('Usage: poll <question>'); const p = await m.channel.send({ embeds: [emb(c, a.join(' '), 'Poll')] }); await p.react('👍'); await p.react('👎'); } },
  '8ball': { run: m => m.reply(['Yes.', 'No.', 'Maybe.', 'Definitely.', 'Ask again later.', 'Very doubtful.'][Math.floor(Math.random() * 6)]) },
  coinflip: { run: m => m.reply(Math.random() < 0.5 ? 'Heads' : 'Tails') },
  choose: { run: (m, a) => { const o = a.join(' ').split('|').map(s => s.trim()).filter(Boolean); m.reply(o.length > 1 ? o[Math.floor(Math.random() * o.length)] : 'Usage: choose a | b | c'); } },
  membercount: { run: m => m.reply(`${m.guild.memberCount} members`) },
  roleinfo: { run: (m, a, c) => { const r = m.mentions.roles.first(); if (!r) return m.reply('Mention a role.');
    m.reply({ embeds: [emb(c, `**ID:** ${r.id}\n**Members:** ${r.members.size}\n**Color:** ${r.hexColor}\n**Created:** <t:${Math.floor(r.createdTimestamp / 1000)}:R>`, r.name)] }); } },
  balance: { run: (m, a, c) => { if (!c.ecoEnabled) return m.reply('Economy is off. Enable it on the dashboard.'); const u = m.mentions.users.first() || m.author;
    m.reply({ embeds: [emb(c, `${c.ecoSymbol} **${bal(m.guild.id, u.id)}**`, `${u.username}'s balance`)] }); } },
  daily: { run: (m, a, c) => { if (!c.ecoEnabled) return m.reply('Economy is off.');
    const k = `cd:daily:${m.guild.id}:${m.author.id}`, now = Math.floor(Date.now() / 1000), left = (db.xp[k] || 0) + 86400 - now;
    if (left > 0) return m.reply(`Come back in ${Math.ceil(left / 3600)}h.`);
    db.xp[k] = now; saveXp(k); m.reply(`+${c.ecoSymbol} ${c.dailyAmount}. Balance: ${addBal(m.guild.id, m.author.id, c.dailyAmount)}`); } },
  work: { run: (m, a, c) => { if (!c.ecoEnabled) return m.reply('Economy is off.');
    const k = m.guild.id + m.author.id, left = (cool.get(k) || 0) + 3600000 - Date.now();
    if (left > 0) return m.reply(`You are tired. Try again in ${Math.ceil(left / 60000)} min.`);
    cool.set(k, Date.now()); const n = 50 + Math.floor(Math.random() * 101); m.reply(`You worked and earned ${c.ecoSymbol} ${n}. Balance: ${addBal(m.guild.id, m.author.id, n)}`); } },
  gamble: { run: (m, a, c) => { if (!c.ecoEnabled) return m.reply('Economy is off.'); const n = parseInt(a[0]);
    if (!(n > 0) || n > bal(m.guild.id, m.author.id)) return m.reply('Usage: gamble <amount> (up to your balance)');
    const win = Math.random() < 0.45; addBal(m.guild.id, m.author.id, win ? n : -n); m.reply(win ? `You won ${c.ecoSymbol} ${n}!` : `You lost ${c.ecoSymbol} ${n}.`); } },
  pay: { run: (m, a, c) => { if (!c.ecoEnabled) return m.reply('Economy is off.'); const t = m.mentions.users.first(), n = parseInt(a[1]);
    if (!t || t.bot || t.id === m.author.id || !(n > 0) || n > bal(m.guild.id, m.author.id)) return m.reply('Usage: pay @user <amount>');
    addBal(m.guild.id, m.author.id, -n); addBal(m.guild.id, t.id, n); m.reply(`Sent ${c.ecoSymbol} ${n} to ${t}.`); } },
  richest: { run: (m, a, c) => { const pre = `eco:${m.guild.id}:`;
    const top = Object.entries(db.xp).filter(([k, v]) => k.startsWith(pre) && v > 0).sort((x, y) => y[1] - x[1]).slice(0, 10);
    m.reply({ embeds: [emb(c, top.map(([k, v], i) => `**${i + 1}.** <@${k.slice(pre.length)}> ${c.ecoSymbol} ${v}`).join('\n') || 'Nobody yet.', 'Richest members')] }); } },
  rps: { run: (m, a) => { const o = ['rock', 'paper', 'scissors'], u = (a[0] || '').toLowerCase(); if (!o.includes(u)) return m.reply('Usage: rps rock|paper|scissors');
    const b = o[Math.floor(Math.random() * 3)]; m.reply(`I picked **${b}**. ${u === b ? 'Tie!' : (o.indexOf(u) - o.indexOf(b) + 3) % 3 === 1 ? 'You win!' : 'I win!'}`); } },
  dice: { run: m => m.reply(`🎲 ${1 + Math.floor(Math.random() * 6)}`) },
  gstart: { perm: P.Flags.ManageGuild, run: async (m, a, c) => { const dm = /^(\d+)([mhd])$/.exec(a[0] || ''), w = parseInt(a[1]), prize = a.slice(2).join(' ');
    if (!dm || !(w >= 1 && w <= 20) || !prize) return m.reply('Usage: gstart <10m|2h|1d> <winners> <prize>');
    const end = Date.now() + Math.min(+dm[1] * { m: 6e4, h: 36e5, d: 864e5 }[dm[2]], 14 * 864e5);
    const msg = await m.channel.send({ embeds: [emb(c, `Press the button to enter!\nEnds <t:${Math.floor(end / 1000)}:R>\nWinners: **${w}**\nHosted by ${m.author}`, `🎉 ${prize.slice(0, 200)}`)], components: [btn('gw', 'Enter', '🎉')] });
    setCfg(m.guild.id, { giveaways: { ...c.giveaways, [msg.id]: { ch: m.channel.id, end, w, prize: prize.slice(0, 200), entries: [], done: false } } }); schedGw(m.guild.id, msg.id); } },
  gend: { perm: P.Flags.ManageGuild, run: async (m, a) => m.reply((await endGw(m.guild.id, a[0])) ? 'Ended.' : 'Giveaway not found or already ended.') },
  greroll: { perm: P.Flags.ManageGuild, run: async (m, a) => m.reply((await endGw(m.guild.id, a[0], true)) ? 'Rerolled.' : 'Giveaway not found or not ended yet.') },
  ticketpanel: { perm: P.Flags.ManageGuild, run: (m, a, c) => m.channel.send({ embeds: [emb(c, 'Need help? Press the button to open a private ticket.', '🎫 Support')], components: [btn('tk_open', 'Open a ticket', '🎫')] }) },
  verifypanel: { perm: P.Flags.ManageGuild, run: (m, a, c) => m.channel.send({ embeds: [emb(c, 'Press the button to verify and get access.', '✅ Verification')], components: [btn('verify', 'Verify', '✅')] }) },
  buttonrole: { perm: P.Flags.ManageRoles, run: async (m, a, c) => { const r = m.mentions.roles.first(); if (!r) return m.reply('Usage: buttonrole @role <label>');
    if (m.guild.ownerId !== m.author.id && r.position >= m.member.roles.highest.position) return m.reply('That role is above your highest role.');
    const label = a.filter(x => !x.startsWith('<@')).join(' ') || r.name;
    await m.channel.send({ embeds: [emb(c, `Press the button to get or remove ${r}.`, 'Roles')], components: [btn('br:' + r.id, label.slice(0, 80), '🎭', ButtonStyle.Secondary)] }); } },
  sticky: { perm: P.Flags.ManageMessages, run: (m, a, c) => { if (!a.length) return m.reply('Usage: sticky <text>');
    setCfg(m.guild.id, { stickies: { ...c.stickies, [m.channel.id]: a.join(' ').slice(0, 1500) } }); m.reply('Sticky set. It reposts after the next message.'); } },
  unsticky: { perm: P.Flags.ManageMessages, run: (m, a, c) => { const s = { ...c.stickies }; delete s[m.channel.id]; setCfg(m.guild.id, { stickies: s }); m.reply('Sticky removed.'); } },
  suggest: { run: async (m, a, c) => { const ch = c.suggestChannel && m.guild.channels.cache.get(c.suggestChannel);
    if (!ch) return m.reply('Suggestions are not set up.'); if (!a.length) return m.reply('Usage: suggest <idea>');
    const s = await ch.send({ embeds: [emb(c, a.join(' ').slice(0, 1500), `Suggestion from ${m.author.tag}`)] }); await s.react('👍'); await s.react('👎'); m.reply('Suggestion sent!'); } },
};

client.on('messageCreate', async m => {
  if (!m.guild || m.author.bot) return;
  const c = cfg(m.guild.id);
  const isMod = m.member.permissions.has(P.Flags.ManageMessages);
  bump(m.guild.id);
  if (c.stickies[m.channel.id]) {
    clearTimeout(stickyT.get(m.channel.id));
    stickyT.set(m.channel.id, setTimeout(async () => {
      const old = stickyMsg.get(m.channel.id); if (old) await m.channel.messages.delete(old).catch(() => {});
      const s = await m.channel.send({ embeds: [emb(cfg(m.guild.id), cfg(m.guild.id).stickies[m.channel.id] || '', '📌 Sticky')] }).catch(() => null);
      if (s) stickyMsg.set(m.channel.id, s.id);
    }, 3000));
  }

  if (c.antiLink && !isMod && /(https?:\/\/|discord\.gg\/)/i.test(m.content)) {
    await m.delete().catch(() => {}); log(m.guild, c, `Link removed from ${m.author}`); return;
  }
  if (!isMod) {
    const low = m.content.toLowerCase();
    const bad = c.bannedWords.some(w => new RegExp('\\b' + rx(w) + '\\b', 'i').test(low));
    const letters = m.content.replace(/[^A-Za-z]/g, '').length;
    const caps = c.antiCaps && m.content.length >= 10 && letters > 0 && m.content.replace(/[^A-Z]/g, '').length / letters > 0.7;
    const ment = c.maxMentions > 0 && m.mentions.users.size >= c.maxMentions;
    if (bad || caps || ment) { await m.delete().catch(() => {}); log(m.guild, c, `Message from ${m.author} removed (${bad ? 'banned word' : caps ? 'caps' : 'mention spam'})`); return; }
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

  if (!m.content.startsWith(c.prefix)) {
    const low = m.content.toLowerCase();
    for (const [p, r] of Object.entries(c.responders)) if (low.includes(p)) { m.channel.send(fmt(r, { user: `${m.author}`, username: m.author.username, server: m.guild.name })); break; }
    return;
  }
  const args = m.content.slice(c.prefix.length).trim().split(/\s+/);
  const name = args.shift().toLowerCase();
  if (c.customCmds[name]) return m.channel.send(fmt(c.customCmds[name], { user: `${m.author}`, username: m.author.username, server: m.guild.name }));
  const cmd = commands[name]; if (!cmd) return;
  if (cmd.perm && !m.member.permissions.has(cmd.perm)) return m.reply('You lack permission.');
  if (cmd.hier) { const tm = m.mentions.members.first();
    if (tm && m.guild.ownerId !== m.author.id && tm.roles.highest.position >= m.member.roles.highest.position) return m.reply('You cannot act on someone with an equal or higher role.'); }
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
client.once('ready', () => { console.log(`Logged in as ${client.user.tag}`); resumeGiveaways(); });

// ---------- extra systems ----------
const joins = new Map(), stars = new Set(), tempVc = new Set();
client.on('guildMemberAdd', async mem => {
  const c = cfg(mem.guild.id);
  if (c.hardbans.includes(mem.id)) return mem.ban({ reason: 'hardban' }).catch(() => {});
  if (c.welcomeDM) mem.send(fmt(c.welcomeDM, { user: `${mem}`, username: mem.user.username, server: mem.guild.name, count: mem.guild.memberCount })).catch(() => {});
  if (c.antiRaid) {
    const now = Date.now(), arr = (joins.get(mem.guild.id) || []).filter(t => now - t < 10000); arr.push(now); joins.set(mem.guild.id, arr);
    if (arr.length >= 8) { mem.timeout(600000, 'raid protection').catch(() => {}); log(mem.guild, c, `Raid protection: ${mem} timed out for 10 min (${arr.length} joins in 10s)`); }
  }
});

client.on('messageReactionAdd', async r => {
  try {
    if (r.partial) await r.fetch(); if (r.message.partial) await r.message.fetch();
    const m = r.message; if (!m.guild || r.emoji.name !== '⭐') return;
    const c = cfg(m.guild.id), ch = c.starboardChannel && m.guild.channels.cache.get(c.starboardChannel);
    if (!ch || m.channel.id === ch.id || stars.has(m.id) || r.count < c.starThreshold) return;
    stars.add(m.id);
    const e = emb(c, `${m.content || '*attachment*'}\n\n[Jump to message](${m.url})`, `⭐ ${r.count} · ${m.author.tag}`);
    const img = m.attachments.first(); if (img?.contentType?.startsWith('image')) e.setImage(img.url);
    ch.send({ embeds: [e] });
  } catch (e) { console.error(e); }
});

client.on('voiceStateUpdate', async (o, n) => {
  const c = cfg(n.guild.id);
  if (c.joinVc && n.channelId === c.joinVc) {
    const vc = await n.guild.channels.create({ name: `${n.member.displayName}'s room`.slice(0, 100), type: 2, parent: n.channel.parentId,
      permissionOverwrites: [{ id: n.member.id, allow: ['ManageChannels', 'MoveMembers'] }] }).catch(() => null);
    if (vc) { tempVc.add(vc.id); n.setChannel(vc).catch(() => {}); }
  }
  if (o.channelId && tempVc.has(o.channelId) && o.channel.members.size === 0) { tempVc.delete(o.channelId); o.channel.delete().catch(() => {}); }
});

// ---------- v3 systems: economy, giveaways, tickets, panels ----------
const stickyT = new Map(), stickyMsg = new Map(), cool = new Map(), gwTimers = new Map(), activity = new Map();
const btn = (id, label, emoji, style = ButtonStyle.Primary) => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(style));
const bal = (g, u) => db.xp[`eco:${g}:${u}`] || 0;
const addBal = (g, u, n) => { const k = `eco:${g}:${u}`; db.xp[k] = Math.max(0, (db.xp[k] || 0) + n); saveXp(k); return db.xp[k]; };
const bump = id => { const h = Math.floor(Date.now() / 36e5), a = activity.get(id) || {}; a[h] = (a[h] || 0) + 1; Object.keys(a).forEach(k => k < h - 23 && delete a[k]); activity.set(id, a); };

function schedGw(gid, mid) {
  const g = (cfg(gid).giveaways || {})[mid]; if (!g || g.done) return;
  clearTimeout(gwTimers.get(mid));
  gwTimers.set(mid, setTimeout(() => endGw(gid, mid), Math.max(0, Math.min(g.end - Date.now(), 2 ** 31 - 1))));
}
async function endGw(gid, mid, reroll) {
  const c = cfg(gid), g = c.giveaways[mid]; if (!g || (reroll ? !g.done : g.done)) return false;
  const ch = client.guilds.cache.get(gid)?.channels.cache.get(g.ch); if (!ch) return false;
  clearTimeout(gwTimers.get(mid));
  const pool = [...g.entries], win = [];
  while (pool.length && win.length < g.w) win.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const names = win.map(u => `<@${u}>`).join(', ');
  if (!reroll) {
    setCfg(gid, { giveaways: { ...c.giveaways, [mid]: { ...g, done: true } } });
    const msg = await ch.messages.fetch(mid).catch(() => null);
    msg?.edit({ embeds: [emb(c, `Ended · Winners: ${names || 'nobody entered'}`, `🎉 ${g.prize}`)], components: [] }).catch(() => {});
  }
  ch.send(win.length ? `🎉 ${reroll ? 'New winner(s):' : 'Congratulations'} ${names}! You won **${g.prize}**.` : `No valid entries for **${g.prize}**.`);
  return true;
}
function resumeGiveaways() { for (const gid of Object.keys(db.guilds)) for (const mid of Object.keys(cfg(gid).giveaways || {})) schedGw(gid, mid); }

client.on('guildMemberUpdate', (o, n) => {
  if (o.premiumSince || !n.premiumSince) return;
  const c = cfg(n.guild.id), ch = c.boostChannel && n.guild.channels.cache.get(c.boostChannel);
  if (ch) ch.send(fmt(c.boostMsg, { user: `${n}`, username: n.user.username, server: n.guild.name }));
});

client.on('interactionCreate', async i => {
  if (!i.isButton() || !i.guild) return;
  const c = cfg(i.guildId), say = t => i.reply({ content: t, flags: 64 });
  try {
    if (i.customId === 'gw') {
      const g = c.giveaways[i.message.id]; if (!g || g.done) return say('This giveaway has ended.');
      if (g.entries.includes(i.user.id)) return say('You are already entered.');
      setCfg(i.guildId, { giveaways: { ...c.giveaways, [i.message.id]: { ...g, entries: [...g.entries, i.user.id] } } }); return say("You're in! 🎉");
    }
    if (i.customId === 'verify') {
      const r = c.verifyRole && i.guild.roles.cache.get(c.verifyRole); if (!r) return say('Verification is not set up.');
      await i.member.roles.add(r); return say('You are verified ✅');
    }
    if (i.customId.startsWith('br:')) {
      const r = i.guild.roles.cache.get(i.customId.slice(3));
      if (!r || r.managed || r.permissions.any([P.Flags.Administrator, P.Flags.ManageGuild, P.Flags.ManageRoles, P.Flags.ManageChannels, P.Flags.BanMembers, P.Flags.KickMembers])) return say('That role cannot be assigned here.');
      const has = i.member.roles.cache.has(r.id); await (has ? i.member.roles.remove(r) : i.member.roles.add(r)); return say(has ? `Removed ${r.name}` : `You now have ${r.name}`);
    }
    if (i.customId === 'tk_open') {
      const ex = i.guild.channels.cache.find(x => x.topic === `ticket:${i.user.id}`); if (ex) return say(`You already have a ticket: ${ex}`);
      const ow = [{ id: i.guild.id, deny: ['ViewChannel'] }, { id: i.user.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] }, { id: client.user.id, allow: ['ViewChannel', 'SendMessages', 'ManageChannels'] }];
      if (c.ticketRole) ow.push({ id: c.ticketRole, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] });
      const ch = await i.guild.channels.create({ name: `ticket-${i.user.username}`.slice(0, 90), type: 0, topic: `ticket:${i.user.id}`, parent: c.ticketCategory || null, permissionOverwrites: ow });
      await ch.send({ content: `${i.user}${c.ticketRole ? ` <@&${c.ticketRole}>` : ''}`, allowedMentions: { users: [i.user.id], roles: c.ticketRole ? [c.ticketRole] : [] },
        embeds: [emb(c, 'Describe your issue. Staff will be with you shortly.', 'Ticket opened')], components: [btn('tk_close', 'Close ticket', '🔒', ButtonStyle.Danger)] });
      return say(`Ticket created: ${ch}`);
    }
    if (i.customId === 'tk_close') {
      const t = i.channel.topic || '', staff = i.member.permissions.has(P.Flags.ManageChannels) || (c.ticketRole && i.member.roles.cache.has(c.ticketRole));
      if (!t.startsWith('ticket:') || !(t === `ticket:${i.user.id}` || staff)) return say('You cannot close this.');
      await say('Closing in 5 seconds...'); setTimeout(() => i.channel.delete().catch(() => {}), 5000);
    }
  } catch (e) { console.error(e); if (!i.replied && !i.deferred) say('Something went wrong (check my permissions).').catch(() => {}); }
});

// ---------- dashboard + start ----------
require('./dashboard')({ client, cfg, setCfg, DEFAULTS, activity });
load().then(() => client.login(process.env.TOKEN)).catch(e => { console.error('Startup failed:', e.message); process.exit(1); });

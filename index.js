require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const { Client, GatewayIntentBits: I, Partials, EmbedBuilder, PermissionsBitField: P } = require('discord.js');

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
    `**Info:** ping, avatar, userinfo, serverinfo, roleinfo, membercount, snipe, rank\n**Mod:** kick, ban, hardban, unban, timeout, warn, warnings, clearwarns, purge, slowmode, lock, unlock, role, nick\n**Fun:** poll, 8ball, coinflip, choose\n**Utility:** embed, prefix, cmd add/remove/list\n\nConfigure everything on the dashboard.\nPrefix: \`${c.prefix}\``, 'Help')] }) },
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
};

client.on('messageCreate', async m => {
  if (!m.guild || m.author.bot) return;
  const c = cfg(m.guild.id);
  const isMod = m.member.permissions.has(P.Flags.ManageMessages);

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
client.once('ready', () => console.log(`Logged in as ${client.user.tag}`));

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

// ---------- dashboard + start ----------
require('./dashboard')({ client, cfg, setCfg, DEFAULTS });
load().then(() => client.login(process.env.TOKEN)).catch(e => { console.error('Startup failed:', e.message); process.exit(1); });

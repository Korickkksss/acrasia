require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const { Client, GatewayIntentBits: I, Partials, EmbedBuilder, PermissionsBitField: P, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');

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

// ---------- helpers ----------
const startedAt = Date.now();
const cmdUse = new Map();
const afk = new Map();
const ok = (m, t) => m.reply({ embeds: [new EmbedBuilder().setColor(0x57F287).setDescription(`✅ ${t}`)] });
const no = (m, t) => m.reply({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`❌ ${t}`)] });
const ecoOff = m => no(m, 'Economy is off. Enable it on the dashboard.');
const ts = (ms, f = 'R') => `<t:${Math.floor(ms / 1000)}:${f}>`;
const pick = a => a[Math.floor(Math.random() * a.length)];
const meter = (p, n = 10) => { const k = Math.round(Math.max(0, Math.min(1, p)) * n); return '▰'.repeat(k) + '▱'.repeat(n - k); };
const dur = ms => { const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mi = Math.floor(s % 3600 / 60);
  return [d && `${d}d`, (d || h) && `${h}h`, `${mi}m`, !d && !h && `${s % 60}s`].filter(Boolean).join(' '); };
const lvl = xp => Math.floor(0.1 * Math.sqrt(xp));
const permName = p => new P(p).toArray().map(x => x.replace(/([a-z])([A-Z])/g, '$1 $2')).join(', ');
const medals = ['🥇', '🥈', '🥉'];
const validUrl = /^https?:\/\//.test(process.env.BASE_URL || '') ? process.env.BASE_URL : '';

// ---------- help data (single source for the help menu and the dashboard) ----------
const CATS = {
  info:  { n: 'Information', e: 'ℹ️', d: 'Look up users, servers and bot stats.' },
  mod:   { n: 'Moderation', e: '🔨', d: 'Keep your server safe and tidy.' },
  fun:   { n: 'Fun & Games', e: '🎮', d: 'Games, jokes and random fun.' },
  eco:   { n: 'Economy', e: '🪙', d: 'Earn, gamble and trade currency.' },
  gw:    { n: 'Giveaways', e: '🎁', d: 'Giveaways with button entry.' },
  panel: { n: 'Panels & Roles', e: '🎫', d: 'Tickets, verification, button roles.' },
  util:  { n: 'Utility', e: '🧰', d: 'Reminders, AFK, embeds, stickies and more.' },
};
// [category, command, usage, description]
const HELP = [
  ['info', 'help', 'help [command]', 'Open this menu, or see details about one command.'],
  ['info', 'ping', 'ping', 'Check the bot latency.'],
  ['info', 'botinfo', 'botinfo', 'Bot statistics: servers, memory, uptime.'],
  ['info', 'uptime', 'uptime', 'How long the bot has been online.'],
  ['info', 'avatar', 'avatar [@user]', 'Show an avatar in full size.'],
  ['info', 'banner', 'banner [@user]', "Show a user's profile banner."],
  ['info', 'userinfo', 'userinfo [@user]', 'Account details, roles and join dates.'],
  ['info', 'serverinfo', 'serverinfo', 'Server overview, channels and boosts.'],
  ['info', 'channelinfo', 'channelinfo [#channel]', 'Details about a channel.'],
  ['info', 'roleinfo', 'roleinfo @role', 'Details about a role.'],
  ['info', 'membercount', 'membercount', 'Total members in this server.'],
  ['info', 'snipe', 'snipe', 'Show the last deleted message in this channel.'],
  ['info', 'rank', 'rank [@user]', 'XP, level, progress bar and server rank.'],
  ['info', 'leaderboard', 'leaderboard', 'Top 10 most active members.'],
  ['mod', 'kick', 'kick @user [reason]', 'Kick a member.'],
  ['mod', 'ban', 'ban @user [reason]', 'Ban a member.'],
  ['mod', 'hardban', 'hardban <@user|id> [reason]', 'Ban that sticks: re-banned if someone unbans them.'],
  ['mod', 'unban', 'unban <user id>', 'Lift a ban and remove it from the hardban list.'],
  ['mod', 'timeout', 'timeout @user [minutes]', 'Timeout a member (default 10 min).'],
  ['mod', 'unmute', 'unmute @user', 'Remove a timeout early.'],
  ['mod', 'warn', 'warn @user [reason]', 'Warn a member and log it.'],
  ['mod', 'warnings', 'warnings [@user]', 'List the warnings of a member.'],
  ['mod', 'clearwarns', 'clearwarns @user', 'Clear all warnings of a member.'],
  ['mod', 'purge', 'purge <1-100>', 'Bulk delete recent messages.'],
  ['mod', 'slowmode', 'slowmode <seconds>', 'Set channel slowmode (0 = off).'],
  ['mod', 'lock', 'lock', 'Stop everyone from chatting in this channel.'],
  ['mod', 'unlock', 'unlock', 'Let everyone chat in this channel again.'],
  ['mod', 'nuke', 'nuke confirm', 'Clone this channel and delete the old one (wipes messages).'],
  ['mod', 'role', 'role add|remove @user @role', 'Add or remove a role.'],
  ['mod', 'nick', 'nick @user <name>', 'Change a nickname (empty name resets it).'],
  ['fun', 'poll', 'poll <question>', 'Start a 👍 / 👎 poll.'],
  ['fun', '8ball', '8ball <question>', 'Ask the magic 8-ball.'],
  ['fun', 'coinflip', 'coinflip', 'Heads or tails.'],
  ['fun', 'dice', 'dice', 'Roll a six-sided die.'],
  ['fun', 'roll', 'roll [NdM]', 'Roll custom dice, e.g. 2d20.'],
  ['fun', 'choose', 'choose a | b | c', 'Let me pick for you.'],
  ['fun', 'rps', 'rps rock|paper|scissors', 'Rock paper scissors against the bot.'],
  ['fun', 'joke', 'joke', 'A random (nerdy) joke.'],
  ['fun', 'fact', 'fact', 'A random fun fact.'],
  ['fun', 'ship', 'ship @user [@user]', 'Compatibility meter between two people.'],
  ['fun', 'rate', 'rate <thing>', 'I rate anything out of 10.'],
  ['fun', 'hug', 'hug @user', 'Give someone a hug.'],
  ['fun', 'slap', 'slap @user', 'Slap someone (playfully).'],
  ['fun', 'reverse', 'reverse <text>', 'Reverse some text.'],
  ['eco', 'balance', 'balance [@user]', 'Check a wallet.'],
  ['eco', 'daily', 'daily', 'Claim your daily reward.'],
  ['eco', 'work', 'work', 'Work for some coins (once an hour).'],
  ['eco', 'gamble', 'gamble <amount>', 'Double or nothing (45% win chance).'],
  ['eco', 'slots', 'slots <amount>', 'Spin the slot machine.'],
  ['eco', 'rob', 'rob @user', 'Try to steal coins. Risky, 30 min cooldown.'],
  ['eco', 'pay', 'pay @user <amount>', 'Send coins to someone.'],
  ['eco', 'richest', 'richest', 'Top 10 richest members.'],
  ['gw', 'gstart', 'gstart <10m|2h|1d> <winners> <prize>', 'Start a giveaway.'],
  ['gw', 'gend', 'gend <message id>', 'End a giveaway now.'],
  ['gw', 'greroll', 'greroll <message id>', 'Pick new winners.'],
  ['panel', 'ticketpanel', 'ticketpanel', 'Post a ticket button panel.'],
  ['panel', 'verifypanel', 'verifypanel', 'Post a verification button panel.'],
  ['panel', 'buttonrole', 'buttonrole @role [label]', 'Post a button that gives or removes a role.'],
  ['util', 'embed', 'embed <title> | <text>', 'Send a custom embed.'],
  ['util', 'announce', 'announce #channel <text>', 'Send an announcement embed to a channel.'],
  ['util', 'say', 'say <text>', 'Make the bot say something (no pings).'],
  ['util', 'prefix', 'prefix <new>', 'Change the bot prefix (max 3 characters).'],
  ['util', 'sticky', 'sticky <text>', 'Keep a message at the bottom of this channel.'],
  ['util', 'unsticky', 'unsticky', 'Remove the sticky message.'],
  ['util', 'suggest', 'suggest <idea>', 'Send a suggestion for everyone to vote on.'],
  ['util', 'cmd', 'cmd add|remove|list [name] [reply]', 'Manage custom commands.'],
  ['util', 'remind', 'remind <10m|2h|1d> <text>', 'Set a reminder (lost if the bot restarts).'],
  ['util', 'afk', 'afk [reason]', 'Mark yourself AFK; I tell people who mention you.'],
  ['util', 'calc', 'calc <expression>', 'Calculator, e.g. 2*(3+4)^2.'],
  ['info', 'servericon', 'servericon', 'Show the server icon in full size.'],
  ['info', 'roles', 'roles', 'List every role in this server.'],
  ['info', 'invite', 'invite', 'Get the invite link for this bot.'],
  ['mod', 'softban', 'softban @user [reason]', "Ban then unban to wipe a member's recent messages."],
  ['mod', 'unwarn', 'unwarn @user <number>', 'Remove one specific warning.'],
  ['mod', 'topic', 'topic <text>', "Set this channel's topic."],
  ['fun', 'wyr', 'wyr', 'Would you rather? Vote with reactions.'],
  ['fun', 'mock', 'mock <text>', 'sPoNgEcAsE some text.'],
  ['fun', 'pat', 'pat @user', 'Give someone a head pat.'],
  ['fun', 'iq', 'iq [@user]', 'A completely scientific IQ test.'],
  ['eco', 'weekly', 'weekly', 'Claim your weekly reward (5x the daily).'],
  ['eco', 'beg', 'beg', 'Beg for spare change (5 min cooldown).'],
  ['util', 'qr', 'qr <text or link>', 'Generate a QR code.'],
  ['util', 'color', 'color <#hex>', 'Preview a color.'],
];
const ALIASES = { h: 'help', commands: 'help', av: 'avatar', pfp: 'avatar', ui: 'userinfo', whois: 'userinfo', si: 'serverinfo', server: 'serverinfo',
  ci: 'channelinfo', bi: 'botinfo', stats: 'botinfo', mc: 'membercount', lb: 'leaderboard', top: 'leaderboard', bal: 'balance', rich: 'richest',
  flip: 'coinflip', cf: 'coinflip', mute: 'timeout', clear: 'purge', del: 'purge', warns: 'warnings', rem: 'remind', reminder: 'remind',
  math: 'calc', calculate: 'calc', slot: 'slots', steal: 'rob', ask: '8ball', icon: 'servericon', sicon: 'servericon', sb: 'softban', colour: 'color', hex: 'color', wouldyourather: 'wyr', spongebob: 'mock', headpat: 'pat', iqtest: 'iq', week: 'weekly', bot: 'invite' };

const catList = k => HELP.filter(h => h[0] === k);
const helpRows = (sel, off, cmd) => {
  const rows = [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('help_cat').setPlaceholder('📂 Browse a category…').setDisabled(!!off)
    .addOptions(Object.entries(CATS).map(([k, v]) => ({ label: v.n, value: k, description: `${catList(k).length} commands · ${v.d}`.slice(0, 100), emoji: v.e, default: sel === k }))))];
  if (sel) rows.push(new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('help_cmd').setPlaceholder(`${CATS[sel].e} ${CATS[sel].n}: pick a command for details…`).setDisabled(!!off)
    .addOptions(catList(sel).slice(0, 25).map(([, name, , desc]) => ({ label: name, value: name, description: desc.slice(0, 100), emoji: commands[name]?.perm ? '🔒' : '🔹', default: cmd === name })))));
  rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('help_home').setLabel('Home').setEmoji('🏠').setStyle(ButtonStyle.Secondary).setDisabled(!!off || !sel),
    ...(cmd ? [new ButtonBuilder().setCustomId('help_back').setLabel('Back').setEmoji('↩️').setStyle(ButtonStyle.Secondary).setDisabled(!!off)] : []),
    ...(validUrl ? [new ButtonBuilder().setLabel('Dashboard').setEmoji('🌐').setStyle(ButtonStyle.Link).setURL(validUrl)] : []),
    new ButtonBuilder().setCustomId('help_close').setLabel('Close').setEmoji('✖️').setStyle(ButtonStyle.Danger).setDisabled(!!off)));
  return rows;
};
const helpHome = (c, u) => {
  const cats = Object.entries(CATS).map(([k, v]) => `${v.e} **${v.n}** \`${catList(k).length}\`\n-# ${v.d}`).join('\n');
  return emb(c, `Hey **${u.username}** 👋 I'm **${client.user.username}**: moderation, community tools, economy and fun in one bot.\n\n${cats}\n\n**Pick a category below**, then choose a command for details.${validUrl ? `\n🌐 [Open the dashboard](${validUrl})` : ''}`, `✨ ${client.user.username} · Help Center`)
    .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
    .addFields({ name: '🔧 Prefix', value: `\`${c.prefix}\``, inline: true }, { name: '⌨️ Commands', value: `\`${HELP.length}\``, inline: true }, { name: '⏱️ Uptime', value: `\`${dur(client.uptime || 0)}\``, inline: true })
    .setFooter({ text: c.footer || `Closes after 2 min idle · ${c.prefix}help <command> for quick info`, iconURL: u.displayAvatarURL() }).setTimestamp();
};
const helpCat = (c, k, u) => {
  const v = CATS[k], list = catList(k);
  return emb(c, `${v.d}\n\n` + list.map(([, name, usage, desc]) => `${commands[name]?.perm ? '🔒' : '▫️'} **\`${c.prefix}${usage}\`**\n-# ${desc}`).join('\n'), `${v.e} ${v.n} · ${list.length} commands`)
    .setThumbnail(client.user.displayAvatarURL({ size: 128 }))
    .setFooter({ text: `🔒 needs permission · pick a command below for details${c.footer ? ' · ' + c.footer : ''}`, iconURL: u.displayAvatarURL() });
};
const helpCmd = (c, q) => {
  const name = Object.hasOwn(commands, q) ? q : Object.hasOwn(ALIASES, q) ? ALIASES[q] : null, h = HELP.find(x => x[1] === name);
  if (!h) return null;
  const pm = commands[name]?.perm, al = Object.entries(ALIASES).filter(([, v]) => v === name).map(([k]) => `\`${c.prefix}${k}\``);
  const e = emb(c, `${h[3]}`, `${CATS[h[0]].e} ${c.prefix}${name}`).addFields(
    { name: '📝 Usage', value: `\`${c.prefix}${h[2]}\`` },
    { name: '📂 Category', value: CATS[h[0]].n, inline: true }, { name: '🔒 Permission', value: pm ? permName(pm) : 'Everyone', inline: true });
  if (al.length) e.addFields({ name: '🔀 Aliases', value: al.join(' '), inline: true });
  return e.setFooter({ text: '<required> · [optional] · a | b = pick one' });
};

const JOKES = ['Why do programmers prefer dark mode? Because light attracts bugs.', "Why was the JavaScript developer sad? He didn't Node how to Express himself.",
  'Why did the developer go broke? He used up all his cache.', 'There are 10 kinds of people: those who understand binary and those who don\'t.',
  "A SQL query walks into a bar, walks up to two tables and asks: 'Can I join you?'", "Why do Java developers wear glasses? Because they don't C#.",
  "What's a bot's favorite snack? Microchips.", "I'd tell you a UDP joke, but you might not get it."];
const FACTS = ['Octopuses have three hearts and blue blood.', 'Bananas are berries, but strawberries are not.', 'A day on Venus is longer than its year.',
  'Wombat droppings are cube-shaped.', 'The Eiffel Tower can grow about 15 cm taller in summer because metal expands in heat.', 'Sharks existed before trees did.',
  "Scotland's national animal is the unicorn.", 'Crows can recognize individual human faces.'];

const WYR = [['be able to fly', 'be invisible'], ['never use social media again', 'never watch another movie'], ['have unlimited pizza', 'have unlimited tacos'],
  ['live without music', 'live without TV'], ['always be 10 min late', 'always be 20 min early'], ['speak every language', 'talk to animals'],
  ['have a rewind button for life', 'have a pause button for life'], ['fight 1 horse-sized duck', 'fight 100 duck-sized horses'], ['be the funniest person alive', 'be the smartest person alive']];
const INVITE_PERMS = ['ViewChannel', 'SendMessages', 'EmbedLinks', 'ReadMessageHistory', 'AddReactions', 'ManageMessages', 'ManageChannels', 'ManageRoles', 'ManageNicknames', 'KickMembers', 'BanMembers', 'ModerateMembers', 'MoveMembers'];

const commands = {
  // ----- info -----
  help: { run: async (m, a, c) => {
    const q = (a[0] || '').toLowerCase().replace(c.prefix, '');
    if (q) { const e = helpCmd(c, q); return e ? m.reply({ embeds: [e] }) : no(m, `No command named \`${q.slice(0, 30)}\`. Try \`${c.prefix}help\`.`); }
    let cat = null, cm = null;
    const msg = await m.reply({ embeds: [helpHome(c, m.author)], components: helpRows() });
    const col = msg.createMessageComponentCollector({ idle: 120000 });
    col.on('collect', async i => {
      if (i.user.id !== m.author.id) return i.reply({ content: `Only ${m.author} can use this menu. Run \`${c.prefix}help\` to get your own.`, flags: 64 }).catch(() => {});
      try {
        if (i.customId === 'help_close') { col.stop('closed'); return await i.message.delete(); }
        if (i.customId === 'help_cat') { cat = i.values[0]; cm = null; }
        else if (i.customId === 'help_cmd') cm = i.values[0];
        else if (i.customId === 'help_back') cm = null;
        else if (i.customId === 'help_home') cat = cm = null;
        await i.update({ embeds: [cm ? helpCmd(c, cm) : cat ? helpCat(c, cat, m.author) : helpHome(c, m.author)], components: helpRows(cat, false, cm) });
      } catch (e) { console.error(e); }
    });
    col.on('end', (_, why) => { if (why !== 'closed') msg.edit({ components: helpRows(cat, true, cm) }).catch(() => {}); });
  } },
  ping: { run: async (m, a, c) => { const s = await m.reply({ embeds: [emb(c, '🏓 Pinging…')] });
    s.edit({ embeds: [emb(c, `**Gateway:** \`${Math.round(client.ws.ping)}ms\`\n**Roundtrip:** \`${s.createdTimestamp - m.createdTimestamp}ms\``, '🏓 Pong!')] }); } },
  botinfo: { run: (m, a, c) => m.reply({ embeds: [emb(c, 'A multipurpose bot with a web dashboard.', client.user.username).setThumbnail(client.user.displayAvatarURL({ size: 256 })).addFields(
    { name: '🌍 Servers', value: `${client.guilds.cache.size}`, inline: true }, { name: '👥 Users', value: `${client.guilds.cache.reduce((x, g) => x + g.memberCount, 0)}`, inline: true },
    { name: '📡 Ping', value: `${Math.round(client.ws.ping)}ms`, inline: true }, { name: '⏱️ Uptime', value: dur(client.uptime || 0), inline: true },
    { name: '💾 Memory', value: `${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`, inline: true }, { name: '⌨️ Commands', value: `${HELP.length}`, inline: true },
    { name: '📚 Library', value: `discord.js v${require('discord.js').version}`, inline: true }, { name: '🟢 Node', value: process.version, inline: true }, { name: '🔧 Prefix', value: `\`${c.prefix}\``, inline: true })] }) },
  uptime: { run: (m, a, c) => m.reply({ embeds: [emb(c, `🟢 Online for **${dur(client.uptime || 0)}**\nSince ${ts(Date.now() - (client.uptime || 0))}`, 'Uptime')] }) },
  avatar: { run: (m, a, c) => { const u = m.mentions.users.first() || m.author, l = ext => u.displayAvatarURL({ size: 1024, extension: ext });
    m.reply({ embeds: [emb(c, `[PNG](${l('png')}) · [JPG](${l('jpg')}) · [WEBP](${l('webp')})`, `${u.username}'s avatar`).setImage(l('png'))] }); } },
  banner: { run: async (m, a, c) => { const u = await (m.mentions.users.first() || m.author).fetch(true).catch(() => null), b = u?.bannerURL({ size: 1024 });
    if (!b) return no(m, 'That user has no banner.'); m.reply({ embeds: [emb(c, `[Open full size](${b})`, `${u.username}'s banner`).setImage(b)] }); } },
  userinfo: { run: (m, a, c) => { const t = m.mentions.members.first() || m.member, u = t.user;
    const roles = [...t.roles.cache.filter(r => r.id !== m.guild.id).sort((x, y) => y.position - x.position).values()];
    m.reply({ embeds: [emb(c, `${t}`, u.tag).setThumbnail(t.displayAvatarURL({ size: 512 })).addFields(
      { name: '🆔 ID', value: `\`${u.id}\``, inline: true }, { name: '🤖 Bot', value: u.bot ? 'Yes' : 'No', inline: true }, { name: '💜 Boosting', value: t.premiumSince ? ts(t.premiumSinceTimestamp) : 'No', inline: true },
      { name: '📅 Created', value: `${ts(u.createdTimestamp, 'D')} (${ts(u.createdTimestamp)})`, inline: true }, { name: '📥 Joined', value: `${ts(t.joinedTimestamp, 'D')} (${ts(t.joinedTimestamp)})`, inline: true },
      { name: `🎭 Roles (${roles.length})`, value: roles.slice(0, 10).join(' ') + (roles.length > 10 ? ` +${roles.length - 10} more` : '') || 'None' })] }); } },
  serverinfo: { run: (m, a, c) => { const g = m.guild, ch = g.channels.cache, n = t => ch.filter(x => x.type === t).size;
    m.reply({ embeds: [emb(c, g.description || '\u200b', g.name).setThumbnail(g.iconURL({ size: 256 })).setImage(g.bannerURL({ size: 1024 })).addFields(
      { name: '👑 Owner', value: `<@${g.ownerId}>`, inline: true }, { name: '👥 Members', value: `${g.memberCount}`, inline: true }, { name: '📅 Created', value: ts(g.createdTimestamp), inline: true },
      { name: '💬 Channels', value: `${n(0)} text · ${n(2)} voice · ${n(4)} categories`, inline: true }, { name: '🎭 Roles', value: `${g.roles.cache.size - 1}`, inline: true }, { name: '😀 Emojis', value: `${g.emojis.cache.size}`, inline: true },
      { name: '💜 Boosts', value: `${g.premiumSubscriptionCount || 0} (tier ${g.premiumTier})`, inline: true }, { name: '🆔 ID', value: `\`${g.id}\``, inline: true })] }); } },
  channelinfo: { run: (m, a, c) => { const ch = m.mentions.channels.first() || m.channel, T = { 0: 'Text', 2: 'Voice', 4: 'Category', 5: 'Announcement', 13: 'Stage', 15: 'Forum' };
    m.reply({ embeds: [emb(c, ch.topic || '*No topic*', `#${ch.name}`).addFields({ name: '📁 Type', value: T[ch.type] || 'Other', inline: true },
      { name: '🐌 Slowmode', value: ch.rateLimitPerUser ? `${ch.rateLimitPerUser}s` : 'Off', inline: true }, { name: '🔞 NSFW', value: ch.nsfw ? 'Yes' : 'No', inline: true },
      { name: '📅 Created', value: ts(ch.createdTimestamp), inline: true }, { name: '🆔 ID', value: `\`${ch.id}\``, inline: true })] }); } },
  roleinfo: { run: (m, a, c) => { const r = m.mentions.roles.first(); if (!r) return no(m, 'Mention a role.');
    m.reply({ embeds: [emb(c, `${r}`, r.name).setColor(r.color || c.color).addFields({ name: '🆔 ID', value: `\`${r.id}\``, inline: true }, { name: '👥 Members', value: `${r.members.size}`, inline: true },
      { name: '🎨 Color', value: r.hexColor, inline: true }, { name: '📌 Hoisted', value: r.hoist ? 'Yes' : 'No', inline: true }, { name: '🔔 Mentionable', value: r.mentionable ? 'Yes' : 'No', inline: true },
      { name: '📅 Created', value: ts(r.createdTimestamp), inline: true })] }); } },
  membercount: { run: (m, a, c) => m.reply({ embeds: [emb(c, `**${m.guild.memberCount}** members`, `👥 ${m.guild.name}`)] }) },
  snipe: { run: (m, a, c) => { const s = snipes.get(m.channel.id);
    s ? m.reply({ embeds: [emb(c, s.content || '*no text*', `🕵️ Sniped · ${s.author}`)] }) : no(m, 'Nothing to snipe.'); } },
  rank: { run: (m, a, c) => { const u = m.mentions.users.first() || m.author, pre = m.guild.id + ':', xp = db.xp[pre + u.id] || 0, L = lvl(xp);
    const lo = 100 * L * L, hi = 100 * (L + 1) ** 2, p = (xp - lo) / (hi - lo);
    const pos = Object.entries(db.xp).filter(([k, v]) => k.startsWith(pre) && v > xp).length + 1;
    m.reply({ embeds: [emb(c, `**Level ${L}** · ${xp} XP\n${meter(p, 12)} **${Math.floor(p * 100)}%**\n\`${xp - lo} / ${hi - lo}\` XP towards level ${L + 1}`, `${u.username}'s rank`)
      .setThumbnail(u.displayAvatarURL({ size: 256 })).addFields({ name: '🏅 Server rank', value: `#${pos}`, inline: true }, { name: '📈 Leveling', value: c.leveling ? 'On' : 'Off', inline: true })] }); } },
  leaderboard: { run: (m, a, c) => { const pre = m.guild.id + ':';
    const top = Object.entries(db.xp).filter(([k, v]) => k.startsWith(pre) && v > 0).sort((x, y) => y[1] - x[1]).slice(0, 10);
    m.reply({ embeds: [emb(c, top.map(([k, v], i) => `${medals[i] || `**${i + 1}.**`} <@${k.slice(pre.length)}> · Level **${lvl(v)}** · ${v} XP`).join('\n') || `Nobody has earned XP yet.${c.leveling ? '' : ' Leveling is off, enable it on the dashboard.'}`, '🏆 XP Leaderboard').setThumbnail(m.guild.iconURL())] }); } },

  // ----- moderation -----
  kick: { perm: P.Flags.KickMembers, hier: true, run: async (m, a, c) => { const t = m.mentions.members.first(); if (!t?.kickable) return no(m, 'I cannot kick that user.');
    const r = a.slice(1).join(' ') || 'No reason'; await t.kick(r); log(m.guild, c, `👢 ${t.user.tag} was kicked by ${m.author}\nReason: ${r}`); ok(m, `Kicked **${t.user.username}**. Reason: ${r}`); } },
  ban: { perm: P.Flags.BanMembers, hier: true, run: async (m, a, c) => { const t = m.mentions.members.first(); if (!t?.bannable) return no(m, 'I cannot ban that user.');
    const r = a.slice(1).join(' ') || 'No reason'; await t.ban({ reason: r }); log(m.guild, c, `🔨 ${t.user.tag} was banned by ${m.author}\nReason: ${r}`); ok(m, `Banned **${t.user.username}**. Reason: ${r}`); } },
  timeout: { perm: P.Flags.ModerateMembers, hier: true, run: async (m, a, c) => { const t = m.mentions.members.first(), min = Math.min(parseInt(a[1]) || 10, 40320);
    if (!t?.moderatable) return no(m, 'I cannot timeout that user.'); await t.timeout(min * 60000); log(m.guild, c, `🔇 ${t} timed out for ${min} min by ${m.author}`); ok(m, `Timed out **${t.user.username}** for ${min} min.`); } },
  unmute: { perm: P.Flags.ModerateMembers, hier: true, run: async (m) => { const t = m.mentions.members.first(); if (!t?.moderatable) return no(m, 'Mention a user I can manage.');
    await t.timeout(null); ok(m, `Removed the timeout from **${t.user.username}**.`); } },
  purge: { perm: P.Flags.ManageMessages, run: async (m, a, c) => { const n = Math.min(parseInt(a[0]) || 10, 100);
    const d = await m.channel.bulkDelete(n + 1, true).catch(() => null); if (!d) return;
    const r = await m.channel.send({ embeds: [emb(c, `🧹 Deleted **${Math.max(0, d.size - 1)}** messages.`)] }).catch(() => null); if (r) setTimeout(() => r.delete().catch(() => {}), 4000); } },
  prefix: { perm: P.Flags.ManageGuild, run: (m, a) => { if (!a[0]) return no(m, 'Usage: `prefix <new>`');
    setCfg(m.guild.id, { prefix: a[0].slice(0, 3) }); ok(m, `Prefix set to \`${a[0].slice(0, 3)}\``); } },
  embed: { perm: P.Flags.ManageMessages, run: (m, a, c) => { if (!a.length) return no(m, 'Usage: `embed <title> | <text>`'); const [t, ...d] = a.join(' ').split('|');
    m.channel.send({ embeds: [emb(c, d.join('|').trim() || '\u200b', t.trim())] }); } },
  announce: { perm: P.Flags.ManageMessages, run: async (m, a, c) => { const ch = m.mentions.channels.first(), text = a.filter(x => !x.startsWith('<#')).join(' ');
    if (!ch?.isTextBased() || !text) return no(m, 'Usage: `announce #channel <text>`');
    await ch.send({ embeds: [emb(c, text.slice(0, 4000), '📢 Announcement').setAuthor({ name: m.author.username, iconURL: m.author.displayAvatarURL() }).setTimestamp()] }).then(() => ok(m, `Sent to ${ch}.`)).catch(() => no(m, 'I cannot send there.')); } },
  say: { perm: P.Flags.ManageMessages, run: (m, a) => { if (!a.length) return no(m, 'Usage: `say <text>`');
    m.delete().catch(() => {}); m.channel.send({ content: a.join(' ').slice(0, 2000), allowedMentions: { parse: [] } }); } },
  cmd: { perm: P.Flags.ManageGuild, run: (m, a, c) => { const [sub, name, ...r] = a;
    const cc = { ...c.customCmds };
    if (sub === 'add' && name && r.length) { cc[name.toLowerCase()] = r.join(' '); setCfg(m.guild.id, { customCmds: cc }); return ok(m, `Added \`${name.toLowerCase()}\`.`); }
    if (sub === 'remove' && name) { delete cc[name.toLowerCase()]; setCfg(m.guild.id, { customCmds: cc }); return ok(m, 'Removed.'); }
    m.reply({ embeds: [emb(c, Object.keys(cc).map(k => `\`${c.prefix}${k}\``).join(' ') || `No custom commands yet.\nUsage: \`${c.prefix}cmd add <name> <reply>\``, '⌨️ Custom commands')] }); } },
  warn: { perm: P.Flags.ModerateMembers, hier: true, run: (m, a, c) => { const t = m.mentions.members.first(); if (!t) return no(m, 'Mention a user.');
    const r = a.slice(1).join(' ') || 'No reason', w = { ...c.warns }; w[t.id] = [...(w[t.id] || []), { r, at: Date.now() }];
    setCfg(m.guild.id, { warns: w }); log(m.guild, c, `⚠️ ${t} warned by ${m.author} (warning #${w[t.id].length})\nReason: ${r}`);
    m.reply({ embeds: [emb(c, `${t} has been warned.\n**Reason:** ${r}\n**Total warnings:** ${w[t.id].length}`, '⚠️ Warning').setColor(0xFEE75C)] }); } },
  warnings: { perm: P.Flags.ModerateMembers, run: (m, a, c) => { const t = m.mentions.users.first() || m.author;
    m.reply({ embeds: [emb(c, (c.warns[t.id] || []).map((x, i) => `**${i + 1}.** ${x.r} (${ts(x.at)})`).join('\n') || 'No warnings. Clean record ✨', `${t.username}'s warnings`).setThumbnail(t.displayAvatarURL())] }); } },
  clearwarns: { perm: P.Flags.ModerateMembers, run: (m, a, c) => { const t = m.mentions.users.first(); if (!t) return no(m, 'Mention a user.');
    const w = { ...c.warns }; delete w[t.id]; setCfg(m.guild.id, { warns: w }); ok(m, `Cleared the warnings of **${t.username}**.`); } },
  unban: { perm: P.Flags.BanMembers, run: (m, a, c) => { setCfg(m.guild.id, { hardbans: c.hardbans.filter(x => x !== a[0]) });
    return m.guild.members.unban(a[0]).then(() => ok(m, 'Unbanned.')).catch(() => no(m, 'Usage: `unban <user id>`')); } },
  hardban: { perm: P.Flags.BanMembers, hier: true, run: async (m, a, c) => { const id = m.mentions.users.first()?.id || a[0]; if (!id) return no(m, 'Usage: `hardban <@user|id> [reason]`');
    await m.guild.members.ban(id, { reason: 'hardban' }).catch(() => {}); setCfg(m.guild.id, { hardbans: [...new Set([...c.hardbans, id])] }); log(m.guild, c, `⛔ <@${id}> was hardbanned by ${m.author}`);
    ok(m, 'Banned and added to the hardban list. If someone unbans them in Discord they are banned again on rejoin. Use `unban` to lift it fully.'); } },
  slowmode: { perm: P.Flags.ManageChannels, run: async (m, a) => { const s = Math.min(parseInt(a[0]) || 0, 21600); await m.channel.setRateLimitPerUser(s); ok(m, s ? `Slowmode set to **${s}s**.` : 'Slowmode turned off.'); } },
  lock: { perm: P.Flags.ManageChannels, run: async (m) => { await m.channel.permissionOverwrites.edit(m.guild.id, { SendMessages: false }); ok(m, '🔒 Channel locked.'); } },
  unlock: { perm: P.Flags.ManageChannels, run: async (m) => { await m.channel.permissionOverwrites.edit(m.guild.id, { SendMessages: null }); ok(m, '🔓 Channel unlocked.'); } },
  nuke: { perm: P.Flags.ManageChannels, run: async (m, a, c) => { if (a[0] !== 'confirm') return no(m, `This deletes **all messages** here by cloning the channel. Run \`${c.prefix}nuke confirm\` to continue.`);
    const n = await m.channel.clone({ position: m.channel.position }).catch(() => null); if (!n) return no(m, 'I could not clone this channel.');
    await m.channel.delete().catch(() => {}); n.send({ embeds: [emb(c, `💥 Channel nuked by ${m.author}.`)] }); } },
  role: { perm: P.Flags.ManageRoles, run: async (m, a) => { const t = m.mentions.members.first(), r = m.mentions.roles.first();
    if (!t || !r || !['add', 'remove'].includes(a[0])) return no(m, 'Usage: `role add|remove @user @role`');
    if (m.guild.ownerId !== m.author.id && r.position >= m.member.roles.highest.position) return no(m, 'That role is above your highest role.');
    await t.roles[a[0]](r).then(() => ok(m, `${a[0] === 'add' ? 'Added' : 'Removed'} ${r} ${a[0] === 'add' ? 'to' : 'from'} ${t}.`)).catch(() => no(m, 'I cannot manage that role (check my role position).')); } },
  nick: { perm: P.Flags.ManageNicknames, hier: true, run: async (m, a) => { const t = m.mentions.members.first(); if (!t) return no(m, 'Usage: `nick @user <name>`');
    await t.setNickname(a.slice(1).join(' ').slice(0, 32) || null).then(() => ok(m, 'Nickname updated.')).catch(() => no(m, 'I cannot change that nickname.')); } },

  // ----- fun -----
  poll: { run: async (m, a, c) => { if (!a.length) return no(m, 'Usage: `poll <question>`');
    const p = await m.channel.send({ embeds: [emb(c, a.join(' '), '📊 Poll').setAuthor({ name: m.author.username, iconURL: m.author.displayAvatarURL() })] }); await p.react('👍'); await p.react('👎'); } },
  '8ball': { run: (m, a, c) => m.reply({ embeds: [emb(c, `${a.length ? `**Q:** ${a.join(' ').slice(0, 300)}\n` : ''}**A:** ${pick(['Yes.', 'No.', 'Maybe.', 'Definitely.', 'Absolutely not.', 'Ask again later.', 'Very doubtful.', 'Signs point to yes.', 'Without a doubt.', 'Cannot predict now.'])}`, '🎱 Magic 8-ball')] }) },
  coinflip: { run: (m, a, c) => m.reply({ embeds: [emb(c, Math.random() < 0.5 ? '**Heads**' : '**Tails**', '🪙 Coin flip')] }) },
  dice: { run: (m, a, c) => m.reply({ embeds: [emb(c, `You rolled a **${1 + Math.floor(Math.random() * 6)}**`, '🎲 Dice')] }) },
  roll: { run: (m, a, c) => { const x = /^(\d{1,2})d(\d{1,4})$/i.exec(a[0] || '1d6'); if (!x || +x[1] < 1 || +x[2] < 2) return no(m, 'Usage: `roll 2d20` (up to 99 dice, 2-9999 sides)');
    const r = Array.from({ length: +x[1] }, () => 1 + Math.floor(Math.random() * +x[2]));
    m.reply({ embeds: [emb(c, `**Total: ${r.reduce((s, v) => s + v, 0)}**\n${r.join(', ').slice(0, 1000)}`, `🎲 ${x[1]}d${x[2]}`)] }); } },
  choose: { run: (m, a, c) => { const o = a.join(' ').split('|').map(s => s.trim()).filter(Boolean);
    o.length > 1 ? m.reply({ embeds: [emb(c, `I choose **${pick(o).slice(0, 200)}**`, '🤔 Decision')] }) : no(m, 'Usage: `choose a | b | c`'); } },
  rps: { run: (m, a, c) => { const o = ['rock', 'paper', 'scissors'], E = { rock: '🪨', paper: '📄', scissors: '✂️' }, u = (a[0] || '').toLowerCase(); if (!o.includes(u)) return no(m, 'Usage: `rps rock|paper|scissors`');
    const b = pick(o), r = u === b ? 'It is a tie!' : (o.indexOf(u) - o.indexOf(b) + 3) % 3 === 1 ? 'You win! 🎉' : 'I win! 😎';
    m.reply({ embeds: [emb(c, `${E[u]} **You** vs **Me** ${E[b]}\n\n${r}`, 'Rock Paper Scissors')] }); } },
  joke: { run: (m, a, c) => m.reply({ embeds: [emb(c, pick(JOKES), '😂 Joke')] }) },
  fact: { run: (m, a, c) => m.reply({ embeds: [emb(c, pick(FACTS), '🧠 Did you know?')] }) },
  ship: { run: (m, a, c) => { const x = m.mentions.users.first(), y = m.mentions.users.at(1) || m.author; if (!x || x.id === y.id) return no(m, 'Usage: `ship @user [@user]`');
    const p = Number((BigInt(x.id) + BigInt(y.id)) % 101n), v = p > 85 ? 'Soulmates 💞' : p > 60 ? 'Great match 💖' : p > 35 ? 'Could work 🙂' : 'Just friends 🫠';
    m.reply({ embeds: [emb(c, `${x} 💘 ${y}\n\n${meter(p / 100, 12)} **${p}%**\n${v}`, 'Ship-o-meter')] }); } },
  rate: { run: (m, a, c) => { if (!a.length) return no(m, 'Usage: `rate <thing>`'); const n = Math.floor(Math.random() * 11);
    m.reply({ embeds: [emb(c, `${meter(n / 10)} **${n}/10**`, `I rate ${a.join(' ').slice(0, 100)}`)], allowedMentions: { parse: [] } }); } },
  hug: { run: (m, a, c) => { const t = m.mentions.users.first(); if (!t) return no(m, 'Usage: `hug @user`'); m.reply({ embeds: [emb(c, `🤗 **${m.author.username}** hugs **${t.username}**!`)] }); } },
  slap: { run: (m, a, c) => { const t = m.mentions.users.first(); if (!t) return no(m, 'Usage: `slap @user`'); m.reply({ embeds: [emb(c, `👋 **${m.author.username}** slaps **${t.username}**!`)] }); } },
  reverse: { run: (m, a) => a.length ? m.reply({ content: a.join(' ').slice(0, 1000).split('').reverse().join(''), allowedMentions: { parse: [] } }) : no(m, 'Usage: `reverse <text>`') },

  // ----- economy -----
  balance: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m); const u = m.mentions.users.first() || m.author;
    m.reply({ embeds: [emb(c, `${c.ecoSymbol} **${bal(m.guild.id, u.id)}**`, `${u.username}'s wallet`).setThumbnail(u.displayAvatarURL())] }); } },
  daily: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m);
    const k = `cd:daily:${m.guild.id}:${m.author.id}`, now = Math.floor(Date.now() / 1000), left = (db.xp[k] || 0) + 86400 - now;
    if (left > 0) return no(m, `Come back ${ts((now + left) * 1000)}.`);
    db.xp[k] = now; saveXp(k); ok(m, `+${c.ecoSymbol} **${c.dailyAmount}** claimed! Balance: **${addBal(m.guild.id, m.author.id, c.dailyAmount)}**`); } },
  work: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m);
    const k = m.guild.id + m.author.id, left = (cool.get(k) || 0) + 3600000 - Date.now();
    if (left > 0) return no(m, `You are tired. Try again in ${Math.ceil(left / 60000)} min.`);
    cool.set(k, Date.now()); const n = 50 + Math.floor(Math.random() * 101); ok(m, `You worked and earned ${c.ecoSymbol} **${n}**. Balance: **${addBal(m.guild.id, m.author.id, n)}**`); } },
  gamble: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m); const n = parseInt(a[0]);
    if (!(n > 0) || n > bal(m.guild.id, m.author.id)) return no(m, 'Usage: `gamble <amount>` (up to your balance)');
    const win = Math.random() < 0.45; addBal(m.guild.id, m.author.id, win ? n : -n);
    m.reply({ embeds: [emb(c, win ? `You won ${c.ecoSymbol} **${n}**! 🎉` : `You lost ${c.ecoSymbol} **${n}**. 💸`, '🎰 Gamble').setColor(win ? 0x57F287 : 0xED4245).setFooter({ text: `Balance: ${bal(m.guild.id, m.author.id)}` })] }); } },
  slots: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m); const n = parseInt(a[0]);
    if (!(n > 0) || n > bal(m.guild.id, m.author.id)) return no(m, 'Usage: `slots <amount>` (up to your balance)');
    const S = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣'], r = [pick(S), pick(S), pick(S)], three = r[0] === r[1] && r[1] === r[2], two = new Set(r).size === 2;
    const mult = three ? ({ '7️⃣': 10, '💎': 6 }[r[0]] || 4) : two ? 1.5 : 0, net = Math.floor(n * mult) - n; addBal(m.guild.id, m.author.id, net);
    m.reply({ embeds: [emb(c, `**[ ${r.join(' | ')} ]**\n\n${net > 0 ? `You won ${c.ecoSymbol} **${net}**! 🎉` : net === 0 ? 'Your bet is returned.' : `You lost ${c.ecoSymbol} **${n}**.`}`, '🎰 Slots')
      .setColor(net > 0 ? 0x57F287 : net === 0 ? 0xFEE75C : 0xED4245).setFooter({ text: `Balance: ${bal(m.guild.id, m.author.id)}` })] }); } },
  rob: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m); const t = m.mentions.users.first(), g = m.guild.id;
    if (!t || t.bot || t.id === m.author.id) return no(m, 'Usage: `rob @user`');
    const k = 'rob' + g + m.author.id, left = (cool.get(k) || 0) + 1800000 - Date.now();
    if (left > 0) return no(m, `Lay low for ${Math.ceil(left / 60000)} more min.`);
    if (bal(g, t.id) < 100 || bal(g, m.author.id) < 50) return no(m, 'The target needs at least 100 and you need at least 50.');
    cool.set(k, Date.now());
    if (Math.random() < 0.4) { const n = Math.max(1, Math.floor(bal(g, t.id) * (0.1 + Math.random() * 0.2))); addBal(g, t.id, -n); addBal(g, m.author.id, n); return ok(m, `You snatched ${c.ecoSymbol} **${n}** from ${t}! 🥷`); }
    const f = Math.max(1, Math.floor(bal(g, m.author.id) * 0.15)); addBal(g, m.author.id, -f); no(m, `Busted! You paid ${c.ecoSymbol} **${f}** in fines. 🚔`); } },
  pay: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m); const t = m.mentions.users.first(), n = parseInt(a[1]);
    if (!t || t.bot || t.id === m.author.id || !(n > 0) || n > bal(m.guild.id, m.author.id)) return no(m, 'Usage: `pay @user <amount>`');
    addBal(m.guild.id, m.author.id, -n); addBal(m.guild.id, t.id, n); ok(m, `Sent ${c.ecoSymbol} **${n}** to ${t}.`); } },
  richest: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m); const pre = `eco:${m.guild.id}:`;
    const top = Object.entries(db.xp).filter(([k, v]) => k.startsWith(pre) && v > 0).sort((x, y) => y[1] - x[1]).slice(0, 10);
    m.reply({ embeds: [emb(c, top.map(([k, v], i) => `${medals[i] || `**${i + 1}.**`} <@${k.slice(pre.length)}> ${c.ecoSymbol} **${v}**`).join('\n') || 'Nobody yet.', '💰 Richest members').setThumbnail(m.guild.iconURL())] }); } },

  // ----- giveaways -----
  gstart: { perm: P.Flags.ManageGuild, run: async (m, a, c) => { const dm = /^(\d+)([mhd])$/.exec(a[0] || ''), w = parseInt(a[1]), prize = a.slice(2).join(' ');
    if (!dm || !(w >= 1 && w <= 20) || !prize) return no(m, 'Usage: `gstart <10m|2h|1d> <winners> <prize>`');
    const end = Date.now() + Math.min(+dm[1] * { m: 6e4, h: 36e5, d: 864e5 }[dm[2]], 14 * 864e5);
    const msg = await m.channel.send({ embeds: [emb(c, `Press the button to enter!\n\n⏰ Ends ${ts(end)}\n🏆 Winners: **${w}**\n👤 Hosted by ${m.author}`, `🎉 ${prize.slice(0, 200)}`)], components: [btn('gw', 'Enter', '🎉')] });
    setCfg(m.guild.id, { giveaways: { ...c.giveaways, [msg.id]: { ch: m.channel.id, end, w, prize: prize.slice(0, 200), entries: [], done: false } } }); schedGw(m.guild.id, msg.id); } },
  gend: { perm: P.Flags.ManageGuild, run: async (m, a) => (await endGw(m.guild.id, a[0])) ? ok(m, 'Giveaway ended.') : no(m, 'Giveaway not found or already ended.') },
  greroll: { perm: P.Flags.ManageGuild, run: async (m, a) => (await endGw(m.guild.id, a[0], true)) ? ok(m, 'Rerolled.') : no(m, 'Giveaway not found or not ended yet.') },

  // ----- panels -----
  ticketpanel: { perm: P.Flags.ManageGuild, run: (m, a, c) => m.channel.send({ embeds: [emb(c, 'Need help? Press the button below to open a **private** ticket with our staff.', '🎫 Support')], components: [btn('tk_open', 'Open a ticket', '🎫')] }) },
  verifypanel: { perm: P.Flags.ManageGuild, run: (m, a, c) => m.channel.send({ embeds: [emb(c, 'Press the button below to verify and unlock the server.', '✅ Verification')], components: [btn('verify', 'Verify', '✅')] }) },
  buttonrole: { perm: P.Flags.ManageRoles, run: async (m, a, c) => { const r = m.mentions.roles.first(); if (!r) return no(m, 'Usage: `buttonrole @role <label>`');
    if (m.guild.ownerId !== m.author.id && r.position >= m.member.roles.highest.position) return no(m, 'That role is above your highest role.');
    const label = a.filter(x => !x.startsWith('<@')).join(' ') || r.name;
    await m.channel.send({ embeds: [emb(c, `Press the button to get or remove ${r}.`, '🎭 Roles')], components: [btn('br:' + r.id, label.slice(0, 80), '🎭', ButtonStyle.Secondary)] }); } },

  // ----- utility -----
  sticky: { perm: P.Flags.ManageMessages, run: (m, a, c) => { if (!a.length) return no(m, 'Usage: `sticky <text>`');
    setCfg(m.guild.id, { stickies: { ...c.stickies, [m.channel.id]: a.join(' ').slice(0, 1500) } }); ok(m, 'Sticky set. It reposts after the next message.'); } },
  unsticky: { perm: P.Flags.ManageMessages, run: (m, a, c) => { const s = { ...c.stickies }; delete s[m.channel.id]; setCfg(m.guild.id, { stickies: s }); ok(m, 'Sticky removed.'); } },
  suggest: { run: async (m, a, c) => { const ch = c.suggestChannel && m.guild.channels.cache.get(c.suggestChannel);
    if (!ch) return no(m, 'Suggestions are not set up.'); if (!a.length) return no(m, 'Usage: `suggest <idea>`');
    const s = await ch.send({ embeds: [emb(c, a.join(' ').slice(0, 1500), '💡 New suggestion').setAuthor({ name: m.author.username, iconURL: m.author.displayAvatarURL() }).setTimestamp()] }); await s.react('👍'); await s.react('👎'); ok(m, 'Suggestion sent!'); } },
  remind: { run: (m, a, c) => { const d = /^(\d+)([smhd])$/.exec(a[0] || ''), text = a.slice(1).join(' ');
    if (!d || !text) return no(m, 'Usage: `remind <10m|2h|1d> <text>`');
    const ms = Math.min(+d[1] * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[d[2]], 7 * 864e5); if (ms < 5000) return no(m, 'Minimum is 5 seconds.');
    setTimeout(() => m.channel.send({ content: `⏰ ${m.author}`, embeds: [emb(c, text.slice(0, 1500), 'Reminder')] }).catch(() => {}), ms);
    ok(m, `I will remind you ${ts(Date.now() + ms)}. (Reminders reset if the bot restarts.)`); } },
  afk: { run: (m, a) => { const reason = a.join(' ').slice(0, 100) || 'AFK'; afk.set(m.guild.id + ':' + m.author.id, { reason, at: Date.now() }); ok(m, `You are now AFK: ${reason}`); } },
  calc: { run: (m, a, c) => { const ex = a.join(' ').replace(/\^/g, '**').replace(/,/g, '');
    if (!ex || ex.length > 100 || !/^[\d+\-*/().%\s]+$/.test(ex)) return no(m, 'Usage: `calc 2*(3+4)^2` (numbers and + - * / ^ % ( ) only)');
    let r; try { r = Function(`"use strict";return (${ex})`)(); } catch { return no(m, 'That is not a valid expression.'); }
    if (typeof r !== 'number' || !Number.isFinite(r)) return no(m, 'That does not give a finite number.');
    m.reply({ embeds: [emb(c, `\`${ex.slice(0, 100)}\`\n**= ${+r.toFixed(10)}**`, '🧮 Calculator')] }); } },

  // ----- v4 additions -----
  servericon: { run: (m, a, c) => { const u = m.guild.iconURL({ size: 1024 }); if (!u) return no(m, 'This server has no icon.');
    m.reply({ embeds: [emb(c, `[Open full size](${u})`, `${m.guild.name}'s icon`).setImage(u)] }); } },
  roles: { run: (m, a, c) => { const r = [...m.guild.roles.cache.filter(x => x.id !== m.guild.id).sort((x, y) => y.position - x.position).values()]; let t = '';
    for (const x of r) { if ((t + x).length > 3800) { t += '…'; break; } t += `${x} `; }
    m.reply({ embeds: [emb(c, t || 'No roles yet.', `🎭 Roles (${r.length})`)], allowedMentions: { parse: [] } }); } },
  invite: { run: (m, a, c) => { const url = `https://discord.com/oauth2/authorize?client_id=${client.user.id}&scope=bot%20applications.commands&permissions=${new P(INVITE_PERMS).bitfield}`;
    m.reply({ embeds: [emb(c, `[Click here to add me to your server](${url})${validUrl ? `\n[Manage settings on the dashboard](${validUrl})` : ''}`, `💌 Invite ${client.user.username}`).setThumbnail(client.user.displayAvatarURL({ size: 256 }))] }); } },
  softban: { perm: P.Flags.BanMembers, hier: true, run: async (m, a, c) => { const t = m.mentions.members.first(); if (!t?.bannable) return no(m, 'I cannot softban that user.');
    const r = a.slice(1).join(' ') || 'No reason'; await t.ban({ reason: `softban: ${r}`, deleteMessageSeconds: 604800 }); await m.guild.members.unban(t.id, 'softban').catch(() => {});
    log(m.guild, c, `🧹 ${t.user.tag} was softbanned by ${m.author}\nReason: ${r}`); ok(m, `Softbanned **${t.user.username}** (7 days of messages wiped). Reason: ${r}`); } },
  unwarn: { perm: P.Flags.ModerateMembers, run: (m, a, c) => { const t = m.mentions.users.first(), n = parseInt(a[1]), list = [...(c.warns[t?.id] || [])];
    if (!t || !(n >= 1 && n <= list.length)) return no(m, `Usage: \`unwarn @user <number>\` (see \`${c.prefix}warnings\`)`);
    list.splice(n - 1, 1); const w = { ...c.warns, [t.id]: list }; if (!list.length) delete w[t.id];
    setCfg(m.guild.id, { warns: w }); ok(m, `Removed warning **#${n}** from **${t.username}**.`); } },
  topic: { perm: P.Flags.ManageChannels, run: async (m, a) => { if (!a.length) return no(m, 'Usage: `topic <text>`');
    await m.channel.setTopic(a.join(' ').slice(0, 1024)).then(() => ok(m, 'Channel topic updated.')).catch(() => no(m, 'I cannot edit this channel.')); } },
  wyr: { run: async (m, a, c) => { const [x, y] = pick(WYR);
    const r = await m.channel.send({ embeds: [emb(c, `🅰️ **${x}**\n\n🅱️ **${y}**`, '🤔 Would you rather…').setAuthor({ name: m.author.username, iconURL: m.author.displayAvatarURL() })] }); await r.react('🅰️'); await r.react('🅱️'); } },
  mock: { run: (m, a) => a.length ? m.reply({ content: a.join(' ').slice(0, 1000).split('').map((ch, i) => i % 2 ? ch.toUpperCase() : ch.toLowerCase()).join(''), allowedMentions: { parse: [] } }) : no(m, 'Usage: `mock <text>`') },
  pat: { run: (m, a, c) => { const t = m.mentions.users.first(); if (!t) return no(m, 'Usage: `pat @user`'); m.reply({ embeds: [emb(c, `🫳 **${m.author.username}** pats **${t.username}** on the head. Good human.`)] }); } },
  iq: { run: (m, a, c) => { const u = m.mentions.users.first() || m.author, n = 70 + Number(BigInt(u.id) % 101n);
    m.reply({ embeds: [emb(c, `${meter((n - 70) / 100, 12)} **${n}**\n${n > 150 ? 'Galaxy brain 🧠' : n > 110 ? 'Pretty sharp 😎' : n > 90 ? 'Perfectly average 🙂' : 'Vibes over brains 🫠'}`, `🧠 ${u.username}'s IQ`)] }); } },
  weekly: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m);
    const k = `cd:weekly:${m.guild.id}:${m.author.id}`, now = Math.floor(Date.now() / 1000), left = (db.xp[k] || 0) + 604800 - now, amt = c.dailyAmount * 5;
    if (left > 0) return no(m, `Come back ${ts((now + left) * 1000)}.`);
    db.xp[k] = now; saveXp(k); ok(m, `+${c.ecoSymbol} **${amt}** weekly reward claimed! Balance: **${addBal(m.guild.id, m.author.id, amt)}**`); } },
  beg: { run: (m, a, c) => { if (!c.ecoEnabled) return ecoOff(m);
    const k = 'beg' + m.guild.id + m.author.id, left = (cool.get(k) || 0) + 300000 - Date.now();
    if (left > 0) return no(m, `People need a break from you. Try again in ${Math.ceil(left / 60000)} min.`);
    cool.set(k, Date.now()); if (Math.random() < 0.35) return no(m, pick(['A passerby ignored you completely.', 'Someone told you to get a job.', 'A pigeon stole your cup. Nothing earned.']));
    const n = 5 + Math.floor(Math.random() * 36); ok(m, `A kind stranger gave you ${c.ecoSymbol} **${n}**. Balance: **${addBal(m.guild.id, m.author.id, n)}**`); } },
  qr: { run: (m, a, c) => { const t = a.join(' ').slice(0, 200); if (!t) return no(m, 'Usage: `qr <text or link>`');
    m.reply({ embeds: [emb(c, `\`${t}\``, '🔳 QR code').setImage(`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=12&data=${encodeURIComponent(t)}`)], allowedMentions: { parse: [] } }); } },
  color: { run: (m, a, c) => { const x = /^#?([0-9a-f]{6})$/i.exec(a[0] || ''); if (!x) return no(m, 'Usage: `color #5865F2`');
    const hex = x[1].toLowerCase(), n = parseInt(hex, 16);
    m.reply({ embeds: [emb(c, `**#${hex.toUpperCase()}**`, '🎨 Color preview').setColor(n).setThumbnail(`https://singlecolorimage.com/get/${hex}/120x120`).addFields(
      { name: 'RGB', value: `\`${n >> 16}, ${n >> 8 & 255}, ${n & 255}\``, inline: true }, { name: 'Decimal', value: `\`${n}\``, inline: true })] }); } },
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

  const afkKey = m.guild.id + ':' + m.author.id;
  if (afk.has(afkKey) && !m.content.startsWith(c.prefix + 'afk')) {
    afk.delete(afkKey);
    m.reply({ embeds: [emb(c, `👋 Welcome back ${m.author}, I removed your AFK.`)] }).then(r => setTimeout(() => r.delete().catch(() => {}), 6000)).catch(() => {});
  }
  const afkHit = m.mentions.users.filter(u => u.id !== m.author.id && afk.has(m.guild.id + ':' + u.id));
  if (afkHit.size) m.reply({ embeds: [emb(c, afkHit.map(u => { const x = afk.get(m.guild.id + ':' + u.id); return `**${u.username}** is AFK: ${x.reason} (${ts(x.at)})`; }).join('\n'), '💤 AFK')] }).catch(() => {});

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
  if (Object.hasOwn(c.customCmds, name)) return m.channel.send(fmt(c.customCmds[name], { user: `${m.author}`, username: m.author.username, server: m.guild.name }));
  const key = Object.hasOwn(commands, name) ? name : Object.hasOwn(ALIASES, name) ? ALIASES[name] : null, cmd = key && commands[key]; if (!cmd) return;
  if (cmd.perm && !m.member.permissions.has(cmd.perm)) return no(m, `You need **${permName(cmd.perm)}** to use this.`);
  if (cmd.hier) { const tm = m.mentions.members.first();
    if (tm && m.guild.ownerId !== m.author.id && tm.roles.highest.position >= m.member.roles.highest.position) return no(m, 'You cannot act on someone with an equal or higher role.'); }
  cmdUse.set(key, (cmdUse.get(key) || 0) + 1);
  try { await cmd.run(m, args, c); } catch (e) { console.error(e); no(m, 'Something went wrong. Check my permissions.').catch(() => {}); }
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
const setPresence = () => client.user?.setPresence({ activities: [{ name: `help · ${client.guilds.cache.size} servers`, type: 3 }], status: 'online' });
client.once('ready', () => { console.log(`Logged in as ${client.user.tag}`); resumeGiveaways(); setPresence(); setInterval(setPresence, 10 * 60 * 1000); });
// keep-alive: never crash on a stray error, log gateway hiccups, shut down cleanly
process.on('unhandledRejection', e => console.error('Unhandled rejection:', e));
process.on('uncaughtException', e => console.error('Uncaught exception:', e));
client.on('error', e => console.error('Client error:', e));
client.on('shardDisconnect', (ev, id) => console.warn(`Shard ${id} disconnected (${ev?.code})`));
client.on('shardReconnecting', id => console.log(`Shard ${id} reconnecting…`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { console.log(`${sig} received, shutting down`); client.destroy(); process.exit(0); });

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
require('./dashboard')({ client, cfg, setCfg, DEFAULTS, activity, cmdUse,
  help: { CATS, HELP, perms: Object.fromEntries(Object.entries(commands).filter(([, v]) => v.perm).map(([k, v]) => [k, permName(v.perm)])) } });
load().then(() => client.login(process.env.TOKEN)).catch(e => { console.error('Startup failed:', e.message); process.exit(1); });

// Dashboard actions: every command you can run in Discord, runnable from the dashboard instead.
// Each action checks that the person using the dashboard really has the Discord permission
// (and role hierarchy) for it, so the dashboard can never do more than the user could in Discord.
const { EmbedBuilder, PermissionsBitField: P, Collection } = require('discord.js');

class Fail extends Error {}
const bad = m => { throw new Fail(m); };

module.exports = H => {
  const { cfg, setCfg, emb, log, btn, schedGw, endGw, bal, addBal, db, saveXp, ts, pick, WYR, permName, commands } = H;

  const URLRX = /^https?:\/\/\S+$/i;
  const num = (v, lo, hi, d) => { const n = parseInt(v); return Number.isNaN(n) ? d : Math.min(hi, Math.max(lo, n)); };
  const str = (v, max) => String(v ?? '').trim().slice(0, max);
  const sid = v => /^\d{17,20}$/.test(String(v || '').trim()) ? String(v).trim() : bad('Pick a member, or paste a valid user ID.');
  const mentions = x => ({ parse: x.actor.permissions.has(P.Flags.MentionEveryone) ? ['users', 'roles', 'everyone'] : ['users'] });
  const audit = (x, t) => log(x.g, cfg(x.g.id), `🖥️ **Dashboard** · ${x.actor} ${t}`);
  const why = (x, r) => `${r} · dashboard: ${x.actor.user.username}`.slice(0, 500);

  const SEND = ['ViewChannel', 'SendMessages', 'EmbedLinks'];
  const chan = (x, id, need = SEND) => {
    const ch = x.g.channels.cache.get(String(id || ''));
    if (!ch || ![0, 5].includes(ch.type)) bad('Pick a text channel.');
    if (!ch.permissionsFor(x.actor)?.has(need)) bad(`You do not have the permissions for that in #${ch.name}.`);
    if (!ch.permissionsFor(x.g.members.me)?.has(need)) bad(`I am missing permissions in #${ch.name}.`);
    return ch;
  };
  const member = async (x, id) => {
    const m = await x.g.members.fetch(sid(id)).catch(() => null);
    return m || bad('That user is not in this server.');
  };
  const above = (x, t) => {
    if (t.id === x.actor.id) bad('You cannot do that to yourself.');
    if (t.id === x.g.ownerId) bad('That member is the server owner.');
    if (x.g.ownerId !== x.actor.id && t.roles.highest.position >= x.actor.roles.highest.position) bad('That member has an equal or higher role than you.');
  };
  const roleOf = (x, id) => {
    const r = x.g.roles.cache.get(String(id || ''));
    if (!r || r.id === x.g.id) bad('Pick a role.');
    if (x.g.ownerId !== x.actor.id && r.position >= x.actor.roles.highest.position) bad('That role is above your highest role.');
    return r;
  };

  const CH = { k: 'channel', t: 'chan', l: 'Channel' };
  const MEM = { k: 'member', t: 'member', l: 'Member' };
  const REASON = { k: 'reason', t: 'text', l: 'Reason', max: 300, h: 'Optional.' };
  const modes = (k, l, o) => ({ k, t: 'sel', l, o });

  const ACTIONS = [
    // ---------- send ----------
    { id: 'embed', page: 'send', n: 'Send an embed', d: 'Design it, check the preview, post it.', btn: 'Send embed', pv: 1, f: [
      CH,
      { k: 'content', t: 'text', l: 'Message above the embed', max: 2000, h: 'Optional plain text shown outside the embed.' },
      { k: 'author', t: 'text', l: 'Author line', max: 256 },
      { k: 'title', t: 'text', l: 'Title', max: 256 },
      { k: 'url', t: 'text', l: 'Title link', max: 300, h: 'Optional. Must start with https://' },
      { k: 'description', t: 'area', l: 'Description', max: 4000, rows: 5, h: 'Discord markdown works: **bold**, *italic*, [text](https://link)' },
      { k: 'fields', t: 'area', l: 'Fields', rows: 3, max: 4000, h: 'One per line: Name | Value   (add | inline to place side by side, max 10)' },
      { k: 'color', t: 'color', l: 'Color', def: c => c.color },
      { k: 'thumbnail', t: 'text', l: 'Small image URL (top right)', max: 500 },
      { k: 'image', t: 'text', l: 'Large image URL', max: 500 },
      { k: 'footer', t: 'text', l: 'Footer', max: 2048, def: c => c.footer },
      { k: 'stamp', t: 'tog', l: 'Show timestamp' }],
      run: async (x, b) => {
        const ch = chan(x, b.channel), title = str(b.title, 256), desc = str(b.description, 4000);
        const e = new EmbedBuilder().setColor(/^#[0-9a-f]{6}$/i.test(b.color) ? b.color : x.c.color);
        if (title) e.setTitle(title);
        if (desc) e.setDescription(desc);
        if (title && URLRX.test(str(b.url, 300))) e.setURL(str(b.url, 300));
        if (str(b.author, 256)) e.setAuthor({ name: str(b.author, 256) });
        if (str(b.footer, 2048)) e.setFooter({ text: str(b.footer, 2048) });
        for (const [k, fn] of [['image', 'setImage'], ['thumbnail', 'setThumbnail']]) {
          const u = str(b[k], 500); if (!u) continue;
          if (!URLRX.test(u)) bad(`The ${k} URL must start with http:// or https://`); e[fn](u);
        }
        const fl = str(b.fields, 4000).split('\n').map(l => l.split('|').map(s => s.trim())).filter(p => p[0] && p[1]).slice(0, 10);
        if (fl.length) e.addFields(fl.map(p => ({ name: p[0].slice(0, 256), value: p[1].slice(0, 1024), inline: /^inline$/i.test(p[2] || '') })));
        if (b.stamp) e.setTimestamp();
        if (!title && !desc && !fl.length && !e.data.image) bad('Add a title, description, field or image first.');
        const m = await ch.send({ content: str(b.content, 2000) || undefined, embeds: [e], allowedMentions: mentions(x) });
        audit(x, `sent an embed in ${ch}`);
        return [`Embed sent to #${ch.name}.`, m.url];
      } },
    { id: 'say', page: 'send', n: 'Send a message', d: 'Plain text from the bot. Pings only work if you are allowed to ping.', btn: 'Send message', f: [
      CH, { k: 'text', t: 'area', l: 'Message', max: 2000, rows: 4 }],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'SendMessages']), t = str(b.text, 2000); if (!t) bad('Write a message first.');
        const m = await ch.send({ content: t, allowedMentions: mentions(x) }); audit(x, `sent a message in ${ch}`); return [`Message sent to #${ch.name}.`, m.url]; } },
    { id: 'announce', page: 'send', n: 'Announcement', d: 'A styled announcement embed with your name on it.', btn: 'Post announcement', f: [
      CH, { k: 'text', t: 'area', l: 'Announcement', max: 4000, rows: 4 }],
      run: async (x, b) => { const ch = chan(x, b.channel), t = str(b.text, 4000); if (!t) bad('Write the announcement first.');
        const m = await ch.send({ embeds: [emb(x.c, t, '📢 Announcement').setAuthor({ name: x.actor.user.username, iconURL: x.actor.displayAvatarURL() }).setTimestamp()], allowedMentions: mentions(x) });
        audit(x, `posted an announcement in ${ch}`); return [`Announcement posted in #${ch.name}.`, m.url]; } },
    { id: 'poll', page: 'send', n: 'Poll', d: 'Thumbs up / thumbs down poll.', btn: 'Start poll', f: [
      CH, { k: 'question', t: 'text', l: 'Question', max: 300 }],
      run: async (x, b) => { const ch = chan(x, b.channel, [...SEND, 'AddReactions']), q = str(b.question, 300); if (!q) bad('Write a question.');
        const m = await ch.send({ embeds: [emb(x.c, q, '📊 Poll').setAuthor({ name: x.actor.user.username, iconURL: x.actor.displayAvatarURL() })] });
        await m.react('👍'); await m.react('👎'); audit(x, `started a poll in ${ch}`); return [`Poll started in #${ch.name}.`, m.url]; } },
    { id: 'wyr', page: 'send', n: 'Would you rather', d: 'Posts a random would-you-rather with vote reactions.', btn: 'Post one', f: [CH],
      run: async (x, b) => { const ch = chan(x, b.channel, [...SEND, 'AddReactions']), [p, q] = pick(WYR);
        const m = await ch.send({ embeds: [emb(x.c, `🅰️ **${p}**\n\n🅱️ **${q}**`, '🤔 Would you rather…')] }); await m.react('🅰️'); await m.react('🅱️'); return [`Posted in #${ch.name}.`, m.url]; } },
    { id: 'sticky', page: 'send', n: 'Sticky message', d: 'A note that stays at the bottom of a channel. Leave the text empty to remove it.', btn: 'Save sticky', f: [
      CH, { k: 'text', t: 'area', l: 'Sticky text', max: 1500, rows: 3 }],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageMessages']), t = str(b.text, 1500), s = { ...cfg(x.g.id).stickies };
        if (t) s[ch.id] = t; else delete s[ch.id]; setCfg(x.g.id, { stickies: s });
        audit(x, `${t ? 'set' : 'removed'} the sticky in ${ch}`); return t ? `Sticky set in #${ch.name}. It reposts after the next message.` : `Sticky removed from #${ch.name}.`; } },

    // ---------- members ----------
    { id: 'kick', page: 'members', n: 'Kick', d: 'Remove a member. They can rejoin.', btn: 'Kick member', danger: 1, confirm: 'Kick this member?', perm: P.Flags.KickMembers, f: [MEM, REASON],
      run: async (x, b) => { const t = await member(x, b.member); above(x, t); if (!t.kickable) bad('I cannot kick that member (check my role position).');
        const r = str(b.reason, 300) || 'No reason'; await t.kick(why(x, r)); audit(x, `kicked **${t.user.username}**\nReason: ${r}`); return `Kicked ${t.user.username}.`; } },
    { id: 'ban', page: 'members', n: 'Ban', d: 'Ban a member, or paste the ID of someone who already left.', btn: 'Ban', danger: 1, confirm: 'Ban this user?', perm: P.Flags.BanMembers, f: [
      MEM, REASON, { k: 'days', t: 'num', l: 'Delete message history (days)', min: 0, max: 7, def: 0 }],
      run: async (x, b) => { const id = sid(b.member), t = await x.g.members.fetch(id).catch(() => null);
        if (t) { above(x, t); if (!t.bannable) bad('I cannot ban that member (check my role position).'); } else if (id === x.actor.id || id === x.g.ownerId) bad('You cannot ban that user.');
        const r = str(b.reason, 300) || 'No reason'; await x.g.members.ban(id, { reason: why(x, r), deleteMessageSeconds: num(b.days, 0, 7, 0) * 86400 });
        audit(x, `banned <@${id}>\nReason: ${r}`); return `Banned ${t ? t.user.username : id}.`; } },
    { id: 'softban', page: 'members', n: 'Softban', d: 'Ban and instantly unban to wipe 7 days of their messages.', btn: 'Softban', danger: 1, confirm: 'Softban this member?', perm: P.Flags.BanMembers, f: [MEM, REASON],
      run: async (x, b) => { const t = await member(x, b.member); above(x, t); if (!t.bannable) bad('I cannot ban that member (check my role position).');
        const r = str(b.reason, 300) || 'No reason'; await t.ban({ reason: why(x, `softban: ${r}`), deleteMessageSeconds: 604800 }); await x.g.members.unban(t.id, 'softban').catch(() => {});
        audit(x, `softbanned **${t.user.username}**\nReason: ${r}`); return `Softbanned ${t.user.username}.`; } },
    { id: 'hardban', page: 'members', n: 'Hardban', d: 'A ban that sticks: if someone unbans them, they are banned again when they rejoin.', btn: 'Hardban', danger: 1, confirm: 'Hardban this user?', perm: P.Flags.BanMembers, f: [MEM, REASON],
      run: async (x, b) => { const id = sid(b.member); if (id === x.actor.id || id === x.g.ownerId) bad('You cannot ban that user.');
        const t = await x.g.members.fetch(id).catch(() => null); if (t) { above(x, t); if (!t.bannable) bad('I cannot ban that member (check my role position).'); }
        await x.g.members.ban(id, { reason: why(x, 'hardban') }); setCfg(x.g.id, { hardbans: [...new Set([...cfg(x.g.id).hardbans, id])] });
        audit(x, `hardbanned <@${id}>`); return `Hardbanned ${t ? t.user.username : id}.`; } },
    { id: 'unban', page: 'members', n: 'Unban', d: 'Lift a ban and remove it from the hardban list.', btn: 'Unban', perm: P.Flags.BanMembers, f: [
      { k: 'member', t: 'text', l: 'User ID', max: 20, h: 'Right click the user in Server Settings > Bans to copy the ID.' }],
      run: async (x, b) => { const id = sid(b.member); setCfg(x.g.id, { hardbans: cfg(x.g.id).hardbans.filter(v => v !== id) });
        await x.g.members.unban(id, why(x, 'unban')).catch(() => bad('That user is not banned.')); audit(x, `unbanned <@${id}>`); return `Unbanned ${id}.`; } },
    { id: 'timeout', page: 'members', n: 'Timeout', d: 'Mute a member for a while.', btn: 'Timeout', perm: P.Flags.ModerateMembers, f: [
      MEM, { k: 'minutes', t: 'num', l: 'Minutes', min: 1, max: 40320, def: 10, h: 'Up to 28 days (40320).' }, REASON],
      run: async (x, b) => { const t = await member(x, b.member); above(x, t); if (!t.moderatable) bad('I cannot timeout that member.');
        const m = num(b.minutes, 1, 40320, 10); await t.timeout(m * 60000, why(x, str(b.reason, 300) || 'No reason')); audit(x, `timed out ${t} for ${m} min`); return `Timed out ${t.user.username} for ${m} min.`; } },
    { id: 'untimeout', page: 'members', n: 'Remove timeout', d: 'End a timeout early.', btn: 'Remove timeout', perm: P.Flags.ModerateMembers, f: [MEM],
      run: async (x, b) => { const t = await member(x, b.member); if (!t.moderatable) bad('I cannot manage that member.'); await t.timeout(null); audit(x, `removed the timeout of ${t}`); return `Removed the timeout from ${t.user.username}.`; } },
    { id: 'warn', page: 'members', n: 'Warn', d: 'Adds a warning to their record.', btn: 'Warn', perm: P.Flags.ModerateMembers, f: [MEM, { k: 'reason', t: 'text', l: 'Reason', max: 300 }],
      run: async (x, b) => { const t = await member(x, b.member); above(x, t); const r = str(b.reason, 300) || 'No reason', w = { ...cfg(x.g.id).warns };
        w[t.id] = [...(w[t.id] || []), { r, at: Date.now() }]; setCfg(x.g.id, { warns: w }); audit(x, `warned ${t} (warning #${w[t.id].length})\nReason: ${r}`);
        return `Warned ${t.user.username}. They now have ${w[t.id].length} warning(s).`; } },
    { id: 'warnings', page: 'members', n: 'View warnings', d: 'See a member\'s warning record.', btn: 'Show warnings', perm: P.Flags.ModerateMembers, f: [MEM],
      run: async (x, b) => { const id = sid(b.member), l = cfg(x.g.id).warns[id] || [];
        return l.length ? `Warnings for <@${id}>`.replace(/<@(\d+)>/, (_, i) => x.g.members.cache.get(i)?.user.username || i) + ':\n' + l.map((w, i) => `${i + 1}. ${w.r} (${new Date(w.at).toLocaleDateString('en-GB')})`).join('\n').slice(0, 1500) : 'No warnings. Clean record.'; } },
    { id: 'clearwarns', page: 'members', n: 'Clear warnings', d: 'Wipe a member\'s whole warning record.', btn: 'Clear warnings', confirm: 'Clear all warnings of this member?', perm: P.Flags.ModerateMembers, f: [MEM],
      run: async (x, b) => { const id = sid(b.member), w = { ...cfg(x.g.id).warns }; delete w[id]; setCfg(x.g.id, { warns: w }); audit(x, `cleared the warnings of <@${id}>`); return 'Warnings cleared.'; } },
    { id: 'nick', page: 'members', n: 'Change nickname', d: 'Leave the name empty to reset it.', btn: 'Update nickname', perm: P.Flags.ManageNicknames, f: [MEM, { k: 'nick', t: 'text', l: 'New nickname', max: 32 }],
      run: async (x, b) => { const t = await member(x, b.member); above(x, t); if (!t.manageable) bad('I cannot change that nickname.');
        await t.setNickname(str(b.nick, 32) || null, why(x, 'nickname')); audit(x, `changed the nickname of ${t}`); return 'Nickname updated.'; } },
    { id: 'role', page: 'members', n: 'Give or remove a role', d: 'Only roles below your highest role.', btn: 'Update role', perm: P.Flags.ManageRoles, f: [
      MEM, { k: 'role', t: 'role', l: 'Role' }, modes('mode', 'Action', [['add', 'Give the role'], ['remove', 'Remove the role']])],
      run: async (x, b) => { const t = await member(x, b.member), r = roleOf(x, b.role), add = b.mode !== 'remove';
        if (r.managed || !r.editable) bad('I cannot manage that role (it is above my role, or belongs to an integration).');
        await t.roles[add ? 'add' : 'remove'](r, why(x, 'role')); audit(x, `${add ? 'gave' : 'removed'} ${r.name} ${add ? 'to' : 'from'} ${t}`);
        return `${add ? 'Gave' : 'Removed'} ${r.name} ${add ? 'to' : 'from'} ${t.user.username}.`; } },

    // ---------- channels ----------
    { id: 'purge', page: 'channels', n: 'Purge messages', d: 'Bulk delete recent messages (older than 14 days cannot be deleted). Optionally only from one member.', btn: 'Delete messages', danger: 1, confirm: 'Delete these messages?', f: [
      CH, { k: 'amount', t: 'num', l: 'How many', min: 1, max: 100, def: 10 }, { k: 'member', t: 'member', l: 'Only from this member (optional)' }],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageMessages', 'ReadMessageHistory']), n = num(b.amount, 1, 100, 10); let d;
        if (str(b.member, 30)) { const id = sid(b.member), ms = await ch.messages.fetch({ limit: 100 });
          d = await ch.bulkDelete([...ms.filter(m => m.author.id === id && Date.now() - m.createdTimestamp < 13 * 864e5).values()].slice(0, n), true); }
        else d = await ch.bulkDelete(n, true);
        audit(x, `purged ${d.size} messages in ${ch}`); return `Deleted ${d.size} message(s) in #${ch.name}.`; } },
    { id: 'botclear', page: 'channels', n: 'Clear bot messages', d: 'Delete the recent messages sent by bots.', btn: 'Clear bot messages', f: [CH],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageMessages', 'ReadMessageHistory']), ms = await ch.messages.fetch({ limit: 100 });
        const d = await ch.bulkDelete(ms.filter(m => m.author.bot && Date.now() - m.createdTimestamp < 13 * 864e5), true); audit(x, `cleared bot messages in ${ch}`); return `Deleted ${d.size} bot message(s).`; } },
    { id: 'slowmode', page: 'channels', n: 'Slowmode', d: '0 turns it off.', btn: 'Set slowmode', f: [CH, { k: 'seconds', t: 'num', l: 'Seconds', min: 0, max: 21600, def: 0 }],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageChannels']), s = num(b.seconds, 0, 21600, 0);
        await ch.setRateLimitPerUser(s, why(x, 'slowmode')); audit(x, `set slowmode in ${ch} to ${s}s`); return s ? `Slowmode in #${ch.name} is now ${s}s.` : `Slowmode off in #${ch.name}.`; } },
    { id: 'chanstate', page: 'channels', n: 'Lock, hide or reopen', d: 'Change what everyone can do in a channel.', btn: 'Apply', f: [
      CH, modes('mode', 'Action', [['lock', 'Lock (nobody can chat)'], ['unlock', 'Unlock'], ['hide', 'Hide from everyone'], ['unhide', 'Make visible again']])],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageChannels']), O = { lock: { SendMessages: false }, unlock: { SendMessages: null }, hide: { ViewChannel: false }, unhide: { ViewChannel: null } }[b.mode];
        if (!O) bad('Pick an action.'); await ch.permissionOverwrites.edit(x.g.id, O, { reason: why(x, b.mode) }); audit(x, `used ${b.mode} on ${ch}`); return `Done: ${b.mode} #${ch.name}.`; } },
    { id: 'topic', page: 'channels', n: 'Channel topic', d: 'Set the topic shown at the top of a channel.', btn: 'Set topic', f: [CH, { k: 'text', t: 'text', l: 'Topic', max: 1024 }],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageChannels']); await ch.setTopic(str(b.text, 1024) || null, why(x, 'topic')); return `Topic updated in #${ch.name}.`; } },
    { id: 'rename', page: 'channels', n: 'Rename channel', d: 'Spaces become dashes.', btn: 'Rename', f: [CH, { k: 'name', t: 'text', l: 'New name', max: 100 }],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageChannels']), n = str(b.name, 100).replace(/\s+/g, '-').toLowerCase(); if (!n) bad('Type a name.');
        await ch.setName(n, why(x, 'rename')); audit(x, `renamed a channel to ${n}`); return `Renamed to #${n}.`; } },
    { id: 'nuke', page: 'channels', n: 'Nuke channel', d: 'Clones the channel and deletes the old one. Wipes every message.', btn: 'Nuke channel', danger: 1, confirm: 'This wipes ALL messages in the channel. Continue?', f: [
      CH, { k: 'confirm', t: 'tog', l: 'I understand all messages will be lost' }],
      run: async (x, b) => { const ch = chan(x, b.channel, ['ViewChannel', 'ManageChannels']); if (!b.confirm) bad('Tick the confirmation box first.');
        const n = await ch.clone({ position: ch.position }).catch(() => null); if (!n) bad('I could not clone that channel.'); await ch.delete().catch(() => {});
        n.send({ embeds: [emb(x.c, `💥 Channel nuked by ${x.actor}.`)] }).catch(() => {}); audit(x, `nuked #${ch.name}`); return [`Nuked #${ch.name}.`, n.url]; } },

    // ---------- panels ----------
    { id: 'ticketpanel', page: 'panels', n: 'Ticket panel', d: 'A button that opens a private support channel. Set the support role in Ticketing first.', btn: 'Post ticket panel', f: [
      CH, { k: 'title', t: 'text', l: 'Title', def: '🎫 Support', max: 200 }, { k: 'text', t: 'area', l: 'Text', def: 'Need help? Press the button below to open a **private** ticket with our staff.', max: 2000 }],
      run: async (x, b) => { const ch = chan(x, b.channel), m = await ch.send({ embeds: [emb(x.c, str(b.text, 2000) || 'Press the button to open a ticket.', str(b.title, 200) || '🎫 Support')], components: [btn('tk_open', 'Open a ticket', '🎫')] });
        audit(x, `posted a ticket panel in ${ch}`); return [`Ticket panel posted in #${ch.name}.`, m.url]; } },
    { id: 'verifypanel', page: 'panels', n: 'Verify panel', d: 'A button that gives the verify role. Set the role in Verify System first.', btn: 'Post verify panel', f: [
      CH, { k: 'title', t: 'text', l: 'Title', def: '✅ Verification', max: 200 }, { k: 'text', t: 'area', l: 'Text', def: 'Press the button below to verify and unlock the server.', max: 2000 }],
      run: async (x, b) => { if (!x.c.verifyRole) bad('Pick a verify role in the Verify System page first.'); const ch = chan(x, b.channel);
        const m = await ch.send({ embeds: [emb(x.c, str(b.text, 2000) || 'Press the button to verify.', str(b.title, 200) || '✅ Verification')], components: [btn('verify', 'Verify', '✅')] });
        audit(x, `posted a verify panel in ${ch}`); return [`Verify panel posted in #${ch.name}.`, m.url]; } },
    { id: 'buttonrole', page: 'panels', n: 'Button role', d: 'Members tap a button to get or drop a role. Staff roles are blocked for safety.', btn: 'Post button role', perm: P.Flags.ManageRoles, f: [
      CH, { k: 'role', t: 'role', l: 'Role' }, { k: 'label', t: 'text', l: 'Button label', max: 80, h: 'Empty = the role name.' }, { k: 'text', t: 'text', l: 'Message', max: 300, h: 'Empty = a default message.' }],
      run: async (x, b) => { const ch = chan(x, b.channel), r = roleOf(x, b.role);
        if (r.managed || r.permissions.any([P.Flags.Administrator, P.Flags.ManageGuild, P.Flags.ManageRoles, P.Flags.ManageChannels, P.Flags.BanMembers, P.Flags.KickMembers])) bad('That role has staff permissions, so a button cannot hand it out.');
        const m = await ch.send({ embeds: [emb(x.c, str(b.text, 300) || `Press the button to get or remove ${r}.`, '🎭 Roles')], components: [btn('br:' + r.id, str(b.label, 80) || r.name, '🎭', 2)] });
        audit(x, `posted a button role for ${r.name} in ${ch}`); return [`Button role posted in #${ch.name}.`, m.url]; } },

    // ---------- giveaways ----------
    { id: 'gstart', page: 'giveaways', n: 'Start a giveaway', d: 'Members enter with a button. The bot draws winners automatically.', btn: 'Start giveaway', f: [
      CH, { k: 'prize', t: 'text', l: 'Prize', max: 200 }, { k: 'winners', t: 'num', l: 'Winners', min: 1, max: 20, def: 1 },
      { k: 'amount', t: 'num', l: 'Lasts', min: 1, max: 999, def: 1 }, modes('unit', 'Time unit', [['h', 'Hours'], ['m', 'Minutes'], ['d', 'Days']])],
      run: async (x, b) => { const ch = chan(x, b.channel), amt = num(b.amount, 1, 999, 0), mult = { m: 6e4, h: 36e5, d: 864e5 }[b.unit], w = num(b.winners, 1, 20, 0), prize = str(b.prize, 200);
        if (!amt || !mult || !w || !prize) bad('Fill in the prize, winners and duration.');
        const end = Date.now() + Math.min(amt * mult, 14 * 864e5);
        const m = await ch.send({ embeds: [emb(x.c, `Press the button to enter!\n\n⏰ Ends ${ts(end)}\n🏆 Winners: **${w}**\n👤 Hosted by ${x.actor}`, `🎉 ${prize}`)], components: [btn('gw', 'Enter', '🎉')] });
        setCfg(x.g.id, { giveaways: { ...cfg(x.g.id).giveaways, [m.id]: { ch: ch.id, end, w, prize, entries: [], done: false } } }); schedGw(x.g.id, m.id);
        audit(x, `started a giveaway for **${prize}** in ${ch}`); return [`Giveaway started in #${ch.name}.`, m.url]; } },
    { id: 'gend', page: 'giveaways', n: 'End a giveaway now', d: 'Draws the winners right away.', btn: 'End giveaway', f: [{ k: 'giveaway', t: 'gw', mode: 'active', l: 'Active giveaway' }],
      run: async (x, b) => { if (!(await endGw(x.g.id, str(b.giveaway, 30)))) bad('That giveaway is not active.'); audit(x, 'ended a giveaway'); return 'Giveaway ended.'; } },
    { id: 'greroll', page: 'giveaways', n: 'Reroll winners', d: 'Pick new winners for a finished giveaway.', btn: 'Reroll', f: [{ k: 'giveaway', t: 'gw', mode: 'ended', l: 'Finished giveaway' }],
      run: async (x, b) => { if (!(await endGw(x.g.id, str(b.giveaway, 30), true))) bad('That giveaway has not ended yet.'); audit(x, 'rerolled a giveaway'); return 'Rerolled.'; } },

    // ---------- economy ----------
    { id: 'eco', page: 'economy', n: 'Adjust a wallet', d: 'Give, take or set coins for a member.', btn: 'Update wallet', f: [
      MEM, modes('mode', 'Action', [['give', 'Give coins'], ['take', 'Take coins'], ['set', 'Set wallet to']]), { k: 'amount', t: 'num', l: 'Amount', min: 0, max: 1000000000, def: 100 }],
      run: async (x, b) => { const t = await member(x, b.member); if (t.user.bot) bad('Bots have no wallet.'); const n = num(b.amount, 0, 1e9, NaN); if (Number.isNaN(n)) bad('Type an amount.');
        const g = x.g.id, before = bal(g, t.id); addBal(g, t.id, b.mode === 'take' ? -n : b.mode === 'set' ? n - before : n);
        audit(x, `${b.mode === 'set' ? 'set' : b.mode === 'take' ? 'took coins from' : 'gave coins to'} ${t} (${n})`); return `${t.user.username}'s wallet: ${before} → ${bal(g, t.id)} ${cfg(g).ecoSymbol}`; } },
    { id: 'xp', page: 'economy', n: 'Adjust XP or level', d: 'Add XP, set XP, or jump straight to a level.', btn: 'Update XP', f: [
      MEM, modes('mode', 'Action', [['add', 'Add XP'], ['set', 'Set XP to'], ['level', 'Set level to']]), { k: 'amount', t: 'num', l: 'Amount', min: 0, max: 100000000, def: 100 }],
      run: async (x, b) => { const t = await member(x, b.member); if (t.user.bot) bad('Bots do not earn XP.'); const n = num(b.amount, 0, 1e8, NaN); if (Number.isNaN(n)) bad('Type an amount.');
        const k = `${x.g.id}:${t.id}`, cur = db.xp[k] || 0; db.xp[k] = Math.max(0, b.mode === 'add' ? cur + n : b.mode === 'level' ? 100 * Math.min(n, 1000) ** 2 : n); saveXp(k);
        audit(x, `changed the XP of ${t}`); return `${t.user.username}: ${cur} → ${db.xp[k]} XP (level ${Math.floor(0.1 * Math.sqrt(db.xp[k]))}).`; } },
  ];

  const PAGES = [
    { id: 'send', n: 'Send & Embeds', i: 'send', d: 'Build embeds, post messages, polls and stickies.' },
    { id: 'members', n: 'Member Actions', i: 'users', d: 'Kick, ban, timeout, warn, nicknames and roles.' },
    { id: 'channels', n: 'Channel Tools', i: 'tool', d: 'Purge, lock, slowmode, topics and renames.' },
    { id: 'panels', n: 'Panels', i: 'ticket', d: 'Post ticket, verify and button-role panels.' },
    { id: 'giveaways', n: 'Giveaway Control', i: 'gift', d: 'Start, end and reroll giveaways.' },
    { id: 'economy', n: 'Economy & XP', i: 'coins', d: 'Adjust wallets, XP and levels.' },
  ];

  // the person using the dashboard must still be a manager of the server right now
  // who may open the dashboard (checked live on every request, so changes apply instantly):
  //  manage  = Manage Server (default) | admin = Administrators | trusted = owner + trusted users/role
  // the server owner always has access
  const access = async (g, uid) => {
    const m = await g.members.fetch(uid).catch(() => null); if (!m) return null;
    if (g.ownerId === uid) return m;
    const c = cfg(g.id);
    if (c.dashMode === 'trusted') return (c.dashTrusted.includes(uid) || (c.dashRole && m.roles.cache.has(c.dashRole))) ? m : null;
    return m.permissions.has(c.dashMode === 'admin' ? P.Flags.Administrator : P.Flags.ManageGuild) ? m : null;
  };
  const context = async (g, uid) => {
    const actor = await access(g, uid);
    if (!actor) bad('You do not have dashboard access to this server.');
    return { g, actor, c: cfg(g.id) };
  };
  const exec = async (id, x, b) => {
    const a = ACTIONS.find(v => v.id === id); if (!a) bad('Unknown action.');
    if (a.perm && !x.actor.permissions.has(a.perm)) bad(`You need the ${permName(a.perm)} permission for this.`);
    return a.run(x, b);
  };

  // ---------- generic command runner: any chat command, run from the dashboard ----------
  // The dashboard builds the arguments from form fields, we turn them into a fake "message" and call
  // the very same command code the chat uses. Output is posted in the channel the person picked.
  // The person's own Discord permissions and role hierarchy are checked exactly like in chat.
  const NORUN = {
    purge: ['Use Channel Tools: Purge messages', 'channels#purge'],
    pin: ['Needs a replied message, use it in Discord', ''],
    unpin: ['Needs a replied message, use it in Discord', ''],
  };
  const compose = b => {
    const parts = [];
    const keys = Object.keys(b).filter(k => /^[mrcst]\d+$/.test(k)).sort((p, q) => p.slice(1) - q.slice(1));
    for (const k of keys) {
      const v = str(b[k], 1500), t = k[0];
      if (!v) { if (b['q' + k.slice(1)]) bad('Fill in every required field.'); continue; }
      if (t === 'm') parts.push(/^\d{17,20}$/.test(v) ? `<@${v}>` : bad('Pick a member, or paste a valid user ID.'));
      else if (t === 'r') parts.push(/^\d{17,20}$/.test(v) ? `<@&${v}>` : bad('Pick a role.'));
      else if (t === 'c') parts.push(/^\d{17,20}$/.test(v) ? `<#${v}>` : bad('Pick a channel.'));
      else parts.push(v);
    }
    return parts.join(' ');
  };
  const runCommand = async (x, key, b) => {
    key = String(key || '').toLowerCase();
    if (!Object.hasOwn(commands, key)) bad('Unknown command.');
    if (Object.hasOwn(NORUN, key)) bad(NORUN[key][0] + '.');
    const cmd = commands[key];
    if (cmd.perm && !x.actor.permissions.has(cmd.perm)) bad(`You need the ${permName(cmd.perm)} permission for this.`);
    const ch = chan(x, b.channel);
    const raw = compose(b), content = `${x.c.prefix}${key} ${raw}`.trim();
    const grab = re => [...new Set([...content.matchAll(re)].map(m => m[1]))].slice(0, 10);
    const users = new Collection(), members = new Collection(), roles = new Collection(), channels = new Collection();
    for (const id of grab(/<@!?(\d{17,20})>/g)) {
      const mem = await x.g.members.fetch(id).catch(() => null);
      if (mem) { members.set(id, mem); users.set(id, mem.user); continue; }
      const u = await x.g.client.users.fetch(id).catch(() => null); if (u) users.set(id, u);
    }
    for (const id of grab(/<@&(\d{17,20})>/g)) { const r = x.g.roles.cache.get(id); if (r) roles.set(id, r); }
    for (const id of grab(/<#(\d{17,20})>/g)) { const c = x.g.channels.cache.get(id); if (c) channels.set(id, c); }
    if (cmd.hier) {
      const tm = members.first();
      if (tm && x.g.ownerId !== x.actor.id && tm.roles.highest.position >= x.actor.roles.highest.position) bad('You cannot act on someone with an equal or higher role.');
    }
    const shim = { id: '0', guild: x.g, guildId: x.g.id, channel: ch, channelId: ch.id, author: x.actor.user, member: x.actor, content,
      createdTimestamp: Date.now(), reference: null, mentions: { users, members, roles, channels }, reply: o => ch.send(o), delete: async () => {} };
    try { await cmd.run(shim, raw.split(/\s+/).filter(Boolean), x.c); }
    catch (e) { console.error(e); bad('Discord refused that. Check my permissions in that channel and my role position.'); }
    audit(x, `ran \`${x.c.prefix}${key}\` in ${ch}`);
    return `Ran ${x.c.prefix}${key} in #${ch.name}. The result was posted there.`;
  };

  return { PAGES, ACTIONS, access, context, exec, runCommand, NORUN, Fail };
};

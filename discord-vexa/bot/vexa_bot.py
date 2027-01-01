#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
VexaBot : les automatisations du serveur Vexa Agency.

    DISCORD_TOKEN=... python3 vexa_bot.py

Le bot doit tourner en permanence (ordinateur allumé ou hébergeur).
Dans le portail développeur Discord > Bot, activer « Message Content Intent » et « Server Members Intent ».

Première fois : taper  !setup  sur le serveur (réservé au 👑 Boss) pour créer les salons qui manquent
et poster les messages d'explication. On peut le relancer, il ne recrée pas ce qui existe déjà.

Commandes des chatters :
  !ci / !co           pointer au début / à la fin du shift (#clock-in-out), rapport de fin de shift
  !break / !back      pause de 12 min (#break), rappel si la pause dépasse
  !mma <texte>        déclarer un mass message (#mass-message-requests)
  !farm <Fan> $<montant>   déclarer une grosse vente (#farm-log)
  !custom             déclarer un custom payé (#custom-requests)
  !ticket             ouvrir un ticket privé avec le management
  !mypay              heures, shifts et ventes de la période de paie (en message privé)
  !shifts             horaires des shifts dans le fuseau de chacun
Automatique : suivi du partage d'écran dans les salons vocaux (#manager-private),
bouton « I accept the rules » dans #rules (donne le rôle Trainee).
"""
import asyncio
import os
import re
import sqlite3
import sys
import time
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import discord
from discord.ext import commands, tasks

# ───────────────────────── réglages ─────────────────────────
TOKEN = os.environ.get("DISCORD_TOKEN", "")
DB = os.environ.get("VEXA_DB", os.path.join(os.path.dirname(os.path.abspath(__file__)), "vexa_bot.db"))
OR = 0xC9A86A

PAUSE_MIN = int(os.environ.get("PAUSE_MIN", "12"))
FARM_MIN = float(os.environ.get("FARM_MIN", "300"))          # une « farm » = 300 $ ou plus d'un fan en un shift
SEUIL_PARTAGE_H = 2                                          # sessions de partage d'écran « longues »
FUSEAU_SHIFTS = os.environ.get("FUSEAU_SHIFTS", "Europe/Paris")
SHIFTS = [("🌙 Night shift", 22, 6), ("🌅 Morning shift", 6, 14), ("☀️ Afternoon shift", 14, 22)]
PAIE_DEBUT = os.environ.get("PAIE_DEBUT", "2027-01-04")      # un lundi : la paie tombe toutes les 2 semaines
PAIE_POURCENT = float(os.environ.get("PAIE_POURCENT", "0"))  # % des ventes reversé au chatter (0 = non affiché)
PAIE_HEURE = float(os.environ.get("PAIE_HEURE", "0"))        # $ par heure (0 = non affiché)

ROLE_BOSS, ROLE_MGMT, ROLE_CHATTER, ROLE_TRAINEE = "👑 Boss", "Management", "Chatter", "Trainee"

# noms des salons
C_RULES, C_GENERAL = "rules", "general"
C_CLOCK, C_BREAK, C_HANDOVER, C_PAY, C_SCHEDULE = "clock-in-out", "break", "shift-handover", "my-pay", "schedule"
C_MMA, C_SCRIPTS, C_ISSUES, C_FARM, C_CUSTOM, C_TICKETS = (
    "mass-message-requests", "scripts-and-ppv", "issues", "farm-log", "custom-requests", "tickets")
C_SHADOW_NOTES, C_MANAGER = "shadowing-notes", "manager-private"


# ───────────────────────── base de données ─────────────────────────
def db():
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    return c


def init_db():
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS pointages (id INTEGER PRIMARY KEY, user INTEGER, debut REAL, fin REAL);
        CREATE TABLE IF NOT EXISTS pauses (id INTEGER PRIMARY KEY, user INTEGER, canal INTEGER, debut REAL,
                                           fin REAL, rappel INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS rapports (id INTEGER PRIMARY KEY, user INTEGER, quand REAL, createurs TEXT,
                                             ventes REAL, hot TEXT, en_cours TEXT, problemes TEXT);
        CREATE TABLE IF NOT EXISTS partages (id INTEGER PRIMARY KEY, user INTEGER, canal TEXT, debut REAL, fin REAL);
        CREATE TABLE IF NOT EXISTS farms (id INTEGER PRIMARY KEY, user INTEGER, quand REAL, fan TEXT, montant REAL);
        CREATE TABLE IF NOT EXISTS customs (id INTEGER PRIMARY KEY, user INTEGER, quand REAL, compte TEXT, fan TEXT,
                                            montant REAL, date_paiement TEXT, description TEXT);
        CREATE TABLE IF NOT EXISTS mma (id INTEGER PRIMARY KEY, user INTEGER, quand REAL, texte TEXT);
        """)


def montant(txt):
    m = re.search(r"\d+(?:[.,]\d{1,2})?", (txt or "").replace(" ", ""))
    return float(m.group(0).replace(",", ".")) if m else None


def duree(sec):
    h, m = divmod(int(sec // 60), 60)
    return f"{h}h{m:02d}" if h else f"{m} min"


def periode_paie(maintenant=None):
    maintenant = maintenant or datetime.now(timezone.utc)
    d0 = datetime.fromisoformat(PAIE_DEBUT).replace(tzinfo=ZoneInfo(FUSEAU_SHIFTS))
    n = (maintenant - d0) // timedelta(days=14)
    debut = d0 + n * timedelta(days=14)
    return debut, debut + timedelta(days=14)


def est_staff(m: discord.Member):
    return m.guild_permissions.administrator or any(r.name in (ROLE_BOSS, ROLE_MGMT) for r in m.roles)


def salon(guild, nom):
    return discord.utils.get(guild.text_channels, name=nom)


def emb(titre=None, texte=None):
    return discord.Embed(title=titre, description=texte, color=OR)


# ───────────────────────── bot ─────────────────────────
intents = discord.Intents.default()
intents.message_content = True
intents.members = True
intents.voice_states = True
bot = commands.Bot(command_prefix="!", intents=intents, help_command=None, case_insensitive=True)


def dans(*noms):
    """La commande ne marche que dans ces salons (le staff peut partout)."""
    async def pred(ctx):
        if ctx.guild is None:
            return False
        if ctx.channel.name in noms or est_staff(ctx.author):
            return True
        liens = ", ".join(f"#{n}" for n in noms)
        await ctx.reply(f"Use this command in {liens}.", delete_after=15)
        return False
    return commands.check(pred)


# ── règles ──
class VueRegles(discord.ui.View):
    def __init__(self):
        super().__init__(timeout=None)

    @discord.ui.button(label="I accept the rules", style=discord.ButtonStyle.success, custom_id="vexa:regles")
    async def accepter(self, inter: discord.Interaction, _):
        role = discord.utils.get(inter.guild.roles, name=ROLE_TRAINEE)
        if role is None:
            return await inter.response.send_message("Trainee role missing. Tell management.", ephemeral=True)
        if role in inter.user.roles or discord.utils.get(inter.user.roles, name=ROLE_CHATTER):
            return await inter.response.send_message("You already accepted the rules ✅", ephemeral=True)
        await inter.user.add_roles(role, reason="Accepted the rules")
        doc = salon(inter.guild, "training-doc")
        suite = f" Start with {doc.mention}." if doc else ""
        await inter.response.send_message(f"Welcome to Vexa ✅ The Training section is now open.{suite}", ephemeral=True)


# ── rapport de fin de shift ──
class ModalRapport(discord.ui.Modal, title="End of shift report"):
    createurs = discord.ui.TextInput(label="Creator(s) you worked on", max_length=200)
    ventes = discord.ui.TextInput(label="Sales this shift ($)", placeholder="e.g. 245.50", max_length=20)
    hot = discord.ui.TextInput(label="Hot fans (who, on which creator, why)", style=discord.TextStyle.paragraph,
                               required=False, max_length=1000)
    en_cours = discord.ui.TextInput(label="In progress (PPVs, customs, promises)", style=discord.TextStyle.paragraph,
                                    required=False, max_length=1000)
    problemes = discord.ui.TextInput(label="Problems", style=discord.TextStyle.paragraph, required=False,
                                     max_length=1000)

    async def on_submit(self, inter: discord.Interaction):
        v = montant(self.ventes.value) or 0.0
        with db() as c:
            c.execute("INSERT INTO rapports (user, quand, createurs, ventes, hot, en_cours, problemes) VALUES (?,?,?,?,?,?,?)",
                      (inter.user.id, time.time(), self.createurs.value, v, self.hot.value, self.en_cours.value,
                       self.problemes.value))
        texte = (f"**Creator:** {self.createurs.value}\n**Sales:** ${v:,.2f}\n"
                 f"**Hot fans:** {self.hot.value or 'none'}\n**In progress:** {self.en_cours.value or 'none'}\n"
                 f"**Problems:** {self.problemes.value or 'none'}")
        ch = salon(inter.guild, C_HANDOVER)
        if ch:
            await ch.send(f"📝 **End of shift:** {inter.user.mention}\n{texte}",
                          allowed_mentions=discord.AllowedMentions(users=False))
        await inter.response.send_message("Report sent to #shift-handover. Thanks, good rest! ✅", ephemeral=True)


class VueRapport(discord.ui.View):
    def __init__(self):
        super().__init__(timeout=None)

    @discord.ui.button(label="End of shift report", style=discord.ButtonStyle.primary, custom_id="vexa:rapport")
    async def ouvrir(self, inter: discord.Interaction, _):
        await inter.response.send_modal(ModalRapport())


# ── custom ──
class ModalCustom(discord.ui.Modal, title="Log a custom"):
    compte = discord.ui.TextInput(label="Account (creator)", max_length=100)
    fan = discord.ui.TextInput(label="Fan", max_length=100)
    prix = discord.ui.TextInput(label="Amount paid ($)", placeholder="e.g. 200", max_length=20)
    date = discord.ui.TextInput(label="Payment date", placeholder="e.g. January 3rd", max_length=50)
    description = discord.ui.TextInput(label="Exact description", style=discord.TextStyle.paragraph, max_length=1500)

    async def on_submit(self, inter: discord.Interaction):
        v = montant(self.prix.value)
        if v is None:
            return await inter.response.send_message("The amount must be a number, e.g. 200.", ephemeral=True)
        with db() as c:
            cur = c.execute("INSERT INTO customs (user, quand, compte, fan, montant, date_paiement, description) "
                            "VALUES (?,?,?,?,?,?,?)", (inter.user.id, time.time(), self.compte.value, self.fan.value,
                                                       v, self.date.value, self.description.value))
            n = cur.lastrowid
        texte = (f"🎬 **Custom #{n}**\n**Account:** {self.compte.value}\n**Chatter:** {inter.user.mention}\n"
                 f"**Fan:** {self.fan.value}\n**Amount paid:** ${v:,.2f}\n**Payment date:** {self.date.value}\n"
                 f"**Exact description:** {self.description.value}")
        await inter.response.send_message(texte, allowed_mentions=discord.AllowedMentions(users=False))


class VueCustom(discord.ui.View):
    def __init__(self):
        super().__init__(timeout=None)

    @discord.ui.button(label="Log a custom", style=discord.ButtonStyle.primary, custom_id="vexa:custom")
    async def ouvrir(self, inter: discord.Interaction, _):
        await inter.response.send_modal(ModalCustom())


# ───────────────────────── commandes ─────────────────────────
@bot.command(name="ci")
@dans(C_CLOCK)
async def clock_in(ctx):
    with db() as c:
        ouvert = c.execute("SELECT debut FROM pointages WHERE user=? AND fin IS NULL", (ctx.author.id,)).fetchone()
        if ouvert:
            return await ctx.reply(f"You are already clocked in since <t:{int(ouvert['debut'])}:t>. Type `!co` at the end.")
        c.execute("INSERT INTO pointages (user, debut) VALUES (?,?)", (ctx.author.id, time.time()))
    await ctx.message.add_reaction("✅")


@bot.command(name="co")
@dans(C_CLOCK)
async def clock_out(ctx):
    with db() as c:
        ouvert = c.execute("SELECT id, debut FROM pointages WHERE user=? AND fin IS NULL", (ctx.author.id,)).fetchone()
        if not ouvert:
            return await ctx.reply("You are not clocked in. Type `!ci` at the start of your shift.")
        fin = time.time()
        c.execute("UPDATE pointages SET fin=? WHERE id=?", (fin, ouvert["id"]))
        c.execute("UPDATE pauses SET fin=? WHERE user=? AND fin IS NULL", (fin, ctx.author.id))
    await ctx.message.add_reaction("✅")
    h = (fin - ouvert["debut"]) / 3600
    await ctx.reply(f"Clocked out after {h:.2f} hours. Fill your end of shift report if you have not yet:",
                    view=VueRapport())


@bot.command(name="break")
@dans(C_BREAK)
async def pause(ctx):
    with db() as c:
        if not c.execute("SELECT 1 FROM pointages WHERE user=? AND fin IS NULL", (ctx.author.id,)).fetchone():
            return await ctx.reply("Clock in first with `!ci` in #clock-in-out.")
        if c.execute("SELECT 1 FROM pauses WHERE user=? AND fin IS NULL", (ctx.author.id,)).fetchone():
            return await ctx.reply("You are already on break. Type `!back` when you are back.")
        debut = time.time()
        c.execute("INSERT INTO pauses (user, canal, debut) VALUES (?,?,?)", (ctx.author.id, ctx.channel.id, debut))
    await ctx.message.add_reaction("✅")
    retour = int(debut + PAUSE_MIN * 60)
    await ctx.reply(f"Break started. You have {PAUSE_MIN} min: be back by <t:{retour}:t> and type `!back`.")


@bot.command(name="back")
@dans(C_BREAK)
async def retour(ctx):
    with db() as c:
        p = c.execute("SELECT id, debut FROM pauses WHERE user=? AND fin IS NULL", (ctx.author.id,)).fetchone()
        if not p:
            return await ctx.reply("You are not on break.")
        fin = time.time()
        c.execute("UPDATE pauses SET fin=? WHERE id=?", (fin, p["id"]))
    await ctx.message.add_reaction("✅")
    minutes = round((fin - p["debut"]) / 60)
    retard = " ⚠️ That was longer than allowed." if minutes > PAUSE_MIN else ""
    await ctx.reply(f"Welcome back. Break: {minutes} min.{retard}")


@tasks.loop(seconds=30)
async def surveiller_pauses():
    limite = time.time() - PAUSE_MIN * 60
    with db() as c:
        en_retard = c.execute("SELECT id, user, canal FROM pauses WHERE fin IS NULL AND rappel=0 AND debut<?",
                              (limite,)).fetchall()
        for p in en_retard:
            c.execute("UPDATE pauses SET rappel=1 WHERE id=?", (p["id"],))
    for p in en_retard:
        ch = bot.get_channel(p["canal"])
        if ch:
            await ch.send(f"<@{p['user']}> your {PAUSE_MIN} min break is over. Get back and type `!back`.")


@bot.command(name="mma")
@dans(C_MMA)
async def mass_message(ctx, *, texte: str = ""):
    if not texte.strip():
        return await ctx.reply("Write the mass message after the command: `!mma your message`")
    with db() as c:
        c.execute("INSERT INTO mma (user, quand, texte) VALUES (?,?,?)", (ctx.author.id, time.time(), texte))
    await ctx.message.add_reaction("✅")
    await ctx.reply("Mass message logged. You can send it.")


@bot.command(name="farm")
@dans(C_FARM)
async def farm(ctx, *, texte: str = ""):
    m = re.match(r"\s*(.+?)\s+\$?\s*(\d+(?:[.,]\d{1,2})?)\s*\$?\s*$", texte)
    if not m:
        return await ctx.reply("Format: `!farm FanName $850`")
    fan, v = m.group(1), float(m.group(2).replace(",", "."))
    if v < FARM_MIN:
        return await ctx.reply(f"A farm is ${FARM_MIN:,.0f} or more from one fan within one shift.")
    with db() as c:
        c.execute("INSERT INTO farms (user, quand, fan, montant) VALUES (?,?,?,?)", (ctx.author.id, time.time(), fan, v))
    await ctx.reply(f"🔥 Farm logged: **{fan}**, **${v:,.2f}**. Now react on your message: ✅ if the fan's notes "
                    f"and lists are updated, ❌ if they are not.")


@bot.command(name="custom")
@dans(C_CUSTOM)
async def custom(ctx):
    await ctx.reply("Only once the custom is **paid** and she does this kind of content. Click to fill it:",
                    view=VueCustom())


@bot.command(name="ticket")
async def ticket(ctx):
    ch = salon(ctx.guild, C_TICKETS)
    if ch is None:
        return await ctx.reply("The #tickets channel does not exist yet.")
    fil = await ch.create_thread(name=f"ticket-{ctx.author.display_name}"[:90], type=discord.ChannelType.private_thread,
                                 invitable=False)
    await fil.add_user(ctx.author)
    mgmt = discord.utils.get(ctx.guild.roles, name=ROLE_MGMT)
    await fil.send(f"{ctx.author.mention} explain your problem here. {mgmt.mention if mgmt else ''} will answer you.\n"
                   "Management: type `!close` when it is solved.")
    await ctx.reply(f"Ticket opened: {fil.mention}")


@bot.command(name="close")
async def fermer(ctx):
    if isinstance(ctx.channel, discord.Thread) and ctx.channel.name.startswith("ticket-") and est_staff(ctx.author):
        await ctx.send("Ticket closed ✅")
        await ctx.channel.edit(archived=True, locked=True)


@bot.command(name="mypay")
async def ma_paie(ctx):
    debut, fin = periode_paie()
    a, b = debut.timestamp(), fin.timestamp()
    with db() as c:
        pts = c.execute("SELECT debut, COALESCE(fin, ?) f FROM pointages WHERE user=? AND debut>=? AND debut<?",
                        (time.time(), ctx.author.id, a, b)).fetchall()
        ventes = c.execute("SELECT COALESCE(SUM(ventes),0) s, COUNT(*) n FROM rapports WHERE user=? AND quand>=? AND quand<?",
                           (ctx.author.id, a, b)).fetchone()
        customs = c.execute("SELECT COALESCE(SUM(montant),0) s, COUNT(*) n FROM customs WHERE user=? AND quand>=? AND quand<?",
                            (ctx.author.id, a, b)).fetchone()
    heures = sum(p["f"] - p["debut"] for p in pts) / 3600
    e = emb("💸 My pay", f"Pay period: <t:{int(a)}:D> → <t:{int(b)}:D> (paid every 2 weeks)")
    e.add_field(name="Shifts", value=str(len(pts)))
    e.add_field(name="Hours", value=f"{heures:.2f} h")
    e.add_field(name="Sales (shift reports)", value=f"${ventes['s']:,.2f}")
    e.add_field(name="Customs logged", value=f"{customs['n']} (${customs['s']:,.2f})")
    paie = ventes["s"] * PAIE_POURCENT / 100 + heures * PAIE_HEURE
    if PAIE_POURCENT or PAIE_HEURE:
        e.add_field(name="Estimated pay", value=f"**${paie:,.2f}**", inline=False)
    e.set_footer(text="Pay can be delayed depending on when the creator's OnlyFans payout comes in.")
    try:
        await ctx.author.send(embed=e)
        if ctx.guild:
            await ctx.message.add_reaction("📬")
    except discord.Forbidden:
        await ctx.reply("I can't DM you. Open your DMs: click the server name > Privacy Settings > Direct Messages, "
                        "then type `!mypay` again.")


def texte_shifts():
    tz = ZoneInfo(FUSEAU_SHIFTS)
    auj = datetime.now(tz).date()
    lignes = []
    for nom, h1, h2 in SHIFTS:
        d1 = datetime(auj.year, auj.month, auj.day, h1, tzinfo=tz)
        d2 = d1 + timedelta(hours=(h2 - h1) % 24)
        lignes.append(f"**{nom}**\n{h1:02d}:00 – {h2:02d}:00 {FUSEAU_SHIFTS.split('/')[-1].replace('_', ' ')} time\n"
                      f"<t:{int(d1.timestamp())}:t> – <t:{int(d2.timestamp())}:t> your time")
    lignes.append("\nClock in with `!ci` **15 minutes before** your shift starts.")
    lignes.append("Type `!shifts` in any channel to see these times again, converted to your time zone.")
    return "\n\n".join(lignes)


@bot.command(name="shifts")
async def shifts(ctx):
    await ctx.reply(embed=emb("🕒 Shifts", texte_shifts()))


@bot.command(name="help")
async def aide(ctx):
    await ctx.reply(embed=emb("VexaBot commands", "\n".join([
        "`!ci` / `!co` clock in / out (#clock-in-out)",
        "`!break` / `!back` 12 min break (#break)",
        "`!mma your message` log a mass message (#mass-message-requests)",
        "`!farm FanName $850` log a farm (#farm-log)",
        "`!custom` log a paid custom (#custom-requests)",
        "`!ticket` private ticket with management",
        "`!mypay` your hours and sales (DM)",
        "`!shifts` shift times in your time zone",
        "`!who` who is clocked in right now (management)"])))


@bot.command(name="who")
async def qui(ctx):
    if not est_staff(ctx.author):
        return
    with db() as c:
        rows = c.execute("SELECT user, debut FROM pointages WHERE fin IS NULL ORDER BY debut").fetchall()
        pauses = {r["user"] for r in c.execute("SELECT user FROM pauses WHERE fin IS NULL")}
    if not rows:
        return await ctx.reply("Nobody is clocked in.")
    await ctx.reply(embed=emb("Clocked in now", "\n".join(
        f"<@{r['user']}> since <t:{int(r['debut'])}:t>{' ☕ on break' if r['user'] in pauses else ''}" for r in rows)))


# ── partage d'écran ──
@bot.event
async def on_voice_state_update(member, avant, apres):
    if member.bot:
        return
    streamait = bool(avant.self_stream and avant.channel)
    stream = bool(apres.self_stream and apres.channel)
    if stream and not streamait:
        with db() as c:
            c.execute("INSERT INTO partages (user, canal, debut) VALUES (?,?,?)",
                      (member.id, apres.channel.name, time.time()))
    elif streamait and not stream:
        with db() as c:
            p = c.execute("SELECT id, canal, debut FROM partages WHERE user=? AND fin IS NULL ORDER BY id DESC",
                          (member.id,)).fetchone()
            if not p:
                return
            fin = time.time()
            c.execute("UPDATE partages SET fin=? WHERE user=? AND fin IS NULL", (fin, member.id))
            tous = c.execute("SELECT fin-debut d FROM partages WHERE user=? AND fin IS NOT NULL", (member.id,)).fetchall()
        total = sum(r["d"] for r in tous)
        longues = sum(1 for r in tous if r["d"] >= SEUIL_PARTAGE_H * 3600)
        ch = salon(member.guild, C_MANAGER)
        if ch and fin - p["debut"] >= 60:
            await ch.send(f"{p['canal']}: {member.mention} shared their screen for **{duree(fin - p['debut'])}**. "
                          f"Total: {duree(total)} over {len(tous)} sessions, {longues} of {SEUIL_PARTAGE_H} h or more.",
                          allowed_mentions=discord.AllowedMentions(users=False))


# ───────────────────────── !setup ─────────────────────────
async def poster_une_fois(ch, titre, texte, view=None):
    """Poste l'embed sauf si le bot l'a déjà posté dans ce salon."""
    async for m in ch.history(limit=50):
        if m.author == bot.user and m.embeds and m.embeds[0].title == titre:
            return m
    return await ch.send(embed=emb(titre, texte), view=view)


@bot.command(name="setup")
async def setup(ctx):
    g = ctx.guild
    if g is None or not (ctx.author.guild_permissions.administrator or ctx.author == g.owner):
        return
    await ctx.reply("Setting up the Vexa channels…")
    try:
        await installer(g)
    except discord.Forbidden:
        return await ctx.send("I am missing permissions. Give my role **Administrator** in Server Settings > Roles.")
    await ctx.send("✅ Done. Channels and messages are in place. Type `!help` to see the commands.")


async def installer(g):
    r = lambda n: discord.utils.get(g.roles, name=n)
    boss, mgmt, chatter, trainee = r(ROLE_BOSS), r(ROLE_MGMT), r(ROLE_CHATTER), r(ROLE_TRAINEE)
    if not trainee:
        trainee = await g.create_role(name=ROLE_TRAINEE, colour=discord.Colour(0x95A5A6), hoist=True)
    if not chatter:
        chatter = await g.create_role(name=ROLE_CHATTER, colour=discord.Colour(0x57F287), hoist=True)
    if not mgmt:
        mgmt = await g.create_role(name=ROLE_MGMT, colour=discord.Colour(0x5865F2), hoist=True)
    P = discord.PermissionOverwrite
    lire = dict(view_channel=True, read_message_history=True, add_reactions=True)
    staff = {mgmt: P(view_channel=True, send_messages=True, read_message_history=True, manage_messages=True,
                     manage_threads=True, attach_files=True, embed_links=True), g.me: P(view_channel=True,
             send_messages=True, embed_links=True, read_message_history=True, create_private_threads=True,
             manage_threads=True, add_reactions=True)}
    if boss:
        staff[boss] = P(view_channel=True, send_messages=True, read_message_history=True)
    cache = {g.default_role: P(view_channel=False)}

    def ow(ecrire_trainee=False, voir_trainee=False, ecrire_chatter=True):
        d = dict(cache)
        d[chatter] = P(**lire, send_messages=ecrire_chatter, attach_files=ecrire_chatter,
                       send_messages_in_threads=True)
        if voir_trainee or ecrire_trainee:
            d[trainee] = P(**lire, send_messages=ecrire_trainee, send_messages_in_threads=True)
        d.update(staff)
        return d

    async def cat(nom, overwrites):
        c = discord.utils.get(g.categories, name=nom)
        return c or await g.create_category(nom, overwrites=overwrites)

    async def txt(nom, categorie, overwrites, sujet):
        c = salon(g, nom)
        if c:
            return c
        return await g.create_text_channel(nom, category=categorie, overwrites=overwrites, topic=sujet)

    # Shift : trainees et chatters pointent, prennent leurs pauses ; handover/pay pour chatters
    shift = await cat("Shift", ow(voir_trainee=True, ecrire_chatter=False))
    clock = await txt(C_CLOCK, shift, ow(ecrire_trainee=True),
                      "Clock in with !ci 15 minutes before your shift. Clock out with !co when it ends.")
    brk = await txt(C_BREAK, shift, ow(ecrire_trainee=True), f"!break for a {PAUSE_MIN} min break, !back when you are back.")
    hand = await txt(C_HANDOVER, shift, ow(ecrire_chatter=False),
                     "Leave your notes for the next shift here before you clock out (button after !co).")
    pay = await txt(C_PAY, shift, ow(), "Type !mypay: the bot DMs your hours and sales for this pay period.")
    sched = salon(g, C_SCHEDULE)

    ops = await cat("Operations", ow())
    mma = await txt(C_MMA, ops, ow(), "Log every mass message here with !mma before you send it.")
    scripts = await txt(C_SCRIPTS, ops, ow(ecrire_chatter=False), "Approved scripts and PPV sequences. Use only what is posted here.")
    issues = await txt(C_ISSUES, ops, ow(), "Report any problem with an account, Infloww or a fan here.")
    farm_ch = await txt(C_FARM, ops, ow(), "Log big sales with !farm FanName $Amount, then react to confirm that notes and lists are updated.")
    cust = await txt(C_CUSTOM, ops, ow(), "Log every custom you sell with !custom: account, chatter, fan, amount paid, payment date, description.")
    tick = await txt(C_TICKETS, ops, ow(), "Type !ticket to open a private ticket with management.")

    await cat("Models", ow(ecrire_chatter=False))

    training = discord.utils.get(g.categories, name="Training")
    notes = await txt(C_SHADOW_NOTES, training, ow(ecrire_trainee=True),
                      "Post your notes here right after your shadow shift.")

    management = discord.utils.get(g.categories, name="Management")
    manager = await txt(C_MANAGER, management, {**cache, **staff}, "Private management log: screen share tracking.")

    voix = discord.utils.get(g.categories, name="Voice Channels")
    if voix and not discord.utils.get(g.voice_channels, name="Manager Call"):
        await g.create_voice_channel("Manager Call", category=voix, overwrites={**cache, **staff})

    # messages d'explication
    await poster_une_fois(clock, "Clock in / clock out",
        "**`!ci`** when you start, **15 minutes before** your shift.\n**`!co`** when your shift ends, then fill the "
        "**End of shift report** (button under the bot's answer). It goes to " + hand.mention + ".\n\n"
        "Management sees who is clocked in and your hours.")
    await poster_une_fois(brk, "Breaks",
        f"**`!break`** to start a break: you have **{PAUSE_MIN} minutes**.\n**`!back`** when you are back.\n"
        "If you go over, the bot pings you and management sees it.")
    await poster_une_fois(pay, "My pay",
        "Type **`!mypay`**: the bot sends you a DM with your shifts, hours and sales for the current pay period.\n\n"
        "If the bot says it can't DM you, open your DMs: click the server name > Privacy Settings > Direct Messages, "
        "then type `!mypay` again.\n\nPay is every 2 weeks, and can be delayed depending on when the creator's "
        "OnlyFans payout comes in.")
    await poster_une_fois(mma, "Mass messages",
        "Before you send a mass message, log it here:\n\n`!mma your message`\n\n"
        "Wait for **Mass message logged. You can send it.** Exclude top spenders from mass messages: text them manually.")
    await poster_une_fois(farm_ch, "Farm log",
        f"A farm is **${FARM_MIN:,.0f} or more from one fan within one shift**. Log it here:\n\n`!farm FanName $850`\n\n"
        "Then react on your message: ✅ if the fan's notes and lists are updated, ❌ if they are not.")
    await poster_une_fois(cust, "Customs",
        "Sold a custom? Type **`!custom`** and click **Log a custom**.\nOnly once the custom is **paid** and the creator "
        "does this kind of content. Give the exact description.")
    await poster_une_fois(tick, "Tickets",
        "Problem, question, absence? Type **`!ticket`** anywhere: the bot opens a private thread here with you and management.")
    await poster_une_fois(scripts, "Scripts and PPVs",
        "Management posts the approved scripts for each creator here.\n\n"
        "• Never sell a script marked NOT AVAILABLE YET.\n• Never use a round price: use $23.23 rather than $23.")
    await poster_une_fois(issues, "Issues",
        "Something wrong with an account, Infloww, a payment or a fan? Post it here with the creator's name and a screenshot.")
    await poster_une_fois(notes, "Shadowing notes: how it works",
        f"Before you chat with fans, you shadow **one full shift**.\n\n**During your shadow shift**\n"
        f"1. Clock in with `!ci` in {clock.mention}.\n2. Join the **Shadowing** voice channel and **share your screen "
        f"(Go Live) the whole shift**. Your screen time is tracked.\n3. Watch and ask your questions. You do not chat "
        f"with fans.\n4. Clock out with `!co` at the end.\n\n**Right after the shift, post your notes here**\n"
        "• What you learned (3 things minimum)\n• How the chatter sold: openers, teasers, PPV prices, follow-ups\n"
        "• One fan you would have handled differently, and how\n• Your questions\n\n"
        "Write in your own words, in English. **No notes, no Chatter role.**")
    if sched:
        await poster_une_fois(sched, "🕒 Shifts", texte_shifts())
    regles = salon(g, C_RULES)
    if regles:
        deja = False
        async for m in regles.history(limit=50):
            if m.author == bot.user and m.components:
                deja = True
        if not deja:
            await regles.send("Read the rules above, then click to accept them.", view=VueRegles())

    print(f"  ✅ Salons et messages en place sur « {g.name} ».")


# ───────────────────────── démarrage ─────────────────────────
@bot.event
async def on_ready():
    if not surveiller_pauses.is_running():
        surveiller_pauses.start()
    print(f"\n✅ VexaBot connecté : {bot.user}")
    if not bot.guilds:
        print("⚠️  Le bot n'est sur aucun serveur. Invite-le sur ton serveur Vexa.")
    for g in bot.guilds:
        if not g.me.guild_permissions.administrator:
            print(f"⚠️  Sur « {g.name} », le bot n'est pas Administrateur. Discord > Paramètres du serveur > Rôles >"
                  " rôle du bot (VexaBot) > active « Administrateur ». Puis relance.")
            continue
        print(f"  Installation des salons sur « {g.name} »…")
        try:
            await installer(g)
        except Exception as e:
            print(f"  ❌ Erreur pendant l'installation : {e!r}")
    print("\nLe bot tourne. Laisse cette fenêtre ouverte.\n")


@bot.event
async def setup_hook():
    bot.add_view(VueRegles())
    bot.add_view(VueRapport())
    bot.add_view(VueCustom())


@bot.event
async def on_command_error(ctx, err):
    if isinstance(err, (commands.CommandNotFound, commands.CheckFailure)):
        return
    print("Erreur :", repr(err))
    try:
        await ctx.reply("Something went wrong. Tell management.", delete_after=20)
    except discord.HTTPException:
        pass


if __name__ == "__main__":
    if not TOKEN:
        raise SystemExit("Mets le token : DISCORD_TOKEN=... python3 vexa_bot.py")
    init_db()
    try:
        bot.run(TOKEN.strip(), log_handler=None)
    except discord.LoginFailure:
        print("\n❌ TOKEN FAUX. Va sur discord.com/developers/applications > VexaBot > Bot > Réinitialiser le token > Copier.")
        sys.exit(2)
    except discord.PrivilegedIntentsRequired:
        print("\n❌ IL MANQUE 2 OPTIONS. Va sur discord.com/developers/applications > VexaBot > Bot, descends à")
        print("   « Privileged Gateway Intents », active « Server Members Intent » ET « Message Content Intent »,")
        print("   clique sur « Enregistrer les modifications ».")
        sys.exit(3)

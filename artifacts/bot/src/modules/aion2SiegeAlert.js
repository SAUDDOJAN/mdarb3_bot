import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from "discord.js";
import { query } from "../database/index.js";

export const TARGET_CHANNEL_ID = "1567572191959064589"; // #📢┊ᴍ3ʀɢᴇᴇɴ-ɴᴇᴡꜱ・الاعلانات
export const TEST_COMMANDS_CHANNEL_ID = "1290449971639881849"; // #🤖｜الأوامر
export const M3RGEEN_ROLE_ID = "1555617080521269368";
export const VOICE_CHANNEL_ID = "1558947326704226424";
export const MAIN_GUILD_ID = process.env.MAIN_GUILD_ID || "861355983975874601";
export const SAGE_GUILD_ID = "1507696012410749030";
export const SAGE_ORDERS_CHANNEL_ID = "1507705678809272410";
export const SAGE_ORDERS_CHANNEL_URL = `https://discord.com/channels/${SAGE_GUILD_ID}/${SAGE_ORDERS_CHANNEL_ID}`;
export const SIEGE_ALLIANCE_INVITE_URL = "https://discord.gg/7sEdUBeWYR";
export const SIEGE_BANNER_URL =
  "https://raw.githubusercontent.com/SAUDDOJAN/mdarb3_bot/main/artifacts/bot/assets/aion2_siege_banner_v2.jpg";

// 2.5 hours (150 minutes) before Siege start = official gathering & DM alert trigger
export const GATHERING_LEAD_SECONDS = 150 * 60;

export const CLASS_EMOJIS = {
  Templar:      "<:Templar:1504472027724255414>",
  Gladiator:    "<:Gladiator:1504471947831017532>",
  Assassin:     "<:Assassin:1504471833695748156>",
  Ranger:       "<:Ranger:1504471982006341783>",
  Sorcerer:     "<:Sorcerer:1504472006610124961>",
  Spiritmaster: "<:Elementalist:1504471920219783209>",
  Cleric:       "<:Cleric:1504471892755611678>",
  Chanter:      "<:Chanter:1504471867141128272>",
  Other:        "⚔️",
};

const MELEE_CLASSES = ["Templar", "Gladiator", "Assassin"];
const RANGED_CLASSES = ["Ranger", "Sorcerer", "Spiritmaster"];
const HEALER_CLASSES = ["Cleric", "Chanter"];

let dbInitPromise = null;

/**
 * Ensures PostgreSQL tables for Siege announcements, RSVPs, and DM alerts exist.
 */
export async function initSiegeAlertDB() {
  if (dbInitPromise) return dbInitPromise;

  dbInitPromise = (async () => {
    await query(`
      CREATE TABLE IF NOT EXISTS aion2_siege_events (
        message_id TEXT PRIMARY KEY,
        channel_id TEXT NOT NULL,
        siege_unix BIGINT NOT NULL,
        gathering_unix BIGINT NOT NULL,
        notes TEXT,
        is_sample BOOLEAN DEFAULT FALSE,
        reminded_1h30m BOOLEAN DEFAULT FALSE,
        reminded_2h BOOLEAN DEFAULT FALSE,
        reminded_5m BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS aion2_siege_responses (
        id SERIAL PRIMARY KEY,
        message_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        character_name TEXT,
        class_name TEXT,
        rsvp_status TEXT,
        remind_me BOOLEAN DEFAULT FALSE,
        dm_reminded BOOLEAN DEFAULT FALSE,
        signup_order INT,
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (message_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_siege_resp_msg ON aion2_siege_responses (message_id);

      CREATE TABLE IF NOT EXISTS aion2_siege_meta (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
  })().catch((err) => {
    dbInitPromise = null;
    console.error("[aion2SiegeAlert] Failed to initialize PostgreSQL tables:", err);
    throw err;
  });

  return dbInitPromise;
}

export function normalizeClassName(raw) {
  if (!raw) return "Other";
  const str = String(raw).trim().toLowerCase();
  if (str.includes("temp") || str.includes("تمبل")) return "Templar";
  if (str.includes("glad") || str.includes("جلاد")) return "Gladiator";
  if (str.includes("ass") || str.includes("أساس") || str.includes("اساس") || str === "sin") return "Assassin";
  if (str.includes("rang") || str.includes("رينج") || str.includes("رامي")) return "Ranger";
  if (str.includes("sorc") || str.includes("ساحر") || str.includes("سورس")) return "Sorcerer";
  if (str.includes("spirit") || str.includes("elem") || str.includes("سبير") || str.includes("عنصر")) return "Spiritmaster";
  if (str.includes("cler") || str.includes("كلير")) return "Cleric";
  if (str.includes("chan") || str.includes("تشان") || str.includes("شنتر")) return "Chanter";
  return "Other";
}

/**
 * Resolves a player's in-game character name and AION 2 class from PostgreSQL.
 */
export async function resolvePlayerProfile(discordId, interactionUser = null, interactionMember = null) {
  const lookups = [
    `SELECT character_name, class_name FROM ludra_raid_registrations WHERE discord_id = $1 ORDER BY updated_at DESC LIMIT 1`,
    `SELECT character_name, class_name FROM ludra_static_team_members WHERE discord_id = $1 ORDER BY added_at DESC LIMIT 1`,
    `SELECT character_name, selected_class AS class_name FROM aion2_global_applications WHERE discord_id = $1 AND selected_class IS NOT NULL ORDER BY updated_at DESC LIMIT 1`,
    `SELECT character_name, class_name FROM power_cards WHERE user_id = $1 ORDER BY last_updated DESC LIMIT 1`,
    `SELECT character_name, class_name FROM alliance_members WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
    `SELECT character_name, class_name FROM recruits WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
  ];

  let characterName = null;
  let className = "Other";

  for (const sql of lookups) {
    try {
      const res = await query(sql, [discordId]);
      if (res.rows.length > 0) {
        const row = res.rows[0];
        if (!characterName && row.character_name) {
          characterName = String(row.character_name).trim();
        }
        const normalized = normalizeClassName(row.class_name);
        if (normalized !== "Other") {
          className = normalized;
          break;
        }
      }
    } catch (_) {}
  }

  if (!characterName) {
    characterName =
      interactionMember?.displayName ||
      interactionUser?.globalName ||
      interactionUser?.username ||
      `Player_${String(discordId).slice(-4)}`;
  }

  return { characterName, className };
}

/**
 * No interactive buttons in M3RGEEN (all RSVP & reminders moved to SIEGE server).
 */
export function buildSiegeComponents() {
  return null;
}

/**
 * Fetch timer schedule directly from Shugo.gg API
 */
export async function fetchShugoTimers() {
  const res = await fetch("https://shugo.gg/timers.json", {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Shugo timers request failed: HTTP ${res.status}`);
  }
  return await res.json();
}

/**
 * Extract next / today's Europe Artifact Siege schedule from Shugo
 */
export async function getEuropeSiegeSchedule(forceNext = false) {
  let euSchedule = {
    type: "weekly",
    days: ["thu", "sat"],
    times: ["21:00", "21:05", "21:10"],
  };

  try {
    const data = await fetchShugoTimers();
    const siegeEvent = data.events?.find((e) => e.id === "artifact-siege");
    if (siegeEvent?.schedules?.["global-eu"]) {
      euSchedule = siegeEvent.schedules["global-eu"];
    }
  } catch (err) {
    console.warn("[aion2SiegeAlert] Warning: Failed to fetch live Shugo timers, falling back to cached schedule:", err.message);
  }

  const siegeDays = (euSchedule.days || ["thu", "sat"]).map((d) => d.toLowerCase());
  const siegeTimeStr = euSchedule.times?.[0] || "21:00";
  const [sHour, sMin] = siegeTimeStr.split(":").map(Number);

  const now = new Date();
  const berlinStr = now.toLocaleString("en-US", { timeZone: "Europe/Berlin" });
  const berlinDate = new Date(berlinStr);
  const dayNames = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const currentDayName = dayNames[berlinDate.getDay()];

  const isTodaySiege = siegeDays.includes(currentDayName);

  let daysToAdd = 0;
  if (!isTodaySiege || forceNext) {
    for (let i = 1; i <= 7; i++) {
      const nextDate = new Date(berlinDate);
      nextDate.setDate(nextDate.getDate() + i);
      const nextDay = dayNames[nextDate.getDay()];
      if (siegeDays.includes(nextDay)) {
        daysToAdd = i;
        break;
      }
    }
  }

  const targetDate = new Date(berlinDate);
  targetDate.setDate(targetDate.getDate() + daysToAdd);
  const year = targetDate.getFullYear();
  const month = String(targetDate.getMonth() + 1).padStart(2, "0");
  const day = String(targetDate.getDate()).padStart(2, "0");

  // Calculate Berlin timezone offset relative to UTC for target day
  const approxDate = new Date(
    `${year}-${month}-${day}T${String(sHour).padStart(2, "0")}:${String(sMin).padStart(2, "0")}:00Z`
  );
  const utcDate = new Date(approxDate.toLocaleString("en-US", { timeZone: "UTC" }));
  const tzDate = new Date(approxDate.toLocaleString("en-US", { timeZone: "Europe/Berlin" }));
  const offsetMin = (tzDate - utcDate) / (60 * 1000);

  const siegeUtcMs = approxDate.getTime() - offsetMin * 60 * 1000;
  const siegeUnix = Math.floor(siegeUtcMs / 1000);
  // Gathering time matches the 2.5h (150m) Siege alert timing in system
  const gatheringUnix = siegeUnix - GATHERING_LEAD_SECONDS;

  return {
    isTodaySiege,
    daysToAdd,
    siegeUnix,
    gatheringUnix,
    schedule: euSchedule,
  };
}

function formatClassColumnValue(className, entries) {
  const emoji = CLASS_EMOJIS[className] || CLASS_EMOJIS.Other;
  if (!entries || entries.length === 0) {
    return `${emoji} *— شاغر*\n\u200b`;
  }

  const lines = [];
  let len = 0;
  let hidden = 0;

  for (const item of entries) {
    const numStr = String(item.signup_order || 0).padStart(2, " ");
    const line = `${emoji} \`${numStr}\` **${item.character_name}**`;
    if (len + line.length + 30 > 980) {
      hidden++;
      continue;
    }
    lines.push(line);
    len += line.length + 1;
  }

  if (hidden > 0) {
    lines.push(`*+ ${hidden} آخرين...*`);
  }

  return `${lines.join("\n")}\n\u200b`;
}

function formatCompactRsvpList(entries) {
  if (!entries || entries.length === 0) {
    return "*— لا يوجد*";
  }

  const lines = [];
  let len = 0;
  let hidden = 0;

  for (const item of entries) {
    const normClass = normalizeClassName(item.class_name);
    const emoji = CLASS_EMOJIS[normClass] || CLASS_EMOJIS.Other;
    const numStr = item.signup_order ? `\`${item.signup_order}\` ` : "";
    const line = `${emoji} ${numStr}${item.character_name}`;
    if (len + line.length + 25 > 950) {
      hidden++;
      continue;
    }
    lines.push(line);
    len += line.length + 1;
  }

  if (hidden > 0) {
    lines.push(`*+ ${hidden} آخرين...*`);
  }

  return lines.join("\n");
}

/**
 * Fetches full RSVP & reminder snapshot from PostgreSQL for a Siege message.
 */
export async function getSiegeSnapshot(messageId) {
  await initSiegeAlertDB();
  const [eventRes, respRes] = await Promise.all([
    query(`SELECT * FROM aion2_siege_events WHERE message_id = $1 LIMIT 1`, [messageId]),
    query(
      `SELECT * FROM aion2_siege_responses WHERE message_id = $1 ORDER BY signup_order ASC NULLS LAST, id ASC`,
      [messageId]
    ),
  ]);

  const rows = respRes.rows;
  const attending = rows.filter((r) => r.rsvp_status === "ATTENDING");
  const maybe = rows.filter((r) => r.rsvp_status === "MAYBE");
  const absent = rows.filter((r) => r.rsvp_status === "ABSENT");
  const reminders = rows.filter((r) => r.remind_me === true);

  return {
    event: eventRes.rows[0] || null,
    attending,
    maybe,
    absent,
    reminders,
    counts: {
      attendingCount: attending.length,
      maybeCount: maybe.length,
      absentCount: absent.length,
      remindCount: reminders.length,
    },
  };
}

export async function getAttendees(messageId) {
  const snap = await getSiegeSnapshot(messageId);
  return snap.attending.map((r) => r.user_id);
}

/**
 * Formats a Unix timestamp strictly in the Gregorian calendar (Asia/Riyadh) with day name.
 */
export function formatGregorianDate(unixSeconds) {
  const date = new Date(Number(unixSeconds) * 1000);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Riyadh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value || "";
  const weekdayAr = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    weekday: "long",
  }).format(date);
  return `${weekdayAr} ${get("day")}-${get("month")}-${get("year")}`;
}

/**
 * Resolves the latest SIEGE server announcement URL for a given siegeUnix (fallback to #📣┊الأوامر).
 */
async function resolveSageSiegeUrl(siegeUnix) {
  try {
    const res = await query(
      `SELECT message_id, channel_id FROM sage_siege_events WHERE siege_unix = $1 AND is_sample = FALSE ORDER BY created_at DESC LIMIT 1`,
      [siegeUnix]
    );
    if (res.rows[0]?.message_id && res.rows[0]?.channel_id) {
      return `https://discord.com/channels/${SAGE_GUILD_ID}/${res.rows[0].channel_id}/${res.rows[0].message_id}`;
    }
  } catch (_) {}
  return SAGE_ORDERS_CHANNEL_URL;
}

/**
 * Builds the concise redirect-only Siege announcement embed for M3RGEEN server
 * (same date & timings, no RSVP lists or buttons — directs players to SIEGE server).
 */
export function buildSiegeAnnouncementEmbed({
  siegeUnix,
  gatheringUnix,
  notes = null,
  siegeMessageUrl = null,
}) {
  const targetUrl = siegeMessageUrl || SAGE_ORDERS_CHANNEL_URL;
  const descLines = [
    `التسجيل وتأكيد الحضور والتجمع الصوتي للحصار يتم حصراً في **سيرفر السيج**:`,
    `📣 **[الانتقال لإعلان التسجيل في السيج](${targetUrl})**  •  🛡️ **[دخول سيرفر السيج](${SIEGE_ALLIANCE_INVITE_URL})**`,
  ];

  if (notes) {
    descLines.push("", `📝 **ملاحظة:** ${notes}`);
  }

  return new EmbedBuilder()
    .setColor(0x992D22)
    .setTitle("⚔️ إعلان حصار AION 2 | التوجيه لسيرفر السيج")
    .setDescription(descLines.join("\n"))
    .addFields(
      {
        name: "📅 التاريخ ووقت السيج",
        value: `**${formatGregorianDate(siegeUnix)}**\n⚔️ السيج: **<t:${siegeUnix}:t>**`,
        inline: true,
      },
      {
        name: "⏳ التجمع والوقت المتبقي",
        value: `🌀 التجمع: **<t:${gatheringUnix}:t>**\n⏰ المتبقي: **<t:${siegeUnix}:R>**`,
        inline: true,
      }
    )
    .setImage(SIEGE_BANNER_URL)
    .setFooter({ text: "تحالف M3RGEEN • التسجيل والحضور في سيرفر السيج فقط" })
    .setTimestamp();
}

/**
 * Registers an active Siege announcement in PostgreSQL for RSVPs and automated reminders.
 */
export async function registerActiveSiege({
  messageId,
  channelId,
  siegeUnix,
  gatheringUnix,
  notes = null,
  isSample = false,
}) {
  await initSiegeAlertDB();
  await query(
    `INSERT INTO aion2_siege_events (
      message_id, channel_id, siege_unix, gathering_unix, notes, is_sample,
      reminded_1h30m, reminded_2h, reminded_5m
    ) VALUES ($1, $2, $3, $4, $5, $6, false, false, false)
    ON CONFLICT (message_id) DO UPDATE SET
      channel_id = EXCLUDED.channel_id,
      siege_unix = EXCLUDED.siege_unix,
      gathering_unix = EXCLUDED.gathering_unix,
      notes = EXCLUDED.notes,
      is_sample = EXCLUDED.is_sample`,
    [messageId, channelId, siegeUnix, gatheringUnix, notes, isSample]
  );

  console.log(`[aion2SiegeAlert] Registered siege event: Message ${messageId}, Siege Unix: ${siegeUnix}, Sample: ${isSample}`);
}

/**
 * Sends instant confirmation DM or T-2.5h gathering DM alert.
 */
async function sendSiegeDmToUser(user, { siegeUnix, gatheringUnix, isScheduledAlert = false }) {
  const title = isScheduledAlert
    ? "🚨 تنبيه الحصار — حان وقت التجمع الآن! (متبقي ساعتين ونصف)"
    : "🔔 تم تفعيل تنبيه السيج بنجاح — تحالف M3RGEEN";

  const leadLine = isScheduledAlert
    ? "**بدأ الآن وقت التجمع للحصار (متبقي ساعتين ونصف فقط على انطلاق السيج — سارعوا بالدخول قبل إغلاق الأبيس)!**"
    : "تم تسجيلك في قائمة التنبيهات الخاصة بالسيج بنجاح، وسيصلك تذكير تلقائي آخر على الخاص **قبل انطلاق السيج بساعتين ونصف (وقت التجمع)**.";

  const dmEmbed = new EmbedBuilder()
    .setColor(isScheduledAlert ? 0xE67E22 : 0x3498DB)
    .setTitle(title)
    .setDescription([
      leadLine,
      "",
      `📅 **تاريخ الحصار:** ${formatGregorianDate(siegeUnix)}`,
      `🌀 **وقت التجمع (قبل الحدث بـ 2.5 ساعة):** <t:${gatheringUnix}:t> (<t:${gatheringUnix}:R>)`,
      `⚔️ **انطلاق الحصار:** <t:${siegeUnix}:t> (<t:${siegeUnix}:R>)`,
      `📍 **مكان التجمع:** \`قاعدة الأبيس جانب الكورة المتوهجة\``,
      `🔊 **روم التجمع الصوتي:** التجمع في **سيرفر التحالفات العربية** ([دخول مباشر للروم الصوتي](${SIEGE_ALLIANCE_INVITE_URL}))`,
      "",
      "🛡️ جهّز الجرع والأطعمة والبوفات مسبقاً — ننتظرك في الساحة!",
    ].join("\n"))
    .setFooter({ text: "تحالف M3RGEEN • نظام تنبيهات الحصار التلقائي" })
    .setTimestamp();

  await user.send({ embeds: [dmEmbed] });
}

/**
 * Sends T-2.5h gathering DMs to every player who pressed "🔔 نبهني".
 */
async function send1h30mDmReminders(client, siege) {
  const res = await query(
    `SELECT user_id FROM aion2_siege_responses
     WHERE message_id = $1 AND remind_me = TRUE AND dm_reminded = FALSE`,
    [siege.message_id]
  );

  let sentCount = 0;
  for (const row of res.rows) {
    try {
      const user = await client.users.fetch(row.user_id).catch(() => null);
      if (user) {
        await sendSiegeDmToUser(user, {
          siegeUnix: Number(siege.siege_unix),
          gatheringUnix: Number(siege.gathering_unix),
          isScheduledAlert: true,
        });
        sentCount++;
      }
      await query(
        `UPDATE aion2_siege_responses SET dm_reminded = TRUE WHERE message_id = $1 AND user_id = $2`,
        [siege.message_id, row.user_id]
      );
    } catch (err) {
      console.warn(`[aion2SiegeAlert] Could not DM user ${row.user_id} at T-2.5h:`, err.message);
    }
  }

  console.log(`[aion2SiegeAlert] T-2.5h DM reminders processed for message ${siege.message_id}: sent ${sentCount}/${res.rowCount}`);
}

/**
 * Send concise 2-Hour redirect reminder pointing players to the SIEGE server.
 */
async function send2HourReminder(client, siege) {
  const channel = client.channels.cache.get(siege.channel_id) ?? (await client.channels.fetch(siege.channel_id).catch(() => null));
  if (!channel || !channel.isTextBased()) return;

  const siegeMessageUrl = await resolveSageSiegeUrl(Number(siege.siege_unix));

  const embed = new EmbedBuilder()
    .setColor(0xE67E22)
    .setTitle("⏳ تذكير بالحصار | متبقي ساعتان")
    .setDescription([
      `⏰ **السيج:** <t:${siege.siege_unix}:t> (<t:${siege.siege_unix}:R>) • 🌀 **التجمع:** <t:${siege.gathering_unix}:t>`,
      `📣 **[التسجيل والتجمع في سيرفر السيج](${siegeMessageUrl})**  •  🛡️ **[دخول سيرفر السيج](${SIEGE_ALLIANCE_INVITE_URL})**`,
    ].join("\n"))
    .setFooter({ text: "تحالف M3RGEEN • التجمع والتسجيل في سيرفر السيج" })
    .setTimestamp();

  const originalMsg = await channel.messages.fetch(siege.message_id).catch(() => null);
  const payload = {
    content: `<@&${M3RGEEN_ROLE_ID}>`,
    embeds: [embed],
    allowedMentions: { roles: [M3RGEEN_ROLE_ID] },
  };

  if (originalMsg) {
    await originalMsg.reply(payload).catch(async () => {
      await channel.send(payload).catch(() => {});
    });
  } else {
    await channel.send(payload).catch(() => {});
  }
}

/**
 * Send concise 5-Minute redirect reminder pointing players to the SIEGE server.
 */
async function send5MinuteReminder(client, siege) {
  const channel = client.channels.cache.get(siege.channel_id) ?? (await client.channels.fetch(siege.channel_id).catch(() => null));
  if (!channel || !channel.isTextBased()) return;

  const siegeMessageUrl = await resolveSageSiegeUrl(Number(siege.siege_unix));

  const embed = new EmbedBuilder()
    .setColor(0xE74C3C)
    .setTitle("⚔️ بقيت 5 دقائق على انطلاق السيج!")
    .setDescription([
      `⏰ **موعد البدء:** <t:${siege.siege_unix}:t> (<t:${siege.siege_unix}:R>)`,
      `🔊 **[انتقال فوري لسيرفر السيج](${SIEGE_ALLIANCE_INVITE_URL})**  •  📣 **[إعلان السيج](${siegeMessageUrl})**`,
    ].join("\n"))
    .setFooter({ text: "تحالف M3RGEEN • جيش المعرقين" })
    .setTimestamp();

  const originalMsg = await channel.messages.fetch(siege.message_id).catch(() => null);
  const payload = {
    content: `<@&${M3RGEEN_ROLE_ID}>`,
    embeds: [embed],
    allowedMentions: { roles: [M3RGEEN_ROLE_ID] },
  };

  if (originalMsg) {
    await originalMsg.reply(payload).catch(async () => {
      await channel.send(payload).catch(() => {});
    });
  } else {
    await channel.send(payload).catch(() => {});
  }
}

/**
 * Checks active sieges for T-2.5h DM alert, T-2h channel, and T-5m channel reminders.
 */
export async function checkSiegeReminders(client) {
  await initSiegeAlertDB();
  const nowUnix = Math.floor(Date.now() / 1000);

  const activeRes = await query(
    `SELECT * FROM aion2_siege_events WHERE siege_unix > $1 AND is_sample = FALSE`,
    [nowUnix - 7200]
  );

  for (const siege of activeRes.rows) {
    const siegeUnix = Number(siege.siege_unix);
    const timeUntilSiege = siegeUnix - nowUnix;

    // 1. T - 2 Hours Channel Reminder
    if (!siege.reminded_2h && timeUntilSiege <= 2 * 3600 && timeUntilSiege > 5 * 60) {
      await send2HourReminder(client, siege).catch((err) => {
        console.error("[aion2SiegeAlert] Error sending 2h reminder:", err);
      });
      await query(`UPDATE aion2_siege_events SET reminded_2h = TRUE WHERE message_id = $1`, [siege.message_id]);
    }

    // 2. T - 2.5 Hours (150 min) Gathering Moment DM Alerts for "نبهني" subscribers
    if (!siege.reminded_1h30m && timeUntilSiege <= GATHERING_LEAD_SECONDS && timeUntilSiege > -1800) {
      await send1h30mDmReminders(client, siege).catch((err) => {
        console.error("[aion2SiegeAlert] Error sending T-2.5h DM reminders:", err);
      });
      await query(`UPDATE aion2_siege_events SET reminded_1h30m = TRUE WHERE message_id = $1`, [siege.message_id]);
    }

    // 3. T - 5 Minutes Urgent Channel Reminder
    if (!siege.reminded_5m && timeUntilSiege <= 5 * 60 && timeUntilSiege > -1800) {
      await send5MinuteReminder(client, siege).catch((err) => {
        console.error("[aion2SiegeAlert] Error sending 5m reminder:", err);
      });
      await query(`UPDATE aion2_siege_events SET reminded_5m = TRUE WHERE message_id = $1`, [siege.message_id]);
    }
  }
}

/**
 * Publish the Siege announcement (or sample preview) into Discord.
 */
export async function publishSiegeAnnouncement(
  client,
  {
    channelId = TARGET_CHANNEL_ID,
    notes = null,
    forceSend = false,
    forceNextSchedule = false,
    isSample = false,
    initialResponses = [],
    mentionRole = true,
  } = {}
) {
  await initSiegeAlertDB();
  const channel = client.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId).catch(() => null));
  if (!channel || !channel.isTextBased()) {
    throw new Error(`Target channel ${channelId} not found or not text-based.`);
  }

  const siegeInfo = await getEuropeSiegeSchedule(forceNextSchedule);
  if (!siegeInfo.isTodaySiege && !forceSend) {
    console.log("[aion2SiegeAlert] Today is not a siege day in Europe. Skipping announcement.");
    return null;
  }

  const siegeMessageUrl = await resolveSageSiegeUrl(siegeInfo.siegeUnix);

  const embed = buildSiegeAnnouncementEmbed({
    siegeUnix: siegeInfo.siegeUnix,
    gatheringUnix: siegeInfo.gatheringUnix,
    notes,
    siegeMessageUrl,
  });

  const sendPayload = {
    embeds: [embed],
    components: [],
  };

  if (mentionRole && !isSample) {
    sendPayload.content = `<@&${M3RGEEN_ROLE_ID}>`;
    sendPayload.allowedMentions = { roles: [M3RGEEN_ROLE_ID] };
  }

  const sentMessage = await channel.send(sendPayload);

  await registerActiveSiege({
    messageId: sentMessage.id,
    channelId: channel.id,
    siegeUnix: siegeInfo.siegeUnix,
    gatheringUnix: siegeInfo.gatheringUnix,
    notes,
    isSample,
  });

  return sentMessage;
}

/**
 * Daily Cron running every 30s (10:00 AM KSA Siege announcement + T-2.5h DM / T-2h / T-5m checks)
 */
export function startDailySiegeCron(client) {
  console.log("[aion2SiegeAlert] Initializing Siege Checker & Participant Reminder Cron (Runs every 30s)...");
  initSiegeAlertDB().catch(() => {});

  let dailyPostInFlight = false;

  setInterval(async () => {
    try {
      await initSiegeAlertDB();
      const now = new Date();
      const ksaDateStr = now.toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
      const ksaHour = Number(now.toLocaleTimeString("en-US", { timeZone: "Asia/Riyadh", hour12: false, hour: "numeric" }));
      const ksaMin = Number(now.toLocaleTimeString("en-US", { timeZone: "Asia/Riyadh", hour12: false, minute: "numeric" }));

      // 1. Daily 10:00-10:04 AM KSA Announcement Check (window handles restarts cleanly)
      if (ksaHour === 10 && ksaMin >= 0 && ksaMin < 5 && !dailyPostInFlight) {
        const metaRes = await query(`SELECT value FROM aion2_siege_meta WHERE key = 'last_daily_post' LIMIT 1`);
        const lastDailyPost = metaRes.rows[0]?.value;

        if (lastDailyPost !== ksaDateStr) {
          dailyPostInFlight = true;
          try {
            console.log(`[aion2SiegeAlert] 10:00 AM KSA Triggered for ${ksaDateStr}. Checking Shugo schedule...`);
            const result = await publishSiegeAnnouncement(client, {
              channelId: TARGET_CHANNEL_ID,
              forceSend: false,
            });

            await query(
              `INSERT INTO aion2_siege_meta (key, value, updated_at)
               VALUES ('last_daily_post', $1, NOW())
               ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
              [ksaDateStr]
            );

            if (result) {
              console.log(`[aion2SiegeAlert] Successfully posted daily siege alert for ${ksaDateStr} in channel ${TARGET_CHANNEL_ID}`);
            } else {
              console.log(`[aion2SiegeAlert] No siege scheduled for today (${ksaDateStr}).`);
            }
          } finally {
            dailyPostInFlight = false;
          }
        }
      }

      // 2. Active Reminders Check (T-2.5h DM alerts, T-2h channel, T-5m urgent channel)
      await checkSiegeReminders(client);
    } catch (err) {
      console.error("[aion2SiegeAlert] Error in Siege Cron ticker:", err);
    }
  }, 30 * 1000);
}

/**
 * Ensures the clicked message exists in aion2_siege_events (even if posted before DB migration).
 */
async function ensureSiegeEventRow(message) {
  const existing = await query(`SELECT * FROM aion2_siege_events WHERE message_id = $1 LIMIT 1`, [message.id]);
  if (existing.rows[0]) return existing.rows[0];

  const sched = await getEuropeSiegeSchedule(false);
  await registerActiveSiege({
    messageId: message.id,
    channelId: message.channelId,
    siegeUnix: sched.siegeUnix,
    gatheringUnix: sched.gatheringUnix,
    isSample: message.channelId === TEST_COMMANDS_CHANNEL_ID,
  });
  const created = await query(`SELECT * FROM aion2_siege_events WHERE message_id = $1 LIMIT 1`, [message.id]);
  return created.rows[0];
}

async function refreshSiegeMessage(message, eventRow) {
  const siegeMessageUrl = await resolveSageSiegeUrl(Number(eventRow.siege_unix));
  const embed = buildSiegeAnnouncementEmbed({
    siegeUnix: Number(eventRow.siege_unix),
    gatheringUnix: Number(eventRow.gathering_unix),
    notes: eventRow.notes || null,
    siegeMessageUrl,
  });

  const editPayload = {
    embeds: [embed],
    components: [],
  };

  if (message.attachments && message.attachments.size > 0) {
    editPayload.attachments = [];
  }

  await message.edit(editPayload);
}

export async function handleInteraction(interaction) {
  const customId = interaction.customId;
  if (!customId?.startsWith("aion2_siege_")) return;

  return interaction.reply({
    content: `📣 **تم توحيد التسجيل وتنبيهات الحصار في سيرفر السيج فقط:**\n• [الانتقال لإعلان الحصار والتسجيل](${SAGE_ORDERS_CHANNEL_URL})\n• [دخول سيرفر السيج](${SIEGE_ALLIANCE_INVITE_URL})`,
    flags: 64,
  });
}

export default {
  TARGET_CHANNEL_ID,
  TEST_COMMANDS_CHANNEL_ID,
  M3RGEEN_ROLE_ID,
  VOICE_CHANNEL_ID,
  SIEGE_BANNER_URL,
  initSiegeAlertDB,
  resolvePlayerProfile,
  getAttendees,
  getSiegeSnapshot,
  buildSiegeComponents,
  fetchShugoTimers,
  getEuropeSiegeSchedule,
  buildSiegeAnnouncementEmbed,
  registerActiveSiege,
  checkSiegeReminders,
  publishSiegeAnnouncement,
  startDailySiegeCron,
  handleInteraction,
};

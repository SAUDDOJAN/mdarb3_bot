import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { AttachmentBuilder, ChannelType, EmbedBuilder } from "discord.js";
import { query } from "../database/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOGOS_DIR = path.resolve(__dirname, "../../assets/game_logos");

const MAX_BODY_BYTES = 64 * 1024; // 64 KB cap

// Official M3RGEEN announcement channels per supported game
const SERVER_NEWS_CHANNEL_ID = "1290056577856045127"; // #📢｜إعلانات-السيرفر (GuildAnnouncement)
const AION2_NEWS_CHANNEL_ID = "1567572191959064589";  // #🔔｜الإعلانات (Aion 2)
const TL_NEWS_CHANNEL_ID = "1417943141775835279";     // #📣｜الإعلانات (Throne and Liberty)

export const SUPPORTED_GAMES = {
  "AION 2": {
    canonical: "AION 2",
    displayTitle: "AION 2",
    emoji: "🎮",
    color: 0x00A8FF,
    channelId: AION2_NEWS_CHANNEL_ID,
    channelLabel: "#🔔｜الإعلانات (Aion 2)",
    logoFile: "aion2.png",
    aliases: ["aion 2", "aion2", "aion 2 global", "aion2 global"],
  },
  "Throne and Liberty": {
    canonical: "Throne and Liberty",
    displayTitle: "THRONE AND LIBERTY",
    emoji: "🎮",
    color: 0xC89B54,
    channelId: TL_NEWS_CHANNEL_ID,
    channelLabel: "#📣｜الإعلانات (Throne and Liberty)",
    logoFile: "throne_and_liberty.png",
    aliases: ["throne and liberty", "throne & liberty", "tl", "tnl"],
  },
  "ArcheAge Chronicles": {
    canonical: "ArcheAge Chronicles",
    displayTitle: "ArcheAge Chronicles",
    emoji: "🎮",
    color: 0xB89B5E,
    channelId: SERVER_NEWS_CHANNEL_ID,
    channelLabel: "#📢｜إعلانات-السيرفر",
    logoFile: "archeage_chronicles.png",
    aliases: ["archeage chronicles", "aac"],
  },
  "ArcheAge S: Strait of Freedom": {
    canonical: "ArcheAge S: Strait of Freedom",
    displayTitle: "ArcheAge S: Strait of Freedom",
    emoji: "🎮",
    color: 0x2C3E50,
    channelId: SERVER_NEWS_CHANNEL_ID,
    channelLabel: "#📢｜إعلانات-السيرفر",
    logoFile: "archeage_s.png",
    aliases: [
      "archeage s: strait of freedom",
      "archeage s",
      "archeage s strait of freedom",
      "aas",
    ],
  },
  "Guild Wars 3": {
    canonical: "Guild Wars 3",
    displayTitle: "Guild Wars 3",
    emoji: "🎮",
    color: 0xC0392B,
    channelId: SERVER_NEWS_CHANNEL_ID,
    channelLabel: "#📢｜إعلانات-السيرفر",
    logoFile: "guild_wars_3.png",
    aliases: ["guild wars 3", "guildwars 3", "guildwars3", "gw3"],
  },
  "Chrono Odyssey": {
    canonical: "Chrono Odyssey",
    displayTitle: "Chrono Odyssey",
    emoji: "🎮",
    color: 0xD4AF37,
    channelId: SERVER_NEWS_CHANNEL_ID,
    channelLabel: "#📢｜إعلانات-السيرفر",
    logoFile: "chrono_odyssey.png",
    aliases: ["chrono odyssey", "chronoodyssey"],
  },
};

const ALIAS_INDEX = new Map();
for (const cfg of Object.values(SUPPORTED_GAMES)) {
  ALIAS_INDEX.set(cfg.canonical.toLowerCase(), cfg);
  for (const alias of cfg.aliases) {
    ALIAS_INDEX.set(alias.toLowerCase(), cfg);
  }
}

let dbInitPromise = null;

export async function initGameNewsApiDB() {
  if (dbInitPromise) return dbInitPromise;
  dbInitPromise = query(`
    CREATE TABLE IF NOT EXISTS game_news_api_keys (
      id SERIAL PRIMARY KEY,
      label TEXT NOT NULL UNIQUE,
      key_hash VARCHAR(64) NOT NULL UNIQUE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_used_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS game_news_deliveries (
      news_id TEXT PRIMARY KEY,
      game TEXT NOT NULL,
      title TEXT NOT NULL,
      source_url TEXT NOT NULL,
      published_at TIMESTAMPTZ,
      channel_id TEXT NOT NULL,
      discord_message_id TEXT,
      crossposted BOOLEAN NOT NULL DEFAULT FALSE,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      delivered_at TIMESTAMPTZ
    );
  `).catch((err) => {
    dbInitPromise = null;
    console.error("[GameNewsAPI] DB init failed:", err);
    throw err;
  });
  return dbInitPromise;
}

export function hashApiKey(rawKey) {
  return crypto.createHash("sha256").update(String(rawKey), "utf8").digest("hex");
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractApiKey(req) {
  const auth = req.headers["authorization"];
  if (typeof auth === "string") {
    const match = auth.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) return match[1].trim();
  }
  const headerKey = req.headers["x-api-key"];
  if (typeof headerKey === "string" && headerKey.trim()) {
    return headerKey.trim();
  }
  return null;
}

async function verifyApiKey(rawKey) {
  if (!rawKey || rawKey.length < 16) return { valid: false };

  // 1. Optional environment variable override (if configured in Railway Variables)
  const envKey = process.env.GAME_NEWS_API_KEY?.trim();
  if (envKey && timingSafeEqualStr(rawKey, envKey)) {
    return { valid: true, source: "env" };
  }

  // 2. Hashed keys in PostgreSQL (never stored in plaintext)
  await initGameNewsApiDB();
  const candidateHash = hashApiKey(rawKey);
  const res = await query(
    `SELECT id, label, key_hash FROM game_news_api_keys WHERE active = TRUE`
  );
  for (const row of res.rows) {
    if (timingSafeEqualStr(candidateHash, row.key_hash)) {
      query(`UPDATE game_news_api_keys SET last_used_at = NOW() WHERE id = $1`, [row.id]).catch(() => {});
      return { valid: true, source: "db", label: row.label };
    }
  }
  return { valid: false };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;
    let aborted = false;

    req.on("data", (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        aborted = true;
        reject(Object.assign(new Error("Payload too large (max 64 KB)"), { statusCode: 413 }));
        req.destroy();
        return;
      }
      raw += chunk.toString("utf8");
    });

    req.on("end", () => {
      if (aborted) return;
      if (!raw.trim()) {
        return reject(Object.assign(new Error("Empty JSON body"), { statusCode: 400 }));
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error("Invalid JSON payload"), { statusCode: 400 }));
      }
    });

    req.on("error", (err) => {
      if (!aborted) reject(Object.assign(err, { statusCode: 400 }));
    });
  });
}

export function resolveGameConfig(gameInput) {
  if (!gameInput || typeof gameInput !== "string") return null;
  const normalized = gameInput.trim().replace(/\s+/g, " ").toLowerCase();
  return ALIAS_INDEX.get(normalized) || null;
}

function validatePayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { valid: false, errors: ["JSON root must be an object"] };
  }

  const id = typeof payload.id === "string" ? payload.id.trim() : "";
  const gameRaw = typeof payload.game === "string" ? payload.game.trim() : "";
  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const sourceUrl = typeof payload.source_url === "string" ? payload.source_url.trim() : "";
  const publishedAtRaw = typeof payload.published_at === "string" ? payload.published_at.trim() : "";

  if (!id || id.length > 200) errors.push("Field 'id' is required (non-empty string, max 200 chars)");
  const gameConfig = resolveGameConfig(gameRaw);
  if (!gameConfig) {
    errors.push(`Unsupported 'game': "${gameRaw}". Supported: ${Object.keys(SUPPORTED_GAMES).join(", ")}`);
  }
  if (!title || title.length > 220) errors.push("Field 'title' is required (non-empty string, max 220 chars)");
  if (!body || body.length > 3600) errors.push("Field 'body' is required (non-empty string, max 3600 chars)");

  let validUrl = false;
  try {
    const parsed = new URL(sourceUrl);
    validUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    validUrl = false;
  }
  if (!validUrl) errors.push("Field 'source_url' must be a valid http(s) URL");

  let publishedDate = null;
  if (!publishedAtRaw) {
    errors.push("Field 'published_at' is required (ISO-8601 timestamp)");
  } else {
    const d = new Date(publishedAtRaw);
    if (Number.isNaN(d.getTime())) {
      errors.push("Field 'published_at' must be a valid ISO-8601 timestamp");
    } else {
      publishedDate = d;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      id,
      gameConfig,
      title,
      body,
      sourceUrl,
      publishedDate,
      publishedAtIso: publishedDate.toISOString(),
    },
  };
}

export function buildGameNewsEmbed(data) {
  const { gameConfig, title, body, sourceUrl, publishedDate } = data;
  const logoPath = path.join(LOGOS_DIR, gameConfig.logoFile);
  const hasLogo = fs.existsSync(logoPath);

  const safeTitle = `${gameConfig.emoji} ${gameConfig.displayTitle} — ${title}`.slice(0, 256);
  const sourceLine = `\n\n🔗 [المصدر الرسمي](${sourceUrl})`;
  const maxBodyLen = 4096 - sourceLine.length;
  const safeBody = body.length > maxBodyLen ? `${body.slice(0, maxBodyLen - 1)}…` : body;

  const embed = new EmbedBuilder()
    .setColor(gameConfig.color)
    .setTitle(safeTitle)
    .setDescription(`${safeBody}${sourceLine}`)
    .setFooter({ text: `M3RGEEN News • ${gameConfig.displayTitle}` })
    .setTimestamp(publishedDate);

  let attachment = null;
  if (hasLogo) {
    embed.setThumbnail(`attachment://${gameConfig.logoFile}`);
    attachment = new AttachmentBuilder(logoPath, { name: gameConfig.logoFile });
  }

  return { embed, attachment, hasLogo, logoPath };
}

export async function handleGameNewsApi(req, res, parsedUrl, client) {
  const pathname = parsedUrl.pathname;
  const isTestRoute =
    pathname === "/api/game-news/test" ||
    parsedUrl.searchParams.get("dry_run") === "true";

  // Allow GET /api/game-news/test only to show concise schema/health for authenticated callers, require POST otherwise
  if (req.method !== "POST") {
    return sendJson(res, 405, {
      success: false,
      error: "Method Not Allowed. Use POST with JSON body.",
      supported_games: Object.keys(SUPPORTED_GAMES),
    });
  }

  // 1. Authenticate
  const rawKey = extractApiKey(req);
  const auth = await verifyApiKey(rawKey);
  if (!auth.valid) {
    return sendJson(res, 401, {
      success: false,
      error: "Unauthorized. Provide a valid Bearer token in Authorization header or X-API-Key header.",
    });
  }

  // 2. Parse & validate JSON payload
  let payload;
  try {
    payload = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, {
      success: false,
      error: err.message,
    });
  }

  const validation = validatePayload(payload);
  if (!validation.valid) {
    return sendJson(res, 400, {
      success: false,
      error: "Validation failed",
      details: validation.errors,
      supported_games: Object.keys(SUPPORTED_GAMES),
    });
  }

  const data = validation.data;
  await initGameNewsApiDB();

  // 3. Build embed preview & verify logo + channel resolution
  const { embed, attachment, hasLogo } = buildGameNewsEmbed(data);
  const existing = await query(
    `SELECT news_id, channel_id, discord_message_id, status, delivered_at FROM game_news_deliveries WHERE news_id = $1 LIMIT 1`,
    [data.id]
  );
  const alreadyExists = existing.rows[0] || null;

  const targetChannel = client?.isReady?.()
    ? client.channels.cache.get(data.gameConfig.channelId) ||
      (await client.channels.fetch(data.gameConfig.channelId).catch(() => null))
    : null;

  // 4. Dry-run / Test route: NEVER writes to DB or posts to Discord
  if (isTestRoute) {
    return sendJson(res, 200, {
      success: true,
      dry_run: true,
      posted_to_discord: false,
      would_be_duplicate: Boolean(alreadyExists),
      existing_delivery: alreadyExists
        ? {
            news_id: alreadyExists.news_id,
            channel_id: alreadyExists.channel_id,
            discord_message_id: alreadyExists.discord_message_id,
            delivered_at: alreadyExists.delivered_at,
          }
        : null,
      routing: {
        game: data.gameConfig.canonical,
        channel_id: data.gameConfig.channelId,
        channel_name: targetChannel?.name || data.gameConfig.channelLabel,
        channel_accessible: Boolean(targetChannel && targetChannel.isTextBased()),
        is_announcement_channel: targetChannel?.type === ChannelType.GuildAnnouncement,
        logo_file: data.gameConfig.logoFile,
        logo_found: hasLogo,
      },
      embed_preview: embed.toJSON(),
    });
  }

  // 5. Live Publish: Ensure Discord bot is ready and channel is reachable
  if (!client?.isReady?.()) {
    return sendJson(res, 503, {
      success: false,
      error: "Discord bot client is not ready yet. Please retry shortly.",
    });
  }

  if (!targetChannel || !targetChannel.isTextBased()) {
    return sendJson(res, 502, {
      success: false,
      error: `Target Discord channel ${data.gameConfig.channelId} is not accessible.`,
    });
  }

  // 6. Atomic Deduplication Claim (prevents race-condition double posts)
  const claim = await query(
    `INSERT INTO game_news_deliveries (news_id, game, title, source_url, published_at, channel_id, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'PROCESSING')
     ON CONFLICT (news_id) DO NOTHING
     RETURNING news_id`,
    [
      data.id,
      data.gameConfig.canonical,
      data.title,
      data.sourceUrl,
      data.publishedAtIso,
      data.gameConfig.channelId,
    ]
  );

  if (claim.rowCount === 0) {
    const dupRes = await query(
      `SELECT news_id, channel_id, discord_message_id, status, delivered_at FROM game_news_deliveries WHERE news_id = $1 LIMIT 1`,
      [data.id]
    );
    const dup = dupRes.rows[0] || {};
    return sendJson(res, 200, {
      success: true,
      duplicate: true,
      posted_to_discord: false,
      news_id: data.id,
      game: data.gameConfig.canonical,
      channel_id: dup.channel_id || data.gameConfig.channelId,
      discord_message_id: dup.discord_message_id || null,
      delivered_at: dup.delivered_at || null,
    });
  }

  // 7. Publish Embed to Discord (no pings) and crosspost if Announcement channel
  try {
    const sendPayload = {
      embeds: [embed],
      allowedMentions: { parse: [] },
    };
    if (attachment) {
      sendPayload.files = [attachment];
    }

    const sentMsg = await targetChannel.send(sendPayload);

    let crossposted = false;
    if (targetChannel.type === ChannelType.GuildAnnouncement) {
      try {
        await sentMsg.crosspost();
        crossposted = true;
      } catch (cpErr) {
        console.warn(`[GameNewsAPI] Crosspost skipped for ${data.id}: ${cpErr.message}`);
      }
    }

    await query(
      `UPDATE game_news_deliveries
       SET status = 'SENT', discord_message_id = $1, crossposted = $2, delivered_at = NOW()
       WHERE news_id = $3`,
      [sentMsg.id, crossposted, data.id]
    );

    return sendJson(res, 201, {
      success: true,
      duplicate: false,
      posted_to_discord: true,
      news_id: data.id,
      game: data.gameConfig.canonical,
      channel_id: targetChannel.id,
      channel_name: targetChannel.name,
      discord_message_id: sentMsg.id,
      message_url: sentMsg.url,
      crossposted,
    });
  } catch (sendErr) {
    console.error(`[GameNewsAPI] Failed to post news ${data.id}:`, sendErr);
    // Roll back deduplication claim so caller can safely retry
    await query(`DELETE FROM game_news_deliveries WHERE news_id = $1 AND status = 'PROCESSING'`, [data.id]).catch(() => {});
    return sendJson(res, 502, {
      success: false,
      error: "Failed to publish message to Discord",
      details: sendErr.message,
    });
  }
}

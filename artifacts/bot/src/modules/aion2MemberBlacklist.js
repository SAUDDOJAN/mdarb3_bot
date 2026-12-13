import { query } from "../database/index.js";

export const AION2_MEMBER_ROLE_ID = "1401376073077231702";
export const DEFAULT_AION2_BLOCK_REASON = "لعدم دعم و تواجد بالسيرفر ودعم الكميونيتي";

let initPromise = null;

export async function initAion2MemberBlacklistDB() {
  if (initPromise) return initPromise;
  initPromise = query(`
    CREATE TABLE IF NOT EXISTS aion2_member_blacklist (
      id BIGSERIAL PRIMARY KEY,
      discord_id VARCHAR(64) NOT NULL UNIQUE,
      character_name TEXT,
      reason TEXT NOT NULL,
      banned_by TEXT DEFAULT 'ADMIN',
      banned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `).catch((err) => {
    initPromise = null;
    console.error("[Aion2MemberBlacklist] DB init error:", err);
    throw err;
  });
  return initPromise;
}

export async function getAion2MemberBlock(discordId) {
  if (!discordId) return null;
  try {
    await initAion2MemberBlacklistDB();
    const res = await query(
      `SELECT discord_id, character_name, reason, banned_at FROM aion2_member_blacklist WHERE discord_id = $1 LIMIT 1`,
      [String(discordId)]
    );
    return res.rows[0] || null;
  } catch (err) {
    console.warn("[Aion2MemberBlacklist] Lookup failed:", err.message);
    return null;
  }
}

export function formatAion2MemberBlockMessage(reason) {
  const finalReason = reason || DEFAULT_AION2_BLOCK_REASON;
  return `⛔ **تم منعك من الحصول على رتبة AION 2 Member والتسجيل في قسم AION 2.**\n• **السبب:** ${finalReason}`;
}

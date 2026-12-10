/**
 * Ludra Voice & Text Channel Crowd Reminder
 * Automatically posts a reminder when a voice channel reaches more than 10 players,
 * or when scheduled in text channels.
 *
 * CRITICAL CONDITION:
 * Always deletes the previous reminder message before sending the new one,
 * so only ONE fresh reminder ever exists in the channel.
 */

const REMINDER_TEXT = `⚠️ **تنويه هام للاعبي لودرا:**

الإدارة **غير مسؤولة عن أي إزعاج** يحدث داخل الرومات الصوتية العامة. 

إذا حاب تلعب أنت وتيمك بهدوء وبدون أي إزعاج، تقدر تنشئ **روم صوتي مؤقت خاص فيك** وتتحكم فيه بالكامل:
(تقفل الروم 🔒 • تحدد العدد 👥 • تضيف وتطرد براحتك ✨).

➕ **إنشاء روم صوتي:** <#1296003817837564016>
⚙️ **أوامر إدارة الروم:** <#1298889609568059464>`;

const COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4 hours cooldown
const channelCooldowns = new Map();
const lastMessagePerChannel = new Map();

/**
 * Deletes any previous reminder sent by the bot in the channel
 */
async function deletePreviousReminder(channel) {
  try {
    // 1. Check in-memory cached message ID
    const cachedId = lastMessagePerChannel.get(channel.id);
    if (cachedId) {
      const oldMsg = await channel.messages.fetch(cachedId).catch(() => null);
      if (oldMsg) {
        await oldMsg.delete().catch(() => {});
        console.log(`[LudraVoiceReminder] Deleted cached previous reminder (${cachedId}) in #${channel.name}`);
      }
    }

    // 2. Fallback scan: Search last 15 messages in case bot restarted
    const recentMessages = await channel.messages.fetch({ limit: 15 }).catch(() => null);
    if (recentMessages) {
      for (const msg of recentMessages.values()) {
        if (
          msg.author?.id === channel.client.user.id &&
          msg.content &&
          msg.content.includes("تنويه هام للاعبي لودرا")
        ) {
          await msg.delete().catch(() => {});
          console.log(`[LudraVoiceReminder] Deleted discovered old reminder (${msg.id}) in #${channel.name}`);
        }
      }
    }
  } catch (err) {
    console.warn(`[LudraVoiceReminder] Warning cleaning old reminder in #${channel.name}:`, err.message);
  }
}

/**
 * Voice state trigger (> 10 players)
 */
export async function handleLudraVoiceReminder(oldState, newState) {
  try {
    const channel = newState.channel;
    if (!channel || !channel.isVoiceBased()) return;

    // Only apply to M3RGEEN guild
    if (newState.guild.id !== "861355983975874601") return;

    // Trigger condition: gathering of more than 10 players
    const memberCount = channel.members.size;
    if (memberCount <= 10) return;

    // Check cooldown
    const now = Date.now();
    const lastSent = channelCooldowns.get(channel.id) || 0;
    if (now - lastSent < COOLDOWN_MS) return;

    // Update cooldown
    channelCooldowns.set(channel.id, now);

    // 1. Delete previous reminder first!
    await deletePreviousReminder(channel);

    // 2. Send the fresh reminder
    const sentMsg = await channel.send(REMINDER_TEXT).catch((err) => {
      console.warn(`[LudraVoiceReminder] Could not send to #${channel.name}: ${err.message}`);
      return null;
    });

    if (sentMsg) {
      lastMessagePerChannel.set(channel.id, sentMsg.id);
      console.log(`[LudraVoiceReminder] Sent fresh reminder to voice channel #${channel.name} (${channel.id}) with ${memberCount} members. (Msg ID: ${sentMsg.id})`);
    }
  } catch (err) {
    console.error("[LudraVoiceReminder] Error:", err);
  }
}

/**
 * Helper to send/refresh reminder in text channels while deleting old message
 */
export async function sendTextReminderWithClean(channel) {
  if (!channel || !channel.isTextBased()) return null;
  await deletePreviousReminder(channel);
  const sent = await channel.send(REMINDER_TEXT).catch(() => null);
  if (sent) {
    lastMessagePerChannel.set(channel.id, sent.id);
  }
  return sent;
}

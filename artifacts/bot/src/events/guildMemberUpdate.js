import { AuditLogEvent, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { handleGuildMemberTimeoutTransition } from "../modules/timeoutCleaner.js";

const SAGE_GUILD_ID = "1507696012410749030";
const VISITOR_ROLE_ID = "1508443474960060487";
const DOC_CHANNEL_ID = "1508489408251171080";
const RULES_LINK = "https://discord.com/channels/1507696012410749030/1507701269035225188";

export default {
  name: "guildMemberUpdate",
  once: false,
  async execute(oldMember, newMember) {
    // ── 0. Auto-purge recent messages across all channels on any new timeout ──
    try {
      await handleGuildMemberTimeoutTransition(oldMember, newMember);
    } catch (timeoutErr) {
      console.error("[TimeoutCleaner] Error in guildMemberUpdate hook:", timeoutErr);
    }

    // ── 1. Anti-Nickname Tamper Enforcement (M3RGEEN & SAGE) ─────────────────
    try {
      const isStaffOrAdmin =
        newMember.permissions.has(PermissionFlagsBits.Administrator) ||
        newMember.permissions.has(PermissionFlagsBits.ManageGuild) ||
        newMember.permissions.has(PermissionFlagsBits.ManageNicknames);

      if (!isStaffOrAdmin && oldMember.nickname !== newMember.nickname && newMember.nickname !== null) {
        // Check Audit Log to allow nickname changes made by an Admin/Staff/Bot (executor !== target)
        let changedByStaffOrBot = false;
        try {
          const auditLogs = await newMember.guild.fetchAuditLogs({
            type: AuditLogEvent.MemberUpdate,
            limit: 5,
          });
          const entry = auditLogs.entries.find(
            (e) =>
              e.targetId === newMember.id &&
              Date.now() - e.createdTimestamp < 10000 &&
              e.changes?.some((c) => c.key === "nick")
          );
          if (entry && entry.executorId && entry.executorId !== newMember.id) {
            changedByStaffOrBot = true;
          }
        } catch (auditErr) {
          console.warn(`[AntiTamper] Audit log check failed for ${newMember.id}:`, auditErr.message);
        }

        if (!changedByStaffOrBot) {
          console.log(`[AntiTamper] Reverting unauthorized nickname for ${newMember.user.tag} (${newMember.id}) in ${newMember.guild.name}: "${newMember.nickname}" -> "${oldMember.nickname}"`);
          await newMember.setNickname(oldMember.nickname ?? null, "AntiProfileTamper: Nickname changes are disabled").catch(err => {
            console.warn(`[AntiTamper] Failed to revert nickname for ${newMember.id}:`, err.message);
          });
        }
      }
    } catch (tamperErr) {
      console.error("[AntiTamper] Error in nickname guard:", tamperErr);
    }

    // ── 2. Detect Onboarding / Rules Completion (SAGE Alliance) ───────────────
    if (newMember.guild.id === SAGE_GUILD_ID && oldMember.pending === true && newMember.pending === false) {
      try {
        // 2.2 Send Documentation Embed to Triage Channel
        const docChannel = newMember.guild.channels.cache.get(DOC_CHANNEL_ID) 
          ?? await newMember.guild.channels.fetch(DOC_CHANNEL_ID).catch(() => null);

        if (docChannel) {
          const docEmbed = new EmbedBuilder()
            .setColor(0x2b2d31)
            .setTitle("📄 تقرير دخول جديد صامت")
            .setThumbnail(newMember.user.displayAvatarURL({ dynamic: true }))
            .addFields(
              { name: "👤 العضو", value: `<@${newMember.id}> (${newMember.user.tag})`, inline: true },
              { name: "📅 تاريخ إنشاء الحساب", value: `<t:${Math.floor(newMember.user.createdTimestamp / 1000)}:R>`, inline: true },
              { name: "📥 وقت الدخول", value: `<t:${Math.floor(Date.now() / 1000)}:f>`, inline: false }
            )
            .setFooter({ text: `User ID: ${newMember.id} | ملاحظة: إجابات الأونبوردنج غير متاحة برمجياً عبر ديسكورد.` })
            .setTimestamp();

          await docChannel.send({ embeds: [docEmbed] });
        }

        // 2.3 Send Formal Welcome DM
        const welcomeEmbed = new EmbedBuilder()
          .setColor(0xd4af37)
          .setTitle("🛡️ مرحباً بك في تحالف Siege Alliance")
          .setDescription(
            `أهلاً بك **${newMember.user.username}** في سيرفر القيادة والعمليات.\n\n` +
            `تم منحك صلاحية الوصول المبدئية (زائر). يُرجى قراءة القوانين والتعليمات لتجنب المخالفات، حيث نطبق سياسة **Zero Tolerance** لأي مشادات علنية.\n\n` +
            `**[ 🔗 اضغط هنا لقراءة القوانين والتعليمات الميدانية ](${RULES_LINK})**`
          )
          .setFooter({ text: "إدارة تحالف Siege Alliance" })
          .setTimestamp();

        await newMember.send({ embeds: [welcomeEmbed] }).catch(() => {
          console.warn(`[SageOnboarding] Could not DM user ${newMember.id} (DMs might be closed).`);
        });

        console.log(`[SageOnboarding] Processed silent entry for ${newMember.user.tag}.`);
      } catch (error) {
        console.error("[SageOnboarding] Error during triage:", error);
      }
    }

    // ── 3. Throne and Liberty Member Count Sync ────────────────────────────────
    if (newMember.guild.id === "861355983975874601") {
      const TL_MEMBER_ROLE_ID = "1292754458492796982";
      const oldHasTL = oldMember.roles.cache.has(TL_MEMBER_ROLE_ID);
      const newHasTL = newMember.roles.cache.has(TL_MEMBER_ROLE_ID);

      // Use size difference as fallback when cache might be stale
      const tlRoleChanged = oldHasTL !== newHasTL || oldMember.roles.cache.size !== newMember.roles.cache.size;
      if (tlRoleChanged && (oldHasTL || newHasTL)) {
        try {
          const { updateTLMemberCount } = await import("../modules/throneliberty.js");
          await updateTLMemberCount(newMember.client);
        } catch (err) {
          console.error("[TL] Error triggering count update from guildMemberUpdate:", err);
        }
      }
    }

    // ── 4. Guild Wars 2 Member Count Sync ─────────────────────────────────────
    // Compare role sets — Discord.js cache is unreliable for oldMember roles
    // so we detect any role change by checking set difference
    const GW2_ROLE_ID = "1511293343353667656";
    const oldRoleIds = new Set(oldMember.roles.cache.keys());
    const newRoleIds = new Set(newMember.roles.cache.keys());
    const rolesChanged =
      [...oldRoleIds].some(id => !newRoleIds.has(id)) ||
      [...newRoleIds].some(id => !oldRoleIds.has(id));

    if (rolesChanged && (newRoleIds.has(GW2_ROLE_ID) || oldRoleIds.has(GW2_ROLE_ID))) {
      try {
        const { updateGW2MemberCount } = await import("../modules/guildwars2.js");
        await updateGW2MemberCount(newMember.client);
      } catch (err) {
        console.error("[GW2] Error triggering count update from guildMemberUpdate:", err);
      }
    }
  },
};

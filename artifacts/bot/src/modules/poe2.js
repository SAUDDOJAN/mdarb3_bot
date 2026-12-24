import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const POE2_CONFIG = {
  guildId: "861355983975874601",
  m3rgeenRoleId: "1262605914918359140",
  roleId: "1585772119835283489",
  categoryId: "1585772125409513592",
  joinChannelId: "1585772129411145801",
  chatChannelId: "1585772131239591936",
  forumChannelId: "1585772133668225046",
  voiceCategoryId: "1585772137590030387",
  voice1Id: "1585772140333105220",
  voice2Id: "1585772142581121064",
  accentColor: 0xc87d28,
};

export function buildPoe2JoinPayload(guild) {
  const bannerPath = path.resolve(__dirname, "../../assets/poe2_banner.jpg");
  const files = [];

  const embed = new EmbedBuilder()
    .setColor(POE2_CONFIG.accentColor)
    .setTitle("⚜️ بوابة الانضمام — Path of Exile 2")
    .setDescription(
      [
        "مرحباً بك في قسم **Path of Exile 2** الخاص بمجتمع **معرقين**! 🔥",
        "اضغط على زر الانضمام بالأسفل لتحصل فوراً على رتبة **Path of Exile 2** وتفتح لك كافة رومات القسم.",
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
      ].join("\n")
    )
    .addFields(
      {
        name: "🔓 ماذا سيُفتح لك بعد الانضمام؟",
        value: [
          `• 💬 **شات اللعبة:** <#${POE2_CONFIG.chatChannelId}> للسوالف وتنسيق البارتيات واللوت.`,
          `• ❓ **الأسئلة والاستفسارات:** <#${POE2_CONFIG.forumChannelId}> منتدى منظم للبيلدات، الكلاسات، التريدنج، والكرافتنج.`,
          `• 🔊 **الصوتيات الخاصة:** <#${POE2_CONFIG.voice1Id}> و <#${POE2_CONFIG.voice2Id}> داخل قسم الصوتيات.`,
        ].join("\n"),
        inline: false,
      },
      {
        name: "📜 تنبيه سريع",
        value:
          "الالتزام بقوانين السيرفر والاحترام المتبادل أساس مجتمعنا — يمكنك مغادرة القسم في أي وقت بإعادة الضغط على الزر.",
        inline: false,
      }
    )
    .setFooter({
      text: "Path of Exile 2 • M3RGEEN Gaming Community",
      iconURL: guild?.iconURL({ size: 256 }) || undefined,
    });

  if (fs.existsSync(bannerPath)) {
    files.push(new AttachmentBuilder(bannerPath, { name: "poe2_banner.jpg" }));
    embed.setImage("attachment://poe2_banner.jpg");
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("poe2:join")
      .setLabel("الانضمام لقسم Path of Exile 2")
      .setEmoji("⚜️")
      .setStyle(ButtonStyle.Success)
  );

  return { embeds: [embed], components: [row], files };
}

export async function handleInteraction(interaction) {
  if (!interaction.isButton()) return;

  const [, action] = interaction.customId.split(":");
  const member = interaction.member;
  const guild = interaction.guild;

  if (!guild || !member) return;

  const role = guild.roles.cache.get(POE2_CONFIG.roleId) ||
    (await guild.roles.fetch(POE2_CONFIG.roleId).catch(() => null));

  if (!role) {
    await interaction.reply({
      content: "❌ لم يتم العثور على رتبة Path of Exile 2 حالياً، يرجى إبلاغ الإدارة.",
      flags: 64,
    });
    return;
  }

  if (action === "join") {
    await interaction.deferReply({ flags: 64 });

    const isAdmin = member.permissions?.has(PermissionFlagsBits.Administrator) === true;
    const hasM3rgeen = member.roles?.cache?.has(POE2_CONFIG.m3rgeenRoleId) === true;

    if (!isAdmin && !hasM3rgeen) {
      await interaction.editReply({
        content:
          "⛔ يجب تفعيل عضويتك أولاً والحصول على رتبة **🔥 المعرقين** من روم القوانين قبل الانضمام لقسم Path of Exile 2.",
      });
      return;
    }

    if (member.roles.cache.has(role.id)) {
      const leaveRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("poe2:leave")
          .setLabel("مغادرة القسم وإزالة الرتبة")
          .setEmoji("🚪")
          .setStyle(ButtonStyle.Secondary)
      );

      await interaction.editReply({
        content: [
          `⚜️ أنت منضم بالفعل لقسم **${role.name}**!`,
          `• 💬 الشات: <#${POE2_CONFIG.chatChannelId}>`,
          `• ❓ الأسئلة والاستفسارات: <#${POE2_CONFIG.forumChannelId}>`,
          `• 🔊 الصوتيات: <#${POE2_CONFIG.voice1Id}> • <#${POE2_CONFIG.voice2Id}>`,
          "",
          "إذا حاب تخفي القسم وتزيل الرتبة، اضغط الزر بالأسفل:",
        ].join("\n"),
        components: [leaveRow],
      });
      return;
    }

    await member.roles.add(role, "Path of Exile 2 Self-Join");

    await interaction.editReply({
      content: [
        `⚜️ **أهلاً بك في Wraeclast!** تم منحك رتبة **${role.name}** بنجاح وفتح لك القسم بالكامل:`,
        `• 💬 **الشات:** <#${POE2_CONFIG.chatChannelId}>`,
        `• ❓ **الأسئلة والاستفسارات:** <#${POE2_CONFIG.forumChannelId}>`,
        `• 🔊 **الصوتيات:** <#${POE2_CONFIG.voice1Id}> • <#${POE2_CONFIG.voice2Id}>`,
      ].join("\n"),
    });
    return;
  }

  if (action === "leave") {
    await interaction.deferUpdate();

    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role, "Path of Exile 2 Self-Leave");
      await interaction.editReply({
        content: `🚪 تمت إزالة رتبة **${role.name}** وإخفاء القسم بنجاح. يمكنك العودة والانضمام في أي وقت.`,
        components: [],
      });
    } else {
      await interaction.editReply({
        content: `ℹ️ لا تملك رتبة **${role.name}** حالياً.`,
        components: [],
      });
    }
  }
}

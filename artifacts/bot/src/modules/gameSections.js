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

const M3RGEEN_ROLE_ID = "1262605914918359140";

export const GAME_SECTIONS = {
  aac: {
    key: "aac",
    name: "ArcheAge Chronicles",
    arabicName: "آرك إيج كرونيكلز",
    emoji: "⚔️",
    accentColor: 0x6c5ce7,
    bannerFile: "archeage_chronicles_banner.jpg",
    roleId: "1586340430986084352",
    categoryId: "1586340433905057893",
    joinChannelId: "1586340440733519903",
    chatChannelId: "1586340442985857206",
    forumChannelId: "1586340445213032538",
    voiceCategoryId: "1586340447125512292",
    voice1Id: "1586340449310871728",
    voice2Id: "1586340451194249298",
    chatDesc: "للسوالف وتنسيق الريدات والدنجنات ومغامرات Auroria.",
    forumDesc: "منتدى منظم للأسلحة والكلاسات والريدات والهاوسنج والكرافتنج.",
    welcomeLine: "أهلاً بك في عالم Auroria!",
  },
  aas: {
    key: "aas",
    name: "ArcheAge S",
    displayTitle: "ArcheAge S: Strait of Freedom",
    arabicName: "آرك إيج إس",
    emoji: "⚓",
    accentColor: 0x1abc9c,
    bannerFile: "archeage_s_banner.jpg",
    roleId: "1586340453031223326",
    categoryId: "1586340454444564573",
    joinChannelId: "1586340459557687306",
    chatChannelId: "1586340461839388732",
    forumChannelId: "1586340463554863175",
    voiceCategoryId: "1586340465370865666",
    voice1Id: "1586340467832918016",
    voice2Id: "1586340469791662212",
    chatDesc: "للسوالف وتنسيق الإبحار والتجارة ومتابعة الاختبارات.",
    forumDesc: "منتدى منظم للسفن والبحر والكلاسات والتجارة وأخبار الاختبارات.",
    welcomeLine: "أهلاً بك على متن Strait of Freedom!",
  },
  gw3: {
    key: "gw3",
    name: "Guild Wars 3",
    arabicName: "قيلد وورز 3",
    emoji: "🦅",
    accentColor: 0xe84393,
    bannerFile: "guild_wars_3_banner.jpg",
    roleId: "1586340471368843314",
    categoryId: "1586340473814122658",
    joinChannelId: "1586340480319357031",
    chatChannelId: "1586340482550730782",
    forumChannelId: "1586340484438171809",
    voiceCategoryId: "1586340485935661191",
    voice1Id: "1586340488452116620",
    voice2Id: "1586340490436153404",
    chatDesc: "للسوالف وكشف الأعراق والكلاسات ومكافآت Hall of Monuments.",
    forumDesc: "منتدى منظم للأعراق والكلاسات والبيلدات وHall of Monuments والأخبار.",
    welcomeLine: "أهلاً بك في عالم Guild Wars 3!",
  },
  co: {
    key: "co",
    name: "Chrono Odyssey",
    arabicName: "كرونو أوديسي",
    emoji: "⏳",
    accentColor: 0xd35400,
    bannerFile: "chrono_odyssey_banner.jpg",
    roleId: "1586340492235243580",
    categoryId: "1586340495427375155",
    joinChannelId: "1586340502817742908",
    chatChannelId: "1586340504763891805",
    forumChannelId: "1586340506957250573",
    voiceCategoryId: "1586340509469904906",
    voice1Id: "1586340512615501935",
    voice2Id: "1586340514696011836",
    chatDesc: "للسوالف ومتابعة التطوير والاختبارات وتكوين الفرق.",
    forumDesc: "منتدى منظم للكلاسات والبيلدات والأداء والدنجنات وأخبار البيتا.",
    welcomeLine: "أهلاً بك في رحلة الزمن — Chrono Odyssey!",
  },
};

export function buildGameJoinPayload(sectionKey, guild) {
  const cfg = GAME_SECTIONS[sectionKey];
  if (!cfg) throw new Error(`Unknown game section: ${sectionKey}`);

  const titleName = cfg.displayTitle || cfg.name;
  const bannerPath = path.resolve(__dirname, "../../assets", cfg.bannerFile);
  const files = [];

  const embed = new EmbedBuilder()
    .setColor(cfg.accentColor)
    .setTitle(`${cfg.emoji} بوابة الانضمام — ${titleName}`)
    .setDescription(
      [
        `مرحباً بك في قسم **${titleName}** الخاص بمجتمع **معرقين**! 🔥`,
        `اضغط على زر الانضمام بالأسفل لتحصل فوراً على رتبة **${cfg.name}** وتفتح لك كافة رومات القسم.`,
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
      ].join("\n")
    )
    .addFields(
      {
        name: "🔓 ماذا سيُفتح لك بعد الانضمام؟",
        value: [
          `• 💬 **شات اللعبة:** <#${cfg.chatChannelId}> ${cfg.chatDesc}`,
          `• ❓ **الأسئلة والاستفسارات:** <#${cfg.forumChannelId}> ${cfg.forumDesc}`,
          `• 🔊 **الصوتيات الخاصة:** <#${cfg.voice1Id}> و <#${cfg.voice2Id}> داخل قسم الصوتيات.`,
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
      text: `${titleName} • M3RGEEN Gaming Community`,
      iconURL: guild?.iconURL({ size: 256 }) || undefined,
    });

  if (fs.existsSync(bannerPath)) {
    files.push(new AttachmentBuilder(bannerPath, { name: cfg.bannerFile }));
    embed.setImage(`attachment://${cfg.bannerFile}`);
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${cfg.key}:join`)
      .setLabel(`الانضمام لقسم ${cfg.name}`)
      .setEmoji(cfg.emoji)
      .setStyle(ButtonStyle.Success)
  );

  return { embeds: [embed], components: [row], files };
}

export async function handleInteraction(interaction) {
  if (!interaction.isButton()) return;

  const [sectionKey, action] = interaction.customId.split(":");
  const cfg = GAME_SECTIONS[sectionKey];
  if (!cfg) return;

  const member = interaction.member;
  const guild = interaction.guild;
  if (!guild || !member) return;

  const role =
    guild.roles.cache.get(cfg.roleId) ||
    (await guild.roles.fetch(cfg.roleId).catch(() => null));

  if (!role) {
    await interaction.reply({
      content: `❌ لم يتم العثور على رتبة ${cfg.name} حالياً، يرجى إبلاغ الإدارة.`,
      flags: 64,
    });
    return;
  }

  if (action === "join") {
    await interaction.deferReply({ flags: 64 });

    const isAdmin =
      member.permissions?.has(PermissionFlagsBits.Administrator) === true;
    const hasM3rgeen = member.roles?.cache?.has(M3RGEEN_ROLE_ID) === true;

    if (!isAdmin && !hasM3rgeen) {
      await interaction.editReply({
        content: `⛔ يجب تفعيل عضويتك أولاً والحصول على رتبة **🔥 المعرقين** من روم القوانين قبل الانضمام لقسم ${cfg.name}.`,
      });
      return;
    }

    if (member.roles.cache.has(role.id)) {
      const leaveRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${cfg.key}:leave`)
          .setLabel("مغادرة القسم وإزالة الرتبة")
          .setEmoji("🚪")
          .setStyle(ButtonStyle.Secondary)
      );

      await interaction.editReply({
        content: [
          `${cfg.emoji} أنت منضم بالفعل لقسم **${role.name}**!`,
          `• 💬 الشات: <#${cfg.chatChannelId}>`,
          `• ❓ الأسئلة والاستفسارات: <#${cfg.forumChannelId}>`,
          `• 🔊 الصوتيات: <#${cfg.voice1Id}> • <#${cfg.voice2Id}>`,
          "",
          "إذا حاب تخفي القسم وتزيل الرتبة، اضغط الزر بالأسفل:",
        ].join("\n"),
        components: [leaveRow],
      });
      return;
    }

    await member.roles.add(role, `${cfg.name} Self-Join`);

    await interaction.editReply({
      content: [
        `${cfg.emoji} **${cfg.welcomeLine}** تم منحك رتبة **${role.name}** بنجاح وفتح لك القسم بالكامل:`,
        `• 💬 **الشات:** <#${cfg.chatChannelId}>`,
        `• ❓ **الأسئلة والاستفسارات:** <#${cfg.forumChannelId}>`,
        `• 🔊 **الصوتيات:** <#${cfg.voice1Id}> • <#${cfg.voice2Id}>`,
      ].join("\n"),
    });
    return;
  }

  if (action === "leave") {
    await interaction.deferUpdate();

    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role, `${cfg.name} Self-Leave`);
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

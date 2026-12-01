// Один запуск: публикует объявления в группы, где подошло время, и отвечает
// на комментарии под ними. Запускать раз в час (планировщик задач / облако).
// --dry-run — только показать решения, ничего не отправлять.
import { debugShot, openProfile, randomBetween, sleep } from "./browser.js";
import { loadAd, loadGroups, loadReplies, loadSettings } from "./config.js";
import { loadJournal, postsOf, saveJournal } from "./journal.js";
import { platforms } from "./platforms/index.js";
import { chooseAnswer } from "./replies.js";
import { writeReport } from "./report.js";
import { decide } from "./scheduler.js";
import { localParts } from "./time.js";

const dryRun = process.argv.includes("--dry-run");
const settings = loadSettings();
const groups = loadGroups(settings);
const journal = loadJournal();
const now = new Date();
const stamp = new Intl.DateTimeFormat("ru-RU", {
  timeZone: settings.timezone,
  dateStyle: "short",
  timeStyle: "short",
}).format(now);
const report = [`## Выкладка — ${stamp} (местное)${dryRun ? " — ПРОБНЫЙ ПРОГОН" : ""}`];

if (settings.paused) {
  report.push("Выкладка на паузе (paused: true в config/settings.yaml).");
  writeReport(report);
  process.exit(0);
}

const ad = loadAd();
const decisions = groups.map((g) => ({ group: g, ...decide(g, journal, settings, now) }));
const due = decisions.filter((d) => d.due).slice(0, settings.limits.maxPostsPerRun);

report.push("", "### Решения по группам");
for (const d of decisions) {
  const mark = due.includes(d) ? "→ публикуем" : `— ${d.reason}`;
  report.push(`- ${d.group.platform} / ${d.group.town} (${d.group.id}) ${mark}`);
}

const replyCandidates = groups.filter((g) => {
  const last = postsOf(journal, g.id).at(-1);
  return settings.replies.enabled && last && now - new Date(last.at) < settings.replies.lookbackHours * 3_600_000;
});

if (!dryRun) {
  const results = [];
  const answered = [];
  const replies = loadReplies();
  const platformNames = new Set([
    ...due.map((d) => d.group.platform),
    ...replyCandidates.map((g) => g.platform),
  ]);
  for (const name of platformNames) {
    const platform = platforms[name];
    const { context, page } = await openProfile(name);
    try {
      await page.goto(platform.HOME, { waitUntil: "domcontentloaded" });
      await sleep(8000);
      if (!(await platform.isLoggedIn(page))) {
        results.push(`- ❌ ${name}: нет входа в аккаунт — нужен повторный вход по QR`);
        continue;
      }
      // 1. Публикации
      for (const d of due.filter((x) => x.group.platform === name)) {
        const g = d.group;
        try {
          await platform.openGroup(page, g.url);
          const { messageRef } = await platform.post(page, ad);
          journal.posts.push({ groupId: g.id, at: new Date().toISOString(), ok: true, window: d.window, messageRef });
          results.push(`- ✅ ${name} / ${g.town}: объявление опубликовано`);
        } catch (error) {
          const shot = await debugShot(page, `${g.id}-post`);
          journal.posts.push({ groupId: g.id, at: new Date().toISOString(), ok: false, error: error.message });
          results.push(`- ❌ ${name} / ${g.town}: ${error.message} (скриншот: ${shot})`);
        }
        saveJournal(journal);
        await sleep(randomBetween(settings.limits.pauseBetweenPostsSec) * 1000);
      }
      // 2. Ответы на комментарии
      for (const g of replyCandidates.filter((x) => x.platform === name)) {
        if (answered.length >= settings.replies.maxRepliesPerRun) {
          break;
        }
        try {
          await platform.openGroup(page, g.url);
          const since = new Date(postsOf(journal, g.id).at(-1).at).getTime();
          const comments = await platform.findComments(page, ad.text);
          for (const c of comments) {
            const key = `${g.id}:${c.ref}`;
            if (journal.handledComments[key] || c.at < since || answered.length >= settings.replies.maxRepliesPerRun) {
              continue;
            }
            const answer = chooseAnswer(c.text, replies);
            journal.handledComments[key] = { at: new Date().toISOString(), answered: Boolean(answer) };
            if (answer) {
              await platform.replyTo(page, c.ref, answer);
              journal.replies.push({ groupId: g.id, commentRef: c.ref, at: new Date().toISOString() });
              answered.push(`- 💬 ${name} / ${g.town}: «${c.text.slice(0, 80)}» → «${answer.slice(0, 60)}…»`);
            } else {
              answered.push(`- 👀 ${name} / ${g.town}: «${c.text.slice(0, 80)}» — без ответа (не вопрос или негатив, посмотрите сами)`);
            }
            saveJournal(journal);
          }
        } catch (error) {
          results.push(`- ⚠️ ${name} / ${g.town}: комментарии не проверены — ${error.message}`);
        }
      }
    } finally {
      await context.close();
    }
  }
  report.push("", "### Результат", ...(results.length ? results : ["- публикаций в этот запуск не было"]));
  if (answered.length) {
    report.push("", "### Комментарии", ...answered);
  }
}

const today = localParts(now, settings.timezone).day;
const todayPosts = journal.posts.filter((p) => p.ok && localParts(new Date(p.at), settings.timezone).day === today);
report.push("", `Всего за сегодня опубликовано: ${todayPosts.length}`);
writeReport(report);

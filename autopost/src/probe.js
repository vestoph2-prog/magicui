// Проверка групп без публикации: открывается ли группа, можно ли в неё писать,
// и когда в ней наиболее активны люди (для выбора времени выкладки).
import { windowsFromTimestamps } from "./activity.js";
import { debugShot, openProfile, sleep } from "./browser.js";
import { loadGroups, loadSettings } from "./config.js";
import { loadJournal, saveJournal } from "./journal.js";
import { platforms } from "./platforms/index.js";
import { writeReport } from "./report.js";

const only = process.argv[2];
const settings = loadSettings();
const journal = loadJournal();
const groups = loadGroups(settings).filter((g) => g.url && (!only || g.platform === only || g.id === only));
const report = ["## Проверка групп"];

for (const name of new Set(groups.map((g) => g.platform))) {
  const platform = platforms[name];
  const { context, page } = await openProfile(name);
  try {
    await page.goto(platform.HOME, { waitUntil: "domcontentloaded" });
    await sleep(8000);
    if (!(await platform.isLoggedIn(page))) {
      report.push(`- ❌ ${name}: нет входа в аккаунт`);
      continue;
    }
    for (const g of groups.filter((x) => x.platform === name)) {
      try {
        await platform.openGroup(page, g.url);
        const ts = await platform.recentTimestamps(page);
        const windows = windowsFromTimestamps(ts, settings.timezone);
        if (windows) {
          journal.activity[g.id] = { windows, sample: ts.length, at: new Date().toISOString() };
        }
        const shot = await debugShot(page, `${g.id}-probe`);
        const w = windows ? windows.map((x) => `${x.from}–${x.to}`).join(", ") : "мало данных, окна по умолчанию";
        report.push(`- ✅ ${name} / ${g.town}: писать можно; сообщений в выборке ${ts.length}; окна: ${w} (${shot})`);
      } catch (error) {
        const shot = await debugShot(page, `${g.id}-probe`);
        report.push(`- ❌ ${name} / ${g.town}: ${error.message} (${shot})`);
      }
    }
  } finally {
    await context.close();
  }
}
saveJournal(journal);
writeReport(report);

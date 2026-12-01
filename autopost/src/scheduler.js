import { postsOf } from "./journal.js";
import { localParts, toMinutes } from "./time.js";

const HOUR_MS = 3_600_000;

// Окна группы: из снятой статистики активности, иначе общие по умолчанию.
export const windowsFor = (group, journal, settings) =>
  journal.activity?.[group.id]?.windows ?? settings.defaultWindows;

/**
 * Решает, публиковать ли в группу прямо сейчас.
 * Внутри окна момент выбирается случайно, но к концу окна публикация
 * гарантированно случится (запуски идут раз в час).
 */
export const decide = (group, journal, settings, now = new Date(), rnd = Math.random) => {
  if (!group.enabled) {
    return { due: false, reason: "группа выключена" };
  }
  if (!group.url) {
    return { due: false, reason: "нет ссылки на группу" };
  }
  const tz = settings.timezone;
  const { day, minutes } = localParts(now, tz);
  const posts = postsOf(journal, group.id);
  const today = posts.filter((p) => localParts(new Date(p.at), tz).day === day);
  if (today.length >= group.maxPostsPerDay) {
    return { due: false, reason: `лимит ${group.maxPostsPerDay}/сутки уже выбран` };
  }
  const last = posts.at(-1);
  if (last) {
    const hours = (now - new Date(last.at)) / HOUR_MS;
    if (hours < group.minHoursBetweenPosts) {
      return {
        due: false,
        reason: `с прошлой публикации ${hours.toFixed(1)} ч < ${group.minHoursBetweenPosts} ч`,
      };
    }
  }
  const windows = windowsFor(group, journal, settings);
  const used = new Set(today.map((p) => p.window));
  // Окна по кругу: каждое следующее объявление — в следующем окне после прошлого
  // (утро → обед → вечер → утро …), чтобы его видели разные люди.
  // Окно пропускается, если до его конца не набирается минимальный интервал.
  const startIdx = last?.window === undefined ? 0 : (last.window + 1) % windows.length;
  const dayStart = now.getTime() - minutes * 60_000;
  const target = windows
    .map((_, k) => (startIdx + k) % windows.length)
    .filter((i) => !used.has(i))
    .find((i) => {
      const end = dayStart + toMinutes(windows[i].to) * 60_000;
      return end > now.getTime() && (!last || end - new Date(last.at) > group.minHoursBetweenPosts * HOUR_MS);
    });
  if (target === undefined) {
    return { due: false, reason: "сегодня подходящих окон больше нет" };
  }
  const w = windows[target];
  const lastOk = last ? new Date(last.at).getTime() + group.minHoursBetweenPosts * HOUR_MS : 0;
  if (minutes < toMinutes(w.from) || now.getTime() < lastOk) {
    return { due: false, reason: `ждём окна ${w.from}–${w.to}` };
  }
  const current = target;
  const leftHours = Math.max(1, Math.ceil((toMinutes(windows[current].to) - minutes) / 60));
  if (rnd() > 1 / leftHours) {
    return { due: false, reason: "окно открыто, выбран более поздний момент" };
  }
  return { due: true, window: current };
};

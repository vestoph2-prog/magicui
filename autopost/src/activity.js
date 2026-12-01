import { localParts } from "./time.js";

const pad = (h) => `${String(h).padStart(2, "0")}:00`;

/**
 * По времени сообщений в группе находит 3 самых активных часа (не ближе 3 ч
 * друг к другу, с 07 до 22) и делает из них двухчасовые окна для публикации.
 */
export const windowsFromTimestamps = (timestampsSec, timeZone) => {
  if (timestampsSec.length < 30) {
    return null;
  }
  const hist = Array.from({ length: 24 }, () => 0);
  for (const t of timestampsSec) {
    hist[Math.floor(localParts(new Date(t * 1000), timeZone).minutes / 60)] += 1;
  }
  const hours = hist
    .map((count, hour) => ({ hour, count }))
    .filter((h) => h.hour >= 7 && h.hour <= 21)
    .sort((a, b) => b.count - a.count);
  const picked = [];
  for (const h of hours) {
    if (picked.length < 3 && picked.every((p) => Math.abs(p - h.hour) >= 3)) {
      picked.push(h.hour);
    }
  }
  return picked
    .sort((a, b) => a - b)
    .map((h) => ({ from: pad(h), to: pad(Math.min(h + 2, 22)) }));
};

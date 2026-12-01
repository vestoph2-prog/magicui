// Max через веб-версию (web.max.ru). Вход — QR-кодом, профиль в secrets/.
// ВНИМАНИЕ: разметка web.max.ru закрытая и меняется. Селекторы ниже — первая
// версия; их нужно сверить на реальной странице после входа (`npm run probe`).
import { sleep, typeMultiline } from "../browser.js";

export const HOME = "https://web.max.ru/";

const first = async (page, selectors) => {
  for (const s of selectors) {
    const loc = page.locator(s).first();
    if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
      return loc;
    }
  }
  return null;
};

const INPUTS = [
  'div[contenteditable="true"][role="textbox"]',
  'div[contenteditable="true"]',
  "textarea",
];
const MESSAGES = ['[data-index] [class*="message"]', '[class*="message"][class*="bubble"]', '[class*="Message"]'];

export const toWebUrl = (url) => (url.startsWith("http") ? url : `https://${url}`);

// Облачный пароль (двухэтапная проверка) после сканирования QR.
export const needsPassword = async (page) =>
  page.locator('input[type="password"]').first().isVisible().catch(() => false);

export const isLoggedIn = async (page) => {
  const body = await page.innerText("body").catch(() => "");
  if (body.trim().length < 20 || /via QR code|по QR-коду|Sign in|Войти|парол|password/i.test(body)) {
    return false;
  }
  return !(await needsPassword(page)) && (await page.locator("input, [contenteditable]").count()) > 0;
};

export const loginScreenLocator = (page) => page.locator("canvas, svg, img").first();

export const openGroup = async (page, url) => {
  await page.goto(toWebUrl(url), { waitUntil: "domcontentloaded" });
  await sleep(8000);
  if (!(await first(page, INPUTS))) {
    throw new Error("Не найдено поле ввода: группа недоступна для записи или изменилась вёрстка Max");
  }
};

export const post = async (page, { text, image }) => {
  const fileInput = page.locator('input[type="file"]').first();
  if ((await fileInput.count()) > 0) {
    await fileInput.setInputFiles(image);
  } else {
    const chooserPromise = page.waitForEvent("filechooser", { timeout: 10_000 });
    const attach = await first(page, ['button[aria-label*="рикреп"]', 'button[aria-label*="ttach"]']);
    if (!attach) {
      throw new Error("Не найдена кнопка прикрепления файла в Max");
    }
    await attach.click();
    (await chooserPromise).setFiles(image);
  }
  await sleep(3000);
  const input = await first(page, INPUTS);
  await typeMultiline(page, input, text);
  await page.keyboard.press("Enter");
  await sleep(5000);
  return { messageRef: null };
};

export const recentTimestamps = async () => [];

export const findComments = async (page, adText) => {
  const probe = adText.replaceAll(/\s+/g, " ").slice(0, 25);
  const sel = MESSAGES.join(", ");
  return page.$$eval(
    sel,
    (els, needle) =>
      els
        .filter((e) => {
          const quote = e.querySelector('[class*="reply"], [class*="quote"]');
          return quote?.textContent.replaceAll(/\s+/g, " ").includes(needle);
        })
        .map((e, i) => ({
          ref: e.closest("[data-index]")?.dataset.index ?? `idx-${i}`,
          at: Date.now(),
          text: e.innerText.trim(),
        })),
    probe
  );
};

export const replyTo = async () => {
  throw new Error("Ответы в Max включатся после сверки вёрстки на живой странице");
};

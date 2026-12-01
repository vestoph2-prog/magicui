// Telegram через веб-версию (web.telegram.org/k). Вход — QR-кодом, профиль в secrets/.
// ВНИМАНИЕ: селекторы веб-версии меняются; проверяются командой `npm run probe`.
import { sleep, typeMultiline } from "../browser.js";

export const HOME = "https://web.telegram.org/k/";
const CAPTION_LIMIT = 1024;

const INPUT = 'div.input-message-input[contenteditable="true"]:not(.input-field-input-fake)';
const BUBBLE = ".bubble[data-mid]";

// t.me/name, t.me/name/123 (тема/пост), t.me/+hash, t.me/joinchat/hash → адрес веб-версии
export const toWebUrl = (url) => {
  const u = new URL(url.startsWith("http") ? url : `https://${url}`);
  const [first, second] = u.pathname.split("/").filter(Boolean);
  let tg;
  if (first?.startsWith("+")) {
    tg = `tg://join?invite=${first.slice(1)}`;
  } else if (first === "joinchat") {
    tg = `tg://join?invite=${second}`;
  } else if (second) {
    tg = `tg://resolve?domain=${first}&thread=${second}`;
  } else {
    tg = `tg://resolve?domain=${first}`;
  }
  return `${HOME}#?tgaddr=${encodeURIComponent(tg)}`;
};

// Элементы списка чатов есть в DOM и на странице входа, поэтому смотрим на видимость.
export const isLoggedIn = async (page) =>
  !(await page.locator("#auth-pages").isVisible().catch(() => false)) &&
  (await page.locator("#column-left").isVisible().catch(() => false));

// Если у аккаунта включён облачный пароль, после QR веб-версия просит его ввести.
export const needsPassword = async (page) =>
  page.locator('input[type="password"]').first().isVisible().catch(() => false);

export const loginScreenLocator = (page) => page.locator("canvas, .qr-container").first();

export const openGroup = async (page, url) => {
  await page.goto(HOME, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#column-left", { timeout: 45_000 });
  await page.goto(toWebUrl(url), { waitUntil: "domcontentloaded" });
  await page.waitForSelector(`${BUBBLE}, ${INPUT}, .chat-join, .chat-input`, {
    timeout: 45_000,
  });
  await sleep(2500);
  if ((await page.locator(INPUT).count()) === 0) {
    const bar = await page.locator(".chat-input").innerText().catch(() => "");
    throw new Error(`В группе нельзя писать (не вступили или запрещено): ${bar.trim()}`);
  }
};

export const post = async (page, { text, image }) => {
  const caption = text.length <= CAPTION_LIMIT ? text : "";
  await page.locator(".attach-file").first().click();
  const chooserPromise = page.waitForEvent("filechooser", { timeout: 10_000 });
  await page
    .locator(".btn-menu-item")
    .filter({ hasText: /Photo or Video|Фото или видео/i })
    .first()
    .click();
  const chooser = await chooserPromise;
  await chooser.setFiles(image);
  const popup = page.locator(".popup-new-media");
  await popup.waitFor({ timeout: 20_000 });
  if (caption) {
    await typeMultiline(page, popup.locator('[contenteditable="true"]').first(), caption);
  }
  await popup.locator("button.btn-primary").first().click();
  await popup.waitFor({ state: "detached", timeout: 30_000 });
  if (!caption) {
    await typeMultiline(page, page.locator(INPUT), text);
    await page.keyboard.press("Enter");
  }
  await sleep(4000);
  const mine = page.locator(`${BUBBLE}.is-out`).last();
  return { messageRef: await mine.getAttribute("data-mid") };
};

// Время последних сообщений группы (для статистики активности), unix-секунды.
export const recentTimestamps = async (page) => {
  for (let i = 0; i < 6; i += 1) {
    await page.locator(".bubbles .scrollable").first().evaluate((el) => {
      el.scrollTop = 0;
    });
    await sleep(1500);
  }
  return page.$$eval(BUBBLE, (els) =>
    els.map((e) => Number(e.dataset.timestamp)).filter((t) => t > 0)
  );
};

// Комментарии = чужие сообщения, отвечающие на наше объявление.
export const findComments = async (page, adText) => {
  const probe = adText.replaceAll(/\s+/g, " ").slice(0, 25);
  return page.$$eval(
    `${BUBBLE}:not(.is-out)`,
    (els, needle) =>
      els
        .filter((e) => {
          const reply = e.querySelector(".reply");
          return reply && reply.textContent.replaceAll(/\s+/g, " ").includes(needle);
        })
        .map((e) => ({
          ref: e.dataset.mid,
          at: Number(e.dataset.timestamp) * 1000,
          text: (e.querySelector(".message, .translatable-message")?.innerText ?? "").trim(),
        })),
    probe
  );
};

export const replyTo = async (page, ref, answer) => {
  const bubble = page.locator(`${BUBBLE}[data-mid="${ref}"]`);
  await bubble.scrollIntoViewIfNeeded();
  await bubble.click({ button: "right" });
  await page
    .locator(".btn-menu-item")
    .filter({ hasText: /^\s*(Reply|Ответить)\s*$/i })
    .first()
    .click();
  await typeMultiline(page, page.locator(INPUT), answer);
  await page.keyboard.press("Enter");
  await sleep(2500);
};

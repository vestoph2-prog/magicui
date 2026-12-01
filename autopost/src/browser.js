import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { SECRETS_DIR, STATE_DIR } from "./paths.js";

// Профиль браузера хранит вход в аккаунт (это секрет) — лежит в secrets/.
export const openProfile = async (platform) => {
  const dir = join(SECRETS_DIR, `profile-${platform}`);
  mkdirSync(dir, { recursive: true });
  const context = await chromium.launchPersistentContext(dir, {
    headless: process.env.AUTOPOST_HEADED !== "1",
    viewport: { width: 1280, height: 900 },
    locale: "ru-RU",
    timezoneId: "Asia/Yekaterinburg",
  });
  const page = context.pages()[0] ?? (await context.newPage());
  return { context, page };
};

export const debugShot = async (page, name) => {
  const dir = join(STATE_DIR, "debug");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${new Date().toISOString().replaceAll(":", "-")}-${name}.png`);
  await page.screenshot({ path: file }).catch(() => undefined);
  return file;
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const randomBetween = ([min, max]) => min + Math.random() * (max - min);

// Вводит многострочный текст в поле сообщения, переносы строк — Shift+Enter.
export const typeMultiline = async (page, locator, text) => {
  await locator.click();
  const lines = text.split("\n");
  for (const [i, line] of lines.entries()) {
    if (line) {
      await page.keyboard.insertText(line);
    }
    if (i < lines.length - 1) {
      await page.keyboard.press("Shift+Enter");
    }
  }
};

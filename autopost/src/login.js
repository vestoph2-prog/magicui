// Вход в аккаунт по QR-коду. Скриншот QR обновляется в secrets/qr-<платформа>.png,
// его нужно отсканировать телефоном: Telegram → Настройки → Устройства → Подключить
// устройство; Max → Настройки → Устройства (или сканер QR в приложении).
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { openProfile, sleep } from "./browser.js";
import { SECRETS_DIR } from "./paths.js";
import { platforms } from "./platforms/index.js";

const name = process.argv[2];
const platform = platforms[name];
if (!platform) {
  process.stderr.write("Использование: node src/login.js telegram|max\n");
  process.exit(1);
}

const { context, page } = await openProfile(name);
await page.goto(platform.HOME, { waitUntil: "domcontentloaded" });
await sleep(8000);
const qrFile = join(SECRETS_DIR, `qr-${name}.png`);
const deadline = Date.now() + Number(process.env.AUTOPOST_LOGIN_MINUTES ?? 10) * 60_000;
let ok = false;
while (Date.now() < deadline) {
  if (await platform.isLoggedIn(page)) {
    ok = true;
    break;
  }
  if (await platform.needsPassword?.(page)) {
    // Пароль передаётся одноразовым файлом в secrets/, вводится и сразу удаляется.
    const pwFile = join(SECRETS_DIR, `password-${name}.txt`);
    if (existsSync(pwFile)) {
      const pw = readFileSync(pwFile, "utf8").trim();
      rmSync(pwFile);
      await page.locator('input[type="password"]').first().fill(pw);
      await page.keyboard.press("Enter");
      process.stdout.write("Пароль введён, проверяю вход.\n");
      await sleep(6000);
      continue;
    }
    process.stdout.write("Нужен облачный пароль. Жду файл с паролем.\n");
  }
  await page.screenshot({ path: qrFile });
  process.stdout.write(`QR обновлён: ${qrFile}\n`);
  await sleep(5000);
}
await sleep(5000);
await context.close();
process.stdout.write(ok ? `Вход в ${name} выполнен, профиль сохранён.\n` : "Время вышло, вход не выполнен.\n");
process.exit(ok ? 0 : 2);

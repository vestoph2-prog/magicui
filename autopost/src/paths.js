import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const CONFIG_DIR = join(ROOT, "config");
export const CONTENT_DIR = join(ROOT, "content");
// Всё секретное (профили браузера с входом в аккаунты, QR-коды) — только здесь.
// Папка в .gitignore и в репозиторий не попадает.
export const SECRETS_DIR = process.env.AUTOPOST_SECRETS_DIR ?? join(ROOT, "secrets");
export const STATE_DIR = process.env.AUTOPOST_STATE_DIR ?? join(ROOT, "state");

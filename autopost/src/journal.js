import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { STATE_DIR } from "./paths.js";

const FILE = join(STATE_DIR, "journal.json");

export const loadJournal = () => {
  if (!existsSync(FILE)) {
    return { posts: [], replies: [], handledComments: {}, activity: {} };
  }
  return JSON.parse(readFileSync(FILE, "utf8"));
};

export const saveJournal = (journal) => {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(journal, null, 2));
};

export const postsOf = (journal, groupId) =>
  journal.posts.filter((p) => p.groupId === groupId && p.ok);

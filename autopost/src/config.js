import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import YAML from "yaml";
import { CONFIG_DIR, CONTENT_DIR } from "./paths.js";

const readYaml = (file) => YAML.parse(readFileSync(file, "utf8"));

export const loadSettings = () => readYaml(join(CONFIG_DIR, "settings.yaml"));

export const loadGroups = (settings) => {
  const { groups } = readYaml(join(CONFIG_DIR, "groups.yaml"));
  return groups.map((g) => ({
    maxPostsPerDay: settings.defaults.maxPostsPerDay,
    minHoursBetweenPosts: settings.defaults.minHoursBetweenPosts,
    enabled: true,
    ...g,
  }));
};

export const loadReplies = () => readYaml(join(CONTENT_DIR, "replies.yaml"));

export const loadAd = () => {
  const textFile = join(CONTENT_DIR, "ad.txt");
  if (!existsSync(textFile)) {
    throw new Error("Нет файла content/ad.txt с текстом объявления");
  }
  const text = readFileSync(textFile, "utf8").trim();
  const image = ["ad.jpg", "ad.jpeg", "ad.png"]
    .map((f) => join(CONTENT_DIR, f))
    .find((f) => existsSync(f));
  if (!image) {
    throw new Error("Нет картинки content/ad.jpg (или ad.png)");
  }
  return { text, image };
};

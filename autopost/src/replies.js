// Выбор ответа на комментарий по шаблонам из content/replies.yaml.
// Возвращает null, если отвечать не нужно (негатив, не вопрос и т.п.).
export const chooseAnswer = (comment, replies) => {
  const text = comment.toLowerCase();
  if (!text.trim()) {
    return null;
  }
  if (replies.skipKeywords.some((k) => text.includes(k))) {
    return null;
  }
  const rule = replies.rules.find((r) => r.keywords.some((k) => text.includes(k)));
  if (rule) {
    return rule.answer;
  }
  if (text.includes("?") || replies.replyToNonQuestions) {
    return replies.default;
  }
  return null;
};

import { createId } from "../utils";
import { STORAGE_KEYS } from "../constants";
import type { Language, PromptTemplate } from "../../types/chat";

const BUILTIN_PROMPTS: Record<Language, PromptTemplate[]> = {
  en: [
    {
      id: "builtin-summarize-page",
      name: "Summarize this page",
      description: "Extract the main points by topic.",
      template: "Summarize the current page by topic and list the key points.",
      builtin: true,
    },
    {
      id: "builtin-translate",
      name: "Translate selection",
      description: "Translate to Chinese or English.",
      template:
        "Translate the selected content. If it is already in English, translate it to Chinese; otherwise translate it to English.",
      builtin: true,
    },
    {
      id: "builtin-summarize-selection",
      name: "Summarize selection",
      description: "Condense the selected text.",
      template: "Summarize the key points of the selected content.",
      builtin: true,
    },
    {
      id: "builtin-rewrite",
      name: "Rewrite selection",
      description: "Make the selected text clearer.",
      template:
        "Rewrite the selected content to be clearer and more concise without changing its meaning.",
      builtin: true,
    },
    {
      id: "builtin-explain",
      name: "Explain selection",
      description: "Explain meaning and context.",
      template: "Explain the selected content and any important context.",
      builtin: true,
    },
    {
      id: "builtin-actions",
      name: "Extract action items",
      description: "Find tasks, owners and deadlines.",
      template:
        "Extract actionable items from the current page. Include owners and deadlines when available.",
      builtin: true,
    },
  ],
  "zh-CN": [
    {
      id: "builtin-summarize-page",
      name: "总结此页",
      description: "按主题提炼网页要点。",
      template: "请总结当前网页的要点，按主题列出关键信息。",
      builtin: true,
    },
    {
      id: "builtin-translate",
      name: "翻译选区",
      description: "中文译英文，其他语言译中文。",
      template: "请翻译选中的内容。若原文是中文，翻译成英文；否则翻译成中文。",
      builtin: true,
    },
    {
      id: "builtin-summarize-selection",
      name: "总结选区",
      description: "压缩选中文本。",
      template: "请总结选中内容的要点。",
      builtin: true,
    },
    {
      id: "builtin-rewrite",
      name: "改写选区",
      description: "让选中文本更清晰。",
      template: "请在不改变含义的前提下改写选中内容，使其更清晰简洁。",
      builtin: true,
    },
    {
      id: "builtin-explain",
      name: "解释选区",
      description: "解释含义和背景。",
      template: "请解释选中内容的含义和相关背景。",
      builtin: true,
    },
    {
      id: "builtin-actions",
      name: "提取行动项",
      description: "找出任务、负责人和截止时间。",
      template: "请从当前网页中提取可执行的行动项，并标注负责人或截止时间（如果有）。",
      builtin: true,
    },
  ],
};

export function getBuiltinPrompts(language: Language): PromptTemplate[] {
  return BUILTIN_PROMPTS[language];
}

export async function getCustomPrompts(): Promise<PromptTemplate[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.customPrompts);
  const value = stored[STORAGE_KEYS.customPrompts];
  return Array.isArray(value) ? (value as PromptTemplate[]) : [];
}

export async function saveCustomPrompts(prompts: PromptTemplate[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.customPrompts]: prompts });
}

export async function upsertCustomPrompt(prompt: PromptTemplate): Promise<PromptTemplate[]> {
  const prompts = await getCustomPrompts();
  const withId = prompt.id ? prompt : { ...prompt, id: createId() };
  const index = prompts.findIndex((item) => item.id === withId.id);
  const next = [...prompts];
  if (index >= 0) next[index] = withId;
  else next.push(withId);
  await saveCustomPrompts(next);
  return next;
}

export async function deleteCustomPrompt(promptId: string): Promise<PromptTemplate[]> {
  const prompts = await getCustomPrompts();
  const next = prompts.filter((prompt) => prompt.id !== promptId);
  await saveCustomPrompts(next);
  return next;
}


import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function createId(): string {
  return crypto.randomUUID();
}

export function now(): number {
  return Date.now();
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function debounce<Args extends unknown[]>(
  callback: (...args: Args) => void,
  wait: number,
): (...args: Args) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => callback(...args), wait);
  };
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

export function formatRelativeTime(timestamp: number, language: "zh-CN" | "en"): string {
  const diff = Date.now() - timestamp;
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return language === "zh-CN" ? "刚刚" : "just now";
  if (diff < hour) {
    const value = Math.floor(diff / minute);
    return language === "zh-CN" ? `${value} 分钟前` : `${value}m ago`;
  }
  if (diff < day) {
    const value = Math.floor(diff / hour);
    return language === "zh-CN" ? `${value} 小时前` : `${value}h ago`;
  }
  if (diff < 7 * day) {
    const value = Math.floor(diff / day);
    return language === "zh-CN" ? `${value} 天前` : `${value}d ago`;
  }
  return new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(timestamp);
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}


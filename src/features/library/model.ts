import { AppWindow, BriefcaseBusiness, Code2, Command, Folder, Gamepad2, LayoutGrid, Monitor, Palette, Rocket, ShieldCheck, Wrench } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type Category =
  | "Все"
  | "Игры"
  | "Разработка"
  | "Работа"
  | "Лаунчеры"
  | "VPN"
  | "Утилиты"
  | "Другое";
export type AppCategory = Exclude<Category, "Все">;
export type Theme = "dark" | "light";

export type SortMode =
  | "added"
  | "name"
  | "lastStarted"
  | "lastEnded"
  | "usage"
  | "running";

export type UsageSnapshot = {
  path: string;
  totalSeconds: number;
  lastStartedAt: number | null;
  lastEndedAt: number | null;
  runningSince: number | null;
};

export const appIcons = {
  Code2,
  Gamepad2,
  Palette,
  Command,
  Monitor,
  AppWindow,
  Folder,
} satisfies Record<string, LucideIcon>;

export type IconKey = keyof typeof appIcons;

export type IconPalette = {
  gradientStart: string;
  gradientEnd: string;
  accentColor: string;
};

export type AppItem = {
  id: number;
  name: string;
  description: string;
  category: AppCategory;
  icon: LucideIcon;
  iconKey: IconKey;
  color: string;
  background: string;
  lastUsed: string;
  favorite: boolean;

  // Автозапуск Windows.
  autoStart?: boolean;

  executablePath?: string;

  // Автоматическая цветовая палитра.
  gradientStart?: string;
  gradientEnd?: string;
  accentColor?: string;

  // Пользовательские изображения.
  iconImagePath?: string;
  backgroundImagePath?: string;
};

export type StoredApp = Omit<AppItem, "icon">;

export type ScannedApp = {
  name: string;
  path: string;
  publisher: string;
  version: string;
  iconImagePath?: string;
  alreadyAdded: boolean;

  gradientStart?: string;
  gradientEnd?: string;
  accentColor?: string;
};

export const categories: Category[] = [
  "Все",
  "Игры",
  "Разработка",
  "Работа",
  "Лаунчеры",
  "VPN",
  "Утилиты",
  "Другое",
];

export const sortOptions: { value: SortMode; label: string }[] = [
  { value: "added", label: "Недавно добавленные" },
  { value: "name", label: "По названию" },
  { value: "lastStarted", label: "По последнему запуску" },
  { value: "lastEnded", label: "По последнему закрытию" },
  { value: "usage", label: "По времени использования" },
  { value: "running", label: "Сначала запущенные" },
];

export const categoryIcons: Record<Category, LucideIcon> = {
  Все: LayoutGrid,
  Игры: Gamepad2,
  Разработка: Code2,
  Работа: BriefcaseBusiness,
  Лаунчеры: Rocket,
  VPN: ShieldCheck,
  Утилиты: Wrench,
  Другое: Folder,
};

export const accents = [
  { name: "Фиолетовый", value: "#8b7cff" },
  { name: "Синий", value: "#5b9cff" },
  { name: "Зелёный", value: "#4ade80" },
  { name: "Жёлтый", value: "#facc15" },
  { name: "Красный", value: "#ef6464" },
  { name: "Серый", value: "#9ca3af" },
];

export const iconColors = [
  "#ffffff",
  "#c5baff",
  "#64a8ff",
  "#45c5b0",
  "#f7a5a5",
  "#ffad69",
  "#e982b5",
  "#e5bd76",
  "#a9aaff",
];

export const iconBackgrounds = [
  "#302b48",
  "#182b43",
  "#253b59",
  "#1d3c50",
  "#392536",
  "#49301f",
  "#343434",
  "#263b32",
  "#462b35",
];

export const iconOptions: { key: IconKey; name: string }[] = [
  { key: "AppWindow", name: "Приложение" },
  { key: "Code2", name: "Разработка" },
  { key: "Gamepad2", name: "Игры" },
  { key: "Palette", name: "Дизайн" },
  { key: "Command", name: "Команды" },
  { key: "Monitor", name: "Компьютер" },
  { key: "Folder", name: "Папка" },
];

export const imageExtensions = ["png", "jpg", "jpeg", "webp", "bmp", "gif"];

export function normalizeExecutablePath(path: string) {
  return path
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/\/\?\//, "")
    .toLowerCase();
}

export function isPngPath(path: string | undefined) {
  return Boolean(path && /\.png$/i.test(path));
}

export function formatUsageDuration(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));

  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours} ч ${minutes} мин`;
  }

  if (minutes > 0) {
    return `${minutes} мин`;
  }

  return safeSeconds > 0 ? `${safeSeconds} сек` : "0 мин";
}

export function formatUsageDate(timestamp: number | null | undefined) {
  if (!timestamp) return "Нет данных";

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp * 1000));
}

export function getUsageSeconds(
  usage: UsageSnapshot | undefined,
  now: number,
) {
  if (!usage) return 0;

  const currentSession = usage.runningSince
    ? Math.max(0, Math.floor(now / 1000) - usage.runningSince)
    : 0;

  return usage.totalSeconds + currentSession;
}

export function getImageFileName(path: string | undefined) {
  if (!path) return "";

  return path.split(/[\\/]/).pop() ?? path;
}


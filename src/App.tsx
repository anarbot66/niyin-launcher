import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { open } from "@tauri-apps/plugin-dialog";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { load } from "@tauri-apps/plugin-store";
import { appIcons, categories, categoryIcons, formatUsageDate, formatUsageDuration, getImageFileName, getUsageSeconds, iconBackgrounds, iconColors, iconOptions, imageExtensions, isPngPath, normalizeExecutablePath, sortOptions } from "./features/library/model";
import type { AppCategory, AppItem, Category, IconKey, IconPalette, ScannedApp, SortMode, StoredApp, Theme, UsageSnapshot } from "./features/library/model";
import { useWindowState } from "./hooks/useWindowState";
import WindowTitleBar from "./components/WindowTitleBar";
import Sidebar from "./components/Sidebar";
import SettingsPage from "./components/SettingsPage";
import {
  Search,
  Plus,
  Clock3,
  Star,
  Settings,
  Folder,
  MoreHorizontal,
  Play,
  X,
  ChevronDown,
  AppWindow,
  Pencil,
  Trash2,
  Timer,
  ImagePlus,
  Image,
  RotateCcw,
  ScanSearch,
  Loader2,
  RefreshCw,
  Zap,
  ArrowLeft,
} from "lucide-react";
import "./App.css";
export default function App() {
  const [apps, setApps] = useState<AppItem[]>([]);

  const [store, setStore] = useState<
    Awaited<ReturnType<typeof load>> | null
  >(null);

  const [isStoreReady, setIsStoreReady] = useState(false);

  const [activeCategory, setActiveCategory] = useState<Category>("Все");
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [activePage, setActivePage] = useState("Библиотека");
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Быстрый запуск.
  const [quickLaunchIds, setQuickLaunchIds] = useState<number[]>([]);
  const [showQuickLaunchModal, setShowQuickLaunchModal] = useState(false);
  const [quickLaunchSearch, setQuickLaunchSearch] = useState("");

  // Автоматическое сканирование приложений.
  const [showScanModal, setShowScanModal] = useState(false);
  const [scannedApps, setScannedApps] = useState<ScannedApp[]>([]);
  const [selectedScanPaths, setSelectedScanPaths] = useState<string[]>([]);
  const [scanSearch, setScanSearch] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [isAddingScannedApps, setIsAddingScannedApps] = useState(false);

  const [appName, setAppName] = useState("");
  const [appPath, setAppPath] = useState("");

  const [editingApp, setEditingApp] = useState<AppItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState<AppCategory>("Другое");
  const [isEditCategoryOpen, setIsEditCategoryOpen] = useState(false);
  const [editPath, setEditPath] = useState("");

  const [editIconKey, setEditIconKey] = useState<IconKey>("AppWindow");
  const [editColor, setEditColor] = useState("#c5baff");
  const [editBackground, setEditBackground] = useState("#302b48");

  const [editIconImagePath, setEditIconImagePath] = useState("");
  const [editBackgroundImagePath, setEditBackgroundImagePath] = useState("");

  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [deletingApp, setDeletingApp] = useState<AppItem | null>(null);

  const [accent, setAccent] = useState("#8b7cff");
  const [theme, setTheme] = useState<Theme>("dark");
  const isMaximized = useWindowState();

  const [toast, setToast] = useState("");

  // Автозапуск Windows.
  const [niyinAutoStart, setNiyinAutoStart] = useState(false);
  const [isAutostartReady, setIsAutostartReady] = useState(false);

  // Статистика использования.
  const [usageStats, setUsageStats] = useState<
    Record<string, UsageSnapshot>
  >({});

  const [statsClock, setStatsClock] = useState(Date.now());

  // Сортировка приложений.
  const [sortMode, setSortMode] = useState<SortMode>("added");
  const [isSortOpen, setIsSortOpen] = useState(false);

  const selectedApp =
  selectedAppId === null
    ? null
    : apps.find((app) => app.id === selectedAppId) ?? null;

  const filteredApps = useMemo(() => {
    const result = apps.filter((app) => {
      const matchesCategory =
        activeCategory === "Все" || app.category === activeCategory;

      const matchesSearch =
        app.name.toLowerCase().includes(search.toLowerCase()) ||
        app.description.toLowerCase().includes(search.toLowerCase());

      const matchesPage =
        activePage !== "Избранное" || app.favorite;

      return matchesCategory && matchesSearch && matchesPage;
    });

    const getStats = (app: AppItem) => {
      if (!app.executablePath) return undefined;

      return usageStats[
        normalizeExecutablePath(app.executablePath)
      ];
    };

    result.sort((a, b) => {
      const aStats = getStats(a);
      const bStats = getStats(b);

      switch (sortMode) {
        case "name":
          return a.name.localeCompare(b.name, "ru");

        case "lastStarted":
          return (
            (bStats?.lastStartedAt ?? 0) -
            (aStats?.lastStartedAt ?? 0)
          );

        case "lastEnded":
          return (
            (bStats?.lastEndedAt ?? 0) -
            (aStats?.lastEndedAt ?? 0)
          );

        case "usage":
          return (
            getUsageSeconds(bStats, statsClock) -
            getUsageSeconds(aStats, statsClock)
          );

        case "running":
          return (
            Number(Boolean(bStats?.runningSince)) -
            Number(Boolean(aStats?.runningSince))
          );

        case "added":
        default:
          return b.id - a.id;
      }
    });

    return result;
  }, [
    apps,
    activeCategory,
    activePage,
    search,
    usageStats,
    statsClock,
    sortMode,
  ]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  // Загружаем библиотеку и настройки при запуске Niyin Launcher.
  useEffect(() => {
    let cancelled = false;

    const initializeStore = async () => {
      try {
        const loadedStore = await load("nexus-store.json", {
          autoSave: true,
        });

        const savedApps = await loadedStore.get<StoredApp[]>("apps");
        const savedTheme = await loadedStore.get<Theme>("theme");
        const savedAccent = await loadedStore.get<string>("accent");
        const savedQuickLaunch =
          await loadedStore.get<number[]>("quickLaunchIds");

        if (cancelled) return;

        if (savedApps) {
          setApps(
            savedApps.map((app) => ({
              ...app,
              icon: appIcons[app.iconKey] ?? AppWindow,
            })),
          );
        }

        if (savedTheme === "dark" || savedTheme === "light") {
          setTheme(savedTheme);
        }

        if (savedAccent) {
          setAccent(savedAccent);
        }

        if (savedQuickLaunch) {
          setQuickLaunchIds(savedQuickLaunch.slice(0, 5));
        }

        setStore(loadedStore);
      } catch (error) {
        if (!cancelled) {
          setToast(`Ошибка загрузки библиотеки: ${String(error)}`);
        }
      } finally {
        if (!cancelled) {
          setIsStoreReady(true);
        }
      }
    };

    void initializeStore();

    return () => {
      cancelled = true;
    };
  }, []);

  // Автоматически сохраняем библиотеку при изменениях.
  useEffect(() => {
    if (!store || !isStoreReady) return;

    const savedApps: StoredApp[] = apps.map(
      ({ icon, ...app }) => app,
    );

    void store.set("apps", savedApps).catch((error) => {
      setToast(`Ошибка сохранения: ${String(error)}`);
    });
  }, [apps, store, isStoreReady]);

  // Сохраняем тему и акцентный цвет.
  useEffect(() => {
    if (!store || !isStoreReady) return;

    void store.set("theme", theme).catch((error) => {
      setToast(`Ошибка сохранения темы: ${String(error)}`);
    });

    void store.set("accent", accent).catch((error) => {
      setToast(`Ошибка сохранения цвета: ${String(error)}`);
    });
  }, [theme, accent, store, isStoreReady]);

  // Сохраняем быстрый запуск.
  useEffect(() => {
    if (!store || !isStoreReady) return;

    void store.set("quickLaunchIds", quickLaunchIds).catch((error) => {
      setToast(`Ошибка сохранения быстрого запуска: ${String(error)}`);
    });
  }, [quickLaunchIds, store, isStoreReady]);

  // Проверяем реальное состояние автозапуска в реестре Windows.
  useEffect(() => {
    if (!isStoreReady) return;

    let cancelled = false;

    const syncAutostart = async () => {
      try {
        const [enabledAppIds, launcherEnabled] = await Promise.all([
          invoke<number[]>("get_app_autostart_ids"),
          invoke<boolean>("get_launcher_autostart"),
        ]);

        if (cancelled) return;

        const enabledIds = new Set(enabledAppIds);

        setApps((current) =>
          current.map((app) => ({
            ...app,
            autoStart: enabledIds.has(app.id),
          })),
        );

        setNiyinAutoStart(launcherEnabled);
      } catch (error) {
        console.error("Не удалось проверить автозапуск:", error);

        if (!cancelled) {
          notify(`Не удалось проверить автозапуск: ${String(error)}`);
        }
      } finally {
        if (!cancelled) {
          setIsAutostartReady(true);
        }
      }
    };

    void syncAutostart();

    return () => {
      cancelled = true;
    };
  }, [isStoreReady]);

  // Передаём пути EXE-файлов в систему мониторинга.
  useEffect(() => {
    if (!isStoreReady) return;

    const paths = [
      ...new Set(
        apps
          .map((app) => app.executablePath)
          .filter((path): path is string => Boolean(path)),
      ),
    ];

    void invoke("update_tracked_apps", { paths }).catch((error) => {
      console.error(
        "Не удалось обновить список отслеживаемых программ:",
        error,
      );
    });
  }, [apps, isStoreReady]);

  // Получаем статистику использования приложений.
  useEffect(() => {
    if (!isStoreReady) return;

    let cancelled = false;
    let isLoading = false;

    const refreshStats = async () => {
      if (isLoading) return;

      isLoading = true;

      try {
        const result = await invoke<UsageSnapshot[]>("get_usage_stats");

        if (cancelled) return;

        const mapped: Record<string, UsageSnapshot> = {};

        for (const item of result) {
          mapped[item.path] = item;
        }

        setUsageStats(mapped);
      } catch (error) {
        console.error("Ошибка получения статистики:", error);
      } finally {
        isLoading = false;
      }
    };

    void refreshStats();

    const statsInterval = window.setInterval(() => {
      void refreshStats();
    }, 2000);

    const clockInterval = window.setInterval(() => {
      setStatsClock(Date.now());
    }, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(statsInterval);
      window.clearInterval(clockInterval);
    };
  }, [isStoreReady]);

  // Создаём палитры для уже существующих приложений.
  useEffect(() => {
    let cancelled = false;

    const generateMissingPalettes = async () => {
      const pending = apps.filter(
        (app) =>
          isPngPath(app.iconImagePath) &&
          (!app.gradientStart ||
            !app.gradientEnd ||
            !app.accentColor),
      );

      if (pending.length === 0) return;

      const palettes = new Map<number, IconPalette>();
      let nextIndex = 0;

      const workerCount = Math.min(3, pending.length);

      const workers = Array.from(
        { length: workerCount },
        async () => {
          while (nextIndex < pending.length) {
            const index = nextIndex++;
            const app = pending[index];

            if (!app.iconImagePath) continue;

            try {
              const palette = await invoke<IconPalette>(
                "get_icon_palette",
                {
                  iconPath: app.iconImagePath,
                },
              );

              palettes.set(app.id, palette);
            } catch (error) {
              console.warn(
                `Не удалось создать палитру ${app.name}:`,
                error,
              );
            }
          }
        },
      );

      await Promise.all(workers);

      if (cancelled || palettes.size === 0) return;

      setApps((current) =>
        current.map((app) => {
          const palette = palettes.get(app.id);

          if (
            !palette ||
            (app.gradientStart &&
              app.gradientEnd &&
              app.accentColor)
          ) {
            return app;
          }

          return {
            ...app,
            gradientStart: palette.gradientStart,
            gradientEnd: palette.gradientEnd,
            accentColor: palette.accentColor,
          };
        }),
      );
    };

    void generateMissingPalettes();

    return () => {
      cancelled = true;
    };
  }, [apps]);

  // Формируем список недавних приложений.
  const recentApps = useMemo(() => {
    return apps
      .map((app) => ({
        app,
        usage: app.executablePath
          ? usageStats[normalizeExecutablePath(app.executablePath)]
          : undefined,
      }))
      .filter(
        (
          item,
        ): item is { app: AppItem; usage: UsageSnapshot } => {
          const usage = item.usage;

          return Boolean(
            usage &&
              (
                usage.lastStartedAt ||
                usage.lastEndedAt ||
                usage.totalSeconds > 0 ||
                usage.runningSince
              ),
          );
        },
      )
      .sort(
        (a, b) =>
          (b.usage.lastStartedAt ?? 0) -
          (a.usage.lastStartedAt ?? 0),
      );
  }, [apps, usageStats]);

  // Выбор EXE-файла.
  const selectExe = async (target: "add" | "edit" = "add") => {
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [
          {
            name: "Исполняемые файлы",
            extensions: ["exe"],
          },
        ],
      });

      if (typeof selected !== "string") return;

      if (target === "add") {
        const fileName = selected.split(/[\\/]/).pop() ?? selected;

        setAppPath(selected);
        setAppName(fileName.replace(/\.exe$/i, ""));
      } else {
        setEditPath(selected);
      }
    } catch (error) {
      notify(`Ошибка выбора файла: ${String(error)}`);
    }
  };

  // Выбор изображения для иконки или фона карточки.
  const selectAppImage = async (kind: "icon" | "background") => {
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [
          {
            name: "Изображения",
            extensions: imageExtensions,
          },
        ],
      });

      if (typeof selected !== "string") return;

      const savedPath = await invoke<string>("save_app_image", {
        sourcePath: selected,
        kind,
      });

      if (kind === "icon") {
        setEditIconImagePath(savedPath);
        notify("Изображение иконки сохранено");
      } else {
        setEditBackgroundImagePath(savedPath);
        notify("Фон карточки сохранён");
      }
    } catch (error) {
      notify(`Не удалось сохранить изображение: ${String(error)}`);
    }
  };

  // ============================================================
  // АВТОЗАПУСК WINDOWS
  // ============================================================

  // Включение и выключение автозапуска отдельного приложения.
  const toggleAppAutoStart = async (app: AppItem) => {
    if (!isAutostartReady) return;

    if (!app.executablePath) {
      notify("Сначала укажите EXE-файл приложения");
      return;
    }

    const enabled = !Boolean(app.autoStart);

    try {
      await invoke("set_app_autostart", {
        appId: app.id,
        exePath: app.executablePath,
        enabled,
      });

      setApps((current) =>
        current.map((item) =>
          item.id === app.id
            ? { ...item, autoStart: enabled }
            : item,
        ),
      );

      notify(
        enabled
          ? `${app.name} добавлено в автозапуск`
          : `${app.name} удалено из автозапуска`,
      );
    } catch (error) {
      notify(`Ошибка автозапуска: ${String(error)}`);
    }
  };

  // Включение и выключение автозапуска самого Niyin Launcher.
  const toggleNiyinAutoStart = async () => {
    if (!isAutostartReady) return;

    const enabled = !niyinAutoStart;

    try {
      await invoke("set_launcher_autostart", { enabled });

      setNiyinAutoStart(enabled);

      notify(
        enabled
          ? "Niyin Launcher добавлен в автозапуск Windows"
          : "Niyin Launcher удалён из автозапуска Windows",
      );
    } catch (error) {
      notify(`Ошибка автозапуска Niyin Launcher: ${String(error)}`);
    }
  };

  // ============================================================
  // АВТОМАТИЧЕСКОЕ СКАНИРОВАНИЕ ПРИЛОЖЕНИЙ
  // ============================================================

  const scanInstalledApps = async () => {
    if (!isStoreReady) {
      notify("Библиотека ещё загружается");
      return;
    }

    setShowScanModal(true);
    setIsScanning(true);
    setScanError("");
    setScanSearch("");
    setScannedApps([]);
    setSelectedScanPaths([]);

    try {
      const result = await invoke<
        {
          name: string;
          path: string;
          publisher: string;
          version: string;
        }[]
      >("scan_installed_apps");

      const existingApps = new Map<string, AppItem>();

      for (const app of apps) {
        if (!app.executablePath) continue;

        const normalizedPath = normalizeExecutablePath(
          app.executablePath,
        );

        existingApps.set(normalizedPath, app);
      }

      const uniqueResults = new Map<
        string,
        (typeof result)[number]
      >();

      for (const item of result) {
        const normalizedPath = normalizeExecutablePath(item.path);

        if (!normalizedPath || uniqueResults.has(normalizedPath)) {
          continue;
        }

        uniqueResults.set(normalizedPath, item);
      }

      const preparedApps: ScannedApp[] = Array.from(
        uniqueResults.entries(),
      ).map(([normalizedPath, item]) => {
        const existing = existingApps.get(normalizedPath);

        return {
          ...item,
          alreadyAdded: Boolean(existing),
          iconImagePath: existing?.iconImagePath,
          gradientStart: existing?.gradientStart,
          gradientEnd: existing?.gradientEnd,
          accentColor: existing?.accentColor,
        };
      });

      setScannedApps(preparedApps);

      setSelectedScanPaths(
        preparedApps
          .filter((app) => !app.alreadyAdded)
          .map((app) => app.path),
      );

      let nextIndex = 0;

      const workerCount = Math.min(3, preparedApps.length);

      const workers = Array.from(
        { length: workerCount },
        async () => {
          while (nextIndex < preparedApps.length) {
            const index = nextIndex++;
            const candidate = preparedApps[index];

            try {
              let iconPath = candidate.iconImagePath;

              if (!iconPath) {
                iconPath = await invoke<string>(
                  "extract_exe_icon",
                  {
                    exePath: candidate.path,
                  },
                );
              }

              let palette: IconPalette | undefined;

              if (
                candidate.gradientStart &&
                candidate.gradientEnd &&
                candidate.accentColor
              ) {
                palette = {
                  gradientStart: candidate.gradientStart,
                  gradientEnd: candidate.gradientEnd,
                  accentColor: candidate.accentColor,
                };
              } else if (isPngPath(iconPath)) {
                palette = await invoke<IconPalette>(
                  "get_icon_palette",
                  {
                    iconPath,
                  },
                );
              }

              const normalizedPath = normalizeExecutablePath(
                candidate.path,
              );

              setScannedApps((current) =>
                current.map((app) =>
                  normalizeExecutablePath(app.path) === normalizedPath
                    ? {
                        ...app,
                        iconImagePath: iconPath,
                        gradientStart: palette?.gradientStart,
                        gradientEnd: palette?.gradientEnd,
                        accentColor: palette?.accentColor,
                      }
                    : app,
                ),
              );
            } catch (error) {
              console.warn(
                `Не удалось обработать ${candidate.name}:`,
                error,
              );
            }
          }
        },
      );

      await Promise.all(workers);
    } catch (error) {
      console.error("Ошибка сканирования приложений:", error);
      setScanError(String(error));
    } finally {
      setIsScanning(false);
    }
  };

  const toggleScannedApp = (path: string) => {
    setSelectedScanPaths((current) =>
      current.includes(path)
        ? current.filter((item) => item !== path)
        : [...current, path],
    );
  };

  const toggleAllScannedApps = () => {
    const availableApps = filteredScannedApps.filter(
      (app) => !app.alreadyAdded,
    );

    const allSelected =
      availableApps.length > 0 &&
      availableApps.every((app) =>
        selectedScanPaths.includes(app.path),
      );

    if (allSelected) {
      const visiblePaths = new Set(
        availableApps.map((app) => app.path),
      );

      setSelectedScanPaths((current) =>
        current.filter((path) => !visiblePaths.has(path)),
      );
    } else {
      setSelectedScanPaths((current) => [
        ...new Set([
          ...current,
          ...availableApps.map((app) => app.path),
        ]),
      ]);
    }
  };

  // Добавить отмеченные приложения в существующую библиотеку.
  const addSelectedScannedApps = async () => {
    if (isScanning || isAddingScannedApps) return;

    const selectedPaths = new Set(selectedScanPaths);

    const existingPaths = new Set(
      apps
        .map((app) => app.executablePath)
        .filter((path): path is string => Boolean(path))
        .map(normalizeExecutablePath),
    );

    const selectedApps = scannedApps.filter((app) => {
      const normalizedPath = normalizeExecutablePath(app.path);

      return (
        selectedPaths.has(app.path) &&
        !app.alreadyAdded &&
        !existingPaths.has(normalizedPath)
      );
    });

    if (selectedApps.length === 0) {
      notify("Выберите приложения для добавления");
      return;
    }

    setIsAddingScannedApps(true);

    try {
      const timestamp = Date.now();

      const newApps: AppItem[] = selectedApps.map((app, index) => {
        const description = [
          app.publisher,
          app.version ? `Версия ${app.version}` : "",
        ]
          .filter(Boolean)
          .join(" · ");

        return {
          id: timestamp + index,
          name: app.name,
          description: description || "Windows-приложение",
          category: "Другое",
          icon: AppWindow,
          iconKey: "AppWindow",
          color: "#c5baff",
          background: "#302b48",
          lastUsed: "Ещё не запускалось",
          favorite: false,
          executablePath: app.path,
          iconImagePath: app.iconImagePath,
          gradientStart: app.gradientStart,
          gradientEnd: app.gradientEnd,
          accentColor: app.accentColor,
          autoStart: false,
        };
      });

      setApps((current) => {
        const currentPaths = new Set(
          current
            .map((app) => app.executablePath)
            .filter((path): path is string => Boolean(path))
            .map(normalizeExecutablePath),
        );

        const uniqueApps = newApps.filter((app) => {
          const path = normalizeExecutablePath(
            app.executablePath ?? "",
          );

          if (currentPaths.has(path)) return false;

          currentPaths.add(path);
          return true;
        });

        return [...current, ...uniqueApps];
      });

      setShowScanModal(false);
      setActivePage("Библиотека");
      setActiveCategory("Все");

      setScannedApps([]);
      setSelectedScanPaths([]);

      notify(`Добавлено приложений: ${newApps.length}`);
    } finally {
      setIsAddingScannedApps(false);
    }
  };

  // Добавление приложения вручную.
  const addApp = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!appName.trim() || !appPath.trim()) {
      notify("Выберите EXE-файл и укажите название");
      return;
    }

    if (!appPath.toLowerCase().endsWith(".exe")) {
      notify("Можно добавлять только EXE-файлы");
      return;
    }

    let extractedIconPath: string | undefined;

    try {
      extractedIconPath = await invoke<string>("extract_exe_icon", {
        exePath: appPath.trim(),
      });
    } catch (error) {
      console.warn("Не удалось извлечь иконку:", error);
    }

    let extractedPalette: IconPalette | undefined;

    if (isPngPath(extractedIconPath)) {
      try {
        extractedPalette = await invoke<IconPalette>(
          "get_icon_palette",
          {
            iconPath: extractedIconPath,
          },
        );
      } catch (error) {
        console.warn(
          "Не удалось определить цвета иконки:",
          error,
        );
      }
    }

    const newApp: AppItem = {
      id: Date.now(),
      name: appName.trim(),
      description: "Windows-приложение",
      category: "Другое",
      icon: AppWindow,
      iconKey: "AppWindow",
      color: "#c5baff",
      background: "#302b48",
      lastUsed: "Ещё не запускалось",
      favorite: false,
      executablePath: appPath.trim(),
      gradientStart: extractedPalette?.gradientStart,
      gradientEnd: extractedPalette?.gradientEnd,
      accentColor: extractedPalette?.accentColor,
      iconImagePath: extractedIconPath,
      autoStart: false,
    };

    setApps((current) => [...current, newApp]);

    setAppName("");
    setAppPath("");
    setShowAddModal(false);
    setActivePage("Библиотека");
    setActiveCategory("Все");

    notify(
      extractedIconPath
        ? "Приложение добавлено, иконка извлечена"
        : "Приложение добавлено со стандартной иконкой",
    );
  };

  // Открытие редактирования.
  const startEditing = (app: AppItem) => {
    setEditingApp(app);
    setEditName(app.name);
    setEditDescription(app.description);
    setEditCategory(app.category);
    setEditPath(app.executablePath ?? "");
  
    setEditIconKey(app.iconKey);
    setEditColor(app.color);
    setEditBackground(app.background);
  
    setEditIconImagePath(app.iconImagePath ?? "");
    setEditBackgroundImagePath(app.backgroundImagePath ?? "");
  
    setIsEditCategoryOpen(false);
    setActiveMenuId(null);
  };

  // Сохранение изменений приложения.
  const saveEditedApp = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!editingApp) return;

    if (!editName.trim()) {
      notify("Введите название приложения");
      return;
    }

    if (editPath && !editPath.toLowerCase().endsWith(".exe")) {
      notify("Можно использовать только EXE-файлы");
      return;
    }

    const newPath = editPath.trim();

    // Если приложение уже было в автозапуске,
    // обновляем его запись при изменении пути.
    if (editingApp.autoStart) {
      try {
        await invoke("set_app_autostart", {
          appId: editingApp.id,
          exePath: newPath,
          enabled: Boolean(newPath),
        });
      } catch (error) {
        notify(`Не удалось обновить автозапуск: ${String(error)}`);
        return;
      }
    }

    setApps((current) =>
      current.map((app) =>
        app.id === editingApp.id
          ? {
              ...app,
              name: editName.trim(),
              description: editDescription.trim(),
              category: editCategory,
              executablePath: newPath || undefined,
              iconKey: editIconKey,
              icon: appIcons[editIconKey],
              color: editColor,
              background: editBackground,
              iconImagePath: editIconImagePath || undefined,
              backgroundImagePath:
                editBackgroundImagePath || undefined,
              autoStart: Boolean(editingApp.autoStart && newPath),
            }
          : app,
      ),
    );

    setEditingApp(null);
    notify("Изменения сохранены");
  };

  // Подтверждение удаления.
  const confirmDelete = async () => {
    if (!deletingApp) return;

    const deletedId = deletingApp.id;

    // Если приложение было в автозапуске, удаляем запись Windows.
    if (deletingApp.autoStart) {
      try {
        await invoke("set_app_autostart", {
          appId: deletedId,
          exePath: deletingApp.executablePath ?? "",
          enabled: false,
        });
      } catch (error) {
        notify(
          `Не удалось удалить запись автозапуска: ${String(error)}`,
        );
        return;
      }
    }

    setApps((current) =>
      current.filter((app) => app.id !== deletedId),
    );

    setQuickLaunchIds((current) =>
      current.filter((id) => id !== deletedId),
    );

    if (editingApp?.id === deletedId) {
      setEditingApp(null);
    }

    setDeletingApp(null);
    setActiveMenuId(null);
    if (selectedAppId === deletedId) {
      setSelectedAppId(null);
    }

    notify("Приложение удалено");
  };

  // Добавление и удаление из избранного.
  const toggleFavorite = (id: number) => {
    setApps((current) =>
      current.map((app) =>
        app.id === id ? { ...app, favorite: !app.favorite } : app,
      ),
    );
  };

  // Запуск приложения через Rust.
  const launchApp = async (app: AppItem) => {
    if (!app.executablePath) {
      notify("Для этого приложения не указан EXE-файл");
      return;
    }

    try {
      await invoke("launch_app", {
        path: app.executablePath,
      });

      setApps((current) =>
        current.map((item) =>
          item.id === app.id
            ? { ...item, lastUsed: "Только что" }
            : item,
        ),
      );

      notify(`${app.name} запущено`);
    } catch (error) {
      notify(`Ошибка запуска: ${String(error)}`);
    }
  };

  const selectPage = (page: string) => {
    setSelectedAppId(null);
    setActivePage(page);
    setActiveCategory("Все");
    setSearch("");
    setShowSettings(false);
  };

  // Фильтрация результатов сканирования.
  const filteredScannedApps = scannedApps.filter((app) => {
    const query = scanSearch.trim().toLowerCase();

    if (!query) return true;

    return (
      app.name.toLowerCase().includes(query) ||
      app.publisher.toLowerCase().includes(query) ||
      app.path.toLowerCase().includes(query)
    );
  });

  const selectedScannedCount = selectedScanPaths.length;

  const visibleSelectableApps = filteredScannedApps.filter(
    (app) => !app.alreadyAdded,
  );

  const allVisibleScannedSelected =
    visibleSelectableApps.length > 0 &&
    visibleSelectableApps.every((app) =>
      selectedScanPaths.includes(app.path),
    );

  // ============================================================
  // БЫСТРЫЙ ЗАПУСК
  // ============================================================

  const quickLaunchApps = quickLaunchIds
    .map((id) => apps.find((app) => app.id === id))
    .filter((app): app is AppItem => Boolean(app));

  const filteredQuickLaunchApps = apps.filter((app) =>
    app.name
      .toLowerCase()
      .includes(quickLaunchSearch.trim().toLowerCase()),
  );

  const toggleQuickLaunch = (id: number) => {
    if (quickLaunchIds.includes(id)) {
      setQuickLaunchIds((current) =>
        current.filter((item) => item !== id),
      );

      return;
    }

    if (quickLaunchIds.length >= 5) {
      notify("Можно закрепить не более 5 приложений");
      return;
    }

    setQuickLaunchIds((current) => [...current, id]);
  };

  return (
    <div
      className="app-shell"
      data-theme={theme}
      style={{ "--accent": accent } as React.CSSProperties}
      onClick={() => {
        if (activeMenuId !== null) {
          setActiveMenuId(null);
        }

        setIsSortOpen(false);
      }}
    >
      <WindowTitleBar isMaximized={isMaximized} />

      <Sidebar
        apps={apps}
        activePage={activePage}
        activeCategory={activeCategory}
        quickLaunchApps={quickLaunchApps}
        showSettings={showSettings}
        onSelectPage={selectPage}
        onSelectCategory={(category) => { setActivePage("Библиотека"); setActiveCategory(category); }}
        onOpenQuickLaunch={() => { setQuickLaunchSearch(""); setShowQuickLaunchModal(true); }}
        onLaunch={(app) => void launchApp(app)}
        onToggleQuickLaunch={toggleQuickLaunch}
        onToggleSettings={() => setShowSettings(!showSettings)}
      />

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Niyin</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{showSettings ? "Настройки" : activePage}</strong>
          </div>

          <div className="topbar-actions">
            <div className="topbar-divider" />

            <button
              className="icon-button"
              title="Настройки"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        <div className="page-content">
        <AnimatePresence mode="wait" initial={false}>
          {showSettings ? (
            <SettingsPage accent={accent} onAccentChange={setAccent} theme={theme} onThemeChange={setTheme} launcherAutoStart={niyinAutoStart} isAutostartReady={isAutostartReady} onToggleLauncherAutoStart={toggleNiyinAutoStart} />
          ) : selectedApp ? (
            
            (() => {
              const DetailIcon = selectedApp.icon;
            
              const detailUsage = selectedApp.executablePath
                ? usageStats[normalizeExecutablePath(selectedApp.executablePath)]
                : undefined;
            
              const detailIsRunning = Boolean(detailUsage?.runningSince);
            
              const detailTotalUsage = getUsageSeconds(detailUsage, statsClock);
            
              const RelatedIcon = categoryIcons[selectedApp.category];
            
              const relatedApps = apps
              .filter(
                (app) =>
                  app.category === selectedApp.category &&
                  app.id !== selectedApp.id,
              )
              .slice(0, 6);
            
              return (
                <motion.section
                  className="app-details-page"
                  key={selectedApp.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                >
                  <button
                    type="button"
                    className="app-details-back"
                    onClick={() => setSelectedAppId(null)}
                  >
                    <ArrowLeft size={17} />
                    Назад в библиотеку
                  </button>
            
                  <div
                    className="app-details-hero"
                    style={{
                      backgroundImage: selectedApp.backgroundImagePath
                        ? `linear-gradient(90deg, rgba(12,12,16,.94), rgba(12,12,16,.22)), url("${convertFileSrc(selectedApp.backgroundImagePath)}")`
                        : `linear-gradient(115deg, ${selectedApp.gradientStart ?? selectedApp.background} 0%, ${selectedApp.gradientEnd ?? "#17171d"} 100%)`,
                    }}
                  >
                    <div className="app-details-hero-content">
                      <div
                        className="app-details-icon"
                        style={{ color: selectedApp.color }}
                      >
                        {selectedApp.iconImagePath ? (
                          <img
                            src={convertFileSrc(selectedApp.iconImagePath)}
                            alt=""
                          />
                        ) : (
                          <DetailIcon size={42} />
                        )}
                      </div>
            
                      <div className="app-details-heading">
                        <div className="app-details-eyebrow">
                          <RelatedIcon size={14} />
                          {selectedApp.category}
                        </div>
            
                        <h1>{selectedApp.name}</h1>
            
                        <p>
                          {selectedApp.description || "Описание пока не добавлено"}
                        </p>
                      </div>
            
                      <div className="app-details-actions">
                        <button
                          type="button"
                          className="app-details-launch"
                          onClick={() => void launchApp(selectedApp)}
                          disabled={!selectedApp.executablePath}
                        >
                          <Play size={17} fill="currentColor" />
                          Запустить
                        </button>
            
                        <button
                          type="button"
                          className="app-details-edit"
                          onClick={() => startEditing(selectedApp)}
                        >
                          <Pencil size={16} />
                          Изменить
                        </button>
                      </div>
                    </div>
                  </div>
            
                  <div className="app-details-stats">
                    <div className="app-details-stat">
                      <span>Всего времени</span>
                      <strong>
                        <Timer size={17} />
                        {formatUsageDuration(detailTotalUsage)}
                      </strong>
                    </div>
            
                    <div className="app-details-stat">
                      <span>Последний запуск</span>
                      <strong>
                        <Clock3 size={17} />
                        {detailUsage?.lastStartedAt
                          ? formatUsageDate(detailUsage.lastStartedAt)
                          : "Нет данных"}
                      </strong>
                    </div>
            
                    <div className="app-details-stat">
                      <span>Состояние</span>
                      <strong className={detailIsRunning ? "is-running" : ""}>
                        <span className="app-details-status-dot" />
                        {detailIsRunning ? "Сейчас запущено" : "Не запущено"}
                      </strong>
                    </div>
                  </div>
            
                  <section className="app-details-related">
                    <div className="app-details-section-heading">
                      <div>
                        <div className="eyebrow">ВАША КОЛЛЕКЦИЯ</div>
                        <h2>
                          Ещё из категории «{selectedApp.category}»
                        </h2>
                      </div>
                    </div>
            
                    {relatedApps.length > 0 ? (
                      <div className="app-details-related-grid">
                        {relatedApps.map((app) => {
                          const RelatedAppIcon = app.icon;
            
                          const relatedUsage = app.executablePath
                            ? usageStats[normalizeExecutablePath(app.executablePath)]
                            : undefined;
            
                          return (
                            <article
                              className="app-details-related-card"
                              key={app.id}
                              onClick={() => setSelectedAppId(app.id)}
                            >
                              <div
                                className="app-details-related-icon"
                                style={{ color: app.color }}
                              >
                                {app.iconImagePath ? (
                                  <img
                                    src={convertFileSrc(app.iconImagePath)}
                                    alt=""
                                  />
                                ) : (
                                  <RelatedAppIcon size={25} />
                                )}
                              </div>
            
                              <div className="app-details-related-info">
                                <strong>{app.name}</strong>
                                <span>
                                  {formatUsageDuration(
                                    getUsageSeconds(relatedUsage, statsClock),
                                  )} использовано
                                </span>
                              </div>
            
                              <ChevronDown
                                size={16}
                                className="app-details-related-arrow"
                              />
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="app-details-empty-related">
                        Пока нет других приложений в этой категории.
                      </div>
                    )}
                  </section>
                </motion.section>
              );
            })()

            ) : activePage === "Недавние" ? (
            <section className="recent-page">
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ИСТОРИЯ</div>
                  <h1>Недавние приложения</h1>
                  <p>
                    Время запусков, завершения и продолжительность использования.
                  </p>
                </div>
              </div>

              {recentApps.length > 0 ? (
                <div className="recent-list">
                  {recentApps.map(({ app, usage }) => {
                    const Icon = app.icon;
                    const isRunning = Boolean(usage.runningSince);

                    return (
                      <article className="recent-item" key={app.id}>
                        <div
                          className="recent-app-icon"
                          style={{
                            color: app.color,
                          }}
                        >
                          {app.iconImagePath ? (
                            <img
                              src={convertFileSrc(app.iconImagePath)}
                              alt=""
                            />
                          ) : (
                            <Icon size={22} strokeWidth={1.8} />
                          )}
                        </div>

                        <div className="recent-app-details">
                          <div className="recent-app-heading">
                            <h3>{app.name}</h3>

                            <span
                              className={`recent-status ${isRunning ? "running" : ""}`}
                            >
                              <span />
                              {isRunning ? "Запущено" : "Не запущено"}
                            </span>
                          </div>

                          <div className="recent-app-times">
                            <span>
                              Последний запуск:{" "}
                              <strong>
                                {formatUsageDate(usage.lastStartedAt)}
                              </strong>
                            </span>

                            <span>
                              Последнее закрытие:{" "}
                              <strong>
                                {isRunning
                                  ? "Сейчас работает"
                                  : formatUsageDate(usage.lastEndedAt)}
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className="recent-total">
                          <span>Всего использовано</span>
                          <strong>
                            {formatUsageDuration(
                              getUsageSeconds(usage, statsClock),
                            )}
                          </strong>
                        </div>

                        <button
                          className="launch-button"
                          onClick={() => launchApp(app)}
                        >
                          <Play size={13} fill="currentColor" />
                          Запустить
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-state">
                  <Clock3 size={30} />
                  <h3>История запусков пока пуста</h3>
                  <p>
                    Укажите путь к EXE-файлу приложения через его
                    редактирование. После этого Niyin Launcher начнёт отслеживать
                    запуски и время работы.
                  </p>
                </div>
              )}
            </section>
          ) : (
            <>
              <section className="library-section">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">ВАША КОЛЛЕКЦИЯ</div>

                    <h2>
                      {activePage === "Избранное"
                        ? "Избранное"
                        : "Мои приложения"}
                    </h2>
                  </div>

                  <div className="library-actions">
                    <div className="search-box">
                      <Search size={17} />

                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Найти приложение..."
                      />
                    </div>

                    <button
                      type="button"
                      className="scan-icon-button"
                      onClick={() => void scanInstalledApps()}
                      title="Сканировать установленные приложения"
                      disabled={!isStoreReady || isScanning}
                    >
                      <ScanSearch size={18} />
                    </button>

                    <button
                      className="add-icon-button"
                      onClick={() => setShowAddModal(true)}
                      title="Добавить приложение"
                    >
                      <Plus size={19} />
                    </button>
                  </div>
                </div>

                <div className="filter-row">
                  {categories.map((category) => (
                    <button
                      key={category}
                      className={`filter-chip ${activeCategory === category ? "selected" : ""}`}
                      onClick={() => {
                        setActiveCategory(category);
                        setActivePage("Библиотека");
                      }}
                    >
                      {category}

                      <span className="filter-count">
                        {category === "Все"
                          ? apps.length
                          : apps.filter((app) => app.category === category).length}
                      </span>
                    </button>
                  ))}

                  <div className="filter-spacer" />

                  <div
                    className={`sort-select-wrap ${isSortOpen ? "is-open" : ""}`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="sort-select-trigger"
                      onClick={() => setIsSortOpen((current) => !current)}
                      aria-haspopup="listbox"
                      aria-expanded={isSortOpen}
                    >
                      <span>
                        {sortOptions.find(
                          (option) => option.value === sortMode,
                        )?.label}
                      </span>

                      <ChevronDown size={15} />
                    </button>

                    <AnimatePresence>
                      {isSortOpen && (
                        <motion.div
                          className="sort-dropdown"
                          role="listbox"
                          initial={{
                            opacity: 0,
                            y: -7,
                            scale: 0.97,
                          }}
                          animate={{
                            opacity: 1,
                            y: 0,
                            scale: 1,
                          }}
                          exit={{
                            opacity: 0,
                            y: -5,
                            scale: 0.97,
                          }}
                          transition={{
                            duration: 0.16,
                            ease: "easeOut",
                          }}
                        >
                          {sortOptions.map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              role="option"
                              aria-selected={sortMode === option.value}
                              className={`sort-dropdown-item ${
                                sortMode === option.value ? "selected" : ""
                              }`}
                              onClick={() => {
                                setSortMode(option.value);
                                setIsSortOpen(false);
                              }}
                            >
                              <span>{option.label}</span>

                              {sortMode === option.value && (
                                <span className="sort-dropdown-check">✓</span>
                              )}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {filteredApps.length > 0 ? (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`${activeCategory}-${activePage}-${sortMode}`}
                      className="apps-grid"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        duration: 0.3,
                        ease: "easeInOut",
                      }}
                    >
                      {filteredApps.map((app) => {
                        const Icon = app.icon;

                        const usage = app.executablePath
                          ? usageStats[
                              normalizeExecutablePath(app.executablePath)
                            ]
                          : undefined;

                        const isRunning = Boolean(usage?.runningSince);

                        const totalUsage = getUsageSeconds(
                          usage,
                          statsClock,
                        );

                        const hasCustomBackground = Boolean(
                          app.backgroundImagePath,
                        );

                        const hasAutoGradient =
                          !hasCustomBackground &&
                          Boolean(
                            app.gradientStart && app.gradientEnd,
                          );

                        const cardClassName = [
                          "app-card",
                          hasCustomBackground
                            ? "has-background-image"
                            : "",
                          hasAutoGradient ? "has-auto-gradient" : "",
                        ]
                          .filter(Boolean)
                          .join(" ");

                        return (
                          <article
                              key={app.id}
                              className={cardClassName}
                              onDoubleClick={(event) => {
                                if ((event.target as HTMLElement).closest("button")) return;
                                setSelectedAppId(app.id);
                              }}
                              title="Дважды щёлкните, чтобы открыть подробности"
                            style={
                              {
                                "--card-gradient-start":
                                  app.gradientStart ?? "#18181e",
                                "--card-gradient-end":
                                  app.gradientEnd ?? "#18181e",
                                "--card-accent":
                                  app.accentColor ?? "var(--accent)",
                              } as React.CSSProperties
                            }
                          >
                            {hasCustomBackground && (
                              <>
                                <div
                                  className="app-card-background"
                                  style={{
                                    backgroundImage: `url("${convertFileSrc(
                                      app.backgroundImagePath!,
                                    )}")`,
                                  }}
                                  aria-hidden="true"
                                />

                                <div
                                  className="app-card-blur"
                                  aria-hidden="true"
                                />

                                <div
                                  className="app-card-shade"
                                  aria-hidden="true"
                                />
                              </>
                            )}

                            <div
                              className="app-card-top"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <div
                                className="app-icon"
                                style={{
                                  color: app.color,
                                }}
                              >
                                {app.iconImagePath ? (
                                  <img
                                    className="app-icon-image"
                                    src={convertFileSrc(app.iconImagePath)}
                                    alt=""
                                  />
                                ) : (
                                  <Icon
                                    size={27}
                                    strokeWidth={1.8}
                                  />
                                )}
                              </div>

                              {/* Избранное */}
                              <motion.button
                                type="button"
                                className={`favorite-button ${
                                  app.favorite ? "is-favorite" : ""
                                }`}
                                onClick={() => toggleFavorite(app.id)}
                                title={
                                  app.favorite
                                    ? "Убрать из избранного"
                                    : "Добавить в избранное"
                                }
                                aria-pressed={app.favorite}
                                whileTap={{ scale: 0.85 }}
                              >
                                <motion.span
                                  style={{ display: "inline-flex" }}
                                  initial={false}
                                  animate={
                                    app.favorite
                                      ? "selected"
                                      : "unselected"
                                  }
                                  variants={{
                                    selected: {
                                      scale: [1, 1.4, 1],
                                      rotate: [0, -15, 0],
                                      transition: {
                                        duration: 0.32,
                                        ease: "easeOut",
                                      },
                                    },
                                    unselected: {
                                      scale: [1, 0.8, 1],
                                      rotate: [0, 12, 0],
                                      transition: {
                                        duration: 0.24,
                                        ease: "easeOut",
                                      },
                                    },
                                  }}
                                >
                                  <Star
                                    size={17}
                                    fill={app.favorite ? "currentColor" : "none"}
                                  />
                                </motion.span>
                              </motion.button>

                              <motion.button
                                type="button"
                                className={`autostart-button ${
                                  app.autoStart ? "is-active" : ""
                                }`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void toggleAppAutoStart(app);
                                }}
                                title={
                                  !app.executablePath
                                    ? "Сначала укажите EXE-файл"
                                    : app.autoStart
                                      ? "Убрать из автозапуска"
                                      : "Добавить в автозапуск"
                                }
                                aria-label={
                                  app.autoStart
                                    ? "Убрать из автозапуска"
                                    : "Добавить в автозапуск"
                                }
                                aria-pressed={Boolean(app.autoStart)}
                                disabled={
                                  !app.executablePath ||
                                  !isAutostartReady
                                }
                                whileTap={{ scale: 0.85 }}
                              >
                                <motion.span
                                  initial={false}
                                  animate={{
                                    scale: app.autoStart ? 1 : 0.95,
                                    rotate: app.autoStart ? 0 : -8,
                                  }}
                                  transition={{
                                    duration: 0.18,
                                    ease: "easeOut",
                                  }}
                                  style={{ display: "inline-flex" }}
                                >
                                  <Zap
                                    size={16}
                                    fill={
                                      app.autoStart
                                        ? "currentColor"
                                        : "none"
                                    }
                                  />
                                </motion.span>
                              </motion.button>

                              {/* Дополнительное меню */}
                              <button
                                type="button"
                                className="card-more"
                                onClick={(event) => {
                                  event.stopPropagation();

                                  setActiveMenuId((current) =>
                                    current === app.id
                                      ? null
                                      : app.id,
                                  );
                                }}
                                title="Ещё"
                                aria-haspopup="menu"
                                aria-expanded={activeMenuId === app.id}
                              >
                                <MoreHorizontal size={19} />
                              </button>
                            </div>

                            {/* Анимированное меню карточки */}
                            <AnimatePresence>
                              {activeMenuId === app.id && (
                                <motion.div
                                  className="card-menu"
                                  role="menu"
                                  initial={{
                                    opacity: 0,
                                    y: -8,
                                    scale: 0.94,
                                  }}
                                  animate={{
                                    opacity: 1,
                                    y: 0,
                                    scale: 1,
                                  }}
                                  exit={{
                                    opacity: 0,
                                    y: -5,
                                    scale: 0.96,
                                  }}
                                  transition={{
                                    duration: 0.16,
                                    ease: "easeOut",
                                  }}
                                  style={{
                                    transformOrigin: "top right",
                                  }}
                                  onClick={(event) =>
                                    event.stopPropagation()
                                  }
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="card-menu-item"
                                    onClick={() => startEditing(app)}
                                  >
                                    <Pencil size={15} />
                                    <span>Редактировать</span>
                                  </button>

                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="card-menu-item danger"
                                    onClick={() => {
                                      setDeletingApp(app);
                                      setActiveMenuId(null);
                                    }}
                                  >
                                    <Trash2 size={15} />
                                    <span>Удалить</span>
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>

                            <div className="app-card-info">
                              <h3>{app.name}</h3>
                              <p>{app.description}</p>
                            </div>

                            <div className="app-usage">
                              <div className="app-usage-time">
                                <Timer size={13} />
                                <strong>
                                  {formatUsageDuration(totalUsage)}
                                </strong>
                              </div>

                              <div
                                className={`app-running-state ${
                                  isRunning ? "active" : ""
                                }`}
                                title={
                                  usage?.lastStartedAt
                                    ? `Последний запуск: ${formatUsageDate(
                                        usage.lastStartedAt,
                                      )}`
                                    : "Статистика пока не собиралась"
                                }
                              >
                                <span className="app-running-dot" />

                                {isRunning
                                  ? "Сейчас запущено"
                                  : usage?.lastStartedAt
                                    ? `Запуск: ${formatUsageDate(
                                        usage.lastStartedAt,
                                      )}`
                                    : app.executablePath
                                      ? "Ещё не запускалось"
                                      : "Укажите EXE для статистики"}
                              </div>
                            </div>

                            <div className="app-card-bottom">
                              <div className="app-meta">
                                <span className="app-category-dot" />
                                {app.category}
                              </div>

                              <button
                                className="launch-button"
                                onClick={() => launchApp(app)}
                              >
                                <Play size={13} fill="currentColor" />
                                Запустить
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </motion.div>
                  </AnimatePresence>
                ) : (
                  <div className="empty-state">
                    <Search size={29} />
                    <h3>Ничего не найдено</h3>

                    <p>
                      Попробуйте изменить поисковый запрос или категорию.
                    </p>

                    <button
                      className="text-button"
                      onClick={() => {
                        setSearch("");
                        setActiveCategory("Все");
                        setActivePage("Библиотека");
                      }}
                    >
                      Сбросить фильтры
                    </button>
                  </div>
                )}
              </section>

              <footer className="page-footer">
                <span>
                  Niyin Launcher <span className="footer-version">v0.1.0</span>
                </span>
              </footer>
            </>
          )}
          </AnimatePresence>
        </div>
      </main>

      {/* ============================================================
          ОКНО БЫСТРОГО ЗАПУСКА
      ============================================================ */}

      <AnimatePresence>
        {showQuickLaunchModal && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowQuickLaunchModal(false);
              }
            }}
          >
            <motion.div
              className="add-modal quick-launch-modal"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="modal-heading">
                <div>
                  <div className="eyebrow">ПЕРСОНАЛИЗАЦИЯ</div>
                  <h2>Быстрый запуск</h2>
                  <p>
                    Закрепи до пяти приложений для быстрого доступа.
                  </p>
                </div>

                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setShowQuickLaunchModal(false)}
                >
                  <X size={19} />
                </button>
              </div>

              <div className="quick-launch-modal-counter">
                <div>
                  <Zap size={16} />
                  <span>Закреплено приложений</span>
                </div>

                <strong>{quickLaunchApps.length}/5</strong>
              </div>

              <div className="scan-search-box quick-launch-search">
                <Search size={17} />

                <input
                  value={quickLaunchSearch}
                  onChange={(event) =>
                    setQuickLaunchSearch(event.target.value)
                  }
                  placeholder="Найти приложение..."
                />

                {quickLaunchSearch && (
                  <button
                    type="button"
                    onClick={() => setQuickLaunchSearch("")}
                    title="Очистить поиск"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="quick-launch-select-list">
                {filteredQuickLaunchApps.length > 0 ? (
                  filteredQuickLaunchApps.map((app) => {
                    const Icon = app.icon;
                    const selected = quickLaunchIds.includes(app.id);
                    const limitReached =
                      quickLaunchIds.length >= 5 && !selected;

                    return (
                      <button
                        type="button"
                        key={app.id}
                        className={`quick-launch-select-item ${
                          selected ? "selected" : ""
                        } ${limitReached ? "limit-reached" : ""}`}
                        onClick={() => toggleQuickLaunch(app.id)}
                        disabled={limitReached}
                      >
                        <span className="quick-launch-select-icon">
                          {app.iconImagePath ? (
                            <img
                              src={convertFileSrc(app.iconImagePath)}
                              alt=""
                            />
                          ) : (
                            <Icon size={21} />
                          )}
                        </span>

                        <span className="quick-launch-select-info">
                          <strong>{app.name}</strong>
                          <small>{app.category}</small>
                        </span>

                        <span className="quick-launch-select-check">
                          {selected ? (
                            <span className="quick-launch-checked">✓</span>
                          ) : (
                            <Plus size={17} />
                          )}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div className="quick-launch-empty-results">
                    <Search size={25} />
                    <strong>Приложения не найдены</strong>
                    <span>
                      Измени поисковый запрос или добавь приложение в библиотеку.
                    </span>
                  </div>
                )}
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowQuickLaunchModal(false)}
                >
                  Готово
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================
          ОКНО АВТОМАТИЧЕСКОГО СКАНИРОВАНИЯ ПРИЛОЖЕНИЙ
      ============================================================ */}

      <AnimatePresence>
        {showScanModal && (
          <motion.div
            className="modal-backdrop scan-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowScanModal(false);
              }
            }}
          >
            <motion.div
              className="add-modal scan-modal"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="modal-heading scan-modal-heading">
                <div>
                  <div className="eyebrow">
                    АВТОМАТИЧЕСКОЕ ОБНАРУЖЕНИЕ
                  </div>
                  <h2>Найденные приложения</h2>

                  <p>
                    Выбери программы, которые хочешь добавить в библиотеку.
                  </p>
                </div>

                <button
                  type="button"
                  className="icon-button"
                  title="Закрыть"
                  onClick={() => setShowScanModal(false)}
                >
                  <X size={19} />
                </button>
              </div>

              <div className="scan-toolbar">
                <div className="scan-search-box">
                  <Search size={17} />

                  <input
                    value={scanSearch}
                    onChange={(event) =>
                      setScanSearch(event.target.value)
                    }
                    placeholder="Поиск найденных программ..."
                  />
                </div>

                <button
                  type="button"
                  className="secondary-button scan-refresh-button"
                  onClick={() => void scanInstalledApps()}
                  disabled={isScanning || isAddingScannedApps}
                  title="Запустить сканирование повторно"
                >
                  <RefreshCw
                    size={14}
                    className={isScanning ? "scan-spinning" : ""}
                  />
                  Повторить
                </button>
              </div>

              <div className="scan-list-toolbar">
                <span>
                  {isScanning
                    ? scannedApps.length > 0
                      ? `Найдено ${scannedApps.length} · загружаются иконки`
                      : "Поиск установленных программ..."
                    : `Найдено: ${scannedApps.length} · выбрано: ${selectedScannedCount}`}
                </span>

                <button
                  type="button"
                  className="scan-select-all"
                  onClick={toggleAllScannedApps}
                  disabled={visibleSelectableApps.length === 0}
                >
                  {allVisibleScannedSelected
                    ? "Снять выбор"
                    : "Выбрать все"}
                </button>
              </div>

              <div className="scan-app-list">
                {isScanning && scannedApps.length === 0 && (
                  <div className="scan-loading">
                    <Loader2
                      size={30}
                      className="scan-spinning"
                    />

                    <strong>Ищем установленные программы</strong>

                    <span>
                      Проверяем записи Windows и собираем список приложений.
                    </span>
                  </div>
                )}

                {scanError && (
                  <div className="scan-error">
                    <X size={22} />
                    <strong>Не удалось выполнить сканирование</strong>
                    <span>{scanError}</span>
                  </div>
                )}

                {!isScanning &&
                  !scanError &&
                  scannedApps.length === 0 && (
                    <div className="scan-empty">
                      <Folder size={30} />

                      <strong>Приложения не найдены</strong>

                      <span>
                        Windows не вернула зарегистрированные программы
                        с доступными исполняемыми файлами.
                      </span>
                    </div>
                  )}

                {filteredScannedApps.length === 0 &&
                  scannedApps.length > 0 &&
                  !scanError && (
                    <div className="scan-empty">
                      <Search size={27} />
                      <strong>Ничего не найдено</strong>
                      <span>
                        Попробуй изменить поисковый запрос.
                      </span>
                    </div>
                  )}

                {filteredScannedApps.map((app) => {
                  const isSelected = selectedScanPaths.includes(
                    app.path,
                  );

                  return (
                    <label
                      key={normalizeExecutablePath(app.path)}
                      className={`scan-app-row ${
                        app.alreadyAdded ? "already-added" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={app.alreadyAdded || isSelected}
                        disabled={app.alreadyAdded || isScanning}
                        onChange={() =>
                          toggleScannedApp(app.path)
                        }
                      />

                      <div className="scan-app-icon">
                        {app.iconImagePath ? (
                          <img
                            src={convertFileSrc(app.iconImagePath)}
                            alt=""
                          />
                        ) : (
                          <AppWindow size={21} />
                        )}
                      </div>

                      <div className="scan-app-info">
                        <strong title={app.name}>
                          {app.name}
                        </strong>

                        <span
                          title={
                            app.publisher || "Неизвестный издатель"
                          }
                        >
                          {app.publisher || "Неизвестный издатель"}
                          {app.version ? ` · ${app.version}` : ""}
                        </span>

                        <small title={app.path}>
                          {app.path}
                        </small>
                      </div>

                      <div
                        className={`scan-app-status ${
                          app.alreadyAdded ? "added" : ""
                        }`}
                      >
                        {app.alreadyAdded
                          ? "Уже добавлено"
                          : isSelected
                            ? "Выбрано"
                            : "Не выбрано"}
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="scan-modal-footer">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowScanModal(false)}
                >
                  Закрыть
                </button>

                <button
                  type="button"
                  className="primary-button"
                  disabled={
                    isScanning ||
                    isAddingScannedApps ||
                    selectedScannedCount === 0
                  }
                  onClick={() =>
                    void addSelectedScannedApps()
                  }
                >
                  {isAddingScannedApps ? (
                    <Loader2
                      size={16}
                      className="scan-spinning"
                    />
                  ) : (
                    <Plus size={16} />
                  )}

                  Добавить выбранные ({selectedScannedCount})
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Модальное окно добавления */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowAddModal(false);
              }
            }}
          >
            <motion.form
              className="add-modal"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onSubmit={addApp}
            >
              <div className="modal-heading">
                <div>
                  <div className="eyebrow">НОВОЕ ПРИЛОЖЕНИЕ</div>
                  <h2>Добавить в библиотеку</h2>
                </div>

                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setShowAddModal(false)}
                >
                  <X size={19} />
                </button>
              </div>

              <label className="field-label" htmlFor="app-name">
                Название приложения
              </label>

              <input
                id="app-name"
                className="modal-input"
                placeholder="Например, Visual Studio Code"
                value={appName}
                onChange={(event) =>
                  setAppName(event.target.value)
                }
                autoFocus
                required
              />

              <label className="field-label" htmlFor="app-path">
                Путь к исполняемому файлу
              </label>

              <div style={{ display: "flex", gap: "10px" }}>
                <input
                  id="app-path"
                  className="modal-input"
                  style={{ flex: 1, minWidth: 0 }}
                  placeholder="Выберите EXE-файл..."
                  value={appPath}
                  readOnly
                />

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => selectExe("add")}
                  style={{ whiteSpace: "nowrap" }}
                >
                  <Folder size={16} />
                  Обзор
                </button>
              </div>

              <div className="modal-note">
                <Folder size={16} />
                Вы сможете настроить иконку и категорию позже.
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowAddModal(false)}
                >
                  Отмена
                </button>

                <button
                  type="submit"
                  className="primary-button"
                >
                  <Plus size={16} />
                  Добавить
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Модальное окно редактирования */}
      <AnimatePresence>
        {editingApp && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setEditingApp(null);
              }
            }}
          >
            <motion.form
              className="add-modal edit-app-modal"
              style={{
                maxHeight: "calc(100vh - 40px)",
                overflowY: "auto",
              }}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onSubmit={saveEditedApp}
            >
              <div className="modal-heading">
                <div>
                  <div className="eyebrow">НАСТРОЙКИ ПРИЛОЖЕНИЯ</div>
                  <h2>Редактирование</h2>
                </div>

                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setEditingApp(null)}
                >
                  <X size={19} />
                </button>
              </div>

              <label className="field-label" htmlFor="edit-app-name">
                Название приложения
              </label>

              <input
                id="edit-app-name"
                className="modal-input"
                value={editName}
                onChange={(event) =>
                  setEditName(event.target.value)
                }
                required
              />

              <label
                className="field-label"
                htmlFor="edit-app-description"
              >
                Описание
              </label>

              <input
                id="edit-app-description"
                className="modal-input"
                value={editDescription}
                onChange={(event) =>
                  setEditDescription(event.target.value)
                }
                placeholder="Краткое описание приложения"
              />

              <label
                className="field-label"
                htmlFor="edit-app-category"
              >
                Категория
              </label>

              <div
  className={`sort-select-wrap ${
    isEditCategoryOpen ? "is-open" : ""
  }`}
  onClick={(event) => event.stopPropagation()}
>
  <button
    type="button"
    className="sort-select-trigger"
    onClick={() =>
      setIsEditCategoryOpen((current) => !current)
    }
    aria-haspopup="listbox"
    aria-expanded={isEditCategoryOpen}
  >
    <span>{editCategory}</span>
    <ChevronDown size={15} />
  </button>

  <AnimatePresence>
    {isEditCategoryOpen && (
      <motion.div
        className="sort-dropdown"
        role="listbox"
        initial={{
          opacity: 0,
          y: -7,
          scale: 0.97,
        }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
        }}
        exit={{
          opacity: 0,
          y: -5,
          scale: 0.97,
        }}
        transition={{
          duration: 0.16,
          ease: "easeOut",
        }}
      >
        {categories.slice(1).map((category) => (
          <button
            key={category}
            type="button"
            role="option"
            aria-selected={editCategory === category}
            className={`sort-dropdown-item ${
              editCategory === category ? "selected" : ""
            }`}
            onClick={() => {
              setEditCategory(category as AppCategory);
              setIsEditCategoryOpen(false);
            }}
          >
            <span>{category}</span>

            {editCategory === category && (
              <span className="sort-dropdown-check">
                ✓
              </span>
            )}
          </button>
        ))}
      </motion.div>
    )}
  </AnimatePresence>
</div>

              {/* Предпросмотр иконки */}
              <div className="edit-preview-section">
                <label className="field-label">Предпросмотр</label>

                <div className="edit-app-preview">
                  <div
                    className="edit-app-preview-icon"
                    style={{
                      color: editColor,
                    }}
                  >
                    {editIconImagePath ? (
                      <img
                        src={convertFileSrc(editIconImagePath)}
                        alt=""
                      />
                    ) : (
                      (() => {
                        const PreviewIcon = appIcons[editIconKey];
                        return (
                          <PreviewIcon
                            size={28}
                            strokeWidth={1.8}
                          />
                        );
                      })()
                    )}
                  </div>

                  <div className="edit-app-preview-info">
                    <strong>
                      {editName || "Название приложения"}
                    </strong>
                    <span>
                      {editDescription || "Описание приложения"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Выбор стандартной иконки */}
              <div className="edit-option-section">
                <label className="field-label">
                  Стандартная иконка
                </label>

                <div className="icon-options-grid">
                  {iconOptions.map((option) => {
                    const Icon = appIcons[option.key];
                    const selected = editIconKey === option.key;

                    return (
                      <button
                        key={option.key}
                        type="button"
                        title={option.name}
                        onClick={() => {
                          setEditIconKey(option.key);
                          setEditIconImagePath("");
                        }}
                        className={`icon-option ${
                          selected && !editIconImagePath
                            ? "selected"
                            : ""
                        }`}
                      >
                        <Icon size={21} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Пользовательская иконка */}
              <div className="edit-option-section">
                <label className="field-label">
                  Изображение иконки
                </label>

                <div className="image-picker-row">
                  <div className="image-picker-preview icon-picker-preview">
                    {editIconImagePath ? (
                      <img
                        src={convertFileSrc(editIconImagePath)}
                        alt=""
                      />
                    ) : (
                      <Image size={20} />
                    )}
                  </div>

                  <div className="image-picker-info">
                    <strong>
                      {editIconImagePath
                        ? getImageFileName(editIconImagePath)
                        : "Изображение не выбрано"}
                    </strong>
                    <span>PNG, JPG, WEBP, BMP или GIF</span>
                  </div>

                  <button
                    type="button"
                    className="secondary-button image-picker-button"
                    onClick={() => void selectAppImage("icon")}
                  >
                    <ImagePlus size={15} />
                    Выбрать
                  </button>
                </div>

                {editIconImagePath && (
                  <button
                    type="button"
                    className="remove-image-button"
                    onClick={() => setEditIconImagePath("")}
                  >
                    <RotateCcw size={13} />
                    Убрать изображение и вернуть стандартную иконку
                  </button>
                )}
              </div>

              {/* Цвет иконки */}
              <div className="edit-option-section">
                <label className="field-label">Цвет иконки</label>

                <div className="color-options">
                  {iconColors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      title={color}
                      onClick={() => setEditColor(color)}
                      style={{
                        background: color,
                        border:
                          editColor === color
                            ? "3px solid var(--accent)"
                            : "2px solid rgba(255,255,255,0.15)",
                        outline:
                          editColor === color
                            ? "2px solid rgba(255,255,255,0.35)"
                            : "none",
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Цвет фона иконки */}
              <div className="edit-option-section">
                <label className="field-label">Фон иконки</label>

                <div className="color-options">
                  {iconBackgrounds.map((color) => (
                    <button
                      key={color}
                      type="button"
                      title={color}
                      onClick={() => setEditBackground(color)}
                      style={{
                        width: "29px",
                        height: "29px",
                        borderRadius: "8px",
                        background: color,
                        border:
                          editBackground === color
                            ? "2px solid var(--accent)"
                            : "1px solid rgba(255,255,255,0.16)",
                        outline:
                          editBackground === color
                            ? "2px solid rgba(255,255,255,0.35)"
                            : "none",
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Фон карточки */}
              <div className="edit-option-section">
                <label className="field-label">
                  Фоновое изображение карточки
                </label>

                <div
                  className={`card-background-preview ${
                    editBackgroundImagePath ? "has-image" : ""
                  }`}
                  style={
                    editBackgroundImagePath
                      ? {
                          backgroundImage: `linear-gradient(180deg, rgba(12,12,18,0.08), rgba(12,12,18,0.78)), url("${convertFileSrc(
                            editBackgroundImagePath,
                          )}")`,
                        }
                      : undefined
                  }
                >
                  {!editBackgroundImagePath && (
                    <div className="card-background-placeholder">
                      <Image size={24} />
                      <span>Фоновое изображение не выбрано</span>
                    </div>
                  )}

                  {editBackgroundImagePath && (
                    <span className="card-background-preview-label">
                      {editName || "Приложение"}
                    </span>
                  )}
                </div>

                <div className="image-picker-row background-picker-row">
                  <div className="image-picker-preview background-picker-preview">
                    {editBackgroundImagePath ? (
                      <img
                        src={convertFileSrc(editBackgroundImagePath)}
                        alt=""
                      />
                    ) : (
                      <Image size={20} />
                    )}
                  </div>

                  <div className="image-picker-info">
                    <strong>
                      {editBackgroundImagePath
                        ? getImageFileName(editBackgroundImagePath)
                        : "Фон не выбран"}
                    </strong>
                    <span>
                      Изображение будет размываться снизу вверх
                    </span>
                  </div>

                  <button
                    type="button"
                    className="secondary-button image-picker-button"
                    onClick={() =>
                      void selectAppImage("background")
                    }
                  >
                    <ImagePlus size={15} />
                    Выбрать
                  </button>
                </div>

                {editBackgroundImagePath && (
                  <button
                    type="button"
                    className="remove-image-button"
                    onClick={() => setEditBackgroundImagePath("")}
                  >
                    <RotateCcw size={13} />
                    Убрать фоновое изображение
                  </button>
                )}
              </div>

              <label
                className="field-label"
                htmlFor="edit-app-path"
              >
                Путь к EXE-файлу
              </label>

              <div style={{ display: "flex", gap: "10px" }}>
                <input
                  id="edit-app-path"
                  className="modal-input"
                  style={{ flex: 1, minWidth: 0 }}
                  value={editPath}
                  readOnly
                  placeholder="EXE-файл не выбран"
                />

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => selectExe("edit")}
                  style={{ whiteSpace: "nowrap" }}
                >
                  <Folder size={16} />
                  Обзор
                </button>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditingApp(null)}
                >
                  Отмена
                </button>

                <button
                  type="submit"
                  className="primary-button"
                >
                  Сохранить
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Подтверждение удаления */}
      <AnimatePresence>
        {deletingApp && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setDeletingApp(null);
              }
            }}
          >
            <motion.div
              className="add-modal"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
            >
              <div className="modal-heading">
                <div>
                  <div className="eyebrow">УДАЛЕНИЕ</div>
                  <h2>Удалить приложение?</h2>
                </div>

                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setDeletingApp(null)}
                >
                  <X size={19} />
                </button>
              </div>

              <p
                style={{
                  color: "var(--text-secondary)",
                  lineHeight: 1.6,
                }}
              >
                Приложение <strong>{deletingApp.name}</strong> будет удалено
                из библиотеки Niyin Launcher. Сам файл программы на компьютере
                останется нетронутым.
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setDeletingApp(null)}
                >
                  Отмена
                </button>

                <button
                  type="button"
                  className="primary-button"
                  onClick={() => void confirmDelete()}
                  style={{ background: "#d95757" }}
                >
                  <Trash2 size={16} />
                  Удалить
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            <span className="status-dot" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

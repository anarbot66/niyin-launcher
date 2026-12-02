
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use sysinfo::{ProcessesToUpdate, System};

use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, State, WindowEvent,
};

// ============================================================
// ОБЫЧНЫЕ КОМАНДЫ
// ============================================================

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// Запускает выбранную программу Windows.
#[tauri::command]
fn launch_app(path: String) -> Result<(), String> {
    let exe_path = PathBuf::from(&path);

    if !exe_path.exists() {
        return Err("Файл программы не найден".to_string());
    }

    if !exe_path.is_file() {
        return Err("Указанный путь не является файлом".to_string());
    }

    let is_exe = exe_path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("exe"))
        .unwrap_or(false);

    if !is_exe {
        return Err("Можно запускать только EXE-файлы".to_string());
    }

    Command::new(&exe_path)
        .spawn()
        .map(|_| ())
        .map_err(|error| {
            format!("Не удалось запустить программу: {}", error)
        })
}


// ============================================================
// АВТОЗАПУСК WINDOWS
// ============================================================

#[cfg(windows)]
const WINDOWS_RUN_KEY: &str =
    r"Software\Microsoft\Windows\CurrentVersion\Run";

#[cfg(windows)]
const NIYIN_RUN_VALUE: &str = "Niyin Launcher";

#[cfg(windows)]
const LEGACY_CITRUS_RUN_VALUE: &str = "Citrus";

#[cfg(windows)]
const APP_RUN_PREFIX: &str = "CitrusApp_";

/// Записывает или удаляет параметр в разделе автозапуска Windows.
#[cfg(windows)]
fn write_autostart_value(
    value_name: &str,
    command: Option<&str>,
) -> Result<(), String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);

    let (run_key, _) = hkcu
        .create_subkey(WINDOWS_RUN_KEY)
        .map_err(|error| {
            format!("Не удалось открыть реестр Windows: {}", error)
        })?;

    match command {
        Some(command) => {
            run_key
                .set_value(value_name, &command)
                .map_err(|error| {
                    format!("Не удалось добавить автозапуск: {}", error)
                })
        }

        None => {
            match run_key.delete_value(value_name) {
                Ok(()) => Ok(()),

                // Если записи уже нет, считаем операцию успешной.
                Err(error)
                    if error.kind() == std::io::ErrorKind::NotFound =>
                {
                    Ok(())
                }

                Err(error) => Err(format!(
                    "Не удалось удалить запись автозапуска: {}",
                    error
                )),
            }
        }
    }
}

/// Проверяет наличие записи автозапуска.
#[cfg(windows)]
fn has_autostart_value(value_name: &str) -> Result<bool, String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);

    let run_key = match hkcu.open_subkey(WINDOWS_RUN_KEY) {
        Ok(key) => key,

        Err(error)
            if error.kind() == std::io::ErrorKind::NotFound =>
        {
            return Ok(false);
        }

        Err(error) => {
            return Err(format!(
                "Не удалось прочитать реестр Windows: {}",
                error
            ));
        }
    };

    Ok(run_key.get_value::<String, _>(value_name).is_ok())
}

/// Включает или выключает автозапуск отдельного приложения.
#[cfg(windows)]
#[tauri::command]
fn set_app_autostart(
    app_id: u64,
    exe_path: String,
    enabled: bool,
) -> Result<(), String> {
    let value_name = format!("{}{}", APP_RUN_PREFIX, app_id);

    if !enabled {
        return write_autostart_value(&value_name, None);
    }

    let exe = PathBuf::from(exe_path.trim());

    if !exe.is_file() {
        return Err("EXE-файл приложения не найден".to_string());
    }

    let is_exe = exe
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("exe"))
        .unwrap_or(false);

    if !is_exe {
        return Err("Автозапуск поддерживает только EXE-файлы".to_string());
    }

    // Кавычки необходимы, если путь содержит пробелы.
    let command = format!("\"{}\"", exe.display());

    // Ограничение для команды в Run-ключе Windows.
    if command.encode_utf16().count() > 260 {
        return Err(
            "Путь к приложению слишком длинный для автозапуска Windows"
                .to_string()
        );
    }

    write_autostart_value(&value_name, Some(&command))
}

/// Возвращает ID приложений, включённых в автозапуск.
#[cfg(windows)]
#[tauri::command]
fn get_app_autostart_ids() -> Result<Vec<u64>, String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);

    let run_key = match hkcu.open_subkey(WINDOWS_RUN_KEY) {
        Ok(key) => key,

        Err(error)
            if error.kind() == std::io::ErrorKind::NotFound =>
        {
            return Ok(Vec::new());
        }

        Err(error) => {
            return Err(format!(
                "Не удалось прочитать автозапуск: {}",
                error
            ));
        }
    };

    let mut ids = Vec::new();

    for entry in run_key.enum_values().flatten() {
        let (name, _) = entry;

        if let Some(id) = name
            .strip_prefix(APP_RUN_PREFIX)
            .and_then(|value| value.parse::<u64>().ok())
        {
            ids.push(id);
        }
    }

    ids.sort_unstable();

    Ok(ids)
}

/// Включает или выключает автозапуск Niyin Launcher.
#[cfg(windows)]
#[tauri::command]
fn set_launcher_autostart(enabled: bool) -> Result<(), String> {
    if !enabled {
        write_autostart_value(NIYIN_RUN_VALUE, None)?;
        return write_autostart_value(LEGACY_CITRUS_RUN_VALUE, None);
    }

    let exe = std::env::current_exe()
        .map_err(|error| {
            format!("Не удалось определить путь Niyin Launcher: {}", error)
        })?;

    let command = format!("\"{}\"", exe.display());

    if command.encode_utf16().count() > 260 {
        return Err(
            "Путь к Niyin Launcher слишком длинный для автозапуска Windows"
                .to_string()
        );
    }

    write_autostart_value(NIYIN_RUN_VALUE, Some(&command))?;
    write_autostart_value(LEGACY_CITRUS_RUN_VALUE, None)
}

/// Проверяет автозапуск Niyin Launcher и старую запись Citrus.
#[cfg(windows)]
#[tauri::command]
fn get_launcher_autostart() -> Result<bool, String> {
    Ok(has_autostart_value(NIYIN_RUN_VALUE)?
        || has_autostart_value(LEGACY_CITRUS_RUN_VALUE)?)
}

// Заглушки для других операционных систем.

#[cfg(not(windows))]
#[tauri::command]
fn set_app_autostart(
    _app_id: u64,
    _exe_path: String,
    _enabled: bool,
) -> Result<(), String> {
    Err("Автозапуск доступен только в Windows".to_string())
}

#[cfg(not(windows))]
#[tauri::command]
fn get_app_autostart_ids() -> Result<Vec<u64>, String> {
    Ok(Vec::new())
}

#[cfg(not(windows))]
#[tauri::command]
fn set_launcher_autostart(_enabled: bool) -> Result<(), String> {
    Err("Автозапуск доступен только в Windows".to_string())
}

#[cfg(not(windows))]
#[tauri::command]
fn get_launcher_autostart() -> Result<bool, String> {
    Ok(false)
}


// ============================================================
// СКАНИРОВАНИЕ УСТАНОВЛЕННЫХ ПРОГРАММ
// ============================================================

#[derive(Serialize)]
struct DetectedApp {
    name: String,
    path: String,
    publisher: String,
    version: String,
}

/// Приводит путь к единому виду для сравнения.
fn normalize_executable_path(path: &str) -> String {
    let normalized = path
        .trim()
        .replace('\\', "/")
        .to_lowercase();

    normalized
        .strip_prefix("//?/")
        .unwrap_or(&normalized)
        .to_string()
}

#[cfg(windows)]
fn resolve_exe_path(raw: &str) -> Option<PathBuf> {
    let raw = raw.trim();

    let candidate = if let Some(stripped) = raw.strip_prefix('"') {
        stripped.split('"').next()?.trim()
    } else {
        raw.split(',').next()?.trim()
    };

    let path = PathBuf::from(candidate);

    let is_exe = path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("exe"))
        .unwrap_or(false);

    if is_exe && path.is_file() {
        Some(path)
    } else {
        None
    }
}

#[cfg(windows)]
fn scan_registry_root(
    root: &winreg::RegKey,
    flags: u32,
    results: &mut Vec<DetectedApp>,
    known_paths: &mut HashSet<String>,
) {
    use winreg::enums::KEY_READ;

    let uninstall_path =
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall";

    let uninstall_key = match root.open_subkey_with_flags(
        uninstall_path,
        KEY_READ | flags,
    ) {
        Ok(key) => key,
        Err(_) => return,
    };

    for subkey_name in uninstall_key.enum_keys().flatten() {
        let app_key = match uninstall_key.open_subkey(&subkey_name) {
            Ok(key) => key,
            Err(_) => continue,
        };

        let name: String = match app_key.get_value("DisplayName") {
            Ok(value) => value,
            Err(_) => continue,
        };

        let name = name.trim().to_string();

        if name.is_empty() {
            continue;
        }

        let system_component: u32 = app_key
            .get_value("SystemComponent")
            .unwrap_or(0);

        if system_component == 1 {
            continue;
        }

        let release_type: String = app_key
            .get_value("ReleaseType")
            .unwrap_or_default();

        if !release_type.is_empty() {
            continue;
        }

        let display_icon: String = app_key
            .get_value("DisplayIcon")
            .unwrap_or_default();

        let executable = match resolve_exe_path(&display_icon) {
            Some(path) => path,
            None => continue,
        };

        let normalized_path = normalize_executable_path(
            &executable.to_string_lossy(),
        );

        if !known_paths.insert(normalized_path) {
            continue;
        }

        let publisher: String = app_key
            .get_value("Publisher")
            .unwrap_or_default();

        let version: String = app_key
            .get_value("DisplayVersion")
            .unwrap_or_default();

        results.push(DetectedApp {
            name,
            path: executable.to_string_lossy().to_string(),
            publisher,
            version,
        });
    }
}

#[cfg(windows)]
#[tauri::command]
fn scan_installed_apps() -> Result<Vec<DetectedApp>, String> {
    use winreg::enums::{
        HKEY_CURRENT_USER,
        HKEY_LOCAL_MACHINE,
        KEY_WOW64_32KEY,
        KEY_WOW64_64KEY,
    };

    use winreg::RegKey;

    let mut results = Vec::new();
    let mut known_paths = HashSet::new();

    let roots = [
        RegKey::predef(HKEY_LOCAL_MACHINE),
        RegKey::predef(HKEY_CURRENT_USER),
    ];

    for root in &roots {
        scan_registry_root(
            root,
            KEY_WOW64_64KEY,
            &mut results,
            &mut known_paths,
        );

        scan_registry_root(
            root,
            KEY_WOW64_32KEY,
            &mut results,
            &mut known_paths,
        );
    }

    results.sort_by(|a, b| {
        a.name.to_lowercase().cmp(&b.name.to_lowercase())
    });

    Ok(results)
}

#[cfg(not(windows))]
#[tauri::command]
fn scan_installed_apps() -> Result<Vec<DetectedApp>, String> {
    Ok(Vec::new())
}

// ============================================================
// ИЗОБРАЖЕНИЯ ПРИЛОЖЕНИЙ
// ============================================================

#[tauri::command]
fn save_app_image(
    app: tauri::AppHandle,
    source_path: String,
    kind: String,
) -> Result<String, String> {
    if kind != "icon" && kind != "background" {
        return Err("Неизвестный тип изображения".to_string());
    }

    let source = PathBuf::from(&source_path);

    if !source.is_file() {
        return Err("Выбранный файл не найден".to_string());
    }

    let extension = source
        .extension()
        .and_then(|ext| ext.to_str())
        .unwrap_or("")
        .to_lowercase();

    let allowed_extensions = [
        "png",
        "jpg",
        "jpeg",
        "webp",
        "bmp",
        "gif",
    ];

    if !allowed_extensions.contains(&extension.as_str()) {
        return Err("Неподдерживаемый формат изображения".to_string());
    }

    let metadata = fs::metadata(&source)
        .map_err(|error| error.to_string())?;

    if metadata.len() > 20 * 1024 * 1024 {
        return Err("Размер изображения не должен превышать 20 МБ".to_string());
    }

    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;

    let images_dir = app_data_dir.join("images");

    fs::create_dir_all(&images_dir)
        .map_err(|error| error.to_string())?;

    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();

    let file_name = format!(
        "{}_{}.{}",
        kind,
        timestamp,
        extension
    );

    let destination = images_dir.join(file_name);

    fs::copy(&source, &destination)
        .map_err(|error| {
            format!("Не удалось сохранить изображение: {}", error)
        })?;

    Ok(destination.to_string_lossy().to_string())
}

/// Извлекает иконку из EXE и сохраняет её в PNG.
#[tauri::command]
fn extract_exe_icon(
    app: tauri::AppHandle,
    exe_path: String,
) -> Result<String, String> {
    use icoextract_rs::thumbnail::{
        generate_thumbnail,
        ThumbnailOptions,
    };

    let exe = PathBuf::from(&exe_path);

    if !exe.is_file() {
        return Err("EXE-файл не найден".to_string());
    }

    if !exe
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("exe"))
        .unwrap_or(false)
    {
        return Err("Выбранный файл не является EXE".to_string());
    }

    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;

    let images_dir = app_data_dir.join("images");

    fs::create_dir_all(&images_dir)
        .map_err(|error| error.to_string())?;

    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();

    let destination = images_dir.join(
        format!("exe_icon_{}.png", timestamp)
    );

    generate_thumbnail(
        &exe,
        &destination,
        ThumbnailOptions::new(256, true),
    )
    .map_err(|error| {
        format!("Не удалось извлечь иконку: {}", error)
    })?;

    Ok(destination.to_string_lossy().to_string())
}

// ============================================================
// АВТОМАТИЧЕСКАЯ ЦВЕТОВАЯ ПАЛИТРА ИЗ ИКОНКИ
// ============================================================

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct IconPalette {
    gradient_start: String,
    gradient_end: String,
    accent_color: String,
}

#[derive(Default, Clone, Copy)]
struct ColorBucket {
    weight: f32,
    hue_sum: f32,
    saturation_sum: f32,
    lightness_sum: f32,
}

/// Перевод RGB в HSL.
fn rgb_to_hsl(r: u8, g: u8, b: u8) -> (f32, f32, f32) {
    let r = r as f32 / 255.0;
    let g = g as f32 / 255.0;
    let b = b as f32 / 255.0;

    let max = r.max(g).max(b);
    let min = r.min(g).min(b);

    let delta = max - min;
    let lightness = (max + min) / 2.0;

    if delta == 0.0 {
        return (0.0, 0.0, lightness);
    }

    let saturation =
        delta / (1.0 - (2.0 * lightness - 1.0).abs());

    let hue = if max == r {
        60.0 * (((g - b) / delta).rem_euclid(6.0))
    } else if max == g {
        60.0 * ((b - r) / delta + 2.0)
    } else {
        60.0 * ((r - g) / delta + 4.0)
    };

    (hue, saturation, lightness)
}

/// Вспомогательная функция преобразования HSL в RGB.
fn hue_to_rgb(p: f32, q: f32, mut t: f32) -> f32 {
    if t < 0.0 {
        t += 1.0;
    }

    if t > 1.0 {
        t -= 1.0;
    }

    if t < 1.0 / 6.0 {
        return p + (q - p) * 6.0 * t;
    }

    if t < 1.0 / 2.0 {
        return q;
    }

    if t < 2.0 / 3.0 {
        return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
    }

    p
}

/// Преобразование HSL в HEX.
fn hsl_to_hex(
    hue: f32,
    saturation: f32,
    lightness: f32,
) -> String {
    let h = hue.rem_euclid(360.0) / 360.0;
    let s = saturation.clamp(0.0, 1.0);
    let l = lightness.clamp(0.0, 1.0);

    let (r, g, b) = if s == 0.0 {
        (l, l, l)
    } else {
        let q = if l < 0.5 {
            l * (1.0 + s)
        } else {
            l + s - l * s
        };

        let p = 2.0 * l - q;

        (
            hue_to_rgb(p, q, h + 1.0 / 3.0),
            hue_to_rgb(p, q, h),
            hue_to_rgb(p, q, h - 1.0 / 3.0),
        )
    };

    format!(
        "#{:02X}{:02X}{:02X}",
        (r * 255.0).round() as u8,
        (g * 255.0).round() as u8,
        (b * 255.0).round() as u8,
    )
}

/// Анализирует изображение и создаёт три цвета.
#[tauri::command]
fn get_icon_palette(icon_path: String) -> Result<IconPalette, String> {
    let path = PathBuf::from(&icon_path);

    if !path.is_file() {
        return Err("Изображение иконки не найдено".to_string());
    }

    let decoded = image::open(&path)
        .map_err(|error| {
            format!("Не удалось прочитать иконку: {}", error)
        })?;

    let rgba = decoded.to_rgba8();

    let (width, height) = rgba.dimensions();

    let pixel_count = (width as u64).saturating_mul(height as u64);

    // Ограничиваем число анализируемых пикселей.
    let step = (
        (pixel_count as f64 / 12000.0).sqrt().ceil() as usize
    )
    .max(1);

    // Разбиваем цветовой спектр на 24 группы оттенков.
    let mut buckets = [ColorBucket::default(); 24];

    for y in (0..height).step_by(step) {
        for x in (0..width).step_by(step) {
            let pixel = rgba.get_pixel(x, y).0;

            let alpha = pixel[3] as f32 / 255.0;

            // Игнорируем прозрачные и почти прозрачные пиксели.
            if alpha < 0.3 {
                continue;
            }

            let (hue, saturation, lightness) =
                rgb_to_hsl(pixel[0], pixel[1], pixel[2]);

            // Не используем почти серые, белые и чёрные пиксели.
            if saturation < 0.18
                || lightness < 0.10
                || lightness > 0.90
            {
                continue;
            }

            let index = ((hue / 15.0).floor() as usize).min(23);

            let weight = saturation * alpha;

            buckets[index].weight += weight;

            buckets[index].hue_sum += hue * weight;

            buckets[index].saturation_sum +=
                saturation * weight;

            buckets[index].lightness_sum +=
                lightness * weight;
        }
    }

    // Выбираем наиболее представленный цветовой диапазон.
    let dominant = buckets
        .iter()
        .filter(|bucket| bucket.weight > 0.0)
        .max_by(|a, b| {
            a.weight
                .partial_cmp(&b.weight)
                .unwrap_or(std::cmp::Ordering::Equal)
        });

    // Если иконка преимущественно чёрно-белая,
    // используем нейтральный фиолетово-синий оттенок.
    let (hue, saturation, lightness) = match dominant {
        Some(bucket) => (
            bucket.hue_sum / bucket.weight,
            bucket.saturation_sum / bucket.weight,
            bucket.lightness_sum / bucket.weight,
        ),

        None => (245.0, 0.58, 0.54),
    };

    // Сохраняем выразительность цвета.
    let saturation = saturation.clamp(0.48, 0.85);

    let accent_lightness = lightness.clamp(0.45, 0.62);

    // Первый оттенок: глубокий тёмный.
    let gradient_start = hsl_to_hex(
        hue - 7.0,
        saturation * 0.76,
        0.17,
    );

    // Второй оттенок: более светлый и немного смещённый.
    let gradient_end = hsl_to_hex(
        hue + 9.0,
        (saturation * 0.82).clamp(0.35, 0.85),
        0.30,
    );

    // Акцентный цвет для отдельных элементов интерфейса.
    let accent_color = hsl_to_hex(
        hue,
        saturation,
        accent_lightness,
    );

    Ok(IconPalette {
        gradient_start,
        gradient_end,
        accent_color,
    })
}

// ============================================================
// МОНИТОРИНГ ИСТОРИИ ИСПОЛЬЗОВАНИЯ ПРИЛОЖЕНИЙ
// ============================================================

fn unix_timestamp() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UsageRecord {
    total_seconds: u64,
    last_started_at: Option<u64>,
    last_ended_at: Option<u64>,
    running_since: Option<u64>,
    last_seen_at: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct UsageSnapshot {
    path: String,
    total_seconds: u64,
    last_started_at: Option<u64>,
    last_ended_at: Option<u64>,
    running_since: Option<u64>,
}

struct UsageTracker {
    tracked_paths: Mutex<HashSet<String>>,
    records: Mutex<HashMap<String, UsageRecord>>,
    file_path: PathBuf,
}

impl UsageTracker {
    fn new(file_path: PathBuf) -> Self {
        let records = fs::read_to_string(&file_path)
            .ok()
            .and_then(|content| {
                serde_json::from_str::<HashMap<String, UsageRecord>>(
                    &content,
                )
                .ok()
            })
            .unwrap_or_default();

        let tracked_paths = records.keys().cloned().collect();

        Self {
            tracked_paths: Mutex::new(tracked_paths),
            records: Mutex::new(records),
            file_path,
        }
    }

    /// Сохраняет статистику на диск.
    fn persist(&self, records: &HashMap<String, UsageRecord>) {
        if let Some(parent) = self.file_path.parent() {
            let _ = fs::create_dir_all(parent);
        }

        match serde_json::to_string_pretty(records) {
            Ok(json) => {
                if let Err(error) = fs::write(&self.file_path, json) {
                    eprintln!(
                        "Не удалось сохранить статистику Niyin Launcher: {error}"
                    );
                }
            }

            Err(error) => {
                eprintln!(
                    "Не удалось сериализовать статистику Niyin Launcher: {error}"
                );
            }
        }
    }

    /// Обновляет список EXE-файлов из библиотеки.
    fn set_tracked_paths(&self, paths: Vec<String>) {
        let normalized_paths: HashSet<String> = paths
            .into_iter()
            .filter(|path| !path.trim().is_empty())
            .map(|path| normalize_executable_path(&path))
            .collect();

        let mut tracked = self
            .tracked_paths
            .lock()
            .unwrap_or_else(|error| error.into_inner());

        *tracked = normalized_paths;
    }

    /// Обновляет сессии по текущему списку активных процессов.
    fn update(
        &self,
        active_processes: HashMap<String, u64>,
        is_first_scan: bool,
    ) {
        let now = unix_timestamp();

        let tracked_paths = self
            .tracked_paths
            .lock()
            .unwrap_or_else(|error| error.into_inner())
            .clone();

        let mut records = self
            .records
            .lock()
            .unwrap_or_else(|error| error.into_inner());

        for path in tracked_paths {
            let record = records.entry(path.clone()).or_default();

            match active_processes.get(&path) {
                Some(process_started_at) => {
                    let process_started_at = *process_started_at;

                    match record.running_since {
                        Some(previous_start) => {
                            let last_seen = record
                                .last_seen_at
                                .unwrap_or(previous_start);

                            // Если приложение перезапустилось во время работы лаунчера,
                            // не работал, завершаем старую сессию и начинаем новую.
                            if is_first_scan && process_started_at > last_seen {
                                let previous_end = last_seen.max(previous_start);

                                record.total_seconds +=
                                    previous_end.saturating_sub(previous_start);

                                record.last_ended_at = Some(previous_end);
                                record.running_since = Some(process_started_at);
                                record.last_started_at = Some(process_started_at);
                            } else if process_started_at < previous_start {
                                record.running_since = Some(process_started_at);
                            }
                        }

                        None => {
                            record.running_since = Some(process_started_at);
                            record.last_started_at = Some(process_started_at);
                        }
                    }

                    record.last_seen_at = Some(now);
                }

                None => {
                    if let Some(previous_start) = record.running_since.take() {
                        // Если лаунчер был закрыт, завершение сессии оцениваем
                        // по последней точке, когда процесс точно был активен.
                        let ended_at = if is_first_scan {
                            record.last_seen_at.unwrap_or(now)
                        } else {
                            now
                        }
                        .max(previous_start);

                        record.total_seconds +=
                            ended_at.saturating_sub(previous_start);

                        record.last_ended_at = Some(ended_at);
                        record.last_seen_at = None;
                    }
                }
            }
        }

        self.persist(&records);
    }

    fn snapshots(&self) -> Vec<UsageSnapshot> {
        let records = self
            .records
            .lock()
            .unwrap_or_else(|error| error.into_inner());

        records
            .iter()
            .map(|(path, record)| UsageSnapshot {
                path: path.clone(),
                total_seconds: record.total_seconds,
                last_started_at: record.last_started_at,
                last_ended_at: record.last_ended_at,
                running_since: record.running_since,
            })
            .collect()
    }
}

/// React передаёт сюда EXE-файлы из библиотеки.
#[tauri::command]
fn update_tracked_apps(
    paths: Vec<String>,
    tracker: State<'_, Arc<UsageTracker>>,
) {
    tracker.set_tracked_paths(paths);
}

/// Возвращает текущую статистику для интерфейса.
#[tauri::command]
fn get_usage_stats(
    tracker: State<'_, Arc<UsageTracker>>,
) -> Vec<UsageSnapshot> {
    tracker.snapshots()
}

// ============================================================
// СИСТЕМНЫЙ ТРЕЙ
// ============================================================

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

// ============================================================
// ЗАПУСК TAURI
// ============================================================

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(
            |app, _args, _cwd| {
                show_main_window(app);
            },
        ))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .setup(|app| {
            // Создаём хранилище статистики.
            let app_data_dir = app.path().app_data_dir()?;

            fs::create_dir_all(&app_data_dir)?;

            let usage_file = app_data_dir.join("usage-stats.json");

            let tracker = Arc::new(UsageTracker::new(usage_file));

            app.manage(tracker.clone());

            // Фоновый мониторинг процессов.
            let tracker_for_thread = tracker.clone();

            thread::spawn(move || {
                let mut system = System::new();
                let mut is_first_scan = true;

                loop {
                    system.refresh_processes(
                        ProcessesToUpdate::All,
                        true,
                    );

                    let tracked_paths = tracker_for_thread
                        .tracked_paths
                        .lock()
                        .unwrap_or_else(|error| error.into_inner())
                        .clone();

                    let mut active_processes: HashMap<String, u64> =
                        HashMap::new();

                    if !tracked_paths.is_empty() {
                        for process in system.processes().values() {
                            let Some(executable) = process.exe() else {
                                continue;
                            };

                            let path = normalize_executable_path(
                                &executable.to_string_lossy(),
                            );

                            if !tracked_paths.contains(&path) {
                                continue;
                            }

                            let started_at = process.start_time();

                            active_processes
                                .entry(path)
                                .and_modify(|current| {
                                    *current = (*current).min(started_at);
                                })
                                .or_insert(started_at);
                        }
                    }

                    tracker_for_thread.update(
                        active_processes,
                        is_first_scan,
                    );

                    is_first_scan = false;

                    thread::sleep(Duration::from_secs(2));
                }
            });

            // Контекстное меню Niyin Launcher в трее.
            let open_item = MenuItem::with_id(
                app,
                "open",
                "Открыть Niyin Launcher",
                true,
                None::<&str>,
            )?;

            let separator = PredefinedMenuItem::separator(app)?;

            let quit_item = MenuItem::with_id(
                app,
                "quit",
                "Полностью выйти",
                true,
                None::<&str>,
            )?;

            let tray_menu = Menu::with_items(
                app,
                &[&open_item, &separator, &quit_item],
            )?;

            let icon = app
                .default_window_icon()
                .cloned()
                .ok_or_else(|| {
                    std::io::Error::other(
                        "Не найдена иконка приложения для системного трея",
                    )
                })?;

            TrayIconBuilder::new()
                .icon(icon)
                .tooltip("Niyin Launcher")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    match event.id().as_ref() {
                        "open" => show_main_window(app),
                        "quit" => app.exit(0),
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .build(app)?;

            Ok(())
        })
        // Крестик и Alt+F4 скрывают окно, а не завершают приложение.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
    greet,
    launch_app,
    scan_installed_apps,
    save_app_image,
    extract_exe_icon,
    update_tracked_apps,
    get_usage_stats,
    get_icon_palette,
    set_app_autostart,
    get_app_autostart_ids,
    set_launcher_autostart,
    get_launcher_autostart,
])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

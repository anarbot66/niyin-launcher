import { Monitor, Moon, Palette, Sun, Zap } from "lucide-react";
import ColorPicker from "./ColorPicker";
import { accents } from "../features/library/model";
import type { Theme } from "../features/library/model";

type SettingsPageProps = { accent: string; onAccentChange: (color: string) => void; theme: Theme; onThemeChange: (theme: Theme) => void; launcherAutoStart: boolean; isAutostartReady: boolean; onToggleLauncherAutoStart: () => void };

export default function SettingsPage({ accent, onAccentChange, theme, onThemeChange, launcherAutoStart, isAutostartReady, onToggleLauncherAutoStart }: SettingsPageProps) {
  return (
            <section className="settings-page">
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ПЕРСОНАЛИЗАЦИЯ</div>
                  <h1>Настройки</h1>
                  <p>Настройте Niyin Launcher под себя.</p>
                </div>
              </div>

              <div className="settings-panel">
                <div className="settings-panel-heading">
                  <div className="settings-icon">
                    <Palette size={19} />
                  </div>

                  <div>
                    <h3>Акцентный цвет</h3>
                    <p>Выберите основной цвет интерфейса</p>
                  </div>
                </div>

                <div className="accent-options">
                  {accents.map((item) => (
                    <button
                      key={item.value}
                      className={`accent-option ${accent === item.value ? "selected" : ""}`}
                      onClick={() => onAccentChange(item.value)}
                      title={item.name}
                    >
                      <span style={{ background: item.value }} />
                      {item.name}
                    </button>
                  ))}

                  <ColorPicker
                    color={accent}
                    onChange={onAccentChange}
                  />
                </div>
              </div>

              <div className="settings-panel">
                <div className="settings-panel-heading">
                  <div className="settings-icon">
                    <Monitor size={19} />
                  </div>

                  <div>
                    <h3>Внешний вид</h3>
                    <p>Тема оформления приложения</p>
                  </div>
                </div>

                <div className="theme-options">
                  <button
                    className={`theme-option ${theme === "dark" ? "selected" : ""}`}
                    onClick={() => onThemeChange("dark")}
                  >
                    <div className="theme-preview dark-preview">
                      <div className="theme-preview-sidebar" />
                      <div className="theme-preview-content">
                        <span />
                        <span />
                      </div>
                    </div>

                    <div className="theme-option-info">
                      <strong>
                        <Moon size={14} />
                        Тёмная тема
                      </strong>
                      <p>Стандартное оформление Niyin Launcher</p>
                    </div>

                    {theme === "dark" && (
                      <span className="theme-active">Активна</span>
                    )}
                  </button>

                  <button
                    className={`theme-option ${theme === "light" ? "selected" : ""}`}
                    onClick={() => onThemeChange("light")}
                  >
                    <div className="theme-preview light-preview">
                      <div className="theme-preview-sidebar" />
                      <div className="theme-preview-content">
                        <span />
                        <span />
                      </div>
                    </div>

                    <div className="theme-option-info">
                      <strong>
                        <Sun size={14} />
                        Светлая тема
                      </strong>
                      <p>Светлое оформление Niyin Launcher</p>
                    </div>

                    {theme === "light" && (
                      <span className="theme-active">Активна</span>
                    )}
                  </button>
                </div>
              </div>

              {/* Автозапуск Niyin Launcher */}
              <div className="settings-panel">
                <div className="settings-panel-heading">
                  <div className="settings-icon">
                    <Zap size={19} />
                  </div>

                  <div>
                    <h3>Автозапуск</h3>
                    <p>Управление запуском Niyin Launcher вместе с Windows</p>
                  </div>
                </div>

                <div className="settings-autostart-row">
                  <div className="settings-autostart-info">
                    <strong>
                      Запускать Niyin Launcher при входе в Windows
                    </strong>

                    <p>
                      Приложение будет автоматически запускаться
                      при входе в учётную запись Windows.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={launcherAutoStart}
                    className={`settings-switch ${
                      launcherAutoStart ? "active" : ""
                    }`}
                    disabled={!isAutostartReady}
                    onClick={() => void onToggleLauncherAutoStart()}
                    title={
                      launcherAutoStart
                        ? "Выключить автозапуск Niyin Launcher"
                        : "Включить автозапуск Niyin Launcher"
                    }
                  >
                    <span />
                  </button>
                </div>

                {!isAutostartReady && (
                  <p className="settings-autostart-loading">
                    Проверяем настройки автозапуска...
                  </p>
                )}
              </div>
            </section>
  );
}

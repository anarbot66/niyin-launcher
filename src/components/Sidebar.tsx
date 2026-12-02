import { Clock3, LayoutGrid, Plus, Settings, Star, X, Zap } from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { categories, categoryIcons } from "../features/library/model";
import type { AppItem, Category } from "../features/library/model";

type SidebarProps = {
  apps: AppItem[]; activePage: string; activeCategory: Category; quickLaunchApps: AppItem[]; showSettings: boolean;
  onSelectPage: (page: string) => void; onSelectCategory: (category: Category) => void; onOpenQuickLaunch: () => void;
  onLaunch: (app: AppItem) => void; onToggleQuickLaunch: (id: number) => void; onToggleSettings: () => void;
};

export default function Sidebar({ apps, activePage, activeCategory, quickLaunchApps, showSettings, onSelectPage, onSelectCategory, onOpenQuickLaunch, onLaunch, onToggleQuickLaunch, onToggleSettings }: SidebarProps) {
  return (
<aside className="sidebar">
        <div className="sidebar-section">

          <button
            className={`nav-item ${activePage === "Библиотека" ? "active" : ""}`}
            onClick={() => onSelectPage("Библиотека")}
          >
            <LayoutGrid size={18} />
            <span>Библиотека</span>
            <span className="nav-count">{apps.length}</span>
          </button>

          <button
            className={`nav-item ${activePage === "Избранное" ? "active" : ""}`}
            onClick={() => onSelectPage("Избранное")}
          >
            <Star size={18} />
            <span>Избранное</span>
          </button>

          <button
            className={`nav-item ${activePage === "Недавние" ? "active" : ""}`}
            onClick={() => onSelectPage("Недавние")}
          >
            <Clock3 size={18} />
            <span>Недавние</span>
          </button>
        </div>

        <div className="sidebar-section categories-section">
          <div className="sidebar-label">КАТЕГОРИИ</div>

          {categories.slice(1).map((category) => {
            const Icon = categoryIcons[category];

            return (
              <button
                key={category}
                className={`nav-item ${activeCategory === category && activePage === "Библиотека" ? "active" : ""}`}
                onClick={() => {
                  onSelectCategory(category);
                }}
              >
                <Icon size={18} />
                <span>{category}</span>

                <span className="nav-count">
                  {apps.filter((app) => app.category === category).length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Быстрый запуск */}
        <div className="sidebar-section quick-launch-section">
          <div className="quick-launch-heading">
            <div className="sidebar-label">БЫСТРЫЙ ЗАПУСК</div>

            <button
              type="button"
              className="quick-launch-add"
              title="Добавить приложение"
              onClick={(event) => {
                event.stopPropagation();
                onOpenQuickLaunch();
              }}
            >
              <Plus size={15} />
            </button>
          </div>

          {quickLaunchApps.length > 0 ? (
            <div className="quick-launch-list">
              {quickLaunchApps.map((app) => {
                const Icon = app.icon;

                return (
                  <div className="quick-launch-item" key={app.id}>
                    <button
                      type="button"
                      className="quick-launch-launch"
                      title={`Запустить ${app.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onLaunch(app);
                      }}
                    >
                      <span className="quick-launch-icon">
                        {app.iconImagePath ? (
                          <img
                            src={convertFileSrc(app.iconImagePath)}
                            alt=""
                          />
                        ) : (
                          <Icon size={16} />
                        )}
                      </span>

                      <span className="quick-launch-name">
                        {app.name}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="quick-launch-remove"
                      title="Убрать из быстрого запуска"
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleQuickLaunch(app.id);
                      }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              className="quick-launch-empty"
              onClick={(event) => {
                event.stopPropagation();
                onOpenQuickLaunch();
              }}
            >
              <Zap size={15} />
              <span>Добавить приложения</span>
            </button>
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="storage-card">
            <div className="storage-top">
              <span>Библиотека</span>
              <span>{apps.length} / 100</span>
            </div>

            <div className="storage-track">
              <div
                className="storage-progress"
                style={{
                  width: `${Math.min((apps.length / 100) * 100, 100)}%`,
                }}
              />
            </div>

            <div className="storage-caption">
              Ваше пространство приложений
            </div>
          </div>

          <button
            className={`nav-item settings-link ${showSettings ? "active" : ""}`}
            onClick={onToggleSettings}
          >
            <Settings size={18} />
            <span>Настройки</span>
          </button>
        </div>
      </aside>
  );
}

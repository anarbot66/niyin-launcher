import { Copy, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import PlayMark from "./PlayMark";

type WindowTitleBarProps = { isMaximized: boolean };

export default function WindowTitleBar({ isMaximized }: WindowTitleBarProps) {
  const appWindow = getCurrentWindow();

  return (
    <div
      className="titlebar"
      data-tauri-drag-region
      onDoubleClick={() => void appWindow.toggleMaximize()}
    >
      <div className="titlebar-brand" data-tauri-drag-region>
        <PlayMark className="brand-mark" />
        <span>Niyin Launcher</span>
      </div>
      <div className="titlebar-controls">
        <button className="titlebar-button" title="Свернуть" onClick={() => void appWindow.minimize()}>
          <Minus size={15} />
        </button>
        <button className="titlebar-button" title={isMaximized ? "Восстановить" : "Развернуть"} onClick={() => void appWindow.toggleMaximize()}>
          {isMaximized ? <Copy size={13} /> : <Square size={13} />}
        </button>
        <button className="titlebar-button close" title="Закрыть окно" onClick={() => void appWindow.close()}>
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

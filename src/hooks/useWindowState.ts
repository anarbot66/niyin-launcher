import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

export function useWindowState() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const appWindow = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    let cancelled = false;

    const initialize = async () => {
      try {
        setIsMaximized(await appWindow.isMaximized());
        const stopListening = await appWindow.onResized(async () => {
          setIsMaximized(await appWindow.isMaximized());
        });
        if (cancelled) stopListening();
        else unlisten = stopListening;
      } catch (error) {
        console.error("Не удалось получить состояние окна:", error);
      }
    };

    void initialize();
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  return isMaximized;
}


import { useEffect, useRef, useState } from "react";

interface HSV {
  h: number;
  s: number;
  v: number;
}

interface ColorPickerProps {
  color: string;
  onChange: (color: string) => void;
}

function hexToHsv(hex: string): HSV {
  const clean = hex.replace("#", "");

  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (d !== 0) {
    switch (max) {
      case r:
        h = ((g - b) / d) % 6;
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }

    h *= 60;

    if (h < 0) h += 360;
  }

  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number): string =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export default function ColorPicker({
  color,
  onChange,
}: ColorPickerProps) {
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(color));
  const [hex, setHex] = useState<string>(color);
  const [open, setOpen] = useState<boolean>(false);

  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHsv(hexToHsv(color));
    setHex(color);
  }, [color]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        pickerRef.current &&
        !pickerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClick);

    return () => {
      document.removeEventListener("mousedown", handleClick);
    };
  }, []);

  const updateColor = (next: HSV) => {
    const value = hsvToHex(next.h, next.s, next.v);

    setHsv(next);
    setHex(value);
    onChange(value);
  };

  const updateHex = (value: string) => {
    setHex(value);

    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
      setHsv(hexToHsv(value));
      onChange(value.toLowerCase());
    }
  };

  const handleSaturation = (
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();

    const s = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width)
    );

    const v =
      1 -
      Math.max(
        0,
        Math.min(1, (e.clientY - rect.top) / rect.height)
      );

    updateColor({ ...hsv, s, v });
  };

  return (
    <div className="nexus-color-picker" ref={pickerRef}>
      <button
        className={`nexus-color-trigger ${open ? "active" : ""}`}
        onClick={() => setOpen(!open)}
        type="button"
      >
        <span
          className="nexus-color-trigger-preview"
          style={{ background: color }}
        />

        <span className="nexus-color-trigger-info">
          <strong>Свой цвет</strong>
          <small>{color.toUpperCase()}</small>
        </span>

        <span className="nexus-color-trigger-icon">
          {open ? "−" : "+"}
        </span>
      </button>

      {open && (
        <div className="nexus-color-popover">
          <div className="nexus-color-popover-heading">
            <div>
              <strong>Выбор цвета</strong>
              <p>Настройте акцент приложения</p>
            </div>

            <span
              className="nexus-color-big-preview"
              style={{ background: color }}
            />
          </div>

          <div
            className="nexus-saturation"
            style={{
              backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleSaturation(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) handleSaturation(e);
            }}
          >
            <div className="nexus-saturation-white" />
            <div className="nexus-saturation-black" />

            <div
              className="nexus-saturation-cursor"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                background: color,
              }}
            />
          </div>

          <div className="nexus-hue-row">
            <div
              className="nexus-hue"
              style={
                {
                  "--hue-position": `${(hsv.h / 360) * 100}%`,
                } as React.CSSProperties
              }
            >
              <input
                type="range"
                min="0"
                max="360"
                value={hsv.h}
                onChange={(e) =>
                  updateColor({
                    ...hsv,
                    h: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div className="nexus-color-hex-row">
            <div className="nexus-color-hex-input">
              <span>#</span>

              <input
                value={hex.replace("#", "").toUpperCase()}
                maxLength={6}
                spellCheck={false}
                onChange={(e) => {
                  const value = e.target.value.replace(
                    /[^0-9a-f]/gi,
                    ""
                  );

                  updateHex(`#${value}`);
                }}
              />
            </div>

            <button
              type="button"
              className="nexus-color-copy"
              onClick={() =>
                navigator.clipboard?.writeText(color)
              }
              title="Скопировать HEX"
            >
              Копировать
            </button>
          </div>

          <div className="nexus-color-footer">
            <span>
              <i style={{ background: color }} />
              Предпросмотр акцента
            </span>

            <button
              type="button"
              onClick={() => setOpen(false)}
            >
              Готово
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

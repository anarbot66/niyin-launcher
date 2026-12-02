import type { SVGProps } from "react";

type PlayMarkProps = SVGProps<SVGSVGElement> & { title?: string };

export default function PlayMark({ title = "Niyin Launcher", ...props }: PlayMarkProps) {
  return (
    <svg viewBox="0 0 512 512" role="img" aria-label={title} {...props}>
      <rect width="512" height="512" rx="112" fill="#101014" />
      <path d="M190 132c-14-8-31 2-31 18v212c0 16 17 26 31 18l182-106c14-8 14-28 0-36L190 132Z" fill="#B8AEFF" />
    </svg>
  );
}

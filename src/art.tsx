import type { ReactNode } from "react";
import {
  Truck,
  Droplet,
  Hourglass,
  Castle,
  Mountain,
  TriangleAlert,
} from "lucide-react";

export function Crystal({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 42"
      fill="#f29a1b"
      stroke="#ffe192"
      strokeWidth="1.1"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 39 11 26 12 11 20 1 28 11 28 26Z" />
      <path fill="#9c3209" d="M20 39 20 16 28 11 28 25Z" />
      <path fill="#ffe58c" d="M20 2 20 16 12 11Z" />
      <path
        fill="#c4540a"
        d="M16 38 4 31 1 16 10 21Z M24 38 30 21 39 16 36 31Z"
      />
      <path d="M16 38 6 25 1 16M24 38 34 25 39 16" />
    </svg>
  );
}
export function Drop({ size = 24 }: { size?: number }) {
  return (
    <Droplet size={size} color="#84f8ff" fill="#0f97ac" strokeWidth={1.5} />
  );
}
export function Insignia() {
  return (
    <svg
      className="emblem"
      viewBox="0 0 320 100"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="metal" x1="0" x2=".4" y2="1">
          <stop stopColor="#815021" />
          <stop offset=".35" stopColor="#ffdf8c" />
          <stop offset=".6" stopColor="#b56822" />
          <stop offset="1" stopColor="#ffda82" />
        </linearGradient>
        <radialGradient id="sun">
          <stop stopColor="#281316" />
          <stop offset=".9" stopColor="#0c090f" />
          <stop offset="1" stopColor="#ff9d32" />
        </radialGradient>
      </defs>
      <g opacity=".85">
        {Array.from({ length: 49 }, (_, i) => (
          <path
            key={i}
            d={`M160 34 V${i % 4 ? 24 : 16}`}
            transform={`rotate(${(i - 24) * 4} 160 67)`}
          />
        ))}
      </g>
      <circle
        cx="160"
        cy="67"
        r="29"
        fill="url(#sun)"
        stroke="#ffcd72"
        strokeWidth="1.6"
      />
      <path
        fill="#171015"
        stroke="url(#brass)"
        d="M3 79 67 68 91 75 109 66 123 69 160 50 204 71 228 63 251 73 317 79 242 89 78 89Z"
      />
      <path
        fill="url(#brass)"
        stroke="none"
        d="M3 79 76 76 109 66 124 69 85 84ZM89 86 160 50 150 70 169 81 157 58 213 87 151 74ZM177 70 228 63 207 73 252 85 225 84ZM235 76 263 73 317 79 259 84Z"
      />
      <path d="M25 92 H140 L160 98 180 92 H295 M43 96 H137 M183 96 H277" />
    </svg>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <div>ARRAKIS</div>
      <span>COMMAND</span>
    </div>
  );
}
export function Divider() {
  return (
    <div className="divider">
      <i />
    </div>
  );
}
export function Frame({
  children,
  extra = "",
}: {
  children: ReactNode;
  extra?: string;
}) {
  return (
    <section className={"frame " + extra}>
      <div className="liner">{children}</div>
      {["tl", "tr", "bl", "br"].map((c) => (
        <svg
          key={c}
          className={"corner " + c}
          viewBox="0 0 92 92"
          fill="none"
          stroke="url(#brass)"
        >
          <path d="M2 90V25L25 2H90M6 76V27L27 6H76M11 65V37L37 11H65" />
          <path
            fill="url(#brass)"
            d="M4 67V30L30 4H67L47 8H31L8 31V47ZM14 31 31 14 25 25Z"
          />
        </svg>
      ))}
    </section>
  );
}
export const icons = [
  <Crystal size={36} />,
  <Hourglass size={31} />,
  <Drop size={33} />,
  <Truck className="truckIcon" size={32} color="var(--gold)" />,
];
export { Castle, Mountain, TriangleAlert };

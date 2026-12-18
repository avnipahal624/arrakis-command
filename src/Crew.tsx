import type { ReactNode } from "react";

// Viewports in the original photographs. Assembly uses a 740 × 780
// coordinate space. Two narrow radio portraits use the poster sheets.
const crew = {
  commander: ["Duke Leto", "Commander", 451, 145, 153, 153],
  scout: ["Chani", "Field advisor", 116, 141, 148, 148],
  lookout: ["Chani", "Field advisor", 270, 80, 213, 106],
  intelligence: ["Lady Jessica", "Intelligence", 237, 235, 133, 133],
  engineer: ["Gurney", "Engineering", 112, 314, 137, 137],
  ranger: ["Stilgar", "Desert watch", 16, 479, 225, 121],
  pilot: ["Duncan Idaho", "Evacuation", 363, 235, 144, 144],
  heir: ["Paul", "Command", 253, 0, 249, 249],
} as const;
export function Crew({
  who,
  children,
}: {
  who: keyof typeof crew;
  children?: ReactNode;
}) {
  const [name, role, x, y, w, h] = crew[who];
  const radio = who === "lookout" || who === "ranger";
  return (
    <div className={"crew " + who}>
      <svg
        className="portrait"
        viewBox={[x, y, w, h].join(" ")}
        role="img"
        aria-label={name}
        preserveAspectRatio="xMidYMid slice"
      >
        <image
          href={
            who === "lookout"
              ? "/assets/characters/portraits.jpg"
              : who === "ranger"
                ? "/assets/characters/portraits.webp"
                : "/assets/characters/assembly.jpg"
          }
          width={radio ? 1110 : 740}
          height={radio ? 833 : 780}
        />
      </svg>
      <div>
        <b>
          {name} <em> / {role}</em>
        </b>
        {children}
      </div>
    </div>
  );
}

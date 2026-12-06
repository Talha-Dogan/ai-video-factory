export const styleIds = ["ocean", "cinema", "signal"] as const;
export type StyleId = typeof styleIds[number];

export function videoStyle(value: unknown): StyleId {
  return styleIds.find(id => id === value) ?? "ocean";
}

export const styles = {
  ocean: {
    name:"Okyanus", detail:"Soğuk tonlar · Yumuşak geçiş",
    background:"linear-gradient(#102c41,#135168 54%,#081b29)",
    palette:["#68daf0","#f2bb73","#b7e6ec"], line:"#77aab5",
    font:"Arial, sans-serif", align:"left", caption:"#101820", transition:"fade"
  },
  cinema: {
    name:"Belgesel", detail:"Kehribar · Yakınlaşma",
    background:"radial-gradient(ellipse at 50% 55%,#58391e,#161312 70%)",
    palette:["#ffbe63","#ece0be","#d87838"], line:"#dba662",
    font:"Georgia, serif", align:"center", caption:"#201810", transition:"zoom"
  },
  signal: {
    name:"Neon", detail:"Mor ve mint · Yana kayma",
    background:"linear-gradient(155deg,#151225,#43236c,#100f26)",
    palette:["#67ffd6","#be90ff","#ff92ce"], line:"#77edcd",
    font:"Arial, sans-serif", align:"left", caption:"#23173d", transition:"slide"
  },
} as const;

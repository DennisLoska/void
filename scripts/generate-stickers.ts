import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const STICKERS_DIR = path.join(ROOT, "assets", "stickers");

function pixelGrid(
  rows: readonly string[],
  palette: Record<string, string>,
  cell = 8,
  pad = 4,
): string {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const rects: string[] = [];
  for (let y = 0; y < h; y++) {
    const row = rows[y]!;
    for (let x = 0; x < row.length; x++) {
      const fill = palette[row[x]!];
      if (!fill) continue;
      rects.push(
        `<rect x="${pad + x * cell}" y="${pad + y * cell}" width="${cell}" height="${cell}" fill="${fill}"/>`,
      );
    }
  }
  const vw = w * cell + pad * 2;
  const vh = h * cell + pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}" shape-rendering="crispEdges">${rects.join("")}</svg>\n`;
}

/**
 * 44 100% original dreamcore, pixel-art, storybook, and hand-inked stickers/talismans for loska.
 */
const STICKERS: Record<string, string> = {
  "starry-bunny.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="176" viewBox="0 0 160 176">
  <defs>
    <linearGradient id="fur" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7f2ff"/>
      <stop offset="55%" stop-color="#d5e5ff"/>
      <stop offset="100%" stop-color="#ffd9f4"/>
    </linearGradient>
    <radialGradient id="eye" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#140c38"/>
      <stop offset="72%" stop-color="#2c2485"/>
      <stop offset="100%" stop-color="#69b8ff"/>
    </radialGradient>
  </defs>
  <ellipse cx="56" cy="44" rx="14" ry="35" transform="rotate(-11 56 44)" fill="url(#fur)" stroke="#23164a" stroke-width="3.5"/>
  <ellipse cx="56" cy="47" rx="6.5" ry="22" transform="rotate(-11 56 47)" fill="#ffc6eb"/>
  <ellipse cx="104" cy="44" rx="14" ry="35" transform="rotate(11 104 44)" fill="url(#fur)" stroke="#23164a" stroke-width="3.5"/>
  <ellipse cx="104" cy="47" rx="6.5" ry="22" transform="rotate(11 104 47)" fill="#ffc6eb"/>
  <ellipse cx="80" cy="112" rx="52" ry="45" fill="url(#fur)" stroke="#23164a" stroke-width="3.5"/>
  <ellipse cx="43" cy="121" rx="10" ry="6" fill="#ff7cc9" opacity="0.68"/>
  <ellipse cx="117" cy="121" rx="10" ry="6" fill="#ff7cc9" opacity="0.68"/>
  <circle cx="59" cy="108" r="14.5" fill="url(#eye)" stroke="#12082e" stroke-width="2.2"/>
  <circle cx="101" cy="108" r="14.5" fill="url(#eye)" stroke="#12082e" stroke-width="2.2"/>
  <path d="M59 98 L61 106 L69 108 L61 110 L59 118 L57 110 L49 108 L57 106 Z" fill="#ffffff"/>
  <path d="M101 98 L103 106 L111 108 L103 110 L101 118 L99 110 L91 108 L99 106 Z" fill="#ffffff"/>
  <circle cx="65" cy="102" r="2.8" fill="#8ef7ff"/>
  <circle cx="107" cy="102" r="2.8" fill="#8ef7ff"/>
  <polygon points="80,119 76,124 84,124" fill="#ff6ab5"/>
  <path d="M74 128 Q80 134 86 128" fill="none" stroke="#23164a" stroke-width="2.8" stroke-linecap="round"/>
  <path d="M80 61 L83 69 L91 72 L83 75 L80 83 L77 75 L69 72 L77 69 Z" fill="#fff28c"/>
</svg>\n`,

  "cobalt-bear.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="200" viewBox="0 0 180 200">
  <defs>
    <radialGradient id="bf" cx="40%" cy="32%" r="68%">
      <stop offset="0%" stop-color="#80b8ff"/>
      <stop offset="52%" stop-color="#3c6ef0"/>
      <stop offset="100%" stop-color="#192578"/>
    </radialGradient>
    <radialGradient id="be" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#09061d"/>
      <stop offset="72%" stop-color="#211f6b"/>
      <stop offset="100%" stop-color="#608cff"/>
    </radialGradient>
  </defs>
  <circle cx="48" cy="42" r="21" fill="url(#bf)" stroke="#141033" stroke-width="3.5"/>
  <circle cx="48" cy="42" r="10.5" fill="#ffb8d9"/>
  <circle cx="132" cy="42" r="21" fill="url(#bf)" stroke="#141033" stroke-width="3.5"/>
  <circle cx="132" cy="42" r="10.5" fill="#ffb8d9"/>
  <ellipse cx="90" cy="154" rx="50" ry="39" fill="url(#bf)" stroke="#141033" stroke-width="3.5"/>
  <ellipse cx="90" cy="86" rx="57" ry="49" fill="url(#bf)" stroke="#141033" stroke-width="3.5"/>
  <ellipse cx="53" cy="99" rx="10" ry="6" fill="#ff7cc9" opacity="0.68"/>
  <ellipse cx="127" cy="99" rx="10" ry="6" fill="#ff7cc9" opacity="0.68"/>
  <circle cx="67" cy="83" r="15.5" fill="url(#be)" stroke="#09061d" stroke-width="2.4"/>
  <circle cx="113" cy="83" r="15.5" fill="url(#be)" stroke="#09061d" stroke-width="2.4"/>
  <path d="M67 72 L69.5 80.5 L78 83 L69.5 85.5 L67 94 L64.5 85.5 L56 83 L64.5 80.5 Z" fill="#ffffff"/>
  <path d="M113 72 L115.5 80.5 L124 83 L115.5 85.5 L113 94 L110.5 85.5 L102 83 L110.5 80.5 Z" fill="#ffffff"/>
  <circle cx="73" cy="76" r="2.8" fill="#7aeedd"/>
  <circle cx="119" cy="76" r="2.8" fill="#7aeedd"/>
  <ellipse cx="90" cy="102" rx="16" ry="11.5" fill="#e6eeff" stroke="#141033" stroke-width="2"/>
  <polygon points="90,95 85,101 95,101" fill="#1b143b"/>
  <path d="M83 106 Q90 112 97 106" fill="none" stroke="#1b143b" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M90 138 L94 148 L105 149 L96 156 L99 166 L90 160 L81 166 L84 156 L75 149 L86 148 Z" fill="#ffe670" stroke="#141033" stroke-width="2"/>
  <circle cx="63" cy="153" r="5.5" fill="#ff84ca" stroke="#141033" stroke-width="1.8"/>
  <circle cx="117" cy="153" r="5.5" fill="#7ff2ff" stroke="#141033" stroke-width="1.8"/>
</svg>\n`,

  "hologram-prism.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140">
  <defs>
    <linearGradient id="pl" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff7ae5"/>
      <stop offset="50%" stop-color="#7ef2ff"/>
      <stop offset="100%" stop-color="#fff287"/>
    </linearGradient>
    <linearGradient id="pr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#a584ff"/>
      <stop offset="55%" stop-color="#4dfce0"/>
      <stop offset="100%" stop-color="#ffa8ba"/>
    </linearGradient>
    <linearGradient id="pb" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff8ee8"/>
      <stop offset="50%" stop-color="#c9ff7a"/>
      <stop offset="100%" stop-color="#6cf0ff"/>
    </linearGradient>
  </defs>
  <polygon points="70,10 22,94 70,80" fill="url(#pl)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="70,10 118,94 70,80" fill="url(#pr)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="22,94 70,80 118,94 70,126" fill="url(#pb)" opacity="0.93" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
  <line x1="70" y1="10" x2="70" y2="126" stroke="#ffffff" stroke-width="1.6" opacity="0.8"/>
  <path d="M70 3 L73.5 16 L86 19.5 L73.5 23 L70 36 L66.5 23 L54 19.5 L66.5 16 Z" fill="#ffffff"/>
</svg>\n`,

  "crying-sun.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150">
  <g fill="#faf2e6" stroke="#22182b" stroke-width="2.6" stroke-linejoin="round">
    <polygon points="75,8 82,31 104,17 97,39 123,38 106,54 134,65 111,74 134,89 107,91 122,115 96,106 101,132 80,115 75,140 70,115 49,132 54,106 28,115 43,91 16,89 39,74 16,65 44,54 27,38 53,39 46,17 68,31"/>
    <circle cx="75" cy="74" r="35"/>
  </g>
  <ellipse cx="63" cy="70" rx="5.5" ry="3.6" fill="#22182b"/>
  <ellipse cx="87" cy="70" rx="5.5" ry="3.6" fill="#22182b"/>
  <circle cx="61.5" cy="69" r="1.5" fill="#ffffff"/>
  <circle cx="85.5" cy="69" r="1.5" fill="#ffffff"/>
  <path d="M68 85 Q75 90 82 85" fill="none" stroke="#22182b" stroke-width="2.3" stroke-linecap="round"/>
  <path d="M62 78 C58 87 58 93 62 96 C66 93 66 87 62 78 Z" fill="#e1261c" stroke="#22182b" stroke-width="1.8"/>
  <path d="M88 78 C84 87 84 93 88 96 C92 93 92 87 88 78 Z" fill="#e1261c" stroke="#22182b" stroke-width="1.8"/>
</svg>\n`,

  "seraph-eye.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
  <defs>
    <radialGradient id="seIris" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#191042"/>
      <stop offset="48%" stop-color="#7ef2ff"/>
      <stop offset="82%" stop-color="#f5b8fa"/>
      <stop offset="100%" stop-color="#2a1b54"/>
    </radialGradient>
  </defs>
  <g fill="#f7f2ff" fill-opacity="0.18" stroke="#f7f2ff" stroke-width="1.8" stroke-linejoin="round">
    <path d="M98 76 C70 50 38 26 14 26 C26 48 44 68 78 80 Z"/>
    <path d="M92 84 C58 76 26 78 8 92 C32 98 62 96 86 89 Z"/>
    <path d="M100 94 C72 110 48 130 34 148 C58 140 82 122 104 102 Z"/>
    <path d="M142 76 C170 50 202 26 226 26 C214 48 196 68 162 80 Z"/>
    <path d="M148 84 C182 76 214 78 232 92 C208 98 178 96 154 89 Z"/>
    <path d="M140 94 C168 110 192 130 206 148 C182 140 158 122 136 102 Z"/>
  </g>
  <ellipse cx="120" cy="24" rx="22" ry="6" fill="none" stroke="#ffe787" stroke-width="2"/>
  <path d="M72 80 Q120 42 168 80 Q120 118 72 80 Z" fill="#faf4ff" stroke="#1e1342" stroke-width="3"/>
  <circle cx="120" cy="80" r="20" fill="url(#seIris)" stroke="#1e1342" stroke-width="2.2"/>
  <circle cx="120" cy="80" r="8.5" fill="#130a30"/>
  <path d="M120 71 L122 78 L129 80 L122 82 L120 89 L118 82 L111 80 L118 78 Z" fill="#ffffff"/>
</svg>\n`,

  "silver-spiral.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140">
  <defs>
    <linearGradient id="sp" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="32%" stop-color="#9cf2ff"/>
      <stop offset="68%" stop-color="#f2b8ff"/>
      <stop offset="100%" stop-color="#87ffd4"/>
    </linearGradient>
  </defs>
  <path d="M70 70 C70 62 80 62 80 70 C80 82 58 82 58 68 C58 50 90 50 90 70 C90 95 46 95 46 67 C46 37 102 37 102 70 C102 108 34 108 34 65 C34 24 114 24 114 71" fill="none" stroke="#1b1038" stroke-width="10" stroke-linecap="round"/>
  <path d="M70 70 C70 62 80 62 80 70 C80 82 58 82 58 68 C58 50 90 50 90 70 C90 95 46 95 46 67 C46 37 102 37 102 70 C102 108 34 108 34 65 C34 24 114 24 114 71" fill="none" stroke="url(#sp)" stroke-width="5.2" stroke-linecap="round"/>
  <circle cx="70" cy="70" r="3.8" fill="#ffffff"/>
</svg>\n`,

  "pixel-rose.svg": pixelGrid(
    [
      "....kk..kk....",
      "...krrkkrrk...",
      "..krppkrrprk..",
      "..krprrrpprk..",
      "...krrrrrrk...",
      "....krrrrk....",
      ".....kkkk.....",
      "...kk.kg.kk...",
      "..kggkkgkggk..",
      "..kglgkgkglk..",
      "...kkkkgkkk...",
      "......kg......",
      "....kkkg......",
      "...kglgk......",
      "....kkkg......",
    ],
    { k: "#211033", r: "#ff3580", p: "#ffc0df", g: "#34d87a", l: "#c0ff7a" },
    8,
    4,
  ),

  "pixel-butterfly.svg": pixelGrid(
    [
      "..kkk......kkk..",
      ".kmmmk....kmmmk.",
      "kmppmmk..kmmppmk",
      "kmccmmkkkkmmccmk",
      ".kmccckllkcccmk.",
      "..kccckllkccck..",
      ".kllcckllkccllk.",
      ".kllllkllkllllk.",
      "..kkkk.kk.kkkk..",
    ],
    { k: "#1d0d38", m: "#ff57ca", p: "#ffc9f2", c: "#57f4ff", l: "#c8ff66" },
    8,
    4,
  ),

  "pixel-sword.svg": pixelGrid(
    [
      "......kk......",
      ".....kcck.....",
      ".....kcwk.....",
      ".....kcwk.....",
      ".....kcwk.....",
      ".....kcwk.....",
      ".....kcwk.....",
      ".....kcwk.....",
      "..kkkkcwkkkk..",
      ".kyyykrrkyyyk.",
      "..kkkkrrkkkk..",
      ".....kggk.....",
      ".....kggk.....",
      "....kyyyyk....",
      ".....kkkk.....",
    ],
    { k: "#1f0f3b", c: "#b8edff", w: "#ffffff", y: "#ffe473", r: "#ff3d8b", g: "#a67eff" },
    8,
    4,
  ),

  "pixel-notes.svg": pixelGrid(
    [
      ".......kkkkkkk",
      "......kppccmmk",
      "......kpk..kpk",
      "......kck..kck",
      "......kmk..kmk",
      "......kpk..kpk",
      "...kkkkpk.kkck",
      "..kppccpkkmmpk",
      "..kppcckkkmmpk",
      "...kkkk...kkk.",
    ],
    { k: "#20103d", p: "#ff7de0", c: "#6cf7ff", m: "#fff078" },
    8,
    4,
  ),

  "pixel-star.svg": pixelGrid(
    [
      "...............kk...",
      "..............kyyk..",
      "............kkywwyk.",
      ".......ppp.kyywwwyk.",
      ".....ppccckyywyyyk..",
      "...ppccmmmyyyyyyk...",
      "..pccmmmyykyyyyk....",
      ".pcmm..yy..kyk.kyk..",
      "pmm........kk...kk..",
    ],
    { k: "#261345", y: "#ffe95c", w: "#ffffff", p: "#ff77d4", c: "#61f3ff", m: "#c7ff70" },
    8,
    4,
  ),

  "pixel-bike.svg": pixelGrid(
    [
      "....kkk.......kkk...",
      ".....kyk.....kcck...",
      "......kcckkkkcck....",
      ".......kcckkcck.....",
      "..kkkk..kccck..kkkk.",
      ".kccwck..kck..kccwck",
      "kcw..wck.kkk.kcw..wc",
      "kcw..wck.....kcw..wc",
      ".kccwck.......kccwck",
      "..kkkk.........kkkk.",
    ],
    { k: "#1c1038", c: "#8ef7ff", w: "#f5b8fa", y: "#ffe67a" },
    8,
    4,
  ),

  "red-vortex.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140">
  <g fill="none" stroke="#e03038" stroke-linecap="round">
    <path d="M70 70 C70 61 81 61 81 70 C81 83 56 84 56 68 C56 48 92 47 93 70 C94 97 44 98 43 67 C42 35 104 33 105 71 C106 109 30 110 29 66 C28 22 117 21 118 72" stroke-width="4.4"/>
    <path d="M70 70 C72 63 79 64 79 70 C79 79 60 80 60 68" stroke="#8f1820" stroke-width="2" opacity="0.72"/>
  </g>
  <circle cx="70" cy="70" r="3" fill="#faf2e6" stroke="#e03038" stroke-width="2"/>
</svg>\n`,

  "ink-hands.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="110" viewBox="0 0 220 110">
  <g fill="none" stroke="#f6f1ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.82">
    <path d="M12 44 C36 42 54 38 74 34 L96 31 C101 30 102 36 96 38 L78 42 L101 41 C106 41 106 47 100 48 L78 50 L98 52 C103 53 102 59 96 59 L74 58 L89 63 C93 65 91 70 85 69 L60 64 C44 62 28 64 12 67"/>
    <path d="M208 66 C184 68 166 72 146 76 L124 79 C119 80 118 74 124 72 L142 68 L119 69 C114 69 114 63 120 62 L142 60 L122 58 C117 57 118 51 124 51 L146 52 L131 47 C127 45 129 40 135 41 L160 46 C176 48 192 46 208 43"/>
    <path d="M108 18 L111 26 L119 29 L111 32 L108 40 L105 32 L97 29 L105 26 Z" fill="#ffe094" stroke="none"/>
  </g>
</svg>\n`,

  "ink-scribble.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
  <g fill="none" stroke="#110b24" stroke-linecap="round" stroke-linejoin="round">
    <path d="M22 154 C46 122 64 106 86 84 C108 62 128 42 158 24" stroke-width="5.5"/>
    <path d="M56 116 C40 88 66 64 48 44 C36 30 58 18 74 34" stroke-width="4"/>
    <path d="M86 84 C112 92 132 114 156 102 C168 96 164 78 148 80" stroke-width="4"/>
    <circle cx="86" cy="84" r="12" stroke-width="3.2"/>
    <circle cx="48" cy="44" r="7.5" stroke-width="2.6"/>
  </g>
  <path d="M126 42 L129 50 L137 53 L129 56 L126 64 L123 56 L115 53 L123 50 Z" fill="#8ef7ff"/>
</svg>\n`,

  "neon-ribbon.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs>
    <linearGradient id="nr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff57ca"/>
      <stop offset="55%" stop-color="#f5b8fa"/>
      <stop offset="100%" stop-color="#7ef2ff"/>
    </linearGradient>
  </defs>
  <path d="M16 146 C64 48 134 22 178 66 C214 102 158 138 136 104 C118 76 196 34 304 42" fill="none" stroke="#ff57ca" stroke-width="11" stroke-linecap="round" opacity="0.24"/>
  <path d="M16 146 C64 48 134 22 178 66 C214 102 158 138 136 104 C118 76 196 34 304 42" fill="none" stroke="url(#nr)" stroke-width="5" stroke-linecap="round"/>
  <path d="M262 24 L265 34 L275 37 L265 40 L262 50 L259 40 L249 37 L259 34 Z" fill="#ffffff"/>
</svg>\n`,

  "pixel-vine.svg": pixelGrid(
    [
      "....kk..kk....",
      "...krrkkrrk...",
      "..krppkrrprk..",
      "...krrrrrrk...",
      "....kkkkkk....",
      ".....kg.......",
      "..kk.kggkk....",
      ".kglgkglgk....",
      "..kkkkgkk.....",
      "......kg......",
      ".....kggkk....",
      "....kgkglgk...",
      "....kk.kkk....",
      ".....kg.......",
      "...kk.kk......",
      "..krrkrrk.....",
      "..krpprrk.....",
      "...krrrk......",
      "....kkkg......",
      ".....kggkk....",
      "....kglgkg....",
      ".....kkkk.....",
      "......kg......",
      "....kkkg......",
      "...kglgk......",
      "....kkkk......",
    ],
    { k: "#1d0f33", r: "#ff3580", p: "#ffc2e2", g: "#2cd673", l: "#bfff70" },
    6,
    2,
  ),

  // === 27 NEW PERSONAL DENNIS + LUNA/VOID DREAMCORE & LOTHENDIL STICKERS ===

  "myko-mushroom.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="156" viewBox="0 0 144 156">
  <ellipse cx="72" cy="138" rx="34" ry="8" fill="#180d2e" opacity="0.34"/>
  <path d="M56 76 C53 102 48 122 54 134 C62 140 82 140 90 134 C96 122 91 102 88 76 Z" fill="#faf0df" stroke="#221438" stroke-width="3.2"/>
  <path d="M22 82 C20 38 46 18 72 18 C98 18 124 38 122 82 C104 92 40 92 22 82 Z" fill="#e6375a" stroke="#221438" stroke-width="3.4"/>
  <circle cx="50" cy="46" r="10" fill="#fff7ec"/>
  <circle cx="88" cy="38" r="8" fill="#fff7ec"/>
  <circle cx="102" cy="64" r="6.5" fill="#fff7ec"/>
  <circle cx="38" cy="68" r="5.5" fill="#fff7ec"/>
  <circle cx="63" cy="108" r="3.4" fill="#221438"/>
  <circle cx="81" cy="108" r="3.4" fill="#221438"/>
  <ellipse cx="55" cy="114" rx="5" ry="3" fill="#ff84b8" opacity="0.65"/>
  <ellipse cx="89" cy="114" rx="5" ry="3" fill="#ff84b8" opacity="0.65"/>
  <path d="M68 115 Q72 119 76 115" fill="none" stroke="#221438" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M116 20 L118.5 27 L125.5 29.5 L118.5 32 L116 39 L113.5 32 L106.5 29.5 L113.5 27 Z" fill="#ffe67a"/>
</svg>\n`,

  "paint-lamb.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="148" viewBox="0 0 176 148">
  <g fill="#f7f3eb" stroke="#1c1428" stroke-width="3" stroke-linejoin="round">
    <path d="M46 72 C36 62 42 44 58 44 C64 30 86 28 96 38 C110 30 130 38 130 56 C144 62 142 84 128 92 C122 104 102 106 90 100 C78 108 56 104 52 90 C38 88 38 76 46 72 Z"/>
    <ellipse cx="42" cy="68" rx="18" ry="15" fill="#faf4ec"/>
    <ellipse cx="26" cy="64" rx="8" ry="4.5" transform="rotate(-24 26 64)" fill="#faf4ec"/>
    <ellipse cx="56" cy="59" rx="7" ry="4" transform="rotate(20 56 59)" fill="#faf4ec"/>
  </g>
  <!-- Surgical splashes of cadmium yellow, crimson, cerulean, and violet pigment on the wool -->
  <g opacity="0.82">
    <circle cx="72" cy="56" r="10.5" fill="#ffd84d"/>
    <circle cx="108" cy="52" r="9.5" fill="#ff3b6b"/>
    <circle cx="88" cy="82" r="10" fill="#46d8ff"/>
    <circle cx="118" cy="78" r="8.5" fill="#b47eff"/>
    <circle cx="64" cy="80" r="4.5" fill="#ff5799"/>
    <circle cx="96" cy="64" r="4" fill="#ffe67a"/>
  </g>
  <circle cx="36" cy="66" r="3" fill="#1c1428"/>
  <circle cx="48" cy="66" r="3" fill="#1c1428"/>
  <path d="M39 74 Q42 77 45 74" fill="none" stroke="#1c1428" stroke-width="2" stroke-linecap="round"/>
  <g stroke="#1c1428" stroke-width="3.4" stroke-linecap="round">
    <line x1="66" y1="102" x2="64" y2="130"/>
    <line x1="82" y1="102" x2="82" y2="130"/>
    <line x1="104" y1="102" x2="104" y2="130"/>
    <line x1="120" y1="98" x2="122" y2="130"/>
  </g>
  <circle cx="148" cy="32" r="5" fill="#ffe67a"/>
  <circle cx="28" cy="36" r="4" fill="#ff5799"/>
  <circle cx="144" cy="112" r="4.5" fill="#7ef2ff"/>
</svg>\n`,

  "clever-crow.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="148" viewBox="0 0 176 148">
  <path d="M18 124 Q88 112 158 122" fill="none" stroke="#4d3d5c" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M48 116 C38 86 44 52 70 42 C82 36 96 42 102 52 L118 54 L104 62 C102 80 90 100 68 114 L40 132 L48 116 Z" fill="#161426" stroke="#8ef7ff" stroke-width="2"/>
  <circle cx="88" cy="52" r="4.2" fill="#ffe07a"/>
  <circle cx="89" cy="52" r="1.8" fill="#120c24"/>
  <g stroke="#ffe07a" stroke-width="2.4" stroke-linecap="round">
    <line x1="68" y1="112" x2="66" y2="122"/>
    <line x1="80" y1="108" x2="82" y2="120"/>
  </g>
  <!-- Tiny absurd frosted cake slice beside the crow -->
  <polygon points="118,116 154,116 150,90 122,96" fill="#ffd9ec" stroke="#221438" stroke-width="2.2"/>
  <path d="M122 96 L150 90 L146 84 L124 88 Z" fill="#fffaf4" stroke="#221438" stroke-width="2"/>
  <circle cx="136" cy="83" r="4.5" fill="#ff3b6b" stroke="#221438" stroke-width="1.6"/>
</svg>\n`,

  "golden-harp.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="164" viewBox="0 0 140 164">
  <defs>
    <linearGradient id="hg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff4b8"/>
      <stop offset="50%" stop-color="#eab658"/>
      <stop offset="100%" stop-color="#9e6d24"/>
    </linearGradient>
  </defs>
  <g stroke="#8ef7ff" stroke-width="1.4" opacity="0.82">
    <line x1="48" y1="36" x2="48" y2="132"/>
    <line x1="58" y1="42" x2="58" y2="126"/>
    <line x1="68" y1="48" x2="68" y2="120"/>
    <line x1="78" y1="54" x2="78" y2="112"/>
    <line x1="88" y1="58" x2="88" y2="104"/>
  </g>
  <path d="M36 142 L36 30 C36 18 52 16 62 24 C78 36 96 42 110 34 C104 68 94 102 72 134 L94 142 Z" fill="none" stroke="url(#hg)" stroke-width="7.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M112 22 L114.5 29 L121.5 31.5 L114.5 34 L112 41 L109.5 34 L102.5 31.5 L109.5 29 Z" fill="#fff3b0"/>
</svg>\n`,

  "great-fish.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="128" viewBox="0 0 220 128">
  <defs>
    <linearGradient id="gf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2c6b82"/>
      <stop offset="55%" stop-color="#143c4a"/>
      <stop offset="100%" stop-color="#0b1f29"/>
    </linearGradient>
  </defs>
  <path d="M22 66 C48 24 114 18 164 52 C180 44 198 30 208 26 C202 48 198 64 208 98 C192 88 178 78 162 76 C120 108 54 104 22 66 Z" fill="url(#gf)" stroke="#edc27f" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M54 54 C74 42 104 42 128 56" fill="none" stroke="#84c4db" stroke-width="1.6" stroke-dasharray="4 4" opacity="0.72"/>
  <path d="M62 74 C86 84 116 82 138 68" fill="none" stroke="#84c4db" stroke-width="1.6" opacity="0.65"/>
  <circle cx="54" cy="60" r="6" fill="#0b1822" stroke="#edc27f" stroke-width="1.8"/>
  <path d="M54 55 L55.4 58.6 L59 60 L55.4 61.4 L54 65 L52.6 61.4 L49 60 L52.6 58.6 Z" fill="#fff0a6"/>
  <circle cx="14" cy="46" r="3.5" fill="none" stroke="#84c4db" stroke-width="1.6"/>
  <circle cx="22" cy="30" r="2.2" fill="none" stroke="#84c4db" stroke-width="1.4"/>
</svg>\n`,

  "tree-of-life.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="164" height="176" viewBox="0 0 164 176">
  <path d="M68 158 C74 134 74 106 72 86 L92 86 C90 106 90 134 96 158 Z" fill="#4f3524" stroke="#edc27f" stroke-width="2"/>
  <ellipse cx="82" cy="66" rx="56" ry="44" fill="#143e3d" stroke="#edc27f" stroke-width="2.4"/>
  <path d="M82 90 L82 44 M82 72 L52 54 M82 72 L112 54 M82 58 L62 40 M82 58 L102 40" stroke="#edc27f" stroke-width="2" stroke-linecap="round"/>
  <!-- 1 golden summit fruit + 6 pomegranate fruits -->
  <circle cx="82" cy="36" r="8.5" fill="#ffd970" stroke="#fff9df" stroke-width="1.8"/>
  <circle cx="52" cy="54" r="6.5" fill="#d93848" stroke="#edc27f" stroke-width="1.4"/>
  <circle cx="112" cy="54" r="6.5" fill="#d93848" stroke="#edc27f" stroke-width="1.4"/>
  <circle cx="44" cy="76" r="6.2" fill="#d93848" stroke="#edc27f" stroke-width="1.4"/>
  <circle cx="120" cy="76" r="6.2" fill="#d93848" stroke="#edc27f" stroke-width="1.4"/>
  <circle cx="64" cy="82" r="6" fill="#d93848" stroke="#edc27f" stroke-width="1.4"/>
  <circle cx="100" cy="82" r="6" fill="#d93848" stroke="#edc27f" stroke-width="1.4"/>
  <circle cx="24" cy="24" r="8" fill="#ffe285" opacity="0.88"/>
  <path d="M138 16 A10 10 0 1 0 148 30 A8 8 0 1 1 138 16 Z" fill="#f6eedb"/>
</svg>\n`,

  "narrow-gate.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
  <defs>
    <radialGradient id="ngGlow" cx="50%" cy="62%" r="52%">
      <stop offset="0%" stop-color="#fff4be"/>
      <stop offset="55%" stop-color="#edc27f" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#1b2640" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="16" y="76" width="128" height="64" rx="4" fill="#232c45" stroke="#edc27f" stroke-width="2.5"/>
  <path d="M56 140 L56 76 A24 24 0 0 1 104 76 L104 140 Z" fill="url(#ngGlow)" stroke="#ffe9a6" stroke-width="3"/>
  <path d="M80 42 L83 51 L92 54 L83 57 L80 66 L77 57 L68 54 L77 51 Z" fill="#fff3b8"/>
  <line x1="16" y1="100" x2="56" y2="100" stroke="#edc27f" stroke-width="1.4" opacity="0.5"/>
  <line x1="104" y1="100" x2="144" y2="100" stroke="#edc27f" stroke-width="1.4" opacity="0.5"/>
  <line x1="16" y1="120" x2="56" y2="120" stroke="#edc27f" stroke-width="1.4" opacity="0.5"/>
  <line x1="104" y1="120" x2="144" y2="120" stroke="#edc27f" stroke-width="1.4" opacity="0.5"/>
</svg>\n`,

  "pixel-snail.svg": pixelGrid(
    [
      "......kkkkkk....",
      "....kkppmmppkk..",
      "...kpmmkkkkpmpk.",
      "..kpmkppcckpmpk.",
      "..kpmkpc.ckpmpk.",
      "..kpmkppkkkpmpk.",
      "..kppmmppppmmk..",
      ".k..kmmmmmmmk...",
      "k.k.kllkkkkkk...",
      ".kllklllllllk...",
      "..klllllllllk...",
      "...kkkkkkkkk....",
    ],
    { k: "#1e1038", p: "#f5b8fa", m: "#a98bff", c: "#8ef7ff", l: "#ffe59c" },
    8,
    4,
  ),

  "hermit-crab.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="136" viewBox="0 0 160 136">
  <!-- Patched shell of tiny books & a serene little mask -->
  <path d="M52 84 C44 46 72 22 108 26 C132 30 144 54 134 80 C122 96 76 98 52 84 Z" fill="#3a2f63" stroke="#f7e8d0" stroke-width="2.5"/>
  <rect x="64" y="38" width="22" height="32" rx="2" transform="rotate(-14 64 38)" fill="#d64a6a" stroke="#f7e8d0" stroke-width="1.8"/>
  <rect x="88" y="34" width="20" height="30" rx="2" transform="rotate(8 88 34)" fill="#52c9dc" stroke="#f7e8d0" stroke-width="1.8"/>
  <circle cx="116" cy="58" r="13" fill="#faf2e6" stroke="#221438" stroke-width="2"/>
  <circle cx="112" cy="56" r="1.8" fill="#221438"/>
  <circle cx="120" cy="56" r="1.8" fill="#221438"/>
  <path d="M113 63 Q116 65 119 63" fill="none" stroke="#221438" stroke-width="1.5"/>
  <!-- Cute coral crab legs & eyestalks -->
  <path d="M58 84 C42 84 30 92 26 106 C38 112 62 110 74 96" fill="#ff7e75" stroke="#221438" stroke-width="2.6"/>
  <line x1="42" y1="84" x2="36" y2="68" stroke="#ff7e75" stroke-width="3.2" stroke-linecap="round"/>
  <line x1="50" y1="82" x2="48" y2="66" stroke="#ff7e75" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="36" cy="66" r="4" fill="#ffffff" stroke="#221438" stroke-width="1.8"/>
  <circle cx="48" cy="64" r="4" fill="#ffffff" stroke="#221438" stroke-width="1.8"/>
  <circle cx="36" cy="66" r="1.8" fill="#180d2e"/>
  <circle cx="48" cy="64" r="1.8" fill="#180d2e"/>
  <g stroke="#ff7e75" stroke-width="4" stroke-linecap="round">
    <line x1="56" y1="104" x2="44" y2="122"/>
    <line x1="68" y1="102" x2="64" y2="122"/>
    <line x1="82" y1="98" x2="86" y2="120"/>
  </g>
</svg>\n`,

  "fez-dragon.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="164" height="164" viewBox="0 0 164 164">
  <path d="M46 128 C28 112 32 76 58 66 C82 58 106 72 112 96 C118 118 98 138 72 136 C56 134 46 124 54 110 C62 96 86 98 90 112" fill="none" stroke="#3ad69a" stroke-width="18" stroke-linecap="round"/>
  <path d="M46 128 C28 112 32 76 58 66 C82 58 106 72 112 96 C118 118 98 138 72 136" fill="none" stroke="#183d3b" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="64" cy="58" rx="22" ry="18" fill="#4ee3a8" stroke="#183d3b" stroke-width="2.8"/>
  <!-- Tiny crimson fez hat! -->
  <polygon points="52,42 74,42 70,22 56,22" fill="#d92b4c" stroke="#183d3b" stroke-width="2.2"/>
  <path d="M63 22 C74 22 80 28 82 38" fill="none" stroke="#ffe07a" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="56" cy="56" r="3.6" fill="#183d3b"/>
  <circle cx="72" cy="56" r="3.6" fill="#183d3b"/>
  <circle cx="55" cy="55" r="1.2" fill="#ffffff"/>
  <circle cx="71" cy="55" r="1.2" fill="#ffffff"/>
  <!-- Glowing lantern in the coil -->
  <rect x="74" y="102" width="18" height="24" rx="4" fill="#fff099" stroke="#183d3b" stroke-width="2"/>
  <circle cx="83" cy="114" r="5" fill="#ffffff"/>
</svg>\n`,

  "gummy-bear-mint.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="108" height="132" viewBox="0 0 108 132">
  <defs>
    <radialGradient id="gm" cx="35%" cy="28%" r="70%">
      <stop offset="0%" stop-color="#e8fff5"/>
      <stop offset="45%" stop-color="#79ffba"/>
      <stop offset="100%" stop-color="#19b885"/>
    </radialGradient>
  </defs>
  <g fill="url(#gm)" stroke="#ffffff" stroke-width="1.8" opacity="0.92">
    <circle cx="34" cy="24" r="12"/>
    <circle cx="74" cy="24" r="12"/>
    <ellipse cx="54" cy="46" rx="28" ry="24"/>
    <ellipse cx="54" cy="90" rx="30" ry="30"/>
    <circle cx="24" cy="78" r="11"/>
    <circle cx="84" cy="78" r="11"/>
    <circle cx="34" cy="114" r="12"/>
    <circle cx="74" cy="114" r="12"/>
  </g>
  <ellipse cx="42" cy="38" rx="7" ry="4" transform="rotate(-22 42 38)" fill="#ffffff" opacity="0.72"/>
  <ellipse cx="44" cy="80" rx="8" ry="5" transform="rotate(-16 44 80)" fill="#ffffff" opacity="0.58"/>
</svg>\n`,

  "gummy-bear-pink.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="108" height="132" viewBox="0 0 108 132">
  <defs>
    <radialGradient id="gp" cx="35%" cy="28%" r="70%">
      <stop offset="0%" stop-color="#fff0f8"/>
      <stop offset="45%" stop-color="#ff85d4"/>
      <stop offset="100%" stop-color="#d63192"/>
    </radialGradient>
  </defs>
  <g fill="url(#gp)" stroke="#ffffff" stroke-width="1.8" opacity="0.92">
    <circle cx="34" cy="24" r="12"/>
    <circle cx="74" cy="24" r="12"/>
    <ellipse cx="54" cy="46" rx="28" ry="24"/>
    <ellipse cx="54" cy="90" rx="30" ry="30"/>
    <circle cx="24" cy="78" r="11"/>
    <circle cx="84" cy="78" r="11"/>
    <circle cx="34" cy="114" r="12"/>
    <circle cx="74" cy="114" r="12"/>
  </g>
  <ellipse cx="42" cy="38" rx="7" ry="4" transform="rotate(-22 42 38)" fill="#ffffff" opacity="0.72"/>
  <ellipse cx="44" cy="80" rx="8" ry="5" transform="rotate(-16 44 80)" fill="#ffffff" opacity="0.58"/>
</svg>\n`,

  "holo-train.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="106" viewBox="0 0 210 106">
  <defs>
    <linearGradient id="ht" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff7ae5"/>
      <stop offset="33%" stop-color="#7ef2ff"/>
      <stop offset="66%" stop-color="#fff280"/>
      <stop offset="100%" stop-color="#a584ff"/>
    </linearGradient>
  </defs>
  <circle cx="46" cy="22" r="9" fill="#ffe0f5" opacity="0.85"/>
  <circle cx="64" cy="14" r="12" fill="#c9f7ff" opacity="0.82"/>
  <rect x="34" y="34" width="14" height="24" rx="3" fill="url(#ht)" stroke="#1e1038" stroke-width="2.4"/>
  <rect x="22" y="52" width="66" height="30" rx="5" fill="url(#ht)" stroke="#1e1038" stroke-width="2.6"/>
  <rect x="64" y="34" width="30" height="48" rx="4" fill="#ff73c4" stroke="#1e1038" stroke-width="2.6"/>
  <rect x="70" y="42" width="18" height="14" rx="2" fill="#e6faff" stroke="#1e1038" stroke-width="2"/>
  <rect x="102" y="48" width="44" height="34" rx="4" fill="#7ef2ff" stroke="#1e1038" stroke-width="2.6"/>
  <rect x="152" y="48" width="44" height="34" rx="4" fill="#ffe678" stroke="#1e1038" stroke-width="2.6"/>
  <g fill="#231244" stroke="#ffffff" stroke-width="2">
    <circle cx="38" cy="84" r="10"/>
    <circle cx="76" cy="84" r="12"/>
    <circle cx="114" cy="84" r="9"/>
    <circle cx="136" cy="84" r="9"/>
    <circle cx="164" cy="84" r="9"/>
    <circle cx="186" cy="84" r="9"/>
  </g>
</svg>\n`,

  "black-heart-cabochon.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="110" height="104" viewBox="0 0 110 104">
  <defs>
    <radialGradient id="bh" cx="34%" cy="28%" r="72%">
      <stop offset="0%" stop-color="#5d5872"/>
      <stop offset="28%" stop-color="#171422"/>
      <stop offset="100%" stop-color="#050409"/>
    </radialGradient>
  </defs>
  <path d="M55 92 C22 68 10 48 10 32 C10 16 23 8 36 8 C46 8 52 14 55 21 C58 14 64 8 74 8 C87 8 100 16 100 32 C100 48 88 68 55 92 Z" fill="url(#bh)" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>
  <ellipse cx="34" cy="28" rx="11" ry="6" transform="rotate(-28 34 28)" fill="#ffffff" opacity="0.65"/>
  <circle cx="76" cy="24" r="3.5" fill="#ffffff" opacity="0.45"/>
</svg>\n`,

  "pixel-strawberry.svg": pixelGrid(
    [
      "....kk.kk....",
      "...kggkggk...",
      "..kgggggggk..",
      ".krrrrrrrrrk.",
      "krrryrrryrrrk",
      "krrrrrrrrrrrk",
      "krryrrrrryrrk",
      ".krrrrryrrrk.",
      "..krrryrrrk..",
      "...krrrrrk...",
      "....krrrk....",
      ".....kkk.....",
    ],
    { k: "#221033", g: "#3ee07a", r: "#ff3366", y: "#fff099" },
    8,
    4,
  ),

  "pixel-rainbow-cloud.svg": pixelGrid(
    [
      "....rrrrrr....",
      "..rroooooorr..",
      ".royyyyyyyyyr.",
      ".oyggkkkkggyo.",
      "oygkkwwwwkkgyo",
      "ygkwwwwwwwwkgy",
      "gkwwkwwwwkwwkg",
      "gkwwwwpwwwwwkg",
      ".kwwwwwwwwwwk.",
      "..kkkkkkkkkk..",
    ],
    {
      k: "#22123c",
      w: "#ffffff",
      p: "#ff7ac6",
      r: "#ff578c",
      o: "#ffb35c",
      y: "#fff078",
      g: "#6bf5a8",
    },
    8,
    4,
  ),

  "pixel-cat.svg": pixelGrid(
    [
      ".kk........kk.",
      "kwwk......kwwk",
      "kwpwkkkkkkwpwk",
      "kwwwwyyyywwwwk",
      "kwwwwwwwwwwwwk",
      "kwkcckwwkcckwk",
      "kwkckkwwkckkwk",
      "kwwpwwppwwpwwk",
      ".kwwwwwwwwwwk.",
      "..kkkkkkkkkk..",
    ],
    { k: "#1d1038", w: "#f9f4ff", p: "#ff9ed2", y: "#ffe67a", c: "#6cf2ff" },
    8,
    4,
  ),

  "pixel-dove.svg": pixelGrid(
    [
      "....kkk.......",
      "...kwwwk......",
      "..kwwwwwk.....",
      ".kwwwwwwwk..kk",
      "kwwwwwkwwwkkwk",
      ".kkkwwwwwwwwwk",
      "....kwwwwwwwk.",
      "..ggkwwwwwwk..",
      ".gg..kwwwwk...",
      "......kkkk....",
    ],
    { k: "#1b143b", w: "#ffffff", g: "#57e892" },
    8,
    4,
  ),

  "pixel-candle.svg": pixelGrid(
    [
      ".....yy.....",
      "....ywwy....",
      "....yooy....",
      ".....kk.....",
      "...kkkkkk...",
      "...kwwwwk...",
      "...kwwppk...",
      "...kwwwwk...",
      "...kwwwwk...",
      "...kwwwwk...",
      "..kkkkkkkk..",
      ".kyyyyyyyyk.",
      "..kkkkkkkk..",
    ],
    { k: "#221438", w: "#faf4e6", p: "#ffd4e8", y: "#ffe473", o: "#ff8c42" },
    8,
    4,
  ),

  "constellation-grid.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <g stroke="#7dcfff" stroke-width="1" stroke-dasharray="2 3" opacity="0.42">
    <line x1="20" y1="20" x2="76" y2="20"/>
    <line x1="20" y1="48" x2="76" y2="48"/>
    <line x1="20" y1="76" x2="76" y2="76"/>
    <line x1="20" y1="20" x2="20" y2="76"/>
    <line x1="48" y1="20" x2="48" y2="76"/>
    <line x1="76" y1="20" x2="76" y2="76"/>
  </g>
  <circle cx="20" cy="20" r="4.5" fill="#7dcfff"/>
  <circle cx="48" cy="20" r="4.5" fill="#7aa2f7"/>
  <circle cx="76" cy="20" r="4.5" fill="#bb9af7"/>
  <circle cx="20" cy="48" r="4.5" fill="#2dd4bf"/>
  <circle cx="48" cy="48" r="7.5" fill="#fbbf24" stroke="#fff7d6" stroke-width="2"/>
  <circle cx="76" cy="48" r="4.5" fill="#7aa2f7"/>
  <circle cx="20" cy="76" r="4.5" fill="#7aa2f7"/>
  <circle cx="48" cy="76" r="4.5" fill="#bb9af7"/>
  <circle cx="76" cy="76" r="4.5" fill="#f7768e"/>
</svg>\n`,

  "cassette-charm.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="112" viewBox="0 0 168 112">
  <rect x="8" y="8" width="152" height="96" rx="10" fill="#1e1b38" fill-opacity="0.88" stroke="#bb9af7" stroke-width="2.6"/>
  <rect x="20" y="18" width="128" height="52" rx="5" fill="#2b2652" stroke="#7dcfff" stroke-width="1.6"/>
  <circle cx="56" cy="44" r="14" fill="#131026" stroke="#f7768e" stroke-width="2.4"/>
  <circle cx="112" cy="44" r="14" fill="#131026" stroke="#7dcfff" stroke-width="2.4"/>
  <circle cx="56" cy="44" r="4.5" fill="#fff2b8"/>
  <circle cx="112" cy="44" r="4.5" fill="#fff2b8"/>
  <rect x="72" y="37" width="24" height="14" rx="2" fill="#0f0c20" stroke="#7aa2f7" stroke-width="1.4"/>
  <polygon points="38,104 48,80 120,80 130,104" fill="#141128" stroke="#7aa2f7" stroke-width="1.8"/>
  <circle cx="60" cy="92" r="3" fill="#ffe67a"/>
  <circle cx="108" cy="92" r="3" fill="#ffe67a"/>
</svg>\n`,

  "sound-ring.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
  <defs>
    <linearGradient id="sr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7dcfff"/>
      <stop offset="35%" stop-color="#7aa2f7"/>
      <stop offset="70%" stop-color="#bb9af7"/>
      <stop offset="100%" stop-color="#f7768e"/>
    </linearGradient>
  </defs>
  <circle cx="80" cy="80" r="68" fill="none" stroke="url(#sr)" stroke-width="2" stroke-dasharray="10 7 3 7"/>
  <circle cx="80" cy="80" r="52" fill="none" stroke="url(#sr)" stroke-width="1.4" stroke-dasharray="5 9" opacity="0.72"/>
  <circle cx="80" cy="80" r="34" fill="none" stroke="#ffe094" stroke-width="1.2" opacity="0.55"/>
</svg>\n`,

  "ouroboros-coil.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150">
  <circle cx="75" cy="75" r="54" fill="none" stroke="#edc27f" stroke-width="7.5"/>
  <circle cx="75" cy="75" r="54" fill="none" stroke="#2c6b82" stroke-width="3" stroke-dasharray="6 6"/>
  <ellipse cx="75" cy="129" rx="12" ry="7.5" fill="#edc27f" stroke="#142936" stroke-width="2"/>
  <circle cx="71" cy="128" r="1.9" fill="#142936"/>
  <path d="M75 18 L77.5 25 L84.5 27.5 L77.5 30 L75 37 L72.5 30 L65.5 27.5 L72.5 25 Z" fill="#fff0a6"/>
</svg>\n`,

  "cherub-sparkle.svg": pixelGrid(
    [
      "kk..........kk",
      "kwwk......kwwk",
      "kwwwk.kk.kwwwk",
      ".kwwkrrrrkwwk.",
      "..kkrprrrrk...",
      "...krrrrrrk...",
      "....krrrrk....",
      ".....krrk.....",
      "......kk......",
    ],
    { k: "#231242", w: "#ffffff", r: "#ff4f9a", p: "#ffd4ec" },
    8,
    4,
  ),

  "looking-glass-mirror.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="184" viewBox="0 0 128 184">
  <defs>
    <linearGradient id="lgm" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f2f6ff"/>
      <stop offset="45%" stop-color="#9fe0ff"/>
      <stop offset="100%" stop-color="#d7b8ff"/>
    </linearGradient>
  </defs>
  <!-- Tiny dark crest above the accountability mirror -->
  <path d="M36 28 C48 16 58 20 64 26 C70 20 80 16 92 28 C82 32 72 32 64 38 C56 32 46 32 36 28 Z" fill="#1a122e" stroke="#edc27f" stroke-width="1.6"/>
  <rect x="24" y="38" width="80" height="132" rx="38" fill="#1b142c" stroke="#edc27f" stroke-width="3.2"/>
  <rect x="33" y="47" width="62" height="114" rx="30" fill="url(#lgm)" opacity="0.88"/>
  <path d="M44 76 L82 58 M42 104 L86 84" stroke="#ffffff" stroke-width="2.5" opacity="0.65" stroke-linecap="round"/>
  <path d="M64 88 L67 96 L75 99 L67 102 L64 110 L61 102 L53 99 L61 96 Z" fill="#ffffff"/>
</svg>\n`,

  "crossed-ink-scribble.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="72" viewBox="0 0 180 72">
  <path d="M10 42 C42 22 66 56 102 28 C126 10 148 54 170 24" fill="none" stroke="#e62e5c" stroke-width="5.2" stroke-linecap="round"/>
  <path d="M16 54 L164 18" fill="none" stroke="#180e28" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M148 14 L166 18 L156 32" fill="none" stroke="#e62e5c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>\n`,

  "botanical-press.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="110" height="220" viewBox="0 0 110 220">
  <path d="M56 212 C52 168 62 128 54 88 C50 64 56 42 52 24" fill="none" stroke="#5c8a72" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M56 154 C36 144 26 130 28 118 C42 122 52 134 56 154 Z" fill="#6ea687" opacity="0.82"/>
  <path d="M56 122 C76 112 86 98 84 86 C70 90 60 102 56 122 Z" fill="#6ea687" opacity="0.82"/>
  <g fill="#9ed8ff" stroke="#243a6b" stroke-width="1.4">
    <circle cx="52" cy="24" r="8"/><circle cx="40" cy="34" r="7"/><circle cx="64" cy="34" r="7"/>
    <circle cx="44" cy="48" r="6.5"/><circle cx="60" cy="48" r="6.5"/>
    <circle cx="32" cy="74" r="6.5"/><circle cx="24" cy="84" r="5.5"/><circle cx="40" cy="84" r="5.5"/>
    <circle cx="76" cy="58" r="6"/><circle cx="84" cy="68" r="5.5"/><circle cx="68" cy="68" r="5.5"/>
  </g>
  <circle cx="52" cy="36" r="4.5" fill="#ffe67a"/>
  <circle cx="32" cy="81" r="3.5" fill="#ffe67a"/>
  <circle cx="76" cy="65" r="3.5" fill="#ffe67a"/>
</svg>\n`,

  "doodle-web.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="220" viewBox="0 0 260 220">
  <g fill="none" stroke="#0b0816" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M22 142 C46 94 74 52 126 56 C174 60 212 96 196 144 C180 184 118 196 76 172 C42 152 38 106 86 88 C126 74 166 104 148 138"/>
    <path d="M84 56 L62 12 M138 56 L168 16 M192 94 L244 74 M176 156 L224 196 M68 166 L26 204 M44 108 L10 82"/>
    <circle cx="96" cy="112" r="14" stroke-width="4.5"/>
    <circle cx="152" cy="108" r="11" stroke-width="4"/>
  </g>
  <g fill="none" stroke="#8ef7ff" stroke-width="1.6" opacity="0.65">
    <path d="M24 144 C48 96 76 54 128 58 C176 62 214 98 198 146"/>
  </g>
</svg>\n`,

  "doodle-bunny-sketch.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="148" viewBox="0 0 120 148">
  <g fill="#f9f5ff" fill-opacity="0.16" stroke="#f7f2ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M44 58 C34 32 34 10 46 10 C56 10 56 32 54 54"/>
    <path d="M68 54 C68 30 74 8 84 12 C94 16 86 38 78 58"/>
    <ellipse cx="60" cy="82" rx="30" ry="26"/>
    <path d="M40 106 C32 124 42 140 60 140 C78 140 88 124 80 106"/>
  </g>
  <circle cx="49" cy="80" r="3" fill="#f7f2ff"/>
  <circle cx="71" cy="80" r="3" fill="#f7f2ff"/>
  <path d="M56 88 Q60 93 64 88" fill="none" stroke="#f7f2ff" stroke-width="2.2" stroke-linecap="round"/>
</svg>\n`,

  "doodle-puzzle.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <path d="M20 24 H40 C40 14 56 14 56 24 H76 V42 C86 42 86 58 76 58 V76 H56 C56 66 40 66 40 76 H20 V58 C30 58 30 42 20 42 Z" fill="#faf6ff" stroke="#180e2e" stroke-width="2.6" stroke-linejoin="round"/>
</svg>\n`,

  "doodle-phone.svg": pixelGrid(
    [
      "....kk....",
      "....kk....",
      "..kkkkkk..",
      ".kcccccck.",
      ".kcwwwwck.",
      ".kcwkkwck.",
      ".kcwwwwck.",
      ".kcccccck.",
      ".kppkkppk.",
      ".kppkkppk.",
      ".kppkkppk.",
      "..kkkkkk..",
    ],
    { k: "#180d2e", c: "#d4d8f2", w: "#8ef7ff", p: "#f5b8fa" },
    7,
    3,
  ),

  "doodle-crown-scribble.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="124" height="84" viewBox="0 0 124 84">
  <path d="M16 66 L12 22 L42 44 L62 12 L82 44 L112 22 L108 66 Z" fill="none" stroke="#ffe094" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="12" cy="18" r="4.5" fill="#ff57a8"/>
  <circle cx="62" cy="8" r="5" fill="#8ef7ff"/>
  <circle cx="112" cy="18" r="4.5" fill="#79ff4a"/>
</svg>\n`,

  "doodle-stars-swarm.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="140" viewBox="0 0 180 140">
  <g fill="#ffe678" stroke="#180d2e" stroke-width="1.6">
    <path d="M36 16 L40 28 L52 32 L40 36 L36 48 L32 36 L20 32 L32 28 Z"/>
    <path d="M132 26 L135 35 L144 38 L135 41 L132 50 L129 41 L120 38 L129 35 Z" fill="#8ef7ff"/>
    <path d="M88 64 L94 80 L110 86 L94 92 L88 108 L82 92 L66 86 L82 80 Z" fill="#ff84d8"/>
    <path d="M30 92 L33 100 L41 103 L33 106 L30 114 L27 106 L19 103 L27 100 Z" fill="#79ff4a"/>
    <path d="M150 88 L153 96 L161 99 L153 102 L150 110 L147 102 L139 99 L147 96 Z" fill="#ffffff"/>
  </g>
</svg>\n`,

  "flaming-sword.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="164" viewBox="0 0 120 164">
  <defs>
    <linearGradient id="fsb" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff8d6"/>
      <stop offset="48%" stop-color="#c8d9f0"/>
      <stop offset="100%" stop-color="#6b84b8"/>
    </linearGradient>
    <linearGradient id="fsf" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="#ff6b3d" stop-opacity="0.72"/>
      <stop offset="55%" stop-color="#ffd466" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#fff7cc" stop-opacity="0.95"/>
    </linearGradient>
  </defs>
  <path d="M60 8 C74 28 84 42 74 62 C88 74 78 96 66 106 L54 106 C42 96 32 74 46 62 C36 42 46 28 60 8 Z" fill="url(#fsf)" opacity="0.62"/>
  <polygon points="60,16 68,36 66,112 54,112 52,36" fill="url(#fsb)" stroke="#161028" stroke-width="2.4" stroke-linejoin="round"/>
  <line x1="60" y1="26" x2="60" y2="108" stroke="#ffffff" stroke-width="1.6" opacity="0.82"/>
  <path d="M32 112 L88 112 L82 121 L38 121 Z" fill="#edc27f" stroke="#161028" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="55" y="121" width="10" height="24" rx="2" fill="#4f2f24" stroke="#161028" stroke-width="2.2"/>
  <circle cx="60" cy="150" r="7.5" fill="#edc27f" stroke="#161028" stroke-width="2.2"/>
  <path d="M60 146 L61.5 149 L64.5 150 L61.5 151 L60 154 L58.5 151 L55.5 150 L58.5 149 Z" fill="#fff7cc"/>
</svg>\n`,

  "open-codex.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="156" height="118" viewBox="0 0 156 118">
  <defs>
    <linearGradient id="pg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fbf3df"/>
      <stop offset="100%" stop-color="#e8d5ae"/>
    </linearGradient>
  </defs>
  <path d="M78 14 L81 24 L91 27 L81 30 L78 40 L75 30 L65 27 L75 24 Z" fill="#ffe68c"/>
  <path d="M16 42 L78 52 L140 42 L144 98 L78 108 L12 98 Z" fill="#44271e" stroke="#150d24" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M22 36 C42 32 62 36 78 46 L78 98 C62 88 42 84 20 88 Z" fill="url(#pg)" stroke="#24162c" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M134 36 C114 32 94 36 78 46 L78 98 C94 88 114 84 136 88 Z" fill="url(#pg)" stroke="#24162c" stroke-width="2.2" stroke-linejoin="round"/>
  <g stroke="#7a5b3e" stroke-width="1.8" stroke-linecap="round" opacity="0.72">
    <line x1="32" y1="50" x2="66" y2="54"/><line x1="31" y1="60" x2="66" y2="64"/><line x1="30" y1="70" x2="64" y2="74"/>
    <line x1="90" y1="54" x2="124" y2="50"/><line x1="90" y1="64" x2="125" y2="60"/><line x1="92" y1="74" x2="126" y2="70"/>
  </g>
  <path d="M78 46 L78 104" stroke="#b98944" stroke-width="2.4"/>
  <path d="M84 96 L88 114 L82 109 L76 114 L80 96 Z" fill="#c9364e"/>
</svg>\n`,

  "radiant-cross.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="160" viewBox="0 0 128 160">
  <g stroke="#ffe694" stroke-width="1.6" stroke-linecap="round" opacity="0.78">
    <line x1="64" y1="8" x2="64" y2="20"/><line x1="22" y1="22" x2="36" y2="36"/><line x1="106" y1="22" x2="92" y2="36"/>
    <line x1="14" y1="56" x2="26" y2="56"/><line x1="102" y1="56" x2="114" y2="56"/>
    <line x1="26" y1="90" x2="38" y2="78"/><line x1="102" y1="90" x2="90" y2="78"/>
  </g>
  <circle cx="64" cy="56" r="26" fill="none" stroke="#edc27f" stroke-width="1.8" stroke-dasharray="3 4" opacity="0.76"/>
  <path d="M56 22 H72 V48 H98 V64 H72 V146 H56 V64 H30 V48 H56 Z" fill="#edc27f" stroke="#18102c" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M64 28 V140 M36 56 H92" stroke="#fff7dc" stroke-width="1.8" opacity="0.78"/>
</svg>\n`,

  "chi-rho.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="148" viewBox="0 0 132 148">
  <circle cx="66" cy="74" r="56" fill="none" stroke="#edc27f" stroke-width="2" stroke-dasharray="4 5" opacity="0.65"/>
  <g fill="none" stroke="#f7e4b4" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">
    <line x1="66" y1="18" x2="66" y2="132"/>
    <path d="M66 20 C96 20 96 58 66 58"/>
    <line x1="34" y1="50" x2="98" y2="114"/>
    <line x1="98" y1="50" x2="34" y2="114"/>
  </g>
  <g fill="#ffe694">
    <circle cx="24" cy="74" r="3.2"/><circle cx="108" cy="74" r="3.2"/>
  </g>
</svg>\n`,

  "ichthys-fish.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="86" viewBox="0 0 168 86">
  <path d="M16 43 C48 12 100 12 146 66" fill="none" stroke="#8ef7ff" stroke-width="4.4" stroke-linecap="round"/>
  <path d="M16 43 C48 74 100 74 146 20" fill="none" stroke="#edc27f" stroke-width="4.4" stroke-linecap="round"/>
  <circle cx="48" cy="41" r="4" fill="#fff7dc"/>
  <path d="M150 43 L154 39 L158 43 L154 47 Z" fill="#ffe694"/>
</svg>\n`,

  "crown-of-thorns.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="164" height="106" viewBox="0 0 164 106">
  <g fill="none" stroke="#d8c39e" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="82" cy="54" rx="64" ry="26"/>
    <path d="M22 50 C52 34 112 72 142 54"/>
    <path d="M22 58 C54 74 110 34 142 50"/>
    <path d="M44 30 L38 14 M76 28 L82 10 M112 32 L122 16 M34 72 L24 88 M72 80 L66 96 M114 76 L124 92 M146 52 L160 44 M18 54 L4 46"/>
  </g>
  <circle cx="82" cy="10" r="3" fill="#ff5c7c"/>
  <circle cx="38" cy="14" r="2.6" fill="#ff5c7c"/>
  <circle cx="122" cy="16" r="2.6" fill="#ff5c7c"/>
</svg>\n`,

  "alpha-omega.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="152" height="84" viewBox="0 0 152 84">
  <g fill="none" stroke="#edc27f" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M18 66 L38 18 L58 66"/>
    <line x1="25" y1="50" x2="51" y2="50"/>
    <path d="M90 66 H104 C92 56 90 36 102 24 C112 15 128 15 138 24 C150 36 148 56 136 66 H150"/>
  </g>
  <path d="M74 32 L76 39 L83 41 L76 43 L74 50 L72 43 L65 41 L72 39 Z" fill="#8ef7ff"/>
</svg>\n`,

  "olive-dove.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="152" height="118" viewBox="0 0 152 118">
  <path d="M26 70 C44 46 68 38 96 48 C108 32 122 24 134 26 C126 42 116 54 106 60 C118 66 126 74 132 84 C106 86 84 82 68 74 C52 86 36 90 18 86 Z" fill="#f7f4ff" stroke="#1b1433" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M62 46 C48 24 38 14 24 16 C32 34 44 46 58 54" fill="#e6f0ff" stroke="#1b1433" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="112" cy="44" r="2.6" fill="#1b1433"/>
  <path d="M126 46 L138 50 L126 52" fill="#edc27f" stroke="#1b1433" stroke-width="1.6"/>
  <path d="M132 50 C140 60 144 72 146 84" fill="none" stroke="#62c488" stroke-width="2.4" stroke-linecap="round"/>
  <ellipse cx="137" cy="64" rx="5.5" ry="2.8" transform="rotate(-30 137 64)" fill="#7ee0a0"/>
  <ellipse cx="144" cy="74" rx="5.5" ry="2.8" transform="rotate(24 144 74)" fill="#7ee0a0"/>
</svg>\n`,

  "sanctuary-candle.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="156" viewBox="0 0 96 156">
  <ellipse cx="48" cy="36" rx="22" ry="26" fill="#ffd978" opacity="0.24"/>
  <path d="M48 14 C56 26 58 38 48 48 C38 38 40 26 48 14 Z" fill="#ffbf4d" stroke="#fff7d6" stroke-width="1.6"/>
  <path d="M48 26 C52 32 52 38 48 44 C44 38 44 32 48 26 Z" fill="#fffbe6"/>
  <rect x="34" y="52" width="28" height="72" rx="4" fill="#f5ecd6" stroke="#1b1433" stroke-width="2.4"/>
  <path d="M38 54 C38 66 43 68 43 60 C43 69 49 71 49 62" fill="none" stroke="#e3d2ab" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M24 124 H72 L66 134 H30 Z" fill="#edc27f" stroke="#1b1433" stroke-width="2.4" stroke-linejoin="round"/>
  <rect x="44" y="134" width="8" height="10" fill="#c99a52" stroke="#1b1433" stroke-width="2"/>
  <rect x="28" y="144" width="40" height="7" rx="3" fill="#edc27f" stroke="#1b1433" stroke-width="2.2"/>
</svg>\n`,

  "shepherd-staff.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="164" viewBox="0 0 96 164">
  <path d="M44 152 L44 46 C44 22 76 22 76 44 C76 56 64 62 56 56" fill="none" stroke="#c89a64" stroke-width="7.5" stroke-linecap="round"/>
  <path d="M44 152 L44 46 C44 22 76 22 76 44 C76 56 64 62 56 56" fill="none" stroke="#f6dfb4" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
  <path d="M68 18 L70.5 25 L77.5 27.5 L70.5 30 L68 37 L65.5 30 L58.5 27.5 L65.5 25 Z" fill="#ffe68c"/>
</svg>\n`,

  "ancient-tree.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="156" viewBox="0 0 144 156">
  <g fill="#195240" stroke="#0d1720" stroke-width="2.4" stroke-linejoin="round">
    <circle cx="72" cy="46" r="28"/>
    <circle cx="46" cy="60" r="22"/>
    <circle cx="98" cy="60" r="22"/>
    <circle cx="72" cy="68" r="24" fill="#236b52"/>
  </g>
  <g stroke="#edc27f" stroke-width="1.4" opacity="0.72" fill="none" stroke-linecap="round">
    <path d="M56 38 Q72 30 88 38"/><path d="M42 58 Q58 52 72 60"/>
  </g>
  <path d="M64 78 L62 118 C52 126 36 130 22 138 M68 118 C64 130 56 138 48 148 M76 118 C80 130 88 138 96 148 M80 78 L82 118 C92 126 108 130 122 138" fill="none" stroke="#7d5836" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M64 78 H80 L83 122 H61 Z" fill="#6b472a" stroke="#15101e" stroke-width="2.2"/>
  <path d="M72 14 L74.5 20 L80.5 22 L74.5 24 L72 30 L69.5 24 L63.5 22 L69.5 20 Z" fill="#edc27f"/>
</svg>\n`,

  "bread-and-wine.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="124" viewBox="0 0 160 124">
  <path d="M18 86 C18 58 46 46 72 52 C92 56 100 72 98 92 C72 98 34 98 18 86 Z" fill="#c98e4b" stroke="#181020" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M36 60 C44 68 50 74 52 84 M54 55 C62 64 68 72 70 84 M72 56 C78 64 82 72 84 82" fill="none" stroke="#f5dfa8" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M104 34 H140 L135 66 C133 76 111 76 109 66 Z" fill="#5e1b2c" stroke="#edc27f" stroke-width="2.6" stroke-linejoin="round"/>
  <ellipse cx="122" cy="34" rx="18" ry="4.5" fill="#9c2942" stroke="#edc27f" stroke-width="2"/>
  <line x1="122" y1="74" x2="122" y2="100" stroke="#edc27f" stroke-width="4.5" stroke-linecap="round"/>
  <ellipse cx="122" cy="103" rx="16" ry="5" fill="#edc27f" stroke="#181020" stroke-width="2"/>
</svg>\n`,

  "cyber-singularity.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="148" height="148" viewBox="0 0 148 148">
  <circle cx="74" cy="74" r="60" fill="none" stroke="#64cf96" stroke-width="1.6" stroke-dasharray="4 5" opacity="0.72"/>
  <ellipse cx="74" cy="74" rx="58" ry="22" transform="rotate(-24 74 74)" fill="none" stroke="#edc27f" stroke-width="2" opacity="0.82"/>
  <ellipse cx="74" cy="74" rx="58" ry="22" transform="rotate(28 74 74)" fill="none" stroke="#8ef7ff" stroke-width="1.5" opacity="0.65"/>
  <polygon points="74,24 106,74 74,124 42,74" fill="#131c2e" stroke="#edc27f" stroke-width="2.6" stroke-linejoin="round"/>
  <line x1="74" y1="24" x2="74" y2="124" stroke="#64cf96" stroke-width="1.6" opacity="0.78"/>
  <line x1="42" y1="74" x2="106" y2="74" stroke="#8ef7ff" stroke-width="1.6" opacity="0.78"/>
  <circle cx="74" cy="74" r="6.5" fill="#edc27f"/>
</svg>\n`,

  "terminal-monolith.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="136" height="112" viewBox="0 0 136 112">
  <rect x="14" y="16" width="108" height="80" rx="6" fill="#0d1522" stroke="#edc27f" stroke-width="2.6"/>
  <line x1="14" y1="32" x2="122" y2="32" stroke="#64cf96" stroke-width="1.4" opacity="0.6"/>
  <path d="M28 50 L42 60 L28 70" fill="none" stroke="#64cf96" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="50" y1="70" x2="74" y2="70" stroke="#edc27f" stroke-width="3.6" stroke-linecap="round"/>
  <circle cx="104" cy="24" r="3" fill="#64cf96"/>
  <circle cx="92" cy="24" r="3" fill="#edc27f"/>
</svg>\n`,

  "circuit-compass.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140">
  <circle cx="70" cy="70" r="52" fill="#0f1826" fill-opacity="0.7" stroke="#edc27f" stroke-width="2.4"/>
  <circle cx="70" cy="70" r="38" fill="none" stroke="#64cf96" stroke-width="1.4" stroke-dasharray="3 4"/>
  <polygon points="70,18 80,70 70,122 60,70" fill="#edc27f" stroke="#111624" stroke-width="1.8"/>
  <polygon points="18,70 70,60 122,70 70,80" fill="#64cf96" stroke="#111624" stroke-width="1.8"/>
  <circle cx="70" cy="70" r="7" fill="#0d1522" stroke="#fff4d6" stroke-width="2"/>
  <circle cx="70" cy="12" r="3.5" fill="#8ef7ff"/><circle cx="128" cy="70" r="3.5" fill="#8ef7ff"/>
  <circle cx="70" cy="128" r="3.5" fill="#8ef7ff"/><circle cx="12" cy="70" r="3.5" fill="#8ef7ff"/>
</svg>\n`,
};

mkdirSync(STICKERS_DIR, { recursive: true });
for (const [name, svg] of Object.entries(STICKERS)) {
  writeFileSync(path.join(STICKERS_DIR, name), svg, "utf8");
}
console.log(`Generated ${Object.keys(STICKERS).length} original dreamcore/pixel/storybook stickers in ${STICKERS_DIR}`);

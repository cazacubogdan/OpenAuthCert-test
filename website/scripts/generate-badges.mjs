// Generates an embeddable status SVG for every registry badge into
// docs/public/badges/<vendor>/<application>/<version>.svg. The status is the
// *effective* status (certified flips to "expired" once expires_at passes), so
// the nightly site rebuild keeps embedded badges current.
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { effectiveStatus } from "@openauthcert/core";

const registryRoot = fileURLToPath(
  new URL("../../registry/badge-registry", import.meta.url),
);
const outRoot = fileURLToPath(new URL("../docs/public/badges", import.meta.url));

// Brand status palette (keep in sync with theme/custom.css).
const COLORS = {
  certified: "#10B981",
  expired: "#64748B",
  revoked: "#DC2626",
  pending: "#D97706",
  denied: "#DC2626",
};

function esc(s) {
  return String(s).replace(/[<>&"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c],
  );
}

/**
 * Render one status badge. `variant`:
 *   - "default": dark label panel — reads well on light vendor pages;
 *   - "white":   white label panel + hairline border — for dark vendor pages
 *                or anyone wanting a light badge. Served as `<version>-white.svg`.
 */
// Compact chip labels so any combination of certified capabilities fits.
const TYPE_SHORT = {
  "free-oidc-support": "O",
  "free-saml-support": "S",
  "free-ldap-support": "L",
  "free-sso-idp": "IdP",
  "multi-idp-ready": "M",
};
const TYPE_FULL = {
  "free-oidc-support": "OIDC",
  "free-saml-support": "SAML",
  "free-ldap-support": "LDAP",
  "free-sso-idp": "SSO IdP",
  "multi-idp-ready": "Multi-IdP",
};

// Per-glyph advance widths: the MAX of Verdana and the DejaVu Sans fallback
// (measured in Chromium), per style - b10 = bold 10px, n9 = 9px, n85 = 8.5px -
// so text fits whichever of the two fonts a viewer actually has.
const METRICS = {"b10":{"0":6.958,"1":6.958,"2":6.958,"3":6.958,"4":6.958,"5":6.958,"6":6.958,"7":6.958,"8":6.958,"9":6.958," ":3.481,"!":4.561,"\"":5.552,"#":8.379,"$":6.958,"%":10.02,"&":8.721,"'":3.062,"(":4.57,")":4.57,"*":5.229,"+":8.379,",":3.799,"-":4.15,".":3.799,"/":3.652,":":3.999,";":3.999,"<":8.379,"=":8.379,">":8.379,"?":5.801,"@":10,"A":7.739,"B":7.622,"C":7.339,"D":8.301,"E":6.831,"F":6.831,"G":8.208,"H":8.369,"I":3.892,"J":5,"K":7.778,"L":6.67,"M":9.951,"N":8.369,"O":8.501,"P":7.329,"Q":8.501,"R":7.7,"S":7.202,"T":6.821,"U":8.12,"V":7.739,"W":11.03,"X":7.71,"Y":7.241,"Z":7.251,"[":4.57,"\\":3.652,"]":4.57,"^":8.379,"_":5,"`":5,"a":6.748,"b":7.158,"c":5.928,"d":7.158,"e":6.782,"f":4.351,"g":7.158,"h":7.119,"i":3.428,"j":3.428,"k":6.65,"l":3.428,"m":10.42,"n":7.119,"o":6.87,"p":7.158,"q":7.158,"r":4.932,"s":5.952,"t":4.78,"u":7.119,"v":6.519,"w":9.238,"x":6.45,"y":6.519,"z":5.82,"{":7.119,"|":3.652,"}":7.119,"~":8.379,"…":10},"n9":{"0":5.726,"1":5.726,"2":5.726,"3":5.726,"4":5.726,"5":5.726,"6":5.726,"7":5.726,"8":5.726,"9":5.726," ":2.861,"!":3.608,"\"":4.14,"#":7.541,"$":5.726,"%":8.552,"&":7.018,"'":2.474,"(":3.511,")":3.511,"*":4.5,"+":7.541,",":2.861,"-":3.248,".":2.861,"/":3.032,":":3.032,";":3.032,"<":7.541,"=":7.541,">":7.541,"?":4.777,"@":9,"A":6.5,"B":6.174,"C":6.284,"D":6.93,"E":5.687,"F":5.177,"G":6.974,"H":6.768,"I":2.997,"J":3.502,"K":6.5,"L":5.498,"M":8.002,"N":6.732,"O":7.084,"P":5.427,"Q":7.084,"R":6.253,"S":5.713,"T":5.498,"U":6.587,"V":6.5,"W":8.899,"X":6.5,"Y":6.5,"Z":6.166,"[":3.511,"\\":3.032,"]":3.511,"^":7.541,"_":4.5,"`":4.5,"a":5.515,"b":5.713,"c":4.948,"d":5.713,"e":5.537,"f":3.168,"g":5.713,"h":5.704,"i":2.5,"j":2.5,"k":5.212,"l":2.5,"m":8.767,"n":5.704,"o":5.506,"p":5.713,"q":5.713,"r":3.7,"s":4.689,"t":3.529,"u":5.704,"v":5.326,"w":7.361,"x":5.326,"y":5.326,"z":4.724,"{":5.726,"|":3.032,"}":5.726,"~":7.541,"…":9},"n85":{"0":5.408,"1":5.408,"2":5.408,"3":5.408,"4":5.408,"5":5.408,"6":5.408,"7":5.408,"8":5.408,"9":5.408," ":2.702,"!":3.407,"\"":3.91,"#":7.122,"$":5.408,"%":8.077,"&":6.628,"'":2.337,"(":3.316,")":3.316,"*":4.25,"+":7.122,",":2.702,"-":3.067,".":2.702,"/":2.864,":":2.864,";":2.864,"<":7.122,"=":7.122,">":7.122,"?":4.511,"@":8.5,"A":6.138,"B":5.831,"C":5.935,"D":6.545,"E":5.371,"F":4.889,"G":6.587,"H":6.392,"I":2.831,"J":3.308,"K":6.138,"L":5.192,"M":7.558,"N":6.358,"O":6.69,"P":5.126,"Q":6.69,"R":5.906,"S":5.396,"T":5.192,"U":6.221,"V":6.138,"W":8.405,"X":6.138,"Y":6.138,"Z":5.823,"[":3.316,"\\":2.864,"]":3.316,"^":7.122,"_":4.25,"`":4.25,"a":5.209,"b":5.396,"c":4.673,"d":5.396,"e":5.229,"f":2.992,"g":5.396,"h":5.387,"i":2.362,"j":2.362,"k":4.922,"l":2.362,"m":8.28,"n":5.387,"o":5.2,"p":5.396,"q":5.396,"r":3.495,"s":4.428,"t":3.333,"u":5.387,"v":5.03,"w":6.952,"x":5.03,"y":5.03,"z":4.462,"{":5.408,"|":2.864,"}":5.408,"~":7.122,"…":8.5}};

function textWidth(text, key) {
  const table = METRICS[key];
  const fallback = table["M"];
  let w = 0;
  for (const ch of String(text)) w += table[ch] ?? fallback;
  // Summed per-glyph widths drift from real shaping on long runs
  // (kerning/hinting): pad 2% + 4px so nothing can ever clip.
  return w * 1.02 + 4;
}

/**
 * The adaptive two-row badge ("D-adaptiv", owner's design):
 *   row 1: seal · OpenAuthCert · [type chips, when the slug is long] · status
 *   row 2: the FULL vendor/application slug · [type chips, when it fits]
 * The badge computes both layouts and renders the narrower one — the slug is
 * never truncated and nothing is ever clipped (exact glyph metrics + safety
 * padding). A colored stripe + colored status word carry the lifecycle.
 */
function svg(status, variant = "default", types = [], slug = "") {
  const color = COLORS[status] ?? "#64748B";
  // The status WORD needs AA contrast at 10px; the stripe keeps the base hue.
  const WORD_COLORS = {
    white:  { certified: "#047857", expired: "#475569", revoked: "#B91C1C", pending: "#B45309", denied: "#B91C1C" },
    dark:   { certified: "#34D399", expired: "#94A3B8", revoked: "#F87171", pending: "#FBBF24", denied: "#F87171" },
  };
  const white = variant === "white";
  const wordColor = (white ? WORD_COLORS.white : WORD_COLORS.dark)[status] ?? (white ? "#475569" : "#94A3B8");
  const H = 36, MIN = 176;

  // Canonical fixed chip order (design review): absence stays legible —
  // a missing middle slot always means "no SAML".
  const ORDER = ["free-oidc-support", "free-saml-support", "free-ldap-support", "free-sso-idp", "multi-idp-ready"];
  const sorted = [...types].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const fullTypes = sorted.map((t) => TYPE_FULL[t] ?? t).join(", ");

  // A chip is {lab, accent}. The free-sso-idp chip is highlighted in brand
  // indigo because it certifies what the product IS (an identity provider),
  // while the plain letter chips certify which protocols it can consume.
  const chipItem = (t, full) => ({
    lab: full ? (TYPE_FULL[t] ?? t) : (TYPE_SHORT[t] ?? t),
    accent: t === "free-sso-idp",
  });
  const chipW = (it) => 10 + textWidth(it.lab, "n85");
  const chipsWidth = (items) => items.reduce((a, c) => a + chipW(c), 0) + items.length * 3;
  const brandW = textWidth("OpenAuthCert", "b10");
  const statusW = textWidth(status, "b10");
  const slugW = textWidth(slug, "n9");

  // Owner's chip scheme. Row 2 (the normal home, next to the slug):
  //   a single claim  -> its full name ("OIDC", "SAML", "LDAP", "SSO IdP", ...)
  //   several claims  -> one letter chip per claim, never collapsed: three
  //                      letters O S L always mean three protocol claims,
  //                      and "IdP" is reserved for the free-sso-idp type.
  // Row 1 (only when the slug is long): letter chips, whatever the count,
  // centered midway between the brand and the status word.
  const row2Items = sorted.map((t) => chipItem(t, sorted.length === 1));
  const topItems = sorted.map((t) => chipItem(t, false));
  function layoutWidth(labs, onTop) {
    const cw = labs.length ? chipsWidth(labs) : 0;
    if (onTop) {
      return Math.max(30 + brandW + 12 + cw + 12 + statusW + 8, 32 + slugW + 8);
    }
    return Math.max(30 + brandW + 14 + statusW + 8, 32 + slugW + (cw ? 14 + cw : 0) + 8);
  }
  const bottom = { labs: row2Items, onTop: false, w: layoutWidth(row2Items, false) };
  const top = { labs: topItems, onTop: true, w: layoutWidth(topItems, true) };
  // Compare RENDERED widths (after the minimum-width clamp). Row 2 is the
  // canonical home; chips move up to row 1 only when the slug is long enough
  // that doing so saves real width — not on a near-tie.
  const pick = Math.max(MIN, top.w) + 10 < Math.max(MIN, bottom.w) ? top : bottom;
  const W = Math.ceil(Math.max(MIN, pick.w)) + 4;

  const bg = white ? "#FFFFFF" : "#1E293B";
  const fg = white ? "#1E293B" : "#FFFFFF";
  const sub = white ? "#475569" : "#CBD5E1";
  const chipBg = white ? "#EEF2F7" : "#334155";
  const chipFg = white ? "#334155" : "#E2E8F0";
  const borderC = white ? "#CBD5E1" : "#334155";

  // White on #4F46E5 is 6.3:1 — AA even at chip size, in both variants.
  const chipColors = (it) => (it.accent ? ["#4F46E5", "#FFFFFF"] : [chipBg, chipFg]);
  function chip(it, cx, y) {
    const cw = chipW(it);
    const [cbg, cfg] = chipColors(it);
    return `<rect x="${cx.toFixed(1)}" y="${y}" width="${cw.toFixed(1)}" height="11" rx="3" fill="${cbg}"/>` +
      `<text x="${(cx + cw / 2).toFixed(1)}" y="${y + 9}" font-size="8.5" text-anchor="middle" fill="${cfg}">${esc(it.lab)}</text>`;
  }
  function chipsLTR(xLeft, y) {
    let out = "", cx = xLeft;
    for (const it of pick.labs) {
      out += chip(it, cx, y);
      cx += chipW(it) + 3;
    }
    return out;
  }
  function chipsRTL(xRight, y) {
    let out = "", cx = xRight;
    for (const it of [...pick.labs].reverse()) {
      cx -= chipW(it);
      out += chip(it, cx, y);
      cx -= 3;
    }
    return out;
  }
  // Row-1 chips float centered in the gap between the brand and the status
  // word (left/right anchoring either crowds the brand or reads as part of
  // the status). The exact block width has no trailing gap.
  let topChips = "";
  if (pick.onTop && pick.labs.length) {
    const blockW = pick.labs.reduce((a, c) => a + chipW(c), 0) + (pick.labs.length - 1) * 3;
    const left = 30 + brandW;
    const right = W - 8 - statusW;
    topChips = chipsLTR(left + (right - left - blockW) / 2, 5);
  }
  const botChips = !pick.onTop && pick.labs.length ? chipsRTL(W - 8, 20) : "";

  const uid = `${slug}-${variant}-${status}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" role="img" aria-label="OpenAuthCert ${esc(status)}: ${esc(slug)}">
  <title>OpenAuthCert ${esc(status)}: ${esc(slug)}${fullTypes ? ` (${esc(fullTypes)})` : ""}</title>
  <defs><linearGradient id="g-${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4F46E5"/><stop offset="1" stop-color="#0EA5E9"/></linearGradient></defs>
  <clipPath id="r-${uid}"><rect width="${W}" height="${H}" rx="7"/></clipPath>
  <g clip-path="url(#r-${uid})">
    <rect width="${W}" height="${H}" fill="${bg}"/>
    <rect width="4" height="${H}" fill="${color}"/>
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="7" fill="none" stroke="${borderC}"/>
  <g transform="translate(9,5) scale(0.17)">
    <path d="M 50.00 10.00 A 9.5 9.5 0 0 1 70.00 15.36 A 9.5 9.5 0 0 1 84.64 30.00 A 9.5 9.5 0 0 1 90.00 50.00 A 9.5 9.5 0 0 1 84.64 70.00 A 9.5 9.5 0 0 1 70.00 84.64 A 9.5 9.5 0 0 1 50.00 90.00 A 9.5 9.5 0 0 1 30.00 84.64 A 9.5 9.5 0 0 1 15.36 70.00 A 9.5 9.5 0 0 1 10.00 50.00 A 9.5 9.5 0 0 1 15.36 30.00 A 9.5 9.5 0 0 1 30.00 15.36 A 9.5 9.5 0 0 1 50.00 10.00 Z" fill="${status === "expired" ? "#94A3B8" : `url(#g-${uid})`}"/>
    ${status === "revoked" || status === "denied"
      ? `<path d="M36 36 L64 64 M64 36 L36 64" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`
      : `<path d="M38 52 L47 61 L64 40" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`}
  </g>
  <g font-family="Verdana,DejaVu Sans,Geneva,sans-serif">
    <text x="30" y="15" font-size="10" font-weight="bold" fill="${fg}">OpenAuthCert</text>
    ${topChips}
    <text x="${W - 8}" y="15" font-size="10" font-weight="bold" text-anchor="end" fill="${wordColor}">${esc(status)}</text>
    <text x="32" y="29" font-size="9" fill="${sub}">${esc(slug)}</text>
    ${botChips}
  </g>
</svg>
`;
}

function walk(dir, found = []) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const stat = lstatSync(full); // lstat: never follow symlinks out of the tree
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) walk(full, found);
    else if (name.endsWith(".json")) found.push(full);
  }
  return found;
}

const outBase = resolve(outRoot);
let count = 0;
for (const file of walk(registryRoot)) {
  const badge = JSON.parse(readFileSync(file, "utf8"));
  const status = effectiveStatus(badge);
  // Derive path segments from the trusted on-disk path, not badge fields.
  const parts = relative(registryRoot, file).split(sep);
  if (parts.length !== 3) continue;
  const [vendor, application, filename] = parts;
  const version = filename.replace(/\.json$/, "");
  const dir = resolve(outBase, vendor, application);
  if (dir !== outBase && !dir.startsWith(outBase + sep)) {
    throw new Error(`refusing to write outside ${outRoot}: ${relative(registryRoot, file)}`);
  }
  mkdirSync(dir, { recursive: true });
  const slug = `${vendor}/${application}`;
  writeFileSync(join(dir, `${version}.svg`), svg(status, "default", badge.badge_types, slug));
  writeFileSync(join(dir, `${version}-white.svg`), svg(status, "white", badge.badge_types, slug));
  count += 1;
}
// Per-type SAMPLE badges for the specification page: what a valid certified
// badge of each single type looks like, with a neutral placeholder slug.
const samplesDir = resolve(outBase, "samples");
mkdirSync(samplesDir, { recursive: true });
for (const type of Object.keys(TYPE_SHORT)) {
  writeFileSync(join(samplesDir, `${type}.svg`), svg("certified", "default", [type], "vendor/app"));
  writeFileSync(join(samplesDir, `${type}-white.svg`), svg("certified", "white", [type], "vendor/app"));
}
console.log(`generated ${count * 2} status badge SVG(s) + ${Object.keys(TYPE_SHORT).length * 2} type samples -> ${outRoot}`);

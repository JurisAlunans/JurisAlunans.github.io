// Exports Fruit Dungeon's own art for the website, from the game's
// repository: the characters, rooms and icons (SVG), the store
// screenshots (WebP), the icons of the page (favicon, share picture) and
// the fonts (WOFF2). See README.md, "The art".
//
//   cd _tools && npm install
//   node export_art.mjs ../../fruit-dungeon          # everything
//   node export_art.mjs ../../fruit-dungeon sprites  # or only some: sprites shots icons fonts
//
// A character's SVG in the game draws every pose at once (idle, winding
// up, attacking, hurt: groups marked data-pose), and the game moves its
// parts (data-motion: eyes that blink, leaves that sway). A browser knows
// neither, and would draw all the faces on top of each other. So each
// SVG is written again with its idle pose only, and its motions as CSS
// animations, which run even in an <img> (and stop for visitors who ask
// for reduced motion).

import fs from 'node:fs';
import path from 'node:path';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import sharp from 'sharp';
import subsetFont from 'subset-font';

const game = path.resolve(process.argv[2] ?? '../../fruit-dungeon');
const only = new Set(process.argv.slice(3));
const want = (step) => only.size === 0 || only.has(step);
const site = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = (...parts) => path.join(site, 'assets', ...parts);

if (!fs.existsSync(path.join(game, 'assets', 'sprites'))) {
  console.error(`No game repository at ${game} (give its path first).`);
  process.exit(1);
}

// ---------------------------------------------------------------- sprites

/// What a motion does, as in the game (lib/style/sprite_file.dart and
/// vector_sprite.dart): each kind's default speed and amount.
const motionDefaults = {
  sway: [4.0, 10.0],
  bob: [5.0, 2.0],
  pulse: [3.0, 0.04],
  flap: [30.0, 0.5],
  spin: [0.2, 0.0],
  rise: [0.5, 25.0],
  blink: [3.5, 0.9],
  wobble: [6.0, 0.06],
  twitch: [2.5, 12.0],
};

const round = (n) => Math.round(n * 1000) / 1000;

/// A number from 0 to 1 for [text], always the same: so two characters
/// side by side don't blink at the same moment.
function spread(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/// The game's SVG [text], for a browser: the idle pose only, the motions
/// as CSS animations, no comments and no data- attributes.
function forBrowser(text, name, { still = false, shadow = true } = {}) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = doc.documentElement;
  const offset = spread(name);
  const keyframes = new Map();

  const elements = [root];
  (function walk(node) {
    for (let child = node.firstChild; child; ) {
      const next = child.nextSibling;
      if (child.nodeType === 8) {
        node.removeChild(child); // a comment
      } else if (child.nodeType === 1) {
        const pose = child.getAttribute('data-pose');
        if (pose && !pose.split(/\s+/).includes('idle')) {
          node.removeChild(child); // another pose's face
        } else if (!shadow && child.getAttribute('data-shadow') === 'true') {
          node.removeChild(child);
        } else {
          elements.push(child);
          walk(child);
        }
      }
      child = next;
    }
  })(root);

  for (const element of elements) {
    const kind = element.getAttribute('data-motion')?.trim();
    if (kind && !still) animate(element, kind);
    for (const attribute of [...Array.from(element.attributes)]) {
      if (attribute.name.startsWith('data-')) {
        element.removeAttribute(attribute.name);
      }
    }
  }

  function animate(element, kind) {
    const [defaultSpeed, defaultAmount] = motionDefaults[kind] ?? [];
    if (defaultSpeed === undefined) throw new Error(`${name}: unknown motion ${kind}`);
    const number = (attribute, fallback) => {
      const value = element.getAttribute(attribute);
      return value === null ? fallback : Number(value);
    };
    const [px, py] = (element.getAttribute('data-pivot') ?? '0 0')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const speed = number('data-speed', defaultSpeed);
    const amount = number('data-amount', defaultAmount);
    const phase = number('data-phase', 0);

    // How long one run of its keyframes lasts, and how far in it starts.
    let duration;
    let start;
    let name = kind;
    switch (kind) {
      case 'sway':
      case 'bob':
      case 'pulse':
      case 'wobble': {
        // A wave: from one end to the other and back (alternate).
        const period = (2 * Math.PI) / speed;
        duration = period / 2;
        start = phase / speed + offset * period;
        break;
      }
      case 'flap': {
        const period = Math.PI / speed;
        duration = period / 2;
        start = phase / speed + offset * period;
        break;
      }
      case 'spin':
      case 'rise': {
        duration = speed > 0 ? 1 / speed : 0;
        start = (phase + offset) * duration;
        break;
      }
      case 'blink':
      case 'twitch': {
        // Still, then a moment shut (or a jerk) at the end of every few
        // seconds: the moment's share of the time depends on the speed.
        duration = speed;
        start = phase + offset * speed;
        const moment = kind === 'blink' ? 0.14 : 0.18;
        const from = round((1 - moment / speed) * 100);
        name = `${kind}-${String(speed).replace('.', '_')}`;
        keyframes.set(
          name,
          kind === 'blink'
            ? `0%,${from}%{transform:none}${round(from + 0.01)}%,100%{transform:scaleY(calc(1 - var(--a)))}`
            : `0%,${from}%{transform:none}${round((from + 100) / 2)}%{transform:rotate(calc(var(--a) * 1deg))}100%{transform:none}`,
        );
        break;
      }
    }
    if (!duration) return; // a spin with no speed: nothing moves

    const wrap = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
    wrap.setAttribute('class', `mv ${kind === 'blink' || kind === 'twitch' ? 'once' : kind}`);
    wrap.setAttribute(
      'style',
      `transform-origin:${round(px)}px ${round(py)}px;--a:${round(amount)};` +
        `animation-name:${name};animation-duration:${round(duration)}s;` +
        `animation-delay:${round(-start)}s`,
    );
    element.parentNode.replaceChild(wrap, element);
    wrap.appendChild(element);
    if (!keyframes.has(name)) keyframes.set(name, waves[kind]);
  }

  if (keyframes.size > 0) {
    const style = doc.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.appendChild(
      doc.createTextNode(
        '.mv{transform-box:view-box;animation-iteration-count:infinite;' +
          'animation-timing-function:ease-in-out;animation-direction:alternate}' +
          '.mv.once,.mv.spin,.mv.rise{animation-direction:normal;animation-timing-function:linear}' +
          [...keyframes].map(([k, v]) => `@keyframes ${k}{${v}}`).join('') +
          '@media (prefers-reduced-motion:reduce){.mv{animation:none!important}}',
      ),
    );
    root.insertBefore(style, root.firstChild);
  }

  return (
    new XMLSerializer()
      .serializeToString(doc)
      // Blank lines left where comments and other poses were.
      .replace(/\n\s*\n+/g, '\n')
      .trim() + '\n'
  );
}

/// The keyframes of each wave (see the game's _moved), between its two ends.
const waves = {
  sway: 'from{transform:rotate(calc(var(--a) * -1deg))}to{transform:rotate(calc(var(--a) * 1deg))}',
  bob: 'from{transform:translateY(calc(var(--a) * -1px))}to{transform:translateY(calc(var(--a) * 1px))}',
  pulse: 'from{transform:scale(calc(1 - var(--a)))}to{transform:scale(calc(1 + var(--a)))}',
  wobble:
    'from{transform:scale(calc(1 + var(--a)),calc(1 - var(--a)))}to{transform:scale(calc(1 - var(--a)),calc(1 + var(--a)))}',
  flap: 'from{transform:scaleY(calc(1 - var(--a)))}to{transform:scaleY(1)}',
  spin: 'from{transform:rotate(0deg)}to{transform:rotate(360deg)}',
  rise:
    '0%{transform:translateY(0) scale(0)}50%{transform:translateY(calc(var(--a) * -0.5px)) scale(1)}100%{transform:translateY(calc(var(--a) * -1px)) scale(0)}',
};

/// The folders of the game's sprites to export, and where they go.
const spriteFolders = [
  ['fruits', 'fruits'],
  ['allies', 'allies'],
  ['monsters', 'monsters'],
  ['looks', 'looks'],
  ['floors', 'rooms'],
  ['maps', 'maps'],
  ['icons/stops', 'icons'],
  ['icons/relics', 'icons'],
  ['icons/snacks', 'icons'],
  ['icons/signatures', 'icons'],
  ['icons/achievements', 'icons'],
];

function exportSprites() {
  let count = 0;
  const written = new Map();
  for (const [from, to] of spriteFolders) {
    const source = path.join(game, 'assets', 'sprites', from);
    const target = out('art', to);
    fs.mkdirSync(target, { recursive: true });
    for (const file of fs.readdirSync(source).filter((f) => f.endsWith('.svg')).sort()) {
      const name = path.basename(file, '.svg');
      // Several of the game's icon folders go into one: no two may share
      // a name.
      const key = `${to}/${file}`;
      if (written.has(key)) {
        throw new Error(`${from}/${file} and ${written.get(key)}/${file} would both be ${key}`);
      }
      written.set(key, from);
      const text = fs.readFileSync(path.join(source, file), 'utf8');
      fs.writeFileSync(path.join(target, file), forBrowser(text, `${to}/${name}`));
      count++;
    }
  }
  // The tab's icon: the apple, still, without its shadow.
  const apple = fs.readFileSync(path.join(game, 'assets/sprites/fruits/apple.svg'), 'utf8');
  fs.mkdirSync(out('img'), { recursive: true });
  fs.writeFileSync(out('img', 'favicon.svg'), forBrowser(apple, 'favicon', { still: true, shadow: false }));
  console.log(`sprites: ${count} SVGs, and the favicon`);
}

// ------------------------------------------------------------ screenshots

/// The store's screenshots without their captions (store/screenshots/raw,
/// 1920 × 910): each 1600 and 800 wide, as WebP.
async function exportShots() {
  const source = path.join(game, 'store', 'screenshots', 'raw');
  fs.mkdirSync(out('shots'), { recursive: true });
  const files = fs.readdirSync(source).filter((f) => f.endsWith('.png')).sort();
  for (const file of files) {
    const name = path.basename(file, '.png');
    for (const width of [1600, 800]) {
      await sharp(path.join(source, file))
        .resize({ width })
        .webp({ quality: 80, effort: 6 })
        .toFile(out('shots', `${name}-${width}.webp`));
    }
  }
  console.log(`screenshots: ${files.length}, in two sizes`);
}

// ------------------------------------------------------------------ icons

async function exportIcons() {
  fs.mkdirSync(out('img'), { recursive: true });
  const icon = path.join(game, 'store', 'icon-512.png');
  // The store's icon (the apple on the dungeon's dark), for phones'
  // home screens and the web app manifest.
  await sharp(icon).resize(180).png().toFile(out('img', 'apple-touch-icon.png'));
  await sharp(icon).resize(192).png().toFile(out('img', 'icon-192.png'));
  await sharp(icon).resize(512).png().toFile(out('img', 'icon-512.png'));
  // The tab's icon for browsers without SVG favicons: the apple alone.
  const favicon = out('img', 'favicon.svg');
  if (fs.existsSync(favicon)) {
    await sharp(favicon, { density: 300 }).resize(48, 48).png().toFile(out('img', 'favicon-48.png'));
  }
  // What a link to the site shows in a chat or a post: the store's
  // feature graphic.
  await sharp(path.join(game, 'store', 'feature-graphic.png'))
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(out('img', 'share.jpg'));
  console.log('icons: touch icons, favicon, share picture');
}

// ------------------------------------------------------------------ fonts

/// The game's fonts, Fredoka (titles) and Nunito (text). The game's own
/// files hold only the letters the game uses, without ā or Č (the
/// author's name), so these come whole from Google Fonts' repository
/// (both under the SIL Open Font License), cut down to Latin letters
/// (with Latvian's) and saved as WOFF2. One file per family: their
/// weights are a variable axis.
const fonts = [
  ['Nunito', 'https://github.com/google/fonts/raw/main/ofl/nunito/Nunito%5Bwght%5D.ttf', 'https://github.com/google/fonts/raw/main/ofl/nunito/OFL.txt', {}],
  // Fredoka's width stays the usual one: only its weight varies.
  ['Fredoka', 'https://github.com/google/fonts/raw/main/ofl/fredoka/Fredoka%5Bwdth,wght%5D.ttf', 'https://github.com/google/fonts/raw/main/ofl/fredoka/OFL.txt', { wdth: 100 }],
];

/// Basic Latin, Latin-1, Latin Extended-A (ā, č, ņ, š...), and the
/// punctuation of good typography (‘ ’ “ ” – — … • → €).
const letters = (() => {
  const ranges = [
    [0x20, 0x7e], [0xa0, 0x17f], [0x2010, 0x2027], [0x2030, 0x203a],
    [0x2190, 0x2193], [0x20ac, 0x20ac], [0x2122, 0x2122], [0x2212, 0x2212],
  ];
  let text = '';
  for (const [a, b] of ranges) for (let c = a; c <= b; c++) text += String.fromCodePoint(c);
  return text;
})();

async function exportFonts() {
  fs.mkdirSync(out('fonts'), { recursive: true });
  for (const [family, fontUrl, licenseUrl, pinned] of fonts) {
    const font = Buffer.from(await (await fetch(fontUrl)).arrayBuffer());
    const woff2 = await subsetFont(font, letters, { targetFormat: 'woff2', variationAxes: pinned });
    fs.writeFileSync(out('fonts', `${family}.woff2`), woff2);
    fs.writeFileSync(out('fonts', `OFL-${family}.txt`), await (await fetch(licenseUrl)).text());
    console.log(`fonts: ${family}, ${Math.round(woff2.length / 1024)} KB`);
  }
}

if (want('sprites')) exportSprites();
if (want('shots')) await exportShots();
if (want('icons')) await exportIcons();
if (want('fonts')) await exportFonts();

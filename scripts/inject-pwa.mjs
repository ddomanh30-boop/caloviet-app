import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '..');
const PWA_DIR = path.join(ROOT_DIR, 'pwa');
const DIST_DIR = path.join(ROOT_DIR, 'admin-server', 'app-dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

if (!fs.existsSync(INDEX_HTML)) {
  console.error(`[inject-pwa] Missing ${INDEX_HTML}. Run expo export first.`);
  process.exit(1);
}

// 1. Copy every file in pwa/ into admin-server/app-dist/
if (fs.existsSync(PWA_DIR)) {
  const entries = fs.readdirSync(PWA_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const src = path.join(PWA_DIR, entry.name);
    const dest = path.join(DIST_DIR, entry.name);
    fs.copyFileSync(src, dest);
    console.log(`[inject-pwa] Copied ${entry.name} -> admin-server/app-dist/${entry.name}`);
  }
}

// 2. Inject PWA / iOS standalone meta tags right after viewport meta (idempotent)
let html = fs.readFileSync(INDEX_HTML, 'utf8');
let changed = false;

if (html.includes('<html lang="en">')) {
  html = html.replace('<html lang="en">', '<html lang="vi">');
  changed = true;
}

if (!html.includes('apple-mobile-web-app-capable')) {
  const pwaTags = [
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
    '<meta name="apple-mobile-web-app-title" content="CaloViệt">',
    '<meta name="theme-color" content="#10B981">',
  ]
    .map((t) => `    ${t}`)
    .join('\n');

  const viewportRegex = /(<meta\s+name="viewport"[^>]*>)/i;
  if (viewportRegex.test(html)) {
    html = html.replace(viewportRegex, `$1\n${pwaTags}`);
  } else {
    html = html.replace('</head>', `${pwaTags}\n  </head>`);
  }
  changed = true;
  console.log('[inject-pwa] Injected PWA & iOS meta tags into admin-server/app-dist/index.html');
} else {
  console.log('[inject-pwa] PWA meta tags already present, skipping injection.');
}

if (changed) {
  fs.writeFileSync(INDEX_HTML, html, 'utf8');
}

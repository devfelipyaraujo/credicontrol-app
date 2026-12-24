import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const WEB_FILES = [
  'index.html',
  'style.css',
  'manifest.json',
  'sw.js',
  'js/storage.js',
  'js/cloud.js',
  'js/risk.js',
  'js/export.js',
  'js/ui-core.js',
  'js/screens-main.js',
  'js/screens-detail.js',
  'js/screens-extra.js',
  'js/app.js'
];

export const OPTIONAL_WEB_FILES = [
  { path: 'js/initial-data.js', fallback: 'window.CREDICONTROL_INITIAL_DATA = null;\n' }
];

export function extractLocalHtmlAssetRefs(htmlContent) {
  const refs = new Set();
  const attrRegex = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = attrRegex.exec(htmlContent)) !== null) {
    const raw = m[1].trim();
    if (!raw || raw.startsWith('#') || /^(?:https?:|data:|blob:|mailto:|tel:|javascript:)/i.test(raw)) {
      continue;
    }
    const clean = raw.split(/[?#]/)[0].replace(/^\.\//, '');
    if (clean) refs.add(clean);
  }
  return [...refs];
}

export function prepareWeb(rootDir = process.cwd(), webFiles = WEB_FILES) {
  const wwwDir = path.join(rootDir, 'www');
  fs.rmSync(wwwDir, { recursive: true, force: true });
  fs.mkdirSync(wwwDir, { recursive: true });

  const missing = [];
  for (const relFile of webFiles) {
    const src = path.join(rootDir, relFile);
    if (!fs.existsSync(src)) {
      missing.push(relFile);
      continue;
    }
    const dest = path.join(wwwDir, relFile);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }

  if (missing.length > 0) {
    throw new Error(`Build abortado: arquivos ausentes: ${missing.join(', ')}`);
  }

  for (const opt of OPTIONAL_WEB_FILES) {
    const src = path.join(rootDir, opt.path);
    const dest = path.join(wwwDir, opt.path);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
    } else {
      fs.writeFileSync(dest, opt.fallback, 'utf8');
    }
  }

  const iconsSrc = path.join(rootDir, 'icons');
  if (fs.existsSync(iconsSrc)) {
    fs.cpSync(iconsSrc, path.join(wwwDir, 'icons'), { recursive: true });
  }

  const indexHtmlPath = path.join(wwwDir, 'index.html');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const localRefs = extractLocalHtmlAssetRefs(html);
  const missingRefs = localRefs.filter((ref) => !fs.existsSync(path.join(wwwDir, ref)));
  if (missingRefs.length > 0) {
    throw new Error(`Build abortado: assets referenciados ausentes em www/: ${missingRefs.join(', ')}`);
  }

  return { wwwDir, copiedCount: webFiles.length + 1, verifiedRefs: localRefs.length };
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isCli) {
  try {
    const res = prepareWeb(process.cwd());
    console.log(`www/ preparado com ${res.copiedCount} entradas (${res.verifiedRefs} referências verificadas).`);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

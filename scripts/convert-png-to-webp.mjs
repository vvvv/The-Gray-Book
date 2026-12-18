#!/usr/bin/env node
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PRESERVE_PNG_PATHS = new Set([
  'images/vvvv_og.png',
  'images/og-cover.png',
  'images/favicon-48x48.png',
  'images/favicon-96x96.png',
  'images/apple-touch-icon.png',
]);

function parseArgs(argv) {
  let targetDir = '_site';
  let strict = process.env.CI === 'true';

  for (const arg of argv) {
    if (arg === '--strict') {
      strict = true;
    } else if (!arg.startsWith('-')) {
      targetDir = arg;
    }
  }

  return { targetDir: path.resolve(targetDir), strict };
}

const ENCODERS = [
  {
    name: 'cwebp',
    probeArgs: ['-version'],
    encodeArgs: (src, out) => ['-lossless', '-m', '6', '-quiet', src, '-o', out],
  },
  {
    name: 'magick',
    probeArgs: ['-version'],
    encodeArgs: (src, out) => [src, '-define', 'webp:lossless=true', '-define', 'webp:method=6', out],
  },
  {
    name: 'convert',
    skip: () => process.platform === 'win32',
    probeArgs: ['-version'],
    encodeArgs: (src, out) => [src, '-define', 'webp:lossless=true', '-define', 'webp:method=6', out],
  },
  {
    name: 'ffmpeg',
    probeArgs: ['-version'],
    encodeArgs: (src, out) => ['-y', '-loglevel', 'error', '-i', src, '-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6', out],
  },
];

async function detectEncoder() {
  for (const candidate of ENCODERS) {
    if (candidate.skip?.()) continue;
    try {
      await execFileAsync(candidate.name, candidate.probeArgs, { windowsHide: true });
      return candidate;
    } catch {
      // Try next encoder
    }
  }
  return null;
}

async function walkFiles(dir, predicate) {
  const results = [];
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkFiles(fullPath, predicate)));
    } else if (entry.isFile() && predicate(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

async function isAnimatedPng(filePath) {
  const buf = await fs.promises.readFile(filePath);
  return buf.includes(Buffer.from('acTL'));
}

async function runPool(items, concurrency, worker) {
  let nextIndex = 0;
  async function runWorker() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      await worker(items[idx]);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker());
  await Promise.all(workers);
}

function toPosixRelative(rootDir, targetPath) {
  return path.relative(rootDir, targetPath).split(path.sep).join('/');
}

function rewriteUrl(rawUrl, fileDir, siteDir, convertedExact, convertedLower) {
  if (!rawUrl || /^(?:https?:|data:|mailto:|javascript:|#|\/\/)/i.test(rawUrl)) {
    return rawUrl;
  }

  const suffixIdx = rawUrl.search(/[?#]/);
  const pathPart = suffixIdx === -1 ? rawUrl : rawUrl.slice(0, suffixIdx);
  const suffix = suffixIdx === -1 ? '' : rawUrl.slice(suffixIdx);

  if (!/\.png$/i.test(pathPart)) {
    return rawUrl;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathPart);
  } catch {
    decodedPath = pathPart;
  }

  let relPosix;
  if (decodedPath.startsWith('/')) {
    relPosix = path.posix.normalize(decodedPath).replace(/^\/+/, '');
  } else {
    const fileRelDirPosix = toPosixRelative(siteDir, fileDir);
    relPosix = fileRelDirPosix
      ? path.posix.join(fileRelDirPosix, decodedPath)
      : path.posix.normalize(decodedPath);
  }

  if (relPosix.startsWith('../') || relPosix === '..') {
    return rawUrl;
  }

  const convertedTarget = convertedExact.get(relPosix) ?? convertedLower.get(relPosix.toLowerCase());
  if (!convertedTarget) {
    return rawUrl;
  }

  return pathPart.replace(/\.png$/i, '.webp') + suffix;
}

function rewriteHtmlContent(html, fileDir, siteDir, convertedExact, convertedLower) {
  let count = 0;

  let updated = html.replace(
    /(\b(?:src|href|poster|content)\s*=\s*)(["'])([^"']*?\.png(?:[?#][^"']*)?)\2/gi,
    (match, prefix, quote, url) => {
      const nextUrl = rewriteUrl(url, fileDir, siteDir, convertedExact, convertedLower);
      if (nextUrl !== url) {
        count++;
        return `${prefix}${quote}${nextUrl}${quote}`;
      }
      return match;
    }
  );

  updated = updated.replace(
    /(\bsrcset\s*=\s*)(["'])([^"']*?\.png[^"']*)\2/gi,
    (match, prefix, quote, value) => {
      let localChanges = 0;
      const nextValue = value
        .split(',')
        .map((candidate) => {
          const m = candidate.match(/^(\s*)(\S+)([\s\S]*)$/);
          if (!m) return candidate;
          const nextUrl = rewriteUrl(m[2], fileDir, siteDir, convertedExact, convertedLower);
          if (nextUrl !== m[2]) {
            localChanges++;
            return `${m[1]}${nextUrl}${m[3]}`;
          }
          return candidate;
        })
        .join(',');

      if (localChanges > 0) {
        count += localChanges;
        return `${prefix}${quote}${nextValue}${quote}`;
      }
      return match;
    }
  );

  return { content: updated, replacements: count };
}

function rewriteCssContent(css, fileDir, siteDir, convertedExact, convertedLower) {
  let count = 0;
  const updated = css.replace(
    /url\(\s*(["']?)([^)"']*?\.png(?:[?#][^)"']*)?)\1\s*\)/gi,
    (match, quote, url) => {
      const nextUrl = rewriteUrl(url, fileDir, siteDir, convertedExact, convertedLower);
      if (nextUrl !== url) {
        count++;
        return `url(${quote}${nextUrl}${quote})`;
      }
      return match;
    }
  );
  return { content: updated, replacements: count };
}

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function main() {
  const { targetDir, strict } = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(targetDir)) {
    console.error(`[webp] Target directory not found: ${targetDir}`);
    process.exit(1);
  }

  const encoder = await detectEncoder();
  if (!encoder) {
    const msg =
      '[webp] No WebP encoder found (checked cwebp, magick, convert, ffmpeg). Install "webp" (cwebp), ImageMagick, or ffmpeg to enable PNG-to-WebP conversion.';
    if (strict) {
      console.error(msg);
      process.exit(1);
    }
    console.warn(`${msg} Skipping conversion.`);
    return;
  }

  const pngFiles = await walkFiles(targetDir, (name) => /\.png$/i.test(name));
  if (pngFiles.length === 0) {
    console.log(`[webp] (${encoder.name}) No PNG files found in ${targetDir}.`);
    return;
  }

  const convertedExact = new Map();
  const convertedLower = new Map();
  let convertedCount = 0;
  let keptCount = 0;
  let skippedCount = 0;
  let origBytes = 0;
  let newBytes = 0;

  const concurrency = Math.max(1, Math.min(os.cpus().length, 8));

  await runPool(pngFiles, concurrency, async (pngPath) => {
    const stat = await fs.promises.stat(pngPath);
    const relPng = toPosixRelative(targetDir, pngPath);

    if (PRESERVE_PNG_PATHS.has(relPng.toLowerCase())) {
      skippedCount++;
      origBytes += stat.size;
      newBytes += stat.size;
      return;
    }

    if (await isAnimatedPng(pngPath)) {
      skippedCount++;
      origBytes += stat.size;
      newBytes += stat.size;
      return;
    }

    const parsed = path.parse(pngPath);
    const webpPath = path.join(parsed.dir, `${parsed.name}.webp`);

    try {
      await execFileAsync(encoder.name, encoder.encodeArgs(pngPath, webpPath), { windowsHide: true });
      const webpStat = await fs.promises.stat(webpPath);

      if (webpStat.size < stat.size) {
        await fs.promises.unlink(pngPath);
        const relWebp = toPosixRelative(targetDir, webpPath);
        convertedExact.set(relPng, relWebp);
        convertedLower.set(relPng.toLowerCase(), relWebp);
        convertedCount++;
        origBytes += stat.size;
        newBytes += webpStat.size;
      } else {
        await fs.promises.unlink(webpPath).catch(() => {});
        keptCount++;
        origBytes += stat.size;
        newBytes += stat.size;
      }
    } catch (err) {
      await fs.promises.unlink(webpPath).catch(() => {});
      throw new Error(`Failed converting ${pngPath} with ${encoder.name}: ${err.message}`);
    }
  });

  const refFiles = await walkFiles(targetDir, (name) => /\.(?:html|css)$/i.test(name));
  let filesUpdated = 0;
  let refsUpdated = 0;

  if (convertedExact.size > 0) {
    await runPool(refFiles, concurrency, async (filePath) => {
      const content = await fs.promises.readFile(filePath, 'utf8');
      const fileDir = path.dirname(filePath);
      const result = /\.css$/i.test(filePath)
        ? rewriteCssContent(content, fileDir, targetDir, convertedExact, convertedLower)
        : rewriteHtmlContent(content, fileDir, targetDir, convertedExact, convertedLower);

      if (result.replacements > 0) {
        await fs.promises.writeFile(filePath, result.content, 'utf8');
        filesUpdated++;
        refsUpdated += result.replacements;
      }
    });
  }

  const savedBytes = origBytes - newBytes;
  const pct = origBytes > 0 ? ((savedBytes / origBytes) * 100).toFixed(1) : '0.0';
  console.log(
    `[webp] (${encoder.name}) Converted ${convertedCount}/${pngFiles.length} PNGs to WebP (kept ${keptCount}, skipped ${skippedCount} animated): ` +
      `${formatSize(origBytes)} -> ${formatSize(newBytes)} (saved ${formatSize(savedBytes)}, ${pct}%); ` +
      `updated ${refsUpdated} refs in ${filesUpdated} HTML/CSS files.`
  );
}

main().catch((err) => {
  console.error(`[webp] Error: ${err.message}`);
  process.exit(1);
});

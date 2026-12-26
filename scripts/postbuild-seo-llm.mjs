#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_BASE_URL = 'https://thegraybook.vvvv.org';

function parseArgs(argv) {
  let siteDir = '_site';
  let check = false;
  let checkOnly = false;
  let baseUrl = DEFAULT_BASE_URL;

  for (const arg of argv) {
    if (arg === '--check') {
      check = true;
    } else if (arg === '--check-only') {
      check = true;
      checkOnly = true;
    } else if (arg.startsWith('--base-url=')) {
      baseUrl = arg.slice('--base-url='.length);
    } else if (!arg.startsWith('-')) {
      siteDir = arg;
    }
  }

  return {
    siteDir: path.resolve(siteDir),
    check,
    checkOnly,
    baseUrl: baseUrl.replace(/\/+$/, ''),
  };
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function normalizeSiteRel(p) {
  return (p || '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'");
}

function stripTags(html) {
  return (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function loadGitLastModifiedMap(repoRoot) {
  const map = new Map();
  try {
    const out = execFileSync(
      'git',
      ['log', '--name-only', '--format=COMMIT:%cI'],
      { cwd: repoRoot, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, windowsHide: true }
    );
    let currentDate = '';
    for (const rawLine of out.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('COMMIT:')) {
        currentDate = line.slice('COMMIT:'.length).trim();
      } else if (currentDate) {
        const norm = normalizeSiteRel(line);
        if (!map.has(norm)) {
          map.set(norm, currentDate);
        }
      }
    }
  } catch {
    // Git history unavailable (e.g. shallow/untracked build); gracefully omit lastmod.
  }
  return map;
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  return raw ? JSON.parse(raw) : null;
}

function resolveTocHref(tocDirPosix, href) {
  if (!href || /^(?:https?:|mailto:|javascript:|#)/i.test(href)) return '';
  const clean = href.split('#')[0].split('?')[0];
  if (!clean) return '';
  const joined = tocDirPosix ? path.posix.join(tocDirPosix, clean) : path.posix.normalize(clean);
  if (joined.startsWith('../') || joined === '..') return '';
  return normalizeSiteRel(joined);
}

function loadTocData(siteDir) {
  const rootToc = readJsonIfExists(path.join(siteDir, 'toc.json'));
  const rootItems = rootToc?.items || [];

  const topNavItems = [];
  const subTocs = [];
  const breadcrumbMap = new Map();
  const tocLinkedHtmlSet = new Set();
  const brokenTocLinks = [];

  for (const item of rootItems) {
    const name = item.name || '';
    const href = resolveTocHref('', item.href || item.topicHref || '');
    const tocHref = resolveTocHref('', item.tocHref || '');
    const tocDir = tocHref ? path.posix.dirname(tocHref) : '';
    const sectionPrefix = tocDir && tocDir !== '.' ? `${tocDir}/` : '';
    if (name && href) {
      topNavItems.push({ name, href, sectionPrefix });
      if (fs.existsSync(path.join(siteDir, href))) {
        tocLinkedHtmlSet.add(href);
        if (!breadcrumbMap.has(href)) {
          breadcrumbMap.set(
            href,
            href === 'index.html'
              ? [{ name: 'Home', href: 'index.html' }]
              : [
                  { name: 'Home', href: 'index.html' },
                  { name, href },
                ]
          );
        }
      }
    }
    if (tocHref) {
      subTocs.push({
        sectionName: name,
        sectionHref: href,
        tocRelPath: tocHref.replace(/\.html$/i, '.json'),
      });
    }
  }

  const tocTrees = [];

  function walkItems(items, tocDirPosix, parentTrail, outList) {
    for (const item of items || []) {
      const name = (item.name || '').trim();
      const resolved = resolveTocHref(tocDirPosix, item.href || item.topicHref || '');
      const hasFile = resolved ? fs.existsSync(path.join(siteDir, resolved)) : false;

      if (resolved && !hasFile) {
        brokenTocLinks.push({ tocDir: tocDirPosix || '.', name, href: item.href || item.topicHref });
      }

      const entryHref = hasFile ? resolved : '';
      const nextTrail = [...parentTrail, { name, href: entryHref || null }];

      if (entryHref) {
        tocLinkedHtmlSet.add(entryHref);
        if (!breadcrumbMap.has(entryHref)) {
          breadcrumbMap.set(entryHref, nextTrail);
        }
      }

      const children = [];
      if (Array.isArray(item.items) && item.items.length > 0) {
        walkItems(item.items, tocDirPosix, nextTrail, children);
      }

      outList.push({
        name,
        href: entryHref,
        items: children,
      });
    }
  }

  for (const sub of subTocs) {
    const tocJson = readJsonIfExists(path.join(siteDir, sub.tocRelPath));
    if (!tocJson?.items) continue;
    const tocDir = path.posix.dirname(sub.tocRelPath);
    const tocDirPosix = tocDir === '.' ? '' : tocDir;
    const baseTrail = [
      { name: 'Home', href: 'index.html' },
      { name: sub.sectionName, href: sub.sectionHref || null },
    ];
    const treeItems = [];
    walkItems(tocJson.items, tocDirPosix, baseTrail, treeItems);
    tocTrees.push({
      sectionName: sub.sectionName,
      sectionHref: sub.sectionHref,
      tocRelPath: sub.tocRelPath,
      items: treeItems,
    });
  }

  return { topNavItems, tocTrees, breadcrumbMap, tocLinkedHtmlSet, brokenTocLinks };
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { fm: {}, fmRaw: '', body: raw };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) {
      fm[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return { fm, fmRaw: m[1], body: m[2] };
}

function extractHtmlAttr(html, regex) {
  const m = html.match(regex);
  return m ? decodeHtmlEntities(m[1]).trim() : '';
}

function extractArticleHeadings(articleHtml) {
  const headings = [];
  const re = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(articleHtml)) !== null) {
    const text = decodeHtmlEntities(stripTags(m[2]));
    if (text) {
      headings.push({ level: Number(m[1].slice(1)), text });
    }
  }
  return headings;
}

function rewriteRelativeLink(rawUrl, sourceRelDir, siteDir, baseUrl, mode) {
  if (!rawUrl || /^(?:https?:|data:|mailto:|javascript:|#|\/\/)/i.test(rawUrl)) {
    return rawUrl;
  }
  const suffixIdx = rawUrl.search(/[?#]/);
  const pathPart = suffixIdx === -1 ? rawUrl : rawUrl.slice(0, suffixIdx);
  const suffix = suffixIdx === -1 ? '' : rawUrl.slice(suffixIdx);
  if (!pathPart) return rawUrl;

  let decoded;
  try {
    decoded = decodeURIComponent(pathPart);
  } catch {
    decoded = pathPart;
  }

  let siteRel;
  if (decoded.startsWith('/')) {
    siteRel = normalizeSiteRel(path.posix.normalize(decoded));
  } else {
    siteRel = normalizeSiteRel(
      sourceRelDir ? path.posix.join(sourceRelDir, decoded) : path.posix.normalize(decoded)
    );
  }
  if (!siteRel || siteRel.startsWith('../') || siteRel === '..') {
    return rawUrl;
  }

  if (mode === 'image' && /\.png$/i.test(siteRel)) {
    const webpRel = siteRel.replace(/\.png$/i, '.webp');
    if (fs.existsSync(path.join(siteDir, webpRel))) {
      siteRel = webpRel;
    }
  }

  return `${baseUrl}/${siteRel}${suffix}`;
}

function transformMarkdownForLlm(rawMd, pageMeta, siteDir, baseUrl) {
  const { body } = parseFrontmatter(rawMd);
  const sourceDir = path.posix.dirname(pageMeta.sourceRel);
  const sourceDirPosix = sourceDir === '.' ? '' : sourceDir;

  // Split around fenced code blocks so code examples remain untouched
  const lines = body.split(/\r?\n/);
  const outLines = [];
  let inFence = false;

  for (let line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      outLines.push(line);
      continue;
    }
    if (!inFence) {
      // Normalize DocFX tab syntax: `# [Tab Name](#tab/tabid-1)` -> `### Tab Name`
      line = line.replace(/^#\s+\[([^\]]+)\]\(#tab\/[^)]+\)\s*$/, '### $1');

      // Rewrite Markdown links & images: ![alt](url) or [text](url)
      line = line.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)(\s+(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))?\)/g, (m, bang, text, url, titlePart) => {
        const title = titlePart || '';
        if (bang === '!') {
          const absImg = rewriteRelativeLink(url, sourceDirPosix, siteDir, baseUrl, 'image');
          return `![${text}](${absImg}${title})`;
        }
        const suffixIdx = url.search(/[?#]/);
        const targetPath = suffixIdx === -1 ? url : url.slice(0, suffixIdx);
        if (/\.md$/i.test(targetPath) || /\.(?:html?|png|jpe?g|webp|gif|svg|pdf)$/i.test(targetPath)) {
          const absUrl = rewriteRelativeLink(url, sourceDirPosix, siteDir, baseUrl, 'link');
          return `[${text}](${absUrl}${title})`;
        }
        return m;
      });
    }
    outLines.push(line);
  }

  const metaLines = [
    '<!--',
    `title: ${pageMeta.title}`,
    `url: ${pageMeta.canonicalUrl}`,
    `section: ${pageMeta.breadcrumbNames.join(' > ')}`,
  ];
  if (pageMeta.lastModified) {
    metaLines.push(`last_modified: ${pageMeta.lastModified}`);
  }
  if (pageMeta.deprecated) {
    metaLines.push('deprecated: true (applies to vvvv gamma < 7.x; see Packman for 8.x+)');
  }
  metaLines.push('-->', '');

  let cleanedBody = outLines.join('\n').replace(/^\s+/, '');
  if (!/^#\s+/m.test(cleanedBody) && pageMeta.title) {
    cleanedBody = `# ${pageMeta.title}\n\n${cleanedBody}`;
  }

  return `${metaLines.join('\n')}${cleanedBody.trimEnd()}\n`;
}

function getSvgDimensions(buf) {
  const head = buf.slice(0, 4096).toString('utf8');
  const vb = head.match(/\bviewBox\s*=\s*["']\s*[-+]?\d*\.?\d+[\s,]+[-+]?\d*\.?\d+[\s,]+(\d*\.?\d+)[\s,]+(\d*\.?\d+)\s*["']/i);
  if (vb) {
    const w = Math.round(Number(vb[1]));
    const h = Math.round(Number(vb[2]));
    if (w > 0 && h > 0) return { width: w, height: h };
  }
  const wM = head.match(/\bwidth\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i);
  const hM = head.match(/\bheight\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i);
  if (wM && hM) {
    const w = Math.round(Number(wM[1]));
    const h = Math.round(Number(hM[1]));
    if (w > 0 && h > 0) return { width: w, height: h };
  }
  return null;
}

function getImageDimensions(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const buf = fs.readFileSync(filePath);

  if (ext === '.svg') return getSvgDimensions(buf);

  // PNG
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }

  // GIF
  if (buf.length >= 10 && buf.slice(0, 3).toString('ascii') === 'GIF') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }

  // BMP
  if (buf.length >= 26 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return { width: Math.abs(buf.readInt32LE(18)), height: Math.abs(buf.readInt32LE(22)) };
  }

  // WebP
  if (buf.length >= 30 && buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') {
    const chunk = buf.slice(12, 16).toString('ascii');
    if (chunk === 'VP8X' && buf.length >= 30) {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width: w, height: h };
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }

  // JPEG
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 8 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      if (marker === 0xd8 || marker === 0xd9) {
        offset += 2;
        continue;
      }
      const segLen = buf.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
      }
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
  }

  return null;
}

function resolveLocalAssetPath(rawSrc, htmlRelPath, siteDir) {
  if (!rawSrc || /^(?:https?:|data:|\/\/)/i.test(rawSrc)) return null;
  const clean = rawSrc.split('#')[0].split('?')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    decoded = clean;
  }
  const htmlDir = path.posix.dirname(htmlRelPath);
  const relPosix = decoded.startsWith('/')
    ? normalizeSiteRel(path.posix.normalize(decoded))
    : normalizeSiteRel(htmlDir === '.' ? path.posix.normalize(decoded) : path.posix.join(htmlDir, decoded));
  if (!relPosix || relPosix.startsWith('../')) return null;
  const full = path.join(siteDir, relPosix);
  return fs.existsSync(full) ? full : null;
}

function addHtmlClass(attrs, className) {
  const m = attrs.match(/\bclass\s*=\s*(["'])([^"']*)\1/i);
  if (!m) return `${attrs} class="${className}"`;
  const classes = m[2].split(/\s+/).filter(Boolean);
  for (const c of className.split(/\s+/).filter(Boolean)) {
    if (!classes.includes(c)) classes.push(c);
  }
  return attrs.replace(m[0], `class="${classes.join(' ')}"`);
}

function enhanceArticleImages(html, htmlRelPath, siteDir, dimCache) {
  return html.replace(/(<article\b[^>]*>)([\s\S]*?)(<\/article>)/i, (full, openTag, body, closeTag) => {
    let imgIndex = 0;
    const updatedBody = body.replace(/<img\b([^>]*)>/gi, (imgTag, attrs) => {
      const idx = imgIndex++;
      let nextAttrs = attrs;
      const srcMatch = nextAttrs.match(/\bsrc\s*=\s*(["'])([^"']+)\1/i);
      const explicitHeightMatch = !/\bdata-intrinsic-size\b/i.test(nextAttrs)
        ? nextAttrs.match(/\bheight\s*=\s*(["'])(\d+)\1/i)
        : null;

      if (explicitHeightMatch) {
        const styleExtra = `max-height:${explicitHeightMatch[2]}px;height:auto;width:auto`;
        const styleMatch = nextAttrs.match(/\bstyle\s*=\s*(["'])([^"']*)\1/i);
        if (styleMatch) {
          const existing = styleMatch[2].replace(/;+\s*$/, '');
          nextAttrs = nextAttrs.replace(styleMatch[0], `style="${existing ? existing + ';' : ''}${styleExtra}"`);
        } else {
          nextAttrs += ` style="${styleExtra}"`;
        }
      }

      if (srcMatch) {
        const assetPath = resolveLocalAssetPath(srcMatch[2], htmlRelPath, siteDir);
        if (assetPath) {
          let dims = dimCache.get(assetPath);
          if (dims === undefined) {
            try {
              dims = getImageDimensions(assetPath);
            } catch {
              dims = null;
            }
            dimCache.set(assetPath, dims);
          }

          if (dims && dims.width > 0 && dims.height > 0) {
            const hasWidth = /\bwidth\s*=/i.test(nextAttrs);
            const hasHeight = /\bheight\s*=/i.test(nextAttrs);
            if (!hasWidth && !hasHeight) {
              nextAttrs += ` width="${dims.width}" height="${dims.height}" data-intrinsic-size="true"`;
            } else if (!hasWidth) {
              nextAttrs += ` width="${dims.width}"`;
            } else if (!hasHeight) {
              nextAttrs += ` height="${dims.height}" data-intrinsic-size="true"`;
            }
          }
        }
      }

      if (!/\bdecoding\s*=/i.test(nextAttrs)) {
        nextAttrs += ' decoding="async"';
      }
      if (idx > 0 && !/\bloading\s*=/i.test(nextAttrs)) {
        nextAttrs += ' loading="lazy"';
      }

      return `<img${nextAttrs}>`;
    });

    return `${openTag}${updatedBody}${closeTag}`;
  });
}

function enhanceArticleStaticClasses(html) {
  return html.replace(/(<article\b[^>]*>)([\s\S]*?)(<\/article>)/i, (_, openTag, body, closeTag) => {
    const preBlocks = [];
    let out = body.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, (pre) => {
      const token = `\x00PRE_BLOCK_${preBlocks.length}\x00`;
      preBlocks.push(pre);
      return token;
    });

    // Standalone image blocks (<p><img ...></p>) + optional immediately following caption
    out = out.replace(
      /<p\b([^>]*)>\s*(<img\b[^>]*>)\s*<\/p>(\s*(?:<center\b([^>]*)>([\s\S]*?)<\/center>|<p\b([^>]*)>\s*<em>([\s\S]*?)<\/em>\s*<\/p>))?/gi,
      (full, pAttrs, imgTag, captionWrap, centerAttrs, centerInner, emPAttrs, emInner) => {
        const titleMatch = imgTag.match(/\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const rawTitle = titleMatch ? (titleMatch[1] ?? titleMatch[2] ?? '') : '';
        const decodedTitle = decodeHtmlEntities(rawTitle).trim();
        const hasLegacyCenter = Boolean(captionWrap && centerInner !== undefined && !/<img\b/i.test(centerInner));
        const hasLegacyEm = Boolean(captionWrap && emInner !== undefined && !/<\/em>/i.test(emInner));

        if (decodedTitle && !hasLegacyCenter && !hasLegacyEm) {
          const cleanImg = imgTag.replace(/<img\b([^>]*)>/i, (_, ia) => {
            const withoutTitle = ia.replace(/\s*\btitle\s*=\s*(?:"[^"]*"|'[^']*')/i, '');
            return `<img${addHtmlClass(withoutTitle, 'img-standalone')}>`;
          });
          return `<figure class="img-figure">${cleanImg}<figcaption>${escapeHtml(decodedTitle)}</figcaption></figure>${captionWrap || ''}`;
        }

        const taggedImg = imgTag.replace(/<img\b([^>]*)>/i, (_, ia) => `<img${addHtmlClass(ia, 'img-standalone')}>`);
        let hasCaption = false;
        let nextCaption = captionWrap || '';

        if (captionWrap) {
          if (hasLegacyCenter) {
            hasCaption = true;
            nextCaption = captionWrap.replace(
              /<center\b([^>]*)>/i,
              (_, ca) => `<center${addHtmlClass(ca, 'img-caption')}>`
            );
          } else if (hasLegacyEm) {
            hasCaption = true;
            nextCaption = captionWrap.replace(
              /<p\b([^>]*)>/i,
              (_, pa) => `<p${addHtmlClass(pa, 'img-caption')}>`
            );
          }
        }

        const pCls = hasCaption ? 'img-block has-caption' : 'img-block';
        return `<p${addHtmlClass(pAttrs, pCls)}>${taggedImg}</p>${nextCaption}`;
      }
    );

    // Long inline code spans (> 40 chars) outside <pre>
    out = out.replace(/<code([^>]*)>([\s\S]*?)<\/code>/gi, (full, attrs, inner) => {
      const text = decodeHtmlEntities(inner.replace(/<[^>]+>/g, ''));
      if (text.length > 40) {
        return `<code${addHtmlClass(attrs, 'code-wrap')}>${inner}</code>`;
      }
      return full;
    });

    out = out.replace(/\x00PRE_BLOCK_(\d+)\x00/g, (_, idx) => preBlocks[Number(idx)]);
    return `${openTag}${out}${closeTag}`;
  });
}

function injectConditionalGdprVideo(html, htmlRel) {
  if (!/<iframe\b[^>]*(?:src|data-src)\s*=\s*["'][^"']*(?:youtube|vimeo)/i.test(html)) {
    return html;
  }
  const relPrefix = htmlRel.includes('/') ? '../'.repeat(htmlRel.split('/').length - 1) : '';
  let out = html.replace(/<\/head>/i, `      <link rel="stylesheet" href="${relPrefix}public/gdpr-video.css">\n  </head>`);
  out = out.replace(/<\/body>/i, `    <script defer src="${relPrefix}public/gdpr-video.js"></script>\n  </body>`);
  return out;
}

function minifyCss(css) {
  let out = '';
  let i = 0;
  const len = css.length;

  while (i < len) {
    const ch = css[i];

    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (css[j] === '\\') j += 2;
        else if (css[j] === quote) {
          j++;
          break;
        } else j++;
      }
      out += css.slice(i, j);
      i = j;
      continue;
    }

    if ((ch === 'u' || ch === 'U') && css.slice(i, i + 4).toLowerCase() === 'url(') {
      const close = css.indexOf(')', i + 4);
      if (close !== -1 && !/["']/.test(css.slice(i + 4, close))) {
        out += `url(${css.slice(i + 4, close).trim()})`;
        i = close + 1;
        continue;
      }
    }

    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < len && /\s/.test(css[j])) j++;
      const prev = out[out.length - 1] || '';
      const next = css[j] || '';
      const noSpaceBefore = '{};,)';
      const noSpaceAfter = '{};,(';
      if (!prev || !next || noSpaceAfter.includes(prev) || noSpaceBefore.includes(next) || prev === ':') {
        i = j;
        continue;
      }
      out += ' ';
      i = j;
      continue;
    }

    if (ch === ';') {
      let j = i + 1;
      while (j < len && /\s/.test(css[j])) j++;
      if (css[j] === '}') {
        i = j;
        continue;
      }
    }

    out += ch;
    i++;
  }

  return out;
}

function minifyCustomCssAssets(siteDir) {
  const publicDir = path.join(siteDir, 'public');
  for (const name of ['main.css', 'landing.css', 'slop.css']) {
    const p = path.join(publicDir, name);
    if (fs.existsSync(p)) {
      fs.writeFileSync(p, minifyCss(fs.readFileSync(p, 'utf8')), 'utf8');
    }
  }
}

function buildJsonLd(pageMeta, baseUrl) {
  const graph = [];
  if (pageMeta.htmlRel === 'index.html') {
    graph.push({
      '@type': 'Organization',
      '@id': `${baseUrl}/#organization`,
      name: 'vvvv',
      url: 'https://vvvv.org/',
    });
    graph.push({
      '@type': 'WebSite',
      '@id': `${baseUrl}/#website`,
      name: 'The Gray Book — vvvv gamma documentation',
      url: `${baseUrl}/`,
      description: pageMeta.description,
      inLanguage: 'en',
      publisher: { '@id': `${baseUrl}/#organization` },
    });
  } else {
    const article = {
      '@type': 'TechArticle',
      headline: pageMeta.title,
      description: pageMeta.description,
      url: pageMeta.canonicalUrl,
      inLanguage: 'en',
      isPartOf: {
        '@type': 'WebSite',
        name: 'The Gray Book — vvvv gamma documentation',
        url: `${baseUrl}/`,
      },
      publisher: {
        '@type': 'Organization',
        name: 'vvvv',
        url: 'https://vvvv.org/',
      },
    };
    if (pageMeta.lastModified) {
      article.dateModified = pageMeta.lastModified;
    }
    graph.push(article);

    const rawCrumbs = pageMeta.breadcrumb.filter(
      (entry, idx, arr) => Boolean(entry.href) || idx === arr.length - 1
    );
    const jsonLdCrumbs = [];
    for (const entry of rawCrumbs) {
      const prev = jsonLdCrumbs[jsonLdCrumbs.length - 1];
      if (prev?.href && entry.href && prev.href === entry.href) continue;
      jsonLdCrumbs.push(entry);
    }

    if (jsonLdCrumbs.length >= 2) {
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: jsonLdCrumbs.map((entry, i) => {
          const item = {
            '@type': 'ListItem',
            position: i + 1,
            name: entry.name,
          };
          if (entry.href) {
            item.item = entry.href === 'index.html' ? `${baseUrl}/` : `${baseUrl}/${entry.href}`;
          } else if (i === jsonLdCrumbs.length - 1 && pageMeta.canonicalUrl) {
            item.item = pageMeta.canonicalUrl;
          }
          return item;
        }),
      });
    }
  }

  const payload = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/<\//g, '<\\/');
  return `<script type="application/ld+json" data-seo-jsonld="true">${payload}</script>`;
}

function relativeHref(fromHtmlRel, targetHtmlRel) {
  const fromDir = path.posix.dirname(fromHtmlRel);
  const rel = fromDir === '.' ? targetHtmlRel : path.posix.relative(fromDir, targetHtmlRel);
  return rel || path.posix.basename(targetHtmlRel);
}

function injectStaticFallbacks(html, pageMeta, topNavItems) {
  let out = html;

  // 1. Pre-rendered static navigation inside #navbar (eliminates blink before toc.json loads; also works without JS)
  if (topNavItems.length > 0) {
    const linksHtml = topNavItems
      .map((item) => {
        const href = escapeHtml(relativeHref(pageMeta.htmlRel, item.href));
        const isActive =
          item.href === pageMeta.htmlRel ||
          (item.sectionPrefix && pageMeta.htmlRel.startsWith(item.sectionPrefix));
        const cls = isActive ? 'nav-link active' : 'nav-link';
        const current = isActive ? ' aria-current="page"' : '';
        return `<li class="nav-item"><a class="${cls}"${current} href="${href}">${escapeHtml(item.name)}</a></li>`;
      })
      .join('');
    const staticNavHtml =
      `<ul class="navbar-nav" data-static-nav="true">${linksHtml}</ul>` +
      `<form class="icons" data-static-nav="true"><div class="dropdown">` +
      `<a title="Change theme" class="btn border-0 dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">` +
      `<i class="bi bi-circle-half"></i> </a></div></form>`;
    out = out.replace(/<noscript class="static-nav">[\s\S]*?<\/noscript>/gi, '');
    out = out.replace(
      /<div id="navbar">(?:<ul class="navbar-nav" data-static-nav="true">[\s\S]*?<\/form>)?<\/div>/i,
      `<div id="navbar">${staticNavHtml}</div>`
    );
  }

  // 2. Static breadcrumb inside #customBreadcrumb (matches runtime trail: omit leading Home + dedupe consecutive hrefs)
  if (pageMeta.breadcrumb.length > 0) {
    const rawTrail =
      pageMeta.breadcrumb.length > 1 && pageMeta.breadcrumb[0].href === 'index.html'
        ? pageMeta.breadcrumb.slice(1)
        : pageMeta.breadcrumb;
    const visibleTrail = [];
    for (const entry of rawTrail) {
      const prev = visibleTrail[visibleTrail.length - 1];
      if (prev?.href && entry.href && prev.href === entry.href) continue;
      visibleTrail.push(entry);
    }

    const itemsHtml = visibleTrail
      .map((entry) => {
        if (entry.href) {
          const href = escapeHtml(relativeHref(pageMeta.htmlRel, entry.href));
          return `<li class="breadcrumb-item"><a href="${href}">${escapeHtml(entry.name)}</a></li>`;
        }
        return `<li class="breadcrumb-item"><span>${escapeHtml(entry.name)}</span></li>`;
      })
      .join('');
    const breadcrumbOl = `<ol class="breadcrumb">${itemsHtml}</ol>`;
    out = out.replace(
      /<nav id="customBreadcrumb" aria-label="Breadcrumb">[\s\S]*?<\/nav>/i,
      `<nav id="customBreadcrumb" aria-label="Breadcrumb">${breadcrumbOl}</nav>`
    );
  }

  return out;
}

function injectJsonLd(html, jsonLdScript) {
  let out = html.replace(/\s*<script[^>]*data-seo-jsonld="true"[^>]*>[\s\S]*?<\/script>/gi, '');
  return out.replace(/<\/head>/i, `    ${jsonLdScript}\n  </head>`);
}

function generateSitemap(pages) {
  const urls = pages
    .filter((p) => !p.noindex && !p.isUnlinkedStub)
    .map((p) => {
      const lastmod = p.lastModified ? `\n    <lastmod>${escapeXml(p.lastModified)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeXml(p.canonicalUrl)}</loc>${lastmod}\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function generateRobots(baseUrl) {
  return [
    'User-agent: *',
    'Allow: /',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: ChatGPT-User',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: Claude-User',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
}

function collectTreePages(items, pageByHtml, outList) {
  for (const item of items) {
    if (item.href && pageByHtml.has(item.href)) {
      const p = pageByHtml.get(item.href);
      if (!outList.includes(p)) {
        outList.push(p);
      }
    }
    if (item.items?.length) {
      collectTreePages(item.items, pageByHtml, outList);
    }
  }
}

function generateLlmsTxt(tocTrees, pageByHtml, pages, baseUrl) {
  const lines = [
    '# The Gray Book - vvvv gamma Documentation',
    '',
    '> Official documentation for vvvv gamma (currently targeting vvvv gamma 8.x) and the VL visual live-programming language for .NET, covering the development environment, core language concepts, libraries (Stride 3D, Skia 2D, Reactive, IO), C#/.NET extensibility, and best practices.',
    '',
    '## Machine-Readable Endpoints',
    '',
    `- [Full Core Documentation Corpus (llms-full.txt)](${baseUrl}/llms-full.txt): Complete active documentation concatenated in TOC order for single-context LLM ingestion.`,
    `- [Reference Manual Bundle (llms-reference.txt)](${baseUrl}/llms-reference.txt): Getting Started, Development Environment, VL Language, Libraries, Extending, and Best Practice.`,
    `- [3D Graphics & Stride Bundle (llms-3d.txt)](${baseUrl}/llms-3d.txt): Rendering, shaders, TextureFX, models, projection mapping, VR, and GPU debugging.`,
    `- [Extending vvvv Bundle (llms-extending.txt)](${baseUrl}/llms-extending.txt): Writing C# nodes, forwarding .NET libraries, custom regions, node factories, and publishing packs.`,
    `- [Documentation Catalog JSON (docs-index.json)](${baseUrl}/docs-index.json): Structured page index with titles, descriptions, headings, breadcrumbs, and Markdown URLs.`,
    `- [Agentic Resource Discovery Manifest (ard.json)](${baseUrl}/ard.json): ARD catalog of machine-readable agent skills and resources for The Gray Book.`,
    `- [Agent Skills Index (agent-skills/index.json)](${baseUrl}/agent-skills/index.json): Discoverable Agent Skill for querying The Gray Book documentation and using vvvv-cli.`,
    `- [vvvv CLI (vvvv-cli)](https://vvvv.org/cli/): Official command-line tool for working with vvvv gamma patches on Windows (\`irm https://vvvv.org/cli/install.ps1 | iex\`).`,
    `- [Home Page](${baseUrl}/index.md): Overview, courses, video tutorials, community examples, and documentation entry points.`,
    '',
  ];

  const includedInMain = new Set(['index.html']);
  const optionalPages = [];

  for (const tree of tocTrees) {
    const treePages = [];
    collectTreePages(tree.items, pageByHtml, treePages);
    const isChangelog = tree.tocRelPath.startsWith('changelog/');

    if (isChangelog) {
      const activeChangelog = [];
      for (const p of treePages) {
        if (p.htmlRel === 'changelog/8.x.html' || p.htmlRel === 'changelog/nuget-compatibility-chart.html') {
          activeChangelog.push(p);
        } else {
          optionalPages.push(p);
        }
      }
      if (activeChangelog.length > 0) {
        lines.push(`## ${tree.sectionName}`, '');
        for (const p of activeChangelog) {
          includedInMain.add(p.htmlRel);
          lines.push(`- [${p.shortTitle}](${p.markdownUrl}): ${p.description}`);
        }
        lines.push('');
      }
      continue;
    }

    lines.push(`## ${tree.sectionName}`, '');
    for (const p of treePages) {
      if (p.deprecated || p.isUnlinkedStub) {
        optionalPages.push(p);
        continue;
      }
      includedInMain.add(p.htmlRel);
      lines.push(`- [${p.shortTitle}](${p.markdownUrl}): ${p.description}`);
    }
    lines.push('');
  }

  for (const p of pages) {
    if (!includedInMain.has(p.htmlRel) && !optionalPages.includes(p) && !p.isUnlinkedStub) {
      optionalPages.push(p);
    }
  }

  if (optionalPages.length > 0) {
    lines.push('## Optional', '');
    for (const p of optionalPages) {
      const suffix = p.deprecated ? ' [Legacy < 7.x]' : '';
      lines.push(`- [${p.shortTitle}${suffix}](${p.markdownUrl}): ${p.description}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function generateGrayBookSkillMd(baseUrl) {
  return [
    '---',
    'name: the-gray-book',
    'description: Query official vvvv gamma and VL documentation (The Gray Book) via Markdown endpoints and work with vvvv patches using vvvv-cli. Use when answering vvvv gamma, VL, Stride 3D, Skia 2D, Packman, or C# extension questions, or when automating vvvv patches from the command line.',
    'metadata:',
    '  author: vvvv',
    '  version: "1.0.0"',
    `  homepage: ${baseUrl}/`,
    '---',
    '',
    '# The Gray Book - vvvv gamma Documentation & CLI',
    '',
    '## Finding documentation',
    '',
    'Use the machine-readable Markdown and JSON endpoints instead of scraping HTML:',
    '',
    `- Index: \`${baseUrl}/llms.txt\` - structured overview with links to active vvvv gamma 8.x docs.`,
    `- Structured catalog: \`${baseUrl}/docs-index.json\` - page titles, descriptions, headings, breadcrumbs, and Markdown URLs.`,
    `- Per-page Markdown: append \`.md\` in place of \`.html\` on any documentation URL (also advertised via \`<link rel="alternate" type="text/markdown">\`).`,
    `- Focused bundles:`,
    `  - \`${baseUrl}/llms-reference.txt\` - Getting Started, Development Environment, VL Language, Libraries, Extending, and Best Practice.`,
    `  - \`${baseUrl}/llms-3d.txt\` - Stride 3D rendering, shaders, TextureFX, models, projection mapping, VR, and GPU debugging.`,
    `  - \`${baseUrl}/llms-extending.txt\` - Writing C# nodes, forwarding .NET libraries, custom regions, node factories, and publishing packs.`,
    `  - \`${baseUrl}/llms-full.txt\` - Complete active documentation corpus in TOC order.`,
    '',
    '## Working with vvvv patches from the CLI (`vvvv-cli`)',
    '',
    'The official command-line tool for working with vvvv gamma patches on Windows (x64 / arm64) is `vvvv-cli` (https://vvvv.org/cli/).',
    '',
    'Install via Windows PowerShell:',
    '',
    '```powershell',
    'irm https://vvvv.org/cli/install.ps1 | iex',
    '```',
    '',
    'Refer to https://vvvv.org/cli/ and the `vvvv-cli` help output (`vvvv-cli --help`) for available commands and options.',
    '',
  ].join('\n');
}

function generateAgentSkillsIndex(baseUrl, skillMd, skillRelPath) {
  const sha256 = crypto.createHash('sha256').update(skillMd, 'utf8').digest('hex');
  const index = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: 'the-gray-book',
        type: 'skill-md',
        description: 'Query official vvvv gamma and VL documentation (The Gray Book) via Markdown endpoints and work with vvvv patches using vvvv-cli.',
        url: `${baseUrl}/${skillRelPath}`,
        digest: `sha256:${sha256}`,
      },
    ],
  };
  return JSON.stringify(index, null, 2) + '\n';
}

function generateArdManifest(baseUrl, skillsIndexRelPath) {
  const publisher = new URL(baseUrl).hostname;
  const manifest = {
    entries: [
      {
        identifier: `urn:air:${publisher}:skill:the-gray-book`,
        displayName: 'The Gray Book - vvvv gamma Documentation & CLI Skill',
        type: 'application/agent-skills+json',
        url: `${baseUrl}/${skillsIndexRelPath}`,
        description: 'Agent skill for navigating the official vvvv gamma and VL documentation (The Gray Book) via Markdown endpoints and working with vvvv patches using vvvv-cli (https://vvvv.org/cli/).',
        representativeQueries: [
          'How do I create a custom C# node or forward a .NET library in vvvv gamma?',
          'How do regions, process nodes, and pads work in VL?',
          'How do I render 3D scenes, materials, and shaders with Stride in vvvv gamma?',
          'How do I install and use vvvv-cli to work with vvvv patches from the command line?',
        ],
      },
    ],
  };
  return JSON.stringify(manifest, null, 2) + '\n';
}

function generateBundleText(title, intro, selectedPages, mdContentsMap) {
  const sections = [`# ${title}\n\n> ${intro}\n`];
  for (const p of selectedPages) {
    const md = mdContentsMap.get(p.htmlRel);
    if (!md) continue;
    sections.push(`\n---\n\n<!-- PAGE: ${p.canonicalUrl} -->\n\n${md.trim()}\n`);
  }
  return sections.join('\n');
}

function buildPostBuildArtifacts(siteDir, baseUrl) {
  const repoRoot = path.dirname(siteDir);
  const manifest = readJsonIfExists(path.join(siteDir, 'manifest.json'));
  if (!manifest || !Array.isArray(manifest.files)) {
    throw new Error(`Invalid or missing manifest.json in ${siteDir}`);
  }

  const tocData = loadTocData(siteDir);
  const gitLastMod = loadGitLastModifiedMap(repoRoot);
  const dimCache = new Map();
  const pages = [];
  const pageByHtml = new Map();
  const mdContentsMap = new Map();

  for (const entry of manifest.files) {
    if (entry.type !== 'Conceptual') continue;
    const htmlRel = normalizeSiteRel(entry.output?.['.html']?.relative_path);
    const sourceRel = normalizeSiteRel(entry.source_relative_path);
    if (!htmlRel || !sourceRel) continue;

    const htmlPath = path.join(siteDir, htmlRel);
    const srcPath = path.join(repoRoot, sourceRel);
    if (!fs.existsSync(htmlPath) || !fs.existsSync(srcPath)) continue;

    const html = fs.readFileSync(htmlPath, 'utf8');
    const rawMd = fs.readFileSync(srcPath, 'utf8');
    const { fm, body } = parseFrontmatter(rawMd);

    const fullTitle = extractHtmlAttr(html, /<title>([\s\S]*?)<\/title>/i);
    const shortTitle = fullTitle.replace(/\s*\|\s*(?:vvvv gamma documentation|The Gray Book)\s*$/i, '').trim() || fullTitle;
    const description = extractHtmlAttr(html, /<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
    const canonicalUrl = extractHtmlAttr(html, /<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']/i)
      || (htmlRel === 'index.html' ? `${baseUrl}/` : `${baseUrl}/${htmlRel}`);
    const markdownRel = htmlRel.replace(/\.html$/i, '.md');
    const markdownUrl = `${baseUrl}/${markdownRel}`;
    const noindex = /<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);
    const deprecated = fm.deprecated === 'true' || /vvvv gamma\s*<\s*7\.x\s*only/i.test(body);

    const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    const articleHtml = articleMatch ? articleMatch[1] : '';
    const headings = extractArticleHeadings(articleHtml);
    const h1 = headings.find((h) => h.level === 1)?.text || '';
    const words = (body.replace(/```[\s\S]*?```/g, ' ').match(/\b\w+\b/g) || []).length;
    const inToc = tocData.tocLinkedHtmlSet.has(htmlRel) || htmlRel === 'index.html';
    const isUnlinkedStub = !inToc && words < 20;

    const breadcrumb = tocData.breadcrumbMap.get(htmlRel)
      || (htmlRel === 'index.html'
        ? [{ name: 'Home', href: 'index.html' }]
        : [
            { name: 'Home', href: 'index.html' },
            { name: shortTitle, href: htmlRel },
          ]);

    const pageMeta = {
      sourceRel,
      htmlRel,
      markdownRel,
      canonicalUrl,
      markdownUrl,
      title: fullTitle,
      shortTitle,
      description,
      h1,
      headings,
      wordCount: words,
      deprecated,
      noindex,
      inToc,
      isUnlinkedStub,
      lastModified: gitLastMod.get(sourceRel) || '',
      breadcrumb,
      breadcrumbNames: breadcrumb.map((b) => b.name),
      section: breadcrumb[1]?.name || (htmlRel === 'index.html' ? 'Home' : 'Documentation'),
    };

    // 1. Write per-page clean .md mirror
    const mdContent = transformMarkdownForLlm(rawMd, pageMeta, siteDir, baseUrl);
    const mdOutPath = path.join(siteDir, markdownRel);
    fs.mkdirSync(path.dirname(mdOutPath), { recursive: true });
    fs.writeFileSync(mdOutPath, mdContent, 'utf8');
    mdContentsMap.set(htmlRel, mdContent);

    // 2. Enhance HTML (JSON-LD, static nav/breadcrumb fallbacks, image dims + static classes, conditional video)
    let updatedHtml = enhanceArticleImages(html, htmlRel, siteDir, dimCache);
    updatedHtml = enhanceArticleStaticClasses(updatedHtml);
    updatedHtml = injectConditionalGdprVideo(updatedHtml, htmlRel);
    updatedHtml = injectStaticFallbacks(updatedHtml, pageMeta, tocData.topNavItems);
    updatedHtml = injectJsonLd(updatedHtml, buildJsonLd(pageMeta, baseUrl));
    fs.writeFileSync(htmlPath, updatedHtml, 'utf8');

    pages.push(pageMeta);
    pageByHtml.set(htmlRel, pageMeta);
  }

  // Write sitemap.xml & robots.txt
  fs.writeFileSync(path.join(siteDir, 'sitemap.xml'), generateSitemap(pages), 'utf8');
  fs.writeFileSync(path.join(siteDir, 'robots.txt'), generateRobots(baseUrl), 'utf8');

  // Write llms.txt
  fs.writeFileSync(path.join(siteDir, 'llms.txt'), generateLlmsTxt(tocData.tocTrees, pageByHtml, pages, baseUrl), 'utf8');

  // Ordered TOC lists for bundles
  const orderedCorePages = [];
  if (pageByHtml.has('index.html')) orderedCorePages.push(pageByHtml.get('index.html'));
  for (const tree of tocData.tocTrees) {
    const list = [];
    collectTreePages(tree.items, pageByHtml, list);
    for (const p of list) {
      if (p.deprecated || p.isUnlinkedStub) continue;
      if (tree.tocRelPath.startsWith('changelog/') &&
          p.htmlRel !== 'changelog/8.x.html' &&
          p.htmlRel !== 'changelog/nuget-compatibility-chart.html') {
        continue;
      }
      if (!orderedCorePages.includes(p)) orderedCorePages.push(p);
    }
  }

  fs.writeFileSync(
    path.join(siteDir, 'llms-full.txt'),
    generateBundleText(
      'The Gray Book - Full Active Documentation',
      'Concatenated active vvvv gamma 8.x documentation (Home, Reference, Explanations, Roadmap, and 8.x Changelog).',
      orderedCorePages,
      mdContentsMap
    ),
    'utf8'
  );

  const refPages = orderedCorePages.filter((p) => p.htmlRel.startsWith('reference/') && !p.deprecated);
  const extendingPages = refPages.filter((p) => p.htmlRel.startsWith('reference/extending/'));
  const graphics3dPages = refPages.filter(
    (p) => p.htmlRel.startsWith('reference/libraries/3d/') || p.htmlRel === 'reference/libraries/graphics-3d.html'
  );

  fs.writeFileSync(
    path.join(siteDir, 'llms-reference.txt'),
    generateBundleText(
      'The Gray Book - Reference Manual',
      'Getting Started, Development Environment, VL Language, Libraries, Extending vvvv, and Best Practice.',
      refPages,
      mdContentsMap
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(siteDir, 'llms-extending.txt'),
    generateBundleText(
      'The Gray Book - Extending vvvv',
      'Writing C# nodes, forwarding .NET libraries, custom regions, node factories, and publishing NuGet packs.',
      extendingPages,
      mdContentsMap
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(siteDir, 'llms-3d.txt'),
    generateBundleText(
      'The Gray Book - 3D Graphics & Stride',
      'Stride 3D rendering, meshes, materials, shaders, TextureFX, VR, and GPU debugging in vvvv gamma.',
      graphics3dPages,
      mdContentsMap
    ),
    'utf8'
  );

  // Write docs-index.json
  const catalog = {
    generatedAt: new Date().toISOString(),
    baseUrl,
    count: pages.filter((p) => !p.isUnlinkedStub).length,
    pages: pages
      .filter((p) => !p.isUnlinkedStub)
      .map((p) => ({
        url: p.canonicalUrl,
        markdownUrl: p.markdownUrl,
        title: p.shortTitle,
        fullTitle: p.title,
        section: p.section,
        breadcrumb: p.breadcrumbNames,
        description: p.description,
        headings: p.headings,
        wordCount: p.wordCount,
        deprecated: p.deprecated,
        noindex: p.noindex,
        lastModified: p.lastModified || null,
      })),
  };
  fs.writeFileSync(path.join(siteDir, 'docs-index.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');

  // Write Agent Skill & ARD manifest (primary non-dot paths + .well-known mirrors)
  const skillMd = generateGrayBookSkillMd(baseUrl);
  const skillRelPrimary = 'agent-skills/the-gray-book/SKILL.md';
  const skillsIndexRelPrimary = 'agent-skills/index.json';
  const skillRelWellKnown = '.well-known/agent-skills/the-gray-book/SKILL.md';
  const skillsIndexRelWellKnown = '.well-known/agent-skills/index.json';

  for (const rel of [skillRelPrimary, skillRelWellKnown]) {
    const outPath = path.join(siteDir, rel);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, skillMd, 'utf8');
  }
  fs.writeFileSync(path.join(siteDir, skillsIndexRelPrimary), generateAgentSkillsIndex(baseUrl, skillMd, skillRelPrimary), 'utf8');
  fs.writeFileSync(path.join(siteDir, skillsIndexRelWellKnown), generateAgentSkillsIndex(baseUrl, skillMd, skillRelWellKnown), 'utf8');

  const ardJson = generateArdManifest(baseUrl, skillsIndexRelPrimary);
  fs.writeFileSync(path.join(siteDir, 'ard.json'), ardJson, 'utf8');
  fs.writeFileSync(path.join(siteDir, '.well-known/ard.json'), ardJson, 'utf8');

  minifyCustomCssAssets(siteDir);

  console.log(
    `[postbuild] Processed ${pages.length} pages -> sitemap.xml, robots.txt, llms.txt, llms-full.txt, 3 section bundles, docs-index.json, ard.json, agent-skills, and .md mirrors.`
  );
  return { tocData };
}

function runChecks(siteDir, baseUrl, brokenTocLinksFromBuild) {
  const errors = [];
  const warnings = [];

  for (const b of brokenTocLinksFromBuild || []) {
    warnings.push(`Broken TOC link in ${b.tocDir}/toc.json: "${b.name}" -> ${b.href}`);
  }

  for (const forbidden of ['README.html', 'api/index.html']) {
    if (fs.existsSync(path.join(siteDir, forbidden))) {
      errors.push(`Forbidden file present in _site: ${forbidden}`);
    }
  }

  if (!fs.existsSync(path.join(siteDir, 'images/og-cover.png'))) {
    errors.push('Social preview image images/og-cover.png is missing from _site (must stay PNG).');
  }

  const DOCFX_DEFAULT_FAVICON_SHA256 = '9eae305ccf4b5ec904782c13086c5ba886ae037cf1c47c0a5bfcd8170d4817ae';
  const rootFaviconPath = path.join(siteDir, 'favicon.ico');
  if (fs.existsSync(rootFaviconPath)) {
    const hash = crypto.createHash('sha256').update(fs.readFileSync(rootFaviconPath)).digest('hex');
    if (hash === DOCFX_DEFAULT_FAVICON_SHA256) {
      errors.push('_site/favicon.ico is still the default DocFX "D" icon.');
    }
  }
  if (fs.existsSync(path.join(siteDir, 'logo.svg'))) {
    errors.push('Unused default DocFX _site/logo.svg should not be present.');
  }

  for (const requiredFile of [
    'favicon.ico',
    'images/favicon.svg',
    'images/favicon-48x48.png',
    'images/favicon-96x96.png',
    'images/apple-touch-icon.png',
    'sitemap.xml',
    'robots.txt',
    'llms.txt',
    'llms-full.txt',
    'docs-index.json',
    'ard.json',
    'agent-skills/index.json',
    'agent-skills/the-gray-book/SKILL.md',
    '.well-known/ard.json',
    '.well-known/agent-skills/index.json',
    '.well-known/agent-skills/the-gray-book/SKILL.md',
    'public/main.css',
    'public/landing.css',
    'public/slop.css',
    'public/slop.js',
    'public/main.js',
    'public/customDocSearch.css',
    'public/docfx.min.css',
    'public/docfx.min.js',
  ]) {
    const p = path.join(siteDir, requiredFile);
    if (!fs.existsSync(p) || fs.statSync(p).size === 0) {
      errors.push(`Required generated file missing or empty: ${requiredFile}`);
    }
  }

  const docsIndexPath = path.join(siteDir, 'docs-index.json');
  if (fs.existsSync(docsIndexPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(docsIndexPath, 'utf8'));
      if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) {
        errors.push('docs-index.json contains no pages.');
      }
    } catch (err) {
      errors.push(`docs-index.json failed JSON.parse: ${err.message}`);
    }
  }

  const sitemapPath = path.join(siteDir, 'sitemap.xml');
  if (fs.existsSync(sitemapPath)) {
    const sm = fs.readFileSync(sitemapPath, 'utf8');
    for (const m of sm.matchAll(/<loc>(.*?)<\/loc>/g)) {
      const loc = decodeHtmlEntities(m[1]);
      if (!loc.startsWith(baseUrl)) {
        errors.push(`Sitemap URL does not match baseUrl: ${loc}`);
        continue;
      }
      const rel = loc.slice(baseUrl.length).replace(/^\/+/, '') || 'index.html';
      if (!fs.existsSync(path.join(siteDir, rel))) {
        errors.push(`Sitemap URL points to missing file: ${rel}`);
      }
    }
  }

  const llmsPath = path.join(siteDir, 'llms.txt');
  if (fs.existsSync(llmsPath)) {
    const llms = fs.readFileSync(llmsPath, 'utf8');
    const urlRe = new RegExp(`\\((${baseUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^)\\s]+)\\)`, 'g');
    for (const m of llms.matchAll(urlRe)) {
      const rel = m[1].slice(baseUrl.length).replace(/^\/+/, '');
      if (!fs.existsSync(path.join(siteDir, rel))) {
        errors.push(`llms.txt link points to missing file: ${rel}`);
      }
    }
  }

  for (const ardRel of ['ard.json', '.well-known/ard.json']) {
    const ardPath = path.join(siteDir, ardRel);
    if (!fs.existsSync(ardPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(ardPath, 'utf8'));
      if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
        errors.push(`${ardRel}: must contain a non-empty entries array.`);
        continue;
      }
      for (const [i, entry] of parsed.entries.entries()) {
        if (typeof entry.identifier !== 'string' || !/^urn:air:[a-z0-9.-]+:[a-z0-9._-]+:[a-z0-9._-]+$/i.test(entry.identifier)) {
          errors.push(`${ardRel}: entries[${i}].identifier must match urn:air:<publisher>:<namespace>:<name>.`);
        }
        if (typeof entry.displayName !== 'string' || !entry.displayName.trim()) {
          errors.push(`${ardRel}: entries[${i}].displayName is required.`);
        }
        if (typeof entry.type !== 'string' || !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(entry.type)) {
          errors.push(`${ardRel}: entries[${i}].type must be a valid media type.`);
        }
        const hasUrl = typeof entry.url === 'string' && entry.url.trim().length > 0;
        const hasData = entry.data !== undefined && entry.data !== null;
        if (hasUrl === hasData) {
          errors.push(`${ardRel}: entries[${i}] must define exactly one of url or data.`);
        } else if (hasUrl && entry.url.startsWith(baseUrl)) {
          const targetRel = entry.url.slice(baseUrl.length).replace(/^\/+/, '');
          if (!targetRel || !fs.existsSync(path.join(siteDir, targetRel))) {
            errors.push(`${ardRel}: entries[${i}].url points to missing file: ${targetRel}`);
          }
        }
        if (
          !Array.isArray(entry.representativeQueries) ||
          entry.representativeQueries.length < 2 ||
          entry.representativeQueries.length > 5 ||
          entry.representativeQueries.some((q) => typeof q !== 'string' || !q.trim())
        ) {
          errors.push(`${ardRel}: entries[${i}].representativeQueries must be an array of 2-5 non-empty strings.`);
        }
      }
    } catch (err) {
      errors.push(`${ardRel} failed JSON.parse: ${err.message}`);
    }
  }

  for (const idxRel of ['agent-skills/index.json', '.well-known/agent-skills/index.json']) {
    const idxPath = path.join(siteDir, idxRel);
    if (!fs.existsSync(idxPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
      if (!Array.isArray(parsed.skills) || parsed.skills.length === 0) {
        errors.push(`${idxRel}: must contain a non-empty skills array.`);
        continue;
      }
      for (const [i, skill] of parsed.skills.entries()) {
        for (const field of ['name', 'type', 'description', 'url', 'digest']) {
          if (typeof skill[field] !== 'string' || !skill[field].trim()) {
            errors.push(`${idxRel}: skills[${i}].${field} is required.`);
          }
        }
        if (typeof skill.url === 'string' && skill.url.startsWith(baseUrl)) {
          const targetRel = skill.url.slice(baseUrl.length).replace(/^\/+/, '');
          const targetPath = path.join(siteDir, targetRel);
          if (!targetRel || !fs.existsSync(targetPath)) {
            errors.push(`${idxRel}: skills[${i}].url points to missing file: ${targetRel}`);
          } else if (typeof skill.digest === 'string') {
            const actualDigest = `sha256:${crypto.createHash('sha256').update(fs.readFileSync(targetPath)).digest('hex')}`;
            if (skill.digest !== actualDigest) {
              errors.push(`${idxRel}: skills[${i}].digest mismatch (expected ${actualDigest}, got ${skill.digest}).`);
            }
          }
        }
      }
    } catch (err) {
      errors.push(`${idxRel} failed JSON.parse: ${err.message}`);
    }
  }

  const manifest = readJsonIfExists(path.join(siteDir, 'manifest.json'));
  const titleMap = new Map();
  let missingH1Count = 0;
  let emptyAltCount = 0;

  for (const entry of manifest?.files || []) {
    if (entry.type !== 'Conceptual') continue;
    const htmlRel = normalizeSiteRel(entry.output?.['.html']?.relative_path);
    if (!htmlRel) continue;
    const htmlPath = path.join(siteDir, htmlRel);
    if (!fs.existsSync(htmlPath)) {
      errors.push(`Manifest HTML file missing: ${htmlRel}`);
      continue;
    }

    const html = fs.readFileSync(htmlPath, 'utf8');
    const isNoindex = /<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);

    if (!/<html\b[^>]*\blang=["']en["']/i.test(html)) {
      errors.push(`${htmlRel}: missing <html lang="en">`);
    }
    if (/<\/head>[\s\S]*?<script\b[\s\S]*?<body\b/i.test(html)) {
      errors.push(`${htmlRel}: <script> found between </head> and <body>`);
    }
    if (/\/\/images\/favicon\.ico/i.test(html)) {
      errors.push(`${htmlRel}: broken double-slash favicon path`);
    }
    if (/styles\/gdpr-video\.js/i.test(html)) {
      errors.push(`${htmlRel}: broken 404 reference to styles/gdpr-video.js`);
    }
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html)) {
      errors.push(`${htmlRel}: unexpected Google Fonts reference`);
    }
    if (htmlRel !== 'index.html' && /public\/landing\.css/i.test(html)) {
      errors.push(`${htmlRel}: non-landing page should not link landing.css`);
    }

    const title = extractHtmlAttr(html, /<title>([\s\S]*?)<\/title>/i);
    if (!title) {
      errors.push(`${htmlRel}: missing or empty <title>`);
    } else if (!isNoindex) {
      if (!titleMap.has(title)) titleMap.set(title, []);
      titleMap.get(title).push(htmlRel);
    }

    if (!/<link\s+rel=["']canonical["']\s+href=["']https?:\/\//i.test(html)) {
      errors.push(`${htmlRel}: missing <link rel="canonical">`);
    }
    if (!/<meta\s+name=["']description["']\s+content=["'][^"']+["']/i.test(html)) {
      errors.push(`${htmlRel}: missing or empty <meta name="description">`);
    }
    if (!/<meta\s+property=["']og:title["']\s+content=["'][^"']+["']/i.test(html)) {
      errors.push(`${htmlRel}: missing og:title`);
    }
    const ogImgMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["'](https?:\/\/[^"']+)["']/i);
    if (!ogImgMatch) {
      errors.push(`${htmlRel}: missing og:image`);
    } else if (ogImgMatch[1].startsWith(baseUrl)) {
      const ogRel = ogImgMatch[1].slice(baseUrl.length).replace(/^\/+/, '');
      if (!ogRel || !fs.existsSync(path.join(siteDir, ogRel))) {
        errors.push(`${htmlRel}: og:image target missing (${ogImgMatch[1]})`);
      }
    }
    const mdAlt = html.match(/<link\s+rel=["']alternate["']\s+type=["']text\/markdown["']\s+href=["']([^"']+)["']/i);
    if (!mdAlt) {
      errors.push(`${htmlRel}: missing <link rel="alternate" type="text/markdown">`);
    } else {
      const mdRel = mdAlt[1].startsWith(baseUrl) ? mdAlt[1].slice(baseUrl.length).replace(/^\/+/, '') : '';
      if (!mdRel || !fs.existsSync(path.join(siteDir, mdRel))) {
        errors.push(`${htmlRel}: alternate markdown target missing (${mdAlt[1]})`);
      }
    }
    const ardLink = html.match(/<link\s+rel=["']ard["']\s+href=["']([^"']+)["']/i);
    if (!ardLink) {
      errors.push(`${htmlRel}: missing <link rel="ard">`);
    } else {
      const ardRel = ardLink[1].startsWith(baseUrl) ? ardLink[1].slice(baseUrl.length).replace(/^\/+/, '') : '';
      if (!ardRel || !fs.existsSync(path.join(siteDir, ardRel))) {
        errors.push(`${htmlRel}: ard target missing (${ardLink[1]})`);
      }
    }

    const jsonLdMatch = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!jsonLdMatch) {
      errors.push(`${htmlRel}: missing JSON-LD structured data`);
    } else {
      try {
        const parsed = JSON.parse(jsonLdMatch[1].replace(/<\\\//g, '</'));
        const nodes = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
        for (const node of nodes) {
          if (node?.['@type'] === 'BreadcrumbList' && Array.isArray(node.itemListElement)) {
            node.itemListElement.forEach((el, idx, arr) => {
              if (!el.name) {
                errors.push(`${htmlRel}: BreadcrumbList item ${idx + 1} missing "name"`);
              }
              if (el.position !== idx + 1) {
                errors.push(`${htmlRel}: BreadcrumbList item ${idx + 1} has unexpected position ${el.position}`);
              }
              if (idx < arr.length - 1 && !el.item) {
                errors.push(`${htmlRel}: BreadcrumbList non-final item ${idx + 1} ("${el.name}") missing "item"`);
              }
            });
          }
        }
      } catch (err) {
        errors.push(`${htmlRel}: invalid JSON-LD (${err.message})`);
      }
    }

    const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    if (articleMatch) {
      const article = articleMatch[1];
      if (!/<h1\b[^>]*>/i.test(article)) {
        missingH1Count++;
      }
      for (const im of article.matchAll(/<img\b([^>]*)>/gi)) {
        if (!/\balt\s*=\s*["'][^"']+["']/i.test(im[1])) {
          emptyAltCount++;
        }
      }
    }
  }

  for (const [title, list] of titleMap.entries()) {
    if (list.length > 1) {
      warnings.push(`Duplicate <title> "${title}" on ${list.length} pages: ${list.join(', ')}`);
    }
  }
  if (missingH1Count > 0) {
    warnings.push(`${missingH1Count} pages are missing an <h1> inside <article> (scheduled for Milestone B).`);
  }
  if (emptyAltCount > 0) {
    warnings.push(`${emptyAltCount} article <img> tags have missing or empty alt text (scheduled for Milestone B).`);
  }

  if (warnings.length > 0) {
    console.warn(`[postbuild:check] Warnings (${warnings.length}):`);
    for (const w of warnings) console.warn(`  - ${w}`);
  }

  if (errors.length > 0) {
    console.error(`[postbuild:check] FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exitCode = 1;
    return;
  }

  console.log('[postbuild:check] All hard SEO & LLM checks PASSED.');
}

function main() {
  const { siteDir, check, checkOnly, baseUrl } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(siteDir)) {
    console.error(`[postbuild] Target directory not found: ${siteDir}`);
    process.exit(1);
  }

  let buildInfo = null;
  if (!checkOnly) {
    buildInfo = buildPostBuildArtifacts(siteDir, baseUrl);
  }
  if (check) {
    runChecks(siteDir, baseUrl, buildInfo?.tocData?.brokenTocLinks);
  }
}

main();

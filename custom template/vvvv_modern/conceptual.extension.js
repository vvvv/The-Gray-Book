// Licensed to the .NET Foundation under one or more agreements.
// The .NET Foundation licenses this file to you under the MIT license.

exports.preTransform = function (model) {
  return model;
};

exports.postTransform = function (model) {
  enrichSeoMetadata(model);

  var layout = model.layout || model._layout;
  if (layout !== 'landing') {
    return model;
  }

  model._disableNextArticle = true;
  model.landing = parseLanding(model.rawTitle || '', model.conceptual || '', model.title || '');
  return model;
};

function normalizePath(p) {
  return (p || '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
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

function collapseWhitespace(str) {
  return trimStr((str || '').replace(/\s+/g, ' '));
}

function truncateDescription(text, maxLen) {
  var clean = collapseWhitespace(text);
  if (clean.length <= maxLen) return clean;
  var slice = clean.slice(0, maxLen - 3);
  var lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > Math.floor((maxLen - 3) * 0.6)) {
    slice = slice.slice(0, lastSpace);
  }
  return slice.replace(/[\s,;:.\-]+$/, '') + '...';
}

function extractMetaDescription(model, cleanTitle) {
  var explicit = trimStr(model.description || model._description || '');
  if (explicit) {
    return truncateDescription(explicit, 160);
  }

  var html = model.conceptual || '';
  if (html) {
    var withoutCode = html.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, ' ');
    var pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    var pMatch;
    var parts = [];
    var combinedLen = 0;

    while ((pMatch = pRe.exec(withoutCode)) !== null) {
      var pText = collapseWhitespace(decodeHtmlEntities(stripTags(pMatch[1])));
      if (!pText) continue;
      parts.push(pText);
      combinedLen += pText.length + 1;
      if (combinedLen >= 165) break;
    }

    var prose = collapseWhitespace(parts.join(' '));
    if (!prose) {
      var withoutHeadings = withoutCode.replace(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi, ' ');
      prose = collapseWhitespace(decodeHtmlEntities(stripTags(withoutHeadings)));
    }
    if (prose && prose.length >= 20) {
      return truncateDescription(prose, 160);
    }
  }

  var subject = cleanTitle || 'this topic';
  return 'Documentation for ' + subject + ' in vvvv gamma, the visual live-programming environment for .NET.';
}

function disambiguateTitle(baseTitle, normPath) {
  var title = trimStr(baseTitle);
  var lower = title.toLowerCase();

  if (normPath.indexOf('introduction/') === 0) {
    if (lower === 'nodes' || lower === 'the language' || lower === 'operations' ||
        lower === 'generics' || lower === 'patches' || lower === 'properties') {
      return title + ' (Explanations)';
    }
  } else if (normPath.indexOf('reference/getting-started/beta/') === 0) {
    if (lower === 'nodes' || lower === 'the language' || lower === 'user interface' || lower === 'evaluation') {
      return title + ' (For vvvv beta Users)';
    }
  } else if (normPath.indexOf('reference/language/') === 0) {
    if (lower === 'nodes' || lower === 'operations' || lower === 'generics') {
      return title + ' (VL Language)';
    }
  } else if (normPath === 'reference/libraries/other-io.html' && lower === 'io') {
    return 'Other IO';
  } else if (normPath === 'reference/hde/keyboard-shortcuts-2.html') {
    return 'Keyboard Shortcuts (Legacy)';
  } else {
    var clMatch = /^changelog\/(\d+\.\d+|\d+\.x)\.html$/i.exec(normPath);
    if (clMatch && lower.indexOf('changelog') === -1) {
      return 'vvvv gamma ' + clMatch[1] + ' Changelog';
    }
  }

  return title;
}

function enrichSeoMetadata(model) {
  var baseUrl = trimStr(model._siteBaseUrl || 'https://thegraybook.vvvv.org').replace(/\/+$/, '');
  var normPath = normalizePath(model._path || '');
  var layout = model.layout || model._layout;
  var isLanding = (layout === 'landing' || normPath === 'index.html');

  model._canonicalUrl = isLanding ? (baseUrl + '/') : (baseUrl + '/' + normPath);

  var mdPath = normPath.replace(/\.html$/i, '.md');
  if (mdPath) {
    var lastSlash = mdPath.lastIndexOf('/');
    model._markdownRelUrl = lastSlash >= 0 ? mdPath.slice(lastSlash + 1) : mdPath;
    model._markdownUrl = baseUrl + '/' + mdPath;
  }

  var ogImageRel = normalizePath(model._ogImage || 'images/og-cover.png');
  model._ogType = isLanding ? 'website' : 'article';
  model._ogImageUrl = baseUrl + '/' + ogImageRel;
  model._ogImageWidth = /og-cover\.png$/i.test(ogImageRel) ? '1200' : '';
  model._ogImageHeight = /og-cover\.png$/i.test(ogImageRel) ? '630' : '';
  model._ogImageAlt = 'The Gray Book — vvvv gamma documentation';
  model._twitterCard = /vvvv_og\.png$/i.test(ogImageRel) ? 'summary' : 'summary_large_image';

  var rawTitleText = collapseWhitespace(decodeHtmlEntities(stripTags(model.rawTitle || '')));
  var baseTitle = collapseWhitespace(model.seoTitle || model.title || rawTitleText || '');
  var cleanTitle = disambiguateTitle(baseTitle, normPath);

  if (isLanding && !model.seoTitle) {
    model._seoTitle = 'vvvv gamma Documentation | The Gray Book';
  } else {
    var appTitle = trimStr(model._appTitle || '');
    if (cleanTitle && appTitle) {
      model._seoTitle = cleanTitle + ' | ' + appTitle;
    } else {
      model._seoTitle = cleanTitle || appTitle || 'The Gray Book';
    }
  }

  model._metaDescription = extractMetaDescription(model, cleanTitle);
}

function trimStr(str) {
  return (str || '').replace(/^\s+|\s+$/g, '');
}

function stripTags(html) {
  return trimStr((html || '').replace(/<[^>]+>/g, ''));
}

function getAttr(attrs, name) {
  if (!attrs) return '';
  var re = new RegExp(name + '="([^"]*)"', 'i');
  var m = re.exec(attrs);
  return m ? m[1] : '';
}

function getChapterIcon(titleHtml) {
  var t = stripTags(titleHtml).toLowerCase();
  if (t.indexOf('development') !== -1) return 'bi-window';
  if (t.indexOf('language') !== -1) return 'bi-diagram-3';
  if (t.indexOf('librar') !== -1) return 'bi-collection';
  if (t.indexOf('extend') !== -1) return 'bi-code-slash';
  if (t.indexOf('best practice') !== -1) return 'bi-check2-circle';
  return 'bi-file-text';
}

function parseCourses(headingId, headingHtml, body) {
  var subtitleMatch = /<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(body);
  var subtitleHtml = subtitleMatch ? trimStr(subtitleMatch[1]) : '';

  var items = [];
  var liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  var liMatch;
  while ((liMatch = liRe.exec(body)) !== null) {
    var liHtml = liMatch[1];
    var linkMatch = /<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i.exec(liHtml);
    if (!linkMatch) continue;

    var before = liHtml.slice(0, linkMatch.index);
    var dateHtml = stripTags(before).replace(/[:\s]+$/, '');
    items.push({
      dateHtml: dateHtml,
      href: linkMatch[1],
      titleHtml: trimStr(linkMatch[2])
    });
  }

  var cta = null;
  var ctaRe = /<p[^>]*>\s*<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>\s*<\/p>/gi;
  var ctaMatch;
  while ((ctaMatch = ctaRe.exec(body)) !== null) {
    cta = {
      href: ctaMatch[1],
      textHtml: trimStr(ctaMatch[2])
    };
  }

  if (items.length === 0) return null;
  return {
    id: headingId || 'courses',
    headingHtml: headingHtml,
    subtitleHtml: subtitleHtml,
    items: items,
    cta: cta
  };
}

function parseDirectory(headingId, headingHtml, body) {
  var items = [];
  var liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  var liMatch;
  while ((liMatch = liRe.exec(body)) !== null) {
    var liHtml = liMatch[1];
    var linkMatch = /<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i.exec(liHtml);
    if (!linkMatch) continue;

    var after = liHtml.slice(linkMatch.index + linkMatch[0].length);
    var metaHtml = trimStr(after).replace(/^[\s:\-\u2013\u2014]+/, '');
    items.push({
      href: linkMatch[1],
      titleHtml: trimStr(linkMatch[2]),
      metaHtml: metaHtml
    });
  }

  if (items.length === 0) return null;
  return {
    id: headingId,
    headingHtml: headingHtml,
    items: items
  };
}

function parseDocumentation(headingId, headingHtml, body) {
  var tbodyMatch = /<tbody[^>]*>([\s\S]*?)<\/tbody>/i.exec(body);
  var tableScope = tbodyMatch ? tbodyMatch[1] : body;

  var items = [];
  var trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  var trMatch;
  while ((trMatch = trRe.exec(tableScope)) !== null) {
    var rowHtml = trMatch[1];
    var cells = [];
    var tdRe = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    var tdMatch;
    while ((tdMatch = tdRe.exec(rowHtml)) !== null) {
      cells.push(tdMatch[1]);
    }
    if (cells.length < 2) continue;

    var linkMatch = /<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i.exec(cells[0]);
    if (!linkMatch) continue;

    var titleHtml = trimStr(linkMatch[2]);
    items.push({
      href: linkMatch[1],
      titleHtml: titleHtml,
      descHtml: trimStr(cells[1]),
      icon: getChapterIcon(titleHtml)
    });
  }

  if (items.length === 0) return null;
  return {
    id: headingId || 'documentation',
    headingHtml: headingHtml,
    items: items
  };
}

function parseLanding(rawTitle, conceptual, fallbackTitle) {
  var h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(rawTitle);
  var bodyHtml = conceptual;
  if (!h1Match) {
    h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(bodyHtml);
    if (h1Match) {
      bodyHtml = bodyHtml.replace(h1Match[0], '');
    }
  }
  var titleHtml = h1Match ? trimStr(h1Match[1]) : fallbackTitle;

  var firstH2Idx = bodyHtml.search(/<h2\b/i);
  var introHtml = firstH2Idx !== -1 ? bodyHtml.slice(0, firstH2Idx) : bodyHtml;
  var restHtml = firstH2Idx !== -1 ? bodyHtml.slice(firstH2Idx) : '';

  var cta = null;
  var beforeCta = introHtml;
  var afterCta = '';
  var ctaMatch = /<p[^>]*>\s*<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>\s*<\/p>/i.exec(introHtml);
  if (ctaMatch) {
    cta = {
      href: ctaMatch[1],
      textHtml: trimStr(ctaMatch[2])
    };
    beforeCta = introHtml.slice(0, ctaMatch.index);
    afterCta = introHtml.slice(ctaMatch.index + ctaMatch[0].length);
  }

  function extractParagraphs(html) {
    var parts = [];
    var pRe = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    var pMatch;
    while ((pMatch = pRe.exec(html)) !== null) {
      var inner = trimStr(pMatch[1]);
      if (inner) parts.push(inner);
    }
    return parts.join(' ');
  }

  var afterHeadingMatch = /<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(afterCta);
  var afterHeadingHtml = afterHeadingMatch ? trimStr(afterHeadingMatch[1]) : '';
  var afterLeadHtml = extractParagraphs(afterCta);

  var result = {
    hero: {
      titleHtml: titleHtml,
      leadHtml: extractParagraphs(beforeCta),
      cta: cta,
      after: (afterHeadingHtml || afterLeadHtml) ? {
        headingHtml: afterHeadingHtml,
        leadHtml: afterLeadHtml
      } : null
    },
    courses: null,
    tutorials: null,
    examples: null,
    hasDirectory: false,
    documentation: null,
    extraHtml: null
  };

  if (!restHtml) {
    return result;
  }

  var h2Re = /<h2([^>]*)>([\s\S]*?)<\/h2>/gi;
  var headers = [];
  var h2Match;
  while ((h2Match = h2Re.exec(restHtml)) !== null) {
    headers.push({
      index: h2Match.index,
      endIndex: h2Match.index + h2Match[0].length,
      fullMatch: h2Match[0],
      attrs: h2Match[1],
      headingHtml: trimStr(h2Match[2])
    });
  }

  var extraParts = [];
  for (var i = 0; i < headers.length; i++) {
    var hdr = headers[i];
    var nextStart = i + 1 < headers.length ? headers[i + 1].index : restHtml.length;
    var sectionBody = restHtml.slice(hdr.endIndex, nextStart);
    var headingId = getAttr(hdr.attrs, 'id');
    var key = (headingId || stripTags(hdr.headingHtml)).toLowerCase();

    if (key === 'courses') {
      result.courses = parseCourses(headingId, hdr.headingHtml, sectionBody);
    } else if (key === 'tutorials') {
      result.tutorials = parseDirectory(headingId || 'tutorials', hdr.headingHtml, sectionBody);
      if (result.tutorials) result.hasDirectory = true;
    } else if (key === 'examples') {
      result.examples = parseDirectory(headingId || 'examples', hdr.headingHtml, sectionBody);
      if (result.examples) result.hasDirectory = true;
    } else if (key === 'documentation') {
      result.documentation = parseDocumentation(headingId, hdr.headingHtml, sectionBody);
    } else {
      extraParts.push(hdr.fullMatch + sectionBody);
    }
  }

  if (extraParts.length > 0) {
    result.extraHtml = extraParts.join('\n');
  }

  return result;
}

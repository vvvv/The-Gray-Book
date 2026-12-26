const AFFIX_SCROLL_EXTRA = 36;

/**
 * Sync --docs-header-height and --docs-affix-bar-height to actual sticky bar
 * heights so sidebars, scroll-margin-top, and scroll-spy stay aligned.
 */
function initStickyOffsets() {
  const header = document.querySelector('body > header');
  const affixCol = document.querySelector('.main-columns > .affix');
  const collapsedQuery = window.matchMedia('(max-width: 1140px)');
  const listeners = new Set();

  let headerHeight = 0;
  let affixBarHeight = 0;
  let lastTotal = -1;

  const update = () => {
    const nextHeader = header ? Math.round(header.getBoundingClientRect().height) : 0;
    const isCollapsed = collapsedQuery.matches && affixCol && !document.body.matches('[data-layout="landing"]');
    const nextAffix = isCollapsed ? Math.round(affixCol.getBoundingClientRect().height) : 0;

    if (nextHeader !== headerHeight) {
      headerHeight = nextHeader;
      document.documentElement.style.setProperty('--docs-header-height', `${headerHeight}px`);
    }
    if (nextAffix !== affixBarHeight) {
      affixBarHeight = nextAffix;
      document.documentElement.style.setProperty('--docs-affix-bar-height', `${affixBarHeight}px`);
    }

    const total = headerHeight + affixBarHeight;
    if (total !== lastTotal) {
      lastTotal = total;
      for (const fn of listeners) fn(total);
    }
  };

  update();

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(update);
    if (header) ro.observe(header);
    if (affixCol) ro.observe(affixCol);
  }
  collapsedQuery.addEventListener('change', update);

  return {
    getTotalOffset: () => headerHeight + affixBarHeight,
    onChange: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    refresh: update
  };
}

/**
 * Re-align an initial URL hash anchor once sticky header/affix heights settle,
 * without fighting user scrolling.
 */
function initInitialHashAlignment(stickyOffsets) {
  const rawHash = window.location.hash;
  if (!rawHash || rawHash === '#' || rawHash === '#top') return;

  const rawId = rawHash.slice(1);
  let decodedId = rawId;
  try {
    decodedId = decodeURIComponent(rawId);
  } catch {
    // Keep raw id on malformed percent-encoding
  }

  const target = document.getElementById(decodedId) || document.getElementById(rawId);
  if (!target || !target.closest('article')) return;

  let active = true;
  const cancel = () => {
    if (!active) return;
    active = false;
    unsubscribe();
    for (const evt of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.removeEventListener(evt, cancel);
    }
  };

  const align = () => {
    if (!active) return;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  const unsubscribe = stickyOffsets.onChange(() => {
    requestAnimationFrame(align);
  });

  for (const evt of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(evt, cancel, { passive: true, once: true });
  }

  requestAnimationFrame(align);
  if (document.readyState === 'complete') {
    requestAnimationFrame(cancel);
  } else {
    window.addEventListener('load', () => {
      requestAnimationFrame(() => {
        align();
        cancel();
      });
    }, { once: true });
  }
}

/**
 * Walk the first active branch from the root of #toc.
 */
function getFirstActiveTocBranch(toc) {
  const branch = [];
  let list = toc.querySelector(':scope > ul');
  while (list) {
    const activeLi = list.querySelector(':scope > li.active');
    if (!activeLi) break;
    branch.push(activeLi);
    list = activeLi.querySelector(':scope > ul');
  }
  return branch;
}

/**
 * Render #customBreadcrumb from the active #navbar section and first active #toc branch.
 */
function syncBreadcrumb(toc) {
  const breadcrumbEl = document.getElementById('customBreadcrumb');
  if (!breadcrumbEl) return;

  const trail = [];
  const activeNav = document.querySelector('#navbar .nav-link.active');
  if (activeNav) {
    trail.push({
      name: activeNav.textContent.trim(),
      href: activeNav.getAttribute('href')
    });
  }

  for (const li of getFirstActiveTocBranch(toc)) {
    const label = li.querySelector(':scope > a, :scope > span.name-only');
    if (!label) continue;
    const name = label.textContent.trim();
    const href = label.tagName === 'A' ? label.getAttribute('href') : null;
    const prev = trail[trail.length - 1];
    if (prev?.href && prev.href === href) continue;
    trail.push({ name, href });
  }

  if (trail.length === 0) return;

  const normalizeHref = (href) => {
    if (!href) return '';
    try {
      return new URL(href, window.location.href).href;
    } catch {
      return href;
    }
  };

  const existing = Array.from(breadcrumbEl.querySelectorAll('.breadcrumb-item > a, .breadcrumb-item > span'));
  const unchanged = existing.length === trail.length && existing.every((el, idx) => {
    const entry = trail[idx];
    const elHref = el.tagName === 'A' ? normalizeHref(el.getAttribute('href')) : '';
    return el.textContent.trim() === entry.name && elHref === normalizeHref(entry.href);
  });
  if (unchanged) return;

  const ol = document.createElement('ol');
  ol.className = 'breadcrumb';
  for (const entry of trail) {
    const li = document.createElement('li');
    li.className = 'breadcrumb-item';
    const el = document.createElement(entry.href ? 'a' : 'span');
    if (entry.href) el.href = entry.href;
    el.textContent = entry.name;
    li.appendChild(el);
    ol.appendChild(li);
  }

  breadcrumbEl.replaceChildren(ol);
}

/**
 * Enhance #toc: click-anywhere group toggle, single-branch active state,
 * scroll-into-view, and breadcrumb sync.
 */
function initToc() {
  const toc = document.getElementById('toc');
  if (!toc) return;

  toc.addEventListener('click', (event) => {
    const label = event.target.closest('span.name-only');
    const stub = label?.parentElement?.querySelector(':scope > .expand-stub');
    stub?.click();
  });

  const navbarEl = document.getElementById('navbar');
  if (navbarEl) {
    const navbarObserver = new MutationObserver(() => {
      if (navbarEl.querySelector(':scope > .navbar-nav:not([data-static-nav])')) {
        if (toc.querySelector('li.active')) {
          syncBreadcrumb(toc);
        }
        navbarObserver.disconnect();
      }
    });
    navbarObserver.observe(navbarEl, { childList: true, subtree: true });
  }

  const tocObserver = new MutationObserver(() => {
    const activeLink = toc.querySelector('li.active:not(:has(li.active)) > a');
    if (!activeLink) return;

    const kept = new Set(getFirstActiveTocBranch(toc));
    for (const li of toc.querySelectorAll('li.active')) {
      if (!kept.has(li)) li.classList.remove('active');
    }

    activeLink.scrollIntoView({ block: 'nearest' });
    syncBreadcrumb(toc);
    tocObserver.disconnect();
  });
  tocObserver.observe(toc, { childList: true, subtree: true });
}

/**
 * Highlight the current top section in #affix ("In this article") while scrolling.
 */
function initAffix(stickyOffsets) {
  const affix = document.getElementById('affix');
  const affixCol = affix?.closest('.affix');
  if (!affix) return;

  let items = [];
  let headingObserver = null;
  let endObserver = null;
  let atBottom = false;
  const passed = new Set();
  const collapsedQuery = window.matchMedia('(max-width: 1140px)');

  const getScrollSpyOffset = () => (stickyOffsets ? stickyOffsets.getTotalOffset() : 113) + AFFIX_SCROLL_EXTRA;

  const ensureHeadingSpan = (heading) => {
    let span = heading.querySelector(':scope > .affix-heading-text');
    if (!span) {
      if (!heading.dataset.defaultTitle) {
        heading.dataset.defaultTitle = heading.textContent.trim();
      }
      span = document.createElement('span');
      span.className = 'affix-heading-text';
      span.textContent = heading.dataset.defaultTitle;
      heading.replaceChildren(span);
    }
    return span;
  };

  const updateActive = () => {
    if (items.length === 0) return;

    let current = items[0];
    if (atBottom) {
      current = items[items.length - 1];
    } else {
      for (const item of items) {
        if (passed.has(item.target)) {
          current = item;
        }
      }
    }

    for (const item of items) {
      item.link.classList.toggle('active', item === current);
    }

    const heading = affix.querySelector('h5, .h5');
    if (heading) {
      const span = ensureHeadingSpan(heading);
      const isCollapsedBar = collapsedQuery.matches && !affixCol?.classList.contains('affix-open');
      const nextTitle = isCollapsedBar ? current.link.textContent.trim() : heading.dataset.defaultTitle;
      if (span.textContent !== nextTitle) {
        span.textContent = nextTitle;
      }
    }
  };

  const closeDropdown = () => {
    if (!affixCol?.classList.contains('affix-open')) return;
    affixCol.classList.remove('affix-open');
    updateActive();
  };

  const setupHeadingObserver = () => {
    headingObserver?.disconnect();
    passed.clear();

    if (items.length === 0 || typeof IntersectionObserver === 'undefined') {
      updateActive();
      return;
    }

    const offset = getScrollSpyOffset();
    headingObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.boundingClientRect.top <= offset) {
          passed.add(entry.target);
        } else {
          passed.delete(entry.target);
        }
      }
      updateActive();
    }, { rootMargin: `-${offset}px 0px 0px 0px`, threshold: 0 });

    for (const item of items) {
      headingObserver.observe(item.target);
    }
  };

  const setupObservers = () => {
    endObserver?.disconnect();
    atBottom = false;

    items = Array.from(affix.querySelectorAll('a[href^="#"]'))
      .map((link) => {
        const raw = link.getAttribute('href').slice(1);
        const target = document.getElementById(decodeURIComponent(raw)) || document.getElementById(raw);
        return target ? { link, target } : null;
      })
      .filter(Boolean);

    setupHeadingObserver();

    if (items.length > 0 && typeof IntersectionObserver !== 'undefined') {
      const endTarget = document.querySelector('footer');
      if (endTarget) {
        endObserver = new IntersectionObserver((entries) => {
          atBottom = entries.some((e) => e.isIntersecting) && window.scrollY > 0;
          updateActive();
        }, { threshold: 0.5 });
        endObserver.observe(endTarget);
      }
    }

    updateActive();
  };

  if (affixCol) {
    affix.addEventListener('click', (event) => {
      if (event.target.closest('h5, .h5')) {
        affixCol.classList.toggle('affix-open');
        updateActive();
      } else if (event.target.closest('a[href^="#"]')) {
        closeDropdown();
      }
    });

    document.addEventListener('click', (event) => {
      if (!affixCol.contains(event.target)) {
        closeDropdown();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeDropdown();
      }
    });

    const tocOffcanvas = document.getElementById('tocOffcanvas');
    tocOffcanvas?.addEventListener('show.bs.offcanvas', closeDropdown);
  }

  collapsedQuery.addEventListener('change', () => {
    if (!collapsedQuery.matches) {
      affixCol?.classList.remove('affix-open');
    }
    updateActive();
  });

  stickyOffsets?.onChange(() => {
    if (items.length > 0) {
      setupHeadingObserver();
    }
  });

  const affixObserver = new MutationObserver(() => {
    if (affix.querySelector('a[href^="#"]')) {
      affixObserver.disconnect();
      stickyOffsets?.refresh();
      setupObservers();
    }
  });
  affixObserver.observe(affix, { childList: true, subtree: true });

  setupObservers();
}

/**
 * Move site navigation, theme switcher, and search inside #tocOffcanvas on small
 * screens so everything lives in one drawer, and restore them on desktop.
 */
function initMobileNav() {
  const navpanel = document.getElementById('navpanel');
  const mobileSlot = document.getElementById('tocMobileNav');
  const navbar = document.getElementById('navbar');
  const fontSizeToggle = document.getElementById('fontSizeToggle');
  const docsearch = document.getElementById('docsearch');
  const tocOffcanvas = document.getElementById('tocOffcanvas');
  if (!navpanel || !mobileSlot || !navbar || !docsearch) return;

  const mobileQuery = window.matchMedia('(width < 768px)');

  const sync = () => {
    if (mobileQuery.matches) {
      mobileSlot.append(navbar, docsearch, ...(fontSizeToggle ? [fontSizeToggle] : []));
    } else {
      navpanel.append(navbar, ...(fontSizeToggle ? [fontSizeToggle] : []), docsearch);
    }
  };

  sync();
  mobileQuery.addEventListener('change', sync);

  docsearch.addEventListener('click', () => {
    if (tocOffcanvas?.classList.contains('show')) {
      tocOffcanvas.querySelector('[data-bs-dismiss="offcanvas"]')?.click();
    }
  }, true);
}

function initCopyMarkdown() {
  for (const btn of document.querySelectorAll('.copy-md-btn')) {
    btn.addEventListener('click', async () => {
      const mdUrl = btn.dataset.mdUrl;
      if (!mdUrl) return;
      const defaultLabel = btn.dataset.defaultLabel || btn.textContent;
      btn.dataset.defaultLabel = defaultLabel;

      try {
        const res = await fetch(mdUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const md = await res.text();
        await navigator.clipboard.writeText(md);
        btn.textContent = 'Copied!';
      } catch {
        btn.textContent = 'Copy failed';
      }

      clearTimeout(Number(btn.dataset.resetTimer || 0));
      const timerId = setTimeout(() => {
        btn.textContent = defaultLabel;
      }, 1800);
      btn.dataset.resetTimer = String(timerId);
    });
  }
}

/**
 * Sync static theme icon and remove pre-rendered static navbar markup as soon
 * as DocFX hydrates #navbar (runs in a microtask before paint, preventing blink).
 */
function initNavbarHydration() {
  const navbarEl = document.getElementById('navbar');
  if (!navbarEl) return;

  const removeStatic = () => {
    if (!navbarEl.querySelector(':scope > .navbar-nav:not([data-static-nav])')) {
      return false;
    }
    for (const el of navbarEl.querySelectorAll('[data-static-nav]')) {
      el.remove();
    }
    return true;
  };

  if (removeStatic()) return;

  const observer = new MutationObserver(() => {
    if (removeStatic()) {
      observer.disconnect();
    }
  });
  observer.observe(navbarEl, { childList: true });
}

/**
 * Toggle root font size between larger (106.25%, default) and browser default (100%).
 */
function initFontSizeToggle() {
  const btn = document.getElementById('fontSizeToggle');
  if (!btn) return;

  const apply = (size) => {
    const normalized = size === 'small' ? 'small' : 'large';
    document.documentElement.setAttribute('data-font-size', normalized);
    const isLarge = normalized === 'large';
    btn.setAttribute('aria-pressed', String(isLarge));
    btn.title = isLarge ? 'Switch to default font size' : 'Switch to larger font size';
  };

  apply(document.documentElement.getAttribute('data-font-size'));

  btn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-font-size');
    const next = current === 'small' ? 'large' : 'small';
    apply(next);
    try {
      localStorage.setItem('font-size', next);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  });
}

/**
 * Move .affix-actions to the bottom of .content when the right rail collapses
 * into the top sticky bar (<= 1140px), and restore it to .affix on desktop.
 */
function initResponsiveAffixActions() {
  const affixCol = document.querySelector('.main-columns > .affix');
  const contentCol = document.querySelector('.main-columns > .content');
  const actions = affixCol?.querySelector(':scope > .affix-actions');
  if (!affixCol || !contentCol || !actions) return;

  const collapsedQuery = window.matchMedia('(max-width: 1140px)');
  const sync = () => {
    if (collapsedQuery.matches) {
      contentCol.append(actions);
    } else {
      affixCol.append(actions);
    }
  };

  sync();
  collapsedQuery.addEventListener('change', sync);
}

function initCustom() {
  initNavbarHydration();
  initFontSizeToggle();
  const stickyOffsets = initStickyOffsets();
  initInitialHashAlignment(stickyOffsets);
  initMobileNav();
  initToc();
  initAffix(stickyOffsets);
  initResponsiveAffixActions();
  initCopyMarkdown();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCustom);
} else {
  initCustom();
}

export default {
  defaultTheme: 'auto',
  iconLinks: [],
  configureHljs(hljs) {
    hljs.registerLanguage('plain', () => ({
      contains: [
        { begin: /[a-z]+:\/\/\S+/i },
        { className: 'comment', begin: /\/\//, end: /$/ }
      ]
    }));

    for (const code of document.querySelectorAll('pre code')) {
      if (!/\b(?:lang-|language-|nohighlight\b)/.test(code.className)) {
        code.classList.add('language-plain');
      }
    }
  }
};

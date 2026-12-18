const AFFIX_SCROLL_OFFSET = 150;

/**
 * Sync --docs-header-height to the actual sticky <header> height so sidebars
 * never jump when scrolling begins.
 */
function initHeaderOffset() {
  const header = document.querySelector('body > header');
  if (!header) return;

  let lastHeight = -1;
  const update = (h) => {
    const rounded = Math.round(h);
    if (rounded !== lastHeight) {
      lastHeight = rounded;
      document.documentElement.style.setProperty('--docs-header-height', `${rounded}px`);
    }
  };

  update(header.getBoundingClientRect().height);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver((entries) => {
      for (const entry of entries) {
        update(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
      }
    }).observe(header);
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
 * Highlight the current top section in #affix ("IN THIS ARTICLE") while scrolling.
 */
function initAffix() {
  const affix = document.getElementById('affix');
  const affixCol = affix?.closest('.affix');
  if (!affix) return;

  let items = [];
  let headingObserver = null;
  let endObserver = null;
  let atBottom = false;
  const passed = new Set();
  const collapsedQuery = window.matchMedia('(max-width: 1140px)');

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
      if (!heading.dataset.defaultTitle) {
        heading.dataset.defaultTitle = heading.textContent.trim();
      }
      const isCollapsedBar = collapsedQuery.matches && !affixCol?.classList.contains('affix-open');
      const nextTitle = isCollapsedBar ? current.link.textContent.trim() : heading.dataset.defaultTitle;
      if (heading.textContent !== nextTitle) {
        heading.textContent = nextTitle;
      }
    }
  };

  const setupObservers = () => {
    headingObserver?.disconnect();
    endObserver?.disconnect();
    passed.clear();
    atBottom = false;

    items = Array.from(affix.querySelectorAll('a[href^="#"]'))
      .map((link) => {
        const raw = link.getAttribute('href').slice(1);
        const target = document.getElementById(decodeURIComponent(raw)) || document.getElementById(raw);
        return target ? { link, target } : null;
      })
      .filter(Boolean);

    if (items.length === 0 || typeof IntersectionObserver === 'undefined') {
      updateActive();
      return;
    }

    headingObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.boundingClientRect.top <= AFFIX_SCROLL_OFFSET) {
          passed.add(entry.target);
        } else {
          passed.delete(entry.target);
        }
      }
      updateActive();
    }, { rootMargin: `-${AFFIX_SCROLL_OFFSET}px 0px 0px 0px`, threshold: 0 });

    for (const item of items) {
      headingObserver.observe(item.target);
    }

    const endTarget = document.querySelector('.contribution') || document.querySelector('footer');
    if (endTarget) {
      endObserver = new IntersectionObserver((entries) => {
        atBottom = entries.some((e) => e.isIntersecting);
        updateActive();
      }, { threshold: 0.9 });
      endObserver.observe(endTarget);
    }

    updateActive();
  };

  if (affixCol) {
    affix.addEventListener('click', (event) => {
      if (event.target.closest('h5, .h5')) {
        affixCol.classList.toggle('affix-open');
        updateActive();
      } else if (event.target.closest('a[href^="#"]')) {
        affixCol.classList.remove('affix-open');
        updateActive();
      }
    });
  }

  collapsedQuery.addEventListener('change', updateActive);

  const affixObserver = new MutationObserver(() => {
    if (affix.querySelector('a[href^="#"]')) {
      affixObserver.disconnect();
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

function initCustom() {
  initNavbarHydration();
  initFontSizeToggle();
  initHeaderOffset();
  initMobileNav();
  initToc();
  initAffix();
  initCopyMarkdown();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCustom);
} else {
  initCustom();
}

export default {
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

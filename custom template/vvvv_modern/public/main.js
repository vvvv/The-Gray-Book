const AFFIX_SCROLL_OFFSET = 150;

/**
 * Sync --docs-header-height to the actual sticky <header> height so sidebars
 * never jump when scrolling begins.
 */
function initHeaderOffset() {
  const header = document.querySelector('body > header');
  if (!header) return;

  const update = () => {
    const height = header.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--docs-header-height', `${height}px`);
  };

  update();
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(update).observe(header);
  }
}

/**
 * Respect explicit HTML height attributes (overridden by docfx.min.css)
 * and tag standalone images + captions with clean layout classes.
 */
function initImages() {
  for (const img of document.querySelectorAll('article img')) {
    const height = img.getAttribute('height');
    if (height && /^\d+$/.test(height) && !img.hasAttribute('data-intrinsic-size')) {
      img.style.maxHeight = `${height}px`;
      img.style.height = 'auto';
      img.style.width = 'auto';
    }

    const parent = img.parentElement;
    const isDirect = parent?.tagName === 'ARTICLE';
    const isSoleInP = parent?.tagName === 'P' && parent.textContent.trim() === '' && parent.children.length === 1;
    if (!isDirect && !isSoleInP) continue;

    img.classList.add('img-standalone');
    const block = isSoleInP ? parent : img;
    block.classList.add('img-block');

    const next = block.nextElementSibling;
    const isCenterCaption = next?.tagName === 'CENTER' && !next.querySelector('img');
    const isEmCaption = next?.tagName === 'P'
      && next.children.length === 1
      && next.firstElementChild.tagName === 'EM'
      && next.textContent.trim() === next.firstElementChild.textContent.trim();

    if (isCenterCaption || isEmCaption) {
      block.classList.add('has-caption');
      next.classList.add('img-caption');
    }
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
      if (navbarEl.querySelector('.navbar-nav')) {
        syncBreadcrumb(toc);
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

  let ticking = false;
  let items = [];

  const collectItems = () => {
    items = Array.from(affix.querySelectorAll('a[href^="#"]'))
      .map((link) => {
        const raw = link.getAttribute('href').slice(1);
        const target = document.getElementById(decodeURIComponent(raw)) || document.getElementById(raw);
        return target ? { link, target } : null;
      })
      .filter(Boolean);
  };

  const updateActive = () => {
    ticking = false;
    if (items.length === 0) return;

    let current = items[0];
    for (const item of items) {
      if (item.target.getBoundingClientRect().top <= AFFIX_SCROLL_OFFSET) {
        current = item;
      } else {
        break;
      }
    }

    if (window.innerHeight + Math.ceil(window.scrollY) >= document.documentElement.scrollHeight - 2) {
      current = items[items.length - 1];
    }

    for (const item of items) {
      item.link.classList.toggle('active', item === current);
    }

    const heading = affix.querySelector('h5, .h5');
    if (heading) {
      if (!heading.dataset.defaultTitle) {
        heading.dataset.defaultTitle = heading.textContent.trim();
      }
      const isCollapsedBar = window.innerWidth <= 1140 && !affixCol?.classList.contains('affix-open');
      const nextTitle = isCollapsedBar ? current.link.textContent.trim() : heading.dataset.defaultTitle;
      if (heading.textContent !== nextTitle) {
        heading.textContent = nextTitle;
      }
    }
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateActive);
  };

  const affixObserver = new MutationObserver(() => {
    collectItems();
    if (items.length > 0) {
      affixObserver.disconnect();
      updateActive();
    }
  });
  affixObserver.observe(affix, { childList: true, subtree: true });

  collectItems();
  updateActive();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
}

/**
 * Allow wrapping only on unusually long inline code spans so short flags and
 * identifiers (e.g. --nuget-path) never break across lines.
 */
function initInlineCode() {
  for (const code of document.querySelectorAll('article :not(pre) > code')) {
    if (code.textContent.length > 40) {
      code.classList.add('code-wrap');
    }
  }
}

/**
 * Move site navigation, theme switcher, and search inside #tocOffcanvas on small
 * screens so everything lives in one drawer, and restore them on desktop.
 */
function initMobileNav() {
  const navpanel = document.getElementById('navpanel');
  const mobileSlot = document.getElementById('tocMobileNav');
  const navbar = document.getElementById('navbar');
  const docsearch = document.getElementById('docsearch');
  const tocOffcanvas = document.getElementById('tocOffcanvas');
  if (!navpanel || !mobileSlot || !navbar || !docsearch) return;

  const mobileQuery = window.matchMedia('(width < 768px)');

  const sync = () => {
    if (mobileQuery.matches) {
      mobileSlot.append(navbar, docsearch);
    } else {
      navpanel.append(navbar, docsearch);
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

function initCustom() {
  initHeaderOffset();
  initMobileNav();
  initImages();
  initInlineCode();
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

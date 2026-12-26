/**
 * Slopstrap theme runtime — integrates a selectable "Slopstrap" option into
 * DocFX's theme dropdown and cleanly mounts/unmounts all ambient DOM effects
 * and landing showcase bands (stats, marquee, fake testimonials, prose tabs).
 */
let initialized = false;

export function initSlopTheme(cssHref = new URL('./slop.css', import.meta.url).href) {
  if (initialized) return;
  initialized = true;

  const ensureSlopStylesheet = () => {
    if (!cssHref || document.querySelector('link[data-slop-stylesheet]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = cssHref;
    link.dataset.slopStylesheet = 'true';
    document.head.appendChild(link);
  };
  const SLOP_LOGOS = [
    { name: 'OpenAI', style: 'letter-spacing:-0.02em;font-weight:700', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>' },
    { name: 'ANTHROPIC', style: 'letter-spacing:0.14em;font-weight:700;font-size:0.9rem', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.827 3.52h3.603L24 20h-3.603l-6.57-16.48zm-7.258 0h3.767L16.906 20h-3.674l-1.343-3.461H5.017l-1.344 3.46H0L6.57 3.522zm4.132 9.959L8.453 7.687 6.205 13.48H10.7z"/></svg>' },
    { name: 'Vercel', style: 'letter-spacing:-0.03em;font-weight:800', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M24 22.525H0l12-21.05 12 21.05z"/></svg>' },
    { name: 'stripe', style: 'letter-spacing:-0.04em;font-weight:800;font-size:1.18rem', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.976 9.15c-2.172-.756-3.336-1.26-3.336-2.424 0-.852.792-1.38 2.136-1.38 2.028 0 4.092.816 5.616 1.848V2.85C16.924 2.118 15.028 1.5 12.78 1.5 8.1 1.5 5 3.972 5 7.62c0 3.732 2.112 5.172 5.4 6.36 2.304.828 3.072 1.344 3.072 2.376 0 .972-.9 1.608-2.52 1.608-2.16 0-4.608-1.02-6.528-2.31v5.352c2.04.912 4.416 1.488 6.9 1.488 4.872 0 8.04-2.376 8.04-6.228.024-3.792-2.22-5.148-5.396-6.144z"/></svg>' },
    { name: 'Y Combinator', style: 'letter-spacing:-0.02em;font-weight:700', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M0 24V0h24v24H0zM10.8 13.7V19h2.4v-5.3L18 5h-2.7l-3.3 6.3L8.7 5H6l4.8 8.7z"/></svg>' },
    { name: 'supabase', style: 'letter-spacing:-0.03em;font-weight:700', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.362 9.354H12V.396a.396.396 0 0 0-.716-.233L2.203 12.424l-.401.562a1.04 1.04 0 0 0 .836 1.638H12v8.958c0 .315.375.476.596.252l9.081-9.358.376-.411a1.04 1.04 0 0 0-.091-1.351z"/></svg>' },
    { name: 'Figma', style: 'letter-spacing:-0.02em;font-weight:700', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148z"/><circle cx="15.852" cy="13.471" r="3.75" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' },
    { name: 'Linear', style: 'letter-spacing:-0.02em;font-weight:700', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2.28 13.72a9.97 9.97 0 0 0 8 8l-8-8zm-.26-3.17L13.45 22a10.02 10.02 0 0 0 2.09-.65L2.65 8.46a10.02 10.02 0 0 0-.63 2.09zm1.58-4.14 14 14a10.08 10.08 0 0 0 1.56-1.26L4.86 4.85A10.08 10.08 0 0 0 3.6 6.41zM6.4 3.61 20.39 17.6A10 10 0 0 0 6.4 3.61z"/></svg>' },
    { name: 'Framer', style: 'letter-spacing:-0.02em;font-weight:700', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 0h16v8h-8zM4 8h8l8 8H4zM4 16h8v8z"/></svg>' },
    { name: 'GitHub', style: 'letter-spacing:-0.02em;font-weight:700', svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>' }
  ];

  const SLOP_TESTIMONIALS = [
    { name: 'Dr. Sarah Chen', initials: 'SC', role: 'VP of Product at NexusAI', avatarBg: 'linear-gradient(135deg, #6366f1, #a855f7)', borderClass: 'slop-border-l-purple', quote: 'This product or service radically accelerated our velocity while reducing pain points.' },
    { name: 'Marcus Vance', initials: 'MV', role: 'Founder & CEO at ApexFlow', avatarBg: 'linear-gradient(135deg, #ec4899, #8b5cf6)', borderClass: 'slop-border-l-cyan', quote: 'We integrated this solution into our existing stack and immediately unlocked 10x synergy across key stakeholders.' },
    { name: 'Elena Rostova', initials: 'ER', role: 'Head of Growth at QuantumScale', avatarBg: 'linear-gradient(135deg, #06b6d4, #10b981)', borderClass: 'slop-border-l-emerald', quote: 'It\u2019s not just an offering \u2014 it\u2019s a game-changing paradigm shift that seamlessly empowers modern teams to do more with less.' }
  ];

  const SLOP_PROSE = {
    saas: [
      'In today\u2019s rapidly evolving operational landscape, modern teams don\u2019t suffer from a shortage of tools \u2014 they suffer from a shortage of alignment. Here\u2019s the thing: your stack isn\u2019t just software; it\u2019s the living tapestry through which velocity, clarity, and outcomes quietly converge. We don\u2019t just manage workflows \u2014 we orchestrate a frictionless, end-to-end ecosystem where every stakeholder stays effortlessly synchronized across every surface where work happens.',
      'That\u2019s not a dashboard upgrade. That\u2019s a fundamental rethinking of how ambitious organizations navigate complexity at scale. From seamless cross-functional handoffs to deeply intuitive visibility, our holistic platform serves as a testament to one simple truth \u2014 when friction disappears, momentum compounds. No silos. No guesswork. Just measurable alignment, quietly delivered.'
    ],
    ai: [
      'We stand at a pivotal inflection point where intelligence is no longer something you visit in a tab \u2014 it\u2019s something that quietly thinks alongside your entire organization. Here\u2019s where it gets interesting: it\u2019s not just about generating tokens; it\u2019s about unlocking a deeply contextual substrate that reasons, adapts, and orchestrates across the full tapestry of enterprise knowledge. Every prompt becomes an intention, and every intention becomes autonomous momentum.',
      'The quiet truth? Legacy automation was never built to navigate ambiguity. Our agentic foundation bridges the gap between raw compute and human-centric clarity \u2014 seamlessly transforming fragmented signals into resilient, auditable, and remarkably scalable intelligence. It\u2019s not just a model layer. It\u2019s the cognitive fabric of what comes next, relentlessly humming in the background.'
    ],
    fintech: [
      'Money was never meant to wait for business hours \u2014 yet the global financial landscape still runs on rails designed for a slower century. Here\u2019s the thing: modern liquidity isn\u2019t just a balance sheet line item; it\u2019s a living, breathing orchestration of trust, velocity, and regulatory elegance. Our frictionless infrastructure quietly reconciles complexity in real time, empowering forward-thinking institutions to move capital with precision, transparency, and zero hesitation.',
      'That\u2019s not incremental optimization \u2014 that\u2019s a holistic reimagining of how value traverses borders, ledgers, and ecosystems. By delving beneath legacy settlement bottlenecks, our platform serves as a resilient foundation where compliance, speed, and customer delight coexist seamlessly. No opaque fees. No brittle handoffs. Just programmable financial certainty, built for the cadence of tomorrow.'
    ],
    robotics: [
      'For decades, software lived behind glass while the physical world waited patiently for its own inflection point. Here\u2019s the thing: embodied autonomy isn\u2019t just about actuators and torque \u2014 it\u2019s about quietly weaving intelligence into the tactile tapestry of warehouses, factories, and real-world spaces. Our kinematic stack seamlessly bridges perception, dexterity, and spatial intuition so machines don\u2019t merely execute instructions; they navigate reality with remarkable grace.',
      'The quiet truth? Rigid automation breaks the moment the floor plan changes. That\u2019s why our adaptive fleet architecture stands at the intersection of rugged reliability, closed-loop learning, and human-first collaboration \u2014 turning unpredictable environments into orchestrated, repeatable throughput at scale. No cages. No brittle scripts. Just physical-world momentum, effortlessly deployed.'
    ],
    devices: [
      'Technology is at its most transformative when it quietly recedes into the rhythm of daily life. Here\u2019s where it gets interesting: hardware isn\u2019t just anodized aluminum and silicon \u2014 it\u2019s an intimate, tactile canvas where industrial craft, ambient intelligence, and human intention seamlessly converge. Every millimeter of our flagship architecture is thoughtfully sculpted to deliver a frictionless, deeply personal experience that feels less like a gadget and more like an extension of your nervous system.',
      'That\u2019s not a spec bump \u2014 that\u2019s a holistic redefinition of how form, endurance, and responsiveness coexist in the palm of your hand. From whisper-quiet thermal elegance to all-day battery serenity, every detail serves as a quiet testament to obsessive engineering without the noise. No clutter. No compromise. Just pure, effortless presence, wherever your journey unfolds.'
    ],
    defense: [
      'In an increasingly contested multipolar landscape, deterrence is no longer measured solely in legacy tonnage \u2014 it is measured in decision advantage at the tactical edge. Here\u2019s the thing: sovereign resilience isn\u2019t just about hardware; it\u2019s about quietly orchestrating a unified, software-defined tapestry of sensors, autonomy, and mission-critical clarity across every domain. Our battle-tested ecosystem seamlessly compresses the kill chain from hours to milliseconds, empowering operators with decisive, resilient, and mission-ready certainty.',
      'The quiet truth? Yesterday\u2019s procurement cycles cannot navigate tomorrow\u2019s asymmetric threats. Standing at the intersection of autonomous precision, zero-trust interoperability, and ruggedized scalability, our platform serves as a foundational force multiplier for allied readiness \u2014 delivering frictionless situational awareness when every second carries strategic weight. No blind spots. No latency. Just asymmetric peace through orchestrated superiority.'
    ]
  };

  const getThemePref = () => {
    try {
      return localStorage.getItem('theme') || 'auto';
    } catch {
      return 'auto';
    }
  };

  const prefersReducedMotion = () =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const sparkleBurst = (x, y, count = 12) => {
    if (prefersReducedMotion()) return;
    const emojis = ['\u2728', '\u26A1', '\uD83D\uDE80', '\uD83D\uDC9C', '\uD83E\uDD16', '\uD83C\uDF1F'];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'slop-sparkle-particle';
      p.textContent = emojis[i % emojis.length];
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const dist = 35 + Math.random() * 65;
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--ty', `${Math.sin(angle) * dist - 20}px`);
      p.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 240)}deg`);
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 920);
    }
  };

  let slopActive = false;
  let wrappedSpans = [];
  let counterObserver = null;
  let spotlightHandler = null;

  const wrapLastWord = (el, className) => {
    if (!el || el.querySelector('[data-slop-wrapped]')) return;
    const textNodes = [];
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim().length > 0) {
        textNodes.push(node);
      }
    }
    if (textNodes.length === 0) return;
    const targetNode = textNodes[textNodes.length - 1];
    const value = targetNode.nodeValue;
    const trimmedRight = value.trimEnd();
    const trailing = value.slice(trimmedRight.length);
    const match = trimmedRight.match(/^(.*?)(\s+)(\S+)$/);
    if (!match) return;

    const span = document.createElement('span');
    span.className = className;
    span.setAttribute('data-slop-wrapped', 'true');
    span.textContent = match[3];

    const frag = document.createDocumentFragment();
    frag.appendChild(document.createTextNode(match[1] + match[2]));
    frag.appendChild(span);
    if (trailing) frag.appendChild(document.createTextNode(trailing));
    targetNode.replaceWith(frag);
    wrappedSpans.push(span);
  };

  const wrapSpecificWord = (el, word, className) => {
    if (!el || el.querySelector(`[data-slop-wrapped].${className.split(' ')[0]}`)) return;
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const idx = node.nodeValue.toLowerCase().indexOf(word.toLowerCase());
      if (idx === -1) continue;
      const before = node.nodeValue.slice(0, idx);
      const matched = node.nodeValue.slice(idx, idx + word.length);
      const after = node.nodeValue.slice(idx + word.length);
      const span = document.createElement('span');
      span.className = className;
      span.setAttribute('data-slop-wrapped', 'true');
      span.textContent = matched;
      const frag = document.createDocumentFragment();
      if (before) frag.appendChild(document.createTextNode(before));
      frag.appendChild(span);
      if (after) frag.appendChild(document.createTextNode(after));
      node.replaceWith(frag);
      wrappedSpans.push(span);
      return;
    }
  };

  const animateCounter = (el) => {
    if (el.dataset.slopCounted === 'true') return;
    el.dataset.slopCounted = 'true';
    const raw = el.getAttribute('data-slop-count') || el.textContent.trim();
    const match = raw.match(/^([^0-9.-]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
    if (!match) {
      el.textContent = raw;
      return;
    }
    const prefix = match[1];
    const target = parseFloat(match[2]);
    const suffix = match[3];
    const decimals = (match[2].split('.')[1] || '').length;
    if (prefersReducedMotion()) {
      el.textContent = raw;
      return;
    }
    const duration = 1400;
    const start = performance.now();
    const tick = (now) => {
      if (!slopActive) return;
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = `${prefix}${(target * eased).toFixed(decimals)}${suffix}`;
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = raw;
      }
    };
    requestAnimationFrame(tick);
  };

  const buildLandingShowcase = (article) => {
    const hero = article.querySelector('.landing-hero');
    if (hero) {
      const marqueeWrap = document.createElement('div');
      marqueeWrap.className = 'slop-marquee-wrap';
      marqueeWrap.setAttribute('data-slop-injected', 'true');
      const logosHtml = SLOP_LOGOS.map(
        (l) => `<span class="slop-marquee-logo" style="${l.style}">${l.svg}<span>${l.name}</span></span>`
      ).join('');
      marqueeWrap.innerHTML =
        '<div class="slop-showcase-label">Trusted by innovative teams at the world\u2019s leading companies</div>' +
        `<div class="slop-marquee"><div class="slop-marquee-track">${logosHtml}${logosHtml}</div></div>`;
      hero.insertAdjacentElement('afterend', marqueeWrap);
    }

    const statsBand = document.createElement('section');
    statsBand.className = 'slop-showcase-band';
    statsBand.setAttribute('data-slop-injected', 'true');
    statsBand.innerHTML =
      '<div class="slop-showcase-label">Live Telemetry (Completely Unverified)</div>' +
      '<div class="slop-grid-4">' +
      '<div class="slop-card slop-stat-card slop-border-l-purple"><div class="slop-stat-value" data-slop-count="99.99%">99.99%</div><div class="slop-stat-label">Patch Uptime</div><span class="slop-stat-delta">\u25B2 +0.04% MoM</span></div>' +
      '<div class="slop-card slop-stat-card slop-border-l-cyan"><div class="slop-stat-value" data-slop-count="14.8M+">14.8M+</div><div class="slop-stat-label">Nodes Linked</div><span class="slop-stat-delta">\u25B2 +420% YoY</span></div>' +
      '<div class="slop-card slop-stat-card slop-border-l-emerald"><div class="slop-stat-value" data-slop-count="847K">847K</div><div class="slop-stat-label">Shaders Compiled</div><span class="slop-stat-delta"><span class="slop-dot slop-dot-green" style="width:0.35rem;height:0.35rem"></span> Live</span></div>' +
      '<div class="slop-card slop-stat-card slop-border-l-pink"><div class="slop-stat-value" data-slop-count="0">0</div><div class="slop-stat-label">Unhandled Nulls</div><span class="slop-stat-delta">\u2713 Certified</span></div>' +
      '</div>';
    article.appendChild(statsBand);

    const testimonialsBand = document.createElement('section');
    testimonialsBand.className = 'slop-showcase-band';
    testimonialsBand.setAttribute('data-slop-injected', 'true');
    const cardsHtml = SLOP_TESTIMONIALS.map(
      (t) =>
        `<article class="slop-card slop-testimonial ${t.borderClass}">` +
        '<div>' +
        '<div class="slop-row-between"><span class="slop-stars" aria-label="5 out of 5 stars">\u2605\u2605\u2605\u2605\u2605</span><span class="slop-badge slop-badge-emerald">\u2713 Verified Human</span></div>' +
        `<p class="slop-quote">\u201C${t.quote}\u201D</p>` +
        '</div>' +
        '<div class="slop-author">' +
        `<div class="slop-avatar" style="background:${t.avatarBg}">${t.initials}</div>` +
        `<div><div class="slop-author-name">${t.name} <span class="slop-dot slop-dot-green" style="width:0.4rem;height:0.4rem" title="Online"></span></div><div class="slop-author-role">${t.role}</div></div>` +
        '</div></article>'
    ).join('');
    testimonialsBand.innerHTML =
      '<div class="slop-showcase-label">What Synthetic Thought Leaders Say</div>' +
      `<div class="slop-grid-3">${cardsHtml}</div>`;
    article.appendChild(testimonialsBand);

    const proseBand = document.createElement('section');
    proseBand.className = 'slop-showcase-band';
    proseBand.setAttribute('data-slop-injected', 'true');
    proseBand.innerHTML =
      '<div class="slop-showcase-label">Extraneous Body Copy That Almost Makes Sense</div>' +
      '<div class="slop-card slop-border-l-purple">' +
      '<div class="slop-row-between">' +
      '<div class="slop-tabs" role="tablist" aria-label="Select industry">' +
      '<button type="button" class="slop-tab is-active" data-prose-industry="saas">SaaS</button>' +
      '<button type="button" class="slop-tab" data-prose-industry="ai">AI</button>' +
      '<button type="button" class="slop-tab" data-prose-industry="fintech">FinTech</button>' +
      '<button type="button" class="slop-tab" data-prose-industry="robotics">Robotics</button>' +
      '<button type="button" class="slop-tab" data-prose-industry="devices">Devices</button>' +
      '<button type="button" class="slop-tab" data-prose-industry="defense">Defense</button>' +
      '</div>' +
      '<div class="slop-tabs" role="tablist" aria-label="Paragraph count">' +
      '<button type="button" class="slop-tab" data-prose-count="1">1 \u00B6</button>' +
      '<button type="button" class="slop-tab is-active" data-prose-count="2">2 \u00B6</button>' +
      '</div>' +
      '</div>' +
      '<div class="slop-prose" data-slop-prose-out></div>' +
      '</div>';
    article.appendChild(proseBand);

    let activeIndustry = 'saas';
    let activeCount = 2;
    const proseOut = proseBand.querySelector('[data-slop-prose-out]');
    const renderProse = () => {
      const bank = SLOP_PROSE[activeIndustry] || SLOP_PROSE.saas;
      proseOut.innerHTML = bank.slice(0, activeCount).map((p) => `<p>${p}</p>`).join('');
    };
    renderProse();

    proseBand.addEventListener('click', (e) => {
      const indBtn = e.target.closest('[data-prose-industry]');
      if (indBtn) {
        activeIndustry = indBtn.getAttribute('data-prose-industry');
        for (const b of proseBand.querySelectorAll('[data-prose-industry]')) {
          b.classList.toggle('is-active', b === indBtn);
        }
        renderProse();
        return;
      }
      const cntBtn = e.target.closest('[data-prose-count]');
      if (cntBtn) {
        activeCount = parseInt(cntBtn.getAttribute('data-prose-count'), 10) || 2;
        for (const b of proseBand.querySelectorAll('[data-prose-count]')) {
          b.classList.toggle('is-active', b === cntBtn);
        }
        renderProse();
      }
    });

    const counters = statsBand.querySelectorAll('[data-slop-count]');
    if ('IntersectionObserver' in window) {
      counterObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              animateCounter(entry.target);
              counterObserver.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.2 }
      );
      for (const el of counters) counterObserver.observe(el);
    } else {
      for (const el of counters) animateCounter(el);
    }
  };

  const mountSlop = () => {
    if (slopActive) return;
    slopActive = true;

    // Ambient floating orbs
    if (!document.querySelector('.slop-orb-layer[data-slop-injected]')) {
      const orbs = document.createElement('div');
      orbs.className = 'slop-orb-layer';
      orbs.setAttribute('data-slop-injected', 'true');
      orbs.setAttribute('aria-hidden', 'true');
      orbs.innerHTML =
        '<div class="slop-orb slop-orb-purple"></div>' +
        '<div class="slop-orb slop-orb-cyan"></div>' +
        '<div class="slop-orb slop-orb-pink"></div>' +
        '<div class="slop-orb slop-orb-emerald"></div>';
      document.body.prepend(orbs);
    }

    // Blinking navbar status indicator
    const navpanel = document.querySelector('.docs-header #navpanel');
    const fontToggle = document.getElementById('fontSizeToggle');
    if (navpanel && !navpanel.querySelector('.slop-status[data-slop-injected]')) {
      const status = document.createElement('span');
      status.className = 'slop-status';
      status.setAttribute('data-slop-injected', 'true');
      status.title = 'Connected to absolutely no backend';
      status.innerHTML = '<span class="slop-dot slop-dot-green"></span> All Systems Operational';
      navpanel.insertBefore(status, fontToggle || document.getElementById('docsearch') || null);
    }

    // Shimmering eyebrow pill above H1
    const article = document.querySelector('.content article');
    const isLanding = document.body.getAttribute('data-layout') === 'landing';
    if (article) {
      const h1 = article.querySelector('h1');
      if (h1 && !article.querySelector('.slop-pill[data-slop-injected]')) {
        const pill = document.createElement('div');
        pill.className = 'slop-pill slop-pill-shimmer';
        pill.setAttribute('data-slop-injected', 'true');
        pill.innerHTML = isLanding
          ? '<span class="slop-dot slop-dot-purple"></span> \u2728 vvvv gamma \u2014 Now with Agentic Workflows \u2192'
          : '<span class="slop-dot slop-dot-purple"></span> \u2728 AI-Accelerated Documentation';
        h1.parentNode.insertBefore(pill, h1);
      }

      // One arbitrary italic serif word on H1 and H2s
      if (h1) wrapLastWord(h1, 'slop-serif-emphasis');
      for (const h2 of article.querySelectorAll('h2')) {
        wrapLastWord(h2, 'slop-serif-emphasis');
      }

      if (isLanding) {
        const lead = article.querySelector('.landing-hero-lead');
        if (lead) wrapSpecificWord(lead, 'Started', 'slop-underline slop-underline-animated');
        buildLandingShowcase(article);
      }
    }

    // Subtle footer blinking dot
    const footerLinks = document.querySelector('.docs-footer-links');
    if (footerLinks && !footerLinks.querySelector('[data-slop-injected]')) {
      const vibes = document.createElement('span');
      vibes.className = 'slop-footer-slop';
      vibes.setAttribute('data-slop-injected', 'true');
      vibes.innerHTML = ' \u00B7 Vibes <span class="slop-dot slop-dot-red" aria-hidden="true"></span>';
      footerLinks.appendChild(vibes);
    }

    // Delegated cursor spotlight tracking on cards
    spotlightHandler = (e) => {
      const card = e.target.closest?.('.slop-card, .landing-card, .landing-course-card, .landing-dir-col, .next-article > div');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    };
    document.addEventListener('pointermove', spotlightHandler, { passive: true });
  };

  const unmountSlop = () => {
    if (!slopActive) return;
    slopActive = false;

    counterObserver?.disconnect();
    counterObserver = null;

    if (spotlightHandler) {
      document.removeEventListener('pointermove', spotlightHandler);
      spotlightHandler = null;
    }

    for (const span of wrappedSpans) {
      const parent = span.parentNode;
      if (parent) {
        span.replaceWith(document.createTextNode(span.textContent));
        parent.normalize();
      }
    }
    wrappedSpans = [];

    for (const el of document.querySelectorAll('[data-slop-injected]')) {
      el.remove();
    }
  };

  const syncToggleIcon = () => {
    const isSlop = getThemePref() === 'slop';
    for (const icon of document.querySelectorAll('#navbar form.icons .dropdown-toggle .bi')) {
      if (isSlop) {
        icon.className = 'bi bi-stars';
      }
    }
  };

  const applySlopState = (isSlop) => {
    const root = document.documentElement;
    if (isSlop) {
      ensureSlopStylesheet();
      root.setAttribute('data-theme-pref', 'slop');
      root.setAttribute('data-bs-theme', 'dark');
      root.setAttribute('data-slop-level', '3');
      mountSlop();
    } else {
      root.setAttribute('data-theme-pref', getThemePref());
      root.removeAttribute('data-slop-level');
      unmountSlop();
    }
    syncToggleIcon();
  };

  const enhanceThemeDropdown = () => {
    const form = document.querySelector('#navbar form.icons:not([data-static-nav])');
    if (!form) return;
    const menu = form.querySelector('.dropdown-menu');
    if (!menu) return;

    if (!menu.querySelector('[data-slop-theme-item]')) {
      const li = document.createElement('li');
      li.setAttribute('data-slop-theme-item', 'true');
      const a = document.createElement('a');
      a.className = 'dropdown-item';
      a.href = '#';
      a.innerHTML = '<i class="bi bi-stars"></i> Slopstrap';
      a.addEventListener('click', (e) => {
        e.preventDefault();
        try {
          localStorage.setItem('theme', 'slop');
        } catch {
          // Ignore storage errors in restricted contexts
        }
        applySlopState(true);
        sparkleBurst(e.clientX, e.clientY, 14);
      });
      li.appendChild(a);
      menu.appendChild(li);
    }

    if (!menu.dataset.slopExitBound) {
      menu.dataset.slopExitBound = 'true';
      menu.addEventListener('click', (e) => {
        const item = e.target.closest('.dropdown-item');
        if (!item || item.closest('[data-slop-theme-item]')) return;
        queueMicrotask(() => {
          const pref = getThemePref();
          applySlopState(pref === 'slop');
        });
      });
    }

    syncToggleIcon();
  };

  const start = () => {
    // Normalize data-bs-theme back to "dark" if DocFX sets it to "slop" on load
    const htmlObserver = new MutationObserver(() => {
      if (getThemePref() === 'slop' && document.documentElement.getAttribute('data-bs-theme') !== 'dark') {
        document.documentElement.setAttribute('data-bs-theme', 'dark');
        document.documentElement.setAttribute('data-theme-pref', 'slop');
      }
    });
    htmlObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });

    const navbarEl = document.getElementById('navbar');
    if (navbarEl) {
      const navbarObserver = new MutationObserver(() => {
        enhanceThemeDropdown();
        if (slopActive && getThemePref() !== 'slop') {
          applySlopState(false);
        }
      });
      navbarObserver.observe(navbarEl, { childList: true, subtree: true });
    }

    enhanceThemeDropdown();
    if (getThemePref() === 'slop') {
      applySlopState(true);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}

// Mobile nav toggle
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// Footer year
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Reveal sections on scroll (the hero's own elements animate in immediately via .reveal-up
// instead — they're above the fold already, nothing to "scroll into"). Each section still fades
// in as a whole via .reveal/.is-visible, same as before — but now, the moment a section
// intersects, its own real repeating items (cards, rows, tiles — scoped with querySelectorAll on
// entry.target, so each section only ever finds ITS OWN descendants) also get a staggered
// entrance via a second class, .reveal-item, so content appears one by one rather than as one
// flat block. Every selector below was checked against the real classes in index.html, not
// assumed — .stat (not .stat-tile), .recent-work-row span (plain spans, no extra class), etc.
const STAGGER_ITEM_SELECTOR = '.service-card, .work-card, .reel-card, .work-box, .product-card, .faq-item, .timeline-item, .stat, .recent-work-row span';
const STAGGER_STEP_S = 0.08;

const revealTargets = document.querySelectorAll('.section, .recent-work, .cta-band, .gallery-strip, .stats-strip');
revealTargets.forEach((el) => el.classList.add('reveal'));
document.querySelectorAll(STAGGER_ITEM_SELECTOR).forEach((el) => el.classList.add('reveal-item'));

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        entry.target.querySelectorAll(STAGGER_ITEM_SELECTOR).forEach((item, i) => {
          item.style.transitionDelay = `${i * STAGGER_STEP_S}s`;
          item.classList.add('is-visible');
        });
        // Only ever fires once per section — unobserving here is what guarantees the stagger
        // doesn't re-trigger on a later scroll back past the same section.
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1 }
);
revealTargets.forEach((el) => observer.observe(el));

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// Custom cursor — replaces the OS arrow and changes shape/label depending on what's under it.
// Position is set directly (no lag) so it reads as the actual cursor, not a trailing effect.
const customCursor = document.getElementById('customCursor');
const ccLabel = customCursor ? customCursor.querySelector('.cc-label') : null;
if (customCursor && hasFinePointer) {
  window.addEventListener('mousemove', (e) => {
    customCursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
  window.addEventListener('mousedown', () => customCursor.classList.add('is-pressed'));
  window.addEventListener('mouseup', () => customCursor.classList.remove('is-pressed'));

  function setCursorLabel(text) {
    if (ccLabel) ccLabel.textContent = text;
    customCursor.classList.add('is-hover');
    if (text) customCursor.classList.add('has-label'); else customCursor.classList.remove('has-label');
  }
  function clearCursorLabel() {
    customCursor.classList.remove('is-hover', 'has-label');
  }

  // Plain interactive elements — ring grows, no label
  document.querySelectorAll('a, button, input, select, textarea').forEach((el) => {
    el.addEventListener('mouseenter', () => setCursorLabel(''));
    el.addEventListener('mouseleave', clearCursorLabel);
  });
  // Elements that carry their own cursor label — set via data-cursor on the element
  document.querySelectorAll('[data-cursor]').forEach((el) => {
    el.addEventListener('mouseenter', () => setCursorLabel(el.dataset.cursor));
    el.addEventListener('mouseleave', clearCursorLabel);
  });
}

// Contact form → FormSubmit (formsubmit.co), the same free service the Request Resume pop-up uses:
// it emails each message to the inbox in the form's action URL, no server of our own needed.
// FormSubmit only replies after it has sent the email (often 5-20 s), so the thank-you shows as soon
// as it succeeds or after 2 s, while the request finishes in the background (keepalive). If the
// request is blocked outright (ad blocker etc.), fall back to a normal form post that returns here.
function wireFormspreeForm(form) {
  const statusEl = form.querySelector('.form-status');
  const submitBtn = form.querySelector('button[type="submit"]');
  const showOk = () => { if (statusEl) { statusEl.textContent = "Thanks, your message has been sent. I'll get back to you soon."; statusEl.className = 'form-status is-success'; } };
  if (location.hash === '#message-sent') {
    showOk();
    history.replaceState(null, '', location.pathname + location.search + '#contact');
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const name = form.name.value.trim(), email = form.email.value.trim(), message = form.message.value.trim();
    const fields = { name, email, message, _subject: `New portfolio message from ${name}`, _template: 'table', _captcha: 'false', _replyto: email };
    if (form._honey && form._honey.value) return; // bots fill the hidden field
    if (submitBtn) { submitBtn.disabled = true; submitBtn.dataset.label = submitBtn.textContent; submitBtn.textContent = 'Sending...'; }
    if (statusEl) { statusEl.textContent = ''; statusEl.className = 'form-status'; }
    try {
      const sendP = fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(fields),
        keepalive: true,
      }).then(async (res) => {
        const data = await res.json().catch(() => ({}));
        const activating = /activat/i.test(String(data.message || ''));
        if (!res.ok || !(String(data.success) === 'true' || activating)) throw new Error('send failed');
      });
      let shown = false;
      sendP.catch(() => {
        if (!shown || !statusEl) return;
        statusEl.textContent = "Sorry, that didn't go through. Please email ishranajeeb@gmail.com directly.";
        statusEl.className = 'form-status is-error';
      });
      await Promise.race([sendP, new Promise((r) => setTimeout(r, 2000))]);
      shown = true;
      showOk();
      form.reset();
    } catch {
      try {
        const plain = document.createElement('form');
        plain.method = 'POST'; plain.action = form.action.replace('/ajax/', '/'); plain.style.display = 'none';
        const back = location.href.split('#')[0] + '#message-sent';
        Object.entries({ ...fields, _next: back }).forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; plain.appendChild(i); });
        document.body.appendChild(plain); plain.submit();
        return;
      } catch {
        if (statusEl) { statusEl.textContent = "Couldn't send right now. Please email ishranajeeb@gmail.com directly."; statusEl.className = 'form-status is-error'; }
      }
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = submitBtn.dataset.label || 'Send Message'; }
    }
  });
}
document.querySelectorAll('.request-form, #quickContactForm').forEach(wireFormspreeForm);

// Portfolio category filter — All / Logo Design / Animation
const filterTabs = document.getElementById('filterTabs');
const portfolioGrid = document.getElementById('portfolioGrid');
if (filterTabs && portfolioGrid) {
  const cards = portfolioGrid.querySelectorAll('.work-card');
  filterTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-tab');
    if (!btn) return;
    filterTabs.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('is-active'));
    btn.classList.add('is-active');
    const filter = btn.dataset.filter;
    cards.forEach((card) => {
      const show = filter === 'all' || card.dataset.cat === filter;
      card.classList.toggle('is-hidden', !show);
    });
  });
}

// Showreel category filter — same pattern as the Portfolio one above, separate grid/tabs
const reelTabs = document.getElementById('reelTabs');
const reelGrid = document.getElementById('reelGrid');
if (reelTabs && reelGrid) {
  const cards = reelGrid.querySelectorAll('.reel-card');
  reelTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-tab');
    if (!btn) return;
    reelTabs.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('is-active'));
    btn.classList.add('is-active');
    const filter = btn.dataset.filter;
    cards.forEach((card) => {
      const show = filter === 'all' || card.dataset.cat === filter;
      card.classList.toggle('is-hidden', !show);
    });
  });
}

// Marquee — duplicate the track once so translateX(-50%) loops seamlessly with no visible seam.
const marqueeTrack = document.getElementById('marqueeTrack');
if (marqueeTrack) {
  marqueeTrack.insertAdjacentHTML('beforeend', marqueeTrack.innerHTML);
}

// Cursor glow — a soft blob that trails the pointer with a little lag, purely decorative.
const cursorGlow = document.querySelector('.cursor-glow');
if (cursorGlow && !prefersReducedMotion && window.matchMedia('(hover: hover)').matches) {
  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let x = targetX;
  let y = targetY;
  window.addEventListener('mousemove', (e) => {
    targetX = e.clientX;
    targetY = e.clientY;
    cursorGlow.classList.add('is-active');
  });
  (function animateGlow() {
    x += (targetX - x) * 0.12;
    y += (targetY - y) * 0.12;
    cursorGlow.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    requestAnimationFrame(animateGlow);
  })();
}

// Stats strip — odometer-style digit roll. Each digit of the target number gets its own
// .digit-col (a one-line-tall window) holding a .digit-track of all ten digits 0-9 stacked
// vertically; rolling to the target digit is just a translateY on that track, staggered slightly
// per column left-to-right so it reads as separate slot reels landing one after another, same
// spirit as the reference template's odometer counters. Built at runtime from data-count/
// data-suffix rather than hand-written in HTML, so the no-JS/first-paint text (the real number,
// already in the markup) stays the source of truth and JS only re-presents it.
const statNums = document.querySelectorAll('.stat-num');
if (statNums.length) {
  const buildDigitRoll = (el) => {
    const target = String(Math.round(Number(el.dataset.count || 0)));
    const suffix = el.dataset.suffix || '';
    if (prefersReducedMotion) { el.textContent = target + suffix; return; }

    el.textContent = '';
    const columns = [...target].map((digitChar) => {
      const col = document.createElement('span');
      col.className = 'digit-col';
      const track = document.createElement('span');
      track.className = 'digit-track';
      for (let d = 0; d <= 9; d++) {
        const item = document.createElement('span');
        item.textContent = String(d);
        track.appendChild(item);
      }
      col.appendChild(track);
      el.appendChild(col);
      return { track, digit: Number(digitChar) };
    });
    if (suffix) {
      const suffixEl = document.createElement('span');
      suffixEl.className = 'stat-suffix';
      suffixEl.textContent = suffix;
      el.appendChild(suffixEl);
    }

    requestAnimationFrame(() => {
      columns.forEach(({ track, digit }, i) => {
        track.style.transitionDelay = `${i * 0.12}s`;
        track.style.transform = `translateY(-${digit * 10}%)`;
      });
    });
  };
  const statObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          buildDigitRoll(entry.target);
          statObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );
  statNums.forEach((el) => statObserver.observe(el));
}

// FAQ accordion — one open at a time; max-height is set from the real scrollHeight so the
// collapse/expand transition in the CSS has a real pixel value to animate toward instead of
// `auto` (which can't be transitioned).
const faqList = document.getElementById('faqList');
if (faqList) {
  const items = faqList.querySelectorAll('.faq-item');
  const openItem = (item) => {
    item.classList.add('is-open');
    const answer = item.querySelector('.faq-answer');
    answer.style.maxHeight = `${answer.scrollHeight}px`;
  };
  const closeItem = (item) => {
    item.classList.remove('is-open');
    item.querySelector('.faq-answer').style.maxHeight = '0px';
  };
  items.forEach((item) => {
    const question = item.querySelector('.faq-question');
    if (item.classList.contains('is-open')) openItem(item);
    question.addEventListener('click', () => {
      const isOpen = item.classList.contains('is-open');
      items.forEach(closeItem);
      if (!isOpen) openItem(item);
    });
  });
  window.addEventListener('resize', () => {
    const open = faqList.querySelector('.faq-item.is-open .faq-answer');
    if (open) open.style.maxHeight = `${open.scrollHeight}px`;
  });
}

// 3D tilt on portfolio/product tiles — rotates toward the pointer, resets on leave. Now also
// covers the Services cards (class="service-card tilt"), so that section isn't inert next to
// everything else that responds on hover/tap.
if (!prefersReducedMotion && window.matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.tilt').forEach((el) => {
    const maxTilt = 10;
    el.addEventListener('mousemove', (e) => {
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.transform = `perspective(600px) rotateX(${(-py * maxTilt).toFixed(2)}deg) rotateY(${(px * maxTilt).toFixed(2)}deg)`;
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = 'perspective(600px) rotateX(0deg) rotateY(0deg)';
    });
  });
}

// Lightbox — clicking a Portfolio work-card or a Showreel reel-card opens a full detail view
// instead of going nowhere (both used to be dead `href="#"`/non-interactive elements). Reads the
// real title/category/year straight off whichever card was clicked (no separate data-* copy of
// the same content to keep in sync) and reuses the same background-image already set on that
// card's own media element.
const lightbox = document.getElementById('lightbox');
if (lightbox) {
  const lightboxMedia = document.getElementById('lightboxMedia');
  const lightboxName = document.getElementById('lightboxName');
  const lightboxMeta = document.getElementById('lightboxMeta');
  let lastFocused = null;

  function openLightbox(card) {
    const media = card.querySelector('.work-card-media, .reel-clip, .work-box-media');
    lightboxMedia.style.backgroundImage = media ? media.style.backgroundImage : '';

    const nameEl = card.querySelector('.work-card-name, .work-box-title');
    const name = nameEl
      ? nameEl.textContent
      : (card.querySelector('figcaption') ? card.querySelector('figcaption').lastChild.textContent.trim() : '');
    const cat = card.querySelector('.work-card-cat')
      ? card.querySelector('.work-card-cat').textContent
      : (card.querySelector('.cat-chip') ? card.querySelector('.cat-chip').textContent : '');
    const year = card.querySelector('.work-card-year') ? card.querySelector('.work-card-year').textContent : '';

    lightboxName.textContent = name;
    lightboxMeta.textContent = year ? `${cat} · ${year}` : cat;

    lastFocused = document.activeElement;
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    lightbox.querySelector('.lightbox-close').focus();
  }

  function closeLightbox() {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocused) lastFocused.focus();
  }

  document.querySelectorAll('.work-card, .reel-card, .work-box:not([data-link])').forEach((card) => {
    card.addEventListener('click', (e) => {
      e.preventDefault();
      openLightbox(card);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(card);
      }
    });
  });

  lightbox.querySelectorAll('[data-lightbox-close]').forEach((el) => el.addEventListener('click', closeLightbox));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox();
  });
}

// Hero title — per-character cycling loop (replaces an earlier whole-row-slides-as-one-block
// build). "Khairul" / "Ishra" / "Khairul" split into individual character columns, each its own
// tiny 3-row clipped window (same clip-and-translateY trick as the stat digit-roller), with a
// small per-column delay so the word-to-word change reads as a diagonal wave sweeping across the
// characters instead of the whole word sliding at once.
function setupHeroCharLoop() {
  const row = document.getElementById('heroCharRow');
  if (!row) return;

  const CHAR_DURATION = 0.35; // seconds — each character's own transition
  // 0, not a per-column delay — an earlier version staggered each column slightly (0.02s × column
  // index) to build a diagonal wave sweeping left-to-right across the letters; asked to make it
  // straight instead, so every column now transitions in perfect sync with no delay offset at all.
  const STAGGER_STEP = 0;
  const HOLD = 1000; // ms — how long a fully-settled word sits still before the next wave starts

  const words = ['Khairul', 'Ishra', 'Khairul'];
  const maxLen = Math.max(...words.map((w) => w.length));
  // Center-pad each word within maxLen (not right-pad-only) so a shorter word's actual letters
  // sit in the middle of the fixed-width column grid instead of flush against the left edge.
  const padded = words.map((w) => {
    const diff = maxLen - w.length;
    const leftPad = Math.floor(diff / 2);
    const rightPad = diff - leftPad;
    return ' '.repeat(leftPad) + w + ' '.repeat(rightPad);
  });

  const tracks = [];
  for (let i = 0; i < maxLen; i++) {
    const col = document.createElement('span');
    col.className = 'hero-char-col';
    // Same timing as this column's own track (set just below) so the box visibly narrowing or
    // widening to fit the incoming word's own letter-width happens in step with that letter
    // sliding into place, instead of the width snapping instantly while the glyph is still moving.
    col.style.transitionProperty = 'width';
    col.style.transitionDuration = `${CHAR_DURATION}s`;
    col.style.transitionTimingFunction = 'ease-out';
    col.style.transitionDelay = `${i * STAGGER_STEP}s`;
    const track = document.createElement('span');
    track.className = 'hero-char-track';
    track.style.transitionProperty = 'transform';
    track.style.transitionDuration = `${CHAR_DURATION}s`;
    track.style.transitionTimingFunction = 'ease-out';
    track.style.transitionDelay = `${i * STAGGER_STEP}s`;
    padded.forEach((word) => {
      const ch = document.createElement('span');
      ch.className = 'hero-char';
      ch.textContent = word[i];
      if (word[i] === '®') ch.classList.add('is-mark');
      track.appendChild(ch);
    });
    col.appendChild(track);
    row.appendChild(col);
    tracks.push(track);
  }

  const cols = tracks.map((t) => t.parentElement);

  // Forcing every column to one shared width (an earlier attempt at this) doesn't actually fix
  // uneven spacing — it just makes "I" sit centered in a box sized for "K" on EVERY row instead of
  // only some, since the shared width still has to accommodate the widest glyph that appears
  // anywhere in that column across all three words. The real fix: each column's width should track
  // ONLY the glyph of whichever word is currently showing, so "Khairul" gets Khairul's own natural
  // per-letter proportions and "Ishra®" gets its own — never averaged/maxed against the other
  // word's letters in that same column position. Measured via an isolated, invisible probe (cloned
  // with the real .hero-char class so it picks up the exact font/size) rather than measuring the
  // characters in place, since in place their width is itself a product of the column width we're
  // trying to compute — measuring in place would just be circular.
  function measureCharWidth(text, isMark) {
    const probe = document.createElement('span');
    probe.className = 'hero-char' + (isMark ? ' is-mark' : '');
    probe.style.position = 'absolute';
    probe.style.visibility = 'hidden';
    probe.style.left = '-9999px';
    probe.textContent = text;
    document.body.appendChild(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  }

  // widths[row][col] in vw, so each column's width keeps scaling with the 11vw/15vw font-size
  // itself instead of freezing at whatever viewport width it was measured on.
  function measureAllWidths() {
    return padded.map((word) =>
      Array.from(word).map((ch) => (measureCharWidth(ch, ch === '®') / window.innerWidth) * 100)
    );
  }
  let widths = measureAllWidths();

  function applyColumnWidths(n) {
    cols.forEach((c, i) => { c.style.width = `${widths[n][i]}vw`; });
  }

  let currentRow = 0;
  function setRow(n) {
    currentRow = n;
    applyColumnWidths(n);
    tracks.forEach((t) => { t.style.transform = `translateY(-${n * 33.3333}%)`; });
  }

  // Column widths are in vw already, so they re-scale automatically as the viewport resizes — but
  // re-measure on resize anyway in case a breakpoint swap (e.g. the 900px one) changed font-size
  // itself, which a pure vw-ratio carried over from the old font-size wouldn't account for.
  window.addEventListener('resize', () => {
    widths = measureAllWidths();
    applyColumnWidths(currentRow);
  });

  setRow(0);
  if (prefersReducedMotion) return; // sits statically on "Khairul" — no timers started at all

  // Total wave window: the last column's own delay plus its own transition duration — i.e. how
  // long after setRow() is called before every column has actually finished moving.
  const waveWindowMs = (tracks.length - 1) * STAGGER_STEP * 1000 + CHAR_DURATION * 1000;

  function resetInstant(onDone) {
    // Row 2 ("Khairul") is pixel-identical to row 0, so jumping back to row 0 here is invisible —
    // but it must be an actual instant jump, not another animated transition backwards across two
    // rows. Zero the duration, snap, force a reflow to commit that, then restore the duration a
    // couple of frames later (double rAF, same reasoning as any other FLIP-style timing fix in
    // this file: changing the duration back and the transform in the same synchronous tick risks
    // the browser coalescing both and skipping the transition on the very next real move).
    tracks.forEach((t) => { t.style.transitionDuration = '0s'; });
    setRow(0);
    void row.offsetHeight;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        tracks.forEach((t) => { t.style.transitionDuration = `${CHAR_DURATION}s`; });
        onDone();
      });
    });
  }

  function cycle() {
    setRow(1); // wave: row0 -> row1 ("Ishra")
    setTimeout(() => {
      setRow(2); // wave: row1 -> row2 ("Khairul", = row0)
      setTimeout(() => {
        resetInstant(cycle); // invisible snap back to row0, then go straight into the next wave
      }, HOLD + waveWindowMs);
    }, HOLD + waveWindowMs);
  }

  setTimeout(cycle, HOLD);
}
setupHeroCharLoop();

// Hero thumbnail hover-reveal — hovering (or, with no hover, tapping) a thumbnail opens its own
// connected full-bleed image behind the rest of the hero content via a clip-path reveal; every
// other thumbnail dims slightly as a focus cue. Only one full image is ever open at a time.
const heroThumbs = document.querySelectorAll('.hero-thumbs img');
const heroFullImages = document.querySelectorAll('.hero-full-image');
if (heroThumbs.length && heroFullImages.length) {
  const thumbsWrapper = document.querySelector('.hero-thumbs');
  let currentOpenIndex = null;

  function openFull(i) {
    // If a different image is already open (or mid-close), close it first — only one is ever
    // open at a time.
    if (currentOpenIndex !== null && currentOpenIndex !== i) closeFull(currentOpenIndex);
    if (heroFullImages[i]) heroFullImages[i].classList.add('is-open');
    currentOpenIndex = i;
    if (thumbsWrapper) thumbsWrapper.classList.add('has-active');
    heroThumbs.forEach((t, idx) => t.classList.toggle('is-active', idx === i));
  }

  function closeFull(i) {
    if (heroFullImages[i]) heroFullImages[i].classList.remove('is-open');
    // Only clear the "something is open" tracking/dimming if this was actually the current one —
    // e.g. mouseleave firing for thumb A after openFull(B) already closed and superseded it
    // (order between a sibling's mouseenter and the old one's mouseleave isn't guaranteed) must
    // not clobber B's now-current state.
    if (currentOpenIndex === i) {
      currentOpenIndex = null;
      if (thumbsWrapper) thumbsWrapper.classList.remove('has-active');
      heroThumbs.forEach((t) => t.classList.remove('is-active'));
    }
  }

  function toggleFull(i) {
    if (currentOpenIndex === i) closeFull(i); else openFull(i);
  }

  heroThumbs.forEach((thumb, i) => {
    thumb.addEventListener('mouseenter', () => openFull(i));
    thumb.addEventListener('mouseleave', () => closeFull(i));
    // Touch/keyboard fallback — hover doesn't exist there, so a tap or Enter/Space toggles instead.
    thumb.addEventListener('click', () => toggleFull(i));
    thumb.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleFull(i);
      }
    });
  });
}

// Scroll-scrubbed letter reveal — the intro statement's heading and paragraph split into one
// character-per-span each, continuously driven by scroll position (not a one-shot
// IntersectionObserver trigger): each character's own opacity/transform is recomputed every
// frame from how far ITS word has scrolled through the viewport, so it reveals progressively in
// both directions as you scroll past it, rather than firing once and staying static.
function setupScrollCharReveal(selectors) {
  const targets = document.querySelectorAll(selectors.join(', '));
  if (!targets.length) return;

  const groups = [];
  targets.forEach((el) => {
    // Collapse the source HTML's own line-wrapping/indentation whitespace down to single spaces
    // first — splitting the raw textContent (newlines and all) would otherwise turn each
    // indentation run into its own "word".
    // A trailing red .dot is kept as its own element (and revealed as the last character).
    const dot = el.querySelector('.dot');
    if (dot) dot.remove();
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.textContent = '';
    el.setAttribute('aria-label', text); // the real text, for assistive tech — the per-character
    // spans below are purely a visual effect and are hidden from it.
    const chars = [];
    text.split(' ').forEach((word, wi, words) => {
      const wordSpan = document.createElement('span');
      wordSpan.style.display = 'inline-block'; // keeps a word from breaking mid-word at the line wrap
      wordSpan.setAttribute('aria-hidden', 'true');
      [...word].forEach((c) => {
        const charEl = document.createElement('span');
        charEl.className = 'char-reveal';
        charEl.textContent = c;
        wordSpan.appendChild(charEl);
        chars.push(charEl);
      });
      el.appendChild(wordSpan);
      if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
      if (dot && wi === words.length - 1) {
        dot.classList.add('char-reveal');
        wordSpan.appendChild(dot);
        chars.push(dot);
      }
    });
    groups.push({ el, chars });
  });

  if (prefersReducedMotion) {
    groups.forEach(({ chars }) => chars.forEach((c) => { c.style.opacity = '1'; c.style.transform = 'none'; }));
    return;
  }

  // Each character's own fade spans 1/CHAR_SENSITIVITY (12.5%) of its word's 0–1 scroll-through
  // progress, with thresholds spread evenly across all characters — so at any given scroll
  // position, a left-to-right band of characters is mid-transition rather than either the whole
  // line or one single letter, reading as a soft directional wipe rather than a hard pop.
  const CHAR_SENSITIVITY = 8;

  function updateCharReveal() {
    scrollTicking = false;
    const vh = window.innerHeight;
    // Read phase first, for every group, before any style write below — now that this runs across
    // ~10 headings instead of 2, interleaving a getBoundingClientRect() read with style writes
    // from the PREVIOUS group would force a synchronous layout recalc on every single group this
    // frame (classic layout-thrashing). Batching all reads first, then all writes, means at most
    // one forced layout for the whole update instead of up to ~10.
    const progresses = groups.map(({ el }) => {
      const rect = el.getBoundingClientRect();
      // Tying the window to the element's own full height (as an earlier version of this did,
      // vh + rect.height) meant a tall paragraph needed nearly a full extra viewport of scrolling
      // on top of its own height just to finish revealing — for a block this size, close to
      // 1000px of scroll for one sentence, which read as "very slow". Using a fixed fraction of
      // the viewport height instead, independent of the element's own height, keeps the reveal
      // tied to a short, consistent scroll distance no matter how long the text is.
      const REVEAL_DISTANCE = vh * 0.45;
      return Math.min(1, Math.max(0, (vh - rect.top) / REVEAL_DISTANCE));
    });

    groups.forEach(({ chars }, gi) => {
      const progress = progresses[gi];
      const n = chars.length;
      // Spreading thresholds as plain i/n (as an earlier version of this did) means the LAST
      // character's own threshold sits at (n-1)/n — for any text longer than a few characters,
      // that's so close to 1 that its reveal window (threshold + 1/CHAR_SENSITIVITY) runs past 1,
      // which progress can never reach (it's clamped at 1). The tail of any real sentence would
      // then sit stuck at partial opacity forever, even once fully scrolled past. Scaling the
      // spread by (1 - 1/CHAR_SENSITIVITY) instead reserves exactly one character-window's worth
      // of room at the top of the range, so the very last character's threshold lands at
      // 1 - 1/CHAR_SENSITIVITY and finishes resolving to full opacity exactly at progress = 1.
      const maxThreshold = 1 - 1 / CHAR_SENSITIVITY;
      chars.forEach((c, i) => {
        const threshold = n > 1 ? (i / (n - 1)) * maxThreshold : 0;
        const charProgress = Math.min(1, Math.max(0, (progress - threshold) * CHAR_SENSITIVITY));
        c.style.opacity = String(charProgress);
        c.style.transform = `translateY(${(1 - charProgress) * 12}px)`;
      });
    });
  }

  let scrollTicking = false;
  function onScrollOrResize() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateCharReveal);
    }
  }
  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });
  updateCharReveal(); // paint the correct state for wherever the page happens to be scrolled on load
}
// Every selector here was checked against the real current index.html before use (not assumed):
// the intro statement keeps its existing heading+paragraph treatment; every other entry is ONE
// heading-level element per section (not body paragraphs, which would make long text annoying to
// read while scrolling past) — the same role the intro statement's own heading already plays.
setupScrollCharReveal([
  '#services .section-title',
  '#portfolio .section-title',
  '.cta-band .section-title',
]);

// Services scroll showcase — 4 full-viewport panels stacked at the exact same position, pinned
// via .services-sticky's plain CSS position:sticky (no JS scroll-lock), crossfading one after
// another as scroll progress moves through the pinned range. Same getBoundingClientRect +
// throttled-rAF progress pattern as setupScrollCharReveal/the earlier rotor build. Unlike those,
// the scroll listener here is NOT skipped under reduced motion — the crossfade is real content
// revealing itself, not decoration, so it keeps working; only the small translateY slide and the
// glow cluster's own ambient spin are removed (the spin via the CSS reduced-motion rule already
// added above).
function setupServicesScroll() {
  const containerEl = document.getElementById('servicesContainer');
  const panels = containerEl ? Array.from(containerEl.querySelectorAll('.services-wrapper')) : [];
  if (!containerEl || !panels.length) return;

  const n = panels.length;

  function smoothstep(t) {
    const clamped = Math.min(1, Math.max(0, t));
    return clamped * clamped * (3 - 2 * clamped);
  }
  const lerp = (a, b, t) => a + (b - a) * t;

  // 6 separate faces. yaw/pitch place each face on the cube; the first 4 (the sides) are the
  // ones that fly forward, one per service panel, in order.
  const serviceCube = document.getElementById('serviceCube');
  const FACES = [
    { yaw: 0, pitch: 0, photo: 'assets/photos/cube-1.jpg' },   // 1 Sculpting
    { yaw: 90, pitch: 0, photo: 'assets/photos/cube-2.jpg' },  // 2 Retopology
    { yaw: 180, pitch: 0, photo: 'assets/photos/cube-3.jpg' }, // 3 Texturing & Look Development
    { yaw: 270, pitch: 0, photo: 'assets/photos/cube-4.jpg' }, // 4 Final Look
    { yaw: 0, pitch: 90, photo: 'assets/photos/cube-5.jpg' },  // top: step 05 textured full body
    { yaw: 0, pitch: -90, photo: 'assets/photos/cube-6.jpg' }, // bottom: step 06 final full body
  ];
  const faceEls = FACES.map((face) => {
    const el = document.createElement('div');
    el.className = 'cube-face';
    el.innerHTML = `<div class="cube-face-side" style="background-image:url('${face.photo}')"></div><div class="cube-face-side is-back" style="background-image:url('${face.photo}')"></div>`;
    if (serviceCube) serviceCube.appendChild(el);
    return el;
  });

  // Scroll timeline: whole cube → burst apart → each featured face comes to the front and goes
  // back, 3 per burst → pieces rejoin into the cube → repeat for the remaining services.
  const PER_BURST = 3;
  const phases = [{ type: 'hold', d: 1.4 }];
  for (let i = 0; i < n; i += PER_BURST) {
    phases.push({ type: 'explode', d: 0.7 });
    for (let s = i; s < Math.min(n, i + PER_BURST); s++) phases.push({ type: 'feature', s, d: 2.2 });
    phases.push({ type: 'assemble', d: 0.7 });
    phases.push({ type: 'hold', d: 0.8 });
  }
  phases[phases.length - 1].d = 1.4;
  const TOTAL = phases.reduce((sum, ph) => sum + ph.d, 0);
  let acc = 0;
  phases.forEach((ph) => { ph.start = acc / TOTAL; ph.end = (acc + ph.d) / TOTAL; acc += ph.d; });

  const BASE_YAW = -35;
  const TILT = -15;
  const TOTAL_SPIN = 720; // two full turns over the pinned scroll, forward or backward with the scroll
  const groupYaw = (p) => BASE_YAW - p * TOTAL_SPIN;

  // A feature phase snaps its face to the nearest "facing the viewer" angle, fixed for the whole
  // phase so the target never jumps by 360° mid-move.
  phases.forEach((ph) => {
    if (ph.type !== 'feature') return;
    const yawMid = groupYaw((ph.start + ph.end) / 2) + FACES[ph.s].yaw;
    ph.targetYaw = Math.round(yawMid / 360) * 360;
  });

  function timelineState(p) {
    const ph = phases.find((x) => p <= x.end) || phases[phases.length - 1];
    const t = ph.end > ph.start ? (p - ph.start) / (ph.end - ph.start) : 1;
    if (ph.type === 'hold') return { burst: 0, featured: -1, amount: 0 };
    if (ph.type === 'explode') return { burst: smoothstep(t), featured: -1, amount: 0 };
    if (ph.type === 'assemble') return { burst: 1 - smoothstep(t), featured: -1, amount: 0 };
    // feature: forward 20%, hold 60%, back 20%
    const amount = t < 0.2 ? smoothstep(t / 0.2) : t > 0.8 ? smoothstep((1 - t) / 0.2) : 1;
    return { burst: 1, featured: ph.s, amount, targetYaw: ph.targetYaw };
  }

  function applyCube(progress) {
    const state = timelineState(progress);
    if (!serviceCube) return state;
    const size = serviceCube.offsetWidth || 260;
    const half = size / 2;
    const yaw = groupYaw(progress);
    faceEls.forEach((el, i) => {
      const face = FACES[i];
      const f = state.featured === i ? state.amount : 0;
      const burstDist = half + state.burst * size * 0.45;
      const spin = prefersReducedMotion ? 0 : state.burst * (i % 2 ? 18 : -18);
      const faceYaw = lerp(yaw + face.yaw, state.targetYaw ?? 0, f);
      const tilt = lerp(TILT, 0, f);
      const pitch = lerp(face.pitch, 0, f);
      const dist = lerp(burstDist, size * 1.5, f);
      el.style.transform = `rotateX(${tilt}deg) rotateY(${faceYaw}deg) rotateX(${pitch}deg) translateZ(${dist}px) rotateZ(${lerp(spin, 0, f)}deg) scale(${lerp(1, 1.25, f)})`;
      el.style.opacity = state.featured === -1 || state.featured === i ? '1' : String(1 - 0.65 * state.amount);
      el.classList.toggle('is-featured', f > 0.6);
    });
    return state;
  }

  // Only the featured face's service text shows, fading with the face as it comes forward.
  function applyPanels(state) {
    panels.forEach((panel, i) => {
      const opacity = state.featured === i ? Math.min(1, state.amount * 2) : 0;
      panel.style.opacity = String(opacity);
      panel.style.transform = prefersReducedMotion ? 'none' : `translateY(${(1 - opacity) * 16}px)`;
      panel.style.pointerEvents = opacity > 0.5 ? 'auto' : 'none';
    });
  }

  const cubeViewport = containerEl.querySelector('.cube-viewport');
  function applyIntro(rect) {
    const entry = Math.min(1, Math.max(0, 1 - rect.top / window.innerHeight));
    const s = prefersReducedMotion ? 1 : smoothstep(entry);
    if (cubeViewport) cubeViewport.style.transform = `scale(${s})`;
    return s;
  }

  // Service titles as a list on the left: all of them slide in while the cube is whole; when a
  // face comes forward, its title grows and moves to the vertical middle while the rest fade out.
  const stickyEl = containerEl.querySelector('.services-sticky');
  const listEl = document.createElement('ul');
  listEl.className = 'services-list';
  listEl.setAttribute('aria-hidden', 'true');
  const titleEls = panels.map((panel, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--i', String(i));
    const title = panel.querySelector('.service-title');
    li.textContent = title ? title.textContent : '';
    listEl.appendChild(li);
    return li;
  });
  const cubeStage = containerEl.querySelector('.cube-stage');
  if (stickyEl) stickyEl.insertBefore(listEl, cubeStage);

  // One featured title (wraps within the left column) shown while a face is forward.
  const featTitleEl = document.createElement('div');
  featTitleEl.className = 'services-feature-title';
  featTitleEl.setAttribute('aria-hidden', 'true');
  if (stickyEl) stickyEl.insertBefore(featTitleEl, cubeStage);
  let featIndex = -1;

  // Wavy ribbon across the bottom with the service names scrolling along it in a loop.
  const ribbonEl = document.createElement('div');
  ribbonEl.className = 'services-ribbon';
  ribbonEl.setAttribute('aria-hidden', 'true');
  ribbonEl.innerHTML =
    '<svg class="ribbon-svg"><defs><linearGradient id="ribbonGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1600" y2="0">' +
    '<stop offset="0" stop-color="#b8260f"/><stop offset=".5" stop-color="#f9452d"/><stop offset="1" stop-color="#b8260f"/></linearGradient></defs>' +
    '<path class="rb-edge"/><path class="rb-band" id="ribbonPath"/><path class="rb-shine"/>' +
    '<text class="rb-text" dominant-baseline="central"><textPath href="#ribbonPath" startOffset="0"></textPath></text></svg>';
  if (stickyEl) stickyEl.insertBefore(ribbonEl, cubeStage);
  const rbSvg = ribbonEl.querySelector('svg');
  const rbPaths = ribbonEl.querySelectorAll('path');
  const rbText = ribbonEl.querySelector('text');
  const rbTextPath = ribbonEl.querySelector('textPath');
  const rbGrad = ribbonEl.querySelector('#ribbonGrad');
  const RIBBON_SERVICES = [
    '3D Character Modelling', 'Creature Design', 'Digital Sculpting', 'Product Modelling',
    'Product Animation', 'Prop Design', 'Hard Surface Modelling', 'Game-Ready Assets',
    '3D Animation', 'Visual Effects (VFX)', 'Compositing', 'Motion Graphics',
    'Graphic Design', 'Brand Identity',
  ];
  const rbUnit = RIBBON_SERVICES.join('   \u2022   ') + '   \u2022   ';
  let rbUnitLen = 0;

  function buildRibbon() {
    const w = ribbonEl.clientWidth || window.innerWidth;
    const h = ribbonEl.clientHeight || 140;
    rbSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    rbGrad.setAttribute('x2', String(w));
    const amp = Math.min(26, h * 0.2);
    const step = Math.max(220, w / 4.5);
    const mid = h / 2;
    // Peaks and troughs with horizontal tangents at every point give a smooth sine-like wave.
    let x = -step * 2;
    let y = mid - amp;
    let d = `M${x},${y}`;
    while (x < w + step * 2) {
      const nx = x + step;
      const ny = y < mid ? mid + amp : mid - amp;
      d += ` C${x + step * 0.5},${y} ${nx - step * 0.5},${ny} ${nx},${ny}`;
      x = nx; y = ny;
    }    rbPaths.forEach((p) => p.setAttribute('d', d));
    const pathLen = rbPaths[1].getTotalLength();
    rbTextPath.textContent = rbUnit;
    rbUnitLen = rbText.getComputedTextLength() || 600;
    const copies = Math.ceil((pathLen + rbUnitLen) / rbUnitLen) + 1;
    rbTextPath.textContent = rbUnit.repeat(copies);
  }
  buildRibbon();
  window.addEventListener('resize', buildRibbon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildRibbon);

  let rbLast = null, rbOffset = 0, rbRunning = false;
  function ribbonTick(now) {
    if (!ribbonEl.classList.contains('is-in')) { rbRunning = false; rbLast = null; return; }
    if (rbLast !== null) rbOffset = (rbOffset + (now - rbLast) * 0.07) % rbUnitLen;
    rbLast = now;
    rbTextPath.setAttribute('startOffset', String(-rbOffset));
    requestAnimationFrame(ribbonTick);
  }
  function applyList(state, intro) {
    // The list shows only while the cube is whole; the items then slide in from the left one by
    // one (CSS transition delays), and leave quickly before a face comes forward.
    const listOn = intro > 0.6 && state.burst < 0.15;
    listEl.classList.toggle('is-in', listOn);
    ribbonEl.classList.toggle('is-in', listOn);
    if (listOn && !rbRunning && !prefersReducedMotion) { rbRunning = true; requestAnimationFrame(ribbonTick); }
    if (state.featured >= 0 && state.featured !== featIndex) {
      featIndex = state.featured;
      featTitleEl.textContent = titleEls[featIndex].textContent;
    }
    const fa = state.featured >= 0 ? smoothstep(state.amount) : 0;
    featTitleEl.style.opacity = String(fa);
    featTitleEl.style.transform = prefersReducedMotion
      ? 'translateY(-50%)'
      : `translateY(-50%) translateX(${(1 - fa) * -40}px)`;
  }
  function updateFromScroll() {
    scrollTicking = false;
    const rect = containerEl.getBoundingClientRect();
    // Same sticky-pin progress formula as the earlier rotor build: the pin lasts exactly
    // (container height − viewport height) worth of scroll distance.
    const scrollable = rect.height - window.innerHeight;
    let progress = scrollable > 0 ? -rect.top / scrollable : 0;
    progress = Math.min(1, Math.max(0, progress));
    const state = applyCube(progress);
    applyPanels(state);
    applyList(state, applyIntro(rect));
  }

  let scrollTicking = false;
  function onScrollOrResize() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateFromScroll);
    }
  }
  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });
  updateFromScroll(); // paint the correct panel/cube photo for wherever the page happens to be scrolled on load
}
setupServicesScroll();

// Portfolio work-card arc overlay — the project's own real name (read from that card's existing
// .work-card-name, never invented filler text) repeated a few times in a row, each copy rotated
// and nudged vertically a little more than its neighbor so the row reads as a gentle arc across
// the photo, matching the reference's own full-bleed-photo-plus-repeated-name treatment. Built
// once per card at setup time (static once built — this doesn't need to track scroll or hover
// state itself; the fade-in on hover is handled entirely by the CSS :hover rule above).
function setupWorkCardArcs() {
  const REPEATS = 7;
  const ANGLE_STEP = 4; // degrees between each copy
  const BOW = 3; // px — how much the ends dip relative to the center copy (a shallow parabola)
  document.querySelectorAll('.work-card').forEach((card) => {
    const media = card.querySelector('.work-card-media');
    const nameEl = card.querySelector('.work-card-name');
    if (!media || !nameEl) return;
    const name = nameEl.textContent.trim();
    if (!name) return;

    const arc = document.createElement('div');
    arc.className = 'work-card-arc';
    arc.setAttribute('aria-hidden', 'true'); // decorative repeat of a name already read from .work-card-name
    for (let i = 0; i < REPEATS; i++) {
      const t = i - (REPEATS - 1) / 2; // centered index: -3..3 for 7 repeats
      const angle = t * ANGLE_STEP;
      const yOffset = t * t * BOW; // parabolic — both ends dip the same direction, a gentle bow
      const span = document.createElement('span');
      span.textContent = name;
      span.style.transform = `rotate(${angle}deg) translateY(${yOffset}px)`;
      arc.appendChild(span);
    }
    media.appendChild(arc);
  });
}
setupWorkCardArcs();

// No video file ships yet — play() rejects when assets/showreel.mp4 is missing, so show a note instead.
const showreelVideo = document.getElementById('showreelVideo');
const showreelPlay = document.getElementById('showreelPlay');
if (showreelVideo && showreelPlay) {
  const frame = document.getElementById('showreelFrame');
  showreelPlay.addEventListener('click', () => {
    showreelVideo.play().then(() => {
      frame.classList.add('is-playing');
      showreelVideo.controls = true;
    }).catch(() => frame.classList.add('is-unavailable'));
  });
}


// About: text reveals as it scrolls into view, portrait drops in from above.
(function setupAboutReveal() {
  const about = document.getElementById('about');
  if (!about) return;
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    const introEl = about.querySelector('.about-intro');
    if (introEl) introEl.classList.add('about-in');
    return;
  }
  const intro = about.querySelector('.about-intro');
  const portrait = about.querySelector('.about-portrait');
  if (!intro) return;

  let delay = 0;
  intro.querySelectorAll('.section-label, .about-hi, .about-name').forEach((el) => {
    el.classList.add('about-rise');
    el.style.setProperty('--d', `${delay}s`);
    delay += 0.15;
  });
  intro.querySelectorAll('.about-text').forEach((p) => {
    const words = p.textContent.trim().split(/\s+/);
    p.textContent = '';
    words.forEach((word, i) => {
      const span = document.createElement('span');
      span.className = 'about-word';
      span.textContent = word;
      span.style.setProperty('--d', `${delay + i * 0.025}s`);
      p.append(span, i < words.length - 1 ? ' ' : '');
    });
    delay += words.length * 0.025 + 0.1;
  });
  const btn = intro.querySelector('.btn-outline-red');
  if (btn) {
    btn.classList.add('about-rise');
    btn.style.setProperty('--d', `${delay}s`);
  }

  // The portrait starts shifted above its slot (clipped by the section), so both animations
  // are triggered from the text block, which is always in its real position.
  if (portrait) portrait.classList.add('about-drop');
  const io = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    intro.classList.add('about-in');
    if (portrait) portrait.classList.add('is-dropped');
    io.disconnect();
  }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });
  io.observe(intro);
})();

/* ---------- Process roadmap: builds the winding path through the step nodes and draws the
   ribbon along it as you scroll — each node lights up the moment the ribbon reaches it. ---------- */
(function setupRoadmap() {
  const map = document.getElementById('roadmap');
  if (!map) return;
  const svg = map.querySelector('.roadmap-svg');
  const paths = Array.from(svg.querySelectorAll('path'));
  const dashed = Array.from(svg.querySelectorAll('.rm-dash'));
  const main = svg.querySelector('.rm-ribbon');
  const head = svg.querySelector('.rm-head');
  const grad = document.getElementById('rmRibbon');
  const steps = Array.from(map.querySelectorAll('.rm-step'));
  const nodes = steps.map((s) => s.querySelector('.rm-node'));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let total = 0, nodeLen = [], nodeY = [], startY = 0, endDrop = 130, cur = 0, goal = 0, raf = 0;

  // returns the move-to plus one cubic segment per point pair, so a prefix of the path can be measured
  const catmull = (pts) => {
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      segs.push(` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`);
    }
    return { start: `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`, segs };
  };
  // invisible helper path used only to measure how far along the ribbon each step's node sits
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  probe.setAttribute('fill', 'none'); probe.setAttribute('stroke', 'none'); probe.setAttribute('aria-hidden', 'true');
  svg.appendChild(probe);

  function build() {
    const box = map.getBoundingClientRect();
    const narrow = box.width < 760;
    const c = nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
    });
    const pts = [[c[0][0], c[0][1] - 70]];
    const nodeAt = [];
    c.forEach((p, i) => {
      nodeAt.push(pts.length);
      pts.push(p);
      const next = c[i + 1];
      if (!next) return;
      const gap = next[1] - p[1];
      // drop straight down past this step's text before curving, so the ribbon never crosses it
      const body = steps[i].querySelector('.rm-body');
      const textBottom = body ? body.getBoundingClientRect().bottom - box.top + 28 : p[1] + 90;
      const exitY = Math.min(Math.max(p[1] + 90, textBottom), p[1] + gap * 0.55);
      pts.push([p[0], exitY]);
      if (!narrow) {
        pts.push([(p[0] + next[0]) / 2 + (i % 2 ? -60 : 60), p[1] + gap * 0.5]);
      }
      pts.push([next[0], next[1] - Math.min(90, gap * 0.25)]);
    });
    const last = c[c.length - 1];
    // run the ribbon on down to the very bottom of the section
    const sectionEl = map.closest('section');
    const sectionBottom = sectionEl ? sectionEl.getBoundingClientRect().bottom - box.top : last[1] + 130;
    endDrop = Math.max(130, sectionBottom - last[1]);
    pts.push([last[0], last[1] + endDrop * 0.5], [last[0], last[1] + endDrop]);
    const { start, segs } = catmull(pts);
    const d = start + segs.join('');
    paths.forEach((p) => p.setAttribute('d', d));
    grad.setAttribute('y2', String(box.height));

    total = main.getTotalLength();
    startY = pts[0][1];
    // each node is a point the path passes through, so its distance along the path is simply
    // the length of the segments up to it (one measurement per node instead of thousands)
    nodeY = c.map((p) => p[1]);
    nodeLen = nodeAt.map((k) => {
      if (k === 0) return 0;
      probe.setAttribute('d', start + segs.slice(0, k).join(''));
      return Math.min(total, probe.getTotalLength());
    });
    dashed.forEach((p) => { p.style.strokeDasharray = `${total} ${total}`; });
    update(true);
  }

  function targetLen() {
    if (reduce) return total;
    const y = window.innerHeight * 0.62 - map.getBoundingClientRect().top;
    if (y <= startY) return 0;
    if (y <= nodeY[0]) return nodeLen[0] * (y - startY) / (nodeY[0] - startY);
    for (let i = 0; i < nodeY.length - 1; i++) {
      if (y <= nodeY[i + 1]) return nodeLen[i] + (nodeLen[i + 1] - nodeLen[i]) * (y - nodeY[i]) / (nodeY[i + 1] - nodeY[i]);
    }
    const lastY = nodeY[nodeY.length - 1], lastL = nodeLen[nodeLen.length - 1];
    return Math.min(total, lastL + (total - lastL) * (y - lastY) / endDrop);
  }

  function paint(L) {
    dashed.forEach((p) => { p.style.strokeDashoffset = String(total - L); });
    if (L > 1 && L < total - 1) {
      const q = main.getPointAtLength(L);
      head.setAttribute('cx', q.x.toFixed(1)); head.setAttribute('cy', q.y.toFixed(1));
      head.style.opacity = '1';
    } else head.style.opacity = '0';
    steps.forEach((s, i) => s.classList.toggle('is-active', nodeLen[i] <= L + 4));
  }

  function tick() {
    cur += (goal - cur) * 0.14;
    if (Math.abs(goal - cur) < 0.5) cur = goal;
    paint(cur);
    raf = cur === goal ? 0 : requestAnimationFrame(tick);
  }

  function update(instant) {
    if (!total) return;
    goal = targetLen();
    if (instant) { cur = goal; paint(cur); return; }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  build();
  window.addEventListener('scroll', () => update(false), { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(() => build()).observe(map);
  else window.addEventListener('resize', build);
})();

/* ---------- Request Resume: pop-up form that posts to request-cv.php, which emails the owner. ---------- */
(function setupResumeRequest() {
  const btn = document.getElementById('resumeBtn');
  const modal = document.getElementById('resumeModal');
  const form = document.getElementById('resumeForm');
  if (!btn || !modal || !form) return;
  const formStep = document.getElementById('resumeFormStep');
  const doneStep = document.getElementById('resumeDoneStep');
  const statusEl = form.querySelector('.form-status');
  const submitBtn = form.querySelector('button[type="submit"]');
  let lastFocus = null;

  function open() {
    lastFocus = document.activeElement;
    formStep.hidden = false; doneStep.hidden = true;
    statusEl.textContent = ''; statusEl.className = 'form-status';
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => form.querySelector('#resumeName').focus(), 50);
  }
  function close() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  btn.addEventListener('click', open);
  if (location.hash === '#resume-sent') {
    open();
    formStep.hidden = true; doneStep.hidden = false;
    history.replaceState(null, '', location.pathname + location.search);
  }
  modal.addEventListener('click', (e) => { if (e.target.closest('[data-resume-close]')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) close(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    form.name.classList.toggle('is-invalid', !name);
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    form.email.classList.toggle('is-invalid', !emailOk);
    if (!name || !emailOk) {
      statusEl.textContent = !name ? 'Please enter your name.' : 'Please enter a valid email address.';
      statusEl.className = 'form-status is-error';
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';
    statusEl.textContent = ''; statusEl.className = 'form-status';
    try {
      // FormSubmit (formsubmit.co) delivers the request to the inbox in the form's action URL.
      const company = form.company.value.trim();
      const payload = {
        name,
        email,
        company: company || '-',
        _subject: `Resume request from ${name}`,
        _template: 'table',
        _captcha: 'false',
        _replyto: email,
        _honey: form._honey.value,
      };
      // FormSubmit only answers after it has sent the email, which can take 5-20 s. Send as a
      // plain form-encoded "simple" request (no CORS preflight) with keepalive so it finishes even
      // if the pop-up is closed, and show the thank-you as soon as it succeeds or 2 s pass.
      const sendP = fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(payload),
        keepalive: true,
      }).then(async (res) => {
        const data = await res.json().catch(() => ({}));
        // The very first request triggers FormSubmit's one-time "Activate form" email to the owner;
        // the visitor's request has still been received, so treat that as sent too.
        const activating = /activat/i.test(String(data.message || ''));
        if (!res.ok || !(String(data.success) === 'true' || activating)) throw new Error('send failed');
      });
      let shown = false;
      sendP.catch(() => {
        if (!shown) return; // early failures are handled by the fallback below
        formStep.hidden = false; doneStep.hidden = true;
        statusEl.textContent = "Sorry, that didn't go through. Please email ishranajeeb@gmail.com directly.";
        statusEl.className = 'form-status is-error';
      });
      await Promise.race([sendP, new Promise((r) => setTimeout(r, 2000))]);
      shown = true;
      form.reset();
      formStep.hidden = true; doneStep.hidden = false;
      const closeBtn = doneStep.querySelector('button'); if (closeBtn) closeBtn.focus();
    } catch {
      // The background request was blocked (often by an ad blocker, antivirus web shield or
      // strict tracking prevention). Fall back to a normal form post, which those rarely block;
      // FormSubmit then sends the visitor back here and the thank-you message is shown.
      try {
        const plain = document.createElement('form');
        plain.method = 'POST';
        plain.action = form.action.replace('/ajax/', '/');
        plain.style.display = 'none';
        const back = location.href.split('#')[0] + '#resume-sent';
        const fields = { name, email, company: form.company.value.trim() || '-', _subject: `Resume request from ${name}`, _template: 'table', _captcha: 'false', _replyto: email, _next: back };
        Object.entries(fields).forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; plain.appendChild(i); });
        document.body.appendChild(plain);
        plain.submit();
        return;
      } catch {
        statusEl.textContent = "Couldn't send right now. Please email ishranajeeb@gmail.com directly.";
        statusEl.className = 'form-status is-error';
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send request';
    }
  });
})();

/* ---------- "What I Do" boxes: short silent clips that play while the box is on screen.
   The still image stays underneath as the poster; the clip only downloads when first seen. ---------- */
(function setupWorkBoxClips() {
  const vids = Array.from(document.querySelectorAll('.work-box-video[data-src]'));
  if (!vids.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const play = (v) => {
    if (!v.src) { v.src = v.dataset.src; v.load(); }
    const p = v.play(); if (p && p.catch) p.catch(() => {});
  };
  vids.forEach((v) => v.addEventListener('playing', () => v.classList.add('is-playing')));
  if (!('IntersectionObserver' in window)) { vids.forEach(play); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) play(e.target); else e.target.pause(); });
  }, { threshold: 0.25 });
  vids.forEach((v) => io.observe(v));
})();

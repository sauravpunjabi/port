/* ==========================================================================
   Kiln & Kerf — script.js
   Vanilla JS, no dependencies. Every module bails out cleanly if its markup
   is missing, and honours prefers-reduced-motion.
   ========================================================================== */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const pad2 = n => String(n).padStart(2, '0');
  const hdrHeight = () => ($('.hdr') || { offsetHeight: 0 }).offsetHeight;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const desktop = matchMedia('(min-width: 1024px)');

  /* ---------- Live Pune clock (IST is UTC+05:30, no DST) ---------- */
  function initClock() {
    const el = $('[data-clock]');
    if (!el) return;
    const tick = () => {
      const iso = new Date(Date.now() + 19800000).toISOString().slice(0, 19);
      el.textContent = iso.slice(11);
      el.dateTime = iso + '+05:30';
    };
    tick();
    setTimeout(() => { tick(); setInterval(tick, 1000); }, 1000 - (Date.now() % 1000));
  }

  /* ---------- Mobile menu: overlay, focus trap, Esc ---------- */
  function initMenu() {
    const burger = $('[data-burger]');
    const menu = $('[data-menu]');
    if (!burger || !menu) return;
    const label = $('[data-burger-label]', burger);
    const behind = [$('main'), $('.ftr')].filter(Boolean);
    const links = $$('a', menu);

    const isOpen = () => burger.getAttribute('aria-expanded') === 'true';
    function setMenu(open, returnFocus) {
      menu.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      label.textContent = open ? 'Close menu' : 'Open menu';
      document.documentElement.classList.toggle('menu-open', open);
      behind.forEach(el => { el.inert = open; });
      if (open) links[0].focus({ preventScroll: true });
      else if (returnFocus) burger.focus();
    }

    burger.addEventListener('click', () => setMenu(!isOpen(), true));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false, false); });

    document.addEventListener('keydown', e => {
      if (!isOpen()) return;
      if (e.key === 'Escape') { e.preventDefault(); setMenu(false, true); return; }
      if (e.key !== 'Tab') return;
      const trap = [burger, ...links];
      const first = trap[0];
      const last = trap[trap.length - 1];
      if (!trap.includes(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    desktop.addEventListener('change', e => { if (e.matches && isOpen()) setMenu(false, false); });
  }

  /* ---------- Header section index (01 / 07) ---------- */
  function initSectionIndex() {
    const sections = $$('main [data-section]');
    const num = $('[data-sec-num]');
    const name = $('[data-sec-name]');
    const total = $('[data-sec-total]');
    if (!sections.length || !num) return;
    const navLinks = $$('.hdr__nav a');
    total.textContent = pad2(sections.length);

    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const sec = entry.target;
        num.textContent = pad2(sections.indexOf(sec) + 1);
        name.textContent = sec.dataset.section;
        navLinks.forEach(a => {
          if (a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    sections.forEach(s => io.observe(s));
  }

  /* ---------- Hero: letters answer the pointer through wght + wdth axes ---------- */
  function initHeroType() {
    const title = $('[data-vf]');
    if (!title) return;
    title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
    $$('.hero__line', title).forEach(line => {
      const text = line.textContent;
      line.textContent = '';
      line.setAttribute('aria-hidden', 'true');
      for (const ch of text) {
        if (ch === ' ') { line.append(' '); continue; }
        const s = document.createElement('span');
        s.className = ch === '&' ? 'vf-ch vf-amp' : 'vf-ch';
        s.textContent = ch;
        line.append(s);
      }
    });
    if (reduced.matches) return;

    const hero = title.closest('.hero') || title;
    const REST = { w: 600, s: 85 };
    const chars = $$('.vf-ch', title).map(el => ({ el, w: REST.w, s: REST.s }));
    let px = -1e5, py = -1e5, lastInput = -1e5, raf = 0, visible = false;

    const onPointer = e => {
      px = e.clientX; py = e.clientY; lastInput = performance.now();
      start();
    };
    addEventListener('pointermove', onPointer, { passive: true });
    addEventListener('pointerdown', onPointer, { passive: true });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; start(); }).observe(hero);

    function start() { if (visible && !raf) raf = requestAnimationFrame(frame); }

    function frame(now) {
      raf = 0;
      const hr = hero.getBoundingClientRect();
      const tr = title.getBoundingClientRect();
      const fs = parseFloat(getComputedStyle(title).fontSize);
      // Touch screens get a slow autopilot sweep once the finger has been idle.
      const autopilot = !fine.matches && now - lastInput > 1600;
      let x = px, y = py;
      if (autopilot) {
        x = tr.left + tr.width * (.5 + .5 * Math.sin(now / 1300));
        y = tr.top + tr.height * (.5 + .3 * Math.sin(now / 2100));
      }
      const active = autopilot || (y >= hr.top && y <= hr.bottom && x >= hr.left && x <= hr.right);
      const radius = fs * 1.6;
      const rects = chars.map(c => c.el.getBoundingClientRect()); // read all, then write all
      let moving = false;
      chars.forEach((c, i) => {
        const r = rects[i];
        let tw = REST.w, ts = REST.s;
        if (active) {
          const d = Math.hypot(r.left + r.width / 2 - x, (r.top + r.height / 2 - y) * 1.3);
          let t = clamp(1 - d / radius, 0, 1);
          t = t * t * (3 - 2 * t);
          tw = 240 + 560 * t;
          ts = 75 + 25 * t;
        }
        c.w = lerp(c.w, tw, .14);
        c.s = lerp(c.s, ts, .14);
        if (Math.abs(c.w - tw) > .4 || Math.abs(c.s - ts) > .04) moving = true;
        c.el.style.setProperty('--w', c.w.toFixed(1));
        c.el.style.setProperty('--s', c.s.toFixed(2));
      });
      if (visible && (moving || autopilot)) raf = requestAnimationFrame(frame);
    }
  }

  /* ---------- Index of work: floating preview (fine pointer) + inline expand ---------- */
  function initIndex() {
    const list = $('[data-index]');
    if (!list) return;
    const items = $$('.idx__item', list);
    const preview = $('[data-preview]');
    const use = $('[data-preview-use]');
    const label = $('[data-preview-label]');

    let on = false, raf = 0, hiddenAt = 0;
    let mx = 0, my = 0, x = 0, y = 0, placed = false;

    const hide = () => {
      if (!on) return;
      on = false;
      hiddenAt = performance.now();
      preview.classList.remove('is-on');
    };

    items.forEach(item => {
      const btn = $('.idx__row', item);
      btn.addEventListener('click', () => {
        const open = !item.classList.contains('is-open');
        item.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (open) hide();
      });

      item.addEventListener('pointerenter', e => {
        if (e.pointerType === 'touch' || !fine.matches) return;
        if (item.classList.contains('is-open')) { hide(); return; }
        use.setAttribute('href', '#' + item.dataset.drawing);
        label.textContent = $('.idx__n', item).textContent + ' — ' + $('.idx__name', item).textContent;
        mx = e.clientX; my = e.clientY;
        if (!on && performance.now() - hiddenAt > 600) placed = false; // re-snap instead of flying in
        on = true;
        preview.classList.add('is-on');
        loop();
      });
    });
    list.addEventListener('pointerleave', hide);
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
    // Scrolling moves the list under a still pointer: hide once the pointer is no longer over it.
    addEventListener('scroll', () => {
      if (!on) return;
      const r = list.getBoundingClientRect();
      if (my < r.top || my > r.bottom || mx < r.left || mx > r.right) hide();
    }, { passive: true });

    function loop() { if (!raf) raf = requestAnimationFrame(step); }

    function step(now) {
      raf = 0;
      const w = preview.offsetWidth;
      const h = preview.offsetHeight;
      let tx = mx + 32;
      if (tx + w > innerWidth - 16) tx = mx - w - 32;
      const ty = clamp(my - h / 2, hdrHeight() + 8, innerHeight - h - 8);
      if (!placed) { x = tx; y = ty; placed = true; }
      const k = reduced.matches ? 1 : .12;
      const prevX = x;
      x = lerp(x, tx, k);
      y = lerp(y, ty, k);
      const tilt = reduced.matches ? 0 : clamp((x - prevX) * .12, -5, 5);
      preview.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      if (on || now - hiddenAt < 600) raf = requestAnimationFrame(step);
    }
  }

  /* ---------- Filterable grid: FLIP, live count, sliding underline ---------- */
  function initFilters() {
    const bar = $('[data-filters]');
    const grid = $('[data-grid]');
    if (!bar || !grid) return;
    const buttons = $$('.filter', bar);
    const line = $('.filters__line', bar);
    const count = $('[data-count]');
    const cards = $$('.card', grid);
    const DUR = 650;
    const EASE = 'cubic-bezier(.16, 1, .3, 1)';

    const activeBtn = () => buttons.find(b => b.getAttribute('aria-pressed') === 'true') || buttons[0];
    function moveLine(btn, instant) {
      if (instant) line.style.transition = 'none';
      line.style.setProperty('--lx', btn.offsetLeft + 'px');
      line.style.setProperty('--ly', btn.offsetTop + btn.offsetHeight - 2 + 'px');
      line.style.setProperty('--lw', btn.offsetWidth + 'px');
      if (instant) { void line.offsetWidth; line.style.transition = ''; }
    }
    moveLine(activeBtn(), true);
    new ResizeObserver(() => moveLine(activeBtn(), true)).observe(bar);

    buttons.forEach(btn => btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      moveLine(btn, false);
      apply(btn.dataset.filter);
    }));

    function apply(cat) {
      const match = c => cat === 'all' || c.dataset.cat === cat;
      count.textContent = pad2(cards.filter(match).length);
      if (reduced.matches) { cards.forEach(c => { c.hidden = !match(c); }); return; }

      // FIRST: visual positions, including any animation still in flight
      const first = new Map();
      cards.forEach(c => { if (!c.hidden) first.set(c, c.getBoundingClientRect()); });
      const h0 = grid.offsetHeight;
      grid.getAnimations().forEach(a => a.cancel());
      cards.forEach(c => { c.getAnimations().forEach(a => a.cancel()); c.removeAttribute('style'); });

      const g = grid.getBoundingClientRect();
      const staying = [], entering = [], leaving = [];
      cards.forEach(c => {
        const was = first.has(c), now = match(c);
        if (now && was) staying.push(c);
        else if (now) { c.hidden = false; entering.push(c); }
        else if (was) leaving.push(c);
      });
      // Leaving cards are pinned where they were, out of flow, then fade.
      leaving.forEach(c => {
        const r = first.get(c);
        Object.assign(c.style, {
          position: 'absolute', margin: '0', pointerEvents: 'none',
          top: r.top - g.top + 'px', left: r.left - g.left + 'px', width: r.width + 'px'
        });
      });

      // LAST + INVERT + PLAY
      staying.forEach(c => {
        const f = first.get(c), l = c.getBoundingClientRect();
        const dx = f.left - l.left, dy = f.top - l.top;
        if (Math.abs(dx) > .5 || Math.abs(dy) > .5) {
          c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: DUR, easing: EASE });
        }
      });
      entering.forEach((c, i) => {
        c.animate([{ opacity: 0, transform: 'translateY(2rem)' }, { opacity: 1, transform: 'none' }],
          { duration: DUR, delay: 160 + i * 70, easing: EASE, fill: 'backwards' });
      });
      leaving.forEach(c => {
        const a = c.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.94)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
        a.onfinish = () => { c.hidden = true; c.removeAttribute('style'); a.cancel(); };
      });
      const h1 = grid.offsetHeight;
      if (Math.abs(h1 - h0) > 1) grid.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: DUR, easing: EASE });
    }
  }

  /* ---------- Process: vertical scroll drives a horizontal track (desktop) ---------- */
  function initProcess() {
    const sec = $('[data-process]');
    if (!sec) return;
    const sticky = $('.process__sticky', sec);
    const track = $('[data-process-track]', sec);
    const bar = $('[data-process-bar]', sec);
    // The sticky frame is sized from the viewport height; short desktop windows get the stacked layout.
    const roomy = matchMedia('(min-width: 1024px) and (min-height: 620px)');
    let dist = 0, on = false, raf = 0;

    function update() {
      raf = 0;
      if (!on) return;
      const p = dist ? clamp(-sec.getBoundingClientRect().top / dist, 0, 1) : 0;
      track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px, 0, 0)`;
      bar.style.setProperty('--p', p.toFixed(4));
    }
    function setup() {
      on = roomy.matches && !reduced.matches;
      sec.classList.toggle('is-h', on);
      track.style.transform = '';
      if (!on) { sec.style.removeProperty('--process-h'); return; }
      dist = Math.max(0, track.offsetLeft + track.offsetWidth - sticky.clientWidth);
      sec.style.setProperty('--process-h', dist + innerHeight + 'px');
      update();
    }
    addEventListener('scroll', () => { if (on && !raf) raf = requestAnimationFrame(update); }, { passive: true });
    let resizeRaf = 0;
    addEventListener('resize', () => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(setup); });
    roomy.addEventListener('change', setup);
    reduced.addEventListener('change', setup);
    if (document.fonts) document.fonts.ready.then(setup);
    setup();
  }

  /* ---------- Heading reveals: staggered clip-path wipes ---------- */
  function initReveal() {
    const heads = $$('.h2').filter(h => $('.reveal', h));
    if (reduced.matches || !('IntersectionObserver' in window)) {
      $$('.reveal').forEach(r => r.classList.add('is-in'));
      return;
    }
    heads.forEach(h => $$('.reveal', h).forEach((r, i) => r.style.setProperty('--d', i * 140 + 'ms')));
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      $$('.reveal', en.target).forEach(r => r.classList.add('is-in'));
      io.unobserve(en.target);
    }), { rootMargin: '0px 0px -10% 0px' });
    heads.forEach(h => io.observe(h));
  }

  /* ---------- Numbers: count up once on entering the viewport ---------- */
  function initCounters() {
    const els = $$('[data-count-to]');
    if (!els.length || reduced.matches) return; // markup already holds the final values
    const nf = new Intl.NumberFormat('en-IN');
    els.forEach(el => { el.textContent = '0'; });
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      const el = en.target;
      const to = Number(el.dataset.countTo);
      const delay = els.indexOf(el) * 150;
      const t0 = performance.now() + delay;
      const step = now => {
        const t = clamp((now - t0) / 1800, 0, 1);
        el.textContent = nf.format(Math.round(to * (1 - Math.pow(1 - t, 4))));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), { threshold: .6 });
    els.forEach(el => io.observe(el));
  }

  /* ---------- Custom select: APG select-only combobox ---------- */
  function initSelect(root, onChange) {
    const combo = $('[role="combobox"]', root);
    const list = $('[role="listbox"]', root);
    const opts = $$('[role="option"]', root);
    const valueEl = $('[data-select-value]', root);
    const input = $('[data-select-input]', root);
    const placeholder = valueEl.textContent;
    let active = -1, selected = -1, open = false;
    combo.classList.add('is-empty');

    function setActive(i) {
      active = clamp(i, 0, opts.length - 1);
      opts.forEach((o, j) => o.classList.toggle('is-active', j === active));
      combo.setAttribute('aria-activedescendant', opts[active].id);
      const o = opts[active];
      if (o.offsetTop < list.scrollTop) list.scrollTop = o.offsetTop;
      else if (o.offsetTop + o.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = o.offsetTop + o.offsetHeight - list.clientHeight;
    }
    function setOpen(v) {
      open = v;
      root.classList.toggle('is-open', v);
      combo.setAttribute('aria-expanded', String(v));
      if (v) setActive(selected >= 0 ? selected : 0);
      else { combo.removeAttribute('aria-activedescendant'); opts.forEach(o => o.classList.remove('is-active')); }
    }
    function select(i) {
      selected = i;
      opts.forEach((o, j) => o.setAttribute('aria-selected', String(j === i)));
      valueEl.textContent = i >= 0 ? opts[i].firstChild.textContent.trim() : placeholder;
      input.value = i >= 0 ? opts[i].dataset.value : '';
      combo.classList.toggle('is-empty', i < 0);
      onChange();
    }
    function typeahead(ch) {
      const from = open ? active + 1 : 0;
      for (let n = 0; n < opts.length; n++) {
        const i = (from + n) % opts.length;
        if (opts[i].textContent.trim().toLowerCase().startsWith(ch)) { if (!open) setOpen(true); setActive(i); return; }
      }
    }

    combo.addEventListener('click', () => setOpen(!open));
    combo.addEventListener('keydown', e => {
      const k = e.key;
      if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { typeahead(k.toLowerCase()); return; }
      if (!open) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End'].includes(k)) {
          e.preventDefault();
          setOpen(true);
          if (k === 'Home') setActive(0);
          if (k === 'End') setActive(opts.length - 1);
        }
        return;
      }
      switch (k) {
        case 'ArrowDown': e.preventDefault(); setActive(active + 1); break;
        case 'ArrowUp':
          e.preventDefault();
          if (e.altKey) { select(active); setOpen(false); } else setActive(active - 1);
          break;
        case 'Home': e.preventDefault(); setActive(0); break;
        case 'End': e.preventDefault(); setActive(opts.length - 1); break;
        case 'Enter':
        case ' ': e.preventDefault(); select(active); setOpen(false); break;
        case 'Escape': e.preventDefault(); e.stopPropagation(); setOpen(false); break;
        case 'Tab': select(active); setOpen(false); break;
      }
    });
    list.addEventListener('mousedown', e => e.preventDefault()); // keep focus on the combobox
    opts.forEach((o, i) => {
      o.addEventListener('click', () => { select(i); setOpen(false); combo.focus(); });
      o.addEventListener('mouseenter', () => setActive(i));
    });
    combo.addEventListener('blur', () => { if (open) setOpen(false); });
    document.addEventListener('pointerdown', e => { if (open && !root.contains(e.target)) setOpen(false); });

    return { reset: () => { select(-1); setOpen(false); } };
  }

  /* ---------- Contact form: live validation, budget slider, success state ---------- */
  function initForm() {
    const form = $('[data-form]');
    if (!form) return;
    const success = $('[data-success]');
    const submit = $('[data-submit]');
    const status = $('[data-form-status]');
    const name = $('#f-name');
    const email = $('#f-email');
    const msg = $('#f-msg');
    const combo = $('#f-type');
    const typeInput = $('[data-select-input]', form);
    const msgCount = $('[data-msg-count]');
    const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
    const MIN_MSG = 20;

    const rules = {
      name: {
        el: name,
        check: v => v.trim().length >= 2 ? '' : v.trim() ? 'Please use at least 2 characters.' : 'Please tell us your name.'
      },
      email: {
        el: email,
        check: v => !v.trim() ? 'We need an email address to reply to.' : EMAIL.test(v.trim()) ? '' : 'That address looks incomplete. Try name@example.com.'
      },
      type: {
        el: combo,
        value: () => typeInput.value,
        check: v => v ? '' : 'Choose the kind of project.'
      },
      message: {
        el: msg,
        check: v => v.trim().length >= MIN_MSG ? '' : `Please write at least ${MIN_MSG} characters about the project.`
      }
    };
    const keys = Object.keys(rules);
    const touched = new Set();

    function validate(key, show) {
      const r = rules[key];
      const err = r.check(r.value ? r.value() : r.el.value);
      if (show) {
        const field = r.el.closest('.field');
        const errEl = document.getElementById(r.el.getAttribute('aria-describedby').split(' ').pop());
        field.classList.toggle('is-invalid', Boolean(err));
        field.classList.toggle('is-valid', !err);
        r.el.setAttribute('aria-invalid', String(Boolean(err)));
        if (errEl.textContent !== err) errEl.textContent = err;
      }
      return !err;
    }
    // Errors stay quiet until a field is left once, or has been valid once; after that they update on every keystroke.
    function check(key) {
      if (validate(key, false)) touched.add(key);
      validate(key, touched.has(key));
    }
    function refresh() {
      const left = keys.filter(k => !validate(k, false)).length;
      submit.disabled = left > 0;
      const text = left ? `${left} required field${left > 1 ? 's' : ''} to complete` : 'Ready to send';
      if (status.textContent !== text) status.textContent = text;
      msgCount.textContent = `${msg.value.trim().length} / ${MIN_MSG}`;
    }

    const select = initSelect($('[data-select]', form), () => { check('type'); refresh(); });

    form.addEventListener('input', e => {
      const key = keys.find(k => rules[k].el === e.target);
      if (key) check(key);
      refresh();
    });
    form.addEventListener('focusout', e => {
      const key = keys.find(k => rules[k].el === e.target);
      if (!key) return;
      touched.add(key);
      validate(key, true);
    });

    // Budget slider, in lakh (L) and crore (Cr)
    const range = $('#f-budget');
    const out = $('[data-budget-out]');
    const rangeWrap = $('[data-range]');
    const trim = n => n.toFixed(2).replace(/\.?0+$/, '');
    const shown = v => v >= 500 ? '₹ 5 Cr +' : v >= 100 ? `₹ ${trim(v / 100)} Cr` : `₹ ${v} L`;
    const spoken = v => v >= 500 ? '5 crore rupees or more' : v >= 100 ? `${trim(v / 100)} crore rupees` : `${v} lakh rupees`;
    function updateBudget() {
      const v = Number(range.value);
      out.textContent = shown(v);
      range.setAttribute('aria-valuetext', spoken(v));
      rangeWrap.style.setProperty('--p', ((v - range.min) / (range.max - range.min)).toFixed(4));
    }
    out.setAttribute('aria-live', 'off'); // the slider's aria-valuetext already speaks the value
    range.addEventListener('input', updateBudget);
    updateBudget();

    form.addEventListener('submit', e => {
      e.preventDefault(); // no real submission
      keys.forEach(k => touched.add(k));
      const results = keys.map(k => validate(k, true));
      if (results.includes(false)) {
        rules[keys[results.indexOf(false)]].el.focus();
        return;
      }
      $('[data-success-name]').textContent = ', ' + name.value.trim().split(/\s+/)[0];
      form.hidden = true;
      success.hidden = false;
      success.scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' });
      $('[data-success-title]').focus({ preventScroll: true });
    });

    $('[data-reset]').addEventListener('click', () => {
      form.reset();
      select.reset();
      touched.clear();
      keys.forEach(k => {
        const r = rules[k];
        r.el.closest('.field').classList.remove('is-invalid', 'is-valid');
        r.el.removeAttribute('aria-invalid');
        document.getElementById(r.el.getAttribute('aria-describedby').split(' ').pop()).textContent = '';
      });
      updateBudget();
      refresh();
      success.hidden = true;
      form.hidden = false;
      name.focus();
    });

    refresh();
  }

  /* ---------- Custom cursor: ring, grows on links, "View" on project rows ---------- */
  function initCursor() {
    const cur = $('[data-cursor]');
    if (!cur || !fine.matches || reduced.matches) return;
    const label = $('.cursor__label', cur);
    document.documentElement.classList.add('has-cursor');
    cur.classList.add('is-hidden');
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, seen = false;

    function step() {
      x = lerp(x, tx, .25);
      y = lerp(y, ty, .25);
      cur.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > .1 ? requestAnimationFrame(step) : 0;
    }
    // State comes from whatever sits under the ring, so it stays right while the page scrolls under a still mouse.
    function sync(target) {
      const t = target instanceof Element ? target : document.body;
      const row = t.closest('.idx__row');
      cur.classList.toggle('is-hidden', !seen || Boolean(t.closest('.form')));
      cur.classList.toggle('is-view', Boolean(row));
      cur.classList.toggle('is-link', !row && Boolean(t.closest('a, button, label, .member__card')));
      if (row) label.textContent = row.getAttribute('aria-expanded') === 'true' ? 'Close' : 'View';
    }
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      if (!seen) { x = tx; y = ty; seen = true; }
      sync(e.target);
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    let scrollRaf = 0;
    addEventListener('scroll', () => {
      if (!seen || scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; sync(document.elementFromPoint(tx, ty)); });
    }, { passive: true });
    addEventListener('click', e => sync(e.target)); // row label flips between View and Close
    document.documentElement.addEventListener('mouseleave', () => cur.classList.add('is-hidden'));
    document.documentElement.addEventListener('mouseenter', () => { if (seen) cur.classList.remove('is-hidden'); });
  }

  /* ---------- Team: tap to flip on touch (hover and keyboard focus are CSS) ---------- */
  function initTeam() {
    $$('.member__card').forEach(card => card.addEventListener('click', () => {
      if (!fine.matches) card.classList.toggle('is-flipped');
    }));
  }

  /* ---------- Back to top ---------- */
  function initToTop() {
    const btn = $('[data-to-top]');
    if (!btn) return;
    btn.addEventListener('click', () => {
      scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
      const top = $('#top');
      if (top) top.focus({ preventScroll: true });
    });
  }

  initClock();
  initMenu();
  initSectionIndex();
  initHeroType();
  initIndex();
  initFilters();
  initProcess();
  initReveal();
  initCounters();
  initForm();
  initCursor();
  initTeam();
  initToTop();
})();

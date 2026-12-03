/* ==========================================================================
   Ledopia — immersive layer (loaded after theme.js)
   Small, dependency-free modules. Each one starts only when its element is on
   the page and does nothing for visitors who prefer reduced motion where it
   would only be decoration.
   ========================================================================== */
(() => {
  const theme = window.theme || {};
  const root = document.documentElement;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const track = (name, props) => {
    if (typeof theme.track === 'function') theme.track(name, props);
  };
  const MOODS = {
    sunset: ['#ff7a3d', '#ff3f7f'],
    aurora: ['#34e0b0', '#3a8bff'],
    galaxy: ['#8b6cff', '#2b6cff'],
    moon: ['#f4d58d', '#ff9f5a'],
    neon: ['#ff3fa4', '#22d3ee'],
    off: ['#2b3a66', '#14141c'],
    overhead: ['#c9d6ff', '#2b3a66'],
  };

  /* Header: height for the hero overlap, and a "scrolled" state --------- */
  function headerGroup() {
    const sections = [...document.querySelectorAll('.shopify-section-group-header-group')];
    if (!sections.length) return;
    const update = () => {
      const height = sections.reduce((sum, el) => sum + el.offsetHeight, 0);
      root.style.setProperty('--header-group-h', `${height}px`);
    };
    update();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(update);
      sections.forEach((el) => observer.observe(el));
    }
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        root.classList.toggle('is-scrolled', window.scrollY > 24);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* Ambient light follows the section in view ---------------------------- */
  function ambient() {
    const sections = document.querySelectorAll('[data-ambient]');
    if (!sections.length || !('IntersectionObserver' in window)) return;
    const apply = (value) => {
      const [a, b] = (MOODS[value] || value.split(',')).map((color) => color.trim());
      if (a) root.style.setProperty('--amb-a', a);
      if (b) root.style.setProperty('--amb-b', b);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) apply(entry.target.dataset.ambient);
        });
      },
      { rootMargin: '-45% 0px -45% 0px' }
    );
    sections.forEach((el) => observer.observe(el));
  }

  /* Soft light that follows the mouse (desktop only) --------------------- */
  function cursorLight() {
    const light = document.querySelector('.lx-cursor');
    if (!light || !finePointer.matches || reduced()) return;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 3;
    let tx = x;
    let ty = y;
    let running = false;
    const step = () => {
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      light.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5) requestAnimationFrame(step);
      else running = false;
    };
    window.addEventListener(
      'pointermove',
      (event) => {
        tx = event.clientX;
        ty = event.clientY;
        light.classList.add('is-on');
        if (!running) {
          running = true;
          requestAnimationFrame(step);
        }
      },
      { passive: true }
    );
    document.addEventListener('pointerleave', () => light.classList.remove('is-on'));
  }

  /* Pause looping animations while they are off screen ------------------- */
  function pauseOffscreen() {
    const targets = document.querySelectorAll('[data-anim-pause], .room, .lx-marquee');
    if (!targets.length || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle('is-paused', !entry.isIntersecting));
    });
    targets.forEach((el) => observer.observe(el));
  }

  /* Scroll progress (--p from 0 to 1) for words and parallax tiles ------- */
  function scrollProgress() {
    const items = [...document.querySelectorAll('[data-progress]')];
    if (!items.length) return;
    if (reduced()) {
      items.forEach((el) => el.style.setProperty('--p', '1'));
      return;
    }
    const visible = new Set();
    let ticking = false;
    const update = () => {
      ticking = false;
      const vh = window.innerHeight;
      visible.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const start = vh * 0.85;
        const distance = rect.height * 0.75 + vh * 0.25;
        const progress = Math.min(1.15, Math.max(0, (start - rect.top) / distance));
        el.style.setProperty('--p', progress.toFixed(3));
      });
    };
    const request = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        });
        request();
      });
      items.forEach((el) => observer.observe(el));
    } else {
      items.forEach((el) => visible.add(el));
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
  }

  /* Mood room ------------------------------------------------------------- */
  class MoodRoom extends HTMLElement {
    connectedCallback() {
      this.stage = this.querySelector('[data-room-stage]');
      this.buttons = [...this.querySelectorAll('[data-mood-button]')];
      this.details = [...this.querySelectorAll('[data-mood-detail]')];
      this.caption = this.querySelector('[data-room-caption]');
      this.photos = [...this.querySelectorAll('[data-mood-photo]')];
      if (!this.stage || !this.buttons.length) return;
      this.buttons.forEach((button, index) => {
        button.addEventListener('click', () => this.select(index, true));
        button.addEventListener('keydown', (event) => this.onKey(event, index));
      });
      const initial = Math.max(0, this.buttons.findIndex((b) => b.dataset.moodButton === this.dataset.initial));
      // The room starts dark and switches on the first time it is seen
      // (with photos, only when there is a "Lights off" photo to start from).
      const offIndex = this.buttons.findIndex((b) => b.dataset.moodButton === 'off');
      const canStartDark = !this.photos.length || this.photos.some((p) => p.dataset.moodPhoto === String(offIndex));
      if (!reduced() && 'IntersectionObserver' in window && this.dataset.startDark !== 'false' && canStartDark) {
        this.select(initial, false, 'off');
        const observer = new IntersectionObserver(
          ([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            setTimeout(() => this.select(initial, false), 450);
          },
          { threshold: 0.45 }
        );
        observer.observe(this.stage);
      } else {
        this.select(initial, false);
      }
    }

    onKey(event, index) {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(event.key in keys)) return;
      event.preventDefault();
      const next = (index + keys[event.key] + this.buttons.length) % this.buttons.length;
      this.select(next, true);
      this.buttons[next].focus();
    }

    select(index, byUser, stageMood) {
      const button = this.buttons[index];
      const mood = button.dataset.moodButton;
      this.stage.dataset.mood = stageMood || mood;
      if (this.photos.length) {
        const shown = stageMood ? this.buttons.findIndex((b) => b.dataset.moodButton === stageMood) : index;
        this.photos.forEach((photo) => photo.classList.toggle('is-active', photo.dataset.moodPhoto === String(shown)));
      }
      this.buttons.forEach((b, i) => {
        b.setAttribute('aria-checked', String(i === index));
        b.tabIndex = i === index ? 0 : -1;
      });
      this.details.forEach((d) => {
        d.hidden = d.dataset.moodDetail !== String(index);
      });
      if (this.caption) {
        this.caption.querySelector('[data-caption-text]').textContent = button.dataset.moodName || mood;
        this.caption.style.setProperty('--mood-color', (MOODS[mood] || MOODS.sunset)[0]);
      }
      this.stage.setAttribute('aria-label', button.dataset.moodLabel || '');
      if (!stageMood) {
        const colors = MOODS[mood];
        if (colors && this.closest('[data-ambient]')) {
          root.style.setProperty('--amb-a', colors[0]);
          root.style.setProperty('--amb-b', colors[1]);
        }
      }
      if (byUser) {
        button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
        track('mood_select', { mood });
      }
    }
  }
  customElements.define('mood-room', MoodRoom);

  /* Before / after slider ------------------------------------------------- */
  class BeforeAfter extends HTMLElement {
    connectedCallback() {
      this.range = this.querySelector('input[type="range"]');
      if (!this.range) return;
      const set = (value) => this.style.setProperty('--pos', `${value}%`);
      set(this.range.value);
      this.range.addEventListener('input', () => set(this.range.value));
      this.range.addEventListener('change', () => track('compare_slide', { position: this.range.value }), { once: true });
      // Gentle hint on first view: the divider sweeps once to show it moves.
      if (!reduced() && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver(
          ([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            const start = performance.now();
            const tick = (now) => {
              const t = Math.min(1, (now - start) / 1600);
              const value = 50 + Math.sin(t * Math.PI * 2) * 14 * (1 - t);
              this.range.value = value.toFixed(1);
              set(this.range.value);
              if (t < 1 && !this.touched) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          },
          { threshold: 0.6 }
        );
        observer.observe(this);
        this.range.addEventListener('pointerdown', () => {
          this.touched = true;
        });
      }
    }
  }
  customElements.define('before-after', BeforeAfter);

  /* Product cards: light that follows the pointer + slight tilt ---------- */
  function cardEffects() {
    if (!finePointer.matches || reduced()) return;
    document.addEventListener(
      'pointermove',
      (event) => {
        const stage = event.target.closest && event.target.closest('.lx-card');
        if (!stage) return;
        const box = stage.querySelector('.lx-card__stage');
        if (!box) return;
        const rect = box.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        box.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        box.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        box.style.setProperty('--rx', `${((px - 0.5) * 5).toFixed(2)}deg`);
        box.style.setProperty('--ry', `${((0.5 - py) * 5).toFixed(2)}deg`);
      },
      { passive: true }
    );
    document.addEventListener(
      'pointerout',
      (event) => {
        const card = event.target.closest && event.target.closest('.lx-card');
        if (!card || card.contains(event.relatedTarget)) return;
        const box = card.querySelector('.lx-card__stage');
        box?.style.setProperty('--rx', '0deg');
        box?.style.setProperty('--ry', '0deg');
      },
      { passive: true }
    );
  }

  /* "I'm interested" hearts on product cards (pre-launch) ---------------- */
  function cardInterest() {
    const KEY = 'ledopia-interest';
    const read = () => {
      try {
        return JSON.parse(localStorage.getItem(KEY) || '[]');
      } catch (error) {
        return [];
      }
    };
    const paint = (scope = document) => {
      const saved = read();
      scope.querySelectorAll('[data-card-interest]').forEach((button) => {
        if (saved.includes(button.dataset.product)) button.setAttribute('aria-pressed', 'true');
      });
    };
    paint();
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-card-interest]');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      if (button.getAttribute('aria-pressed') === 'true') return;
      const handle = button.dataset.product;
      try {
        const list = read().filter((h) => h !== handle);
        list.push(handle);
        localStorage.setItem(KEY, JSON.stringify(list.slice(-200)));
      } catch (error) {
        /* storage blocked */
      }
      document.querySelectorAll(`[data-card-interest][data-product="${CSS.escape(handle)}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', 'true');
        b.setAttribute('aria-label', b.dataset.doneLabel || b.getAttribute('aria-label'));
      });
      track('interest', { product: handle, source: 'card' });
    });
    // Cards that arrive later (filters, recommendations) get their state too.
    if ('MutationObserver' in window) {
      new MutationObserver((records) => {
        records.forEach((record) => record.addedNodes.forEach((node) => node.querySelectorAll && paint(node)));
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  /* Menu: glow color follows the hovered link ---------------------------- */
  function menuGlow() {
    const menu = document.querySelector('.lx-menu');
    if (!menu) return;
    const colors = ['#ff7a3d', '#34e0b0', '#8b6cff', '#f4d58d', '#ff3fa4'];
    menu.querySelectorAll('.lx-menu__link').forEach((link, index) => {
      link.addEventListener('pointerenter', () => menu.style.setProperty('--menu-glow', colors[index % colors.length]));
      link.addEventListener('focus', () => menu.style.setProperty('--menu-glow', colors[index % colors.length]));
    });
    // Same-page anchors (#mood-room) close the menu.
    menu.addEventListener('click', (event) => {
      const link = event.target.closest('a[href*="#"]');
      if (link && new URL(link.href).pathname === window.location.pathname && menu.open) menu.close();
    });
  }

  headerGroup();
  ambient();
  cursorLight();
  pauseOffscreen();
  scrollProgress();
  cardEffects();
  cardInterest();
  menuGlow();
  document.addEventListener('shopify:section:load', () => {
    ambient();
    pauseOffscreen();
    scrollProgress();
  });
})();

/* ==========================================================================
   Afterglow — theme scripts
   Small, dependency-free custom elements. Every visitor-facing string comes
   from window.theme.strings (translated in Liquid).
   ========================================================================== */
(() => {
  const theme = window.theme || { routes: {}, strings: {} };
  const parser = new DOMParser();
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Live announcements ---------------------------------------------------- */
  let announceFrame;
  function announce(text) {
    const region = document.getElementById('sr-announcer');
    if (!region || !text) return;
    cancelAnimationFrame(announceFrame);
    region.textContent = '';
    announceFrame = requestAnimationFrame(() => {
      region.textContent = text;
    });
  }

  function debounce(fn, wait) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }

  function restoreFocus(id, fallback) {
    if (!id) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (el) el.focus({ preventScroll: true });
      else if (fallback && document.contains(fallback)) fallback.focus({ preventScroll: true });
    });
  }

  /* Motion ----------------------------------------------------------------
     Elements marked [data-reveal] play a CSS entrance on load. Here we hide
     only the ones that start below the fold and replay the entrance as they
     scroll into view, in small staggered batches. Nothing runs for visitors
     who prefer reduced motion, in the theme editor, or when the setting is off.
     ---------------------------------------------------------------------- */
  const motion = (() => {
    const root = document.documentElement;
    let observer = null;
    let batch = [];
    let frame = 0;

    const enabled = () =>
      root.classList.contains('anim-reveal') &&
      !reducedMotion() &&
      'IntersectionObserver' in window &&
      !(window.Shopify && window.Shopify.designMode);

    function flush() {
      frame = 0;
      batch
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .forEach((el, index) => {
          el.style.setProperty('--reveal-delay', `${Math.min(index, 7) * 90}ms`);
          el.classList.remove('reveal-pending');
          el.classList.add('reveal-in');
        });
      batch = [];
    }

    function onIntersect(entries) {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        batch.push(entry.target);
      });
      if (batch.length && !frame) frame = requestAnimationFrame(flush);
    }

    function scan(scope = document) {
      if (!enabled()) return;
      if (!observer) observer = new IntersectionObserver(onIntersect, { rootMargin: '0px 0px -8% 0px' });
      const fold = window.innerHeight;
      scope.querySelectorAll('[data-reveal]:not(.reveal-pending):not(.reveal-in)').forEach((el) => {
        if (el.getBoundingClientRect().top < fold) return; // on screen: the CSS entrance is already playing
        el.classList.add('reveal-pending');
        el.querySelectorAll('.value-prop__icon > *').forEach((shape) => shape.setAttribute('pathLength', '1'));
        observer.observe(el);
      });
    }

    function headerOnScroll() {
      const wrap = document.querySelector('.site-header-wrap--sticky[data-hide-on-scroll]');
      const section = wrap && wrap.closest('.shopify-section');
      if (!section || reducedMotion()) return;
      let lastY = window.scrollY;
      let ticking = false;
      const update = () => {
        ticking = false;
        const y = window.scrollY;
        const delta = y - lastY;
        const busy = section.querySelector('details[open]') || document.querySelector('dialog[open]');
        if (busy || y < section.offsetHeight * 2 || delta < -6) section.classList.remove('is-header-hidden');
        else if (delta > 6) section.classList.add('is-header-hidden');
        if (Math.abs(delta) > 6 || y < 10) lastY = y;
      };
      window.addEventListener(
        'scroll',
        () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(update);
        },
        { passive: true }
      );
      section.addEventListener('focusin', () => section.classList.remove('is-header-hidden'));
    }

    function init() {
      scan();
      headerOnScroll();
      document.addEventListener('shopify:section:load', (event) => scan(event.target));
    }

    return { init, scan };
  })();

  function bumpCart() {
    if (reducedMotion()) return;
    document.querySelectorAll('.cart-link').forEach((link) => {
      link.classList.remove('is-bumping');
      void link.offsetWidth; // restart the animation if it is already running
      link.classList.add('is-bumping');
      link.addEventListener('animationend', () => link.classList.remove('is-bumping'), { once: true });
    });
  }

  /* Dialog helpers (menu drawer, search modal) --------------------------- */
  const dialogTriggers = new WeakMap();

  function openDialog(dialog, trigger) {
    if (!dialog || dialog.open) return;
    dialogTriggers.set(dialog, trigger || document.activeElement);
    dialog.showModal();
    document.body.classList.add('overflow-hidden');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
  }

  function closeDialog(dialog) {
    if (dialog && dialog.open) dialog.close();
  }

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open-dialog]');
    if (opener) {
      event.preventDefault();
      openDialog(document.getElementById(opener.dataset.openDialog), opener);
      return;
    }
    const closer = event.target.closest('[data-close-dialog]');
    if (closer) {
      closeDialog(closer.closest('dialog'));
      return;
    }
    // Click on the backdrop (the dialog element itself) closes it.
    if (event.target instanceof HTMLDialogElement && event.target.open) {
      closeDialog(event.target);
    }
  });

  document.addEventListener(
    'close',
    (event) => {
      const dialog = event.target;
      if (!(dialog instanceof HTMLDialogElement)) return;
      if (!document.querySelector('dialog[open]')) document.body.classList.remove('overflow-hidden');
      const trigger = dialogTriggers.get(dialog);
      if (trigger) {
        trigger.setAttribute('aria-expanded', 'false');
        if (document.contains(trigger)) trigger.focus({ preventScroll: true });
      }
    },
    true
  );

  /* Auto-submitting selects (localization, sort without JS fallback) ----- */
  document.addEventListener('change', (event) => {
    const el = event.target;
    if (el.matches && el.matches('[data-autosubmit]') && el.form) el.form.submit();
  });

  /* Header dropdowns: one open at a time, Escape + outside click close ---- */
  function closeNavDetails(except) {
    document.querySelectorAll('[data-nav-details][open]').forEach((details) => {
      if (details !== except) details.removeAttribute('open');
    });
  }

  document.addEventListener('toggle', (event) => {
    const details = event.target;
    if (details.matches && details.matches('[data-nav-details]') && details.open) closeNavDetails(details);
  }, true);

  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-nav-details]')) closeNavDetails();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = document.querySelector('[data-nav-details][open]');
    if (open) {
      open.removeAttribute('open');
      open.querySelector('summary')?.focus();
    }
  });

  /* ======================================================================
     Cart
     ====================================================================== */
  function cartSectionIds() {
    const ids = ['cart-drawer', 'cart-icon-bubble'];
    document.querySelectorAll('[data-cart-section]').forEach((el) => ids.push(el.dataset.cartSection));
    return [...new Set(ids)];
  }

  function renderCartSections(sections) {
    if (!sections) return;
    Object.entries(sections).forEach(([id, html]) => {
      if (!html) return;
      const doc = parser.parseFromString(html, 'text/html');
      const fresh = doc.querySelector(`[data-cart-render="${id}"]`);
      if (!fresh) return;
      document.querySelectorAll(`[data-cart-render="${id}"]`).forEach((target) => {
        target.innerHTML = fresh.innerHTML;
      });
    });
  }

  async function postJSON(url, body) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok || data.status) throw data;
    return data;
  }

  function showCartStatus(container, message) {
    const status = container ? container.querySelector('[data-cart-status]') : null;
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  }

  const pendingLines = new Map();

  async function changeLine(line, quantity, source) {
    const container = source.closest('[data-cart-render]');
    const focusedId = document.activeElement ? document.activeElement.id : null;
    container?.setAttribute('aria-busy', 'true');
    try {
      const data = await postJSON(`${theme.routes.cartChange}.js`, {
        line: Number(line),
        quantity: Number(quantity),
        sections: cartSectionIds(),
        sections_url: window.location.pathname,
      });
      renderCartSections(data.sections);
      restoreFocus(focusedId, container);
      announce(theme.strings.cartUpdated);
    } catch (error) {
      showCartStatus(container, error.description || error.message || theme.strings.cartError);
    } finally {
      container?.removeAttribute('aria-busy');
    }
  }

  function queueLineChange(input) {
    const line = input.dataset.line;
    clearTimeout(pendingLines.get(line));
    pendingLines.set(
      line,
      setTimeout(() => {
        pendingLines.delete(line);
        changeLine(line, input.value, input);
      }, 350)
    );
  }

  document.addEventListener('change', (event) => {
    const input = event.target.closest && event.target.closest('input[data-line]');
    if (input) queueLineChange(input);
  });

  document.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-line-remove]');
    if (remove) {
      event.preventDefault();
      changeLine(remove.dataset.lineRemove, 0, remove);
    }
  });

  const saveNote = debounce((textarea) => {
    postJSON(`${theme.routes.cartUpdate}.js`, { note: textarea.value }).catch(() => {});
  }, 400);

  document.addEventListener('input', (event) => {
    if (event.target.matches && event.target.matches('[data-cart-note]')) saveNote(event.target);
  });

  class CartDrawer extends HTMLElement {
    connectedCallback() {
      this.dialog = this.querySelector('dialog');
      this.addEventListener('click', (event) => {
        if (event.target.closest('[data-cart-close]')) this.close();
      });
    }

    open(trigger) {
      if (!this.dialog) return;
      openDialog(this.dialog, trigger);
    }

    close() {
      closeDialog(this.dialog);
    }
  }
  customElements.define('cart-drawer', CartDrawer);

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-cart-open]');
    if (!trigger) return;
    const drawer = document.querySelector('cart-drawer');
    if (theme.cartType !== 'drawer' || !drawer || theme.template === 'cart') return;
    event.preventDefault();
    drawer.open(trigger);
  });

  /* Add to cart ---------------------------------------------------------- */
  class ProductForm extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.form.addEventListener('submit', (event) => this.onSubmit(event));
    }

    setError(message) {
      const error = this.querySelector('[data-form-error]');
      if (!error) return;
      error.textContent = message || '';
      error.hidden = !message;
    }

    async onSubmit(event) {
      const drawer = document.querySelector('cart-drawer');
      if (theme.cartType !== 'drawer' || !drawer) return; // normal submit → cart page
      event.preventDefault();

      const button = event.submitter || this.form.querySelector('[type="submit"]');
      if (!button || button.disabled || button.getAttribute('aria-busy') === 'true') return;

      button.setAttribute('aria-busy', 'true');
      button.classList.add('is-loading');
      this.setError('');

      const formData = new FormData(this.form);
      formData.append('sections', cartSectionIds().join(','));
      formData.append('sections_url', window.location.pathname);

      try {
        const response = await fetch(`${theme.routes.cartAdd}.js`, {
          method: 'POST',
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: formData,
        });
        const data = await response.json();
        if (!response.ok || data.status) {
          this.setError(data.description || data.message || theme.strings.cartError);
          return;
        }
        renderCartSections(data.sections);
        bumpCart();
        announce(theme.strings.addedToCart);
        if (drawer.dialog && drawer.dialog.open) {
          // Added from inside the drawer (upsell): that button was re-rendered.
          if (!document.contains(button)) drawer.querySelector('[data-cart-close]')?.focus();
        } else {
          drawer.open(button);
        }
      } catch (error) {
        this.setError(theme.strings.cartError);
      } finally {
        button.removeAttribute('aria-busy');
        button.classList.remove('is-loading');
      }
    }
  }
  customElements.define('product-form', ProductForm);

  /* Quantity stepper ------------------------------------------------------ */
  class QuantityInput extends HTMLElement {
    connectedCallback() {
      this.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-step]');
        const input = this.querySelector('input');
        if (!button || !input) return;
        event.preventDefault();
        const step = Number(input.step) || 1;
        const min = input.min !== '' ? Number(input.min) : 0;
        const max = input.max !== '' ? Number(input.max) : Infinity;
        const previous = Number(input.value) || 0;
        let next = button.dataset.step === 'up' ? previous + step : previous - step;
        next = Math.min(Math.max(next, min), max);
        if (next === previous) return;
        input.value = next;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
  }
  customElements.define('quantity-input', QuantityInput);

  /* ======================================================================
     Product page
     ====================================================================== */
  class MediaGallery extends HTMLElement {
    connectedCallback() {
      this.tabs = [...this.querySelectorAll('[role="tab"]')];
      if (!this.tabs.length) return;
      this.tabs.forEach((tab) => tab.addEventListener('click', () => this.select(tab.dataset.mediaId)));
      this.querySelector('[role="tablist"]').addEventListener('keydown', (event) => {
        const index = this.tabs.indexOf(document.activeElement);
        if (index < 0) return;
        let next = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % this.tabs.length;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + this.tabs.length) % this.tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = this.tabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        this.tabs[next].focus();
        this.select(this.tabs[next].dataset.mediaId);
      });
    }

    select(mediaId) {
      if (!this.tabs || !this.tabs.length) return;
      const id = String(mediaId);
      if (!this.tabs.some((tab) => tab.dataset.mediaId === id)) return;
      this.tabs.forEach((tab) => {
        const active = tab.dataset.mediaId === id;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      this.querySelectorAll('[data-media-slide]').forEach((slide) => {
        const active = slide.dataset.mediaId === id;
        slide.hidden = !active;
        slide.toggleAttribute('inert', !active);
        if (!active) slide.querySelectorAll('video').forEach((video) => video.pause());
      });
    }
  }
  customElements.define('media-gallery', MediaGallery);

  class VariantPicker extends HTMLElement {
    connectedCallback() {
      const json = this.querySelector('script[data-variants]');
      this.variants = json ? JSON.parse(json.textContent) : [];
      this.addEventListener('change', () => this.onChange());
    }

    get section() {
      return this.closest('[data-product-section]');
    }

    selectedOptions() {
      return [...this.querySelectorAll('fieldset')].map((fieldset) => {
        const checked = fieldset.querySelector('input:checked');
        return checked ? checked.value : null;
      });
    }

    setIdInputs(variant) {
      this.section.querySelectorAll('form[data-type="add-to-cart-form"] input[name="id"]').forEach((input) => {
        input.value = variant ? variant.id : '';
        input.disabled = !variant;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }

    setUnavailable() {
      const sectionId = this.dataset.section;
      const button = document.querySelector(`#buy-${sectionId} [type="submit"]`);
      if (button) {
        button.disabled = true;
        button.textContent = theme.strings.unavailable;
      }
      const inventory = document.getElementById(`inventory-${sectionId}`);
      if (inventory) inventory.innerHTML = '';
    }

    async onChange() {
      const options = this.selectedOptions();
      const variant = this.variants.find((v) => v.options.every((value, i) => value === options[i]));
      const sectionId = this.dataset.section;

      this.querySelectorAll('[data-selected-value]').forEach((el, i) => {
        el.textContent = options[i] ? `: ${options[i]}` : '';
      });

      this.setIdInputs(variant);
      if (!variant) {
        this.setUnavailable();
        announce(theme.strings.unavailable);
        return;
      }

      if (this.dataset.updateUrl === 'true') {
        window.history.replaceState({}, '', `${this.dataset.url}?variant=${variant.id}`);
      }

      if (variant.featured_media) {
        this.section.querySelector('media-gallery')?.select(variant.featured_media.id);
      }

      this.controller?.abort();
      this.controller = new AbortController();
      const focusedId = document.activeElement ? document.activeElement.id : null;

      try {
        const response = await fetch(`${this.dataset.url}?variant=${variant.id}&section_id=${sectionId}`, {
          signal: this.controller.signal,
        });
        const doc = parser.parseFromString(await response.text(), 'text/html');
        ['price', 'inventory', 'buy', 'picker'].forEach((key) => {
          const current = document.getElementById(`${key}-${sectionId}`);
          const fresh = doc.getElementById(`${key}-${sectionId}`);
          if (current && fresh) current.innerHTML = fresh.innerHTML;
        });
        restoreFocus(focusedId);
        announce(theme.strings.variantUpdated);
      } catch (error) {
        if (error.name !== 'AbortError') {
          const button = document.querySelector(`#buy-${sectionId} [type="submit"]`);
          if (button) {
            button.disabled = !variant.available;
            button.textContent = variant.available ? theme.strings.addToCart : theme.strings.soldOut;
          }
        }
      }
    }
  }
  customElements.define('variant-picker', VariantPicker);

  class ProductRecommendations extends HTMLElement {
    connectedCallback() {
      const load = async () => {
        try {
          const response = await fetch(this.dataset.url);
          const doc = parser.parseFromString(await response.text(), 'text/html');
          const fresh = doc.querySelector('product-recommendations');
          if (fresh && fresh.innerHTML.trim().length) {
            this.innerHTML = fresh.innerHTML;
            motion.scan(this);
          } else {
            this.closest('.shopify-section')?.setAttribute('hidden', '');
          }
        } catch (error) {
          /* keep section empty */
        }
      };
      if (!('IntersectionObserver' in window)) return load();
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries[0].isIntersecting) return;
          observer.disconnect();
          load();
        },
        { rootMargin: '0px 0px 400px 0px' }
      );
      observer.observe(this);
    }
  }
  customElements.define('product-recommendations', ProductRecommendations);

  /* ======================================================================
     Drop countdown
     ====================================================================== */
  class DropCountdown extends HTMLElement {
    connectedCallback() {
      this.end = Date.parse(this.dataset.end);
      if (Number.isNaN(this.end)) return;
      this.units = {
        days: this.querySelector('[data-unit="days"]'),
        hours: this.querySelector('[data-unit="hours"]'),
        minutes: this.querySelector('[data-unit="minutes"]'),
        seconds: this.querySelector('[data-unit="seconds"]'),
      };
      this.tick();
      this.timer = setInterval(() => this.tick(), 1000);
    }

    disconnectedCallback() {
      clearInterval(this.timer);
    }

    tick() {
      const remaining = this.end - Date.now();
      const live = this.querySelector('[data-countdown-live]');
      const ended = this.querySelector('[data-countdown-ended]');
      if (remaining <= 0) {
        clearInterval(this.timer);
        if (live) live.hidden = true;
        if (ended) ended.hidden = false;
        return;
      }
      if (live) live.hidden = false;
      if (ended) ended.hidden = true;
      const total = Math.floor(remaining / 1000);
      const values = {
        days: Math.floor(total / 86400),
        hours: Math.floor((total % 86400) / 3600),
        minutes: Math.floor((total % 3600) / 60),
        seconds: total % 60,
      };
      Object.entries(values).forEach(([unit, value]) => {
        const el = this.units[unit];
        const text = String(value).padStart(2, '0');
        if (el && el.textContent !== text) el.textContent = text;
      });
    }
  }
  customElements.define('drop-countdown', DropCountdown);

  /* ======================================================================
     Predictive search
     ====================================================================== */
  class PredictiveSearch extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input[type="search"]');
      this.results = this.querySelector('[data-predictive-results]');
      if (!this.input || !this.results) return;
      this.input.addEventListener('input', debounce(() => this.search(), 250));
    }

    async search() {
      const query = this.input.value.trim();
      if (!query) {
        this.results.innerHTML = '';
        this.results.hidden = true;
        return;
      }
      this.controller?.abort();
      this.controller = new AbortController();
      this.setAttribute('aria-busy', 'true');
      const params = new URLSearchParams({
        q: query,
        section_id: 'predictive-search',
        'resources[type]': 'product,collection,page,article',
        'resources[limit]': '5',
        'resources[limit_scope]': 'each',
      });
      try {
        const response = await fetch(`${theme.routes.predictiveSearch}?${params}`, { signal: this.controller.signal });
        const doc = parser.parseFromString(await response.text(), 'text/html');
        const fresh = doc.querySelector('[data-predictive-content]');
        this.results.innerHTML = fresh ? fresh.innerHTML : '';
        this.results.hidden = false;
        const summary = fresh ? fresh.dataset.summary : '';
        if (summary) announce(summary);
      } catch (error) {
        if (error.name !== 'AbortError') this.results.hidden = true;
      } finally {
        this.removeAttribute('aria-busy');
      }
    }
  }
  customElements.define('predictive-search', PredictiveSearch);

  /* ======================================================================
     Collection & search filters
     ====================================================================== */
  class FacetsForm extends HTMLElement {
    connectedCallback() {
      this.sectionId = this.dataset.sectionId;
      this.addEventListener('change', debounce((event) => {
        if (event.target.closest('form[data-facets]')) this.submit();
      }, 350));
      this.addEventListener('submit', (event) => {
        if (!event.target.matches('form[data-facets]')) return;
        event.preventDefault();
        this.submit();
      });
      this.addEventListener('click', (event) => {
        const link = event.target.closest('a[data-facet-link]');
        if (link) {
          event.preventDefault();
          this.load(new URL(link.href).searchParams.toString(), true);
          return;
        }
        const toggle = event.target.closest('[data-facets-toggle]');
        if (toggle) {
          const panel = this.querySelector('[data-facets-panel]');
          const open = !panel.classList.contains('is-open');
          panel.classList.toggle('is-open', open);
          toggle.setAttribute('aria-expanded', String(open));
        }
      });
      this.onPop = () => this.load(window.location.search.slice(1), false);
      window.addEventListener('popstate', this.onPop);
    }

    disconnectedCallback() {
      window.removeEventListener('popstate', this.onPop);
    }

    submit() {
      const form = this.querySelector('form[data-facets]');
      if (!form) return;
      const params = new URLSearchParams(new FormData(form));
      [...params.keys()].forEach((key) => {
        if (params.get(key) === '') params.delete(key);
      });
      this.load(params.toString(), true);
    }

    async load(query, push) {
      const focusedId = document.activeElement ? document.activeElement.id : null;
      const openDetails = [...this.querySelectorAll('details[id][open]')].map((d) => d.id);
      const panelOpen = this.querySelector('[data-facets-panel]')?.classList.contains('is-open');
      this.setAttribute('aria-busy', 'true');
      try {
        const separator = query ? '&' : '';
        const response = await fetch(`${window.location.pathname}?${query}${separator}section_id=${this.sectionId}`);
        const doc = parser.parseFromString(await response.text(), 'text/html');
        const fresh = doc.querySelector('facets-form');
        if (!fresh) return;
        this.innerHTML = fresh.innerHTML;
        motion.scan(this);
        openDetails.forEach((id) => document.getElementById(id)?.setAttribute('open', ''));
        if (panelOpen) {
          this.querySelector('[data-facets-panel]')?.classList.add('is-open');
          this.querySelector('[data-facets-toggle]')?.setAttribute('aria-expanded', 'true');
        }
        if (push) window.history.pushState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
        restoreFocus(focusedId);
        const count = this.querySelector('[data-results-count]');
        announce(count ? count.textContent.trim() : theme.strings.resultsUpdated);
      } finally {
        this.removeAttribute('aria-busy');
      }
    }
  }
  customElements.define('facets-form', FacetsForm);

  /* ======================================================================
     Privacy-friendly analytics
     - Sends only event names plus a product handle or traffic source.
       No names, emails, account IDs or cookies of our own.
     - Skipped in the theme editor, for Do Not Track / Global Privacy
       Control, and on devices where the owner opened ?analytics=off.
     - Every event is also dispatched as a "ledopia:track" DOM event and
       published to Shopify customer events (Shopify.analytics.publish).
     ====================================================================== */
  const analytics = (() => {
    const cfg = theme.analytics || {};
    const OFF_KEY = 'ledopia-analytics-off';
    const queue = [];
    const ua = navigator.userAgent || '';
    const inApp = /musical_ly|bytedance|tiktok/i.test(ua)
      ? 'tiktok'
      : /instagram/i.test(ua)
        ? 'instagram'
        : /fban|fbav/i.test(ua)
          ? 'facebook'
          : '';

    function read(area, key) {
      try {
        return window[area].getItem(key);
      } catch (error) {
        return null;
      }
    }

    function write(area, key, value) {
      try {
        if (value === null) window[area].removeItem(key);
        else window[area].setItem(key, value);
      } catch (error) {
        /* storage blocked: nothing to remember */
      }
    }

    function toast(message) {
      if (!message) return;
      const el = document.createElement('p');
      el.className = 'analytics-toast';
      el.setAttribute('role', 'status');
      el.textContent = message;
      document.body.append(el);
      setTimeout(() => el.remove(), 4500);
    }

    // Owner switch: yourstore.com/?analytics=off stops counting this device.
    function ownerSwitch() {
      const params = new URLSearchParams(window.location.search);
      const value = params.get('analytics');
      if (value !== 'off' && value !== 'on') return;
      const off = value === 'off';
      write('localStorage', OFF_KEY, off ? '1' : null);
      write('localStorage', 'umami.disabled', off ? '1' : null);
      write('localStorage', 'plausible_ignore', off ? 'true' : null);
      params.delete('analytics');
      const query = params.toString();
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
      toast(off ? theme.strings.analyticsOff : theme.strings.analyticsOn);
    }

    function blocked() {
      if (window.Shopify && window.Shopify.designMode) return true;
      if (document.querySelector('[data-analytics-skip]')) return true; // owner-only pages
      if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return true;
      return read('localStorage', OFF_KEY) === '1';
    }

    function deliver(name, props) {
      if (cfg.provider === 'umami' && window.umami && typeof window.umami.track === 'function') {
        window.umami.track(name, props);
      } else if (cfg.provider === 'plausible' && typeof window.plausible === 'function') {
        window.plausible(name, { props });
      }
    }

    function flush() {
      queue.splice(0).forEach(([name, props]) => deliver(name, props));
    }

    function loadProvider() {
      const script = document.createElement('script');
      script.defer = true;
      if (cfg.provider === 'umami' && cfg.umamiId && cfg.umamiSrc) {
        script.src = cfg.umamiSrc;
        script.dataset.websiteId = cfg.umamiId;
        script.dataset.doNotTrack = 'true';
        script.dataset.excludeHash = 'true';
        script.addEventListener('load', flush);
      } else if (cfg.provider === 'plausible' && cfg.plausibleDomain && cfg.plausibleSrc) {
        window.plausible =
          window.plausible ||
          function plausibleQueue() {
            (window.plausible.q = window.plausible.q || []).push(arguments);
          };
        script.src = cfg.plausibleSrc;
        script.dataset.domain = cfg.plausibleDomain;
      } else {
        return;
      }
      document.head.append(script);
    }

    function track(name, props = {}) {
      if (blocked()) return;
      const clean = {};
      Object.entries(props).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') clean[key] = String(value).slice(0, 80);
      });
      document.dispatchEvent(new CustomEvent('ledopia:track', { detail: { name, props: clean } }));
      try {
        window.Shopify?.analytics?.publish?.(`ledopia_${name}`, clean);
      } catch (error) {
        /* customer events not available */
      }
      if (cfg.provider === 'umami' && !(window.umami && window.umami.track)) queue.push([name, clean]);
      else deliver(name, clean);
    }

    // One "landing" per visit, so TikTok's in-app browser (which often sends
    // no referrer) still shows up as a traffic source.
    function landing() {
      if (read('sessionStorage', 'ledopia-landed')) return;
      write('sessionStorage', 'ledopia-landed', '1');
      const params = new URLSearchParams(window.location.search);
      let referrer = '';
      try {
        referrer = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
      } catch (error) {
        referrer = '';
      }
      if (referrer === window.location.hostname.replace(/^www\./, '')) referrer = '';
      track('landing', {
        source: params.get('utm_source') || (inApp ? `${inApp}-app` : '') || referrer || 'direct',
        campaign: params.get('utm_campaign'),
        content: params.get('utm_content'),
        page: theme.template,
      });
    }

    function init() {
      if (inApp) document.documentElement.classList.add('in-app', `in-app-${inApp}`);
      ownerSwitch();
      if (!blocked()) loadProvider();
      landing();
      const product = document.querySelector('[data-product-handle]');
      if (product) track('product_view', { product: product.dataset.productHandle });
      // Broken links show up in analytics, so you can fix them.
      if (theme.template === '404') track('not_found', { path: window.location.pathname });
    }

    theme.track = track; // used by ledopia.js (mood room, cards, compare slider)
    return { init, track };
  })();

  /* ======================================================================
     Pre-launch mode
     ====================================================================== */
  if (theme.prelaunch) {
    // Belt and braces: even if a cart form slipped in (an app block, an old
    // link), nothing posts to the cart or checkout while in pre-launch.
    document.addEventListener(
      'submit',
      (event) => {
        const action = (event.target.getAttribute('action') || '').toLowerCase();
        if (action.includes('/cart') || action.includes('/checkout')) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      true
    );
  }

  // "Coming soon" + "I'm interested" on product pages (snippets/prelaunch-buy).
  class ProductInterest extends HTMLElement {
    static KEY = 'ledopia-interest';

    connectedCallback() {
      this.handle = this.dataset.product;
      this.hint = this.querySelector('[data-coming-soon-hint]');
      this.status = this.querySelector('[data-interest-status]');
      this.bar = this.querySelector('[data-interest-bar]');
      this.buttons = [...this.querySelectorAll('[data-interest]')];
      this.buttons.forEach((button) => button.addEventListener('click', () => this.markInterest(button)));
      this.querySelector('[data-coming-soon]')?.addEventListener('click', () => this.showHint());
      if (this.stored().includes(this.handle)) this.render();
      this.setupBar();
    }

    disconnectedCallback() {
      this.observer?.disconnect();
      if (this.bar && !this.contains(this.bar)) this.bar.remove();
    }

    stored() {
      try {
        return JSON.parse(localStorage.getItem(ProductInterest.KEY) || '[]');
      } catch (error) {
        return [];
      }
    }

    markInterest(button) {
      if (this.done) return;
      try {
        const list = this.stored().filter((handle) => handle !== this.handle);
        list.push(this.handle);
        localStorage.setItem(ProductInterest.KEY, JSON.stringify(list.slice(-200)));
      } catch (error) {
        /* storage blocked: still counted once for this page view */
      }
      analytics.track('interest', { product: this.handle });
      this.render();
      if (this.status) this.status.textContent = theme.strings.interestDone;
      if (!reducedMotion()) {
        button.classList.add('is-popping');
        button.addEventListener('animationend', () => button.classList.remove('is-popping'), { once: true });
      }
    }

    render() {
      this.done = true;
      this.buttons.forEach((button) => {
        button.setAttribute('aria-pressed', 'true');
        button.setAttribute('aria-disabled', 'true');
        const label = button.querySelector('[data-interest-label]');
        if (label) label.textContent = theme.strings.interestDone;
      });
    }

    showHint() {
      if (this.hint) this.hint.hidden = false;
      if (this.hintTracked) return;
      this.hintTracked = true;
      analytics.track('coming_soon_tap', { product: this.handle });
    }

    // Mobile: keep the interest button reachable while the main one is off screen.
    setupBar() {
      const main = this.querySelector('.prelaunch-buy__interest');
      if (!this.bar || !main || !('IntersectionObserver' in window)) return;
      document.body.append(this.bar);
      this.bar.hidden = false;
      this.bar.setAttribute('inert', '');
      this.observer = new IntersectionObserver(([entry]) => {
        const show = !entry.isIntersecting;
        this.bar.classList.toggle('is-visible', show);
        this.bar.toggleAttribute('inert', !show);
      });
      this.observer.observe(main);
    }
  }
  customElements.define('product-interest', ProductInterest);

  // Page not found: offer the product whose name best matches the broken
  // address (e.g. a mistyped TikTok link), keeping its tracking tags.
  class NotFoundSuggest extends HTMLElement {
    async connectedCallback() {
      const match = window.location.pathname.match(/\/(?:products|collections)\/([^/?#]+)/);
      if (!match || !theme.routes.predictiveSearch) return;
      const skip = new Set(['with', 'for', 'and', 'the', 'from', 'new', 'pcs']);
      const words = decodeURIComponent(match[1])
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 2 && !skip.has(word))
        .slice(0, 4);
      for (let count = words.length; count > 0; count -= 1) {
        const product = await this.search(words.slice(0, count).join(' '));
        if (product) {
          this.show(product);
          return;
        }
      }
    }

    async search(query) {
      try {
        const params = new URLSearchParams({ q: query, 'resources[type]': 'product', 'resources[limit]': '1' });
        const response = await fetch(`${theme.routes.predictiveSearch}.json?${params}`);
        if (!response.ok) return null;
        const data = await response.json();
        return data?.resources?.results?.products?.[0] || null;
      } catch (error) {
        return null;
      }
    }

    show(product) {
      const link = this.querySelector('[data-not-found-link]');
      const title = this.querySelector('[data-not-found-title]');
      const image = this.querySelector('[data-not-found-img]');
      if (!link || !title || !product.url) return;
      link.href = `${product.url.split('?')[0]}${window.location.search}`;
      title.textContent = product.title;
      const src = product.featured_image?.url || product.image;
      if (image && src) {
        image.src = `${src}${src.includes('?') ? '&' : '?'}width=320`;
        image.hidden = false;
      }
      this.hidden = false;
    }
  }
  customElements.define('not-found-suggest', NotFoundSuggest);

  // Owner tool (/collections/all?view=links): links with the video number
  // filled in, plus copy buttons.
  class TikTokLinks extends HTMLElement {
    connectedCallback() {
      this.tags = this.dataset.tags || '';
      this.input = this.querySelector('[data-video-number]');
      this.status = this.querySelector('[data-copy-status]');
      this.input?.addEventListener('input', () => this.update());
      this.addEventListener('click', (event) => {
        const button = event.target.closest('[data-copy]');
        if (button) this.copy(button);
      });
      this.update();
    }

    update() {
      const number = Math.max(1, Math.min(999, parseInt(this.input?.value, 10) || 1));
      const content = `video-${String(number).padStart(2, '0')}`;
      this.querySelectorAll('[data-link]').forEach((code) => {
        const url = `${code.dataset.base}?${this.tags}&utm_content=${content}`;
        code.textContent = url;
        const button = code.closest('.tiktok-link')?.querySelector('[data-copy]');
        if (button) button.dataset.copy = url;
      });
    }

    async copy(button) {
      const text = button.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
      } catch (error) {
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.append(field);
        field.select();
        document.execCommand('copy');
        field.remove();
      }
      const label = button.textContent;
      button.textContent = 'Copied';
      if (this.status) this.status.textContent = 'Link copied';
      setTimeout(() => {
        button.textContent = label;
      }, 1600);
    }
  }
  customElements.define('tiktok-links', TikTokLinks);


  motion.init();
  analytics.init();
})();

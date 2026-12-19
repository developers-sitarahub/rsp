/* Roop Sari theme scripts */
(function () {
  'use strict';

  var T = window.theme || { routes: {}, strings: {} };
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Money ---------- */
  function formatMoney(cents, format) {
    if (typeof cents === 'string') cents = cents.replace('.', '');
    format = format || T.moneyFormat || '₹{{amount}}';
    var placeholder = /\{\{\s*(\w+)\s*\}\}/;
    function withDelims(n, precision, thousands, decimal) {
      thousands = thousands || ','; decimal = decimal || '.';
      if (isNaN(n) || n == null) return 0;
      n = (n / 100.0).toFixed(precision);
      var parts = n.split('.');
      var dollars = parts[0].replace(/(\d)(?=(\d\d\d)+(?!\d))/g, '$1' + thousands);
      return dollars + (parts[1] ? decimal + parts[1] : '');
    }
    var match = format.match(placeholder);
    var value = '';
    switch (match ? match[1] : 'amount') {
      case 'amount': value = withDelims(cents, 2); break;
      case 'amount_no_decimals': value = withDelims(cents, 0); break;
      case 'amount_with_comma_separator': value = withDelims(cents, 2, '.', ','); break;
      case 'amount_no_decimals_with_comma_separator': value = withDelims(cents, 0, '.', ','); break;
      case 'amount_with_apostrophe_separator': value = withDelims(cents, 2, "'", '.'); break;
      default: value = withDelims(cents, 2);
    }
    return format.replace(placeholder, value);
  }
  T.formatMoney = formatMoney;

  /* ---------- Toast ---------- */
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2400);
  }
  T.toast = toast;

  /* ---------- Header ---------- */
  function initHeader() {
    var header = $('[data-header]');
    if (header) {
      var lastY = window.scrollY;
      var onScroll = function () {
        var y = window.scrollY;
        header.classList.toggle('is-scrolled', y > 10);
        // Tuck the header away while reading down the page; bring it back on any scroll up
        if (document.body.classList.contains('anim-header-hide')) {
          var menuOpen = document.querySelector('.mobile-menu.is-open, .drawer.is-open, .header:focus-within');
          if (y > 240 && y > lastY + 4 && !menuOpen) document.body.classList.add('header-hidden');
          else if (y < lastY - 4 || y <= 240) document.body.classList.remove('header-hidden');
        }
        lastY = y;
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
    var menu = $('[data-mobile-menu]');
    if (!menu) return;
    var open = function () { menu.classList.add('is-open'); menu.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; };
    var close = function () { menu.classList.remove('is-open'); menu.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; };
    $$('[data-menu-open]').forEach(function (b) { b.addEventListener('click', open); });
    $$('[data-menu-close]', menu).forEach(function (b) { b.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------- Slideshow ---------- */
  function initSlider(root) {
    var slides = $$('[data-slide]', root);
    var dots = $$('[data-slider-dot]', root);
    if (slides.length < 2) return;
    var index = 0, timer = null;
    var delay = parseInt(root.getAttribute('data-autoplay'), 10) || 0;

    function go(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) {
        var active = n === index;
        s.classList.toggle('is-active', active);
        s.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      dots.forEach(function (d, n) { d.classList.toggle('is-active', n === index); });
    }
    function play() { if (delay && !reduceMotion) { stop(); timer = setInterval(function () { go(index + 1); }, delay); } }
    function stop() { if (timer) clearInterval(timer); timer = null; }

    var prev = $('[data-slider-prev]', root), next = $('[data-slider-next]', root);
    if (prev) prev.addEventListener('click', function () { go(index - 1); play(); });
    if (next) next.addEventListener('click', function () { go(index + 1); play(); });
    dots.forEach(function (d) { d.addEventListener('click', function () { go(parseInt(d.getAttribute('data-slider-dot'), 10)); play(); }); });
    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', play);
    root.addEventListener('focusin', stop);

    var startX = null;
    root.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; stop(); }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1), keepGoing());
      startX = null; play();
    });
    go(0); play();

    // Theme editor: show the selected slide
    root.addEventListener('shopify:block:select', function (e) {
      var i = slides.indexOf(e.target.closest('[data-slide]'));
      if (i > -1) { stop(); go(i); }
    });
  }

  /* ---------- Rails (horizontal carousels) ---------- */
  function initRail(root) {
    var tracks = $$('[data-rail-track]', root);
    if (!tracks.length) return;
    var prev = $('[data-rail-prev]', root), next = $('[data-rail-next]', root);
    var dotsWrap = root.parentElement ? $('[data-rail-dots]', root.parentElement) : null;

    function step(track) {
      var item = track.children[0];
      if (!item) return track.clientWidth;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return item.getBoundingClientRect().width + gap;
    }
    function pages(track) { return Math.max(1, Math.round((track.scrollWidth - track.clientWidth) / step(track)) + 1); }
    function update() {
      var t = tracks[0];
      var atStart = tracks.every(function (tr) { return tr.scrollLeft <= 2; });
      var atEnd = tracks.every(function (tr) { return tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 2; });
      var scrollable = tracks.some(function (tr) { return tr.scrollWidth > tr.clientWidth + 2; });
      if (prev) { prev.disabled = atStart; prev.hidden = !scrollable; }
      if (next) { next.disabled = atEnd; next.hidden = !scrollable; }
      if (dotsWrap) {
        var count = scrollable ? pages(t) : 0;
        if (dotsWrap.children.length !== count) {
          dotsWrap.innerHTML = '';
          for (var i = 0; i < count; i++) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'bar'; b.setAttribute('aria-label', String(i + 1));
            (function (n) { b.addEventListener('click', function () { t.scrollTo({ left: n * step(t) }); }); })(i);
            dotsWrap.appendChild(b);
          }
        }
        var current = Math.round(t.scrollLeft / step(t));
        $$('.bar', dotsWrap).forEach(function (b, n) { b.classList.toggle('is-active', n === current); });
      }
    }
    function move(dir) {
      tracks.forEach(function (tr) { tr.scrollBy({ left: dir * step(tr) }); });
    }
    if (prev) prev.addEventListener('click', function () { move(-1); });
    if (next) next.addEventListener('click', function () { move(1); });
    tracks.forEach(function (tr) { tr.addEventListener('scroll', function () { window.requestAnimationFrame(update); }, { passive: true }); });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- Video reels (coverflow) ---------- */
  function initReels(root) {
    var reels = $$('[data-reel]', root);
    if (!reels.length) return;
    var dots = $$('[data-reels-dot]', root.parentElement);
    var index = parseInt(root.getAttribute('data-start'), 10) || 0;
    var muted = true;
    var progressRaf = null;
    var autoTimer = null;
    var entrance = reduceMotion ? 0 : (parseInt(root.getAttribute('data-entrance'), 10) || 0);
    var autoplay = root.getAttribute('data-autoplay') === 'true' && !reduceMotion;
    var storyMs = parseInt(root.getAttribute('data-story'), 10) || 5000;
    var gathered = false;
    var inView = false;
    // Card offsets (in card widths) when spread out, and when bunched before the entrance
    var SPREAD = [0, 0.9, 1.34, 1.69], BUNCHED = [0, 0.53, 0.99, 1.35];

    function layout() {
      var w = reels[0].offsetWidth;
      var narrow = window.innerWidth < 990;
      var offs = gathered ? BUNCHED : SPREAD;
      var k = gathered ? 0.93 : 1;
      var len = reels.length;
      reels.forEach(function (r, n) {
        var off = n - index;
        // Circular: the strip loops, so there are always cards on both sides
        if (len > 2) {
          if (off > len / 2) off -= len;
          else if (off < -len / 2) off += len;
          else if (off === len / 2 && r._off !== undefined && r._off < 0) off = -off; // even count: keep side
        }
        // A card that jumps from one end to the other fades in at its new spot instead of sliding across
        var wraps = r._off !== undefined && Math.abs(off - r._off) > 1 && !gathered;
        r._off = off;
        if (wraps) {
          r.classList.add('is-wrapping');
          r.style.setProperty('--o', 0);
        }
        var abs = Math.abs(off);
        var sign = off < 0 ? -1 : 1;
        var x = 0, s = 1, o = 1, z = 10 - abs;
        if (abs === 1) { s = 0.78; x = sign * w * offs[1]; }
        else if (abs === 2) { s = 0.66; x = sign * w * offs[2]; o = narrow ? 0 : 0.88; }
        else if (abs >= 3) { s = 0.55; x = sign * w * offs[3]; o = narrow ? 0 : 0.6; }
        s = s * k;
        r.style.setProperty('--x', x + 'px');
        r.style.setProperty('--s', s);
        r.style.setProperty('--z', z);
        if (wraps) {
          void r.offsetWidth; // commit the new position while invisible
          r.classList.remove('is-wrapping');
        }
        r.style.setProperty('--o', o);
        r.classList.toggle('is-active', off === 0);
        r.setAttribute('aria-hidden', off === 0 ? 'false' : 'true');
        // progress segments
        $$('.reel__progress span', r).forEach(function (seg, k) {
          seg.classList.toggle('is-done', k < index);
          seg.classList.toggle('is-current', k === index);
        });
      });
      dots.forEach(function (d, n) { d.classList.toggle('is-active', n === index); });
    }

    function stopAll() {
      reels.forEach(function (r) {
        var v = $('[data-reel-video]', r);
        if (v) { v.pause(); }
        r.classList.remove('is-playing');
      });
      cancelAnimationFrame(progressRaf);
      clearTimeout(autoTimer);
    }

    function trackProgress(reel, video) {
      var seg = $('.reel__progress span.is-current', reel);
      function tick() {
        if (!seg) return;
        var p = 0;
        if (video && video.duration) p = (video.currentTime / video.duration) * 100;
        seg.style.setProperty('--progress', p + '%');
        progressRaf = requestAnimationFrame(tick);
      }
      tick();
    }

    function play(reel) {
      var v = $('[data-reel-video]', reel);
      if (!v) {
        // No video: animate the story bar and auto-advance like a story.
        reel.classList.add('is-playing');
        var seg = $('.reel__progress span.is-current', reel);
        var start = performance.now(), dur = storyMs;
        (function tick(now) {
          var p = Math.min(100, ((now - start) / dur) * 100);
          if (seg) seg.style.setProperty('--progress', p + '%');
          if (p < 100) progressRaf = requestAnimationFrame(tick);
          else { reel.classList.remove('is-playing'); go(index + 1, true); }
        })(start);
        return;
      }
      v.muted = muted;
      var p = v.play();
      reel.classList.add('is-playing');
      if (p && p.catch) p.catch(function () { reel.classList.remove('is-playing'); });
      trackProgress(reel, v);
      v.onended = function () { go(index + 1, true); };
    }

    function go(i, autoplay) {
      stopAll();
      index = (i + reels.length) % reels.length;
      $$('.reel__progress span', root).forEach(function (s) { s.style.removeProperty('--progress'); });
      layout();
      if (autoplay) play(reels[index]);
    }

    reels.forEach(function (r, n) {
      r.addEventListener('click', function (e) {
        if (n !== index) { e.preventDefault(); go(n, keepGoing()); return; }
      });
      var btn = $('[data-reel-play]', r);
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (n !== index) { go(n, true); return; }
        if (r.classList.contains('is-playing')) stopAll(); else play(r);
      });
      var mute = $('[data-reel-mute]', r);
      mute.addEventListener('click', function (e) {
        e.stopPropagation();
        muted = !muted;
        reels.forEach(function (x) {
          x.classList.toggle('is-unmuted', !muted);
          var v = $('[data-reel-video]', x); if (v) v.muted = muted;
        });
      });
    });

    var prev = $('[data-reels-prev]', root), next = $('[data-reels-next]', root);
    function keepGoing() { return autoplay && inView; }
    if (prev) prev.addEventListener('click', function () { go(index - 1, keepGoing()); });
    if (next) next.addEventListener('click', function () { go(index + 1, keepGoing()); });
    dots.forEach(function (d) { d.addEventListener('click', function () { go(parseInt(d.getAttribute('data-reels-dot'), 10), keepGoing()); }); });

    var startX = null;
    root.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1), keepGoing());
      startX = null;
    });
    window.addEventListener('resize', layout);

    // Fan-out entrance: start bunched (without animating), spread when the section comes into view
    if (entrance && 'IntersectionObserver' in window) {
      gathered = true;
      root.classList.add('no-anim');
      layout();
      void root.offsetWidth;
      root.classList.remove('no-anim');
    } else {
      layout();
    }
    function fanOut() {
      if (!gathered) return;
      gathered = false;
      root.style.setProperty('--reel-enter-dur', entrance + 'ms');
      root.classList.add('is-entering');
      layout();
      setTimeout(function () { root.classList.remove('is-entering'); }, entrance + 60);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          inView = en.isIntersecting;
          if (!inView) { stopAll(); return; }
          if (en.intersectionRatio >= 0.35) {
            fanOut();
            if (autoplay && !reels[index].classList.contains('is-playing')) {
              clearTimeout(autoTimer);
              autoTimer = setTimeout(function () { if (inView) play(reels[index]); }, entrance || 0);
            }
          }
        });
      }, { threshold: [0, 0.35] }).observe(root);
    }

    // Theme editor: show the reel being edited
    var section = root.closest('.shopify-section') || root;
    section.addEventListener('shopify:block:select', function (e) {
      var i = reels.indexOf(e.target.closest('[data-reel]'));
      if (i > -1) { fanOut(); go(i); }
    });
  }

  /* ---------- Cart ---------- */
  var Cart = {
    drawer: null,
    open: function () {
      if (!this.drawer) return;
      this.drawer.classList.add('is-open');
      this.drawer.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    },
    close: function () {
      if (!this.drawer) return;
      this.drawer.classList.remove('is-open');
      this.drawer.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    },
    fetch: function () {
      return fetch((T.routes.cart || '/cart') + '.js', { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); });
    },
    add: function (formData) {
      return fetch((T.routes.cartAdd || '/cart/add') + '.js', {
        method: 'POST', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: formData
      }).then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) throw new Error(data.description || data.message || 'Error');
          return data;
        });
      });
    },
    change: function (line, quantity) {
      if (Cart.drawer) Cart.drawer.classList.add('is-loading');
      return fetch((T.routes.cartChange || '/cart/change') + '.js', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ line: line, quantity: quantity })
      }).then(function (r) { return r.json(); }).then(function (cart) {
        Cart.render(cart);
        if (document.body.classList.contains('template-cart')) window.location.reload();
        return cart;
      }).finally(function () { if (Cart.drawer) Cart.drawer.classList.remove('is-loading'); });
    },
    render: function (cart) {
      $$('[data-cart-count]').forEach(function (el) {
        var before = parseInt(el.textContent, 10) || 0;
        el.textContent = cart.item_count;
        if (cart.item_count > before) pop(el, 1.4);
      });
      $$('[data-cart-count-text]').forEach(function (el) { el.textContent = '(' + cart.item_count + ')'; });
      $$('[data-cart-subtotal]').forEach(function (el) { el.textContent = formatMoney(cart.total_price); });
      renderShipBar(cart.total_price);
      var wrap = $('[data-cart-items]');
      if (!wrap) return;
      if (!cart.item_count) { wrap.innerHTML = '<p class="drawer__empty">' + (T.strings.emptyCart || 'Your bag is empty') + '</p>'; return; }
      wrap.innerHTML = cart.items.map(function (item, i) {
        var line = i + 1;
        var img = item.image ? '<img src="' + item.image.replace(/(\.[a-z]+)(\?|$)/i, '_200x$1$2') + '" alt="">' : '';
        var variant = item.variant_title && item.variant_title !== 'Default Title' ? '<div class="line__variant">' + escapeHtml(item.variant_title) + '</div>' : '';
        return '<div class="line">' +
          '<a href="' + item.url + '" class="line__img">' + img + '</a>' +
          '<div class="line__info"><a href="' + item.url + '" class="line__title">' + escapeHtml(item.product_title) + '</a>' + variant +
          '<div class="line__price">' + formatMoney(item.final_line_price) + '</div>' +
          '<div class="qty qty--sm"><button type="button" data-qty-change="' + line + '" data-qty="' + (item.quantity - 1) + '" aria-label="-">' + svg('minus') + '</button>' +
          '<span>' + item.quantity + '</span>' +
          '<button type="button" data-qty-change="' + line + '" data-qty="' + (item.quantity + 1) + '" aria-label="+">' + svg('plus') + '</button></div></div>' +
          '<button type="button" class="line__remove" data-qty-change="' + line + '" data-qty="0">Remove</button></div>';
      }).join('');
    }
  };
  T.cart = Cart;

  /* ---------- Free shipping bar ---------- */
  function renderShipBar(total) {
    var bars = $$('[data-free-shipping]');
    if (!bars.length || !T.freeShipping) return;
    var rate = (window.Shopify && Shopify.currency && parseFloat(Shopify.currency.rate)) || 1;
    var goal = Math.round(T.freeShipping * rate);
    bars.forEach(function (bar) {
      var t = total == null ? (parseInt(bar.getAttribute('data-total'), 10) || 0) : total;
      var left = Math.max(0, goal - t), pct = Math.min(100, Math.round(t / goal * 100));
      bar.classList.toggle('is-done', left === 0);
      $('[data-free-shipping-text]', bar).textContent = left === 0 ? T.strings.freeShippingDone : T.strings.freeShippingLeft.replace('[amount]', formatMoney(left));
      $('[data-free-shipping-fill]', bar).style.transform = 'scaleX(' + (pct / 100) + ')';
    });
  }

  /* ---------- Cart note (drawer) ---------- */
  document.addEventListener('change', function (e) {
    if (!e.target.matches || !e.target.matches('[data-cart-note]')) return;
    fetch((T.routes.cart || '/cart') + '/update.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: e.target.value }) });
  });

  function svg(name) {
    var d = name === 'minus' ? 'M6 12h12' : 'M12 6v12M6 12h12';
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="' + d + '" stroke-linecap="round"/></svg>';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function initCart() {
    Cart.drawer = $('#CartDrawer');
    if (T.cartType === 'drawer') {
      $$('[data-cart-open]').forEach(function (a) {
        a.addEventListener('click', function (e) { e.preventDefault(); Cart.open(); });
      });
    }
    $$('[data-drawer-close]').forEach(function (b) { b.addEventListener('click', function () { Cart.close(); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') Cart.close(); });
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-qty-change]');
      if (!btn) return;
      e.preventDefault();
      Cart.change(parseInt(btn.getAttribute('data-qty-change'), 10), Math.max(0, parseInt(btn.getAttribute('data-qty'), 10)));
    });

    // AJAX add-to-cart forms
    document.addEventListener('submit', function (e) {
      var form = e.target.closest('form[data-product-form]');
      if (!form) return;
      e.preventDefault();
      var btn = (e.submitter && form.contains(e.submitter)) ? e.submitter : $('[type="submit"]', form);
      var err = $('[data-form-error]', form);
      if (err) err.textContent = '';
      var fd = new FormData(form);
      if (btn && btn.name) fd.set(btn.name, btn.value);
      if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
      Cart.add(fd)
        .then(function () { return Cart.fetch(); })
        .then(function (cart) {
          Cart.render(cart);
          if (T.cartType === 'drawer') Cart.open(); else toast(T.strings.added || 'Added to cart');
        })
        .catch(function (error) { if (err) err.textContent = error.message; else toast(error.message); })
        .finally(function () { if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); } });
    });
  }

  /* ---------- Wishlist (localStorage) ---------- */
  var WL_KEY = 'roopsari:wishlist';
  var Wishlist = {
    get: function () { try { return JSON.parse(localStorage.getItem(WL_KEY)) || []; } catch (e) { return []; } },
    set: function (list) { localStorage.setItem(WL_KEY, JSON.stringify(list)); Wishlist.sync(); },
    has: function (h) { return Wishlist.get().indexOf(h) > -1; },
    toggle: function (h) {
      var list = Wishlist.get(), i = list.indexOf(h);
      if (i > -1) list.splice(i, 1); else list.push(h);
      Wishlist.set(list);
      return i === -1;
    },
    sync: function () {
      var list = Wishlist.get();
      $$('[data-wishlist-toggle]').forEach(function (b) {
        var on = list.indexOf(b.getAttribute('data-wishlist-toggle')) > -1;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      $$('[data-wishlist-count]').forEach(function (el) { el.textContent = list.length; el.hidden = list.length === 0; });
    }
  };
  T.wishlist = Wishlist;

  function initWishlist() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wishlist-toggle]');
      if (!b) return;
      e.preventDefault();
      var added = Wishlist.toggle(b.getAttribute('data-wishlist-toggle'));
      if (added) pop(b, 1.25);
      toast(added ? 'Added to wishlist' : 'Removed from wishlist');
    });
    Wishlist.sync();

    var page = $('[data-wishlist-page]');
    if (!page) return;
    var list = Wishlist.get();
    if (!list.length) { page.innerHTML = '<p class="empty-state">' + (T.strings.wishlistEmpty || 'Your wishlist is empty.') + '</p>'; return; }
    Promise.all(list.map(function (h) {
      return fetch((T.routes.root || '/') .replace(/\/$/, '') + '/products/' + encodeURIComponent(h) + '.js')
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    })).then(function (products) {
      page.innerHTML = '<div class="grid">' + products.filter(Boolean).map(function (p) {
        var img = p.featured_image ? '<img class="card__img" src="' + p.featured_image + '" alt="' + escapeHtml(p.title) + '" loading="lazy">' : '';
        return '<div class="card"><div class="card__media"><a class="card__img-link" href="' + p.url + '">' + img + '</a>' +
          '<button type="button" class="card__wish is-active" data-wishlist-toggle="' + p.handle + '" aria-label="Remove">' +
          '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.5 0 5.7 3.4 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z"/></svg></button></div>' +
          '<div class="card__info"><a class="card__title" href="' + p.url + '">' + escapeHtml(p.title) + '</a><div class="card__price">' + formatMoney(p.price) + '</div></div>' +
          '<a class="btn btn--outline btn--block card__btn" href="' + p.url + '">Shop now</a></div>';
      }).join('') + '</div>';
      page.addEventListener('click', function (e) {
        var b = e.target.closest('[data-wishlist-toggle]');
        if (b && !Wishlist.has(b.getAttribute('data-wishlist-toggle'))) b.closest('.card').remove();
      });
    });
  }

  /* ---------- Predictive search ---------- */
  function initSearch() {
    $$('[data-predictive-search]').forEach(function (form) {
      var input = $('input[name="q"]', form);
      var box = $('[data-search-results]', form);
      if (!input || !box) return;
      var timer, controller;
      input.addEventListener('input', function () {
        clearTimeout(timer);
        var q = input.value.trim();
        if (q.length < 2) { box.hidden = true; return; }
        timer = setTimeout(function () {
          if (controller) controller.abort();
          controller = 'AbortController' in window ? new AbortController() : null;
          var url = (T.routes.predictiveSearch || '/search/suggest') + '.json?q=' + encodeURIComponent(q) +
            '&resources[type]=product,collection&resources[limit]=6&resources[options][unavailable_products]=last';
          fetch(url, controller ? { signal: controller.signal } : {})
            .then(function (r) { return r.json(); })
            .then(function (data) {
              var res = (data.resources && data.resources.results) || {};
              var products = res.products || [];
              var html = products.map(function (p) {
                var img = p.featured_image && p.featured_image.url ? '<img src="' + p.featured_image.url + '" alt="">' : '';
                return '<a class="ps-item" href="' + p.url + '">' + img + '<span><span class="ps-title">' + escapeHtml(p.title) +
                  '</span><br><span class="ps-price">' + formatMoney(Math.round(parseFloat(p.price) * 100)) + '</span></span></a>';
              }).join('');
              if (!html) html = '<div class="ps-empty">No results for “' + escapeHtml(q) + '”</div>';
              html += '<a class="ps-all" href="' + (T.routes.search || '/search') + '?q=' + encodeURIComponent(q) + '">View all results</a>';
              box.innerHTML = html;
              box.hidden = false;
            }).catch(function () {});
        }, 220);
      });
      document.addEventListener('click', function (e) { if (!form.contains(e.target)) box.hidden = true; });
      input.addEventListener('keydown', function (e) { if (e.key === 'Escape') box.hidden = true; });
    });
  }

  /* ---------- Product page ---------- */
  function initProduct(root) {
    var dataEl = $('[data-product-json]', root);
    if (!dataEl) return;
    var product = JSON.parse(dataEl.textContent);
    var form = $('form[data-product-form]', root);
    var idInput = form ? $('input[name="id"]', form) : null;
    var priceEl = $('[data-price]', root);
    var compareEl = $('[data-compare]', root);
    var saleEl = $('[data-sale]', root);
    var addBtn = $('[data-add-button]', root);
    var buyBtns = $('[data-buy-now]', root);

    // gallery
    var slides = $$('[data-media-id]', root);
    var thumbs = $$('[data-thumb]', root);
    var galleryMain = $('.gallery__main', root);
    function showMedia(id, scroll) {
      slides.forEach(function (s) {
        var on = String(s.getAttribute('data-media-id')) === String(id);
        s.classList.toggle('is-active', on);
        // Stacked / grid layouts scroll sideways on phones: bring the variant's image into view
        if (on && scroll && galleryMain && galleryMain.scrollWidth > galleryMain.clientWidth + 4) {
          galleryMain.scrollTo({ left: s.offsetLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      });
      thumbs.forEach(function (t) { t.classList.toggle('is-active', String(t.getAttribute('data-thumb')) === String(id)); });
    }
    thumbs.forEach(function (t) { t.addEventListener('click', function () { showMedia(t.getAttribute('data-thumb')); }); });

    // quantity
    $$('[data-qty-step]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var input = $('input[name="quantity"]', root);
        input.value = Math.max(1, (parseInt(input.value, 10) || 1) + parseInt(b.getAttribute('data-qty-step'), 10));
      });
    });

    function currentOptions() {
      return $$('[data-option-index]', root).map(function (fs) {
        var checked = $('input:checked', fs);
        return checked ? checked.value : null;
      });
    }
    function update() {
      var opts = currentOptions();
      var variant = product.variants.find(function (v) {
        return v.options.every(function (o, i) { return o === opts[i]; });
      });
      $$('[data-option-index]', root).forEach(function (fs, i) {
        var lbl = $('[data-option-value]', fs.parentElement);
        if (lbl) lbl.textContent = opts[i] || '';
      });
      if (!variant) {
        if (addBtn) { addBtn.disabled = true; addBtn.textContent = 'Unavailable'; }
        if (buyBtns) buyBtns.hidden = true;
        return;
      }
      if (idInput) idInput.value = variant.id;
      if (priceEl) priceEl.textContent = formatMoney(variant.price);
      if (compareEl) {
        var onSale = variant.compare_at_price && variant.compare_at_price > variant.price;
        compareEl.textContent = onSale ? formatMoney(variant.compare_at_price) : '';
        compareEl.hidden = !onSale;
        if (saleEl) saleEl.hidden = !onSale;
      }
      if (addBtn) {
        addBtn.disabled = !variant.available;
        addBtn.textContent = variant.available ? T.strings.addToCart : T.strings.soldOut;
      }
      if (buyBtns) buyBtns.hidden = !variant.available;
      if (variant.featured_media) showMedia(variant.featured_media.id, true);
      root.dispatchEvent(new CustomEvent('variant:change', { detail: { variant: variant } }));
      if (window.history.replaceState) {
        var url = new URL(window.location.href);
        url.searchParams.set('variant', variant.id);
        window.history.replaceState({}, '', url.toString());
      }
    }
    $$('[data-option-index] input', root).forEach(function (i) { i.addEventListener('change', update); });
    initProductExtras(root, product);
  }

  /* ---------- Product extras: stock, pickup, pairs well with, share, zoom ---------- */
  function initProductExtras(root, product) {
    var invEl = $('[data-inventory-json]', root);
    var inventory = invEl ? JSON.parse(invEl.textContent) : {};
    var stock = $('[data-inventory]', root);
    function renderStock(v) {
      if (!stock || !v) return;
      var info = inventory[v.id] || {}, threshold = parseInt(stock.getAttribute('data-threshold'), 10) || 5;
      var S = T.strings, html = '';
      if (!v.available) html = '<span class="stock-dot stock-dot--out"></span>' + S.outOfStock;
      else if (info.m === 'shopify' && info.q <= 0) html = '<span class="stock-dot stock-dot--low"></span>' + S.backorder;
      else if (info.m === 'shopify' && info.q <= threshold) html = '<span class="stock-dot stock-dot--low"></span>' + S.lowStock.replace('[count]', info.q);
      else if (stock.getAttribute('data-show-in-stock') === 'true') html = '<span class="stock-dot"></span>' + S.inStock;
      stock.innerHTML = html;
    }

    var pickup = $('[data-pickup]', root);
    function loadPickup(id) {
      if (!pickup || !id) return;
      var base = (pickup.getAttribute('data-root') || '/').replace(/\/?$/, '/');
      fetch(base + 'variants/' + id + '/?section_id=pickup-availability')
        .then(function (r) { return r.text(); })
        .then(function (text) {
          var doc = new DOMParser().parseFromString(text, 'text/html');
          var inner = doc.querySelector('.pickup__inner');
          pickup.innerHTML = inner ? inner.outerHTML : '';
        }).catch(function () { pickup.innerHTML = ''; });
    }
    if (pickup) loadPickup(pickup.getAttribute('data-variant'));

    root.addEventListener('variant:change', function (e) { renderStock(e.detail.variant); loadPickup(e.detail.variant.id); });

    var pairs = $('[data-complementary]', root);
    if (pairs) {
      fetch(pairs.getAttribute('data-url'))
        .then(function (r) { return r.text(); })
        .then(function (text) {
          var doc = new DOMParser().parseFromString(text, 'text/html');
          var res = doc.querySelector('[data-complementary-results]');
          if (res && res.children.length) { $('[data-complementary-list]', pairs).innerHTML = res.innerHTML; pairs.hidden = false; }
        }).catch(function () {});
    }

    $$('[data-copy-link]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var url = b.getAttribute('data-copy-link');
        if (navigator.share && window.matchMedia('(hover: none)').matches) { navigator.share({ title: product.title, url: url }).catch(function () {}); return; }
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () {
          b.classList.add('is-copied'); setTimeout(function () { b.classList.remove('is-copied'); }, 1800);
        }).catch(function () { window.prompt('Copy link', url); });
      });
    });

    // Lightbox
    var gallery = $('.gallery[data-zoom]', root), box = $('[data-lightbox]', root);
    if (gallery && box && box.showModal) {
      var imgs = $$('img[data-zoom-src]', gallery), img = $('[data-lightbox-img]', box), at = 0;
      function show(i) { at = (i + imgs.length) % imgs.length; img.src = imgs[at].getAttribute('data-zoom-src'); img.alt = imgs[at].alt; }
      imgs.forEach(function (im, i) {
        im.parentElement.classList.add('is-zoomable');
        im.addEventListener('click', function () { show(i); box.showModal(); });
      });
      $('[data-lightbox-close]', box).addEventListener('click', function () { box.close(); });
      $('[data-lightbox-prev]', box).addEventListener('click', function () { show(at - 1); });
      $('[data-lightbox-next]', box).addEventListener('click', function () { show(at + 1); });
      box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
      box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
      if (imgs.length < 2) $$('.lightbox__nav', box).forEach(function (n) { n.hidden = true; });
    }
  }

  /* ---------- Collection sort / filters ---------- */
  // Filters, sorting and pages update the product list in place (Section Rendering API),
  // so the banner and the rest of the page stay put. Without JS the form and links still work.
  var collectionFetch = null;
  function loadCollection(url, opts) {
    opts = opts || {};
    var root = $('[data-collection-root]');
    if (!root || !window.fetch || !window.DOMParser) { window.location.href = url; return; }
    var target = new URL(url, window.location.origin);
    target.searchParams.delete('section_id');
    var req = new URL(target.toString());
    req.searchParams.set('section_id', root.getAttribute('data-section'));
    if (collectionFetch) collectionFetch.abort();
    collectionFetch = 'AbortController' in window ? new AbortController() : null;
    root.classList.add('is-loading');
    root.setAttribute('aria-busy', 'true');
    fetch(req.toString(), collectionFetch ? { signal: collectionFetch.signal } : {})
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        var fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-collection-root]');
        if (!fresh) throw new Error('missing');
        // Keep what the shopper had open: filter groups and the filter panel
        var open = {};
        $$('details[data-facet]', root).forEach(function (d) { open[d.getAttribute('data-facet')] = d.open; });
        var layout = $('[data-collection-layout]', root);
        var toggled = layout && layout.classList.contains('is-filters-toggled');
        root.innerHTML = fresh.innerHTML;
        $$('details[data-facet]', root).forEach(function (d) {
          var k = d.getAttribute('data-facet');
          if (k in open) d.open = open[k];
        });
        if (toggled) setFilterPanel(true);
        else setFilterPanel(false);
        if (!opts.fromHistory) history.pushState({ collection: true }, '', target.pathname + target.search);
        root.classList.remove('is-loading');
        root.removeAttribute('aria-busy');
        if (typeof Wishlist !== 'undefined' && Wishlist.sync) Wishlist.sync();
        // Bring the results into view if the list starts above the screen (e.g. after paging)
        var top = root.getBoundingClientRect().top;
        if (opts.scroll || top < 0) {
          window.scrollTo({ top: Math.max(0, top + window.scrollY - 110), behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') return;
        window.location.href = target.toString();
      });
  }
  function setFilterPanel(on) {
    var layout = $('[data-collection-layout]');
    var btn = $('[data-filter-toggle]');
    if (!layout) return;
    layout.classList.toggle('is-filters-toggled', on);
    // Desktop: the toggle hides the sidebar. Mobile: it shows the panel.
    var desktop = window.matchMedia('(min-width: 990px)').matches;
    if (btn) btn.setAttribute('aria-expanded', desktop ? String(!on) : String(on));
  }
  function filterUrl(form) {
    var params = new URLSearchParams();
    new FormData(form).forEach(function (v, k) { if (v !== '') params.append(k, v); });
    var action = form.getAttribute('action') || window.location.pathname;
    var q = params.toString();
    return action + (q ? '?' + q : '');
  }
  function initCollection() {
    if (!$('[data-collection-root]')) return;
    setFilterPanel(false);
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.matches('[data-collection-root] [data-sort]')) {
        var url = new URL(window.location.href);
        url.searchParams.set('sort_by', t.value);
        url.searchParams.delete('page');
        loadCollection(url.toString());
      } else if (t.matches('[data-filters] input[type="checkbox"]')) {
        loadCollection(filterUrl(t.form));
      }
    });
    document.addEventListener('submit', function (e) {
      if (!e.target.matches('[data-filters]')) return;
      e.preventDefault();
      loadCollection(filterUrl(e.target));
    });
    document.addEventListener('click', function (e) {
      var toggle = e.target.closest('[data-filter-toggle]');
      if (toggle) {
        var layout = $('[data-collection-layout]');
        setFilterPanel(!(layout && layout.classList.contains('is-filters-toggled')));
        return;
      }
      var a = e.target.closest('[data-collection-root] [data-filter-link], [data-collection-root] .pagination a');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
      e.preventDefault();
      loadCollection(a.href, { scroll: !!a.closest('.pagination') });
    });
    window.addEventListener('popstate', function () {
      if ($('[data-collection-root]')) loadCollection(window.location.href, { fromHistory: true });
    });
  }

  /* ---------- Scroll reveal (Theme settings > Animations) ---------- */
  // Content further down the page fades in once as it arrives. Items that arrive together
  // (a row of cards) are staggered; whole carousels reveal as one group.
  var REVEAL_ITEMS = [
    '.section-title', '.section-head', '.card', '.cat', '.tile', '.trust__item', '.multicol__item',
    '.store', '.faq__item', '.iwt__text', '.promo-split__text', '.richtext__block', '.appt__info',
    '.appt__card', '.footer__col', '.size-chart', '.arch', '.occasion', '.occasions__intro', '.review', '.stylist__content', '.tab-panel .rail__track', '.seo-text__inner', '.him-her__col > h3'
  ].join(',');
  var REVEAL_MEDIA = '.tile__media, .iwt__media, .store__media, .spotlight__media, .stylist__media';
  var SKIP = '.slideshow, .reels, [data-header], .drawer, .mobile-menu, .banner__text, .product__info';

  function initReveal(scope) {
    var body = document.body;
    var wantItems = body.classList.contains('anim-reveal');
    var wantMedia = body.classList.contains('anim-media');
    if ((!wantItems && !wantMedia) || !('IntersectionObserver' in window)) return;
    if (window.Shopify && window.Shopify.designMode) return; // keep everything visible while editing
    var stagger = body.classList.contains('anim-stagger');
    var mult = parseFloat(getComputedStyle(body).getPropertyValue('--anim-mult')) || 1;
    var fold = window.innerHeight * 0.92;

    function pending(el) {
      if (el.closest(SKIP)) return false;
      if (el.getBoundingClientRect().top < fold) return false; // already on screen: leave it be
      return true;
    }
    var units = new Map();
    function add(el, cls) {
      if (!pending(el)) return;
      el.classList.add(cls);
      // Items inside a horizontal track reveal together when the track arrives
      var unit = el.closest('[data-rail-track], .him-her__track') || el;
      if (!units.has(unit)) units.set(unit, []);
      units.get(unit).push(el);
    }
    if (wantItems) $$(REVEAL_ITEMS, scope).forEach(function (el) { add(el, 'reveal'); });
    if (wantMedia) $$(REVEAL_MEDIA, scope).forEach(function (el) { add(el, 'reveal-media'); });
    if (!units.size) return;

    function show(list) {
      var byParent = new Map();
      list.forEach(function (el) {
        var p = el.parentElement;
        var n = byParent.get(p) || 0;
        byParent.set(p, n + 1);
        var delay = stagger && !reduceMotion ? Math.min(n, 5) * 70 * mult : 0;
        if (delay) {
          el.style.transitionDelay = delay + 'ms';
          // Clear the delay afterwards so hover transitions stay instant
          setTimeout(function () { el.style.transitionDelay = ''; }, delay + 1700 * mult);
        }
        el.classList.add('is-revealed');
      });
    }
    var io = new IntersectionObserver(function (entries) {
      var batch = [];
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        batch = batch.concat(units.get(en.target) || []);
        units.delete(en.target);
      });
      if (batch.length) show(batch);
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    units.forEach(function (_, unit) { io.observe(unit); });

    // Anything jumped past (fast scroll, anchor links) is shown straight away
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking || !units.size) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        units.forEach(function (list, unit) {
          if (unit.getBoundingClientRect().bottom < 0) { io.unobserve(unit); units.delete(unit); show(list); }
        });
      });
    }, { passive: true });
  }

  /* ---------- Small feedback pops (bag count, wishlist heart) ---------- */
  function pop(el, peak) {
    if (!el || reduceMotion || !el.animate || !document.body.classList.contains('anim-feedback')) return;
    el.animate([{ transform: 'scale(1)' }, { transform: 'scale(' + (peak || 1.3) + ')' }, { transform: 'scale(1)' }],
      { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }

  /* ---------- Boot ---------- */
  /* ---------- Announcement bar (rotating) ---------- */
  function initAnnouncements(scope) {
    $$('[data-announcement]', scope).forEach(function (el) {
      if (el._ann) return; el._ann = true;
      var slides = $$('.announcement__slide', el);
      if (slides.length < 2) return;
      var i = 0, timer = null, ms = parseInt(el.getAttribute('data-autoplay'), 10) || 0;
      function go(n) {
        slides[i].classList.remove('is-active'); slides[i].setAttribute('aria-hidden', 'true');
        i = (n + slides.length) % slides.length;
        slides[i].classList.add('is-active'); slides[i].removeAttribute('aria-hidden');
      }
      function stop() { clearInterval(timer); timer = null; }
      function start() { stop(); if (ms) timer = setInterval(function () { go(i + 1); }, ms); }
      var prev = $('[data-announcement-prev]', el), next = $('[data-announcement-next]', el);
      if (prev) prev.addEventListener('click', function () { go(i - 1); start(); });
      if (next) next.addEventListener('click', function () { go(i + 1); start(); });
      el.addEventListener('mouseenter', stop); el.addEventListener('mouseleave', start);
      el.addEventListener('focusin', stop); el.addEventListener('focusout', start);
      document.addEventListener('shopify:block:select', function (e) {
        var idx = slides.indexOf(e.target); if (idx > -1) { stop(); go(idx); }
      });
      document.addEventListener('shopify:block:deselect', function (e) { if (slides.indexOf(e.target) > -1) start(); });
      start();
    });
  }

  /* ---------- Country / language selectors ---------- */
  document.addEventListener('change', function (e) {
    var sel = e.target.closest && e.target.closest('[data-localization-select]');
    if (sel && sel.form) sel.form.submit();
  });

  /* ---------- Tabbed collections ---------- */
  function initTabs(scope) {
    $$('[data-tabs]', scope).forEach(function (root) {
      if (root._tabs) return; root._tabs = true;
      var tabs = $$('[data-tab]', root);
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
          t.tabIndex = on ? 0 : -1;
          if (panel) { panel.hidden = !on; panel.classList.toggle('is-active', on); }
        });
        if (focus) tab.focus();
        window.dispatchEvent(new Event('resize')); // let the carousel recount its arrows
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t); });
        t.addEventListener('keydown', function (e) {
          var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
          if (n === null) return;
          e.preventDefault(); select(tabs[(n + tabs.length) % tabs.length], true);
        });
      });
      document.addEventListener('shopify:block:select', function (e) { if (tabs.indexOf(e.target) > -1) select(e.target); });
    });
  }

  /* ---------- Trending coverflow ---------- */
  function initCoverflow(scope) {
    $$('[data-coverflow]', scope).forEach(function (root) {
      if (root._cf) return; root._cf = true;
      var items = $$('[data-coverflow-item]', root), n = items.length;
      if (!n) return;
      var at = Math.floor((n - 1) / 2), timer = null, visible = true;
      var ms = parseInt(root.getAttribute('data-autoplay'), 10) || 0;
      function layout() {
        var narrow = window.innerWidth < 750;
        items.forEach(function (el, i) {
          var o = i - at;
          if (o > n / 2) o -= n; if (o < -n / 2) o += n;   // wrap around
          var a = Math.abs(o);
          var x = o * (narrow ? 62 : 58), s = 1 - Math.min(a, 3) * 0.13;
          el.style.transform = 'translateX(' + x + '%) scale(' + s + ')';
          el.style.zIndex = String(10 - a);
          el.style.opacity = a > 2 ? '0' : a === 2 ? '.55' : a === 1 ? '.9' : '1';
          el.style.pointerEvents = a > 2 ? 'none' : '';
          el.classList.toggle('is-center', o === 0);
          el.setAttribute('aria-hidden', o === 0 ? 'false' : 'true');
          el.tabIndex = o === 0 ? 0 : -1;
        });
      }
      function go(i) { at = (i + n) % n; layout(); }
      function stop() { clearInterval(timer); timer = null; }
      function start() { stop(); if (ms && visible && !reduceMotion) timer = setInterval(function () { go(at + 1); }, ms); }
      items.forEach(function (el, i) {
        el.addEventListener('click', function (e) {
          if (!el.classList.contains('is-center')) { e.preventDefault(); go(i); start(); }
        });
      });
      $('[data-coverflow-prev]', root).addEventListener('click', function () { go(at - 1); start(); });
      $('[data-coverflow-next]', root).addEventListener('click', function () { go(at + 1); start(); });
      // swipe
      var x0 = null;
      root.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') x0 = e.clientX; });
      root.addEventListener('pointerup', function (e) {
        if (x0 === null) return; var dx = e.clientX - x0; x0 = null;
        if (Math.abs(dx) > 40) { go(at + (dx < 0 ? 1 : -1)); start(); }
      });
      // Pause only while the shopper is looking at the centre card, or tabbing through with the keyboard
      items.forEach(function (el) {
        el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && el.classList.contains('is-center')) stop(); });
        el.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !timer) start(); });
      });
      root.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible') && e.target.closest('[data-coverflow-item]')) stop(); });
      root.addEventListener('focusout', function () { if (!timer) start(); });
      window.addEventListener('resize', layout);
      layout();
      // only rotate while on screen
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) { visible = en[0].isIntersecting; visible ? start() : stop(); }).observe(root);
      } else start();
    });
  }

  /* ---------- Read more ---------- */
  function initReadMore(scope) {
    $$('[data-readmore]', scope).forEach(function (body) {
      if (body._rm) return; body._rm = true;
      var btn = body.parentElement.querySelector('[data-readmore-toggle]');
      var limit = parseFloat(getComputedStyle(body.closest('.seo-text')).getPropertyValue('--collapsed')) || 110;
      if (!btn || body.scrollHeight <= limit + 24) return;
      body.classList.add('is-collapsible'); btn.hidden = false;
      btn.addEventListener('click', function () {
        var open = !body.classList.contains('is-open');
        body.classList.toggle('is-open', open);
        body.style.maxHeight = open ? body.scrollHeight + 'px' : '';
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        $('[data-more]', btn).hidden = open; $('[data-less]', btn).hidden = !open;
      });
    });
  }

  /* ---------- Back to top ---------- */
  (function () {
    var btn = document.querySelector('[data-back-to-top]');
    if (!btn) return;
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { btn.classList.toggle('is-visible', window.scrollY > 900); ticking = false; });
    }, { passive: true });
    btn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); });
  })();

  function boot() {
    initReveal(document);
    initHeader();
    initAnnouncements(document);
    initTabs(document);
    initCoverflow(document);
    initReadMore(document);
    renderShipBar();
    $$('[data-slider]').forEach(initSlider);
    $$('[data-rail]').forEach(initRail);
    $$('[data-reels]').forEach(initReels);
    $$('[data-product]').forEach(initProduct);
    initCart();
    initWishlist();
    initSearch();
    initCollection();
    // Date inputs on appointment forms can't pick past dates
    var today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    $$('input[type="date"][data-min-today]').forEach(function (i) { i.min = today; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  // Re-init sections in the theme editor
  document.addEventListener('shopify:section:load', function (e) {
    $$('[data-slider]', e.target).forEach(initSlider);
    $$('[data-rail]', e.target).forEach(initRail);
    $$('[data-reels]', e.target).forEach(initReels);
    $$('[data-product]', e.target).forEach(initProduct);
    initAnnouncements(e.target);
    initTabs(e.target);
    initCoverflow(e.target);
    initReadMore(e.target);
    initReveal(e.target);
    Wishlist.sync();
  });
})();

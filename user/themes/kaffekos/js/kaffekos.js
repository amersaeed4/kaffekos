/* Kaffekos theme: small, dependency-free behaviours */
(function () {
    'use strict';

    var doc = document;
    var $ = function (sel, root) { return (root || doc).querySelector(sel); };
    var $$ = function (sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); };

    /* texts for the visitor's language (printed into the page by the theme); English is the fallback */
    var T = { time24: false, days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        openNow: 'Open now · until {time}', closedOpensToday: 'Closed now · opens today at {time}', closedOpensTomorrow: 'Closed now · opens tomorrow at {time}',
        closedOpensDay: 'Closed now · opens {day} at {time}', closed: 'Closed', happeningNow: 'Happening now', menuOpen: 'Open menu', menuClose: 'Close menu',
        addPick: 'Add {name} to my picks', removePick: 'Remove {name} from my picks', myPicks: 'My picks', allMenu: 'All', surprise: 'Surprise me',
        noPicks: 'No picks yet. Tap the heart on any item to save it here.', noMatch: 'Nothing matches your search. Try another word.',
        savePhoto: 'Save this photo', removePhoto: 'Remove from saved' };
    try {
        var i18nEl = doc.getElementById('kk-i18n');
        if (i18nEl) { var loaded = JSON.parse(i18nEl.textContent) || {}; Object.keys(loaded).forEach(function (k) { if (loaded[k] !== '' && loaded[k] !== null) T[k] = loaded[k]; }); }
    } catch (e) { /* keep the English defaults */ }
    var fill = function (str, vars) { return String(str).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] === undefined ? m : vars[k]; }); };

    /* ---------- header: solid after scrolling, mobile menu ---------- */
    var header = $('#site-header');
    var toggle = $('.nav-toggle');
    function onScroll() {
        if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    if (toggle) {
        toggle.addEventListener('click', function () {
            var open = doc.body.classList.toggle('nav-open');
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggle.setAttribute('aria-label', open ? T.menuClose : T.menuOpen);
        });
        $$('#main-nav a').forEach(function (a) {
            a.addEventListener('click', function () { doc.body.classList.remove('nav-open'); toggle.setAttribute('aria-expanded', 'false'); });
        });
    }

    /* ---------- open now / closed (always Lahore time) ---------- */
    var DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    function toMin(t) {
        var m = /^(\d{1,2}):(\d{2})/.exec(t || '');
        return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
    }
    function fmt(t) {
        var m = toMin(t);
        if (m === null) return '';
        var h = Math.floor(m / 60) % 24, mm = m % 60, ap = h >= 12 ? 'PM' : 'AM';
        if (T.time24) return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
        return ((h % 12) || 12) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap;
    }
    /* weekday name in the visitor's language (T.days starts on Monday, DAYS on Sunday) */
    function dayName(key) { return T.days[(DAYS.indexOf(key) + 6) % 7] || key; }

    function lahoreNow() {
        try {
            var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Karachi', weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
            var o = {};
            parts.forEach(function (p) { o[p.type] = p.value; });
            return { day: o.weekday.toLowerCase(), min: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
        } catch (e) {
            var d = new Date();
            return { day: DAYS[d.getDay()], min: d.getHours() * 60 + d.getMinutes() };
        }
    }

    function openStatus(hours) {
        var now = lahoreNow();
        var byDay = {};
        hours.forEach(function (h) { byDay[(h.day || '').toLowerCase()] = h; });
        var idx = DAYS.indexOf(now.day);
        var today = byDay[now.day];
        var yest = byDay[DAYS[(idx + 6) % 7]];

        // still open from yesterday's late session (e.g. closes 03:00)?
        if (yest && !yest.closed) {
            var yo = toMin(yest.open), yc = toMin(yest.close);
            if (yo !== null && yc !== null && yc <= yo && now.min < yc) return { open: true, text: fill(T.openNow, { time: fmt(yest.close) }) };
        }
        if (today && !today.closed) {
            var o = toMin(today.open), c = toMin(today.close);
            if (o !== null && c !== null) {
                var overnight = c <= o;
                if (now.min >= o && (overnight || now.min < c)) return { open: true, text: fill(T.openNow, { time: fmt(today.close) }) };
                if (now.min < o) return { open: false, text: fill(T.closedOpensToday, { time: fmt(today.open) }) };
            }
        }
        for (var i = 1; i <= 7; i++) {
            var nd = byDay[DAYS[(idx + i) % 7]];
            if (nd && !nd.closed && nd.open) {
                return { open: false, text: i === 1 ? fill(T.closedOpensTomorrow, { time: fmt(nd.open) }) : fill(T.closedOpensDay, { day: dayName(DAYS[(idx + i) % 7]), time: fmt(nd.open) }) };
            }
        }
        return { open: false, text: T.closed };
    }

    var hoursEl = $('#kk-hours');
    if (hoursEl) {
        var hours = [];
        try { hours = JSON.parse(hoursEl.textContent) || []; } catch (e) { hours = []; }
        if (hours.length) {
            var st = openStatus(hours);
            $$('[data-open-status]').forEach(function (el) {
                el.classList.add(st.open ? 'is-open' : 'is-closed');
                el.setAttribute('data-ready', '1');
                var t = $('[data-open-text]', el);
                if (t) t.textContent = st.text;
            });
            var today = lahoreNow().day;
            $$('[data-hours-table] tr[data-day]').forEach(function (tr) {
                if (tr.getAttribute('data-day') === today) tr.classList.add('today');
            });
        }
    }

    /* ---------- footer: reveal on scroll, copy buttons, back to top, heart burst ---------- */
    (function () {
        var grid = $('.footer-grid'), cta = $('.ft-cta');
        if (grid && 'IntersectionObserver' in window) {
            doc.documentElement.classList.add('js-ready');
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
            }, { threshold: .15 });
            io.observe(grid);
            if (cta) io.observe(cta);
        }
        $$('.ft-copy').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var text = btn.getAttribute('data-copy') || '';
                var done = function () {
                    btn.setAttribute('data-msg', T.copied || 'Copied!');
                    btn.classList.add('is-copied');
                    setTimeout(function () { btn.classList.remove('is-copied'); }, 1600);
                };
                if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
                else {
                    var ta = doc.createElement('textarea');
                    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
                    doc.body.appendChild(ta); ta.select();
                    try { doc.execCommand('copy'); done(); } catch (e) { /* ignore */ }
                    doc.body.removeChild(ta);
                }
            });
        });
        var top = $('[data-to-top]');
        if (top) top.addEventListener('click', function () {
            var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
        });
        var heart = $('[data-heart]');
        if (heart) heart.addEventListener('click', function () {
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            var r = heart.getBoundingClientRect(), bits = ['\u2615', '\u2764\uFE0F', '\u2728', '\uD83E\uDD50', '\uD83C\uDF6A'];
            for (var i = 0; i < 14; i++) {
                var el = doc.createElement('span');
                el.className = 'ft-burst';
                el.textContent = bits[i % bits.length];
                el.style.left = (r.left + r.width / 2) + 'px';
                el.style.top = (r.top + r.height / 2) + 'px';
                el.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px');
                el.style.setProperty('--dy', (-60 - Math.random() * 160) + 'px');
                el.style.setProperty('--rot', (Math.random() * 360 - 180) + 'deg');
                doc.body.appendChild(el);
                setTimeout((function (n) { return function () { n.remove(); }; })(el), 950);
            }
        });
    })();

    /* ---------- home: event banner flips to "Happening now" / hides itself when over (no reload needed) ---------- */
    var evBanner = $('.hm-event[data-start]');
    if (evBanner) {
        var evStart = +evBanner.getAttribute('data-start'), evEnd = +evBanner.getAttribute('data-end'), evLabel = $('[data-ev-label]', evBanner);
        var evTick = function () {
            var now = Date.now() / 1000;
            if (now >= evEnd) { evBanner.hidden = true; return; }
            if (now >= evStart && !evBanner.classList.contains('is-live')) {
                evBanner.classList.add('is-live');
                if (evLabel) evLabel.textContent = T.happeningNow;
            }
        };
        evTick();
        setInterval(evTick, 30000);
    }

    /* ---------- Home: QR code that opens Google's "write a review" form (drawn here from the link in data-qr) ---------- */
    var qrBoxes = $$('[data-qr]');
    if (qrBoxes.length && window.qrcode) {
        qrBoxes.forEach(function (box) {
            try {
                var qr = window.qrcode(0, 'M');
                qr.addData(box.getAttribute('data-qr'));
                qr.make();
                box.insertAdjacentHTML('afterbegin', qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }));
            } catch (e) { box.hidden = true; }
        });
    }

    /* ---------- Home photo strip: Shuffle swaps in other photos from the gallery ---------- */
    var shuffleBtn = $('[data-shuffle]'), shuffleGrid = $('[data-shuffle-pool]');
    if (shuffleBtn && shuffleGrid) {
        var pool = [];
        try { pool = JSON.parse(shuffleGrid.getAttribute('data-shuffle-pool')) || []; } catch (e) { pool = []; }
        var cards = $$('.hm-polaroid', shuffleGrid);
        var busy = false;
        shuffleBtn.addEventListener('click', function () {
            if (busy || !pool.length) return;
            busy = true;
            shuffleBtn.classList.add('is-spin');
            setTimeout(function () { shuffleBtn.classList.remove('is-spin'); }, 600);
            cards.forEach(function (card, i) {
                var img = $('img', card);
                var next = pool.shift();
                if (!img || !next) return;
                var old = img.currentSrc || img.src;
                pool.push(old);
                var loader = new Image();
                loader.onload = function () {
                    setTimeout(function () {
                        card.classList.add('is-flip');
                        setTimeout(function () {
                            img.loading = 'eager';
                            img.removeAttribute('srcset');
                            img.src = next;
                            card.style.setProperty('--r', (Math.random() * 6 - 3).toFixed(1) + 'deg');
                            card.classList.remove('is-flip');
                            card.classList.add('is-pop');
                            setTimeout(function () { card.classList.remove('is-pop'); }, 600);
                        }, 220);
                    }, i * 70);
                };
                loader.src = next;
            });
            setTimeout(function () { busy = false; }, 900);
        });
    }

    /* ---------- reduced motion: also stop the SVG (SMIL) animations in the "kos" scene ---------- */
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        $$('.kos-scene svg').forEach(function (svg) { if (svg.pauseAnimations) svg.pauseAnimations(); });
    }

    /* ---------- scroll reveal (only below-the-fold items) ---------- */
    if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        $$('.section-head, .feature, .menu-item, .menu-block, .review, .split-media, .split-text, .photo, .member, .post-card, .card, .visit-info, .visit-map, .kos-inner, .ab-card, .ab-eq, .ab-hello-grid, .hm-stat, .ss-card')
            .forEach(function (el) {
                if (el.getBoundingClientRect().top > window.innerHeight) { el.classList.add('reveal'); io.observe(el); }
            });
    }

    /* ---------- contact: topic chips drive the subject select ---------- */
    var topics = $('[data-topics]');
    var subject = topics && $('.contact-form select[name="data[subject]"]');
    if (topics && subject) {
        var chips = $$('[data-topic]', topics);
        var syncTopics = function () {
            chips.forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-topic') === subject.value); });
        };
        chips.forEach(function (c) {
            c.addEventListener('click', function () {
                subject.value = c.getAttribute('data-topic');
                subject.dispatchEvent(new Event('change', { bubbles: true }));
                var msg = $('.contact-form textarea');
                if (msg) msg.focus({ preventScroll: true });
            });
        });
        subject.addEventListener('change', syncTopics);
        topics.hidden = false;
        syncTopics();
    }

    /* ---------- contact: map is tap-to-activate; copy address ---------- */
    var mapFrame = $('[data-map-frame]');
    if (mapFrame) {
        var mapBtn = $('[data-map-activate]', mapFrame);
        var setMap = function (on) { mapFrame.classList.toggle('is-active', on); };
        mapFrame.classList.add('js-map');
        if (mapBtn) {
            mapBtn.hidden = false;
            mapBtn.addEventListener('click', function () { setMap(true); });
        }
        mapFrame.addEventListener('mouseleave', function () { setMap(false); });
        doc.addEventListener('touchstart', function (e) { if (!mapFrame.contains(e.target)) setMap(false); }, { passive: true });
    }
    var copyBtn = $('[data-copy]');
    if (copyBtn && navigator.clipboard) {
        copyBtn.hidden = false;
        var copyLabel = copyBtn.textContent;
        copyBtn.addEventListener('click', function () {
            navigator.clipboard.writeText(copyBtn.getAttribute('data-copy')).then(function () {
                copyBtn.textContent = copyBtn.getAttribute('data-copied');
                setTimeout(function () { copyBtn.textContent = copyLabel; }, 2000);
            });
        });
    }

    /* ---------- menu: highlight the category you are reading ---------- */
    var tabs = $$('.menu-tabs a');
    if (tabs.length && 'IntersectionObserver' in window) {
        var map = {};
        tabs.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
        var spy = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) {
                    tabs.forEach(function (a) { a.classList.remove('active'); });
                    var a = map[e.target.id];
                    if (a) {
                        a.classList.add('active');
                        /* scroll the tab bar sideways only; scrollIntoView would also move the page and cancel the smooth scroll */
                        var bar = a.parentNode;
                        bar.scrollTo({ left: bar.scrollLeft + a.getBoundingClientRect().left - bar.getBoundingClientRect().left - (bar.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
                    }
                }
            });
        }, { rootMargin: '-30% 0px -60% 0px' });
        $$('.menu-section').forEach(function (s) { spy.observe(s); });
    }

    /* ---------- menu: floating download button appears once the hero is scrolled past ---------- */
    var dlFab = $('#menu-dl-fab'), dlHero = $('.menu-dl');
    if (dlFab) {
        var showFab = function () { dlFab.classList.toggle('is-shown', window.scrollY > (dlHero ? dlHero.getBoundingClientRect().bottom + window.scrollY : 500)); };
        window.addEventListener('scroll', showFab, { passive: true }); showFab();
    }

    /* ---------- menu: section switch, live search, favourites, surprise ---------- */
    var menuBlocks = $$('[data-menu-block]');
    if (menuBlocks.length) {
        var q = $('#menu-search'), none = $('#menu-empty'), catsEl = $('#menu-cats'), toolsEl = $('#menu-tools');
        var groups = $$('.menu-group'), tabsAll = $$('.menu-tabs a');
        var state = { term: '', group: '', favs: false };
        var FAV_KEY = 'kk-menu-favs', favs = {};
        try { favs = JSON.parse(localStorage.getItem(FAV_KEY) || '{}') || {}; } catch (err) { favs = {}; }
        var saveFavs = function () { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (err) { /* private mode */ } };
        var keyOf = function (it) { return it.closest('[data-menu-block]').id + '|' + it.querySelector('h3').textContent.trim(); };
        var heart = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.8 5 6.2 5c2.1 0 3.7 1.2 4.6 2.7h.4C12.1 6.2 13.7 5 15.8 5c3.4 0 5.3 3.4 3.8 6.8C19.5 16.4 12 21 12 21z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

        /* a heart on every item */
        var allItems = [];
        menuBlocks.forEach(function (b) {
            $$('.menu-item', b).forEach(function (it) {
                allItems.push(it);
                var btn = document.createElement('button');
                btn.type = 'button'; btn.className = 'menu-fav'; btn.innerHTML = heart;
                btn.setAttribute('aria-label', fill(T.addPick, { name: it.querySelector('h3').textContent.trim() }));
                var k = keyOf(it);
                var paint = function () { var on = !!favs[k]; btn.classList.toggle('is-on', on); btn.setAttribute('aria-pressed', on); it.classList.toggle('is-fav', on); };
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (favs[k]) delete favs[k]; else favs[k] = 1;
                    saveFavs(); paint(); update();
                });
                paint();
                it.appendChild(btn);
            });
        });

        /* food-type chips (what to show) and tool cards (what to do) */
        var emojiFor = function (label) {
            var l = label.toLowerCase();
            if (/drink|drikk|coffee|kaffe/.test(l)) return '☕';
            if (/sandwich|burger/.test(l)) return '🥪';
            if (/bak|dessert|sweet|cake|søt/.test(l)) return '🍪';
            return '🍽️';
        };
        var mk = function (target, cls, html, onclick) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = cls; b.innerHTML = html; b.addEventListener('click', onclick);
            target.appendChild(b); return b;
        };
        var chips = [];
        if (groups.length > 1) {
            catsEl.parentNode.hidden = false;
            var chipHtml = function (emoji, label) { return '<span class="mc-emoji" aria-hidden="true">' + emoji + '</span><span>' + label + '</span>'; };
            var all = mk(catsEl, 'menu-chip', chipHtml('✨', T.allMenu), function () { state.group = ''; update(); });
            all.dataset.group = ''; chips.push(all);
            groups.forEach(function (g) {
                var label = g.getAttribute('data-group-label');
                var c = mk(catsEl, 'menu-chip', chipHtml(emojiFor(label), label), function () { state.group = g.getAttribute('data-group'); update(); });
                c.dataset.group = g.getAttribute('data-group'); chips.push(c);
            });
        }
        var toolHtml = function (icon, title, sub, extra) { return '<span class="tool-ico" aria-hidden="true">' + icon + '</span><span class="tool-txt"><strong>' + title + '</strong><small>' + sub + '</small></span>' + (extra || ''); };
        var favChip = mk(toolsEl, 'menu-tool chip-fav', toolHtml(heart, T.myPicks, toolsEl.getAttribute('data-picks-sub'), '<b class="chip-count">0</b>'), function () { state.favs = !state.favs; update(); });
        var diceBtn = mk(toolsEl, 'menu-tool chip-surprise', toolHtml('🎲', T.surprise, toolsEl.getAttribute('data-surprise-sub')), function () {
            diceBtn.classList.remove('is-rolling'); void diceBtn.offsetWidth; diceBtn.classList.add('is-rolling');
            var pool = allItems.filter(function (it) { return !it.hidden && !it.closest('[hidden]'); });
            if (!pool.length) return;
            var it = pool[Math.floor(Math.random() * pool.length)];
            $$('.is-picked').forEach(function (x) { x.classList.remove('is-picked'); });
            setTimeout(function () {
                it.scrollIntoView({ block: 'center', behavior: 'smooth' });
                void it.offsetWidth; it.classList.add('is-picked');
                setTimeout(function () { it.classList.remove('is-picked'); }, 3200);
            }, 450);
        });

        /* apply the search, section and favourites filters together */
        var update = function () {
            var total = 0, term = state.term.toLowerCase(), any = false, filtering = !!(term || state.group || state.favs);
            groups.forEach(function (g) {
                var gHidden = !!state.group && g.getAttribute('data-group') !== state.group, gAny = false;
                $$('[data-menu-block]', g).forEach(function (b) {
                    var titleHit = term && b.querySelector('h2').textContent.toLowerCase().indexOf(term) > -1, shown = 0;
                    $$('.menu-item', b).forEach(function (it) {
                        var hit = (!term || titleHit || it.textContent.toLowerCase().indexOf(term) > -1) && (!state.favs || favs[keyOf(it)]);
                        it.hidden = !hit; if (hit) shown++;
                    });
                    b.hidden = gHidden || !shown;
                    if (!b.hidden) { gAny = true; total += shown; b.classList.add('is-visible'); }
                });
                $$('.menu-filler', g).forEach(function (f) { f.hidden = filtering; });
                g.hidden = gHidden || !gAny;
                if (!g.hidden) any = true;
            });
            tabsAll.forEach(function (a) { var t = $(a.getAttribute('href')); a.hidden = !t || t.hidden; });
            chips.forEach(function (c) { var on = c.dataset.group === state.group; c.classList.toggle('is-active', on); c.setAttribute('aria-pressed', on); });
            var n = Object.keys(favs).length;
            favChip.classList.toggle('is-active', state.favs); favChip.setAttribute('aria-pressed', state.favs);
            favChip.classList.toggle('has-favs', n > 0);
            favChip.querySelector('.chip-count').textContent = n;
            searchFeedback(term, total);
            if (none) {
                none.hidden = any || !filtering;
                none.textContent = state.favs && !term ? T.noPicks : T.noMatch;
            }
        };
        /* funky search: typing placeholder, result bubble, clear button */
        var sBox = $('#menu-search-box'), sCount = $('#menu-search-count'), sClear = $('#menu-search-clear');
        var searchFeedback = function (term, total) {
            if (!sBox) return;
            sClear.hidden = !q.value;
            if (!term) { sCount.hidden = true; return; }
            sCount.textContent = total ? sBox.getAttribute('data-found').replace('{n}', total) : sBox.getAttribute('data-none');
            sCount.classList.toggle('is-none', !total);
            sCount.hidden = false; sCount.classList.remove('is-pop'); void sCount.offsetWidth; sCount.classList.add('is-pop');
        };
        if (sBox && q) {
            sClear.addEventListener('click', function () { q.value = ''; q.dispatchEvent(new Event('input')); q.focus(); });
            var hints = (sBox.getAttribute('data-hints') || '').split('|').filter(Boolean), base = q.getAttribute('placeholder'), pre = sBox.getAttribute('data-prefix') || '';
            if (hints.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                var hi = 0, ci = 0, typing = true, timer;
                var tick = function () {
                    if (document.activeElement === q || q.value) { q.setAttribute('placeholder', base); timer = setTimeout(tick, 1200); ci = 0; typing = true; return; }
                    var h = hints[hi];
                    if (typing) {
                        ci++; q.setAttribute('placeholder', pre + h.slice(0, ci) + '|'.slice(0, ci % 2));
                        if (ci >= h.length) { typing = false; timer = setTimeout(tick, 1500); return; }
                        timer = setTimeout(tick, 70);
                    } else {
                        ci--; q.setAttribute('placeholder', pre + h.slice(0, Math.max(ci, 0)));
                        if (ci <= 0) { typing = true; hi = (hi + 1) % hints.length; timer = setTimeout(tick, 300); return; }
                        timer = setTimeout(tick, 35);
                    }
                };
                timer = setTimeout(tick, 1800);
            }
        }
        if (q) q.addEventListener('input', function () { state.term = q.value.trim(); update(); });
        update();
    }

    /* ---------- gallery: filters, shuffle, saved hearts, tilt, lightbox ---------- */
    var grid = $('[data-gallery]');
    if (grid) {
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var cards = function () { return $$('.gal-card', grid); };
        var shown = function () { return cards().filter(function (c) { return !c.hidden; }); };
        var filterBtns = $$('.gal-fchip');
        var countEl = $('[data-shown]'), emptyEl = $('.gal-empty'), savedEls = $$('[data-saved-count]');
        var current = 'all';

        /* saved photos live in this browser only */
        var KEY = 'kk-gallery-saved', saved = [];
        try { saved = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { saved = []; }
        var persist = function () { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* private mode */ } };
        var paintSaved = function () {
            cards().forEach(function (c) {
                var on = saved.indexOf(c.getAttribute('data-id')) > -1, b = $('.gal-heart', c);
                b.classList.toggle('is-saved', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
                b.setAttribute('aria-label', on ? T.removePhoto : T.savePhoto);
            });
            savedEls.forEach(function (el) { el.textContent = saved.length; });
        };

        /* entrance pop: staggered, and only for cards that are actually on screen */
        var popIn = function (list) {
            if (reduce) return;
            list.forEach(function (c, i) {
                c.classList.remove('gal-in', 'gal-pre');
                void c.offsetWidth;
                c.style.setProperty('--d', Math.min(i, 8) * 70 + 'ms');
                c.classList.add('gal-in');
            });
        };

        var apply = function (name) {
            current = name;
            filterBtns.forEach(function (b) {
                var on = b.getAttribute('data-filter') === name;
                b.classList.toggle('is-on', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            cards().forEach(function (c) {
                c.hidden = !(name === 'all' || (name === 'saved' ? saved.indexOf(c.getAttribute('data-id')) > -1 : c.getAttribute('data-cat') === name));
            });
            var vis = shown();
            if (countEl) countEl.textContent = vis.length;
            if (emptyEl) emptyEl.hidden = !(name === 'saved' && !vis.length);
            popIn(vis);
        };
        filterBtns.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-filter')); }); });

        var shuffle = $('[data-shuffle]');
        if (shuffle) {
            shuffle.addEventListener('click', function () {
                var list = cards();
                for (var i = list.length - 1; i > 0; i--) {
                    var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t;
                }
                list.forEach(function (c) { grid.appendChild(c); });
                shuffle.classList.remove('spin'); void shuffle.offsetWidth; shuffle.classList.add('spin');
                popIn(shown());
            });
        }

        /* heart burst */
        var burst = function (btn) {
            if (reduce || !btn.animate) return;
            var r = btn.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
            ['💖', '✨', '💜', '⭐', '💛', '🩷', '✨', '💖'].forEach(function (ch, i) {
                var p = doc.createElement('span');
                p.className = 'gal-burst'; p.textContent = ch;
                p.style.left = x0 + 'px'; p.style.top = y0 + 'px';
                doc.body.appendChild(p);
                var ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.6, dist = 50 + Math.random() * 50;
                p.animate([
                    { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
                    { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist + 'px), calc(-50% + ' + (Math.sin(ang) * dist - 30) + 'px)) scale(1.3) rotate(' + (Math.random() * 80 - 40) + 'deg)', opacity: 0 }
                ], { duration: 750 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = function () { p.remove(); };
            });
        };
        grid.addEventListener('click', function (e) {
            var b = e.target.closest('.gal-heart');
            if (!b) return;
            var id = b.closest('.gal-card').getAttribute('data-id'), at = saved.indexOf(id);
            if (at > -1) saved.splice(at, 1); else { saved.push(id); burst(b); }
            persist(); paintSaved();
            filterBtns.forEach(function (f) { if (f.getAttribute('data-filter') === 'saved') { f.classList.remove('bump'); void f.offsetWidth; f.classList.add('bump'); } });
            if (current === 'saved') apply('saved');
        });

        /* tilt toward the pointer (mouse only) */
        if (!reduce && window.matchMedia('(pointer: fine)').matches) {
            grid.addEventListener('pointermove', function (e) {
                var c = e.target.closest('.gal-card');
                if (!c) return;
                var r = c.getBoundingClientRect();
                c.style.setProperty('--rx', ((0.5 - (e.clientY - r.top) / r.height) * 9).toFixed(2) + 'deg');
                c.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 11).toFixed(2) + 'deg');
            });
            grid.addEventListener('pointerout', function (e) {
                var c = e.target.closest('.gal-card');
                if (c && !c.contains(e.relatedTarget)) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); }
            });
        }

        paintSaved();

        /* first paint: pop in what is on screen, hold back the rest until scrolled to */
        if (!reduce) {
            var seen = 0;
            var io2 = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
                var n = 0;
                entries.forEach(function (en) {
                    if (en.isIntersecting) {
                        io2.unobserve(en.target);
                        en.target.classList.remove('gal-pre');
                        en.target.style.setProperty('--d', (n++ % 4) * 90 + 'ms');
                        en.target.classList.add('gal-in');
                    }
                });
            }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 }) : null;
            cards().forEach(function (c) {
                if (!io2) return;
                if (c.getBoundingClientRect().top > window.innerHeight) { c.classList.add('gal-pre'); io2.observe(c); }
                else { c.style.setProperty('--d', (seen++ % 6) * 90 + 'ms'); c.classList.add('gal-in'); }
            });
        }

        /* lightbox: walks through the photos currently shown */
        var box = $('#lightbox');
        if (box && typeof box.showModal === 'function') {
            var fig = $('figure', box), img = $('img', box), txt = $('.lightbox-text', box), num = $('.lightbox-count', box), cur = 0, list = [];
            var show = function (i) {
                cur = (i + list.length) % list.length;
                var card = list[cur], a = $('.gallery-item', card);
                img.src = a.getAttribute('href');
                img.alt = a.getAttribute('data-caption') || '';
                txt.textContent = a.getAttribute('data-caption') || '';
                num.textContent = (cur + 1) + ' / ' + list.length;
                fig.style.setProperty('--lb', getComputedStyle(card).getPropertyValue('--c').trim() || '');
                fig.classList.remove('swap'); void fig.offsetWidth; fig.classList.add('swap');
            };
            grid.addEventListener('click', function (e) {
                var a = e.target.closest('.gallery-item');
                if (!a) return;
                e.preventDefault();
                list = shown();
                show(list.indexOf(a.closest('.gal-card')));
                box.showModal();
            });
            $('.lightbox-close', box).addEventListener('click', function () { box.close(); });
            $('.lightbox-prev', box).addEventListener('click', function () { show(cur - 1); });
            $('.lightbox-next', box).addEventListener('click', function () { show(cur + 1); });
            box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
            box.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowLeft') show(cur - 1);
                if (e.key === 'ArrowRight') show(cur + 1);
            });
            var tx = null;
            box.addEventListener('touchstart', function (e) { tx = e.changedTouches[0].clientX; }, { passive: true });
            box.addEventListener('touchend', function (e) {
                if (tx === null) return;
                var dx = e.changedTouches[0].clientX - tx; tx = null;
                if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
            }, { passive: true });
        }
    }
    /* ---------- event post: every photo opens in a viewer with previous / next ---------- */
    var evBox = $('#ev-lightbox');
    if (evBox && typeof evBox.showModal === 'function') {
        var evItems = $$('.ev-post-card .ev-zoom, .ev-post-card .prose img:not(.ev-tw-logo)');
        if (evItems.length) {
            var evFig = $('figure', evBox), evImg = $('img', evBox), evTxt = $('.lightbox-text', evBox), evNum = $('.lightbox-count', evBox), evCur = 0;
            var evSrc = function (el) { return el.tagName === 'A' ? el.getAttribute('href') : (el.currentSrc || el.src); };
            var evCap = function (el) { return el.tagName === 'A' ? (el.getAttribute('data-caption') || '') : (el.getAttribute('alt') || ''); };
            var evShow = function (i) {
                evCur = (i + evItems.length) % evItems.length;
                var el = evItems[evCur];
                evImg.src = evSrc(el);
                evImg.alt = evCap(el);
                evTxt.textContent = evCap(el);
                evNum.textContent = evItems.length > 1 ? (evCur + 1) + ' / ' + evItems.length : '';
                evBox.classList.toggle('is-single', evItems.length < 2);
                evFig.classList.remove('swap'); void evFig.offsetWidth; evFig.classList.add('swap');
            };
            evItems.forEach(function (el, i) {
                if (el.tagName === 'IMG') { el.classList.add('ev-zoomable'); }
                el.addEventListener('click', function (e) { e.preventDefault(); evShow(i); evBox.showModal(); });
            });
            $('.lightbox-close', evBox).addEventListener('click', function () { evBox.close(); });
            $('.lightbox-prev', evBox).addEventListener('click', function () { evShow(evCur - 1); });
            $('.lightbox-next', evBox).addEventListener('click', function () { evShow(evCur + 1); });
            evBox.addEventListener('click', function (e) { if (e.target === evBox) evBox.close(); });
            evBox.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowLeft') evShow(evCur - 1);
                if (e.key === 'ArrowRight') evShow(evCur + 1);
            });
            var evTx = null;
            evBox.addEventListener('touchstart', function (e) { evTx = e.changedTouches[0].clientX; }, { passive: true });
            evBox.addEventListener('touchend', function (e) {
                if (evTx === null) return;
                var dx = e.changedTouches[0].clientX - evTx; evTx = null;
                if (Math.abs(dx) > 50) evShow(evCur + (dx < 0 ? 1 : -1));
            }, { passive: true });
        }
    }
    /* ---------- events: filter by type ---------- */
    var evGrid = $('[data-events]');
    if (evGrid) {
        var evBtns = $$('[data-ev-filter]');
        evBtns.forEach(function (b) {
            b.addEventListener('click', function () {
                var f = b.getAttribute('data-ev-filter');
                evBtns.forEach(function (o) { var on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-pressed', on ? 'true' : 'false'); });
                $$('.ev-card', evGrid).forEach(function (c) {
                    c.hidden = !(f === 'all' || c.getAttribute('data-kind') === f);
                });
                $$('[data-ev-group]', evGrid).forEach(function (h) { h.hidden = f !== 'all'; });
            });
        });
    }
})();

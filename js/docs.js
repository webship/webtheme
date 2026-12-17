/**
 * @file
 * The documentation pages: the side navigation, "On this page", the code blocks, the search and
 * the light-or-dark switch. Everything reads the page as rendered; nothing here needs a module.
 */
((Drupal, once) => {
  const THEME_KEY = 'webtheme.docs.theme';
  // The search index: the static file the site writes after a documentation release
  // (drupalSettings.webthemeDocs.indexUrl, and its gzipped copy indexGzUrl), else the view that
  // builds it.
  const INDEX_URL = '/docs/index.json?_format=json';
  const indexUrl = () =>
    (window.drupalSettings &&
      window.drupalSettings.webthemeDocs &&
      window.drupalSettings.webthemeDocs.indexUrl) ||
    INDEX_URL;

  /** A heading's words, without the hidden ones a link icon adds. */
  function headingText(heading) {
    const copy = heading.cloneNode(true);
    copy
      .querySelectorAll('.visually-hidden, svg, [data-extlink-placement]')
      .forEach((el) => el.remove());
    return (copy.textContent || '').replace(/\s+/g, ' ').trim();
  }

  /** A heading's id from its words, unique on the page. */
  function slugFor(heading, taken) {
    const base =
      (headingText(heading) || 'section')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80) || 'section';
    let slug = base;
    let n = 2;
    while (taken.has(slug) || document.getElementById(slug)) {
      slug = `${base}-${n}`;
      n += 1;
    }
    taken.add(slug);
    return slug;
  }

  /** The side navigation: sections open and close, the page being read is marked and scrolled to. */
  function sideNavigation(docs) {
    const nav = docs.querySelector('[data-docs-nav]');
    if (!nav) {
      return;
    }
    nav.addEventListener('click', (event) => {
      const toggle = event.target.closest('button.docs-nav__toggle');
      if (!toggle) {
        return;
      }
      const item = toggle.closest('.docs-nav__item');
      const open = !item.hasAttribute('data-open');
      item.toggleAttribute('data-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    const here = window.location.pathname.replace(/\/$/, '') || '/';
    const current = [...nav.querySelectorAll('.docs-nav__link')].find(
      (link) => {
        const path =
          new URL(link.href, window.location.href).pathname.replace(
            /\/$/,
            '',
          ) || '/';
        return path === here;
      },
    );
    if (current) {
      current.classList.add('is-current');
      current.setAttribute('aria-current', 'page');
      let item = current.closest('.docs-nav__item');
      while (item) {
        if (item.classList.contains('docs-nav__item--section')) {
          item.setAttribute('data-open', '');
          const toggle = item.querySelector(
            ':scope > .docs-nav__row > .docs-nav__toggle',
          );
          if (toggle) {
            toggle.setAttribute('aria-expanded', 'true');
          }
        }
        item = item.parentElement.closest('.docs-nav__item');
      }
      const sidebar = docs.querySelector('.docs-sidebar');
      if (sidebar) {
        const top =
          current.getBoundingClientRect().top -
          sidebar.getBoundingClientRect().top;
        if (top > sidebar.clientHeight - 80) {
          sidebar.scrollTop = top - sidebar.clientHeight / 2;
        }
      }
    }
    const drawer = docs.querySelector('[data-docs-sidebar-toggle]');
    if (drawer) {
      drawer.addEventListener('click', () => {
        const open = !docs.classList.contains('is-nav-open');
        docs.classList.toggle('is-nav-open', open);
        drawer.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('click', (event) => {
        if (
          docs.classList.contains('is-nav-open') &&
          !event.target.closest('.docs-sidebar, [data-docs-sidebar-toggle]')
        ) {
          docs.classList.remove('is-nav-open');
          drawer.setAttribute('aria-expanded', 'false');
        }
      });
      // 2.1.1, 2.4.3, 2.4.11 (WCAG 2.2 AA): the open drawer covers the button that opened it, so the keyboard
      // goes into the drawer when it opens, Escape closes it and gives the focus back to the button, and the
      // drawer closes when the focus leaves it.
      const sidebar = docs.querySelector('.docs-sidebar');
      const close = (focusButton) => {
        docs.classList.remove('is-nav-open');
        drawer.setAttribute('aria-expanded', 'false');
        if (focusButton) {
          drawer.focus();
        }
      };
      drawer.addEventListener('click', (event) => {
        if (event.detail === 0 && docs.classList.contains('is-nav-open') && sidebar) {
          const first = sidebar.querySelector('a[href], button:not([disabled]), input:not([type="hidden"])');
          if (first) {
            setTimeout(() => first.focus(), 50);
          }
        }
      });
      document.addEventListener('keydown', (event) => {
        // The search is a dialog of its own: its Escape closes only it.
        if (event.key === 'Escape' && docs.classList.contains('is-nav-open') && !document.querySelector('dialog[open]')) {
          close(true);
        }
      });
      if (sidebar) {
        sidebar.addEventListener('focusout', (event) => {
          const to = event.relatedTarget;
          if (docs.classList.contains('is-nav-open') && to && !sidebar.contains(to) && !to.closest('dialog')) {
            close(false);
          }
        });
      }
    }
  }

  /** "On this page": the article's h2 and h3 headings, the one in view marked as the page scrolls. */
  function onThisPage(docs) {
    const toc = docs.querySelector('[data-docs-toc]');
    const article = docs.querySelector('[data-docs-article]');
    if (!toc || !article) {
      return;
    }
    const headings = [
      ...article.querySelectorAll('.text-content h2, .text-content h3'),
    ].filter((h) => headingText(h));
    if (headings.length < 2) {
      docs.classList.add('has-no-toc');
      return;
    }
    const taken = new Set();
    const list = document.createElement('ul');
    list.className = 'docs-toc__list';
    const links = new Map();
    headings.forEach((heading) => {
      if (!heading.id) {
        heading.id = slugFor(heading, taken);
      }
      const item = document.createElement('li');
      item.className = `docs-toc__item docs-toc__item--level-${
        heading.tagName === 'H2' ? 2 : 3
      }`;
      const link = document.createElement('a');
      link.className = 'docs-toc__link';
      link.href = `#${heading.id}`;
      link.textContent = headingText(heading);
      item.appendChild(link);
      list.appendChild(item);
      links.set(heading, link);
    });
    toc.appendChild(list);
    let active = null;
    const mark = (heading) => {
      if (active) {
        active.classList.remove('is-active');
      }
      active = links.get(heading) || null;
      if (active) {
        active.classList.add('is-active');
      }
    };
    if ('IntersectionObserver' in window) {
      const visible = new Set();
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              visible.add(entry.target);
            } else {
              visible.delete(entry.target);
            }
          });
          const first = headings.find((h) => visible.has(h));
          if (first) {
            mark(first);
          }
        },
        { rootMargin: '-96px 0px -70% 0px', threshold: 0 },
      );
      headings.forEach((h) => observer.observe(h));
    }
    mark(headings[0]);
  }

  /** Every code block gets a bar with its language and a copy button, and its colours. */
  function codeBlocks(docs) {
    const article = docs.querySelector('[data-docs-article]');
    if (!article) {
      return;
    }
    article.querySelectorAll('pre').forEach((pre) => {
      if (pre.closest('.docs-code')) {
        return;
      }
      const code = pre.querySelector('code');
      const match = code && /language-([\w-]+)/.exec(code.className);
      const lang = match ? match[1] : '';
      const wrap = document.createElement('div');
      wrap.className = 'docs-code';
      const bar = document.createElement('div');
      bar.className = 'docs-code__bar';
      const label = document.createElement('span');
      label.className = 'docs-code__lang';
      label.textContent = lang;
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'docs-code__copy';
      copy.textContent = Drupal.t('Copy');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText((code || pre).textContent);
          copy.textContent = Drupal.t('Copied');
          copy.classList.add('is-done');
          setTimeout(() => {
            copy.textContent = Drupal.t('Copy');
            copy.classList.remove('is-done');
          }, 1600);
        } catch (e) {
          copy.textContent = Drupal.t('Select and copy');
        }
      });
      // 4.1.3 Status Messages: "Copied" is announced, not only shown.
      const status = document.createElement('span');
      status.className = 'visually-hidden';
      status.setAttribute('role', 'status');
      copy.addEventListener('click', () => {
        setTimeout(() => {
          status.textContent = copy.classList.contains('is-done') ? Drupal.t('Copied') : '';
        }, 50);
        setTimeout(() => {
          status.textContent = '';
        }, 1600);
      });
      bar.append(label, copy, status);
      pre.parentNode.insertBefore(wrap, pre);
      wrap.append(bar, pre);
      if (code && lang && window.hljs && window.hljs.getLanguage(lang)) {
        window.hljs.highlightElement(code);
      }
      scrollers.push({ pre, code, lang });
    });
    // A wide table scrolls too: the keyboard must reach it the same way.
    // 1.4.10 Reflow: a table without a frame of its own gets one, so it scrolls in its frame, not the page.
    article.querySelectorAll('table').forEach((t) => {
      if (!t.closest('.docs-table, .book-table, .docs-table-scroll')) {
        const frame = document.createElement('div');
        frame.className = 'docs-table-scroll';
        t.parentNode.insertBefore(frame, t);
        frame.append(t);
      }
    });
    article.querySelectorAll('.docs-table, .book-table, .docs-table-scroll').forEach((table) => {
      scrollers.push({ pre: table, code: null, lang: '', table: true });
    });
    keyboardScroll();
    window.addEventListener('resize', Drupal.debounce(keyboardScroll, 200));
  }

  /**
   * A code block wider than the page scrolls; the keyboard must reach it to scroll it, so the part that
   * scrolls (the pre, or the code inside it) takes focus and is named as a region, only while it overflows.
   */
  const scrollers = [];
  function keyboardScroll() {
    scrollers.forEach(({ pre, code, lang, table }) => {
      [pre, code].forEach((el) => {
        if (!el) {
          return;
        }
        if (el.scrollWidth > el.clientWidth) { // even 1 px: it scrolls, and axe counts it
          el.setAttribute('tabindex', '0');
          el.setAttribute('role', 'region');
          el.setAttribute('aria-label', table ? Drupal.t('Table') : (lang ? Drupal.t('Code: @lang', { '@lang': lang }) : Drupal.t('Code')));
        } else if (el.getAttribute('role') === 'region') {
          el.removeAttribute('tabindex');
          el.removeAttribute('role');
          el.removeAttribute('aria-label');
        }
      });
    });
  }

  /** Light or dark: the reader's choice, kept in this browser. */
  function themeSwitch(docs) {
    const button = docs.querySelector('[data-docs-theme-toggle]');
    if (!button) {
      return;
    }
    const root = document.documentElement;
    const sync = () =>
      button.setAttribute(
        'aria-pressed',
        root.getAttribute('data-theme') === 'dark' ? 'true' : 'false',
      );
    sync();
    button.addEventListener('click', () => {
      const dark = root.getAttribute('data-theme') !== 'dark';
      if (dark) {
        root.setAttribute('data-theme', 'dark');
      } else {
        root.removeAttribute('data-theme');
      }
      try {
        localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
      } catch (e) {
        // A browser that keeps nothing still switches for this page.
      }
      sync();
    });
  }

  /**
   * The search: the pages of the documentation, filtered and ranked as you type, all in the
   * browser from one static index (no request per key). A combobox with a list of options
   * (WAI-ARIA APG): the arrows move, Enter opens, Escape closes; a polite status says the count.
   */
  function search(docs) {
    const dialog = document.querySelector('[data-docs-search]');
    const openers = document.querySelectorAll('[data-docs-search-open]');
    if (!dialog || typeof dialog.showModal !== 'function') {
      return;
    }
    const input = dialog.querySelector('.docs-search__input');
    const results = dialog.querySelector('[data-docs-search-results]');
    const status = dialog.querySelector('[data-docs-search-status]');
    const more = dialog.querySelector('[data-docs-search-more]');
    const clear = dialog.querySelector('[data-docs-search-clear]');
    const form = dialog.querySelector('form');
    const siteSearch = form.getAttribute('action');
    const LIMIT = 30;
    let index = null;
    let loading = null;
    let selected = -1;
    let shown = [];

    // Cmd on a Mac, Ctrl elsewhere: the shortcut hint says the key this keyboard has.
    if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
      document
        .querySelectorAll('.docs-search-open .docs-kbd')
        .forEach((kbd) => {
          kbd.textContent = '⌘ K';
        });
    }

    const decodeHtml = (text) => {
      const box = document.createElement('textarea');
      box.innerHTML = text;
      return box.value;
    };
    const escapeHtml = (s) =>
      String(s).replace(
        /[&<>"']/g,
        (c) =>
          ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          }[c]),
      );
    const pathOf = (url) => String(url || '').split(/[?#]/)[0].replace(/\/+$/, '');

    /** The index file, gzipped when the site wrote a .gz copy (about a sixth of the bytes). */
    async function fetchRows() {
      const settings =
        (window.drupalSettings && window.drupalSettings.webthemeDocs) || {};
      if (settings.indexGzUrl && typeof DecompressionStream === 'function') {
        try {
          const response = await fetch(settings.indexGzUrl);
          if (response.ok) {
            const bytes = new Uint8Array(await response.arrayBuffer());
            let text;
            // A server may already have decoded it (Content-Encoding): read the bytes as they are.
            if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
              const stream = new Blob([bytes])
                .stream()
                .pipeThrough(new DecompressionStream('gzip'));
              text = await new Response(stream).text();
            } else {
              text = new TextDecoder().decode(bytes);
            }
            return JSON.parse(text);
          }
        } catch (e) {
          // Fall through to the plain file.
        }
      }
      const response = await fetch(indexUrl(), {
        headers: { Accept: 'application/json' },
      });
      return response.ok ? response.json() : [];
    }

    /** One row as the search reads it, with lower-cased copies and its rank hints. */
    function prepare(rows) {
      const titles = new Map();
      rows.forEach((row) => titles.set(pathOf(row.url), decodeHtml(String(row.title || '')).trim()));
      // The newest version of each versioned book (".../2.0.x" over ".../1.0.x"): older versions rank lower.
      const newest = new Map();
      const versionOf = (path) => {
        const m = path.match(/^(.*?)\/(\d+)\.(\d+)\.x(?:\/|$)/);
        return m ? { key: m[1], v: Number(m[2]) * 1000 + Number(m[3]) } : null;
      };
      rows.forEach((row) => {
        const v = versionOf(pathOf(row.url));
        if (v && (!newest.has(v.key) || newest.get(v.key) < v.v)) {
          newest.set(v.key, v.v);
        }
      });
      return rows
        .map((row) => {
          const url = String(row.url || row.path || '');
          const path = pathOf(url);
          const title = decodeHtml(String(row.title || '')).trim();
          const parentPath = path.replace(/\/[^/]+$/, '');
          const book = decodeHtml(String(row.section || row.parent || '')).trim();
          const parent = titles.get(parentPath) || '';
          // Where the page is: its book, and the page above it when that is not the book itself.
          const trail = [book, parent && parent !== book && parent !== title ? parent : '']
            .filter(Boolean)
            .join(' › ');
          const excerpt = decodeHtml(
            String(row.excerpt || row.summary || '')
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' '),
          ).trim();
          const v = versionOf(path);
          return {
            title,
            url,
            trail,
            excerpt,
            t: title.toLowerCase(),
            r: `${trail} ${excerpt}`.toLowerCase(),
            depth: path.split('/').length,
            // A Gherkin step sentence ("Given I am on …") is a detail page; a guide or an overview ranks first.
            step: /^(given|when|then|and|but)\s/i.test(title),
            old: !!(v && newest.get(v.key) > v.v),
          };
        })
        .filter((row) => row.title && row.url);
    }

    /** The pages from the index the site serves, else from the side navigation itself. */
    function load() {
      if (index) {
        return Promise.resolve(index);
      }
      if (!loading) {
        loading = fetchRows()
          .then((rows) => {
            if (!Array.isArray(rows) || !rows.length) {
              throw new Error('empty');
            }
            index = prepare(rows);
            return index;
          })
          .catch(() => {
            index = prepare(
              [...docs.querySelectorAll('.docs-nav__link')].map((link) => {
                const section = link.closest('.docs-nav__item--level-1');
                const top = section
                  ? section.querySelector('.docs-nav__link--level-1')
                  : null;
                return {
                  title: link.textContent.trim(),
                  url: link.getAttribute('href'),
                  section: top && top !== link ? top.textContent.trim() : '',
                };
              }),
            );
            return index;
          });
      }
      return loading;
    }

    const wordRe = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const highlight = (text, words) => {
      if (!words.length) {
        return escapeHtml(text);
      }
      const re = new RegExp(`(${words.map(wordRe).join('|')})`, 'ig');
      return text
        .split(re)
        .map((part, i) => (i % 2 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part)))
        .join('');
    };
    /** A short piece of the excerpt around the first matched word. */
    const snippet = (text, words) => {
      const lower = text.toLowerCase();
      let at = -1;
      words.forEach((word) => {
        const i = lower.indexOf(word);
        if (i >= 0 && (at < 0 || i < at)) {
          at = i;
        }
      });
      if (at < 60) {
        return text.length > 150 ? `${text.slice(0, 150)}…` : text;
      }
      const start = text.lastIndexOf(' ', at - 40) + 1;
      const piece = text.slice(start, start + 150);
      return `…${piece}${start + 150 < text.length ? '…' : ''}`;
    };

    /** The score of a page for the words, 0 when a word is missing. */
    function score(row, words, query) {
      let total = 0;
      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        const at = row.t.indexOf(word);
        if (at >= 0) {
          // A whole word or the start of one counts more than the middle of one.
          const start = at === 0 || /[^\p{L}\p{N}]/u.test(row.t[at - 1]);
          total += at === 0 ? 12 : start ? 9 : 5;
        } else if (row.r.includes(word)) {
          total += 2;
        } else {
          return 0;
        }
      }
      if (row.t === query) {
        total += 40;
      } else if (row.t.startsWith(query)) {
        total += 15;
      } else if (words.length > 1 && row.t.includes(query)) {
        total += 8;
      }
      if (!row.step) {
        total += 6;
      }
      if (row.old) {
        total -= 12;
      }
      return total - Math.min(row.depth, 8) * 0.5;
    }

    function optionId(i) {
      return `docs-search-option-${i}`;
    }

    function select(i) {
      if (i < 0 || i >= shown.length) {
        return;
      }
      const old = results.children[selected];
      if (old) {
        old.classList.remove('is-selected');
        old.setAttribute('aria-selected', 'false');
      }
      selected = i;
      const item = results.children[selected];
      item.classList.add('is-selected');
      item.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', optionId(i));
      item.scrollIntoView({ block: 'nearest' });
    }

    /** The links shown when there is nothing to list: the sections of the documentation. */
    function suggestions(query) {
      const links = [...docs.querySelectorAll('.docs-nav__link--level-1')]
        .slice(0, 6)
        .map(
          (link) =>
            `<li><a href="${escapeHtml(link.getAttribute('href'))}">${escapeHtml(
              link.textContent.trim(),
            )}</a></li>`,
        )
        .join('');
      const book = document.querySelector('.docs-sidebar__home');
      const home = book
        ? `<li><a href="${escapeHtml(book.getAttribute('href'))}">${escapeHtml(
            book.textContent.trim(),
          )}</a></li>`
        : '';
      const site = query
        ? `<p class="docs-search__site"><a href="${escapeHtml(
            `${siteSearch}?keys=${encodeURIComponent(query)}`,
          )}">${escapeHtml(
            Drupal.t('Search the whole site for “@query”', { '@query': query }),
          )}</a></p>`
        : '';
      return `${site}<p class="docs-search__suggest-title">${escapeHtml(
        query ? Drupal.t('Or start from') : Drupal.t('Start from'),
      )}</p><ul class="docs-search__suggest">${home}${links}</ul>`;
    }

    function render(rows, words, query, total) {
      results.innerHTML = '';
      shown = rows;
      selected = -1;
      input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-expanded', rows.length ? 'true' : 'false');
      results.hidden = !rows.length;
      if (!query) {
        status.textContent = '';
        more.innerHTML = suggestions('');
        return;
      }
      if (!rows.length) {
        status.innerHTML = Drupal.t('No results for <strong>@query</strong>.', {
          '@query': query,
        });
        more.innerHTML = suggestions(query);
        return;
      }
      status.textContent =
        total > rows.length
          ? Drupal.t('Top @shown of @count results', {
              '@count': total,
              '@shown': rows.length,
            })
          : Drupal.formatPlural(total, '1 result', '@count results');
      rows.forEach((row, i) => {
        const item = document.createElement('li');
        item.className = 'docs-search__result';
        item.id = optionId(i);
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        item.innerHTML =
          `<a class="docs-search__link" href="${escapeHtml(row.url)}" tabindex="-1">` +
          `<span class="docs-search__result-title">${highlight(row.title, words)}</span>${
            row.trail
              ? `<span class="docs-search__result-section">${escapeHtml(row.trail)}</span>`
              : ''
          }${
            row.excerpt
              ? `<span class="docs-search__result-excerpt">${highlight(
                  snippet(row.excerpt, words),
                  words,
                )}</span>`
              : ''
          }</a>`;
        item.addEventListener('mousemove', () => {
          if (selected !== i) {
            select(i);
          }
        });
        results.appendChild(item);
      });
      more.innerHTML = `<p class="docs-search__site"><a href="${escapeHtml(
        `${siteSearch}?keys=${encodeURIComponent(query)}`,
      )}">${escapeHtml(
        Drupal.t('Search the whole site for “@query”', { '@query': query }),
      )}</a></p>`;
      select(0);
    }

    let pending = 0;
    async function update() {
      const query = input.value.trim().replace(/\s+/g, ' ');
      clear.hidden = !input.value;
      const lower = query.toLowerCase();
      const words = [...new Set(lower.split(' ').filter(Boolean))];
      if (!words.length) {
        render([], words, '', 0);
        return;
      }
      const ticket = ++pending;
      if (!index) {
        status.textContent = Drupal.t('Loading the pages…');
      }
      const rows = await load();
      if (ticket !== pending) {
        return;
      }
      const scored = [];
      for (let i = 0; i < rows.length; i++) {
        const s = score(rows[i], words, lower);
        if (s > 0) {
          scored.push({ row: rows[i], s });
        }
      }
      scored.sort((a, b) => b.s - a.s || a.row.title.localeCompare(b.row.title));
      render(
        scored.slice(0, LIMIT).map((s) => s.row),
        words,
        query,
        scored.length,
      );
    }

    // 2.4.3 Focus Order: closing the search gives the focus back to what opened it.
    let returnTo = null;
    dialog.addEventListener('close', () => {
      if (returnTo && document.contains(returnTo)) {
        returnTo.focus();
      }
      returnTo = null;
    });

    function open() {
      returnTo = document.activeElement;
      dialog.showModal();
      input.focus();
      input.select();
      update();
    }

    // The index is fetched when a visitor shows the intent to search, not with every page.
    const warm = () => {
      load();
    };
    openers.forEach((button) => {
      button.addEventListener('click', open);
      button.addEventListener('pointerenter', warm, { once: true });
      button.addEventListener('focus', warm, { once: true });
    });
    dialog
      .querySelector('[data-docs-search-close]')
      .addEventListener('click', () => dialog.close());
    clear.addEventListener('click', () => {
      input.value = '';
      update();
      input.focus();
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
    input.addEventListener('input', update);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && selected >= 0 && shown[selected]) {
        event.preventDefault();
        window.location.href = shown[selected].url;
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        select(Math.min(selected + 1, shown.length - 1));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        select(Math.max(selected - 1, 0));
      } else if (event.key === 'Home' && event.ctrlKey) {
        event.preventDefault();
        select(0);
      } else if (event.key === 'End' && event.ctrlKey) {
        event.preventDefault();
        select(shown.length - 1);
      } else if (event.key === 'Escape') {
        // A search field's own Escape would only empty it: one Escape closes the search.
        event.preventDefault();
        dialog.close();
      }
    });
    form.addEventListener('submit', (event) => {
      if (selected >= 0 && shown[selected]) {
        event.preventDefault();
        window.location.href = shown[selected].url;
      }
    });
    document.addEventListener('keydown', (event) => {
      if (
        (event.key === 'k' || event.key === 'K') &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        if (dialog.open) {
          dialog.close();
        } else {
          open();
        }
      }
      // No single-key shortcut ("/" opened the search): 2.1.4 Character Key Shortcuts (WCAG 2.2 A).
      // Ctrl+K and Cmd+K stay.
    });
  }

  Drupal.behaviors.webthemeDocs = {
    attach(context) {
      once('webtheme-docs', '.docs', context).forEach((docs) => {
        sideNavigation(docs);
        onThisPage(docs);
        codeBlocks(docs);
        themeSwitch(docs);
        search(docs);
      });
    },
  };
})(Drupal, once);

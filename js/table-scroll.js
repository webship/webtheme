/**
 * @file
 * Tables in body text scroll inside a box of their own, as code blocks do.
 *
 * A table wider than the screen would otherwise widen the whole page. While
 * the table is wider than its box, the box is a region named by the table's
 * caption (or "Table") that takes keyboard focus, so a keyboard user can
 * scroll it too; a table that fits is no focus stop. A documentation article
 * frames its tables itself (js/docs.js), so its tables are left alone.
 */
((Drupal, once) => {
  const boxes = [];

  function keyboardScroll() {
    boxes.forEach(({ box, name }) => {
      if (box.scrollWidth > box.clientWidth) {
        box.setAttribute('tabindex', '0');
        box.setAttribute('role', 'region');
        box.setAttribute('aria-label', name || Drupal.t('Table'));
      } else {
        box.removeAttribute('tabindex');
        box.removeAttribute('role');
        box.removeAttribute('aria-label');
      }
    });
  }

  Drupal.behaviors.webthemeTableScroll = {
    attach(context) {
      const added = once(
        'webtheme-table-scroll',
        '.text-content table',
        context,
      ).filter(
        (table) =>
          !table.closest('[data-docs-article]') &&
          !table.parentElement.classList.contains('table-scroll'),
      );
      added.forEach((table) => {
        const box = document.createElement('div');
        const caption = table.querySelector('caption');
        box.className = 'table-scroll';
        table.before(box);
        box.appendChild(table);
        boxes.push({ box, name: caption ? caption.textContent.trim() : '' });
      });
      if (added.length) {
        keyboardScroll();
        if (boxes.length === added.length) {
          window.addEventListener(
            'resize',
            Drupal.debounce(keyboardScroll, 200),
          );
        }
      }
    },
  };
})(Drupal, once);

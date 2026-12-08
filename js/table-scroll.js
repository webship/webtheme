/**
 * @file
 * Tables in body text scroll inside a box of their own, as code blocks do.
 *
 * A table wider than the screen would otherwise widen the whole page. The box
 * is a region named by the table's caption (or "Table") that takes keyboard
 * focus, so a keyboard user can scroll it too.
 */
((Drupal, once) => {
  Drupal.behaviors.webthemeTableScroll = {
    attach(context) {
      once('webtheme-table-scroll', '.text-content table', context).forEach(
        (table) => {
          if (table.parentElement.classList.contains('table-scroll')) {
            return;
          }
          const box = document.createElement('div');
          const caption = table.querySelector('caption');
          const name = caption ? caption.textContent.trim() : '';
          box.className = 'table-scroll';
          box.tabIndex = 0;
          box.setAttribute('role', 'region');
          box.setAttribute('aria-label', name || Drupal.t('Table'));
          table.before(box);
          box.appendChild(table);
        },
      );
    },
  };
})(Drupal, once);

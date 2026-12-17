<?php

namespace Drupal\webtheme;

use Drupal\Core\Cache\Cache;
use Drupal\Core\Language\LanguageInterface;
use Drupal\Core\Security\TrustedCallbackInterface;
use Drupal\Core\Template\Attribute;
use Drupal\Core\Url;

/**
 * The side navigation of the documentation pages, light enough for a book of thousands of pages.
 *
 * The Book module's own tree (BookManager::bookTreeAllData()) loads every node of the outline, one
 * by one, to check access and read its title: for a book of 6,500 pages that is some 20,000 queries
 * and more than 100 MB on each page, every time a page is built. Here:
 *
 * - the outline (page, parent, weight, title, published) is read in one query and kept in the cache
 *   until a page of the book changes (outline());
 * - the navigation is built from it without loading a node, and only the part shown: the sections
 *   and what is directly in them, and below that only the trail of the section being read;
 * - the navigation is cached per section, not per page: every page of a section shares it. The page
 *   being read is marked in the browser (js/docs.js), as it always was.
 *
 * @internal
 */
class DocsNavigation implements TrustedCallbackInterface {

  /**
   * {@inheritdoc}
   */
  public static function trustedCallbacks() {
    return ['preRender'];
  }

  /**
   * The render array of the side navigation of a book, opened at a section.
   *
   * @param int $bid
   *   The book.
   * @param int $section
   *   The section the navigation is opened at: the page being read when pages sit below it, else
   *   its parent.
   *
   * @return array
   *   A render array, built only when the render cache does not hold it.
   */
  public static function build(int $bid, int $section): array {
    return [
      '#pre_render' => [[static::class, 'preRender']],
      '#docs_bid' => $bid,
      '#docs_section' => $section,
      '#cache' => [
        'keys' => ['webtheme_docs_nav', $bid, $section],
        // Unpublished pages are listed only to those who may see them (see preRender()).
        'contexts' => ['languages:' . LanguageInterface::TYPE_CONTENT, 'user.permissions'],
        'tags' => static::cacheTags($bid),
      ],
    ];
  }

  /**
   * Builds the navigation (a #pre_render callback, run on a render cache miss only).
   */
  public static function preRender(array $element): array {
    $bid = (int) $element['#docs_bid'];
    $outline = static::outline($bid);
    $element['#cache']['tags'] = Cache::mergeTags($element['#cache']['tags'] ?? [], $outline['tags']);
    $user = \Drupal::currentUser();
    $unpublished = $user->hasPermission('bypass node access') || $user->hasPermission('view any unpublished content');

    // The trail: the section and the pages above it, up to the book.
    $trail = [];
    $nid = (int) $element['#docs_section'];
    while ($nid && isset($outline['pages'][$nid])) {
      $trail[$nid] = TRUE;
      $nid = $outline['pages'][$nid]['pid'];
    }

    // The book's own entry is left out: its sections are the top level.
    $items = static::items($outline, $bid, 1, $trail, $unpublished);
    if (!$items) {
      return $element;
    }
    $element['tree'] = [
      '#theme' => 'book_tree__docs',
      '#items' => $items,
      '#attributes' => [],
    ];
    return $element;
  }

  /**
   * One level of the navigation.
   *
   * The first two levels are kept whole (the sections and what is directly in them). Below that,
   * the pages of an entry are listed only while the entry is on the trail; a closed entry links to
   * its own page, where its pages are listed.
   */
  protected static function items(array $outline, int $pid, int $level, array $trail, bool $unpublished): array {
    $items = [];
    foreach ($outline['children'][$pid] ?? [] as $nid) {
      $page = $outline['pages'][$nid];
      if (!$page['status'] && !$unpublished) {
        continue;
      }
      $active = isset($trail[$nid]);
      $below = ($level === 1 || $active) ? static::items($outline, $nid, $level + 1, $trail, $unpublished) : [];
      $items[$nid] = [
        'attributes' => new Attribute(),
        'title' => $page['title'],
        'url' => static::url($nid),
        'below' => $below,
        // What book-tree.html.twig and its suggestions read of the Book module's link.
        'original_link' => ['nid' => $nid, 'bid' => $outline['bid'], 'pid' => $pid, 'has_children' => !empty($outline['children'][$nid])],
        'in_active_trail' => $active,
        'is_expanded' => (bool) $below,
        'is_collapsed' => !$below && !empty($outline['children'][$nid]),
      ];
    }
    return $items;
  }

  /**
   * The outline of a book, in one query, kept in the cache until a page of the book changes.
   *
   * @return array
   *   - pages: nid => [pid, title, status].
   *   - children: pid => the nids below it, in book order (weight, then title).
   *   - tags: the cache tags of the outline.
   */
  public static function outline(int $bid): array {
    $langcode = \Drupal::languageManager()->getCurrentLanguage(LanguageInterface::TYPE_CONTENT)->getId();
    $cid = 'webtheme:docs_outline:' . $bid . ':' . $langcode;
    $cache = \Drupal::cache('data');
    if ($hit = $cache->get($cid)) {
      return $hit->data;
    }

    $query = \Drupal::database()->select('book', 'b');
    $query->join('node_field_data', 'n', 'n.nid = b.nid');
    $query->fields('b', ['nid', 'pid', 'weight']);
    $query->fields('n', ['title', 'status', 'type', 'langcode', 'default_langcode']);
    $query->condition('b.bid', $bid);
    $or = $query->orConditionGroup()
      ->condition('n.langcode', $langcode)
      ->condition('n.default_langcode', 1);
    $query->condition($or);

    $pages = [];
    $sort = [];
    $types = [];
    foreach ($query->execute() as $row) {
      $nid = (int) $row->nid;
      // The translation in the language being read wins over the original.
      if (isset($pages[$nid]) && $row->langcode !== $langcode) {
        continue;
      }
      $pages[$nid] = [
        'pid' => (int) $row->pid,
        'title' => $row->title,
        'status' => (int) $row->status,
      ];
      $types[$row->type] = TRUE;
      // The Book module's order: weight, then the title, then the nid.
      $sort[$nid] = [(int) $row->pid, (50000 + (int) $row->weight) . ' ' . $row->title . ' ' . $nid];
    }
    uasort($sort, fn($a, $b) => [$a[0], $a[1]] <=> [$b[0], $b[1]]);
    $children = [];
    foreach ($sort as $nid => [$pid]) {
      if ($nid !== $bid) {
        $children[$pid][] = $nid;
      }
    }

    $tags = static::cacheTags($bid);
    foreach (array_keys($types) as $type) {
      $tags[] = 'node_list:' . $type;
    }
    $outline = ['bid' => $bid, 'pages' => $pages, 'children' => $children, 'tags' => $tags];
    $cache->set($cid, $outline, Cache::PERMANENT, $tags);
    return $outline;
  }

  /**
   * Prepares the variables of book-navigation.html.twig, in place of the Book module's own.
   *
   * The same variables (the pages of this page, previous, up, next, and the prev/up/next links of
   * the head) as BookThemeHooks::preprocessBookNavigation(), read from the cached outline: the Book
   * module loads, to find them, every page of the trail and their siblings (some 250 nodes on a
   * page of a large book). Set by webtheme_theme_registry_alter().
   */
  public static function preprocessBookNavigation(array &$variables): void {
    $book_link = $variables['book_link'];
    $bid = (int) $book_link['bid'];
    $nid = (int) ($book_link['nid'] ?? 0);
    $outline = static::outline($bid);
    $user = \Drupal::currentUser();
    $unpublished = $user->hasPermission('bypass node access') || $user->hasPermission('view any unpublished content');

    $variables['book_id'] = $bid;
    $variables['book_title'] = $outline['pages'][$bid]['title'] ?? '';
    $variables['book_url'] = Url::fromRoute('entity.node.canonical', ['node' => $bid])->toString();
    $variables['current_depth'] = $book_link['depth'] ?? 0;
    $variables['tree'] = '';

    $build = [
      '#cache' => [
        'tags' => Cache::mergeTags($outline['tags'], ['config:system.book.' . $bid]),
        'contexts' => ['user.permissions'],
      ],
    ];

    if ($nid && isset($outline['pages'][$nid])) {
      // The pages directly below this one.
      $children = [];
      foreach ($outline['children'][$nid] ?? [] as $child) {
        if ($outline['pages'][$child]['status'] || $unpublished) {
          $children[$child] = [
            'attributes' => new Attribute(),
            'title' => $outline['pages'][$child]['title'],
            'url' => static::url($child),
            'below' => [],
            'original_link' => ['nid' => $child, 'bid' => $bid, 'pid' => $nid, 'has_children' => !empty($outline['children'][$child])],
            'in_active_trail' => FALSE,
            'is_expanded' => FALSE,
            'is_collapsed' => !empty($outline['children'][$child]),
          ];
        }
      }
      if ($children) {
        $variables['tree'] = [
          '#theme' => 'book_tree__book_toc_' . $bid,
          '#items' => $children,
          '#attributes' => [],
          '#sorted' => TRUE,
        ];
      }

      // Previous and next: the pages before and after this one when the book is read in order.
      $order = static::readingOrder($outline, $bid, $unpublished);
      $position = array_search($nid, $order, TRUE);
      $links = [];
      if ($position !== FALSE) {
        // The book's own page has no previous page (the Book module's rule).
        if ($position > 0 && !empty($book_link['pid'])) {
          $links['prev'] = $order[$position - 1];
        }
        if (isset($order[$position + 1])) {
          $links['next'] = $order[$position + 1];
        }
      }
      if (!empty($book_link['pid']) && isset($outline['pages'][(int) $book_link['pid']])) {
        $links['parent'] = (int) $book_link['pid'];
      }
      $rel = ['prev' => 'prev', 'parent' => 'up', 'next' => 'next'];
      foreach (['prev', 'parent', 'next'] as $key) {
        if (isset($links[$key])) {
          $href = Url::fromRoute('entity.node.canonical', ['node' => $links[$key]])->toString();
          $build['#attached']['html_head_link'][][] = ['rel' => $rel[$key], 'href' => $href];
          $variables[$key . '_url'] = $href;
          $variables[$key . '_title'] = $outline['pages'][$links[$key]]['title'];
        }
      }
    }

    // The head links, and the outline's cache tags, bubble to the page.
    \Drupal::service('renderer')->render($build);

    $variables['has_links'] = FALSE;
    foreach (['prev_url', 'prev_title', 'parent_url', 'parent_title', 'next_url', 'next_title'] as $key) {
      if (isset($variables[$key])) {
        $variables['has_links'] = TRUE;
      }
      else {
        $variables[$key] = '';
      }
    }
  }

  /**
   * The pages of a book in reading order (depth first), without those the reader may not see.
   *
   * A page that is not published hides the pages below it too, as in the Book module.
   *
   * @return int[]
   *   The nids.
   */
  protected static function readingOrder(array $outline, int $bid, bool $unpublished): array {
    $order = [];
    $stack = [$bid];
    while ($stack) {
      $nid = array_pop($stack);
      if (!$outline['pages'][$nid]['status'] && !$unpublished) {
        continue;
      }
      $order[] = $nid;
      foreach (array_reverse($outline['children'][$nid] ?? []) as $child) {
        $stack[] = $child;
      }
    }
    return $order;
  }

  /**
   * The link to a page, in the language being read (as the Book module builds it).
   */
  protected static function url(int $nid): Url {
    return Url::fromRoute('entity.node.canonical', ['node' => $nid], [
      'language' => \Drupal::languageManager()->getCurrentLanguage(LanguageInterface::TYPE_CONTENT),
    ]);
  }

  /**
   * The cache tag of a book: the Book module invalidates it when a page is added, moved or removed.
   *
   * A page's title or published state is saved with the page, which invalidates the list tag of its
   * type (added by outline()): a news item or a release saved elsewhere on the site leaves the
   * documentation in the caches.
   */
  protected static function cacheTags(int $bid): array {
    return ['bid:' . $bid];
  }

}

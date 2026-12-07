Feature: Webtheme keeps the front page banner inside the page
  As a visitor on a desktop browser
  I want the full-width banner of the front page to fit the page
  So that the page never scrolls sideways

  The banner is 100vw wide, and on a desktop browser 100vw counts the
  scrollbar, so the banner is wider than the page by the scrollbar's width.
  A headless browser hides its scrollbars, so the scenario makes the banner
  wider than the window by the width of two scrollbars instead.

  Scenario: A banner wider than the page does not make the front page scroll sideways
    Given I am viewing the site on a "xl" screen
     And I am on the homepage
    When the front page banner is 30 pixels wider than the window
    Then the page should not scroll sideways
     And the front page banner should fill the page

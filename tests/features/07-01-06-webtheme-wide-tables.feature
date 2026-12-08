Feature: Webtheme keeps wide tables in body text inside a phone's screen
  As a visitor reading on a phone
  I want a table wider than the screen to scroll inside its own box
  So that the page never scrolls sideways

  Tables in body text scroll inside a box of their own, as code blocks do.
  The box is a labelled region that takes keyboard focus. The Basic page
  comes from the content feature.

  Scenario: A wide table in the body text scrolls inside its own box on a phone
    Given I am viewing the site on a "xs" screen
     And I am a logged in user with the "Webmaster" user
    When I navigate to "/admin/content"
     And I open the "About Webtheme" content
     And I put a wide table in the body text
    Then the table should scroll inside its own box
     And the page should not scroll sideways

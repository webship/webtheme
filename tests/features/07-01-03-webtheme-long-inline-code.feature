Feature: Webtheme keeps long inline code inside a phone's screen
  As a visitor reading on a phone
  I want a long inline code value in the body text to wrap
  So that the page never scrolls sideways

  Inline code in body text breaks where it has to; code blocks keep their
  own horizontal scroll. The Basic page comes from the content feature.

  Scenario: A long inline code value wraps on a phone instead of widening the page
    Given I am viewing the site on a "xs" screen
     And I am a logged in user with the "Webmaster" user
    When I navigate to "/admin/content"
     And I open the "About Webtheme" content
     And I put the inline code "github.com/webship/workspace-a-very-long-plugin-name-for-the-test" in the body text
    Then the inline code should stay inside the screen
     And the page should not scroll sideways

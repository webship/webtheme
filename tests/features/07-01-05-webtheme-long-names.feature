Feature: Webtheme keeps long names in body text inside a phone's screen
  As a visitor reading on a phone
  I want a long dotted or underscored name in the body text to wrap
  So that the page never scrolls sideways

  A name such as a settings path or an environment variable is one word to
  the browser. Paragraphs and list items of the body text break it where
  they have to. The Basic page comes from the content feature.

  Scenario Outline: A long name in a paragraph wraps on a phone instead of widening the page
    Given I am viewing the site on a "xs" screen
     And I am a logged in user with the "Webmaster" user
    When I navigate to "/admin/content"
     And I open the "About Webtheme" content
     And I put the long name "<name>" in the body text
    Then the long name should stay inside the screen
     And the page should not scroll sideways

    Examples:
      | name                                                      |
      | worldParameters.businessIntelligence.blockOutsideRequests |
      | WEBSHIP_JS_BUSINESS_INTELLIGENCE_PASSWORD_FILE            |

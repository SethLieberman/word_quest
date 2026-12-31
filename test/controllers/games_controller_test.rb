require "test_helper"

class GamesControllerTest < ActionDispatch::IntegrationTest
  test "Read Aloud offers a separate TV view with phone pairing" do
    get read_aloud_url
    assert_select "a[href=?]", read_aloud_path(tv: 1), text: "TV view"
    get read_aloud_url(tv: 1)
    assert_response :success
    assert_select "main.read-aloud-tv[data-controller='read-aloud read-aloud-tv-controls']"
    assert_select "a[href=?]", read_aloud_path, text: "Full view"
    assert_select "[data-reading-tv-token-value]"
  end

  test "reading companion pages do not load optional analytics" do
    previous_token = ENV["CLOUDFLARE_WEB_ANALYTICS_TOKEN"]
    original_environment = Rails.method(:env)
    ENV["CLOUDFLARE_WEB_ANALYTICS_TOKEN"] = "test-token"
    Rails.define_singleton_method(:env) { ActiveSupport::StringInquirer.new("production") }
    get root_url
    assert_select "script[src=?]", "https://static.cloudflareinsights.com/beacon.min.js", count: 1
    [ read_aloud_url, read_aloud_phone_url ].each do |url|
      get url
      assert_response :success
      assert_select "script[src=?]", "https://static.cloudflareinsights.com/beacon.min.js", count: 0
      assert_equal "no-referrer", response.headers["Referrer-Policy"]
      assert_match(/no-store/, response.headers["Cache-Control"])
    end
  ensure
    Rails.define_singleton_method(:env, original_environment) if original_environment
    ENV["CLOUDFLARE_WEB_ANALYTICS_TOKEN"] = previous_token
  end

  test "shows Reading Detective" do
    get reading_detective_url

    assert_response :success
    assert_select "h1", "Reading Detective"
  end

  test "landing page links to all educational activities" do
    get root_url

    assert_response :success
    assert_select "script[src=?]", "https://static.cloudflareinsights.com/beacon.min.js", count: 0
    assert_select ".quest-card", count: 13
    assert_select "a.quest-card[href=?]", reading_detective_path, text: /Reading Detective/
    assert_select "a.quest-card[href=?]", word_quest_path, text: /Word Quest/
    assert_select "a.quest-card[href=?]", math_quest_path, text: /Math Quest/
    assert_select "a.quest-card[href=?]", twenty_four_path, text: /24/
    assert_select "a.quest-card[href=?]", read_aloud_path, text: /Read Aloud/
    assert_select "a.quest-card[href=?]", trivia_path, text: /Trivia/
    assert_select "a.quest-card[href=?]", spot_difference_path, text: /Spot the Difference/
    assert_select "a.quest-card[href=?]", code_breaker_path, text: /Code Breakers/
    assert_select "a.quest-card[href=?]", wordle_wednesday_path, text: /Wordle Wednesday/
    assert_select "a.quest-card[href=?]", word_builder_path, text: /Word Builder/
    assert_select "a.quest-card[href=?]", crossword_path, text: /Crossword Quest/
    assert_select "a.quest-card[href=?]", crossing_quest_path, text: /Crossing Quest/
    assert_select "a.quest-card[href=?]", fleet_games_path, text: /Fleet Quest/
  end

  test "shows Crossing Quest" do
    get crossing_quest_url

    assert_response :success
    assert_select "h1", "Crossing Quest"
  end

  test "shows Crossword Quest with three levels and accessible clues" do
    get crossword_url

    assert_response :success
    assert_select "title", "Crossword Quest | Clues and discoveries"
    assert_select "link[rel='stylesheet'][href*='crossword']"
    assert_select "[data-controller='crossword']"
    assert_select "button[data-crossword-target='level']", count: 3
    assert_select "button[data-level='easy'][aria-pressed='true']"
    assert_select "[data-crossword-target='across']"
    assert_select "[data-crossword-target='down']"
    assert_select "[data-crossword-target='feedback'][role='status']"
    assert_select "a[href=?]", root_path, text: "Choose a quest"
  end

  test "shows Word Builder with three labeled columns and accessible feedback" do
    get word_builder_url

    assert_response :success
    assert_select "title", "Word Builder | Little parts, big words"
    assert_select "link[rel='stylesheet'][href*='word_builder']"
    assert_select "[data-controller='word-builder']"
    %w[prefix root suffix].each do |part|
      assert_select "button.builder-slot[data-part=?]", part
      assert_select ".builder-cards[data-part=?][role='group']", part
    end
    assert_select "[data-word-builder-target='feedback'][role='status'][aria-live='polite']"
    assert_select "input[type='checkbox'][data-word-builder-target='automatic'][checked]"
    assert_select "a[href=?]", root_path, text: "Choose a quest"
  end

  test "shows 24 with two modes and a four-card game board" do
    get twenty_four_url

    assert_response :success
    assert_select "title", "24 | Make twenty-four"
    assert_select "link[rel='stylesheet'][href*='twenty_four']"
    assert_select "[data-controller='twenty-four']"
    assert_select "button[data-mode='practice'][aria-pressed='true']", text: /Practice/
    assert_select "button[data-mode='timed'][aria-pressed='false']", text: /Timed/
    assert_select "[data-twenty-four-target='cards']"
    assert_select "button[data-operation]", count: 4
    assert_select "a[href=?]", root_path, text: "Choose a quest"
  end

  test "shows Wordle Wednesday with an accessible five-letter puzzle" do
    get wordle_wednesday_url

    assert_response :success
    assert_select "title", "Wordle Wednesday | Guess a word"
    assert_select "[data-controller='wordle-wednesday']"
    assert_select "[data-wordle-wednesday-target='row']", count: 6
    assert_select "[data-wordle-wednesday-target='input'][maxlength='5']"
    assert_select "[data-wordle-wednesday-target='key']", count: 26
    assert_select "[data-wordle-wednesday-target='feedback'][role='status'][aria-live='polite']"
    assert_select "link[rel='stylesheet'][href*='application']"
    assert_select "link[rel='stylesheet'][href*='quests']"
    assert_select "link[rel='stylesheet'][href*='wordle_wednesday']"
    assert_select "a[href=?]", root_path, text: "Choose a quest"
  end

  test "shows Code Breakers with four types three levels and accessible answer controls" do
    get code_breaker_url

    assert_response :success
    assert_select "title", "Code Breakers | Crack a little mystery"
    assert_select "link[rel='stylesheet'][href*='code_breaker']"
    assert_select "[data-controller='code-breaker']"
    assert_select "label[for='code-type']", text: "Code type"
    assert_select "select#code-type option", count: 4
    assert_select "select#code-type option[value='detective']", text: "Code Detective"
    assert_select "[data-code-breaker-target='detective'][data-controller='code-detective'][hidden]"
    assert_select "fieldset.detective-fields legend", text: "Your guess"
    assert_select "[data-code-detective-target='history']"
    assert_select "[data-code-breaker-target='level']", count: 3
    assert_select "[data-level='easy'][aria-pressed='true']"
    assert_select "[data-level='medium'][aria-pressed='false']"
    assert_select "[data-level='hard'][aria-pressed='false']"
    assert_select "label[for='code-answer']", text: "Your decoded message"
    assert_select "input#code-answer[aria-describedby='code-rule code-clue code-feedback']"
    assert_select "[role='progressbar'][aria-valuemax='10'][aria-valuenow='0']"
    assert_select "[data-code-breaker-target='feedback'][role='status']"
    assert_select "a[href=?]", root_path, text: "Choose a quest"
  end

  test "shows Spot the Difference with accessible puzzle controls" do
    get spot_difference_url

    assert_response :success
    assert_select "title", "Spot the Difference | Look a little closer"
    assert_select "link[rel='stylesheet'][href*='spot_difference']"
    assert_select "[data-controller='spot-difference']"
    assert_select "[data-spot-difference-target='round']", text: "PUZZLE 1 OF 10"
    assert_select "button[data-level='easy'][aria-pressed='true']", text: "Easy: 5 differences"
    assert_select "button[data-level='challenge'][aria-pressed='false']", text: "Challenging: 10 differences"
    assert_select "[data-spot-difference-target='pictures'][aria-describedby='spot-instructions']"
    assert_select "[role='progressbar'][aria-valuemax='5'][aria-valuenow='0']"
    assert_select "button[data-spot-difference-target='next'][disabled]"
    assert_select "[data-spot-difference-target='feedback'][role='status']"
    assert_select "a[href=?]", root_path, text: "Choose a quest"
  end

  test "shows Trivia with five grades and accessible multiple choice answers" do
    get trivia_url

    assert_response :success
    assert_select "title", "Trivia | Let's grow your curiosity"
    assert_select "link[rel='stylesheet'][href*='trivia']"
    assert_select "[data-controller='trivia']"
    assert_select "[data-trivia-target='level']", count: 5
    (1..5).each do |grade|
      assert_select "[data-grade='#{grade}'][aria-pressed='#{grade == 1}']", text: /Grade #{grade}/
    end
    assert_select "fieldset[aria-describedby='trivia-feedback'] legend[data-trivia-target='question']"
    assert_select "[data-trivia-target='round']", text: "QUESTION 1 OF 10"
    assert_select "[data-trivia-target='bar'][aria-valuemax='10']"
    assert_select "button[data-trivia-target='hintButton']", text: "A little hint"
    assert_select "[data-mode='solo'][aria-pressed='true']", text: "Solo"
    assert_select "[data-mode='computer'][aria-pressed='false']", text: "Play against the computer"
    assert_select "[data-trivia-target='scoreboard'][hidden]"
    assert_select "select#trivia-computer-difficulty option", count: 3
    assert_select "a[href=?]", root_path
    assert_select "dialog", count: 2
  end

  test "shows Math Quest with six levels and accessible answer input" do
    get math_quest_url

    assert_response :success
    assert_select "title", "Math Quest | Let's grow your number power"
    assert_select "[data-controller='math']"
    assert_select "[data-math-target='level']", count: 6
    assert_select "[data-level='sprout'][aria-pressed='true']"
    assert_select "label[for='math-answer']", text: "Your answer"
    assert_select "input#math-answer[inputmode='numeric']"
    assert_select "[data-math-target='bar'][aria-valuemax='10']"
    assert_select "a[href=?]", root_path
    assert_select "dialog", count: 2
  end

  test "shows the spelling game with all difficulty levels" do
    get word_quest_url

    assert_response :success
    assert_select "title", "Word Quest | Let's grow your word power"
    assert_select "[data-controller='game']"
    assert_select "[data-game-target='level']", count: 6
    assert_select "[data-level='jumble']", text: /Word jumble.*JUMBLE/
    assert_select "[data-level='mastermind']", text: /Mastermind.*EXPERT/
    assert_select "[data-level='advanced']", text: /Word scholar.*GRADE 4/
    assert_select "[data-level='easy'][aria-pressed='true']"
    assert_select "[data-game-target='slots']"
    assert_select "[data-game-target='round']", text: "WORD 1 OF 10"
    assert_select "[data-game-target='trailCount']", text: "0 of 10 discovered"
    assert_select "[data-game-target='goalBar'][aria-valuemax='10']"
    assert_select "dialog", count: 2
    assert_select "[data-game-target='helpDialog']" do
      assert_select "a[href='https://www.newgeneralservicelist.com/new-dolch-list']", text: "New Dolch List 1.1"
      assert_select "a[href='https://creativecommons.org/licenses/by-sa/4.0/']", text: "CC BY-SA 4.0"
    end
  end

  test "read aloud practice is reachable by URL" do
    get "/read-aloud"

    assert_response :success
    assert_select "title", "Read Aloud | Let's sound out words"
    assert_select "link[rel='stylesheet'][href*='read_aloud']"
    assert_select "[data-controller='read-aloud']"
    assert_select "[data-read-aloud-target='level']", count: 8
    assert_select "[data-level='beginner'][aria-pressed='true']", text: "Beginning words"
    assert_select "[data-level='easy'][aria-pressed='false']", text: "Easy words"
    assert_select "[data-level='medium'][aria-pressed='false']", text: "Medium words"
    assert_select "[data-level='families']", text: "Word families"
    assert_select "[data-level='blends']", text: "Blends"
    assert_select "[data-level='digraphs']", text: "Two-letter sounds"
    assert_select "[data-level='silent_e']", text: "Silent e"
    assert_select "[data-level='sentences']", text: "Phrases & sentences"
    assert_select "[data-mode='build']", text: "Build from sounds"
    assert_select "[data-read-aloud-target='builder'][hidden]"
    assert_select "button[data-action='read-aloud#markPracticed']", text: "I practiced reading"
    assert_select "#read-aloud-picture[data-read-aloud-target='emoji'][hidden]"
    assert_select "button[data-action='read-aloud#togglePicture'][aria-expanded='false'][aria-controls='read-aloud-picture']", text: "Show picture"
    assert_select "[data-read-aloud-target='mic']"
    assert_select "[data-read-aloud-target='typed']"
    assert_select "input#read-aloud-typed-input"
    assert_select "a[href=?]", root_path, text: "Choose a quest"
  end

  test "read aloud practice is linked from both game navigation menus" do
    [ word_quest_path, math_quest_path ].each do |path|
      get path
      assert_select "nav[aria-label='Main navigation'] a[href=?][aria-label='Read Aloud']", read_aloud_path, count: 1
    end
  end
end

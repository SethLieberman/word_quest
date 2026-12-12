require "application_system_test_case"

class CrosswordTest < ApplicationSystemTestCase
  test "landing page opens the crossword and returns to the quest chooser" do
    visit root_url
    find("a.quest-card", text: "Crossword Quest").click

    assert_current_path crossword_path
    assert_selector "[data-level='easy'][aria-pressed='true']"
    assert_selector ".crossword-clue", count: 5
    assert_link "Choose a quest"
    click_link "Choose a quest"
    assert_current_path root_path
    assert_selector ".quest-card", count: 11
  end

  test "clues, keyboard, checking and reset work at crossings" do
    visit crossword_url
    find(".crossword-clue", text: "filled with ink").click
    assert_equal "2,2", page.evaluate_script("document.activeElement.dataset.position")
    page.driver.browser.switch_to.active_element.send_keys("p")
    assert_equal "2,3", page.evaluate_script("document.activeElement.dataset.position")
    assert_equal "P", find("input[data-position='2,2']").value

    find("input[data-position='2,2']").click
    page.driver.browser.switch_to.active_element.send_keys(:arrow_down)
    assert_equal "3,2", page.evaluate_script("document.activeElement.dataset.position")
    assert_selector ".crossword-clue[aria-pressed='true']", text: "says oink"
    find("input[data-position='4,0']").send_keys("z")
    click_button "Check my puzzle"
    assert_text "letter needs another look"
    assert_selector "input[data-position='4,0'][aria-invalid='true']"
    assert_no_selector "input[data-position='2,2'][aria-invalid]"
    assert_no_text "Every word is correct"

    click_button "Start this puzzle over"
    assert_equal "", find("input[data-position='2,2']").value
    assert_equal "", find("input[data-position='4,0']").value
    assert_no_selector "input[aria-invalid]"
  end

  test "all levels have connected consistent clues and can be completed" do
    visit crossword_url
    { "easy" => 5, "medium" => 7, "hard" => 9 }.each do |level, count|
      find("[data-level='#{level}']").click
      assert_selector "[data-level='#{level}'][aria-pressed='true']"
      assert_selector ".crossword-clue", count: count
      report = page.evaluate_script(<<~JS)
        (() => {
        const game = #{controller_script};
        const reached = new Set([game.words[0]]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const word of game.words) {
            if (!reached.has(word) && [...reached].some((other) =>
              word.positions.some((position) => other.positions.includes(position)))) {
              reached.add(word);
              changed = true;
            }
          }
        }
        return {
          connected: reached.size === game.words.length,
          consistent: game.words.every((word) => word.positions.every((key, index) =>
            game.cells.get(key).answer === word.answer[index])),
          numbered: game.words.every((word) => word.number > 0 && word.clue.length > 0),
          crossings: [...game.cells.values()].filter((cell) => cell.words.length > 1).length
        };
        })()
      JS
      assert report.fetch("connected"), level
      assert report.fetch("consistent"), level
      assert report.fetch("numbered"), level
      assert_operator report.fetch("crossings"), :>, 0

      page.execute_script("#{controller_script}.cells.forEach((cell) => { cell.input.value = cell.answer })")
      click_button "Check my puzzle"
      assert_text "You did it! Every word is correct."
    end
  end

  test "hard crossword remains usable on a narrow screen" do
    page.current_window.resize_to(320, 900)
    visit crossword_url
    click_button "Hard"
    assert_selector ".crossword-clue", count: 9
    assert page.evaluate_script("document.documentElement.scrollWidth <= innerWidth")
    find(".crossword-clue", text: "clever ocean mammal").click
    assert_equal "0,2", page.evaluate_script("document.activeElement.dataset.position")
  ensure
    page.current_window.resize_to(1400, 1400)
  end

  private

  def controller_script
    'window.Stimulus.getControllerForElementAndIdentifier(document.querySelector("[data-controller=\'crossword\']"), "crossword")'
  end
end

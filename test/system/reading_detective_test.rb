require "application_system_test_case"

class ReadingDetectiveTest < ApplicationSystemTestCase
  test "chooses answers with directional keys and retries a wrong answer" do
    visit reading_detective_url

    assert_text "The Missing Mittens"
    assert_equal "Grade 1", page.evaluate_script("document.activeElement.textContent.trim()")
    find("button", text: "Grade 1").send_keys(:arrow_down)
    assert_equal "Grade 2", page.evaluate_script("document.activeElement.textContent.trim()")
    find("button", text: "Grade 2").send_keys(:arrow_down)
    assert_equal "AUnder the cat", page.evaluate_script("document.activeElement.textContent.trim()")
    find("button", text: "Under the cat").send_keys(:arrow_down, :enter)
    assert_text "Not quite. Look for the clue and try again."
    assert_text "CASE 1 OF 6"
    click_button "Under the cat"
    assert_text "You found it! The cat is asleep on the mittens."
    assert_equal "Next case →", page.evaluate_script("document.activeElement.textContent.trim()")
    find("button", text: "Next case").send_keys(:enter)
    assert_text "The Little Seed"
    assert_text "CASE 2 OF 6"
  end

  test "both grades complete and replay all cases" do
    visit reading_detective_url

    [ 1, 2 ].each do |grade|
      click_button "Grade #{grade}"
      assert_selector "button[data-grade='#{grade}'][aria-pressed='true']"
      6.times do |index|
        assert_text "CASE #{index + 1} OF 6"
        answer = page.evaluate_script("window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller=reading-detective]'), 'reading-detective').index")
        assert_equal index, answer
        story = page.evaluate_async_script(<<~JS)
          const done = arguments[0];
          import("data/reading_detective_cases").then(({ cases }) => done(cases[#{grade}][#{index}]));
        JS
        click_button story.fetch("choices")[story.fetch("answer")]
        assert_text story.fetch("clue")
        click_button(index == 5 ? "Finish cases" : "Next case")
      end
      assert_text "6 OF 6 CASES CLOSED"
      assert_text "Excellent detective work!"
      click_button "Play again"
      assert_text "CASE 1 OF 6"
      assert_selector "button[data-grade='#{grade}'][aria-pressed='true']"
    end
  end
end
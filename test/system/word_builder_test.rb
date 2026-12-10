require "application_system_test_case"

class WordBuilderTest < ApplicationSystemTestCase
  test "landing page opens the word lab and keyboard and tap controls build a word" do
    visit root_url
    find("a.quest-card", text: "Word Builder").click
    assert_current_path word_builder_path
    assert_selector ".builder-column", count: 3
    assert_selector ".builder-card", count: 9
    uncheck "Move on automatically after 8 seconds"
    set_word("helpful")

    find(".builder-card[data-part='prefix'][data-value='']").send_keys(:enter)
    assert_selector ".builder-slot[data-part='prefix']", text: "No prefix"
    find(".builder-slot[data-part='prefix']").click
    assert_selector ".builder-slot[data-part='prefix']", text: "Drop prefix here"

    choose_answer
    assert_text "You built helpful!"
    assert_selector ".builder-joined", text: "helpful"
    assert_text "-ful means full of."
    assert_text "The root is \"help\"."
    assert_text "1 word built"
    assert_selector ".builder-card:disabled", count: 9
    assert_equal 1, page.evaluate_script("#{controller_script}.completed")

    click_button "Next word"
    assert_text "Word 2 of 100"
    assert_no_selector ".builder-result"
    assert_selector ".builder-card:not(:disabled)", count: 9
    click_link "Choose a quest"
    assert_current_path root_path
  end

  test "incorrect builds and valid words that do not match the clue allow another try" do
    visit word_builder_url
    uncheck "Move on automatically after 8 seconds"
    set_word("unhelpful")
    page.execute_script(<<~JS)
      const game = #{controller_script};
      const bank = game.cardsTargets.find((bank) => bank.dataset.part === "prefix");
      const alternative = [...bank.children].find((card) => card.dataset.value !== "un");
      alternative.dataset.value = "";
      alternative.textContent = "No prefix";
    JS
    find(".builder-card[data-part='prefix'][data-value='']").click
    find(".builder-card[data-part='root'][data-value='help']").click
    find(".builder-card[data-part='suffix'][data-value='ful']").click
    assert_text '"helpful" is a word!'
    assert_text "Try different parts to match this mission's clue."
    assert_text "0 words built"

    wrong_root = find(".builder-card[data-part='root']:not([data-value='help'])", match: :first)
    wrong_root.click
    assert_text "doesn't match this clue yet"
    assert_no_selector ".builder-result"
    assert_no_button "Next word"

    find(".builder-card[data-part='prefix'][data-value='un']").click
    find(".builder-card[data-part='root'][data-value='help']").click
    assert_text "You built unhelpful!"
    assert_text "Not helpful; not making a job easier."
    assert_text "1 word built"
  end

  test "dragging places cards only in matching slots" do
    visit word_builder_url
    uncheck "Move on automatically after 8 seconds"
    set_word("unhelpful")

    find(".builder-card[data-part='prefix'][data-value='un']").drag_to(find(".builder-slot[data-part='prefix']"))
    assert_selector ".builder-slot[data-part='prefix']", text: "un-"
    page.execute_script(<<~JS)
      const transfer = new DataTransfer();
      transfer.setData("text/plain", JSON.stringify({part: "prefix", value: "un"}));
      document.querySelector(".builder-slot[data-part='root']").dispatchEvent(new DragEvent("drop", {bubbles: true, dataTransfer: transfer}));
    JS
    assert_text "Match the card to its column"
    assert_selector ".builder-slot[data-part='root']", text: "Drop root here"

    find(".builder-card[data-part='root'][data-value='help']").drag_to(find(".builder-slot[data-part='root']"))
    find(".builder-card[data-part='suffix'][data-value='ful']").drag_to(find(".builder-slot[data-part='suffix']"))
    assert_text "You built unhelpful!"
    assert_selector ".builder-joined", text: "unhelpful"
  end

  test "all 100 words have valid parts and explanations and are built once before replay" do
    visit word_builder_url
    uncheck "Move on automatically after 8 seconds"
    report = page.evaluate_async_script(<<~JS)
      const done = arguments[0];
      import("data/word_builder_words").then(async ({default: words, PREFIXES, SUFFIXES}) => {
        const game = #{controller_script};
        const built = [];
        for (let index = 0; index < words.length; index += 1) {
          for (const part of ["prefix", "root", "suffix"]) {
            const bank = game.cardsTargets.find((bank) => bank.dataset.part === part);
            [...bank.children].find((card) => card.dataset.value === game.answer[part]).click();
          }
          built.push({
            word: game.answer.word,
            joined: game.joinedTarget.textContent,
            explained: game.explanationTarget.textContent.includes(game.answer.meaning),
            solved: game.solved
          });
          game.nextWord();
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
        done({words, built, prefixes: Object.keys(PREFIXES), suffixes: Object.keys(SUFFIXES)});
      }).catch((error) => done({error: error.message}));
    JS

    assert_nil report["error"]
    words = report.fetch("words")
    assert_equal 100, words.length
    assert_equal 100, words.map { |word| word.fetch("word") }.uniq.length
    words.each do |word|
      assert_equal word.fetch("word"), word.values_at("prefix", "root", "suffix").join
      assert_includes report.fetch("prefixes"), word.fetch("prefix")
      assert_includes report.fetch("suffixes"), word.fetch("suffix")
      assert_match(/\A[a-z]+\z/, word.fetch("root"))
      assert word.fetch("meaning").present?
    end
    assert_equal 100, report.fetch("built").map { |word| word.fetch("word") }.uniq.length
    report.fetch("built").each do |word|
      assert word.fetch("solved")
      assert word.fetch("explained")
      assert_equal word.fetch("word"), word.fetch("joined")
    end
    assert_text "Word lab complete!"
    assert_text "You discovered all 100 words."
    assert_selector "progress[value='100']"
    previous_word = page.evaluate_script("#{controller_script}.answer.word")
    click_button "Build again"
    assert_text "Word 1 of 100"
    assert_text "0 words built"
    assert_not_equal previous_word, page.evaluate_script("#{controller_script}.answer.word")
  end

  test "success automatically advances and the reading option cancels the next advance" do
    visit word_builder_url
    set_word("replayed")
    choose_answer
    assert_text "You built replayed!"
    assert_text "Word 2 of 100", wait: 12
    assert_text "1 word built"
    assert_no_selector ".builder-result"

    choose_answer
    uncheck "Move on automatically after 8 seconds"
    page.execute_script(<<~JS)
      const game = #{controller_script};
      window.builderTimerFired = false;
      const previousNext = game.nextWord.bind(game);
      game.nextWord = () => { window.builderTimerFired = true; previousNext(); };
    JS
    sleep 8.2
    assert_equal false, page.evaluate_script("window.builderTimerFired")
    assert_text "Word 2 of 100"
    assert_button "Next word"
  end

  test "phone layout keeps all three columns usable without horizontal overflow" do
    visit word_builder_url
    page.current_window.resize_to(375, 900)
    assert_selector ".builder-card", count: 9
    assert page.evaluate_script("document.documentElement.scrollWidth <= window.innerWidth")
    assert page.evaluate_script(<<~JS)
      [...document.querySelectorAll(".builder-card, .builder-slot")].every((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.width >= 44 && bounds.height >= 44;
      })
    JS
    uncheck "Move on automatically after 8 seconds"
    choose_answer
    assert_text "Word power unlocked!"
    assert page.evaluate_script("document.documentElement.scrollWidth <= window.innerWidth")
  ensure
    page.current_window.resize_to(1400, 1400)
  end

  private

  def controller_script
    'window.Stimulus.getControllerForElementAndIdentifier(document.querySelector("[data-controller=\'word-builder\']"), "word-builder")'
  end

  def set_word(word)
    assert_selector ".builder-card", count: 9
    page.execute_script(<<~JS, word)
      const word = arguments[0];
      const game = #{controller_script};
      game.deck = [game.deck.find((entry) => entry.word === word), ...game.deck.filter((entry) => entry.word !== word)];
      game.completed = 0;
      game.loadWord();
    JS
  end

  def choose_answer
    answer = page.evaluate_script("#{controller_script}.answer")
    %w[prefix root suffix].each do |part|
      find(".builder-card[data-part='#{part}'][data-value='#{answer.fetch(part)}']").click
    end
  end
end

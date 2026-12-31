require "application_system_test_case"

class ReadAloudTest < ApplicationSystemTestCase
  Capybara.enable_aria_label = true

  test "new rounds shuffle a copy without changing the lesson bank" do
    visit read_aloud_url
    result = page.evaluate_script(<<~JS)
      (() => {
        const controller = #{controller_script};
        const source = controller.lesson.entries.map((entry) => entry.text);
        const originalRandom = Math.random;
        try {
          Math.random = () => 0;
          controller.restart();
          const first = controller.words.map((entry) => entry.text);
          Math.random = () => 0.999999;
          controller.restart();
          const second = controller.words.map((entry) => entry.text);
          return { source, first, second, after: controller.lesson.entries.map((entry) => entry.text) };
        } finally {
          Math.random = originalRandom;
        }
      })()
    JS
    assert_equal result.fetch("source"), result.fetch("after")
    assert_equal result.fetch("source").sort, result.fetch("first").sort
    assert_equal result.fetch("source").sort, result.fetch("second").sort
    refute_equal result.fetch("first"), result.fetch("second")
    refute_equal result.fetch("first").first, result.fetch("second").first
  end

  test "each reading level reshuffles on selection and replay but not on activity changes" do
    visit read_aloud_url
    report = page.evaluate_script(<<~JS)
      (() => {
        const controller = #{controller_script};
        const originalRandom = Math.random;
        try {
          return controller.levelTargets.map((button) => {
            Math.random = () => 0;
            controller.chooseLevel({ currentTarget: button });
            const first = controller.words.map((entry) => entry.text);
            const source = controller.lesson.entries.map((entry) => entry.text);
            controller.chooseMode({ currentTarget: { dataset: { mode: 'read' } } });
            const afterMode = controller.words.map((entry) => entry.text);
            Math.random = () => 0.999999;
            controller.restart();
            const replay = controller.words.map((entry) => entry.text);
            return { level: button.dataset.level, first, source, afterMode, replay, displayed: controller.currentWord };
          });
        } finally {
          Math.random = originalRandom;
        }
      })()
    JS
    assert_equal 8, report.length
    report.each do |round|
      level = round.fetch("level")
      assert_equal round.fetch("source").sort, round.fetch("first").sort, level
      assert_equal round.fetch("source").sort, round.fetch("replay").sort, level
      assert_equal round.fetch("first"), round.fetch("afterMode"), level
      assert_equal round.fetch("first").uniq.length, round.fetch("first").length, level
      refute_equal round.fetch("first").first, round.fetch("replay").first, level
      assert_equal round.fetch("replay").first, round.fetch("displayed"), level
    end
  end

  test "users can reach read aloud from the home page and game menus" do
    visit root_url
    find("a.quest-card", text: "Read Aloud").click
    assert_text "WORD 1 OF 44"
    click_link "Choose a quest"
    assert_current_path root_path

    [ word_quest_url, math_quest_url ].each do |url|
      visit url
      find("nav a[aria-label='Read Aloud']").click
      assert_current_path read_aloud_path
      assert_text "WORD 1 OF 44"
    end
  end

  test "TV view keeps main controls compact and supports directional navigation" do
    visit_ordered_read_aloud
    click_link "TV view"
    assert_current_path read_aloud_path(tv: 1)
    assert_text "WORD 1 OF 44"
    assert_no_button "Beginning words"
    assert_no_button "Say it"
    assert_button "I practiced reading"
    assert_equal "Connect phone", page.evaluate_script("document.activeElement.textContent.trim()")
    find("summary", text: "Connect phone").send_keys(:arrow_right)
    assert_equal "Reading settings", page.evaluate_script("document.activeElement.textContent.trim()")
    find("summary", text: "Reading settings").send_keys(:enter)
    assert_button "Beginning words"
    click_button "Word families"
    assert_text "WORD 1 OF 36"
    assert_no_button "Beginning words"
    assert_equal "Reading settings", page.evaluate_script("document.activeElement.textContent.trim()")
    find("summary", text: "Reading settings").click
    click_button "Build from sounds"
    assert_button "Check my word", disabled: true
    assert_selector "[data-read-aloud-target='tiles'] button", minimum: 3
    click_link "Full view"
    assert_current_path read_aloud_path
    assert_button "Beginning words"
  end

  test "beginning words are first and each level has its word bank" do
    visit_ordered_read_aloud

    assert_text "WORD 1 OF 44"
    assert_text "bed"
    fill_in "read-aloud-typed-input", with: "bed"
    click_button "Check"
    assert_text "Yes! bed is right."
    assert_text "WORD 2 OF 44", wait: 3

    click_button "Easy words"
    assert_text "WORD 1 OF 70"
    click_button "Medium words"
    assert_text "WORD 1 OF 70"
  end

  test "pictures are optional and hidden again for new readings and activities" do
    visit_ordered_read_aloud
    assert_no_selector "#read-aloud-picture"
    assert_selector "[data-read-aloud-target='pictureButton'][aria-expanded='false']", text: "Show picture"
    click_button "Show picture"
    assert_selector "#read-aloud-picture", text: "🛏️"
    assert_selector "[data-read-aloud-target='pictureButton'][aria-expanded='true']", text: "Hide picture"
    click_button "Hide picture"
    assert_no_selector "#read-aloud-picture"
    click_button "Show picture"
    fill_in "read-aloud-typed-input", with: "bed"
    click_button "Check", exact: true
    assert_text "WORD 2 OF 44", wait: 3
    assert_no_selector "#read-aloud-picture"
    click_button "Show picture"
    assert_selector "#read-aloud-picture", text: "🐞"
    click_button "Build from sounds"
    assert_no_selector "#read-aloud-picture"
    click_button "Show picture"
    assert_selector "#read-aloud-picture", text: "🐞"
    assert_button "A little hint", disabled: false
    assert_text "1 practiced"
    click_button "Word families"
    assert_no_selector "#read-aloud-picture"
    click_button "Read together"
    click_button "Show picture"
    click_button "Practice hat"
    assert_no_selector "#read-aloud-picture"
    click_button "Show picture"
    page.execute_script("#{controller_script}.restart()")
    assert_no_selector "#read-aloud-picture"
    click_button "Phrases & sentences"
    assert_no_selector "#read-aloud-picture"
    click_button "Show picture"
    assert_selector "#read-aloud-picture", text: "🎩"
  end

  test "curated lessons have complete explicit sound groups and progressive banks" do
    visit_ordered_read_aloud
    lessons = page.evaluate_async_script(<<~JS)
      const done = arguments[0];
      import("data/read_aloud_lessons").then(({ LESSONS, SOUNDS }) => {
        done(Object.fromEntries(Object.entries(LESSONS).map(([id, lesson]) => [
          id, {
            count: lesson.entries.length,
            unique: new Set(lesson.entries.map((entry) => entry.text)).size,
            phonics: lesson.phonics,
            valid: lesson.entries.every((entry) =>
              entry.text && entry.emoji && entry.clue &&
              (id !== "beginner" || /^[a-z]{3}$/.test(entry.text)) &&
              (id !== "easy" || /^[a-z]{6}$/.test(entry.text)) &&
              (id !== "medium" || /^[a-z]{7,8}$/.test(entry.text)) &&
              entry.units.map((unit) => unit.letters).join(id === "sentences" ? " " : "") === entry.text &&
              entry.units.every((unit) => !lesson.phonics || unit.sound === null || SOUNDS[unit.sound]) &&
              (!lesson.phonics || entry.units.filter((unit) => unit.sound === null).every((unit, index, silent) =>
                silent.length === 1 && unit.letters === "e" && id === "silent_e"
              )) &&
              (!entry.family || entry.text.endsWith(entry.family))
            )
          }
        ])));
      }).catch((error) => done({ error: error.message }));
    JS
    expected = { "beginner" => 44, "families" => 36, "blends" => 32, "digraphs" => 32, "silent_e" => 32, "sentences" => 30, "easy" => 70, "medium" => 70 }
    assert_equal expected.keys.sort, lessons.keys.sort
    expected.each do |id, count|
      assert_equal count, lessons.fetch(id).fetch("count"), id
      assert_equal count, lessons.fetch(id).fetch("unique"), id
      assert lessons.fetch(id).fetch("valid"), id
    end
  end

  test "all readings can be completed and shared vocabulary stays unchanged" do
    visit_ordered_read_aloud
    stub_speech
    results = page.evaluate_script(<<~JS)
      (() => {
        const controller = #{controller_script};
        const results = [];
        for (const level of ["beginner", "families", "blends", "digraphs", "silent_e", "sentences", "easy", "medium"]) {
          controller.level = level;
          controller.roundWords = controller.shuffleEntries(controller.lesson.entries);
          controller.hintedWords = new Set();
          controller.mode = controller.lesson.phonics ? "build" : "read";
          for (let index = 0; index < controller.words.length; index++) {
            controller.index = index;
            controller.showWord();
            controller.soundOut();
            const speech = window.readingSpeech.queue.map((utterance) => utterance.text);
            if (controller.lesson.phonics) {
              controller.hintBuilt();
              for (const unit of controller.currentEntry.units.slice(controller.selectedTiles.length)) {
                const tile = controller.bank.findIndex((letters, index) =>
                  letters === unit.letters && !controller.selectedTiles.includes(index));
                controller.selectedTiles.push(tile);
              }
              controller.renderBuilder();
              controller.checkBuilt();
            } else {
              controller.typedTarget.value = controller.currentWord;
              controller.checkTyped({ preventDefault() {} });
            }
            results.push({
              level, text: controller.currentWord, completed: controller.resolved,
              blend: speech[speech.length - 1]
            });
          }
        }
        controller.clearTimers();
        return results;
      })()
    JS
    assert_equal 346, results.length
    counts = { "beginner" => 44, "families" => 36, "blends" => 32, "digraphs" => 32, "silent_e" => 32, "sentences" => 30, "easy" => 70, "medium" => 70 }
    results.group_by { |result| result.fetch("level") }.each do |level, entries|
      assert_equal counts.fetch(level), entries.length
      entries.each do |entry|
        assert entry.fetch("completed"), entry.fetch("text")
        assert_equal entry.fetch("text"), entry.fetch("blend")
      end
    end
    shared_counts = page.evaluate_async_script(<<~JS)
      const done = arguments[0];
      import("data/new_dolch_words").then(({default: banks}) =>
        done(Object.fromEntries(Object.entries(banks).map(([level, entries]) => [level, entries.length])))
      ).catch((error) => done({error: error.message}));
    JS
    assert_equal({ "beginner" => 24, "easy" => 40, "medium" => 40 }, shared_counts)
  end

  test "word families highlight the changing letter and keep their ending" do
    visit_ordered_read_aloud
    click_button "Word families"
    assert_text "WORD 1 OF 36"
    assert_selector "[data-read-aloud-target='word'] .is-changing", text: "c"
    assert_selector ".read-aloud-family-word", count: 4
    click_button "Practice mat"
    assert_selector "[data-read-aloud-target='word']", text: "mat", exact_text: true
    assert_selector "[data-read-aloud-target='word'] .is-changing", text: "m"
    assert_selector ".read-aloud-family-word[aria-pressed='true']", text: "mat"
    click_button "I practiced reading"
    assert_text "1 practiced"
    assert_text "WORD 4 OF 36", wait: 3
  end

  test "building supports wrong guesses tile returns digraphs and silent e" do
    visit_ordered_read_aloud
    click_button "Build from sounds"
    assert_no_selector "[data-read-aloud-target='word']"
    assert_selector "[data-read-aloud-target='slots'] button", count: 3
    assert_button "Check my word", disabled: true
    %w[a b d].each { |letters| click_button "Add #{letters}", exact: true }
    click_button "Check my word"
    assert_text "Keep trying!"
    assert_text "WORD 1 OF 44"
    click_button "Return a from group 1"
    assert_button "Add a", disabled: false
    click_button "A little hint"
    assert_button "Return b from group 1"
    assert_button "Return e from group 2"
    assert_button "Add b", disabled: true
    click_button "Add d", exact: true
    click_button "Check my word"
    assert_text "Yes! bed is right."
    assert_text "WORD 2 OF 44", wait: 3

    click_button "Two-letter sounds"
    assert_selector "[data-read-aloud-target='slots'] button", count: 3
    assert_button "Add sh"
    %w[sh i p].each { |letters| click_button "Add #{letters}", exact: true }
    click_button "Check my word"
    assert_text "Yes! ship is right."

    click_button "Silent e"
    assert_selector "[data-read-aloud-target='slots'] button", count: 4
    %w[c a p e].each { |letters| click_button "Add #{letters}", exact: true }
    click_button "Check my word"
    assert_text "Yes! cape is right."
  end

  test "repeated letter tiles are distinct and hints never reuse a tile" do
    visit_ordered_read_aloud
    page.execute_script(<<~JS)
      const controller = #{controller_script};
      controller.words[0] = {
        text: "pep", emoji: "🌟", clue: "Energy!",
        units: [{letters: "p", sound: "p"}, {letters: "e", sound: "e"}, {letters: "p", sound: "p"}]
      };
    JS
    click_button "Build from sounds"
    assert_selector "[data-read-aloud-target='tiles'] button[aria-label='Add p']", count: 2
    first("[data-read-aloud-target='tiles'] button[aria-label='Add p']").click
    click_button "Add e", exact: true
    click_button "Add a", exact: true
    click_button "A little hint"
    assert_selector "[data-read-aloud-target='slots'] button", text: "p", count: 2
    assert_selector "[data-read-aloud-target='tiles'] button[aria-label='Add p']:disabled", count: 2
    assert_equal 3, page.evaluate_script("(new Set(#{controller_script}.selectedTiles)).size")
    click_button "Check my word"
    assert_text "Yes! pep is right."
  end

  test "guided audio highlights digraphs and silent e without speaking the final e" do
    visit_ordered_read_aloud
    stub_speech
    click_button "Two-letter sounds"
    click_button "Hear & blend"
    assert_equal [ "shh", "ih", "puh", "ship" ], speech_texts
    page.execute_script("window.readingSpeech.queue[0].onstart()")
    assert_selector "[data-read-aloud-target='word'] [data-unit='0'].is-speaking", text: "sh"
    assert_selector "[data-read-aloud-target='word'] .is-speaking", count: 1
    page.execute_script("window.readingSpeech.queue[0].onend()")
    assert_no_selector ".is-speaking"

    click_button "Silent e"
    click_button "Hear & blend"
    assert_equal [ "kuh", "ay", "puh", "cape" ], speech_texts
    assert_text "cap → cape"
    page.execute_script("window.readingSpeech.queue[1].onstart()")
    assert_selector "[data-read-aloud-target='word'] [data-unit='1'].is-speaking"
    assert_selector "[data-read-aloud-target='word'] [data-unit='3'].is-speaking.is-silent"
    page.execute_script("window.readingSpeech.queue[3].onstart()")
    assert_text "Blend the sounds into the word"
    page.execute_script("window.readingSpeech.queue[3].onend()")
    assert_text "Your turn to read!"
    assert_no_selector ".is-speaking"
  end

  test "changing activities cancels playback and pending advancement" do
    visit_ordered_read_aloud
    stub_speech
    click_button "Hear & blend"
    page.execute_script("window.oldSpeech = window.readingSpeech.queue[0]")
    click_button "Blends"
    page.execute_script("window.oldSpeech.onstart()")
    assert_no_selector ".is-speaking"
    assert_text "WORD 1 OF 32"
    click_button "I practiced reading"
    click_button "Build from sounds"
    assert_text "WORD 1 OF 32"
    assert_selector "[data-read-aloud-target='slots'] button", count: 4
    # Wait beyond the old advancement delay to prove it was canceled.
    page.evaluate_async_script("const done = arguments[0]; setTimeout(() => done(true), 1600)")
    assert_text "WORD 1 OF 32"
    assert_equal [], speech_texts
  end

  test "reconnecting resets the selected controls and ignores old speech callbacks" do
    visit_ordered_read_aloud
    stub_speech
    click_button "Silent e"
    click_button "Hear & blend"
    page.execute_script(<<~JS)
      window.oldSpeech = window.readingSpeech.queue[1];
      const controller = #{controller_script};
      controller.disconnect();
      controller.connect();
    JS
    assert_selector "[data-level='beginner'][aria-pressed='true']"
    assert_selector "[data-mode='read'][aria-pressed='true']"
    assert_text "WORD 1 OF 44"
    click_button "Hear & blend"
    page.execute_script("window.oldSpeech.onstart()")
    assert_no_selector ".is-speaking"
    page.execute_script("window.readingSpeech.queue[0].onstart()")
    assert_selector "[data-read-aloud-target='word'] .is-speaking", text: "b"
  end

  test "repeated building misses offer a sound hint without losing practice" do
    visit_ordered_read_aloud
    stub_speech
    click_button "Build from sounds"
    %w[a b d].each { |letters| find_button("Add #{letters}", exact: true).send_keys(:enter) }
    click_button "Check my word"
    click_button "Check my word"
    assert_text "Try b in group 1."
    assert_button "A little hint", disabled: true
    assert_button "Return b from group 1"
    assert_text "WORD 1 OF 44"
    assert_text "0 practiced"
    assert_equal [ "buh", "eh", "duh", "bed" ], speech_texts
    page.execute_script("window.readingSpeech.queue[0].onstart()")
    assert_selector "[data-read-aloud-target='slots'] [data-unit='0'].is-speaking"
    click_button "Add e", exact: true
    assert_selector "[data-read-aloud-target='slots'] [data-unit='0'].is-speaking"
  end

  test "one building hint is shared with automatic hints and survives activity switching" do
    visit_ordered_read_aloud
    stub_speech
    click_button "Build from sounds"
    click_button "A little hint"
    assert_button "A little hint", disabled: true
    click_button "Add a", exact: true
    click_button "Add d", exact: true
    click_button "Check my word"
    click_button "Check my word"
    assert_text "You've used your one hint"
    assert_button "Return a from group 2"
    before = page.evaluate_script("#{controller_script}.selectedTiles")
    page.execute_script("#{controller_script}.hintBuilt()")
    assert_equal before, page.evaluate_script("#{controller_script}.selectedTiles")
    click_button "Read together"
    click_button "Build from sounds"
    assert_button "A little hint", disabled: true
    %w[b e d].each { |letters| click_button "Add #{letters}", exact: true }
    click_button "Check my word"
    assert_text "WORD 2 OF 44", wait: 3
    assert_button "A little hint", disabled: false

    click_button "Word families"
    click_button "A little hint"
    click_button "Read together"
    click_button "Practice hat"
    click_button "Practice cat"
    click_button "Build from sounds"
    assert_button "A little hint", disabled: true
    page.execute_script("#{controller_script}.restart()")
    assert_button "A little hint", disabled: false
  end

  test "phrases and sentences read word by word and preserve word boundaries" do
    visit_ordered_read_aloud
    stub_speech
    click_button "Phrases & sentences"
    assert_text "READING 1 OF 30"
    assert_button "Build from sounds", disabled: true
    assert_selector "[data-read-aloud-target='word']", text: "a red hat", exact_text: true
    click_button "Hear & blend"
    assert_equal [ "a", "red", "hat", "a red hat" ], speech_texts
    page.execute_script("window.readingSpeech.queue[1].onstart()")
    assert_selector "[data-read-aloud-target='word'] .is-speaking", text: "red"
    fill_in "read-aloud-typed-input", with: "aredhat"
    click_button "Check", exact: true
    assert_text "Keep trying!"
    assert_text "READING 1 OF 30"
    fill_in "read-aloud-typed-input", with: " A   RED HAT! "
    click_button "Check", exact: true
    assert_text "Yes! a red hat is right."
    assert_text "READING 2 OF 30", wait: 3
    click_button "Easy words"
    click_button "Hear & blend"
    assert_equal [ "animal", "animal" ], speech_texts
    assert_selector "[data-read-aloud-target='letters'] button", count: 1
  end

  test "microphone mismatches encourage practice without marking an answer wrong" do
    visit_ordered_read_aloud
    page.execute_script(<<~JS)
      const controller = #{controller_script};
      controller.RecognitionClass = class {
        start() { window.readingRecognition = this; this.onstart(); }
        abort() {}
      };
      controller.micTarget.disabled = false;
    JS
    click_button "Say it"
    assert_selector "[data-read-aloud-target='listeningStatus'][data-state='listening']", text: "Listening now. Read the word aloud."
    page.execute_script("window.readingRecognition.onresult({results: [[{transcript: 'bad'}]]})")
    assert_selector "[data-read-aloud-target='listeningStatus'][data-state='received']"
    assert_text "The microphone may have heard differently."
    assert_text "WORD 1 OF 44"
    assert_text "0 practiced"
    assert_no_selector ".is-shake"
    click_button "I practiced reading"
    click_button "I practiced reading"
    assert_text "WORD 2 OF 44", wait: 3
    assert_text "1 practiced"
    click_button "Say it"
    page.execute_script("window.readingRecognition.onresult({results: [[{transcript: 'BUG!'}]]})")
    assert_text "Yes! bug is right."
    assert_text "WORD 3 OF 44", wait: 3
  end

  test "microphone check shows input activity and stops its stream" do
    visit_ordered_read_aloud
    page.execute_script(<<~JS)
      const controller = #{controller_script};
      const track = { label: "USB headset microphone", stop() { window.micTrackStopped = true; } };
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: { getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }) }
      });
      window.AudioContext = class {
        constructor() { this.state = "running"; }
        createAnalyser() {
          return { fftSize: 32, getByteTimeDomainData(samples) { samples.fill(128); samples[0] = 255; } };
        }
        createMediaStreamSource() { return { connect() {} }; }
        close() { this.state = "closed"; return Promise.resolve(); }
      };
      window.requestAnimationFrame = (callback) => { window.micCheckFrameCallback = callback; return 1; };
      window.cancelAnimationFrame = () => {};
      controller.micCheckButtonTarget.disabled = false;
    JS

    find("summary", text: "Check microphone").click
    click_button "Start microphone check"
    assert_text "USB headset microphone"
    page.execute_script("#{controller_script}.sampleMicrophone()")
    assert_text "Sound detected. The microphone is picking up audio."
    assert_operator page.evaluate_script("document.querySelector('#read-aloud-mic-level').value"), :>, 0
    click_button "Stop microphone check"
    assert_text "Microphone check stopped."
    assert page.evaluate_script("window.micTrackStopped")
  end

  test "speech errors are visible and practice remains possible without audio" do
    visit_ordered_read_aloud
    stub_speech
    click_button "Hear & blend"
    page.execute_script("window.readingSpeech.queue[0].onerror({error: 'synthesis-unavailable'})")
    assert_text "Audio couldn't play."
    assert_no_selector ".is-speaking"

    page.execute_script(<<~JS)
      const controller = #{controller_script};
      controller.RecognitionClass = class {
        start() { throw new Error("Microphone unavailable"); }
        abort() {}
      };
      controller.micTarget.disabled = false;
    JS
    click_button "Say it"
    assert_text "The microphone couldn't start."
    page.execute_script(<<~JS)
      const controller = #{controller_script};
      controller.disconnect();
      Object.defineProperty(window, "SpeechSynthesisUtterance", {configurable: true, value: undefined});
      Object.defineProperty(window, "speechSynthesis", {configurable: true, value: undefined});
      controller.connect();
    JS
    assert_text "Audio is not available in this browser."
    assert_button "Hear the reading", disabled: true
    assert_button "Hear & blend", disabled: true
    click_button "Build from sounds"
    %w[b e d].each { |letters| click_button "Add #{letters}", exact: true }
    click_button "Check my word"
    assert_text "Yes! bed is right."
  end

  test "finishing and restarting preserve the activity and mobile controls fit" do
    visit_ordered_read_aloud
    page.current_window.resize_to(375, 812)
    click_button "Silent e"
    click_button "Build from sounds"
    page.execute_script(<<~JS)
      const controller = #{controller_script};
      controller.index = controller.words.length - 1;
      controller.showWord();
    JS
    %w[t u b e].each { |letters| click_button "Add #{letters}", exact: true }
    click_button "Check my word"
    assert_text "ALL 32 READINGS PRACTICED", wait: 3
    click_button "Read them again"
    assert_text "WORD 1 OF 32"
    assert_selector "[data-mode='build'][aria-pressed='true']"
    assert_text "0 practiced"
    assert page.evaluate_script("document.documentElement.scrollWidth <= window.innerWidth")
    click_button "Phrases & sentences"
    assert_selector "[data-mode='read'][aria-pressed='true']"
    assert_no_selector "[data-read-aloud-target='builder']"
    assert page.evaluate_script("document.documentElement.scrollWidth <= window.innerWidth")
  ensure
    page.current_window.resize_to(1400, 1400)
  end

  test "phone pairing ignores old results and stays out of word building" do
    visit_ordered_read_aloud
    find("summary", text: "Use a phone as the microphone").click
    assert_selector ".reading-pairing-qr svg"
    assert_in_delta 340, page.evaluate_script("document.querySelector('.reading-pairing-qr svg').getBoundingClientRect().width"), 1
    assert_operator page.evaluate_script("(() => { const svg = document.querySelector('.reading-pairing-qr svg'); return svg.getBBox().width * svg.getScreenCTM().a })()"), :>=, 280
    page.execute_script(<<~JS)
      const reader = #{controller_script};
      reader.companionResult(reader.companionRevision - 1, false);
    JS
    assert_text "WORD 1 OF 44"
    click_button "Build from sounds"
    assert_nil page.evaluate_script("#{controller_script}.companionState()")
    page.execute_script("#{controller_script}.companionResult(#{controller_script}.companionRevision, true)")
    assert_text "0 practiced"
    click_button "Read together"
    page.execute_script("#{controller_script}.companionResult(#{controller_script}.companionRevision, true)")
    assert_text "Well done practicing your reading!"
    assert_text "WORD 2 OF 44", wait: 3
  end

  test "phone matches speech without sending a transcript and supports manual confirmation" do
    visit read_aloud_phone_url
    assert_text "Scan the code on the TV to connect."
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      window.phoneMessages = [];
      phone.connected = true;
      phone.subscription = { perform(action, message) { window.phoneMessages.push(message); } };
      phone.RecognitionClass = class {
        start() { window.phoneRecognition = this; this.onstart(); }
        abort() {}
      };
      phone.receive({ event: 'word', text: 'bed', revision: 1 });
    JS
    click_button "Start listening"
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.receive({ event: 'word', text: 'bed', revision: 1 });
    JS
    assert_equal true, page.evaluate_script("window.phoneRecognition === window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller=reading-phone]'), 'reading-phone').recognition")
    assert_equal 10, page.evaluate_script("window.phoneRecognition.maxAlternatives")
    page.execute_script("window.phoneRecognition.onspeechstart()")
    assert_text "Speech detected. Keep reading."
    page.execute_script("window.phoneRecognition.onresult({ results: [[{ transcript: 'bad' }]] })")
    assert_text "I heard “bad”"
    assert_empty page.evaluate_script("window.phoneMessages")
    click_button "Start listening"
    page.execute_script("window.phoneRecognition.onerror({ error: 'no-speech' })")
    assert_text "No speech was detected"
    click_button "Start listening"
    page.execute_script("window.phoneRecognition.onresult({ results: [[{ transcript: 'bad' }, { transcript: 'bed' }]] })")
    assert_text "Matched! Waiting for the TV"
    assert_equal [ { "event" => "matched", "revision" => 1 } ], page.evaluate_script("window.phoneMessages")
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.RecognitionClass = null;
      phone.receive({ event: 'word', text: 'bug', revision: 2 });
    JS
    assert_button "Start listening", disabled: true
    click_button "I read it"
    assert_equal({ "event" => "practiced", "revision" => 2 }, page.evaluate_script("window.phoneMessages.at(-1)"))
  end

  test "phone distinguishes recognition failures and ignores a previous word's result" do
    visit read_aloud_phone_url
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      window.phoneMessages = [];
      phone.connected = true;
      phone.subscription = { perform(action, message) { window.phoneMessages.push(message); } };
      phone.RecognitionClass = class {
        start() { window.phoneRecognition = this; this.onstart(); }
        abort() {}
      };
      phone.receive({ event: 'word', text: 'bed', revision: 1 });
    JS
    click_button "Start listening"
    page.execute_script("window.phoneRecognition.onerror({ error: 'network' })")
    assert_text "Check the phone's internet connection"
    click_button "Start listening"
    page.execute_script("window.phoneRecognition.onerror({ error: 'not-allowed' })")
    assert_text "Microphone access is blocked"
    click_button "Start listening"
    page.execute_script(<<~JS)
      const oldResult = window.phoneRecognition.onresult;
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.receive({ event: 'word', text: 'bug', revision: 2 });
      oldResult({ results: [[{ transcript: 'bed' }]] });
    JS
    assert_text "bug"
    assert_empty page.evaluate_script("window.phoneMessages")
  end

  test "phone can opt in to listening again for the next word" do
    visit read_aloud_phone_url
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      window.phoneMessages = [];
      window.listeningStarts = 0;
      phone.connected = true;
      phone.subscription = { perform(action, message) { window.phoneMessages.push(message); } };
      phone.RecognitionClass = class {
        start() { window.listeningStarts++; window.phoneRecognition = this; this.onstart(); }
        abort() {}
      };
      phone.receive({ event: 'word', text: 'bed', revision: 1 });
    JS
    check "Keep listening for the next word"
    assert_equal 0, page.evaluate_script("window.listeningStarts")
    click_button "I read it"
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.receive({ event: 'word', text: 'bug', revision: 2 });
    JS
    assert_equal 0, page.evaluate_script("window.listeningStarts")
    click_button "Start listening"
    assert_button "Stop listening"
    page.execute_script("window.phoneRecognition.onresult({ results: [[{ transcript: 'bug' }]] })")
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.receive({ event: 'unavailable', awaitingNext: true });
      window.phoneRecognition.onspeechstart();
      window.phoneRecognition.onresult({ resultIndex: 1, results: [[{ transcript: 'bug' }], [{ transcript: 'bus' }]] });
      phone.receive({ event: 'word', text: 'bus', revision: 3 });
    JS
    assert_equal 1, page.evaluate_script("window.listeningStarts")
    assert_button "Stop listening"
    page.execute_script("window.phoneRecognition.onresult({ resultIndex: 1, results: [[{ transcript: 'bug' }], [{ transcript: 'bus' }]] })")
    assert_equal 2, page.evaluate_script("window.phoneMessages.length")
    page.execute_script("window.phoneRecognition.onresult({ resultIndex: 2, results: [[{ transcript: 'bug' }], [{ transcript: 'bus' }], [{ transcript: 'bus' }]] })")
    assert_equal({ "event" => "matched", "revision" => 3 }, page.evaluate_script("window.phoneMessages.at(-1)"))
    uncheck "Keep listening for the next word"
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.receive({ event: 'word', text: 'cat', revision: 4 });
    JS
    assert_equal 1, page.evaluate_script("window.listeningStarts")
    assert_button "Start listening"
    check "Keep listening for the next word"
    click_button "Start listening"
    click_button "Stop listening"
    assert_no_checked_field "Keep listening for the next word"
    assert_text "Listening stopped. Start listening when you are ready."
  end

  test "phone handles an ended continuous session and stops after the last word" do
    visit read_aloud_phone_url
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      window.phoneMessages = [];
      window.listeningStarts = 0;
      window.listeningAborts = 0;
      phone.connected = true;
      phone.subscription = { perform(action, message) { window.phoneMessages.push(message); } };
      phone.RecognitionClass = class {
        start() { window.listeningStarts++; window.phoneRecognition = this; this.onstart(); }
        abort() { window.listeningAborts++; }
      };
      phone.receive({ event: 'word', text: 'bed', revision: 1 });
    JS
    check "Keep listening for the next word"
    click_button "Start listening"
    page.execute_script("window.phoneRecognition.onresult({ resultIndex: 0, results: [[{ transcript: 'bed' }]] })")
    assert_button "Stop listening", disabled: false
    page.execute_script("window.phoneRecognition.onend()")
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.receive({ event: 'unavailable', awaitingNext: true });
      phone.receive({ event: 'word', text: 'bug', revision: 2 });
    JS
    assert_equal 2, page.evaluate_script("window.listeningStarts")
    page.execute_script("window.phoneRecognition.onresult({ resultIndex: 0, results: [[{ transcript: 'bug' }]] })")
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      phone.receive({ event: 'unavailable', awaitingNext: false });
    JS
    assert_equal 1, page.evaluate_script("window.listeningAborts")
    assert_button "Start listening", disabled: true
    assert_text "Waiting for the next reading on the TV."
  end

  test "phone stops the microphone when the TV does not send the next word" do
    visit read_aloud_phone_url
    page.execute_script(<<~JS)
      const phone = window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller="reading-phone"]'), 'reading-phone');
      window.listeningAborts = 0;
      phone.connected = true;
      phone.subscription = { perform() {} };
      phone.RecognitionClass = class {
        start() { window.phoneRecognition = this; this.onstart(); }
        abort() { window.listeningAborts++; }
      };
      phone.receive({ event: 'word', text: 'bed', revision: 1 });
    JS
    check "Keep listening for the next word"
    click_button "Start listening"
    page.execute_script(<<~JS)
      const originalSetTimeout = window.setTimeout;
      window.setTimeout = (callback, delay) => {
        if (delay === 15000) { window.expireReadingWait = callback; return -1; }
        return originalSetTimeout(callback, delay);
      };
      try { window.phoneRecognition.onresult({ resultIndex: 0, results: [[{ transcript: 'bed' }]] }); }
      finally { window.setTimeout = originalSetTimeout; }
      window.expireReadingWait();
    JS
    assert_equal 1, page.evaluate_script("window.listeningAborts")
    assert_button "Start listening", disabled: true
    assert_text "The TV did not send the next word. Listening stopped"
  end

  test "TV distinguishes the next reading from a finished or changed activity" do
    visit_ordered_read_aloud
    assert_text "WORD 1 OF 44"
    result = page.evaluate_script(<<~JS)
      (() => {
        const reader = #{controller_script};
        reader.companionResult(reader.companionRevision, true);
        const next = reader.companionWillAdvance();
        reader.index = reader.words.length - 1;
        reader.showWord();
        reader.companionResult(reader.companionRevision, true);
        const last = reader.companionWillAdvance();
        reader.mode = 'build';
        return { next, last, building: reader.companionWillAdvance() };
      })()
    JS
    assert_equal({ "next" => true, "last" => false, "building" => false }, result)
  end

  private

  def visit_ordered_read_aloud
    visit read_aloud_url
    assert_text "WORD 1 OF 44"
    page.execute_script(<<~JS)
      const controller = #{controller_script};
      controller.shuffleEntries = (entries) => [...entries];
      controller.restart();
    JS
  end

  def controller_script
    'window.Stimulus.getControllerForElementAndIdentifier(document.querySelector("[data-controller=\'read-aloud\']"), "read-aloud")'
  end

  def stub_speech
    page.execute_script(<<~JS)
      window.readingSpeech = {
        queue: [],
        cancel() { this.queue = []; },
        speak(utterance) { this.queue.push(utterance); }
      };
      Object.defineProperty(window, "speechSynthesis", {configurable: true, value: window.readingSpeech});
    JS
  end

  def speech_texts
    page.evaluate_script("window.readingSpeech.queue.map((utterance) => utterance.text)")
  end
end

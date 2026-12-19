require "application_system_test_case"

class CrossingQuestTest < ApplicationSystemTestCase
  test "landing page opens the game and keyboard and touch controls move the player" do
    visit root_url
    click_link "Play Crossing Quest"
    assert_current_path crossing_quest_path
    assert_text "Ready? Let's get to the park!"
    assert_selector ".crossing-stage canvas"
    assert_equal 680, game_value("player.y")
    page.send_keys(:arrow_up)
    assert_equal 600, game_value("player.y")
    click_button "Move left"
    assert_equal 280, game_value("player.x")
    click_button "Pause"
    assert_text "Paused. Take your time."
    click_button "Move up"
    assert_equal 600, game_value("player.y")
    click_button "Resume"
    click_button "Restart"
    assert_equal 680, game_value("player.y")
    assert_text "0 / 5"
  end

  test "collisions cost lives and five crossings win" do
    visit crossing_quest_url
    assert_text "Ready? Let's get to the park!"
    page.execute_script(<<~JS)
      const game = #{game_script};
      const car = game.traffic.getChildren()[0];
      car.body.reset(game.player.x, game.player.y);
      car.setVelocityX(0);
    JS
    assert_text "Oops! Back to the start. 2 lives left."
    page.execute_script(<<~JS)
      const car = #{game_script}.traffic.getChildren()[0];
      car.body.reset(30, 120);
      car.setVelocityX(car.baseSpeed);
    JS
    2.times do
      page.execute_script("#{game_script}.safeUntil = 0; #{game_script}.hit()")
    end
    assert_text "Out of lives!"
    assert_button "Pause", disabled: true
    click_button "Restart"
    5.times do
      page.execute_script("#{game_script}.player.setPosition(360, 120); #{game_script}.move('up')")
    end
    assert_text "You made it! Five trips to the park!"
    assert_text "5 / 5"
    click_button "Restart"
    assert_text "0 / 5"
    assert_text "Ready? Let's get to the park!"
  end

  test "phone layout keeps the board and controls within the viewport" do
    page.current_window.resize_to(375, 900)
    visit crossing_quest_url
    assert_text "Ready? Let's get to the park!"
    assert page.evaluate_script("document.documentElement.scrollWidth <= window.innerWidth")
    click_button "Move up"
    assert_equal 600, game_value("player.y")
  ensure
    page.current_window.resize_to(1400, 1400)
  end

  test "hard level adds faster traffic and changing levels starts a fresh round" do
    visit crossing_quest_url
    assert_text "Ready? Let's get to the park!"
    assert_checked_field "Easy", visible: :all
    assert_equal 12, game_value("traffic.getChildren().filter((car) => car.active).length")
    assert_equal 110, game_value("traffic.getChildren()[0].body.velocity.x")
    page.execute_script("#{game_script}.player.setPosition(360, 120); #{game_script}.move('up')")
    assert_text "1 / 5"
    click_button "Pause"
    choose "Hard", allow_label_click: true
    assert_checked_field "Hard", visible: :all
    assert_text "0 / 5"
    assert_button "Pause", disabled: false
    assert_equal 3, game_value("lives")
    assert_equal 680, game_value("player.y")
    assert_equal 18, game_value("traffic.getChildren().filter((car) => car.active).length")
    assert_equal 165, game_value("traffic.getChildren()[0].body.velocity.x")
    page.send_keys(:arrow_left)
    assert_equal 280, game_value("player.x")
    click_button "Restart"
    assert_checked_field "Hard", visible: :all
    assert_equal 18, game_value("traffic.getChildren().filter((car) => car.active).length")
    choose "Easy", allow_label_click: true
    assert_equal 12, game_value("traffic.getChildren().filter((car) => car.active).length")
    assert_equal 110, game_value("traffic.getChildren()[0].body.velocity.x")
  end

  private

  def game_script
    "window.Stimulus.getControllerForElementAndIdentifier(document.querySelector('[data-controller~=crossing-quest]'), 'crossing-quest')"
  end

  def game_value(expression)
    page.evaluate_script("#{game_script}.#{expression}")
  end
end
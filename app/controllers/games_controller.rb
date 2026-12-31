class GamesController < ApplicationController
  before_action :prepare_reading_companion, only: [ :read_aloud, :read_aloud_phone ]

  def index
  end

  def show
  end

  def math
  end

  def twenty_four
  end

  def trivia
  end

  def reading_detective
  end

  def spot_difference
  end

  def code_breaker
  end

  def wordle_wednesday
  end

  def word_builder
  end

  def crossword
  end

  def crossing_quest
  end

  def read_aloud
    @pairing_token = ReadingPairing.create
    @phone_url = "#{read_aloud_phone_url}##{@pairing_token}"
    @pairing_qr = RQRCode::QRCode.new(@phone_url).as_svg(module_size: 4, use_path: true, viewbox: true)
    render :read_aloud
  end

  def read_aloud_phone
  end

  private

  def prepare_reading_companion
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return if cookies.encrypted[:reading_companion].present?

    cookies.encrypted[:reading_companion] = {
      value: SecureRandom.hex(16), expires: 2.hours.from_now,
      httponly: true, secure: request.ssl?, same_site: :lax
    }
  end
end

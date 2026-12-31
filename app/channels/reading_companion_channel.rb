class ReadingCompanionChannel < ApplicationCable::Channel
  def subscribed
    @room = ReadingPairing.verify(params[:token]) if connection.reading_companion.present?
    return reject unless @room.present?

    stream_for @room
  end

  def relay(data)
    return unless @room.present?
    unless ReadingPairing.verify(params[:token]) == @room
      transmit({ event: "expired" })
      stop_all_streams
      return
    end

    message = case data["event"]
    when "request_word"
      { event: "request_word" }
    when "unavailable"
      { event: "unavailable", awaitingNext: data["awaitingNext"] == true }
    when "word"
      text = data["text"]
      revision = data["revision"]
      return unless text.is_a?(String) && text.match?(/\A[a-z .,!?'-]{1,100}\z/i) && revision.is_a?(Integer) && revision.positive?
      { event: "word", text: text, revision: revision }
    when "matched", "practiced"
      revision = data["revision"]
      return unless revision.is_a?(Integer) && revision.positive?
      { event: data["event"], revision: revision }
    else
      return
    end
    self.class.broadcast_to(@room, message)
  end
end

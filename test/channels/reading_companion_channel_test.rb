require "test_helper"

class ReadingCompanionChannelTest < ActionCable::Channel::TestCase
  test "only valid unexpired invitations can subscribe" do
    stub_connection reading_companion: "phone"
    token = ReadingPairing.create
    subscribe token: token
    assert subscription.confirmed?
    assert_has_stream ReadingCompanionChannel.broadcasting_for(ReadingPairing.verify(token))

    travel 31.minutes do
      assert_nil ReadingPairing.verify(token)
      perform :relay, event: "request_word"
      assert_equal "expired", transmissions.last.fetch("event")
      assert_no_streams
    end
  end

  test "rejects invalid invitations" do
    stub_connection reading_companion: "phone"
    subscribe token: "invalid"
    assert subscription.rejected?
    assert_no_streams
  end

  test "relays only supported messages with valid fields" do
    stub_connection reading_companion: "phone"
    token = ReadingPairing.create
    subscribe token: token
    room = ReadingPairing.verify(token)

    assert_broadcast_on(ReadingCompanionChannel.broadcasting_for(room), { event: "word", text: "bed", revision: 1 }) do
      perform :relay, event: "word", text: "bed", revision: 1
    end
    assert_broadcast_on(ReadingCompanionChannel.broadcasting_for(room), { event: "word", text: "The cat sat.", revision: 2 }) do
      perform :relay, event: "word", text: "The cat sat.", revision: 2
    end
    assert_broadcast_on(ReadingCompanionChannel.broadcasting_for(room), { event: "unavailable", awaitingNext: true }) do
      perform :relay, event: "unavailable", awaitingNext: true
    end
    assert_no_broadcasts(ReadingCompanionChannel.broadcasting_for(room)) do
      perform :relay, event: "word", text: "bed", revision: -1
      perform :relay, event: "transcript", text: "private speech"
    end
  end
end

class ReadingPairing
  LIFETIME = 30.minutes

  def self.create
    verifier.generate(SecureRandom.hex(16), expires_in: LIFETIME)
  end

  def self.verify(token)
    verifier.verified(token.to_s)
  end

  def self.verifier
    Rails.application.message_verifier(:reading_companion)
  end
  private_class_method :verifier
end

import { Controller } from "@hotwired/stimulus"
import { createConsumer } from "@rails/actioncable"

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z\s]/g, "").trim().replace(/\s+/g, " ")
}

export default class extends Controller {
  static targets = ["status", "word", "listen", "practice"]

  connect() {
    this.token = window.location.hash.slice(1)
    this.RecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition
    this.connected = false
    this.current = null
    if (!this.token) {
      this.statusTarget.textContent = "Scan the code on the TV to connect."
      return
    }
    this.consumer = createConsumer()
    this.subscription = this.consumer.subscriptions.create(
      { channel: "ReadingCompanionChannel", token: this.token },
      {
        connected: () => {
          this.connected = true
          this.statusTarget.textContent = "Connected. Waiting for the TV…"
          this.subscription.perform("relay", { event: "request_word" })
        },
        disconnected: () => {
          this.connected = false
          this.current = null
          this.stopListening()
          this.updateButtons()
          this.statusTarget.textContent = "Disconnected. Trying to reconnect…"
        },
        rejected: () => {
          this.connected = false
          this.current = null
          this.stopListening()
          this.updateButtons()
          this.statusTarget.textContent = "This code is invalid or expired. Scan a new code from the TV."
        },
        received: (message) => this.receive(message)
      }
    )
  }

  disconnect() {
    this.stopListening()
    this.consumer?.disconnect()
  }

  receive(message) {
    if (message.event === "expired") {
      this.connected = false
      this.current = null
      this.stopListening()
      this.updateButtons()
      this.statusTarget.textContent = "Pairing expired. Scan a new code from the TV."
    } else if (message.event === "unavailable") {
      this.stopListening()
      this.current = null
      this.wordTarget.textContent = "—"
      this.statusTarget.textContent = "Waiting for the next reading on the TV."
      this.updateButtons()
    } else if (message.event === "word") {
      this.stopListening()
      this.current = { text: message.text, revision: message.revision }
      this.wordTarget.textContent = message.text
      this.statusTarget.textContent = this.RecognitionClass && window.isSecureContext
        ? "Ready. Start listening, then read the word."
        : "Speech recognition is unavailable here. You can still choose I read it."
      this.updateButtons()
    }
  }

  listen() {
    if (!this.current || !this.RecognitionClass || !window.isSecureContext) return
    this.stopListening()
    const current = this.current
    const recognition = new this.RecognitionClass()
    this.recognition = recognition
    recognition.lang = "en-US"
    recognition.interimResults = false
    recognition.maxAlternatives = 5
    recognition.onstart = () => { this.statusTarget.textContent = "Listening now. Read aloud." }
    recognition.onresult = (event) => {
      if (this.recognition !== recognition || this.current !== current) return
      const result = event.results[0]
      const matched = result && Array.from(result).some((item) => normalize(item.transcript) === normalize(current.text))
      this.stopListening()
      if (matched) {
        this.subscription.perform("relay", { event: "matched", revision: current.revision })
        this.current = null
        this.updateButtons()
        this.statusTarget.textContent = "Matched! Waiting for the TV…"
      } else {
        this.statusTarget.textContent = "I may have heard that differently. Try again or choose I read it."
      }
    }
    recognition.onerror = () => {
      if (this.recognition !== recognition) return
      this.stopListening()
      this.statusTarget.textContent = "Could not listen. Check Safari microphone permission, try again, or choose I read it."
    }
    recognition.onend = () => {
      if (this.recognition !== recognition) return
      this.recognition = null
      this.statusTarget.textContent = "Listening stopped. Try again or choose I read it."
    }
    try { recognition.start() } catch (_error) {
      this.stopListening()
      this.statusTarget.textContent = "Could not start listening. Try again or choose I read it."
    }
  }

  practice() {
    if (!this.current) return
    this.stopListening()
    this.subscription.perform("relay", { event: "practiced", revision: this.current.revision })
    this.current = null
    this.updateButtons()
    this.statusTarget.textContent = "Great practice! Waiting for the TV…"
  }

  stopListening() {
    if (!this.recognition) return
    const recognition = this.recognition
    this.recognition = null
    recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null
    recognition.abort()
  }

  updateButtons() {
    this.practiceTarget.disabled = !this.connected || !this.current
    this.listenTarget.disabled = !this.connected || !this.current || !this.RecognitionClass || !window.isSecureContext
  }
}
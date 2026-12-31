import { Controller } from "@hotwired/stimulus"
import { createConsumer } from "@rails/actioncable"

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z\s]/g, "").trim().replace(/\s+/g, " ")
}

const recognitionErrors = {
  "no-speech": "No speech was detected. Move the phone closer, then try again.",
  "audio-capture": "The microphone is unavailable. Check that another app is not using it, then try again.",
  "not-allowed": "Microphone access is blocked. Allow it in your browser and iPhone settings.",
  "service-not-allowed": "The browser's speech service is unavailable or blocked.",
  "network": "The speech service could not connect. Check the phone's internet connection.",
  "aborted": "Listening stopped. Try again when you are ready.",
  "language-not-supported": "English speech recognition is unavailable in this browser."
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
      if (this.current?.revision === message.revision && this.current.text === message.text) return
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
    recognition.maxAlternatives = 10
    recognition.onstart = () => { this.statusTarget.textContent = "Listening now. Read aloud." }
    recognition.onspeechstart = () => {
      if (this.recognition === recognition) this.statusTarget.textContent = "Speech detected. Keep reading."
    }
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
        const heard = result?.[0]?.transcript?.trim().slice(0, 100)
        this.statusTarget.textContent = heard
          ? `I heard “${heard}”. Try again or choose I read it.`
          : "No words were recognized. Try again or choose I read it."
      }
    }
    recognition.onerror = (event) => {
      if (this.recognition !== recognition) return
      this.stopListening()
      this.statusTarget.textContent = `${recognitionErrors[event.error] || "Could not listen. Try again."} You can also choose I read it.`
    }
    recognition.onend = () => {
      if (this.recognition !== recognition) return
      this.recognition = null
      this.statusTarget.textContent = "Listening stopped without recognized words. Try again or choose I read it."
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
    recognition.onstart = recognition.onspeechstart = recognition.onresult = recognition.onerror = recognition.onend = null
    recognition.abort()
  }

  updateButtons() {
    this.practiceTarget.disabled = !this.connected || !this.current
    this.listenTarget.disabled = !this.connected || !this.current || !this.RecognitionClass || !window.isSecureContext
  }
}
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
  static targets = ["status", "word", "listen", "practice", "keepListening"]

  connect() {
    this.token = window.location.hash.slice(1)
    this.RecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition
    this.connected = false
    this.current = null
    this.restartAfterNextWord = false
    this.continuousArmed = false
    this.keepListeningTarget.checked = false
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
          this.clearWaitTimer()
          this.connected = false
          this.current = null
          this.restartAfterNextWord = false
          this.continuousArmed = false
          this.stopListening()
          this.updateButtons()
          this.statusTarget.textContent = "Disconnected. Trying to reconnect…"
        },
        rejected: () => {
          this.clearWaitTimer()
          this.connected = false
          this.current = null
          this.restartAfterNextWord = false
          this.continuousArmed = false
          this.stopListening()
          this.updateButtons()
          this.statusTarget.textContent = "This code is invalid or expired. Scan a new code from the TV."
        },
        received: (message) => this.receive(message)
      }
    )
  }

  disconnect() {
    this.clearWaitTimer()
    this.stopListening()
    this.consumer?.disconnect()
  }

  receive(message) {
    if (message.event === "expired") {
      this.clearWaitTimer()
      this.connected = false
      this.current = null
      this.restartAfterNextWord = false
      this.continuousArmed = false
      this.stopListening()
      this.updateButtons()
      this.statusTarget.textContent = "Pairing expired. Scan a new code from the TV."
    } else if (message.event === "unavailable") {
      if (!message.awaitingNext || !this.restartAfterNextWord) {
        this.clearWaitTimer()
        this.stopListening()
        this.restartAfterNextWord = false
        this.continuousArmed = false
      }
      this.current = null
      this.wordTarget.textContent = "—"
      this.statusTarget.textContent = "Waiting for the next reading on the TV."
      this.updateButtons()
    } else if (message.event === "word") {
      if (this.current?.revision === message.revision && this.current.text === message.text) return
      this.clearWaitTimer()
      const keepSession = this.restartAfterNextWord && this.continuousArmed && this.keepListeningTarget.checked && this.recognition?.continuous
      if (!keepSession) this.stopListening()
      this.current = { text: message.text, revision: message.revision }
      this.wordTarget.textContent = message.text
      this.statusTarget.textContent = keepSession ? "Listening now. Read aloud." : this.RecognitionClass && window.isSecureContext
        ? "Ready. Start listening, then read the word."
        : "Speech recognition is unavailable here. You can still choose I read it."
      this.updateButtons()
      if (!keepSession && this.restartAfterNextWord && this.keepListeningTarget.checked) {
        this.restartAfterNextWord = false
        this.listen()
      }
    }
  }

  toggleListening() {
    if (this.recognition) {
      this.clearWaitTimer()
      this.restartAfterNextWord = false
      this.continuousArmed = false
      this.keepListeningTarget.checked = false
      this.stopListening()
      this.statusTarget.textContent = "Listening stopped. Start listening when you are ready."
    } else {
      this.continuousArmed = this.keepListeningTarget.checked
      this.listen()
    }
  }

  changeKeepListening() {
    if (!this.keepListeningTarget.checked) {
      this.clearWaitTimer()
      this.restartAfterNextWord = false
      this.continuousArmed = false
      if (this.recognition?.continuous) {
        this.stopListening()
        this.updateButtons()
        this.statusTarget.textContent = "Listening stopped. Start listening when you are ready."
      }
    } else if (this.recognition) {
      this.continuousArmed = true
    }
  }

  listen() {
    if (!this.current || !this.RecognitionClass || !window.isSecureContext) return
    this.stopListening()
    const recognition = new this.RecognitionClass()
    this.recognition = recognition
    recognition.lang = "en-US"
    recognition.interimResults = false
    recognition.continuous = this.keepListeningTarget.checked && this.continuousArmed
    recognition.maxAlternatives = 10
    let nextResultIndex = 0
    let speechRevision
    recognition.onstart = () => {
      if (this.recognition !== recognition) return
      this.listenTarget.textContent = "Stop listening"
      this.listenTarget.setAttribute("aria-pressed", "true")
      this.statusTarget.textContent = "Listening now. Read aloud."
    }
    recognition.onspeechstart = () => {
      if (this.recognition !== recognition) return
      speechRevision = this.current?.revision ?? null
      if (this.current) this.statusTarget.textContent = "Speech detected. Keep reading."
    }
    recognition.onresult = (event) => {
      if (this.recognition !== recognition) return
      const start = Number.isInteger(event.resultIndex) ? Math.max(event.resultIndex, nextResultIndex) : 0
      const results = Array.from(event.results).slice(start).filter((result) => result.isFinal !== false)
      if (results.length === 0) return
      nextResultIndex = event.results.length
      const current = this.current
      if (!current || (speechRevision !== undefined && speechRevision !== current.revision)) {
        speechRevision = undefined
        return
      }
      speechRevision = undefined
      const result = results[results.length - 1]
      const matched = result && Array.from(result).some((item) => normalize(item.transcript) === normalize(current.text))
      const keepSession = recognition.continuous && this.keepListeningTarget.checked && this.continuousArmed
      if (!keepSession) this.stopListening()
      if (matched) {
        this.restartAfterNextWord = this.keepListeningTarget.checked && this.continuousArmed
        if (this.restartAfterNextWord) this.waitForTV()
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
      this.clearWaitTimer()
      this.restartAfterNextWord = false
      this.continuousArmed = false
      this.stopListening()
      this.statusTarget.textContent = `${recognitionErrors[event.error] || "Could not listen."} Tap Start listening to try again, or choose I read it.`
    }
    recognition.onend = () => {
      if (this.recognition !== recognition) return
      this.recognition = null
      this.listenTarget.textContent = "🎤 Start listening"
      this.listenTarget.setAttribute("aria-pressed", "false")
      this.updateButtons()
      if (this.restartAfterNextWord && this.keepListeningTarget.checked && this.continuousArmed) {
        if (this.current) {
          this.restartAfterNextWord = false
          this.listen()
        } else {
          this.statusTarget.textContent = "Waiting for the next reading on the TV."
        }
        return
      }
      this.clearWaitTimer()
      this.restartAfterNextWord = false
      this.continuousArmed = false
      this.statusTarget.textContent = "Listening stopped without recognized words. Try again or choose I read it."
    }
    try { recognition.start() } catch (_error) {
      this.clearWaitTimer()
      this.restartAfterNextWord = false
      this.continuousArmed = false
      this.stopListening()
      this.statusTarget.textContent = "Could not start listening. Tap Start listening to try again, or choose I read it."
    }
  }

  practice() {
    if (!this.current) return
    this.stopListening()
    this.restartAfterNextWord = this.keepListeningTarget.checked && this.continuousArmed
    if (this.restartAfterNextWord) this.waitForTV()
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
    this.listenTarget.textContent = "🎤 Start listening"
    this.listenTarget.setAttribute("aria-pressed", "false")
  }

  waitForTV() {
    this.clearWaitTimer()
    this.waitTimer = setTimeout(() => {
      this.waitTimer = null
      this.restartAfterNextWord = false
      this.continuousArmed = false
      this.stopListening()
      this.updateButtons()
      this.statusTarget.textContent = "The TV did not send the next word. Listening stopped; reconnect if needed."
    }, 15000)
  }

  clearWaitTimer() {
    clearTimeout(this.waitTimer)
    this.waitTimer = null
  }

  updateButtons() {
    this.practiceTarget.disabled = !this.connected || !this.current
    this.listenTarget.disabled = !this.connected || (!this.current && !this.recognition) || !this.RecognitionClass || !window.isSecureContext
  }
}
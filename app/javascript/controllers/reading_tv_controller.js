import { Controller } from "@hotwired/stimulus"
import { createConsumer } from "@rails/actioncable"

export default class extends Controller {
  static values = { token: String }
  static targets = ["status"]

  connect() {
    this.consumer = createConsumer()
    this.subscription = this.consumer.subscriptions.create(
      { channel: "ReadingCompanionChannel", token: this.tokenValue },
      {
        connected: () => { this.statusTarget.textContent = "Ready for a phone to connect." },
        disconnected: () => { this.statusTarget.textContent = "Phone pairing disconnected. Trying to reconnect." },
        rejected: () => { this.statusTarget.textContent = "Pairing expired. Reload this page for a new code." },
        received: (message) => this.receive(message)
      }
    )
  }

  disconnect() {
    this.consumer?.disconnect()
  }

  get reader() {
    return this.application.getControllerForElementAndIdentifier(this.element.closest("[data-controller~='read-aloud']"), "read-aloud")
  }

  shareWord() {
    if (!this.subscription) return
    const reader = this.reader
    const state = reader?.companionState()
    this.subscription.perform("relay", state ? { event: "word", ...state } : { event: "unavailable", awaitingNext: Boolean(reader?.companionWillAdvance()) })
  }

  receive(message) {
    if (message.event === "expired") {
      this.statusTarget.textContent = "Pairing expired. Reload this page for a new code."
    } else if (message.event === "request_word") {
      this.statusTarget.textContent = "A phone is connected."
      this.shareWord()
    } else if (message.event === "matched" || message.event === "practiced") {
      this.reader?.companionResult(message.revision, message.event === "practiced")
    }
  }
}
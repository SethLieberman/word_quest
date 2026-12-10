import { Controller } from "@hotwired/stimulus"
import WORDS, { PREFIXES, SUFFIXES } from "data/word_builder_words"

const PARTS = ["prefix", "root", "suffix"]

export default class extends Controller {
  static targets = ["round", "score", "progress", "clue", "slot", "cards", "result", "joined", "explanation", "feedback", "next", "replay", "automatic"]

  connect() {
    this.startGame()
  }

  disconnect() {
    clearTimeout(this.advanceTimer)
  }

  shuffle(items) {
    const shuffled = [...items]
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1))
      ;[shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]]
    }
    return shuffled
  }

  startGame() {
    clearTimeout(this.advanceTimer)
    this.deck = this.shuffle(WORDS)
    // Avoid an immediate repeat when starting another full deck.
    if (this.deck[0].word === this.answer?.word) this.deck.push(this.deck.shift())
    this.completed = 0
    this.replayTarget.hidden = true
    this.loadWord()
  }

  loadWord() {
    this.answer = this.deck[this.completed]
    this.solved = false
    this.selection = {}
    this.nextTarget.hidden = true
    this.resultTarget.hidden = true
    this.feedbackTarget.textContent = ""
    this.feedbackTarget.className = "builder-feedback"
    this.clueTarget.textContent = this.answer.meaning
    this.roundTarget.textContent = `Word ${this.completed + 1} of ${WORDS.length}`
    this.updateScore()

    this.cardsTargets.forEach((bank) => {
      const part = bank.dataset.part
      const alternatives = [...new Set(WORDS.map((word) => word[part]))].filter((value) => value !== this.answer[part])
      const choices = this.shuffle([this.answer[part], ...this.shuffle(alternatives).slice(0, 2)])
      bank.replaceChildren(...choices.map((value) => {
        const card = document.createElement("button")
        card.type = "button"
        card.className = "builder-card"
        card.draggable = true
        card.dataset.part = part
        card.dataset.value = value
        card.dataset.action = "click->word-builder#choose dragstart->word-builder#drag"
        card.textContent = this.label(part, value)
        card.setAttribute("aria-label", `${part}: ${this.label(part, value)}`)
        card.setAttribute("aria-pressed", "false")
        return card
      }))
    })
    this.renderSelection()
  }

  label(part, value) {
    if (!value) return `No ${part}`
    return part === "prefix" ? `${value}-` : part === "suffix" ? `-${value}` : value
  }

  choose(event) {
    this.place(event.currentTarget.dataset.part, event.currentTarget.dataset.value)
  }

  drag(event) {
    if (this.solved) {
      event.preventDefault()
      return
    }
    const { part, value } = event.currentTarget.dataset
    event.dataTransfer.setData("text/plain", JSON.stringify({ part, value }))
    event.dataTransfer.effectAllowed = "copy"
    this.draggedPart = part
  }

  allowDrop(event) {
    if (!this.solved && event.currentTarget.dataset.part === this.draggedPart) event.preventDefault()
  }

  drop(event) {
    event.preventDefault()
    if (this.solved) return
    let card
    try {
      card = JSON.parse(event.dataTransfer.getData("text/plain"))
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      this.feedbackTarget.textContent = "Drag a word-part card from this word lab."
      return
    }
    if (!card || card.part !== event.currentTarget.dataset.part) {
      this.feedbackTarget.textContent = "Match the card to its column: prefix, root, or suffix."
      return
    }
    this.place(card.part, card.value)
  }

  place(part, value) {
    if (this.solved) return
    const bank = this.cardsTargets.find((element) => element.dataset.part === part)
    if (!bank || ![...bank.children].some((card) => card.dataset.value === value)) {
      this.feedbackTarget.textContent = "Choose one of the cards in this word lab."
      return
    }
    this.selection[part] = value
    this.renderSelection()
    this.checkWord()
  }

  clearSlot(event) {
    if (this.solved) return
    delete this.selection[event.currentTarget.dataset.part]
    this.renderSelection()
    this.feedbackTarget.className = "builder-feedback"
    this.feedbackTarget.textContent = "Pick a new card for the empty slot."
  }

  renderSelection() {
    this.slotTargets.forEach((slot) => {
      const part = slot.dataset.part
      const selected = this.selection[part] !== undefined
      slot.textContent = selected ? this.label(part, this.selection[part]) : `Drop ${part} here`
      slot.setAttribute("aria-label", `${part} slot: ${selected ? `${this.label(part, this.selection[part])}. Click to remove` : "empty"}`)
      slot.classList.toggle("filled", selected)
      slot.disabled = this.solved
    })
    this.cardsTargets.forEach((bank) => {
      [...bank.children].forEach((card) => {
        card.setAttribute("aria-pressed", String(this.selection[card.dataset.part] === card.dataset.value))
        card.disabled = this.solved
        card.draggable = !this.solved
      })
    })
  }

  checkWord() {
    this.feedbackTarget.className = "builder-feedback"
    this.feedbackTarget.textContent = ""
    if (!PARTS.every((part) => this.selection[part] !== undefined)) return

    const built = PARTS.map((part) => this.selection[part]).join("")
    if (PARTS.every((part) => this.selection[part] === this.answer[part])) {
      this.solved = true
      this.completed += 1
      this.updateScore()
      this.renderSelection()
      this.resultTarget.hidden = false
      this.joinedTarget.textContent = built
      this.explanationTarget.textContent = [
        PREFIXES[this.answer.prefix],
        `The root is "${this.answer.root}".`,
        SUFFIXES[this.answer.suffix],
        `${built} means: ${this.answer.meaning}`
      ].join(" ")
      this.feedbackTarget.className = "builder-feedback success"
      this.feedbackTarget.textContent = `You built ${built}! Word power unlocked!`
      this.nextTarget.textContent = this.completed === WORDS.length ? "Finish word lab" : "Next word"
      this.nextTarget.hidden = false
      this.nextTarget.focus({ preventScroll: true })
      this.changeAutomatic()
    } else {
      const otherWord = WORDS.find((word) => word.word === built)
      this.feedbackTarget.className = "builder-feedback retry"
      this.feedbackTarget.textContent = otherWord
        ? `"${built}" is a word! It means: ${otherWord.meaning} Try different parts to match this mission's clue.`
        : `"${built}" doesn't match this clue yet. Try another card! Read the root first, then think about the beginning and ending.`
    }
  }

  updateScore() {
    this.scoreTarget.textContent = `${this.completed} ${this.completed === 1 ? "word" : "words"} built`
    this.progressTarget.max = WORDS.length
    this.progressTarget.value = this.completed
  }

  changeAutomatic() {
    clearTimeout(this.advanceTimer)
    if (this.solved && this.automaticTarget.checked && !this.nextTarget.hidden) {
      this.advanceTimer = setTimeout(() => this.nextWord(), 8000)
    }
  }

  nextWord() {
    if (!this.solved) return
    clearTimeout(this.advanceTimer)
    if (this.completed === WORDS.length) {
      this.nextTarget.hidden = true
      this.replayTarget.hidden = false
      this.roundTarget.textContent = "Word lab complete!"
      this.feedbackTarget.textContent = `Amazing word building! You discovered all ${WORDS.length} words.`
      this.replayTarget.focus()
      return
    }
    this.loadWord()
    this.clueTarget.focus({ preventScroll: true })
  }
}

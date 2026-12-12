import { Controller } from "@hotwired/stimulus"
import WORDS from "data/wordle_wednesday_words"
import DICTIONARY from "data/wordle_wednesday_dictionary"

const WORD_LENGTH = 5
const MAX_GUESSES = 6
const VALID_GUESSES = new Set([...DICTIONARY, ...WORDS.map(({ word }) => word)])

export default class extends Controller {
  static targets = ["round", "rows", "row", "input", "feedback", "hint", "hintButton", "keyboard", "key", "playAgain"]

  connect() {
    this.startRound()
  }

  startRound() {
    if (!this.wordDeck?.length) this.wordDeck = this.shuffledWordDeck()
    this.answer = this.wordDeck.pop()
    this.guesses = []
    this.finished = false
    this.hintUsed = false
    this.roundTarget.textContent = `${MAX_GUESSES} guesses left`
    this.feedbackTarget.textContent = ""
    this.feedbackTarget.className = "wordle-feedback"
    this.hintTarget.textContent = ""
    this.hintButtonTarget.disabled = false
    this.inputTarget.disabled = false
    this.inputTarget.value = ""
    this.inputTarget.removeAttribute("aria-invalid")
    this.playAgainTarget.hidden = true
    this.keyboardTarget.querySelectorAll("button").forEach((key) => {
      key.disabled = false
      key.classList.remove("correct", "present", "absent")
      key.removeAttribute("aria-label")
    })
    this.rowTargets.forEach((row) => {
      row.replaceChildren(...Array.from({ length: WORD_LENGTH }, () => {
        const tile = document.createElement("span")
        tile.className = "wordle-tile"
        tile.setAttribute("role", "gridcell")
        tile.setAttribute("aria-label", "Empty")
        return tile
      }))
    })
  }

  shuffledWordDeck() {
    const deck = [...WORDS]
    for (let index = deck.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1))
      const current = deck[index]
      deck[index] = deck[swapIndex]
      deck[swapIndex] = current
    }

    const previousWord = this.answer?.word
    const lastIndex = deck.length - 1
    if (previousWord && deck[lastIndex].word === previousWord) {
      const swapIndex = deck.findIndex(({ word }) => word !== previousWord)
      const current = deck[lastIndex]
      deck[lastIndex] = deck[swapIndex]
      deck[swapIndex] = current
    }
    return deck
  }

  sanitizeInput() {
    this.inputTarget.value = this.inputTarget.value.replace(/[^a-z]/gi, "").slice(0, WORD_LENGTH).toUpperCase()
    this.inputTarget.removeAttribute("aria-invalid")
    this.feedbackTarget.textContent = ""
  }

  pressKey(event) {
    const key = event.currentTarget.dataset.key
    if (this.finished) return

    if (key === "ENTER") {
      this.submitGuess()
    } else if (key === "BACKSPACE") {
      this.inputTarget.value = this.inputTarget.value.slice(0, -1)
      this.sanitizeInput()
      this.inputTarget.focus()
    } else if (this.inputTarget.value.length < WORD_LENGTH) {
      this.inputTarget.value += key
      this.sanitizeInput()
      this.inputTarget.focus()
    }
  }

  submit(event) {
    event.preventDefault()
    this.submitGuess()
  }

  submitGuess() {
    if (this.finished) return

    const guess = this.inputTarget.value.trim().toUpperCase()
    if (!/^[A-Z]{5}$/.test(guess)) {
      this.inputTarget.setAttribute("aria-invalid", "true")
      this.feedbackTarget.className = "wordle-feedback retry"
      this.feedbackTarget.textContent = "Type five letters to make your guess."
      this.inputTarget.focus()
      return
    }
    if (!VALID_GUESSES.has(guess)) {
      this.inputTarget.setAttribute("aria-invalid", "true")
      this.feedbackTarget.className = "wordle-feedback retry"
      this.feedbackTarget.textContent = "We couldn't find that word. Check the spelling and try another word; it won't use a guess."
      this.inputTarget.focus()
      return
    }

    this.inputTarget.removeAttribute("aria-invalid")
    this.feedbackTarget.className = "wordle-feedback"
    this.feedbackTarget.textContent = `${guess} is a word! Use the letter clues to keep guessing.`
    const row = this.rowTargets[this.guesses.length]
    const marks = this.markGuess(guess)
    const tiles = [...row.children]
    tiles.forEach((tile, index) => {
      tile.textContent = guess[index]
      tile.classList.add(marks[index])
      tile.setAttribute("aria-label", `${guess[index]}, ${this.markLabel(marks[index])}`)
    })
    row.setAttribute("aria-label", `Guess ${this.guesses.length + 1}: ${guess}`)
    this.guesses.push(guess)
    this.inputTarget.value = ""
    this.updateKeyboard(guess, marks)

    if (guess === this.answer.word) {
      this.finish(true)
    } else if (this.guesses.length === MAX_GUESSES) {
      this.finish(false)
    } else {
      this.roundTarget.textContent = `${MAX_GUESSES - this.guesses.length} ${MAX_GUESSES - this.guesses.length === 1 ? "guess" : "guesses"} left`
      this.inputTarget.focus()
    }
  }

  markGuess(guess) {
    const marks = Array(WORD_LENGTH).fill("absent")
    const remaining = {}

    for (const letter of this.answer.word) {
      remaining[letter] = (remaining[letter] || 0) + 1
    }

    for (let index = 0; index < WORD_LENGTH; index += 1) {
      if (guess[index] === this.answer.word[index]) {
        marks[index] = "correct"
        remaining[guess[index]] -= 1
      }
    }
    for (let index = 0; index < WORD_LENGTH; index += 1) {
      if (marks[index] !== "correct" && remaining[guess[index]] > 0) {
        marks[index] = "present"
        remaining[guess[index]] -= 1
      }
    }
    return marks
  }

  updateKeyboard(guess, marks) {
    const priority = { absent: 1, present: 2, correct: 3 }
    guess.split("").forEach((letter, index) => {
      const key = this.keyTargets.find((button) => button.dataset.key === letter)
      const current = ["correct", "present", "absent"].find((mark) => key.classList.contains(mark))
      if (!current || priority[marks[index]] > priority[current]) {
        key.classList.remove("correct", "present", "absent")
        key.classList.add(marks[index])
        key.setAttribute("aria-label", `${letter}, ${this.markLabel(marks[index])}`)
      }
    })
  }

  markLabel(mark) {
    return { correct: "right letter in the right place", present: "right letter in a different place", absent: "not in the word" }[mark]
  }

  hint() {
    if (this.finished || this.hintUsed) return
    this.hintUsed = true
    this.hintButtonTarget.disabled = true
    this.hintTarget.textContent = `Hint: ${this.answer.hint}`
  }

  finish(won) {
    this.finished = true
    this.inputTarget.disabled = true
    this.hintButtonTarget.disabled = true
    this.keyboardTarget.querySelectorAll("button").forEach((key) => { key.disabled = true })
    this.playAgainTarget.hidden = false
    this.feedbackTarget.className = `wordle-feedback ${won ? "success" : "retry"}`
    this.feedbackTarget.textContent = won
      ? `You got it! ${this.answer.word} — ${this.answer.hint}`
      : `Nice try! The word was ${this.answer.word}. ${this.answer.hint}`
    this.roundTarget.textContent = won ? "WORD SOLVED!" : "ROUND COMPLETE"
    this.playAgainTarget.focus()
  }
}

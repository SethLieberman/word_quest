import { Controller } from "@hotwired/stimulus"
import { PUZZLES } from "data/crossword_puzzles"

export default class extends Controller {
  static targets = ["level", "grid", "across", "down", "feedback"]

  connect() {
    this.startPuzzle("easy")
  }

  changeLevel(event) {
    const level = event.currentTarget.dataset.level
    if (level !== this.level) this.startPuzzle(level, true)
  }

  reset() {
    this.startPuzzle(this.level, true)
  }

  startPuzzle(level, focus = false) {
    if (!Object.hasOwn(PUZZLES, level)) throw new Error(`Unknown crossword level: ${level}`)
    this.level = level
    this.cells = new Map()
    this.words = PUZZLES[level].map((entry) => {
      const positions = [...entry.answer].map((letter, index) => {
        const row = entry.row + (entry.direction === "down" ? index : 0)
        const col = entry.col + (entry.direction === "across" ? index : 0)
        const key = `${row},${col}`
        const cell = this.cells.get(key)
        if (cell && cell.answer !== letter) throw new Error(`Conflicting crossword letters at ${key}`)
        if (!cell) this.cells.set(key, { row, col, answer: letter, words: [] })
        return key
      })
      return { ...entry, positions }
    })
    this.words.forEach((word) => word.positions.forEach((key) => this.cells.get(key).words.push(word)))

    const starts = [...new Set(this.words.map(({ row, col }) => `${row},${col}`))]
      .sort((a, b) => {
        const [ar, ac] = a.split(",").map(Number)
        const [br, bc] = b.split(",").map(Number)
        return ar - br || ac - bc
      })
    this.words.forEach((word) => { word.number = starts.indexOf(`${word.row},${word.col}`) + 1 })
    this.words.sort((a, b) => a.number - b.number || a.direction.localeCompare(b.direction))
    this.activeWord = this.words.find((word) => word.direction === "across")
    this.levelTargets.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.level === level)))
    this.feedbackTarget.textContent = ""
    this.feedbackTarget.className = "crossword-feedback"
    this.renderGrid()
    this.renderClues()
    this.highlightWord()
    if (focus) this.cells.get(this.activeWord.positions[0]).input.focus()
  }

  renderGrid() {
    const rows = Math.max(...[...this.cells.values()].map(({ row }) => row)) + 1
    const cols = Math.max(...[...this.cells.values()].map(({ col }) => col)) + 1
    this.gridTarget.style.setProperty("--columns", cols)
    const elements = []
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const key = `${row},${col}`
        const cell = this.cells.get(key)
        const square = document.createElement("div")
        if (!cell) {
          square.className = "crossword-block"
          square.setAttribute("aria-hidden", "true")
        } else {
          square.className = "crossword-cell"
          const startingWord = cell.words.find((word) => word.row === row && word.col === col)
          if (startingWord) {
            const number = document.createElement("span")
            number.className = "crossword-number"
            number.setAttribute("aria-hidden", "true")
            number.textContent = startingWord.number
            square.append(number)
          }
          const input = document.createElement("input")
          input.type = "text"
          input.maxLength = 1
          input.autocomplete = "off"
          input.autocapitalize = "characters"
          input.spellcheck = false
          input.dataset.position = key
          input.dataset.action = "focus->crossword#focusCell input->crossword#enterLetter keydown->crossword#keyDown"
          input.setAttribute("aria-label", cell.words.map((word) => (
            `${word.number} ${word.direction}, letter ${word.positions.indexOf(key) + 1} of ${word.answer.length}: ${word.clue}`
          )).join("; "))
          square.append(input)
          cell.input = input
          cell.element = square
        }
        elements.push(square)
      }
    }
    this.gridTarget.replaceChildren(...elements)
  }

  renderClues() {
    for (const direction of ["across", "down"]) {
      const target = direction === "across" ? this.acrossTarget : this.downTarget
      target.replaceChildren(...this.words.filter((word) => word.direction === direction).map((word) => {
        const item = document.createElement("li")
        const button = document.createElement("button")
        button.type = "button"
        button.className = "crossword-clue"
        button.dataset.action = "crossword#selectClue"
        button.dataset.number = word.number
        button.dataset.direction = direction
        button.textContent = `${word.number}. ${word.clue} (${word.answer.length})`
        word.button = button
        item.append(button)
        return item
      }))
    }
  }

  selectClue(event) {
    const { number, direction } = event.currentTarget.dataset
    this.activeWord = this.words.find((word) => word.number === Number(number) && word.direction === direction)
    this.highlightWord()
    const position = this.activeWord.positions.find((key) => !this.cells.get(key).input.value) || this.activeWord.positions[0]
    this.cells.get(position).input.focus()
  }

  focusCell(event) {
    const input = event.currentTarget
    const cell = this.cells.get(input.dataset.position)
    if (!cell.words.includes(this.activeWord)) this.activeWord = cell.words[0]
    this.highlightWord()
    input.select()
  }

  highlightWord() {
    this.cells.forEach((cell, key) => cell.element.classList.toggle("active", this.activeWord.positions.includes(key)))
    this.words.forEach((word) => word.button.setAttribute("aria-pressed", String(word === this.activeWord)))
  }

  enterLetter(event) {
    const input = event.currentTarget
    input.value = input.value.replace(/[^a-z]/gi, "").slice(-1).toUpperCase()
    input.removeAttribute("aria-invalid")
    this.feedbackTarget.textContent = ""
    this.feedbackTarget.className = "crossword-feedback"
    if (input.value) this.moveInWord(input, 1)
  }

  keyDown(event) {
    const input = event.currentTarget
    if (event.key === "Backspace") {
      event.preventDefault()
      if (input.value) {
        input.value = ""
        input.removeAttribute("aria-invalid")
        this.feedbackTarget.textContent = ""
        this.feedbackTarget.className = "crossword-feedback"
      } else {
        this.moveInWord(input, -1)
      }
      return
    }
    const directions = { ArrowRight: ["across", 1], ArrowLeft: ["across", -1], ArrowDown: ["down", 1], ArrowUp: ["down", -1] }
    if (!Object.hasOwn(directions, event.key)) return
    event.preventDefault()
    const [direction, offset] = directions[event.key]
    const word = this.cells.get(input.dataset.position).words.find((entry) => entry.direction === direction)
    if (word) {
      this.activeWord = word
      this.highlightWord()
      this.moveInWord(input, offset)
    }
  }

  moveInWord(input, offset) {
    const position = this.activeWord.positions.indexOf(input.dataset.position) + offset
    const key = this.activeWord.positions[position]
    if (key) this.cells.get(key).input.focus()
  }

  check() {
    let missing = 0
    let incorrect = 0
    this.cells.forEach((cell) => {
      const value = cell.input.value.toUpperCase()
      const wrong = value !== "" && value !== cell.answer
      if (!value) missing += 1
      if (wrong) incorrect += 1
      if (wrong) cell.input.setAttribute("aria-invalid", "true")
      else cell.input.removeAttribute("aria-invalid")
    })
    if (!missing && !incorrect) {
      this.feedbackTarget.className = "crossword-feedback success"
      this.feedbackTarget.textContent = "You did it! Every word is correct. Great solving!"
      return
    }
    this.feedbackTarget.className = "crossword-feedback"
    const parts = []
    if (missing) parts.push(`${missing} empty ${missing === 1 ? "square" : "squares"}`)
    if (incorrect) parts.push(`${incorrect} ${incorrect === 1 ? "letter needs" : "letters need"} another look`)
    this.feedbackTarget.textContent = `${parts.join("; ")}. Keep trying!`
  }
}

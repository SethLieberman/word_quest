import { Controller } from "@hotwired/stimulus"
import { cases } from "data/reading_detective_cases"

export default class extends Controller {
  static targets = ["grade", "progress", "case", "icon", "title", "passage", "question", "answers", "feedback", "next", "finish", "replay"]

  connect() {
    this.grade = 1
    this.index = 0
    this.renderCase()
    this.gradeTargets[0].focus({ preventScroll: true })
  }

  changeGrade(event) {
    this.grade = Number(event.currentTarget.dataset.grade)
    this.index = 0
    this.gradeTargets.forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.grade) === this.grade)))
    this.renderCase()
  }

  renderCase() {
    const story = cases[this.grade][this.index]
    this.solved = false
    this.caseTarget.hidden = false
    this.finishTarget.hidden = true
    this.nextTarget.hidden = true
    this.progressTarget.textContent = `CASE ${this.index + 1} OF ${cases[this.grade].length}`
    this.iconTarget.textContent = story.icon
    this.titleTarget.textContent = story.title
    this.passageTarget.textContent = story.passage
    this.questionTarget.textContent = story.question
    this.feedbackTarget.textContent = ""
    this.answersTarget.replaceChildren(...story.choices.map((choice, index) => {
      const button = document.createElement("button")
      button.type = "button"
      button.className = "detective-answer"
      button.dataset.action = "reading-detective#answer"
      button.dataset.index = index
      const letter = document.createElement("span")
      letter.className = "detective-answer-letter"
      letter.setAttribute("aria-hidden", "true")
      letter.textContent = String.fromCharCode(65 + index)
      button.append(letter, document.createTextNode(choice))
      return button
    }))
  }

  answer(event) {
    if (this.solved) return
    const story = cases[this.grade][this.index]
    const button = event.currentTarget
    if (Number(button.dataset.index) !== story.answer) {
      this.feedbackTarget.textContent = "Not quite. Look for the clue and try again."
      button.classList.add("try-again")
      return
    }
    this.solved = true
    button.classList.add("correct")
    this.feedbackTarget.textContent = `You found it! ${story.clue}`
    this.nextTarget.textContent = this.index === cases[this.grade].length - 1 ? "Finish cases →" : "Next case →"
    this.nextTarget.hidden = false
    this.nextTarget.focus()
  }

  nextCase() {
    if (!this.solved) return
    if (this.index === cases[this.grade].length - 1) {
      this.caseTarget.hidden = true
      this.finishTarget.hidden = false
      this.progressTarget.textContent = "6 OF 6 CASES CLOSED"
      this.replayTarget.focus()
      return
    }
    this.index += 1
    this.renderCase()
    this.answersTarget.querySelector("button").focus()
  }

  replay() {
    this.index = 0
    this.renderCase()
    this.answersTarget.querySelector("button").focus()
  }

  navigate(event) {
    const directions = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    if (!(event.key in directions)) return
    const controls = Array.from(this.element.querySelectorAll("a[href], button:not([disabled])"))
      .filter((element) => element.getClientRects().length > 0)
    const current = controls.indexOf(document.activeElement)
    if (current === -1) return
    event.preventDefault()
    controls[(current + directions[event.key] + controls.length) % controls.length].focus()
  }
}
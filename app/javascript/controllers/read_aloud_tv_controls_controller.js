import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["settings"]

  connect() {
    this.focusFrame = requestAnimationFrame(() => {
      this.element.querySelector(".reading-pairing summary")?.focus({ preventScroll: true })
    })
  }

  disconnect() {
    cancelAnimationFrame(this.focusFrame)
  }

  closeSettings(event) {
    if (!this.settingsTarget.open) return
    const choice = event.target.closest("[data-read-aloud-target~='level'], [data-read-aloud-target~='mode']")
    if (!choice || !this.settingsTarget.contains(choice)) return
    this.settingsTarget.open = false
    this.settingsTarget.querySelector("summary").focus()
  }

  navigate(event) {
    const directions = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
    }
    const direction = directions[event.key]
    if (!direction || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const active = document.activeElement
    if (!this.element.contains(active) || active.matches("input, textarea, select, [contenteditable='true']")) return
    const controls = Array.from(this.element.querySelectorAll("a[href], button:not(:disabled), summary"))
      .filter((element) => element.getClientRects().length > 0)
    if (!controls.includes(active)) return
    const origin = active.getBoundingClientRect()
    const centerX = origin.left + origin.width / 2
    const centerY = origin.top + origin.height / 2
    const candidates = controls.filter((element) => element !== active).map((element) => {
      const rect = element.getBoundingClientRect()
      const horizontal = rect.left + rect.width / 2 - centerX
      const vertical = rect.top + rect.height / 2 - centerY
      const forward = horizontal * direction[0] + vertical * direction[1]
      const sideways = Math.abs(horizontal * direction[1] - vertical * direction[0])
      return { element, forward, score: forward + sideways * 2 }
    }).filter((candidate) => candidate.forward > 1).sort((first, second) => first.score - second.score)
    if (candidates.length === 0) return
    event.preventDefault()
    candidates[0].element.focus()
  }
}
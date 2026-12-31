import { Controller } from "@hotwired/stimulus"
import { LESSONS, SOUNDS } from "data/read_aloud_lessons"

const ADVANCE_DELAY_MS = 1400
const HINT_AFTER_MISSES = 2
const RECOGNITION_ERRORS = {
  "no-speech": "I didn't hear anything. Tap Say it and try again.",
  "aborted": "Listening was stopped. Tap Say it to try again.",
  "audio-capture": "No microphone was found. You can type or mark your reading practice instead.",
  "network": "Speech recognition couldn't reach its service. Check your internet connection.",
  "not-allowed": "Microphone access is blocked. Allow the microphone in your browser settings to try again.",
  "service-not-allowed": "Speech recognition is blocked by the browser or site settings.",
  "bad-grammar": "The speech recognizer had a problem setting up. Try again.",
  "language-not-supported": "Speech recognition doesn't support English in this browser."
}

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z\s]/g, "").trim().replace(/\s+/g, " ")
}

export default class extends Controller {
  static targets = [
    "level", "mode", "help", "progress", "mastered", "card", "emoji", "pictureButton", "clue",
    "word", "letters", "family", "pattern", "stage", "builder", "slots", "tiles",
    "buildCheck", "hintButton", "mic", "unsupported", "audio", "audioNotice", "typed",
    "reading", "feedback", "finished", "listeningStatus", "micCheckButton", "micCheckStatus",
    "micLevel", "micDevice"
  ]

  connect() {
    this.RecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition || null
    this.recognition = null
    this.timers = []
    this.speechGeneration ??= 0
    this.micCheckStream = null
    this.micCheckAudioContext = null
    this.micCheckAnalyser = null
    this.micCheckFrame = null
    this.level = "beginner"
    this.roundWords = this.shuffleEntries(this.lesson.entries)
    this.mode = "read"
    this.mastered = new Set()
    this.hintedWords = new Set()
    this.index = 0

    this.micTarget.disabled = !this.RecognitionClass
    this.unsupportedTarget.hidden = Boolean(this.RecognitionClass)
    this.micCheckButtonTarget.disabled = !navigator.mediaDevices?.getUserMedia || !window.AudioContext
    this.setListeningStatus(
      this.RecognitionClass ? "ready" : "unavailable",
      this.RecognitionClass ? "Speech recognition is ready. Tap Say it when you are ready." : "Speech recognition is not available in this browser."
    )
    this.audioAvailable = Boolean(window.speechSynthesis) && typeof window.SpeechSynthesisUtterance === "function"
    this.audioTargets.forEach((button) => { button.disabled = !this.audioAvailable })
    this.audioNoticeTarget.hidden = this.audioAvailable
    this.showWord()
  }

  disconnect() {
    this.stopListening()
    this.stopMicrophoneCheck()
    this.clearTimers()
    this.stopSpeech()
  }

  get lesson() {
    return LESSONS[this.level]
  }

  get words() {
    return this.roundWords
  }

  shuffleEntries(entries) {
    const shuffled = [...entries]
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1))
      ;[shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]]
    }
    return shuffled
  }

  get currentEntry() {
    return this.words[this.index]
  }

  chooseLevel(event) {
    this.level = event.currentTarget.dataset.level
    this.roundWords = this.shuffleEntries(this.lesson.entries)
    this.index = 0
    this.mastered = new Set()
    this.hintedWords = new Set()
    if (!this.lesson.phonics) this.mode = "read"
    this.showWord()
  }

  chooseMode(event) {
    this.mode = event.currentTarget.dataset.mode
    this.showWord()
  }

  chooseFamilyWord(event) {
    this.index = Number(event.currentTarget.dataset.index)
    this.showWord()
  }

  restart() {
    this.roundWords = this.shuffleEntries(this.lesson.entries)
    this.index = 0
    this.mastered = new Set()
    this.hintedWords = new Set()
    this.showWord()
  }

  togglePicture() {
    this.setPictureVisible(this.emojiTarget.hidden)
  }

  setPictureVisible(visible) {
    this.emojiTarget.hidden = !visible
    this.pictureButtonTarget.setAttribute("aria-expanded", String(visible))
    this.pictureButtonTarget.textContent = visible ? "Hide picture" : "Show picture"
  }

  showWord() {
    this.companionRevision = (this.companionRevision || 0) + 1
    this.clearTimers()
    this.stopListening()
    this.stopSpeech()
    this.attempts = 0
    this.resolved = false
    this.finishedTarget.hidden = true
    this.cardTarget.hidden = false
    this.currentWord = this.currentEntry.text
    this.hintButtonTarget.disabled = this.hintedWords.has(this.currentWord)
    this.emojiTarget.textContent = this.currentEntry.emoji
    this.setPictureVisible(false)
    this.clueTarget.textContent = this.currentEntry.clue
    this.helpTarget.textContent = this.lesson.help
    this.typedTarget.value = ""
    this.cardTarget.classList.remove("is-correct", "is-shake")
    this.setFeedback("", "")
    this.stageTarget.textContent = this.lesson.phonics ? "Hear → blend → read" : "Hear → read"
    this.levelTargets.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.level === this.level))
    })
    this.modeTargets.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.mode === this.mode))
      button.disabled = button.dataset.mode === "build" && !this.lesson.phonics
    })

    this.wordTarget.replaceChildren(...this.currentEntry.units.map((unit, index) => {
      const part = document.createElement("span")
      part.textContent = unit.letters + (this.level === "sentences" && index < this.currentEntry.units.length - 1 ? " " : "")
      part.dataset.unit = index
      if (unit.sound === null && this.lesson.phonics) part.classList.add("is-silent")
      if (this.currentEntry.family && index === 0) part.classList.add("is-changing")
      return part
    }))
    this.wordTarget.classList.toggle("is-sentence", this.level === "sentences")
    this.lettersTarget.replaceChildren(...this.currentEntry.units.map((unit, index) => {
      const chip = document.createElement("button")
      chip.type = "button"
      chip.className = "read-aloud-letter"
      chip.textContent = unit.letters
      chip.dataset.unit = index
      const cue = this.soundCue(unit)
      chip.setAttribute("aria-label", cue ? `Hear ${cue}` : "Final e is silent")
      chip.disabled = !this.audioAvailable
      chip.addEventListener("click", () => {
        if (this.isDone()) return
        if (!cue) {
          this.setFeedback("Final e stays quiet and helps the vowel say its name.", "info")
          return
        }
        this.speak([{ text: this.soundText(unit), indices: this.highlightIndices(index) }], 0.65)
      })
      return chip
    }))

    this.renderFamily()
    this.patternTarget.textContent = this.currentEntry.contrast
      ? `${this.currentEntry.contrast} → ${this.currentWord}: final e is silent; the vowel says its name.`
      : (this.level === "silent_e" ? "Final e is silent; the vowel says its name." : "")
    const building = this.mode === "build"
    this.wordTarget.hidden = building
    this.lettersTarget.hidden = building
    this.familyTarget.hidden = building || !this.currentEntry.family
    this.patternTarget.hidden = building || !this.patternTarget.textContent
    this.readingTarget.hidden = building
    this.builderTarget.hidden = !building
    if (building) this.prepareBuilder()

    const noun = this.level === "sentences" ? "READING" : "WORD"
    this.progressTarget.textContent = `${noun} ${this.index + 1} OF ${this.words.length}`
    this.masteredTarget.textContent = `${this.mastered.size} practiced`
    this.notifyCompanion()
  }

  notifyCompanion() {
    this.element.dispatchEvent(new CustomEvent("reading-word", { bubbles: true }))
  }

  companionState() {
    if (this.mode !== "read" || this.isDone()) return null
    return { text: this.currentWord, revision: this.companionRevision }
  }

  companionWillAdvance() {
    return this.mode === "read" && !this.cardTarget.hidden && this.resolved && this.index < this.words.length - 1
  }

  companionResult(revision, practiced) {
    if (this.mode !== "read" || this.isDone() || revision !== this.companionRevision) return
    this.succeed(practiced)
  }

  renderFamily() {
    const ending = this.currentEntry.family
    this.familyTarget.replaceChildren()
    if (!ending) return
    this.words.forEach((entry, index) => {
      if (entry.family !== ending) return
      const button = document.createElement("button")
      button.type = "button"
      button.className = "read-aloud-family-word"
      button.dataset.index = index
      button.setAttribute("aria-label", `Practice ${entry.text}`)
      button.setAttribute("aria-pressed", String(index === this.index))
      const first = document.createElement("span")
      first.className = "is-changing"
      first.textContent = entry.text.slice(0, -ending.length)
      button.append(first, ending)
      button.addEventListener("click", (event) => this.chooseFamilyWord(event))
      this.familyTarget.append(button)
    })
  }

  prepareBuilder() {
    this.selectedTiles = []
    this.bank = this.currentEntry.units.map((unit) => unit.letters)
    const distractors = ["a", "e", "i", "o", "u", "m", "s", "t"].filter((letters) => !this.bank.includes(letters))
    this.bank.push(...distractors.slice(0, 2))
    for (let index = this.bank.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1))
      ;[this.bank[index], this.bank[other]] = [this.bank[other], this.bank[index]]
    }
    this.renderBuilder()
  }

  renderBuilder() {
    this.slotsTarget.replaceChildren(...this.currentEntry.units.map((unit, index) => {
      const slot = document.createElement("button")
      slot.type = "button"
      slot.className = "read-aloud-letter"
      slot.dataset.unit = index
      const tile = this.selectedTiles[index]
      slot.textContent = tile === undefined ? "·" : this.bank[tile]
      slot.setAttribute("aria-label", tile === undefined ? `Empty group ${index + 1}` : `Return ${this.bank[tile]} from group ${index + 1}`)
      slot.disabled = tile === undefined || this.resolved
      slot.addEventListener("click", () => {
        this.selectedTiles.splice(index, 1)
        this.renderBuilder()
        this.tilesTarget.querySelector(`[data-tile="${tile}"]`).focus()
      })
      return slot
    }))
    this.tilesTarget.replaceChildren(...this.bank.map((letters, tile) => {
      const button = document.createElement("button")
      button.type = "button"
      button.className = "read-aloud-letter"
      button.dataset.tile = tile
      button.textContent = letters
      button.setAttribute("aria-label", `Add ${letters}`)
      button.disabled = this.resolved || this.selectedTiles.includes(tile) || this.selectedTiles.length === this.currentEntry.units.length
      button.addEventListener("click", () => {
        this.selectedTiles.push(tile)
        this.renderBuilder()
        const next = this.tilesTarget.querySelector("button:not(:disabled)") || this.buildCheckTarget
        next.focus()
      })
      return button
    }))
    this.buildCheckTarget.disabled = this.resolved || this.selectedTiles.length !== this.currentEntry.units.length
    this.highlight(this.activeIndices)
  }

  checkBuilt() {
    if (this.isDone() || this.selectedTiles.length !== this.currentEntry.units.length) return
    if (this.currentEntry.units.every((unit, index) => unit.letters === this.bank[this.selectedTiles[index]])) {
      this.succeed()
    } else {
      this.miss()
    }
  }

  hintBuilt() {
    if (this.isDone()) return
    if (this.hintedWords.has(this.currentWord)) {
      this.setFeedback("You've used your hint for this word. Listen again and keep building!", "info")
      return
    }
    const index = this.currentEntry.units.findIndex((unit, position) => unit.letters !== this.bank[this.selectedTiles[position]])
    if (index < 0) {
      this.setFeedback("Your groups are ready. Tap Check my word!", "info")
      return
    }
    const letters = this.currentEntry.units[index].letters
    this.hintedWords.add(this.currentWord)
    this.hintButtonTarget.disabled = true
    const tile = this.bank.findIndex((candidate, position) => candidate === letters && !this.selectedTiles.slice(0, index).includes(position))
    // Keep only the correct prefix so a repeated letter tile is never used twice.
    this.selectedTiles = [...this.selectedTiles.slice(0, index), tile]
    this.renderBuilder()
    this.setFeedback(`Try ${letters} in group ${index + 1}. Hear it again, then keep building.`, "info")
  }

  soundCue(unit) {
    if (!this.lesson.phonics) return unit.letters
    return unit.sound === null ? null : SOUNDS[unit.sound][1]
  }

  soundText(unit) {
    return this.lesson.phonics ? SOUNDS[unit.sound][0] : unit.letters
  }

  highlightIndices(index) {
    const indices = [index]
    if (this.currentEntry.units[index].sound?.startsWith("long")) indices.push(this.currentEntry.units.length - 1)
    return indices
  }

  listen() {
    if (this.isDone()) return
    this.speak([{ text: this.currentWord, indices: this.currentEntry.units.map((_, index) => index), whole: true }], 0.85)
  }

  soundOut() {
    if (this.isDone()) return
    const parts = this.currentEntry.units.flatMap((unit, index) => {
      if (this.lesson.phonics && unit.sound === null) return []
      return [{ text: this.soundText(unit), indices: this.highlightIndices(index) }]
    })
    this.speak([
      ...parts,
      { text: this.currentWord, indices: this.currentEntry.units.map((_, index) => index), blend: true }
    ], 0.65)
  }

  highlight(indices) {
    this.activeIndices = indices
    this.element.querySelectorAll("[data-unit]").forEach((part) => {
      part.classList.toggle("is-speaking", indices.includes(Number(part.dataset.unit)))
    })
  }

  stopSpeech() {
    this.speechGeneration += 1
    window.speechSynthesis?.cancel()
    this.highlight([])
  }

  speak(parts, rate) {
    this.stopListening()
    this.stopSpeech()
    if (!this.audioAvailable) {
      this.setFeedback("Audio isn't available in this browser. Ask an adult to model the sounds.", "info")
      return
    }
    const generation = this.speechGeneration
    parts.forEach((part, index) => {
      const utterance = new SpeechSynthesisUtterance(part.text)
      utterance.lang = "en-US"
      utterance.rate = rate
      utterance.onstart = () => {
        if (generation !== this.speechGeneration) return
        this.highlight(part.indices)
        this.stageTarget.textContent = part.whole ? "Hear the reading" : part.blend
          ? (this.lesson.phonics ? "Blend the sounds into the word" : "Read it all together")
          : (this.lesson.phonics ? "Hear each sound group" : "Hear the words")
      }
      utterance.onend = () => {
        if (generation !== this.speechGeneration) return
        this.highlight([])
        if (index === parts.length - 1) this.stageTarget.textContent = "Your turn to read!"
      }
      utterance.onerror = (event) => {
        if (generation !== this.speechGeneration) return
        console.warn("Read Aloud speech playback error:", event.error)
        this.stopSpeech()
        this.setFeedback("Audio couldn't play. Try again or ask an adult to read with you.", "info")
      }
      window.speechSynthesis.speak(utterance)
    })
  }

  startListening() {
    if (!this.RecognitionClass || this.isDone()) return
    if (this.recognition) {
      this.stopListening()
      return
    }
    if (this.micCheckStream) this.stopMicrophoneCheck()
    this.stopListening()
    this.stopSpeech()
    this.setListeningStatus("starting", "Starting speech recognition…")
    const recognition = new this.RecognitionClass()
    recognition.lang = "en-US"
    recognition.interimResults = false
    recognition.maxAlternatives = 5
    recognition.onstart = () => {
      if (this.recognition !== recognition) return
      this.setMicPressed(true)
      this.setListeningStatus("listening", "Listening now. Read the word aloud.")
      this.setFeedback("Listening… your turn to read!", "info")
    }
    recognition.onresult = (event) => {
      if (this.recognition !== recognition) return
      const result = event.results[0]
      if (!result) {
        this.setFeedback("The microphone didn't return any words. You can try again or mark your practice.", "info")
        return
      }
      const heard = Array.from(result).map((alternative) => normalize(alternative.transcript))
      this.stopListening()
      this.setListeningStatus("received", "Speech received. See the message below.")
      if (heard.includes(normalize(this.currentWord))) {
        this.succeed()
      } else {
        this.setFeedback("Thanks for reading! The microphone may have heard differently. Listen again, or tap I practiced reading.", "info")
      }
    }
    recognition.onerror = (event) => {
      if (this.recognition !== recognition) return
      console.warn("Speech recognition error:", event.error, event.message)
      this.setListeningStatus("error", "Speech recognition stopped. See the message below.")
      this.setFeedback(`${RECOGNITION_ERRORS[event.error] || "Speech recognition couldn't hear that."} You can type or mark your practice instead. (error code: ${event.error})`, "info")
    }
    recognition.onend = () => {
      if (this.recognition !== recognition) return
      this.setMicPressed(false)
      this.recognition = null
      this.setListeningStatus("ready", "Listening stopped. Tap Say it to try again.")
    }
    this.recognition = recognition
    try {
      recognition.start()
    } catch (error) {
      this.stopListening()
      console.warn("Speech recognition could not start:", error)
      this.setFeedback("The microphone couldn't start. Try again or mark your reading practice.", "info")
    }
  }

  stopListening() {
    if (!this.recognition) return
    const recognition = this.recognition
    this.recognition = null
    recognition.onstart = null
    recognition.onresult = null
    recognition.onerror = null
    recognition.onend = null
    recognition.abort()
    this.setMicPressed(false)
    this.setListeningStatus("ready", "Listening stopped.")
  }

  async toggleMicrophoneCheck() {
    if (this.micCheckStream) {
      this.stopMicrophoneCheck()
      return
    }

    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      this.setMicCheckStatus("Microphone testing is not available in this browser.", "error")
      return
    }

    this.stopListening()
    this.micCheckButtonTarget.disabled = true
    this.setMicCheckStatus("Waiting for microphone permission…", "checking")
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1
        }
      })
      if (!this.element.isConnected) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      this.micCheckStream = stream
      const track = stream.getAudioTracks()[0]
      this.micDeviceTarget.textContent = track?.label || "Browser-selected microphone"

      const audioContext = new window.AudioContext()
      this.micCheckAudioContext = audioContext
      if (audioContext.state === "suspended") await audioContext.resume()
      if (this.micCheckStream !== stream) return

      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 512
      audioContext.createMediaStreamSource(stream).connect(analyser)
      this.micCheckAnalyser = analyser
      this.micCheckButtonTarget.textContent = "Stop microphone check"
      this.micCheckButtonTarget.disabled = false
      this.setMicCheckStatus("Microphone connected. Say a few words to check the input level.", "ready")
      this.sampleMicrophone()
    } catch (error) {
      this.stopMicrophoneCheck()
      const messages = {
        "NotAllowedError": "Microphone permission was blocked. Allow access in your browser settings and try again.",
        "NotFoundError": "No microphone was found. Connect a headset or microphone and try again.",
        "NotReadableError": "The microphone is busy or unavailable. Close other apps using it and try again.",
        "SecurityError": "Microphone access requires a secure connection, such as HTTPS or localhost."
      }
      this.setMicCheckStatus(messages[error.name] || "The microphone check could not start. Check your browser settings and try again.", "error")
    }
  }

  sampleMicrophone() {
    if (!this.micCheckAnalyser || !this.micCheckStream) return
    const samples = new Uint8Array(this.micCheckAnalyser.fftSize)
    this.micCheckAnalyser.getByteTimeDomainData(samples)
    const meanSquare = samples.reduce((sum, sample) => sum + (sample - 128) ** 2, 0) / samples.length
    const level = Math.min(100, Math.round(Math.sqrt(meanSquare) * 4))
    this.micLevelTarget.value = level

    const detected = level >= 4
    if (detected !== this.micCheckHasSignal) {
      this.micCheckHasSignal = detected
      this.setMicCheckStatus(
        detected ? "Sound detected. The microphone is picking up audio." : "Microphone connected. Say a few words to check the input level.",
        detected ? "signal" : "ready"
      )
    }
    this.micCheckFrame = window.requestAnimationFrame(() => this.sampleMicrophone())
  }

  stopMicrophoneCheck() {
    if (this.micCheckFrame !== null) window.cancelAnimationFrame(this.micCheckFrame)
    this.micCheckFrame = null
    this.micCheckAnalyser = null
    this.micCheckHasSignal = false
    this.micCheckStream?.getTracks().forEach((track) => track.stop())
    this.micCheckStream = null
    if (this.micCheckAudioContext && this.micCheckAudioContext.state !== "closed") {
      this.micCheckAudioContext.close().catch(() => {})
    }
    this.micCheckAudioContext = null
    this.micCheckButtonTarget.textContent = "Start microphone check"
    this.micCheckButtonTarget.disabled = !navigator.mediaDevices?.getUserMedia || !window.AudioContext
    this.micLevelTarget.value = 0
    this.micDeviceTarget.textContent = "Not tested"
    if (this.element.isConnected) this.setMicCheckStatus("Microphone check stopped.", "ready")
  }

  setListeningStatus(state, message) {
    this.listeningStatusTarget.dataset.state = state
    this.listeningStatusTarget.textContent = message
  }

  setMicCheckStatus(message, state) {
    this.micCheckStatusTarget.dataset.state = state
    this.micCheckStatusTarget.textContent = message
  }

  checkTyped(event) {
    event.preventDefault()
    if (this.isDone()) return
    const value = normalize(this.typedTarget.value)
    if (!value) {
      this.setFeedback("Type what you read, or tap I practiced reading.", "info")
      return
    }
    this.stopListening()
    if (value === normalize(this.currentWord)) this.succeed()
    else this.miss()
  }

  markPracticed() {
    if (!this.isDone()) this.succeed(true)
  }

  succeed(practiced = false) {
    if (this.isDone()) return
    this.resolved = true
    this.notifyCompanion()
    this.stopListening()
    this.stopSpeech()
    this.clearTimers()
    this.mastered.add(this.currentWord)
    this.masteredTarget.textContent = `${this.mastered.size} practiced`
    this.cardTarget.classList.add("is-correct")
    this.hintButtonTarget.disabled = true
    if (this.mode === "build") this.renderBuilder()
    this.setFeedback(practiced ? "Well done practicing your reading! 🌟" : `Yes! ${this.currentWord} is right. 🌟`, "success")
    this.schedule(() => {
      if (this.index === this.words.length - 1) this.showFinished()
      else {
        this.index += 1
        this.showWord()
      }
    }, ADVANCE_DELAY_MS)
  }

  miss() {
    this.attempts += 1
    this.cardTarget.classList.add("is-shake")
    this.schedule(() => this.cardTarget.classList.remove("is-shake"), 500)
    if (this.attempts >= HINT_AFTER_MISSES) {
      if (this.mode === "build" && !this.hintedWords.has(this.currentWord)) this.hintBuilt()
      else if (this.mode === "build") this.setFeedback("Listen again and check your groups. You've used your one hint for this word.", "info")
      else this.setFeedback("Let's try it together. Tap Hear & blend or ask an adult to help.", "info")
      this.soundOut()
    } else {
      this.setFeedback("Keep trying! Listen again and check the letters or words.", "info")
    }
  }

  showFinished() {
    this.stopSpeech()
    this.stopListening()
    this.cardTarget.hidden = true
    this.finishedTarget.hidden = false
    this.progressTarget.textContent = `ALL ${this.words.length} READINGS PRACTICED`
    this.notifyCompanion()
  }

  isDone() {
    return this.cardTarget.hidden || this.resolved
  }

  setMicPressed(pressed) {
    this.micTarget.setAttribute("aria-pressed", String(pressed))
    this.micTarget.textContent = pressed ? "Stop listening" : "🎤 Say it"
  }

  setFeedback(message, tone) {
    this.feedbackTarget.textContent = message
    this.feedbackTarget.dataset.tone = tone
  }

  schedule(callback, delay) {
    this.timers.push(setTimeout(callback, delay))
  }

  clearTimers() {
    this.timers.forEach(clearTimeout)
    this.timers = []
  }
}

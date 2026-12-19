import { Controller } from "@hotwired/stimulus"

const SIZE = 720
const CELL = 80
const START = { x: 360, y: 680 }
const GOAL = 5
const LANES = [
  { row: 1, speed: 110, color: 0xe87562, positions: [30, 390] },
  { row: 2, speed: -145, color: 0xf2bd59, positions: [180, 550] },
  { row: 3, speed: 100, color: 0x85b8d2, positions: [20, 365] },
  { row: 5, speed: -115, color: 0xeca46e, positions: [130, 500] },
  { row: 6, speed: 150, color: 0x8cc6af, positions: [10, 390] },
  { row: 7, speed: -95, color: 0xd895a7, positions: [200, 570] }
]

export default class extends Controller {
  static targets = ["stage", "score", "lives", "status", "pause", "level"]

  async connect() {
    this.connected = true
    try {
      const { default: Phaser } = await import("phaser")
      if (!this.connected) return
      this.Phaser = Phaser
      this.createGame()
    } catch (error) {
      this.statusTarget.textContent = "The game couldn't load. Please refresh and try again."
    }
  }

  disconnect() {
    this.connected = false
    this.game?.destroy(true)
  }

  createGame() {
    const controller = this
    this.game = new this.Phaser.Game({
      type: this.Phaser.CANVAS,
      width: SIZE,
      height: SIZE,
      parent: this.stageTarget,
      backgroundColor: "#91c69a",
      physics: { default: "arcade", arcade: { debug: false } },
      scene: {
        create() { controller.createScene(this) },
        update() { controller.updateScene() }
      }
    })
  }

  createScene(scene) {
    this.scene = scene
    this.drawBoard(scene)
    this.createTextures(scene)
    this.traffic = scene.physics.add.group({ allowGravity: false })
    LANES.forEach((lane, index) => {
      ;[...lane.positions, (lane.positions[0] + 180) % SIZE].forEach((position, carIndex) => {
        const car = this.traffic.create(position, lane.row * CELL + CELL / 2, `car-${index}`)
        car.body.setSize(100, 46)
        car.baseSpeed = lane.speed
        car.startX = position
        car.startY = lane.row * CELL + CELL / 2
        car.hardOnly = carIndex === 2
      })
    })
    this.obstacles = scene.physics.add.staticGroup()
    ;[2, 6].forEach((column) => this.obstacles.create(column * CELL + CELL / 2, 360, "tree").refreshBody())
    this.player = scene.physics.add.sprite(START.x, START.y, "player")
    this.player.body.setSize(38, 42)
    scene.physics.add.overlap(this.player, this.traffic, () => this.hit())
    scene.physics.add.overlap(this.player, this.obstacles, () => this.hit())
    this.pauseTarget.disabled = false
    this.restart()
  }

  drawBoard(scene) {
    const art = scene.add.graphics()
    art.fillStyle(0x9aca9c).fillRect(0, 0, SIZE, SIZE)
    ;[1, 2, 3, 5, 6, 7].forEach((row) => {
      art.fillStyle(0x687d80).fillRect(0, row * CELL, SIZE, CELL)
      art.fillStyle(0x809293).fillRect(0, row * CELL + 2, SIZE, 2)
      art.fillStyle(0xd6dfd1, 0.6)
      for (let column = 0; column < 9; column += 1) art.fillRoundedRect(column * CELL + 22, row * CELL + 76, 35, 3, 2)
    })
    art.fillStyle(0xbde0ad).fillRect(0, 0, SIZE, 80).fillRect(0, 320, SIZE, 80).fillRect(0, 640, SIZE, 80)
    art.fillStyle(0x86b787).fillRect(0, 74, SIZE, 6).fillRect(0, 394, SIZE, 6).fillRect(0, 640, SIZE, 6)
    for (let column = 0; column < 9; column += 1) {
      art.fillStyle(0xe4f0cf).fillCircle(column * CELL + 20, 22, 3).fillCircle(column * CELL + 57, 48, 3)
      art.fillStyle(0xf6d97b).fillCircle(column * CELL + 20, 22, 1.5).fillCircle(column * CELL + 57, 48, 1.5)
    }
    art.fillStyle(0xfff5dc, 0.85).fillRoundedRect(270, 13, 180, 48, 12)
    scene.add.text(360, 37, "THE PARK", { fontFamily: "sans-serif", fontSize: "20px", fontStyle: "bold", color: "#47715a" }).setOrigin(0.5)
  }

  createTextures(scene) {
    LANES.forEach((lane, index) => {
      const art = scene.make.graphics({ x: 0, y: 0, add: false })
      art.fillStyle(0x38494d).fillRoundedRect(11, 3, 22, 10, 4).fillRoundedRect(78, 3, 22, 10, 4).fillRoundedRect(11, 47, 22, 10, 4).fillRoundedRect(78, 47, 22, 10, 4)
      art.fillStyle(lane.color).fillRoundedRect(0, 8, 112, 44, 13)
      art.fillStyle(0xffffff, 0.35).fillRoundedRect(28, 12, 49, 36, 9)
      art.fillStyle(0xd9f0e9).fillRoundedRect(35, 15, 13, 30, 5).fillRoundedRect(57, 15, 13, 30, 5)
      art.fillStyle(0xfff3c6).fillRoundedRect(105, 16, 5, 9, 2).fillRoundedRect(105, 35, 5, 9, 2)
      art.generateTexture(`car-${index}`, 112, 60)
      art.destroy()
    })
    const tree = scene.make.graphics({ x: 0, y: 0, add: false })
    tree.fillStyle(0x7d8f6b, 0.35).fillEllipse(32, 58, 52, 12)
    tree.fillStyle(0x987052).fillRoundedRect(27, 38, 10, 21, 3)
    tree.fillStyle(0x498c69).fillCircle(32, 27, 25)
    tree.fillStyle(0x6ab488).fillCircle(24, 20, 13).fillCircle(39, 19, 11)
    tree.generateTexture("tree", 64, 64)
    tree.destroy()
    const player = scene.make.graphics({ x: 0, y: 0, add: false })
    player.fillStyle(0x436652, 0.25).fillEllipse(32, 59, 40, 10)
    player.fillStyle(0x405b7b).fillRoundedRect(18, 41, 12, 14, 5).fillRoundedRect(34, 41, 12, 14, 5)
    player.fillStyle(0xf0b855).fillRoundedRect(14, 25, 36, 25, 11)
    player.fillStyle(0xf8d0a6).fillCircle(32, 23, 16)
    player.fillStyle(0x4c3d39).fillCircle(26, 24, 2).fillCircle(38, 24, 2)
    player.fillStyle(0x6a8cbd).fillRoundedRect(15, 7, 34, 12, 6).fillRoundedRect(19, 2, 26, 13, 7)
    player.generateTexture("player", 64, 64)
    player.destroy()
  }

  updateScene() {
    if (!this.traffic || this.paused || this.finished) return
    this.traffic.children.iterate((car) => {
      if (car.x > SIZE + 60) car.x = -60
      if (car.x < -60) car.x = SIZE + 60
    })
  }

  restart() {
    if (!this.scene) return
    this.score = 0
    this.lives = 3
    this.finished = false
    this.paused = false
    this.safeUntil = 0
    this.scene.physics.world.resume()
    this.resetPlayer()
    const hard = this.levelTargets.find((level) => level.checked)?.value === "hard"
    this.traffic.children.iterate((car) => {
      if (car.hardOnly && !hard) {
        car.disableBody(true, true)
      } else {
        car.enableBody(true, car.startX, car.startY, true, true)
      }
    })
    this.setTrafficSpeed()
    this.updateLabels()
    this.statusTarget.textContent = "Ready? Let's get to the park!"
  }

  setTrafficSpeed() {
    const difficulty = this.levelTargets.find((level) => level.checked)?.value === "hard" ? 1.5 : 1
    this.traffic.children.iterate((car) => {
      if (car.active) car.setVelocityX(car.baseSpeed * difficulty * (1 + this.score * 0.08))
    })
  }

  resetPlayer() {
    this.player.setPosition(START.x, START.y)
    this.player.body.reset(START.x, START.y)
  }

  updateLabels() {
    this.scoreTarget.textContent = `${this.score} / ${GOAL}`
    this.livesTarget.textContent = this.lives
    this.pauseTarget.textContent = this.paused ? "Resume" : "Pause"
    this.pauseTarget.disabled = this.finished
  }

  hit() {
    if (this.finished || this.paused || this.scene.time.now < this.safeUntil) return
    this.lives -= 1
    this.resetPlayer()
    this.safeUntil = this.scene.time.now + 800
    if (this.lives === 0) {
      this.finished = true
      this.scene.physics.world.pause()
      this.statusTarget.textContent = "Out of lives! Press Restart to try again."
    } else {
      this.statusTarget.textContent = `Oops! Back to the start. ${this.lives} ${this.lives === 1 ? "life" : "lives"} left.`
    }
    this.updateLabels()
  }

  move(direction) {
    if (!this.player || this.finished || this.paused) return
    const offsets = { up: [0, -CELL], down: [0, CELL], left: [-CELL, 0], right: [CELL, 0] }
    const offset = offsets[direction]
    if (!offset) return
    const x = this.Phaser.Math.Clamp(this.player.x + offset[0], CELL / 2, SIZE - CELL / 2)
    const y = this.Phaser.Math.Clamp(this.player.y + offset[1], CELL / 2, SIZE - CELL / 2)
    this.player.setPosition(x, y)
    this.player.body.reset(x, y)
    if (y === CELL / 2) {
      this.score += 1
      if (this.score === GOAL) {
        this.finished = true
        this.scene.physics.world.pause()
        this.statusTarget.textContent = "You made it! Five trips to the park!"
      } else {
        this.resetPlayer()
        this.setTrafficSpeed()
        this.statusTarget.textContent = `Nice crossing! ${GOAL - this.score} more to go.`
      }
      this.updateLabels()
    }
  }

  keyDown(event) {
    const directions = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }
    if (!directions[event.key] || !this.player || event.target.matches("input, select, textarea")) return
    event.preventDefault()
    this.move(directions[event.key])
  }

  moveButton(event) {
    this.move(event.currentTarget.dataset.direction)
  }

  changeLevel() {
    this.restart()
    if (this.player) this.stageTarget.focus({ preventScroll: true })
  }

  togglePause() {
    if (!this.scene || this.finished) return
    this.paused = !this.paused
    if (this.paused) {
      this.scene.physics.world.pause()
      this.statusTarget.textContent = "Paused. Take your time."
    } else {
      this.scene.physics.world.resume()
      this.statusTarget.textContent = "You're back! Head for the park."
    }
    this.updateLabels()
  }
}
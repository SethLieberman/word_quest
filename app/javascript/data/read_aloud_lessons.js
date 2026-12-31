import NEW_DOLCH from "data/new_dolch_words"

// Browser speech is an approximation, not a recording of a phoneme.
export const SOUNDS = {
  a: ["ah", "Short a, as in cat"], e: ["eh", "Short e, as in bed"],
  i: ["ih", "Short i, as in pig"], o: ["aw", "Short o, as in dog"],
  u: ["uh", "Short u, as in sun"],
  b: ["buh", "b, as in bed"], c: ["kuh", "c, as in cat"],
  d: ["duh", "d, as in dog"], f: ["fff", "f, as in fan"],
  g: ["guh", "g, as in bug"], h: ["huh", "h, as in hat"],
  j: ["juh", "j, as in jam"], k: ["kuh", "k, as in skip"],
  l: ["lll", "l, as in leg"], m: ["mmm", "m, as in map"],
  n: ["nnn", "n, as in net"], p: ["puh", "p, as in pig"],
  r: ["rrr", "r, as in red"], s: ["sss", "s, as in sun"],
  t: ["tuh", "t, as in top"], v: ["vvv", "v, as in van"],
  w: ["wuh", "w, as in web"], x: ["ks", "x makes k and s together, as in box"],
  sh: ["shh", "sh makes one sound, as in ship"],
  ch: ["ch", "ch makes one sound, as in chip"],
  th: ["th", "th, with your tongue gently between your teeth, as in thin"],
  ck: ["kuh", "ck makes one sound, as in duck"],
  longA: ["ay", "Long a says its name, as in cape"],
  longI: ["eye", "Long i says its name, as in kite"],
  longO: ["oh", "Long o says its name, as in home"],
  longU: ["you", "Long u says its name, as in cube"]
}

function word(text, emoji, clue, groups = [...text]) {
  return { text, emoji, clue, units: groups.map((letters) => ({ letters, sound: letters })) }
}

function silentE(text, emoji, clue, contrast) {
  const entry = word(text, emoji, clue)
  entry.units[1].sound = `long${text[1].toUpperCase()}`
  entry.units[entry.units.length - 1].sound = null
  return { ...entry, contrast }
}

function family(ending, entries) {
  return entries.map(([text, emoji, clue]) => ({ ...word(text, emoji, clue), family: ending }))
}

const beginner = [
  ...NEW_DOLCH.beginner.map((entry) => word(...entry)),
  word("bat", "🦇", "An animal that flies at night."),
  word("dad", "👨", "A friendly name for your father."),
  word("dig", "⛏️", "To make a hole in the ground."),
  word("hop", "🐇", "To make a little jump."),
  word("lid", "🫙", "A cover for the top of a container."),
  word("log", "🪵", "A thick piece of wood from a tree."),
  word("mud", "🟤", "Wet, soft earth."),
  word("nut", "🥜", "A food with a hard shell."),
  word("pin", "📌", "A small pointed tool that holds things in place."),
  word("tap", "👆", "To touch something lightly."),
  word("bag", "👜", "You can carry things in this."),
  word("cab", "🚕", "A car that takes people places for a fare."),
  word("cap", "🧢", "A kind of hat."),
  word("cub", "🐻", "A young bear or lion."),
  word("den", "🏠", "A cozy home for some animals."),
  word("fin", "🐟", "A fish uses this to swim."),
  word("mop", "🧹", "A tool for washing a floor."),
  word("nap", "😴", "A short sleep during the day."),
  word("pet", "🐶", "An animal that lives with a family."),
  word("sit", "🪑", "To rest on a chair.")
]

const families = [
  ...family("at", [
    ["cat", "🐈", "A furry pet that says meow."],
    ["hat", "🎩", "You wear this on your head."],
    ["mat", "🧶", "A small covering for a floor."],
    ["sat", "🪑", "Someone sat down on a chair."]
  ]),
  ...family("an", [
    ["can", "🥫", "A metal container for food."],
    ["fan", "🪭", "This moves air to keep you cool."],
    ["man", "🧑", "A grown-up man."],
    ["pan", "🍳", "You can cook food in this."]
  ]),
  ...family("en", [
    ["hen", "🐔", "A chicken that lays eggs."],
    ["men", "🧑‍🤝‍🧑", "More than one man."],
    ["pen", "🖊️", "Something you write with."],
    ["ten", "🔟", "The number after nine."]
  ]),
  ...family("ug", [
    ["bug", "🐞", "A tiny insect."],
    ["hug", "🤗", "Putting your arms around someone."],
    ["mug", "☕", "A cup with a handle."],
    ["rug", "🧶", "A soft covering for a floor."]
  ]),
  ...family("it", [
    ["bit", "🍰", "A small piece of something."],
    ["fit", "🧩", "To be the right size for a space."],
    ["hit", "🥎", "To strike a ball with a bat."],
    ["sit", "🪑", "To rest on a chair."]
  ]),
  ...family("in", [
    ["bin", "🗑️", "A container for storing things or collecting rubbish."],
    ["fin", "🐟", "A part of a fish that helps it swim."],
    ["tin", "🥫", "A metal used to make some containers."]
  ]),
  ...family("op", [
    ["hop", "🐇", "To make a little jump."],
    ["mop", "🧹", "A tool for cleaning a wet floor."],
    ["top", "🔝", "The highest part of something."]
  ]),
  ...family("ad", [
    ["dad", "👨", "A friendly name for a father."],
    ["had", "🧺", "Someone had something before."],
    ["mad", "😠", "Feeling angry or upset."],
    ["pad", "📝", "A stack of paper for writing."],
    ["sad", "😢", "Feeling unhappy."]
  ]),
  ...family("et", [
    ["get", "🙌", "To receive or pick up something."],
    ["jet", "✈️", "A fast kind of airplane."],
    ["net", "🥅", "A mesh used to catch a ball."],
    ["pet", "🐶", "An animal that lives with a family."],
    ["wet", "💧", "Covered with water."]
  ])
]

const blends = [
  word("stop", "🛑", "To come to a halt."),
  word("frog", "🐸", "A hopping animal that lives near water."),
  word("flag", "🏳️", "A piece of cloth on a pole."),
  word("clap", "👏", "To bring your hands together."),
  word("drum", "🥁", "An instrument you tap to make music."),
  word("swim", "🏊", "To move through water."),
  word("spin", "🌀", "To turn around and around."),
  word("skip", "🚶", "To move with little steps and hops."),
  word("nest", "🪺", "A bird's home."),
  word("lamp", "💡", "A light for a room."),
  word("hand", "✋", "The part of your arm with fingers."),
  word("tent", "⛺", "A shelter you can sleep in outdoors."),
  word("crab", "🦀", "An animal with claws that lives near water."),
  word("grin", "😁", "A wide smile."),
  word("trip", "🧳", "A journey to another place."),
  word("plug", "🔌", "Something that fits into a socket."),
  word("sled", "🛷", "You can ride this down a snowy hill."),
  word("snap", "🫰", "To make a quick clicking sound with your fingers."),
  word("spot", "🔴", "A small round mark."),
  word("step", "👣", "One movement of your foot when you walk."),
  word("bend", "↪️", "To make something curve or turn."),
  word("pond", "🏞️", "A small area of still water."),
  word("clam", "🐚", "A shellfish with two shells."),
  word("clog", "👞", "A kind of shoe."),
  word("crop", "🌽", "A plant grown for food."),
  word("flap", "🐦", "To move wings up and down."),
  word("flat", "📄", "Smooth and level."),
  word("plan", "📝", "An idea for what to do."),
  word("slip", "🧊", "To slide by accident."),
  word("slop", "💦", "To spill liquid over an edge."),
  word("trap", "🪤", "Something used to catch things."),
  word("grip", "✊", "To hold on tightly.")
]

const digraphs = [
  word("ship", "🚢", "A large boat.", ["sh", "i", "p"]),
  word("shop", "🏪", "A place where you can buy things.", ["sh", "o", "p"]),
  word("fish", "🐟", "An animal that swims.", ["f", "i", "sh"]),
  word("dish", "🍽️", "You can put food on this.", ["d", "i", "sh"]),
  word("chip", "🥔", "A thin, crisp piece of potato.", ["ch", "i", "p"]),
  word("chin", "🙂", "The part of your face below your mouth.", ["ch", "i", "n"]),
  word("chop", "🥕", "To cut food into pieces.", ["ch", "o", "p"]),
  word("much", "📚", "A large amount of something.", ["m", "u", "ch"]),
  word("thin", "📏", "Not thick.", ["th", "i", "n"]),
  word("bath", "🛁", "You can wash yourself in this.", ["b", "a", "th"]),
  word("duck", "🦆", "A bird that swims.", ["d", "u", "ck"]),
  word("sock", "🧦", "You wear this on your foot.", ["s", "o", "ck"]),
  word("shed", "🏡", "A small building for keeping tools.", ["sh", "e", "d"]),
  word("shut", "🚪", "To close something.", ["sh", "u", "t"]),
  word("rush", "🏃", "To move or do something quickly.", ["r", "u", "sh"]),
  word("cash", "💵", "Money in coins or notes.", ["c", "a", "sh"]),
  word("chat", "💬", "To talk with someone.", ["ch", "a", "t"]),
  word("rich", "💰", "Having a lot of money.", ["r", "i", "ch"]),
  word("math", "➕", "Learning about numbers and shapes.", ["m", "a", "th"]),
  word("moth", "🦋", "An insect with wings that often flies at night.", ["m", "o", "th"]),
  word("rock", "🪨", "A hard piece of stone.", ["r", "o", "ck"]),
  word("lock", "🔒", "Something that keeps a door or box closed.", ["l", "o", "ck"]),
  word("shin", "🦵", "The front part of your lower leg.", ["sh", "i", "n"]),
  word("shot", "🏀", "An attempt to put a ball in the goal.", ["sh", "o", "t"]),
  word("chest", "📦", "A large box with a lid.", ["ch", "e", "s", "t"]),
  word("chick", "🐥", "A baby chicken.", ["ch", "i", "ck"]),
  word("chum", "🤝", "Another word for a friend.", ["ch", "u", "m"]),
  word("thick", "📚", "Having a lot of width from side to side.", ["th", "i", "ck"]),
  word("thud", "🥁", "A low sound made when something falls.", ["th", "u", "d"]),
  word("path", "🛤️", "A small way to walk along.", ["p", "a", "th"]),
  word("neck", "🦒", "The part between your head and shoulders.", ["n", "e", "ck"]),
  word("pack", "🎒", "To put things into a bag.", ["p", "a", "ck"])
]

const silentWords = [
  silentE("cape", "🦸", "A loose piece of clothing worn over your shoulders.", "cap"),
  silentE("tape", "🩹", "A sticky strip that holds things together.", "tap"),
  silentE("made", "🛠️", "Created or built something.", "mad"),
  silentE("name", "🏷️", "What someone or something is called.", null),
  silentE("kite", "🪁", "You can fly this on a windy day.", "kit"),
  silentE("pine", "🌲", "A tree with needles instead of flat leaves.", "pin"),
  silentE("ride", "🚲", "To travel on a bike or horse.", "rid"),
  silentE("time", "🕒", "We use a clock to tell this.", null),
  silentE("home", "🏠", "The place where you live.", null),
  silentE("rope", "🪢", "A thick cord you can tie.", null),
  silentE("hope", "🌟", "To wish that something good will happen.", "hop"),
  silentE("cube", "🧊", "A solid shape with six square faces.", "cub"),
  silentE("bake", "🍞", "To cook food in an oven.", null),
  silentE("lake", "🏞️", "A large area of water surrounded by land.", null),
  silentE("rake", "🍂", "A garden tool for gathering leaves.", null),
  silentE("gate", "🚪", "A door in a fence.", null),
  silentE("late", "🕒", "After the expected time.", null),
  silentE("dime", "🪙", "A coin worth ten cents.", "dim"),
  silentE("lime", "🍋‍🟩", "A green citrus fruit.", null),
  silentE("fine", "👍", "Doing well or feeling okay.", "fin"),
  silentE("cone", "🍦", "A pointed holder for ice cream.", "con"),
  silentE("cake", "🎂", "A sweet treat often served at a party.", null),
  silentE("make", "🛠️", "To create something.", null),
  silentE("game", "🎲", "An activity people play.", null),
  silentE("wave", "👋", "To move your hand to say hello.", null),
  silentE("bike", "🚲", "A vehicle with two wheels and pedals.", null),
  silentE("dive", "🏊", "To jump into water head first.", null),
  silentE("five", "🖐️", "The number after four.", null),
  silentE("bone", "🦴", "A hard part inside your body.", null),
  silentE("note", "📝", "A short written message.", "not"),
  silentE("pole", "🎏", "A long, thin upright post.", null),
  silentE("tube", "🧪", "A long hollow container.", "tub")
]

const sentences = [
  ["a red hat", "🎩", "Start with a short phrase."],
  ["a big pig", "🐖", "Read these three words together."],
  ["a wet dog", "🐕", "Read these three words together."],
  ["The cat sat.", "🐈", "Picture a cat sitting down."],
  ["The bug is in a cup.", "🐞", "Where is the bug?"],
  ["I can clap.", "👏", "Read it, then try it!"],
  ["The frog can swim.", "🐸", "What can the frog do?"],
  ["The fish is in a dish.", "🐟", "Find the two words with sh."],
  ["The kite is red.", "🪁", "What color is the kite?"],
  ["I can ride a bike.", "🚲", "Find the two words with silent e."],
  ["a hot pan", "🍳", "Read these three words together."],
  ["a small step", "👣", "Find the blend in step."],
  ["The hen is in a pen.", "🐔", "Find the two words that rhyme."],
  ["The dog can hop.", "🐕", "What can the dog do?"],
  ["I can dig in mud.", "⛏️", "What can you dig in?"],
  ["The crab is on a rock.", "🦀", "Find the word with ck."],
  ["The moth is in the shed.", "🦋", "Find the words with th and sh."],
  ["I can shut the gate.", "🚪", "Which word ends with a silent e?"],
  ["The kite is in a tree.", "🪁", "Ask an adult about ee in tree."],
  ["I can bake a cake.", "🍰", "Find the two words with silent e."],
  ["The sun is hot.", "☀️", "What is hot?"],
  ["A dog has a ball.", "🐕", "What does the dog have?"],
  ["I see a red bus.", "🚌", "What color is the bus?"],
  ["The pig is in mud.", "🐖", "Where is the pig?"],
  ["We can hop and skip.", "🐇", "What can we do?"],
  ["The hen has an egg.", "🥚", "What does the hen have?"],
  ["A fish can swim.", "🐟", "What can a fish do?"],
  ["I put on my hat.", "🎩", "What did I put on?"],
  ["The cat sat on a mat.", "🐈", "Where did the cat sit?"],
  ["The duck is in the pond.", "🦆", "Where is the duck?"]
].map(([text, emoji, clue]) => ({
  text, emoji, clue,
  units: text.split(" ").map((letters) => ({ letters, sound: null }))
}))

const easyWords = [
  ...NEW_DOLCH.easy,
  ["basket", "🧺", "A container you can use to carry things."],
  ["button", "🔘", "A small fastener on clothing, or something you press."],
  ["candle", "🕯️", "A stick of wax with a wick that can burn."],
  ["carrot", "🥕", "A crunchy orange vegetable that grows underground."],
  ["coffee", "☕", "A drink made from roasted beans."],
  ["helmet", "⛑️", "A hard hat that protects your head."],
  ["kitten", "🐈", "A young cat."],
  ["planet", "🪐", "A large round object that travels around a star."],
  ["rocket", "🚀", "A vehicle that can travel into space."],
  ["tomato", "🍅", "A juicy red fruit often used in salads."],
  ["castle", "🏰", "A large building with strong walls, often from long ago."],
  ["clouds", "☁️", "White or gray shapes made of tiny drops of water in the sky."],
  ["engine", "⚙️", "A machine that makes a vehicle or tool work."],
  ["father", "👨", "A child's male parent."],
  ["flower", "🌼", "The colorful part of a plant that can grow into seeds."],
  ["gentle", "🕊️", "Kind, calm, and careful."],
  ["monkey", "🐒", "An animal that can climb and has a long tail."],
  ["rabbit", "🐇", "A small furry animal with long ears."],
  ["silver", "🥈", "A shiny gray metal, or a color like that metal."],
  ["turtle", "🐢", "A slow animal with a hard shell."],
  ["pencil", "✏️", "A tool for writing or drawing."],
  ["puzzle", "🧩", "A game with pieces that fit together."],
  ["cookie", "🍪", "A small sweet baked treat."],
  ["apples", "🍎", "Round fruits that grow on trees."],
  ["guitar", "🎸", "A musical instrument with strings."],
  ["pepper", "🫑", "A vegetable that can be sweet or spicy."],
  ["pirate", "🏴‍☠️", "A sailor in stories who searches for treasure."],
  ["puddle", "💧", "A small pool of water on the ground."],
  ["saddle", "🐎", "A seat placed on a horse for riding."],
  ["stream", "🏞️", "A small, flowing body of water."]
]

const mediumWords = [
  ...NEW_DOLCH.medium,
  ["balloon", "🎈", "A colorful bag that you fill with air."],
  ["blanket", "🛌", "A soft covering that keeps you warm."],
  ["chicken", "🐔", "A farm bird that can lay eggs."],
  ["dolphin", "🐬", "A mammal that swims in the sea."],
  ["hamster", "🐹", "A small furry pet with round cheeks."],
  ["journey", "🧳", "Travel from one place to another."],
  ["library", "📚", "A place where you can borrow books."],
  ["pancake", "🥞", "A flat cake cooked in a pan."],
  ["rainbow", "🌈", "An arc of colors in the sky after rain."],
  ["tractor", "🚜", "A farm vehicle used to pull equipment."],
  ["airplane", "✈️", "A vehicle with wings that flies through the sky."],
  ["cupcake", "🧁", "A small cake baked in a paper cup."],
  ["dinosaur", "🦕", "A large animal that lived long ago."],
  ["football", "🏈", "A ball game played by carrying or kicking a ball."],
  ["midnight", "🌙", "Twelve o'clock at night."],
  ["notebook", "📓", "A book of blank pages for writing or drawing."],
  ["playful", "🎈", "Full of fun and ready to play."],
  ["seashell", "🐚", "A hard shell that once belonged to a sea animal."],
  ["sunshine", "☀️", "The bright light that comes from the sun."],
  ["treasure", "💎", "Something valuable that people want to find or keep."],
  ["penguin", "🐧", "A bird that swims and cannot fly."],
  ["popcorn", "🍿", "A snack made from popped corn."],
  ["sandwich", "🥪", "A filling between slices of bread."],
  ["squirrel", "🐿️", "A small animal with a bushy tail that climbs trees."],
  ["starfish", "⭐", "A sea animal with arms shaped like a star."],
  ["pumpkin", "🎃", "A large orange squash."],
  ["snowman", "⛄", "A figure made from packed snow."],
  ["whisper", "🤫", "To speak very softly."],
  ["tadpole", "🐸", "A young frog that lives in water."],
  ["lantern", "🏮", "A light carried in a protective case."]
]

export const LESSONS = {
  beginner: { label: "Beginning words", help: "Short vowels: hear each letter group, slide the sounds together, then read the word.", entries: beginner, phonics: true },
  families: { label: "Word families", help: "Keep the ending. Change the first sound: cat, hat, mat, sat.", entries: families, phonics: true },
  blends: { label: "Blends", help: "In a blend, you can still hear each consonant: s-t in stop and f-r in frog.", entries: blends, phonics: true },
  digraphs: { label: "Two-letter sounds", help: "Two letters can work together: sh, ch, th, and ck. Keep each pair together.", entries: digraphs, phonics: true },
  silent_e: { label: "Silent e", help: "The final e stays quiet and helps the vowel say its name: cap becomes cape.", entries: silentWords, phonics: true },
  sentences: { label: "Phrases & sentences", help: "Tap a word to hear it. Hear each word, then read the whole sentence. Ask an adult about helper words a, the, I, and is.", entries: sentences, phonics: false },
  easy: { label: "Easy words", help: "Longer familiar words. Hear the whole word and ask an adult to help with unfamiliar spelling patterns.", entries: easyWords.map(([text, emoji, clue]) => ({ text, emoji, clue, units: [{ letters: text, sound: null }] })), phonics: false },
  medium: { label: "Medium words", help: "Build confidence with longer words. Hear the whole word before trying it yourself.", entries: mediumWords.map(([text, emoji, clue]) => ({ text, emoji, clue, units: [{ letters: text, sound: null }] })), phonics: false }
}

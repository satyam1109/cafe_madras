import test from "node:test";
import assert from "node:assert/strict";
import { baseMenu } from "../src/menu.js";
import { makeIndex, parseOrder } from "../src/voice/parser.js";

const menu = baseMenu.map((item) => ({
  ...item,
  voiceAliases: item.name === "Hot coffee" ? ["coffee"] : [],
}));
const index = makeIndex(menu);
// Independent representative transcripts exercise each menu component in context.
const words = {
  plain: ["plane", "प्लेन"],
  dosa: ["doza", "डोसा"],
  onion: ["onian", "प्याज"],
  onions: ["pyaaz", "प्याज़"],
  mysore: ["my sore", "मैसूर"],
  masala: ["masla", "मसाला"],
  ghee: ["ghi", "घी"],
  podi: ["poddi", "पोडी"],
  paneer: ["panir", "पनीर"],
  cheese: ["cheeze", "चीज़"],
  rava: ["raava", "रवा"],
  paper: ["papar", "पेपर"],
  idli: ["idle", "इडली"],
  butter: ["makkhan", "मक्खन"],
  vegetable: ["vegitable", "वेजिटेबल"],
  dahi: ["dahee", "दही"],
  fries: ["frys", "फ्राइज़"],
  vada: ["wada", "वड़ा"],
  sambar: ["sambaar", "सांभर"],
  upma: ["uppma", "उपमा"],
  uttappam: ["uthappam", "उत्तापम"],
  tomato: ["tomatto", "टमाटर"],
  set: ["set", "सेट"],
  pcs: ["pieces", "पीस"],
  coconut: ["cocunut", "नारियल"],
  rice: ["rais", "चावल"],
  rasam: ["rassam", "रसम"],
  lemon: ["limon", "नींबू"],
  curd: ["curds", "कर्ड"],
  benne: ["benny", "बेन्ने"],
  open: ["open", "ओपन"],
  tea: ["chai", "चाय"],
  black: ["blak", "ब्लैक"],
  honey: ["hony", "शहद"],
  ginger: ["jinjer", "अदरक"],
  hot: ["haat", "हॉट"],
  chocolate: ["choclate", "चॉकलेट"],
  coffee: ["cofee", "कॉफ़ी"],
  filter: ["filtar", "फिल्टर"],
  bournvita: ["born vita", "बोर्नविटा"],
  milk: ["milak", "दूध"],
  buttermilk: ["butter milk", "छाछ"],
  sweet: ["sweet", "स्वीट"],
  lassi: ["lasi", "लस्सी"],
  mango: ["mangoe", "आम"],
  strawberry: ["straw berry", "स्ट्रॉबेरी"],
  blueberry: ["blue berry", "ब्लूबेरी"],
  forestfruit: ["forest fruit", "फॉरेस्टफ्रूट"],
  milkshake: ["milk shake", "मिल्कशेक"],
  banana: ["bananna", "केला"],
  vanilla: ["vanila", "वनीला"],
  caramel: ["caramal", "कैरामेल"],
  cold: ["kold", "कोल्ड"],
  iced: ["ice", "आइस्ड"],
  oreo: ["oriyo", "ओरियो"],
  soda: ["sodas", "सोडा"],
  peach: ["peech", "पीच"],
  mint: ["pudina", "पुदीना"],
  bubblegum: ["bubble gum", "बबलगम"],
  cranberry: ["cran berry", "क्रैनबेरी"],
  green: ["green", "ग्रीन"],
  salt: ["salt", "नमक"],
  water: ["watter", "पानी"],
  drink: ["drinks", "ड्रिंक"],
  kesari: ["kesri", "केसरी"],
  pineapple: ["pine apple", "अनानास"],
  sheera: ["shira", "शीरा"],
  topping: ["toping", "टॉपिंग"],
  add: ["add", "ऐड"],
  on: ["on", "ऑन"],
  papad: ["pappad", "पापड"],
  single: ["singal", "सिंगल"],
  plate: ["plat", "प्लेट"],
};
function transcript(item, language) {
  const name = item.name
    .toLowerCase()
    .replace(/[—–/\-]/g, " ")
    .split(/\s+/)
    .map((word) => words[word]?.[language] ?? word)
    .join(" ");
  return (
    (language ? "दो " : "to ") +
    name +
    (item.variants ? (language ? " सिंगल" : " singal") : "")
  );
}
test("Romanized and Hindi menu variants preserve every dish, quantity, portion and price", () => {
  let checked = 0;
  for (const item of menu)
    for (const language of [0, 1]) {
      const heard = transcript(item, language),
        lines = parseOrder(heard, index);
      assert.equal(lines.length, 1, heard);
      const [line] = lines;
      assert.equal(line.itemId, item.id, heard);
      assert.equal(line.qty, 2, heard);
      if (item.price === null)
        assert.equal(line.reason, "Enter the pack MRP", heard);
      else {
        assert.equal(line.reason, undefined, heard);
        assert.equal(
          line.price,
          item.variants?.find((v) => v.name === "Single").price ?? item.price,
          heard,
        );
        assert.equal(line.name, item.name, heard);
      }
      checked++;
    }
  assert.equal(checked, 288);
});
test("spaced words and full dish aliases work in a continuous mixed-language order", () => {
  const heard =
    "do my sore panir doza aur teen onian uthappam to filter kapi chaar blue berry milk shake paanch pine apple shira ek chaas";
  assert.deepEqual(
    parseOrder(heard, index).map((line) => [line.name, line.qty]),
    [
      ["Mysore paneer dosa", 2],
      ["Onion uttappam", 3],
      ["Filter coffee", 2],
      ["Blueberry milkshake", 4],
      ["Pineapple sheera", 5],
      ["Buttermilk", 1],
    ],
  );
  assert.equal(parseOrder("two bene masla doza", index)[0].itemId, "m82");
  assert.equal(parseOrder("do medu wada singal", index)[0].price, 90);
  assert.equal(parseOrder("three dahi chawal", index)[0].itemId, "m81");
  assert.equal(parseOrder("do ghi toping", index)[0].itemId, "m139");
});
test("similar words retain drink families and explicit dosa ingredients", () => {
  for (const [phrase, name] of [
    ["two straw berry lasi", "Strawberry lassi"],
    ["two straw berry milk shake", "Strawberry milkshake"],
    ["two straw berry sodas", "Strawberry soda"],
    [
      "to cheeze raava ghi poddi masla doza",
      "Cheese rava ghee podi masala dosa",
    ],
    ["to filter kold cofee", "Filter cold coffee"],
    ["to caramal ice blak cofee", "Caramel iced black coffee"],
  ])
    assert.equal(parseOrder(phrase, index)[0].name, name, phrase);
  for (const phrase of [
    "two dosa",
    "to rava dosa",
    "two lassi",
    "do idle",
    "two strawberry",
    "two ghee puri plain dosa",
    "two cofee without sugar",
  ]) {
    assert.ok(
      parseOrder(phrase, index).every((line) => line.reason),
      phrase,
    );
  }
});
test("owner aliases, price changes and availability still control voice matching", () => {
  const changed = menu.map((item) =>
    item.id === "m10" ? { ...item, price: 345, available: false } : item,
  );
  assert.equal(
    parseOrder("two my sore panir doza", makeIndex(changed))[0].reason,
    "Item unavailable",
  );
  const priced = menu.map((item) =>
    item.id === "m10" ? { ...item, price: 345 } : item,
  );
  assert.equal(
    parseOrder("two my sore panir doza", makeIndex(priced))[0].price,
    345,
  );
  const duplicate = menu.map((item) =>
    item.id === "m98" ? { ...item, voiceAliases: ["filter kaapi"] } : item,
  );
  assert.equal(
    parseOrder("to filter kaapi", makeIndex(duplicate))[0].reason,
    "Choose the intended item",
  );
  const custom = [
    ...menu,
    {
      id: "owner-1",
      name: "Special breakfast",
      price: 300,
      available: true,
      voiceAliases: ["morning combo"],
    },
  ];
  assert.equal(
    parseOrder("do morning combo", makeIndex(custom))[0].itemId,
    "owner-1",
  );
});

test("unlisted pronunciation and spelling differences match complete menu names", () => {
  for (const [phrase, name, qty] of [
    ["9 che mysore masala dosa", "Cheese Mysore masala dosa", 9],
    ["9 cheesy mysore masala dosa", "Cheese Mysore masala dosa", 9],
    ["to cheesey rava masala dosa", "Cheese rava masala dosa", 2],
    ["teen onoin uttappam", "Onion uttappam", 3],
    ["two cranburry green soda", "Cranberry green soda", 2],
    ["do coffie", "Hot coffee", 2],
    ["four blueberrey milkshake", "Blueberry milkshake", 4],
    ["5 onionuttappam", "Onion uttappam", 5],
    ["8 filtercoffee", "Filter coffee", 8],
    ["do pineaplle sheera", "Pineapple sheera", 2],
  ]) {
    const [line, ...extra] = parseOrder(phrase, index);
    assert.equal(line.reason, undefined, phrase);
    assert.equal(line.name, name, phrase);
    assert.equal(line.qty, qty, phrase);
    assert.deepEqual(extra, [], phrase);
  }
});

test("close matching retains ambiguity, quantities, portions and unavailable items", () => {
  const [unavailable] = parseOrder(
    "9 cheesy mysore masala dosa",
    makeIndex(
      menu.map((i) => (i.id === "m16" ? { ...i, available: false } : i)),
    ),
  );
  assert.equal(unavailable.reason, "Item unavailable");
  const rivals = [
    ...menu,
    {
      id: "rival",
      name: "Chese Mysore masala dosa",
      price: 123,
      available: true,
    },
  ];
  const [ambiguous] = parseOrder(
    "9 cheesy mysore masala dosa",
    makeIndex(rivals),
  );
  assert.equal(ambiguous.reason, "Choose the intended item");
  assert.equal(ambiguous.qty, 9);
  assert.ok(ambiguous.suggestions.includes("m16"));
  assert.ok(ambiguous.suggestions.includes("rival"));
  const [portion] = parseOrder("do idlie", index);
  assert.equal(portion.reason, "Choose a portion");
  assert.equal(portion.qty, 2);
  const [single] = parseOrder("do idlisingle", index);
  assert.equal(single.itemId, "m52");
  assert.equal(single.variant, "Single");
  for (const phrase of [
    "2 toffee",
    "two pear soda",
    "two puri",
    "two rava dosa",
    "9 che masala",
    "ek bhi puri plane dosa",
    "zero cheesy mysore masala dosa",
    "-2 cheesy mysore masala dosa",
    "1.5 cheesy mysore masala dosa",
    "two cheesy mysore masala dosa without onion",
  ]) {
    assert.ok(
      parseOrder(phrase, index).every((l) => l.reason),
      phrase,
    );
  }
  assert.equal(parseOrder("2 paper masala dosa", index)[0].itemId, "m44");
  assert.equal(parseOrder("2 paneer masala dosa", index)[0].itemId, "m9");
});

test("new spelling differences are handled throughout the menu without per-item aliases", () => {
  const variations = {
    plain: "playn",
    dosa: "dosah",
    onion: "onoin",
    onions: "onoin",
    mysore: "mysoree",
    masala: "masaalaa",
    ghee: "gheee",
    podi: "podie",
    paneer: "paneerr",
    cheese: "cheesy",
    rava: "ravah",
    paper: "paperr",
    idli: "idlie",
    butter: "butterr",
    vegetable: "vegtabble",
    dahi: "dahii",
    fries: "friez",
    vada: "vadah",
    sambar: "sambarr",
    upma: "upmaa",
    uttappam: "uttappamm",
    tomato: "tomatoo",
    coconut: "coconutt",
    rice: "riice",
    rasam: "rasamm",
    lemon: "lemonn",
    curd: "curdd",
    benne: "bhenne",
    open: "openn",
    tea: "teaa",
    black: "blackk",
    honey: "honeyy",
    ginger: "gingerr",
    hot: "hott",
    chocolate: "chocolatee",
    coffee: "coffie",
    filter: "filterr",
    bournvita: "bornveeta",
    milk: "milkk",
    buttermilk: "buttermilkk",
    sweet: "sweett",
    lassi: "lassy",
    mango: "mangoo",
    strawberry: "strawberrie",
    blueberry: "blueberrie",
    forestfruit: "forrestfruut",
    milkshake: "milkshaake",
    banana: "bananaa",
    vanilla: "vanillaa",
    caramel: "caramelll",
    cold: "coldd",
    iced: "icedd",
    oreo: "oreoo",
    soda: "sodaa",
    peach: "peachh",
    mint: "mindt",
    bubblegum: "bubblegumm",
    cranberry: "cranberrie",
    green: "greenn",
    salt: "saltt",
    water: "waterr",
    drink: "drinnk",
    kesari: "kesarri",
    pineapple: "pineaplle",
    sheera: "sheeraa",
    topping: "toppingg",
    add: "addd",
    papad: "papadd",
  };
  const tested = new Set();
  let cases = 0;
  for (const item of menu) {
    const parts = item.name
      .toLowerCase()
      .replace(/[—–/\-]/g, " ")
      .split(/\s+/);
    for (let i = 0; i < parts.length; i++) {
      if (!variations[parts[i]]) continue;
      const changed = [...parts];
      changed[i] = variations[parts[i]];
      const heard = "9 " + changed.join(" ") + (item.variants ? " single" : "");
      const [line, ...extra] = parseOrder(heard, index);
      assert.equal(line.itemId, item.id, heard);
      assert.equal(line.qty, 9, heard);
      assert.deepEqual(extra, [], heard);
      if (item.price === null)
        assert.equal(line.reason, "Enter the pack MRP", heard);
      else assert.equal(line.reason, undefined, heard);
      tested.add(item.id);
      cases++;
    }
  }
  assert.equal(tested.size, 144);
  assert.ok(cases > 350);
});

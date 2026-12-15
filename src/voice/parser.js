// Amounts and menu terms may arrive in Latin script, Devanagari, or a mix of both.
const hindi = [
  "शून्य shunya",
  "एक ek aik",
  "दो do doh",
  "तीन teen tin",
  "चार chaar char",
  "पांच पाँच paanch panch",
  "छह छः छे chhe chhah che",
  "सात saat",
  "आठ aath",
  "नौ nau",
  "दस das dus",
  "ग्यारह gyarah gyaarah",
  "बारह barah baarah",
  "तेरह terah",
  "चौदह chaudah",
  "पंद्रह पन्द्रह pandrah",
  "सोलह solah",
  "सत्रह satrah",
  "अठारह atharah",
  "उन्नीस unnis",
  "बीस bees bis",
  "इक्कीस ikkis",
  "बाईस bais",
  "तेईस teis",
  "चौबीस chaubis",
  "पच्चीस pachis",
  "छब्बीस chhabbis",
  "सत्ताईस sattais",
  "अट्ठाईस atthais",
  "उनतीस untis",
  "तीस tees",
  "इकतीस iktis",
  "बत्तीस battis",
  "तैंतीस taintis",
  "चौंतीस chauntis",
  "पैंतीस paintis",
  "छत्तीस chhattis",
  "सैंतीस saintis",
  "अड़तीस adtis",
  "उनतालीस untalis",
  "चालीस chaalis",
  "इकतालीस iktalis",
  "बयालीस bayalis",
  "तैंतालीस taintalis",
  "चवालीस chavalis",
  "पैंतालीस paintalis",
  "छियालीस chhiyalis",
  "सैंतालीस saintalis",
  "अड़तालीस adtalis",
  "उनचास unchas",
  "पचास pachaas",
  "इक्यावन ikyavan",
  "बावन bavan",
  "तिरपन tirpan",
  "चौवन chauvan",
  "पचपन pachpan",
  "छप्पन chhappan",
  "सत्तावन sattavan",
  "अट्ठावन atthavan",
  "उनसठ unsath",
  "साठ saath",
  "इकसठ iksath",
  "बासठ basath",
  "तिरसठ tirsath",
  "चौंसठ chaunsath",
  "पैंसठ painsath",
  "छियासठ chhiyasath",
  "सड़सठ sadsath",
  "अड़सठ adsath",
  "उनहत्तर unhattar",
  "सत्तर sattar",
  "इकहत्तर ikhattar",
  "बहत्तर bahattar",
  "तिहत्तर tihattar",
  "चौहत्तर chauhattar",
  "पचहत्तर pachhattar",
  "छिहत्तर chhihattar",
  "सतहत्तर sathattar",
  "अठहत्तर athhattar",
  "उन्नासी unnasi",
  "अस्सी assi",
  "इक्यासी ikyasi",
  "बयासी bayasi",
  "तिरासी tirasi",
  "चौरासी chaurasi",
  "पचासी pachasi",
  "छियासी chhiyasi",
  "सत्तासी sattasi",
  "अट्ठासी atthasi",
  "नवासी navasi",
  "नब्बे nabbe",
  "इक्यानवे ikyanve",
  "बानवे banve",
  "तिरानवे tiranve",
  "चौरानवे chauranve",
  "पचानवे pachanve",
  "छियानवे chhiyanve",
  "सत्तानवे sattanve",
  "अट्ठानवे atthanve",
  "निन्यानवे ninyanve",
];
const english =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const amounts = new Map();
hindi.forEach((words, n) =>
  words
    .normalize("NFC")
    .split(" ")
    .forEach((w) => amounts.set(w, n)),
);
english.forEach((w, n) => amounts.set(w, n));
tens.forEach((w, i) => amounts.set(w, 20 + i * 10));

const terms = {
  coffee: "coffees कॉफी कॉफ़ी काफी cofee coffe koffee kofee",
  hot: "हॉट हाट haat",
  cold: "कोल्ड kold",
  filter: "फिल्टर फ़िल्टर filtar filtr philter",
  black: "ब्लैक blak",
  iced: "आइस्ड ice aised",
  masala: "मसाला मसाले masla masaala massala",
  dosa: "dosas dosai doza dozas डोसा डोसे दोसा दोसे डोसाज़ dosha dosaa dhosa dhosas",
  rava: "रवा रावा rawa raava ravaa raawa",
  podi: "पोडी पोड़ी pody poddi pudi",
  plain: "प्लेन plane plaine plen plan",
  ghee: "घी ghi gee gii",
  cheese: "चीज चीज़ cheeze cheez chiz",
  paneer: "पनीर panir panneer pannir",
  onion: "अनियन प्याज प्याज़ onions onian anion pyaaz pyaz",
  mysore: "मैसूर मैसोर mysuru mysor maisur maisoor mysoor",
  benne: "बेन्ने बेने binny bene benny beni",
  idli: "idly idlis इडली इडलीज़ idlies idlys idle इड्ली",
  vada: "wada vadas वडा वड़ा वड़ा wadas vadai wadah वडे वड़े",
  single: "सिंगल singal",
  plate: "plates प्लेट plat",
  butter: "बटर मक्खन buttr makkhan",
  paper: "पेपर papar",
  tea: "टी tee teas chai चाय",
  milk: "मिल्क दूध milak doodh",
  lassi: "लस्सी lasi lassie",
  sweet: "स्वीट मीठी sweeet",
  mango: "मैंगो आम mangoe aam",
  rice: "राइस चावल rais chawal",
  lemon: "लेमन नींबू limon nimbu",
  water: "वॉटर वाटर पानी watter paani pani",
  sambar: "sambhar सांभर साम्बार sambaar samber सांबर",
  rasam: "रसम rassam rasm",
  upma: "उपमा uppma uppuma oopma उप्पमा",
  uttappam:
    "uttapam uttapams uttappams उत्तपम उत्तप्पम utappam utapam uthappam uthapam utthappam uttpam उत्तापम उतपम",
  vegetable: "वेजिटेबल वेजिटबल vegetables vegitable vegitabel veg",
  tomato: "टोमेटो टमाटर tomatto tomatos tomatoes tamatar",
  curd: "कर्ड curds",
  dahi: "दही dai dahee",
  soda: "सोडा sodas",
  ginger: "जिंजर jinjer adrak अदरक",
  honey: "हनी hony shahad शहद",
  shake: "शेक",
  milkshake: "मिल्कशेक milkshakes milkshek milksheik मिल्कशेक्स",
  chocolate: "चॉकलेट choclate chocolet choklet",
  blueberry: "ब्लूबेरी bluebery blueberri blueberries",
  strawberry: "स्ट्रॉबेरी strawbery strawberri strawberries",
  vanilla: "वैनिला vanila venilla वनीला",
  salt: "साल्ट namak नमक",
  set: "सेट",
  papad: "पापड़ papadum papadam pappad पापड",
  pcs: "pieces पीस piece",
  topping: "टॉपिंग toppings toping",
  add: "ऐड",
  on: "ऑन",
  caramel: "कैरामेल caramal carmel caramell",
  coconut: "कोकोनट cocunut nariyal नारियल",
  open: "ओपन",
  banana: "bananna bananah केला kela",
  pineapple: "pineaple ananas पाइनएप्पल अनानास",
  sheera: "shira seera शीरा शिरा",
  kesari: "kesri kesary केसरी केसरि",
  bournvita: "bornvita bournvitta बॉर्नविटा बोर्नविटा",
  buttermilk: "बटरमिल्क",
  bubblegum: "bubblegam बबलगम",
  cranberry: "cranbery cranberri क्रैनबेरी",
  forestfruit: "forestfruits फॉरेस्टफ्रूट",
  mint: "pudina पुदीना मिंट",
  peach: "peech पीच",
  green: "ग्रीन",
  oreo: "oriyo ओरियो",
  fries: "frys फ्राइज फ्राइज़",
  drink: "drinks ड्रिंक",
};
const compoundTerms = [
  ["mysore", ["my sore"]],
  ["blueberry", ["blue berry", "blue berries"]],
  ["strawberry", ["straw berry", "straw berries"]],
  ["cranberry", ["cran berry", "cran berries"]],
  ["pineapple", ["pine apple"]],
  ["milkshake", ["milk shake", "milk shakes"]],
  ["buttermilk", ["butter milk"]],
  ["bubblegum", ["bubble gum"]],
  ["forestfruit", ["forest fruit", "forest fruits"]],
  ["bournvita", ["born vita", "bourn vita"]],
];
const compoundPatterns = compoundTerms.flatMap(([name, forms]) =>
  forms.map((form) => [
    new RegExp(
      "(?<![\\p{L}\\p{M}\\p{N}])" + form + "(?![\\p{L}\\p{M}\\p{N}])",
      "gu",
    ),
    name,
  ]),
);
// These aliases retain the full dish or drink. Generic words such as "dosa" stay unresolved.
const dishAliases = {
  "Filter coffee": ["filter kaapi", "filter kappi", "filter kapi"],
  "Cold coffee": ["cold kaapi"],
  "Filter cold coffee": ["filter cold kaapi"],
  "Black coffee": ["black kaapi"],
  Buttermilk: ["chaas", "chhaas", "chhach", "छाछ"],
  "Curd rice": ["dahi rice"],
  Water: ["mineral water", "bottled water"],
  "Cold drink": ["soft drink", "colddrink"],
  Vada: ["medu vada"],
  "Idli vada": ["idli medu vada"],
  "Butter / ghee topping": ["butter topping", "ghee topping"],
  "Benne masala": ["benne masala dosa"],
  "Mysore vegetable plain": ["mysore vegetable plain dosa"],
  "Open masala": ["open masala dosa"],
  "Mysore vegetable masala": ["mysore vegetable masala dosa"],
  "Mysore cheese onion plain": ["mysore cheese onion plain dosa"],
  "Mysore cheese vegetable plain": ["mysore cheese vegetable plain dosa"],
  "Mysore cheese vegetable masala": ["mysore cheese vegetable masala dosa"],
  "Mysore vegetable paneer": ["mysore vegetable paneer dosa"],
  "Cheese Mysore paneer masala": ["cheese mysore paneer masala dosa"],
  "Cheese Mysore vegetable paneer": ["cheese mysore vegetable paneer dosa"],
};
const normalizedTerms = new Map();
for (const [name, forms] of Object.entries(terms))
  for (const form of forms.normalize("NFC").split(" "))
    normalizedTerms.set(form, name);
function normalize(value) {
  const text = String(value)
    .normalize("NFC")
    .toLowerCase()
    .replace(/[०-९]/g, (n) => String(n.charCodeAt(0) - 0x966))
    .replace(/[\u200c\u200d]/g, "")
    .replace(/[—–/]/g, " ")
    .replace(/(?<=[a-z])-(?=[a-z])/g, " ")
    .replace(/\b(?:plan|plane|plain)do[sz]a\b/g, "plain dosa")
    .replace(/\bplan (?=do[sz]a\b)/g, "plain ")
    .replace(/\s+/g, " ");
  return compoundPatterns
    .reduce(
      (text, [pattern, replacement]) => text.replace(pattern, replacement),
      text,
    )
    .trim()
    .split(" ")
    .map((w) => normalizedTerms.get(w) ?? w)
    .join(" ");
}
const qtyAt = (word) => (/^\d+$/.test(word) ? Number(word) : amounts.get(word));

// These are treated as amounts only in an order line. They never rewrite menu names.
const spokenAmounts = new Map([
  ["to", 2],
  ["too", 2],
  ["tu", 2],
  ["for", 4],
  ["ate", 8],
]);
const orderQuantity = (word) => qtyAt(word) ?? spokenAmounts.get(word);

function editDistance(left, right) {
  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  let beforePrevious;
  for (let i = 0; i < left.length; i++) {
    const current = [i + 1];
    for (let j = 0; j < right.length; j++) {
      let value = Math.min(
        current[j] + 1,
        previous[j + 1] + 1,
        previous[j] + (left[i] === right[j] ? 0 : 1),
      );
      if (
        i > 0 &&
        j > 0 &&
        left[i] === right[j - 1] &&
        left[i - 1] === right[j]
      )
        value = Math.min(value, beforePrevious[j - 1] + 1);
      current.push(value);
    }
    beforePrevious = previous;
    previous = current;
  }
  return previous[right.length];
}
function soundKey(word) {
  return word
    .replace(/ph/g, "f")
    .replace(/ck|qu/g, "k")
    .replace(/c(?=[aou])/g, "k")
    .replace(/([bcgkpt])h/g, "$1")
    .replace(/z/g, "s")
    .replace(/[aeiouy]/g, "")
    .replace(/(.)\1+/g, "$1");
}
function closeMenuMatches(name, index) {
  if (!name || name.length > 120) return [];
  const words = name.split(" ");
  const knownWords = new Set(
    [...index.keys()].flatMap((candidate) => candidate.split(" ")),
  );
  const found = new Map();
  for (const [candidate, matches] of index) {
    const expected = candidate.split(" ");
    // Removing spaces is safe only when every character of the menu name remains.
    let qualifies = name.replaceAll(" ", "") === candidate.replaceAll(" ", "");
    if (!qualifies && words.length === expected.length) {
      let changed = 0,
        truncated = 0,
        exact = 0;
      qualifies = words.every((word, i) => {
        const target = expected[i];
        if (word === target) {
          exact++;
          return true;
        }
        changed++;
        // A real menu word must never turn into another ingredient or portion.
        if (
          knownWords.has(word) ||
          !/^[a-z]{3,}$/.test(word) ||
          !/^[a-z]{3,}$/.test(target)
        )
          return false;
        const length = Math.max(word.length, target.length);
        const distance = editDistance(word, target);
        if (distance === 1 && length >= 4 && word[0] === target[0]) return true;
        if (distance === 2 && length >= 8 && word[0] === target[0]) return true;
        const sound = soundKey(word);
        if (
          sound.length >= 2 &&
          sound === soundKey(target) &&
          distance <= Math.ceil(length * 0.4)
        )
          return true;
        if (word.length >= 3 && target.startsWith(word)) {
          truncated++;
          return true;
        }
        return false;
      });
      // Short fragments need at least two other exact words of the intended dish.
      qualifies =
        qualifies &&
        changed <= 2 &&
        (!truncated || (changed === 1 && exact >= 2));
    }
    if (qualifies)
      for (const match of matches)
        found.set(match.item.id + "|" + match.variant, match);
  }
  return [...found.values()];
}

function suggestedItems(name, index) {
  if (!name || name.length > 120) return [];
  const guesses = new Map();
  for (const [candidate, matches] of index) {
    if (
      Math.abs(candidate.length - name.length) >
      Math.max(candidate.length, name.length) * 0.35
    )
      continue;
    // Require a shared dish word so arbitrary speech does not suggest an unrelated item.
    if (!candidate.split(" ").some((word) => name.split(" ").includes(word)))
      continue;
    const distance =
      editDistance(name, candidate) / Math.max(candidate.length, name.length);
    if (distance > 0.35) continue;
    for (const { item } of matches) {
      if (item.available)
        guesses.set(item.id, Math.min(guesses.get(item.id) ?? 1, distance));
    }
  }
  const ranked = [...guesses].sort((a, b) => a[1] - b[1]);
  return ranked
    .filter(([, score]) => score <= ranked[0][1] + 0.06)
    .slice(0, 3)
    .map(([id]) => id);
}

export function makeIndex(menu) {
  const exact = new Map();
  function add(phrase, item, variant = "") {
    const key = normalize(phrase);
    if (!key) return;
    const matches = exact.get(key) || [];
    if (!matches.some((m) => m.item.id === item.id && m.variant === variant))
      matches.push({ item, variant });
    exact.set(key, matches);
  }
  for (const item of menu) {
    const names = [
      item.name,
      ...(dishAliases[item.name] || []),
      ...(item.voiceAliases || []),
    ];
    if (item.name.includes("2 pcs")) names.push(item.name.split("—")[0].trim());
    for (const name of names) {
      add(name, item);
      for (const v of item.variants || []) {
        add(name + " " + v.name, item, v.name);
        add(v.name + " " + name, item, v.name);
      }
    }
  }
  return exact;
}
function splitPhrases(text) {
  // Keep a pack size within its product name. Decimal and negative quantities stay invalid.
  const chunks = String(text)
    .replace(/(\p{Nd})\.(\p{Nd})/gu, "$1·$2")
    .replace(/[,;।.!?\n]+/gu, " | ")
    .replace(
      /(?<![\p{L}\p{M}\p{N}])(?:and|aur|और|plus)(?![\p{L}\p{M}\p{N}])/giu,
      " | ",
    )
    .split("|");
  const phrases = [];
  for (const chunk of chunks) {
    const words = normalize(chunk).split(" ").filter(Boolean);
    let start = 0;
    for (let i = 1; i < words.length; i++) {
      if (
        orderQuantity(words[i]) === undefined ||
        (orderQuantity(words[i]) === 2 && words[i + 1] === "pcs")
      )
        continue;
      if (
        i === start + 1 &&
        tens.includes(words[start]) &&
        english.slice(1, 10).includes(words[i])
      )
        continue;
      // A second amount only starts a line after a noun, never inside a malformed quantity.
      if (words.slice(start, i).some((w) => orderQuantity(w) === undefined)) {
        phrases.push(words.slice(start, i).join(" "));
        start = i;
      }
    }
    if (start < words.length) phrases.push(words.slice(start).join(" "));
  }
  return phrases;
}
export function parseOrder(text, index) {
  return splitPhrases(text).map((phrase) => {
    const words = phrase.split(" ");
    let qty = orderQuantity(words[0]);
    let offset = qty === undefined ? 0 : 1;
    if (tens.includes(words[0]) && english.slice(1, 10).includes(words[1])) {
      qty += amounts.get(words[1]);
      offset++;
    }
    const name = words
      .slice(offset)
      .join(" ")
      .replace(/^plates? of /, "plate ");
    const exactMatches = index.get(name);
    const matches = exactMatches || closeMenuMatches(name, index);
    const match = matches.length === 1 ? matches[0] : null;
    const suggestions = [...new Set(matches.map((m) => m.item.id))];
    const unresolved = (reason) => ({
      phrase,
      qty: Number.isInteger(qty) && qty > 0 && qty <= 999 ? qty : null,
      reason,
      suggestions,
      ...(match?.item.available
        ? {
            itemId: match.item.id,
            name: match.item.name,
            variant: match.variant,
          }
        : {}),
    });
    if (!match && !matches.length) {
      const guessed = suggestedItems(name, index);
      // A damaged phrase can contain a damaged quantity too. Review both against the heard words.
      if (guessed.length)
        return {
          ...unresolved("Check item and quantity"),
          qty: null,
          suggestions: guessed,
        };
    }
    if (!qty || qty < 1 || qty > 999) return unresolved("Check the quantity");
    if (!match)
      return unresolved(
        matches.length ? "Choose the intended item" : "Choose a menu item",
      );
    const { item, variant } = match;
    if (!item.available) return unresolved("Item unavailable");
    if (item.variants?.length && !variant)
      return unresolved("Choose a portion");
    if (item.price === null) return unresolved("Enter the pack MRP");
    const price = variant
      ? item.variants.find((v) => v.name === variant).price
      : item.price;
    return { phrase, itemId: item.id, name: item.name, qty, variant, price };
  });
}

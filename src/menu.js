export const baseMenu = [];
function addGroup(category, section, entries) {
  entries.forEach((entry) => {
    const [name, price, variants, aliases] = entry;
    baseMenu.push({
      id: "m" + (baseMenu.length + 1),
      name,
      price,
      category,
      section: section || category,
      available: true,
      ...(variants ? { variants } : {}),
      aliases: aliases || "",
    });
  });
}
addGroup("Dosa", "Dosa", [
  ["Plain dosa", 170],
  ["Onion plain dosa", 190],
  ["Mysore plain dosa", 200],
  ["Masala dosa", 200],
  ["Ghee podi plain dosa", 220],
  ["Onion masala dosa", 230],
  ["Mysore masala dosa", 230],
  ["Ghee podi masala dosa", 260],
  ["Paneer masala dosa", 280],
  ["Mysore paneer dosa", 300],
]);
addGroup("Dosa", "Cheese dosa", [
  ["Cheese plain dosa", 220],
  ["Cheese onion plain dosa", 250],
  ["Cheese Mysore plain dosa", 250],
  ["Cheese masala dosa", 270],
  ["Cheese onion masala dosa", 290],
  ["Cheese Mysore masala dosa", 290],
  ["Cheese ghee podi plain dosa", 300],
  ["Cheese ghee podi masala dosa", 330],
  ["Cheese paneer masala dosa", 330],
  ["Cheese Mysore paneer dosa", 360],
]);
addGroup("Dosa", "Rava dosa", [
  ["Rava plain dosa", 220],
  ["Rava onion plain dosa", 240],
  ["Rava Mysore plain dosa", 240],
  ["Rava masala dosa", 250],
  ["Rava ghee podi plain dosa", 260],
  ["Rava onion masala dosa", 270],
  ["Rava Mysore masala dosa", 270],
  ["Rava ghee podi masala dosa", 290],
  ["Rava paneer masala dosa", 320],
  ["Rava Mysore paneer dosa", 340],
]);
addGroup("Dosa", "Cheese rava dosa", [
  ["Cheese rava plain dosa", 260],
  ["Cheese rava onion plain dosa", 280],
  ["Cheese rava Mysore plain dosa", 290],
  ["Cheese rava masala dosa", 300],
  ["Cheese rava onion masala dosa", 320],
  ["Cheese rava Mysore masala dosa", 320],
  ["Cheese rava ghee podi plain dosa", 320],
  ["Cheese rava ghee podi masala dosa", 350],
  ["Cheese rava paneer masala dosa", 370],
  ["Cheese rava Mysore paneer dosa", 390],
]);
addGroup("Dosa", "Paper dosa", [
  ["Paper plain dosa", 340],
  ["Paper Mysore plain dosa", 370],
  ["Paper ghee podi plain dosa", 380],
  ["Paper masala dosa", 400],
  ["Paper onion masala dosa", 430],
  ["Paper Mysore masala dosa", 440],
  ["Paper cheese plain dosa", 440],
  ["Paper Mysore cheese plain dosa", 460],
  ["Paper cheese masala dosa", 460],
  ["Paper paneer masala dosa", 460],
  ["Paper cheese Mysore masala dosa", 490],
]);
addGroup("Idli & vada", "Idli", [
  [
    "Idli",
    140,
    [
      { name: "Plate", price: 140 },
      { name: "Single", price: 80 },
    ],
    "idly",
  ],
  ["Butter idli", 180],
  ["Ghee idli", 180],
  ["Ghee podi idli", 200],
  ["Vegetable masala idli", 200],
  ["Dahi idli", 190],
  ["Idli fries", 200],
  ["Idli vada", 170],
]);
addGroup("Idli & vada", "Vada", [
  [
    "Vada",
    150,
    [
      { name: "Plate", price: 150 },
      { name: "Single", price: 90 },
    ],
    "wada medu",
  ],
  ["Vada sambar", 160],
  ["Dahi vada — single", 130],
  ["Dahi vada — plate", 220],
]);
addGroup("Upma", "Upma", [
  ["Upma", 150],
  ["Ghee upma", 170],
  ["Ghee podi upma", 190],
]);
addGroup("Uttappam", "Uttappam", [
  ["Plain uttappam", 180, null, "uttapam uttappams"],
  ["Onion uttappam", 200],
  ["Tomato uttappam", 220],
  ["Onion tomato uttappam", 250],
  ["Set dosa — 2 pcs", 280],
  ["Vegetable uttappam", 280],
  ["Vegetable coconut uttappam", 300],
  ["Vegetable masala uttappam", 330],
  ["Vegetable paneer uttappam", 340],
  ["Vegetable cheese uttappam", 340],
]);
addGroup("Rice", "Rice", [
  ["Sambar rice", 200],
  ["Rasam rice", 200],
  ["Lemon rice", 250],
  ["Tomato rice", 250],
  ["Curd rice", 270],
]);
addGroup("Chef’s specials", "Chef’s specials", [
  ["Benne masala", 260],
  ["Benne dosa", 280],
  ["Mysore vegetable plain", 280],
  ["Open masala", 300],
  ["Mysore vegetable masala", 300],
  ["Mysore cheese onion plain", 310],
  ["Mysore cheese vegetable plain", 330],
  ["Mysore cheese vegetable masala", 360],
  ["Mysore vegetable paneer", 360],
  ["Cheese Mysore paneer masala", 390],
  ["Cheese Mysore vegetable paneer", 430],
]);
addGroup("Beverages", "Hot beverages", [
  ["Masala tea", 90, null, "chai"],
  ["Black tea", 80],
  ["Honey ginger lemon tea", 100],
  ["Rasam", 140],
  ["Hot chocolate", 170],
  ["Hot coffee", 120],
  ["Filter coffee", 120, null, "kaapi filter kappi"],
  ["Hot Bournvita", 170],
  ["Hot milk", 80],
  ["Black coffee", 80],
]);
addGroup("Beverages", "Lassi", [
  ["Buttermilk", 100, null, "chaas"],
  ["Sweet lassi", 130],
  ["Mango lassi", 200],
  ["Strawberry lassi", 200],
  ["Blueberry lassi", 200],
  ["Forestfruit lassi", 200],
]);
addGroup("Beverages", "Milkshakes", [
  ["Blueberry milkshake", 250],
  ["Strawberry milkshake", 250],
  ["Banana milkshake", 230],
  ["Vanilla milkshake", 230],
  ["Caramel vanilla milkshake", 260],
  ["Cold coffee", 250],
  ["Filter cold coffee", 250],
  ["Caramel cold coffee", 280],
  ["Iced black coffee", 220],
  ["Caramel iced black coffee", 240],
  ["Mango milkshake", 250],
  ["Chocolate milkshake", 250],
  ["Caramel chocolate milkshake", 250],
  ["Oreo milkshake", 250],
  ["Coconut milkshake", 200],
]);
addGroup("Beverages", "Sodas & iced tea", [
  ["Mango soda", 200],
  ["Blueberry soda", 200],
  ["Strawberry soda", 200],
  ["Lemon iced tea", 200],
  ["Peach iced tea", 200],
  ["Mint bubblegum soda", 200],
  ["Cranberry green soda", 200],
  ["Sweet lemon soda", 200],
  ["Salt lemon soda", 200],
  ["Water", null, null, "mineral water bottled"],
  ["Cold drink", null, null, "soft drink colddrink cola"],
]);
addGroup("Desserts", "Desserts", [
  ["Rava kesari", 200],
  ["Pineapple sheera", 220],
]);
addGroup("Extras", "Toppings", [
  ["Onions topping", 20],
  ["Masala topping", 30],
  ["Butter / ghee topping", 40],
  ["Cheese topping", 50],
  ["Podi topping", 20],
]);
addGroup("Extras", "Add-ons", [
  ["Curd", 40],
  ["Paneer masala add-on", 50],
  ["Papad — 2 pcs", 60],
]);

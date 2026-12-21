// Menu transcribed from the restaurant's PDF menu. Prices are in pesos here
// and converted to centavos when seeded.
type SeedVariant = [label: string, pesos: number];
type SeedItem = {
  name: string;
  price?: number;
  variants?: SeedVariant[];
  description?: string;
};
type SeedCategory = { name: string; items: SeedItem[] };

const FISH_3: string[] = ["Tuna", "Malasugue", "Tanguigue"];
const same = (labels: string[], pesos: number): SeedVariant[] =>
  labels.map((l) => [l, pesos]);
const bottleBucket = (bottle: number, bucket: number): SeedVariant[] => [
  ["Bottle", bottle],
  ["Bucket (5+1)", bucket],
];
const sml = (s: number, m: number, l: number): SeedVariant[] => [
  ["Small (2-4 pax)", s],
  ["Medium (6-10 pax)", m],
  ["Large (8-12 pax)", l],
];
const soda = (can: number, liter: number): SeedVariant[] => [
  ["In-can", can],
  ["1.5 Liter", liter],
];

export const SEED_MENU: SeedCategory[] = [
  {
    name: "Appetizers",
    items: [
      { name: "Calamares", price: 320 },
      { name: "Shrimp Tempura", price: 380 },
      { name: "Lumpiang Shanghai", price: 270 },
      { name: "Nachos", price: 360 },
      { name: "French Fries", price: 220 },
      { name: "Sweet Potato Fries", price: 220 },
      { name: "Chicharon Bulaklak", price: 270 },
      { name: "Buffalo Wings", price: 515 },
      { name: "Sinuglaw", price: 420 },
      { name: "Kilawin Tanguigue", price: 400 },
      { name: "Pork Sisig", variants: [["Regular", 300], ["With Egg", 320]] },
      { name: "Lumpiang Sisig", price: 320 },
    ],
  },
  {
    name: "Chicken",
    items: [
      { name: "Chicken Kebab", price: 330 },
      { name: "Native Chicken Adobo", price: 420 },
      { name: "Chicken Tinutungan", price: 485 },
      { name: "Fried Chicken", variants: [["Half", 390], ["Whole", 780]] },
      { name: "Buttered Garlic Chicken", variants: [["Half", 405], ["Whole", 810]] },
      { name: "Chicken Cordon Bleu", price: 400 },
    ],
  },
  {
    name: "Grilled",
    items: [
      { name: "Grilled Belly", variants: same(FISH_3, 350) },
      { name: "Grilled Laman", variants: same(FISH_3, 320) },
      { name: "Grilled Squid with Veggies", price: 400 },
      { name: "Grilled Tuna Panga", price: 450 },
    ],
  },
  {
    name: "Beef",
    items: [
      { name: "Beef Caldereta", price: 550 },
      { name: "Oxtail Kare-Kare", price: 600 },
      { name: "Beef Steak", price: 400 },
      { name: "Lengua Estufado", price: 450 },
      { name: "Beef Ampalaya", price: 320 },
    ],
  },
  {
    name: "Pork",
    items: [
      { name: "Baby Back Ribs", price: 420 },
      { name: "Lechon Kawali", price: 320 },
      { name: "Lechon Belly Roll", price: 400 },
      { name: "Crispy Pata", price: 900 },
      { name: "Pata Tim", price: 950 },
      { name: "Pork Embutido", price: 300 },
      { name: "Tokwa't Baboy", price: 420 },
      { name: "Spare Ribs", price: 350 },
      { name: "Bicol Express", variants: same(["Pork", "Fish"], 340) },
      { name: "Humba Pata", price: 400 },
      { name: "Pork Barbeque", price: 300 },
      { name: "Dinuguan", price: 320 },
      { name: "Crispy Pork Kare-Kare", price: 450 },
    ],
  },
  {
    name: "Seafoods",
    items: [
      { name: "Fish Steak Belly", variants: same(FISH_3, 340) },
      { name: "Fish Steak Laman", variants: same(FISH_3, 300) },
      { name: "Steamed Fish", variants: same(["Talakitok", "Lapu-Lapu"], 700) },
      { name: "Kinunot Stingray with Moringa", price: 320 },
      {
        name: "Steamed Crabs",
        description: "300 grams",
        variants: same(["Blue Crabs", "Mud Crabs"], 350),
      },
      { name: "Buttered Garlic Crabs", variants: same(["Mud Crab", "Blue Crab"], 320) },
      { name: "Ginataang Alimango with Veggies", price: 400 },
      { name: "Buttered Garlic Shrimp", price: 400 },
      { name: "Mixed Seafoods", description: "Crabs, shrimp, fish, squid & veggies", price: 600 },
      { name: "Sweet and Sour Lapu-Lapu", description: "500 grams", price: 700 },
    ],
  },
  {
    name: "Kambing",
    items: [
      { name: "Calderetang Kambing", price: 650 },
      { name: "Adobong Kambing", price: 550 },
      { name: "Papaitang Kambing", price: 250 },
      { name: "Kilawing Kambing", price: 320 },
      { name: "Sinampalukang Kambing", price: 320 },
    ],
  },
  {
    name: "Soups",
    items: [
      { name: "Sinigang sa Gabi (Pork)", variants: same(["Liempo", "Pata"], 350) },
      { name: "Shrimp Sinigang", price: 400 },
      {
        name: "Cocido with Buko",
        variants: same(["Tuna", "Malasugue Belly", "Tanguigue", "Lapu-Lapu", "Talakitok"], 400),
      },
      { name: "Crab and Corn Soup", price: 180 },
      { name: "Chicken Tinola", price: 450 },
      { name: "Beef Bulalo", description: "With 2 cups rice", price: 500 },
    ],
  },
  {
    name: "Vegetables",
    items: [
      { name: "Pinangat", price: 180 },
      { name: "Chopsuey", price: 340 },
      { name: "Insaladang Pako", price: 150 },
      { name: "Insaladang Ampalaya", price: 190 },
      { name: "Adobong Kangkong with Tokwa", price: 150 },
    ],
  },
  {
    name: "Pasta & Noodles",
    items: [
      { name: "Spaghetti", variants: sml(310, 600, 1100) },
      { name: "Carbonara", variants: sml(310, 700, 1500) },
      { name: "Bihon", variants: sml(320, 600, 1100) },
      { name: "Pancit Canton", variants: sml(320, 600, 1000) },
      { name: "Miki Bihon", variants: sml(320, 600, 1100) },
      { name: "Sotanghon", variants: sml(320, 700, 1500) },
      { name: "Lomi", variants: same(["Chicken", "Pork"], 160) },
    ],
  },
  {
    name: "Salads",
    items: [
      { name: "Mango Salad", price: 300 },
      { name: "Chef Salad", price: 310 },
      { name: "Pang Pang Salad", price: 310 },
    ],
  },
  {
    name: "Sandwiches & Bread",
    items: [
      { name: "Clubhouse Sandwich", price: 250 },
      { name: "Ham & Bacon Sandwich", price: 210 },
      { name: "Pang Pang Burger with Fries", price: 350 },
      { name: "Toasted Bread", price: 25 },
    ],
  },
  {
    name: "Sides",
    items: [
      { name: "Steamed Rice", variants: [["Cup", 30], ["Platter", 200]] },
      { name: "Garlic Rice", variants: [["Cup", 50], ["Platter", 300]] },
      { name: "Mashed Potato", price: 75 },
    ],
  },
  {
    name: "Shakes",
    items: [{ name: "Mango Shake", price: 160 }],
  },
  {
    name: "Soda",
    items: [
      { name: "Coke", variants: soda(85, 120) },
      { name: "Sprite", variants: soda(85, 120) },
      { name: "Royal", variants: soda(85, 120) },
      { name: "Coke Zero", variants: [["In-can", 90]] },
    ],
  },
  {
    name: "Beverages",
    items: [
      { name: "Hot Tea", price: 60 },
      { name: "Brewed Coffee", price: 60 },
      { name: "Pineapple Juice", price: 80 },
      { name: "Mango Juice", price: 80 },
      { name: "Four Seasons Juice", price: 80 },
      { name: "Iced Tea", variants: [["Glass", 50], ["Pitcher", 120]] },
      { name: "Calamansi Juice", price: 60 },
      { name: "Bottled Water", price: 35 },
    ],
  },
  {
    name: "Beers",
    items: [
      { name: "San Mig Light", variants: bottleBucket(85, 480) },
      { name: "San Mig Apple", variants: bottleBucket(85, 480) },
      { name: "San Mig Pilsen", variants: bottleBucket(85, 480) },
      { name: "San Mig Extra Light", variants: bottleBucket(85, 480) },
      { name: "Red Horse Stallion", variants: bottleBucket(85, 480) },
      { name: "Smirnoff", variants: bottleBucket(90, 500) },
      {
        name: "San Mig Premium Beers",
        description: "Superdry, All-Malt, Cerveza",
        variants: bottleBucket(100, 550),
      },
    ],
  },
  {
    name: "Hard Liquors",
    items: [
      { name: "Fundador Light", variants: [["700 ml", 700], ["1 Liter", 850]] },
      { name: "Fundador Double Light", price: 1000 },
      { name: "Fundador Ultra Smooth", price: 1200 },
      { name: "Fundador Solera", price: 1500 },
      { name: "Fundador Super Special", price: 750 },
      { name: "Alfonso Light", variants: [["700 ml", 600], ["1 Liter", 750]] },
      { name: "Club Emperador", variants: [["750 ml", 350], ["1.5 Liters", 500]] },
      { name: "Black Label", price: 2300 },
      { name: "Double Black", price: 3500 },
      { name: "Jack Daniel's", price: 2800 },
      { name: "Jameson", description: "1 Liter", price: 2800 },
      { name: "Chivas Regal", price: 3500 },
      { name: "Bacardi Gold", price: 1500 },
      { name: "Jim Beam Whiskey", price: 2200 },
      { name: "Bailey's Irish Cream", price: 1600 },
      { name: "El Hombre", price: 650 },
      { name: "Jose Cuervo", variants: [["700 ml", 1800], ["1 Liter", 2800]] },
      { name: "Bombay Sapphire Gin", price: 2000 },
      { name: "Tanqueray Gin", price: 1800 },
      { name: "Ketel One Vodka", price: 3000 },
      { name: "GSM Mojito", price: 450 },
      { name: "Soju", price: 200 },
      { name: "Gin Premium", price: 500 },
    ],
  },
  {
    name: "Wines",
    items: [
      { name: "Novelino", price: 750 },
      { name: "Hardy's Merlot", price: 1600 },
      { name: "Hardy's Shiraz", price: 1600 },
      { name: "Carlo Rossi", price: 750 },
    ],
  },
  {
    name: "Event Packages",
    items: [
      {
        name: "Premium Package (per pax)",
        description:
          "Min 60 pax. Choice of soup, appetizer, beef, pork, chicken, fish, vegetables, dessert & drinks",
        price: 899,
      },
      {
        name: "Package 1 (per pax)",
        description:
          "Crab & corn soup, oxtail kare-kare, pork steak, grilled fish (malasugue/tanguigue), pinangat, steamed rice, coffee jelly, iced tea",
        price: 700,
      },
      {
        name: "Package 2 (per pax)",
        description:
          "Pumpkin soup, pork caldereta, chicken cordon bleu, fish steak tuna, chopsuey, buko pandan, cucumber juice",
        price: 700,
      },
    ],
  },
];

// Generated with npm run ios:rules. Edit ios/Rules/kitchen.js and the shared rules.
var structuredClone = (value) => JSON.parse(JSON.stringify(value));
"use strict";
var myChefRules = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ios/Rules/crypto.js
  var require_crypto = __commonJS({
    "ios/Rules/crypto.js"(exports) {
      "use strict";
      exports.randomUUID = () => globalThis.myChefUUID();
      exports.createHash = (algorithm) => {
        if (algorithm !== "sha256") throw new Error("Expected SHA-256");
        let input = "";
        return {
          update(value) {
            input += value;
            return this;
          },
          digest(format) {
            if (format !== "hex") throw new Error("Expected hex");
            return globalThis.myChefDigest(input);
          }
        };
      };
    }
  });

  // shared/measures.js
  var require_measures = __commonJS({
    "shared/measures.js"(exports, module) {
      "use strict";
      var units = {
        cup: "cup",
        tbsp: "tablespoon",
        tsp: "teaspoon",
        slice: "slice",
        can: "can",
        clove: "clove",
        oz: "ounce",
        lb: "pound",
        g: "gram",
        kg: "kilogram",
        ml: "milliliter",
        l: "liter"
      };
      var names = {
        2: "half",
        3: "third",
        4: "quarter",
        6: "sixth",
        8: "eighth",
        12: "twelfth",
        16: "sixteenth"
      };
      var countable = /* @__PURE__ */ new Set([
        "egg",
        "banana",
        "carrot",
        "onion",
        "cucumber",
        "tortilla",
        "avocado",
        "bell pepper",
        "corn tortilla",
        "corn taco shell"
      ]);
      function kitchenNumber2(value, unit, aloud = false) {
        if ([
          "cup",
          "tbsp",
          "tsp",
          "count",
          "slice",
          "clove",
          "can",
          "oz",
          "lb"
        ].includes(unit)) {
          const whole = Math.floor(value);
          const part = value - whole;
          for (const den of [2, 3, 4, 6, 8, 12, 16]) {
            const n = Math.round(part * den);
            if (n <= 0 || n >= den || Math.abs(part - n / den) >= 1e-6) continue;
            if (aloud)
              return (whole ? whole + " and " : "") + (n === 1 ? "one" : n) + " " + names[den] + (n === 1 ? "" : "s");
            return (whole ? whole + " " : "") + n + "/" + den;
          }
        }
        return Number(value.toFixed(value > 0 && value < 1e-3 ? 6 : 3)).toString();
      }
      function measure2(item, multiplier = 1, aloud = false) {
        const q = item.quantity * multiplier;
        const number = kitchenNumber2(q, item.unit, aloud);
        if (item.unit === "count") return number;
        const unit = aloud ? units[item.unit] || item.unit : item.unit;
        const plural = (aloud || ["cup", "slice", "can", "clove"].includes(unit)) && q > 1;
        if (aloud && q > 0 && q < 1 && /\b(?:half|thirds?|quarters?|sixths?|eighths?|twelfths?|sixteenths?)$/.test(
          number
        )) {
          return number + (/^[aeiou]/i.test(unit) ? " of an " : " of a ") + unit;
        }
        return number + " " + unit + (plural ? "s" : "");
      }
      function formatItem2(item, aloud = false) {
        const { unit, name, quantity } = item;
        const spoken = aloud === true;
        const value = measure2(item, 1, spoken);
        if (unit === "count") {
          if (spoken && quantity < 1 && quantity > 0)
            return value + (/^[aeiou]/i.test(name) ? " of an " : " of a ") + name;
          const plural = name === "sweet potato" || name === "tomato" ? name + "es" : countable.has(name) ? name + "s" : name;
          return value + " " + (quantity > 1 ? plural : name);
        }
        const link = spoken || ["slice", "can", "clove", "cup", "tbsp", "tsp"].includes(unit);
        return value + (link ? " of " : " ") + name;
      }
      module.exports = { kitchenNumber: kitchenNumber2, measure: measure2, formatItem: formatItem2 };
    }
  });

  // backend/foods.json
  var require_foods = __commonJS({
    "backend/foods.json"(exports, module) {
      module.exports = {
        pasta: {
          unit: "oz",
          grams: 28.3495,
          cents: 12,
          aisle: "Pantry",
          fdc_id: 169736,
          reference: "Pasta, dry, enriched",
          per100g: {
            carbs: 74.67,
            kcal: 371,
            fat: 1.51,
            fiber: 3.2,
            protein: 13.04
          }
        },
        "tomato sauce": {
          unit: "cup",
          grams: 245,
          cents: 105,
          aisle: "Pantry",
          fdc_id: 170054,
          reference: "Tomato products, canned, sauce",
          per100g: {
            protein: 1.2,
            kcal: 24,
            fat: 0.3,
            carbs: 5.31,
            fiber: 1.5
          }
        },
        garlic: {
          unit: "clove",
          grams: 3,
          cents: 8,
          aisle: "Produce",
          fdc_id: 169230,
          reference: "Garlic, raw",
          per100g: {
            carbs: 33.06,
            kcal: 149,
            fiber: 2.1,
            protein: 6.36,
            fat: 0.5
          }
        },
        "olive oil": {
          unit: "tbsp",
          grams: 13.5,
          cents: 20,
          aisle: "Pantry",
          fdc_id: 171413,
          reference: "Oil, olive, salad or cooking",
          per100g: {
            fat: 100,
            carbs: 0,
            kcal: 884,
            protein: 0,
            fiber: 0
          }
        },
        "chicken breast": {
          unit: "lb",
          grams: 453.592,
          cents: 449,
          aisle: "Meat & seafood",
          fdc_id: 171077,
          reference: "Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw",
          per100g: {
            fat: 2.62,
            kcal: 120,
            protein: 22.5,
            carbs: 0,
            fiber: 0
          }
        },
        rice: {
          unit: "cup",
          grams: 185,
          cents: 55,
          aisle: "Pantry",
          fdc_id: 168877,
          reference: "Rice, white, long-grain, regular, raw, enriched",
          per100g: {
            fat: 0.66,
            carbs: 79.95,
            kcal: 365,
            protein: 7.13,
            fiber: 1.3
          }
        },
        broccoli: {
          unit: "cup",
          grams: 91,
          cents: 63,
          aisle: "Produce",
          fdc_id: 170379,
          reference: "Broccoli, raw",
          per100g: {
            carbs: 6.64,
            kcal: 34,
            fat: 0.37,
            protein: 2.82,
            fiber: 2.6
          }
        },
        salt: {
          unit: "tsp",
          grams: 6,
          cents: 2,
          aisle: "Pantry",
          fdc_id: 173468,
          reference: "Salt, table",
          per100g: {
            fiber: 0,
            protein: 0,
            fat: 0,
            carbs: 0,
            kcal: 0
          }
        },
        pepper: {
          unit: "tsp",
          grams: 2.3,
          cents: 9,
          aisle: "Pantry",
          fdc_id: 170931,
          reference: "Spices, pepper, black",
          per100g: {
            fat: 3.26,
            carbs: 63.95,
            kcal: 251,
            protein: 10.39,
            fiber: 25.3
          }
        },
        "romaine lettuce": {
          unit: "count",
          grams: 300,
          cents: 189,
          aisle: "Produce",
          fdc_id: 169247,
          reference: "Lettuce, cos or romaine, raw",
          per100g: {
            carbs: 3.29,
            kcal: 17,
            fat: 0.3,
            fiber: 2.1,
            protein: 1.23
          }
        },
        croutons: {
          unit: "cup",
          grams: 30,
          cents: 75,
          aisle: "Pantry",
          fdc_id: 172751,
          reference: "Croutons, plain",
          per100g: {
            fat: 6.6,
            carbs: 73.5,
            kcal: 407,
            protein: 11.9,
            fiber: 5.1
          }
        },
        parmesan: {
          unit: "cup",
          grams: 100,
          cents: 295,
          aisle: "Dairy & eggs",
          fdc_id: 171247,
          reference: "Cheese, parmesan, grated",
          per100g: {
            fat: 27.84,
            carbs: 13.91,
            kcal: 420,
            protein: 28.42,
            fiber: 0
          }
        },
        "caesar dressing": {
          unit: "cup",
          grams: 235,
          cents: 185,
          aisle: "Pantry",
          fdc_id: 169055,
          reference: "Salad dressing, caesar dressing, regular",
          per100g: {
            fat: 57.85,
            carbs: 3.3,
            kcal: 542,
            fiber: 0.5,
            protein: 2.17
          }
        },
        "soy sauce": {
          unit: "tbsp",
          grams: 16,
          cents: 9,
          aisle: "Pantry",
          fdc_id: 174277,
          reference: "Soy sauce made from soy and wheat (shoyu)",
          per100g: {
            fat: 0.57,
            carbs: 4.93,
            protein: 8.14,
            kcal: 53,
            fiber: 0.8
          }
        },
        tofu: {
          unit: "oz",
          grams: 28.3495,
          cents: 17,
          aisle: "Chilled",
          fdc_id: 172475,
          reference: "Tofu, raw, firm, prepared with calcium sulfate",
          per100g: {
            fiber: 2.3,
            carbs: 2.78,
            kcal: 144,
            protein: 17.27,
            fat: 8.72
          }
        },
        carrot: {
          unit: "count",
          grams: 61,
          cents: 22,
          aisle: "Produce",
          fdc_id: 170393,
          reference: "Carrots, raw",
          per100g: {
            protein: 0.93,
            fat: 0.24,
            carbs: 9.58,
            kcal: 41,
            fiber: 2.8
          }
        },
        "ground beef": {
          unit: "lb",
          grams: 453.592,
          cents: 579,
          aisle: "Meat & seafood",
          fdc_id: 174030,
          reference: "Beef, ground, 90% lean meat / 10% fat, raw",
          per100g: {
            fat: 10,
            carbs: 0,
            protein: 20,
            fiber: 0,
            kcal: 176
          }
        },
        "corn taco shell": {
          unit: "count",
          grams: 13,
          cents: 22,
          aisle: "Pantry",
          fdc_id: 172800,
          reference: "Taco shells, baked",
          per100g: {
            fat: 21.79,
            carbs: 63.49,
            kcal: 476,
            fiber: 6.7,
            protein: 6.41
          }
        },
        cheese: {
          unit: "cup",
          grams: 113,
          cents: 149,
          aisle: "Dairy & eggs",
          fdc_id: 173414,
          reference: "Cheese, cheddar (Includes foods for USDA's Food Distribution Program)",
          per100g: {
            carbs: 3.37,
            kcal: 403,
            protein: 22.87,
            fat: 33.31,
            fiber: 0
          }
        },
        lettuce: {
          unit: "cup",
          grams: 72,
          cents: 37,
          aisle: "Produce",
          fdc_id: 169248,
          reference: "Lettuce, iceberg (includes crisphead types), raw",
          per100g: {
            carbs: 2.97,
            kcal: 14,
            fiber: 1.2,
            protein: 0.9,
            fat: 0.14
          }
        },
        salsa: {
          unit: "cup",
          grams: 259,
          cents: 149,
          aisle: "Pantry",
          fdc_id: 174524,
          reference: "Sauce, salsa, ready-to-serve",
          per100g: {
            fiber: 1.9,
            protein: 1.52,
            carbs: 6.64,
            kcal: 29,
            fat: 0.17
          }
        },
        cumin: {
          unit: "tsp",
          grams: 2.1,
          cents: 10,
          aisle: "Pantry",
          fdc_id: 170923,
          reference: "Spices, cumin seed",
          per100g: {
            protein: 17.81,
            fiber: 10.5,
            fat: 22.27,
            carbs: 44.24,
            kcal: 375
          }
        },
        egg: {
          unit: "count",
          grams: 50,
          cents: 30,
          aisle: "Dairy & eggs",
          fdc_id: 171287,
          reference: "Egg, whole, raw, fresh",
          per100g: {
            kcal: 143,
            protein: 12.56,
            fat: 9.51,
            carbs: 0.72,
            fiber: 0
          }
        },
        butter: {
          unit: "tbsp",
          grams: 14.2,
          cents: 14,
          aisle: "Dairy & eggs",
          fdc_id: 173410,
          reference: "Butter, salted",
          per100g: {
            fiber: 0,
            kcal: 717,
            fat: 81.11,
            carbs: 0.06,
            protein: 0.85
          }
        },
        milk: {
          unit: "cup",
          grams: 244,
          cents: 33,
          aisle: "Dairy & eggs",
          fdc_id: 171265,
          reference: "Milk, whole, 3.25% milkfat, with added vitamin D",
          per100g: {
            fat: 3.25,
            carbs: 4.8,
            kcal: 61,
            fiber: 0,
            protein: 3.15
          }
        },
        oats: {
          unit: "cup",
          grams: 81,
          cents: 41,
          aisle: "Pantry",
          fdc_id: 173904,
          reference: "Cereals, oats, regular and quick, not fortified, dry",
          per100g: {
            fiber: 10.1,
            fat: 6.52,
            carbs: 67.7,
            kcal: 379,
            protein: 13.15
          }
        },
        banana: {
          unit: "count",
          grams: 118,
          cents: 25,
          aisle: "Produce",
          fdc_id: 173944,
          reference: "Bananas, raw",
          per100g: {
            carbs: 22.84,
            kcal: 89,
            fiber: 2.6,
            protein: 1.09,
            fat: 0.33
          }
        },
        honey: {
          unit: "tbsp",
          grams: 21,
          cents: 25,
          aisle: "Pantry",
          fdc_id: 169640,
          reference: "Honey",
          per100g: {
            protein: 0.3,
            fiber: 0.2,
            fat: 0,
            carbs: 82.4,
            kcal: 304
          }
        },
        turkey: {
          unit: "oz",
          grams: 28.3495,
          cents: 48,
          aisle: "Meat & seafood",
          fdc_id: 172941,
          reference: "Turkey breast, sliced, prepackaged",
          per100g: {
            fat: 3.77,
            carbs: 2.2,
            kcal: 106,
            protein: 14.81,
            fiber: 0
          }
        },
        bread: {
          unit: "slice",
          grams: 28,
          cents: 18,
          aisle: "Bakery",
          fdc_id: 172688,
          reference: "Bread, whole-wheat, commercially prepared",
          per100g: {
            fat: 3.5,
            carbs: 42.71,
            kcal: 252,
            protein: 12.45,
            fiber: 6
          }
        },
        tomato: {
          unit: "count",
          grams: 123,
          cents: 62,
          aisle: "Produce",
          fdc_id: 170457,
          reference: "Tomatoes, red, ripe, raw, year round average",
          per100g: {
            carbs: 3.89,
            kcal: 18,
            fat: 0.2,
            fiber: 1.2,
            protein: 0.88
          }
        },
        mustard: {
          unit: "tbsp",
          grams: 15,
          cents: 9,
          aisle: "Pantry",
          fdc_id: 172234,
          reference: "Mustard, prepared, yellow",
          per100g: {
            protein: 3.74,
            fiber: 4,
            fat: 3.34,
            carbs: 5.83,
            kcal: 60
          }
        },
        tortilla: {
          unit: "count",
          grams: 49,
          cents: 32,
          aisle: "Bakery",
          fdc_id: 167535,
          reference: "Tortillas, ready-to-bake or -fry, flour, shelf stable",
          per100g: {
            fat: 7.58,
            carbs: 49.27,
            kcal: 297,
            protein: 8.01,
            fiber: 2.4
          }
        },
        hummus: {
          unit: "cup",
          grams: 246,
          cents: 299,
          aisle: "Chilled",
          fdc_id: 174289,
          reference: "Hummus, commercial",
          per100g: {
            protein: 7.78,
            fiber: 5.5,
            fat: 17.82,
            carbs: 15,
            kcal: 237
          }
        },
        cucumber: {
          unit: "count",
          grams: 201,
          cents: 85,
          aisle: "Produce",
          fdc_id: 168409,
          reference: "Cucumber, with peel, raw",
          per100g: {
            carbs: 3.63,
            kcal: 15,
            fat: 0.11,
            fiber: 0.5,
            protein: 0.65
          }
        },
        "bell pepper": {
          unit: "count",
          grams: 119,
          cents: 105,
          aisle: "Produce",
          fdc_id: 170108,
          reference: "Peppers, sweet, red, raw",
          per100g: {
            fiber: 2.1,
            kcal: 26,
            carbs: 6.03,
            protein: 0.99,
            fat: 0.3
          }
        },
        spinach: {
          unit: "cup",
          grams: 30,
          cents: 39,
          aisle: "Produce",
          fdc_id: 168462,
          reference: "Spinach, raw",
          per100g: {
            protein: 2.86,
            fiber: 2.2,
            fat: 0.39,
            carbs: 3.63,
            kcal: 23
          }
        },
        "black beans": {
          unit: "oz",
          grams: 28.3495,
          cents: 8,
          aisle: "Pantry",
          fdc_id: 175238,
          reference: "Beans, black, mature seeds, canned, low sodium",
          per100g: {
            protein: 6.03,
            fiber: 6.9,
            fat: 0.29,
            carbs: 16.55,
            kcal: 91
          }
        },
        chickpeas: {
          unit: "oz",
          grams: 17,
          cents: 8,
          aisle: "Pantry",
          fdc_id: 173801,
          reference: "Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained, rinsed in tap water",
          per100g: {
            fat: 2.47,
            carbs: 22.87,
            kcal: 138,
            protein: 7.04,
            fiber: 6.3
          }
        },
        "red lentils": {
          unit: "cup",
          grams: 192,
          cents: 99,
          aisle: "Pantry",
          fdc_id: 172420,
          reference: "Lentils, raw",
          per100g: {
            fat: 1.06,
            fiber: 10.7,
            protein: 24.63,
            carbs: 63.35,
            kcal: 352
          }
        },
        "lemon juice": {
          unit: "tbsp",
          grams: 15,
          cents: 12,
          aisle: "Produce",
          fdc_id: 167747,
          reference: "Lemon juice, raw",
          per100g: {
            protein: 0.35,
            fiber: 0.3,
            fat: 0.24,
            carbs: 6.9,
            kcal: 22
          }
        },
        "white beans": {
          unit: "oz",
          grams: 28.3495,
          cents: 8,
          aisle: "Pantry",
          fdc_id: 175204,
          reference: "Beans, white, mature seeds, canned",
          per100g: {
            carbs: 21.2,
            kcal: 114,
            fat: 0.29,
            fiber: 4.8,
            protein: 7.26
          }
        },
        corn: {
          unit: "cup",
          grams: 164,
          cents: 72,
          aisle: "Pantry",
          fdc_id: 169214,
          reference: "Corn, sweet, yellow, canned, whole kernel, drained solids",
          per100g: {
            fat: 1.22,
            carbs: 14.34,
            kcal: 67,
            fiber: 2,
            protein: 2.29
          }
        },
        "sweet potato": {
          unit: "lb",
          grams: 453.592,
          cents: 125,
          aisle: "Produce",
          fdc_id: 168482,
          reference: "Sweet potato, raw, unprepared (Includes foods for USDA's Food Distribution Program)",
          per100g: {
            fiber: 3,
            carbs: 20.12,
            kcal: 86,
            fat: 0.05,
            protein: 1.57
          }
        },
        peas: {
          unit: "cup",
          grams: 134,
          cents: 59,
          aisle: "Frozen",
          fdc_id: 170016,
          reference: "Peas, green, frozen, unprepared (Includes foods for USDA's Food Distribution Program)",
          per100g: {
            fat: 0.4,
            carbs: 13.62,
            kcal: 77,
            protein: 5.22,
            fiber: 4.5
          }
        },
        salmon: {
          unit: "oz",
          grams: 28.3495,
          cents: 79,
          aisle: "Meat & seafood",
          fdc_id: 175167,
          reference: "Fish, salmon, Atlantic, farmed, raw",
          per100g: {
            kcal: 208,
            fat: 13.42,
            protein: 20.42,
            fiber: 0,
            carbs: 0
          }
        },
        paprika: {
          unit: "tsp",
          grams: 2.3,
          cents: 11,
          aisle: "Pantry",
          fdc_id: 171329,
          reference: "Spices, paprika",
          per100g: {
            fiber: 34.9,
            protein: 14.14,
            fat: 12.89,
            carbs: 53.99,
            kcal: 282
          }
        },
        ginger: {
          unit: "tsp",
          grams: 2,
          cents: 8,
          aisle: "Produce",
          fdc_id: 169231,
          reference: "Ginger root, raw",
          per100g: {
            fat: 0.75,
            protein: 1.82,
            carbs: 17.77,
            kcal: 80,
            fiber: 2
          }
        },
        onion: {
          unit: "count",
          grams: 110,
          cents: 45,
          aisle: "Produce",
          fdc_id: 17e4,
          reference: "Onions, raw",
          per100g: {
            fat: 0.1,
            carbs: 9.34,
            kcal: 40,
            protein: 1.1,
            fiber: 1.7
          }
        },
        turmeric: {
          unit: "tsp",
          grams: 3,
          cents: 13,
          aisle: "Pantry",
          fdc_id: 172231,
          reference: "Spices, turmeric, ground",
          per100g: {
            fat: 3.25,
            carbs: 67.14,
            kcal: 312,
            protein: 9.68,
            fiber: 22.7
          }
        },
        avocado: {
          unit: "count",
          grams: 136,
          cents: 125,
          aisle: "Produce",
          fdc_id: 171705,
          reference: "Avocados, raw, all commercial varieties",
          per100g: {
            protein: 2,
            fiber: 6.7,
            fat: 14.66,
            carbs: 8.53,
            kcal: 160
          }
        },
        "corn tortilla": {
          unit: "count",
          grams: 24,
          cents: 15,
          aisle: "Bakery",
          fdc_id: 175036,
          reference: "Tortillas, ready-to-bake or -fry, corn",
          per100g: {
            protein: 5.7,
            fiber: 6.3,
            fat: 2.85,
            carbs: 44.64,
            kcal: 218
          }
        },
        shrimp: {
          unit: "oz",
          grams: 28.3495,
          cents: 65,
          aisle: "Meat & seafood",
          fdc_id: 175179,
          reference: "Crustaceans, shrimp, raw",
          per100g: {
            fat: 0.51,
            carbs: 0,
            kcal: 85,
            protein: 20.1
          }
        },
        parsley: {
          unit: "tbsp",
          grams: 4,
          cents: 10,
          aisle: "Produce",
          fdc_id: 170416,
          reference: "Parsley, fresh",
          per100g: {
            carbs: 6.33,
            kcal: 36,
            fat: 0.79,
            protein: 2.97,
            fiber: 3.3
          }
        },
        "coconut milk": {
          unit: "cup",
          grams: 226,
          cents: 120,
          aisle: "Pantry",
          fdc_id: 170173,
          reference: "Nuts, coconut milk, canned (liquid expressed from grated meat and water)",
          per100g: {
            fat: 21.33,
            carbs: 2.81,
            kcal: 197,
            protein: 2.02
          }
        },
        "peanut butter": {
          unit: "tbsp",
          grams: 16,
          cents: 16,
          aisle: "Pantry",
          fdc_id: 174266,
          reference: "Peanut butter, smooth style, with salt (Includes foods for USDA's Food Distribution Program)",
          per100g: {
            fiber: 5,
            protein: 22.21,
            fat: 51.36,
            carbs: 22.31,
            kcal: 598
          }
        },
        feta: {
          unit: "cup",
          grams: 150,
          cents: 345,
          aisle: "Dairy & eggs",
          fdc_id: 173420,
          reference: "Cheese, feta",
          per100g: {
            fat: 21.49,
            carbs: 3.88,
            kcal: 265,
            protein: 14.21,
            fiber: 0
          }
        },
        basil: {
          unit: "cup",
          grams: 24,
          cents: 199,
          aisle: "Produce",
          fdc_id: 172232,
          reference: "Basil, fresh",
          per100g: {
            fat: 0.64,
            carbs: 2.65,
            kcal: 23,
            fiber: 1.6,
            protein: 3.15
          }
        },
        mozzarella: {
          unit: "oz",
          grams: 28.3495,
          cents: 38,
          aisle: "Dairy & eggs",
          fdc_id: 170845,
          reference: "Cheese, mozzarella, whole milk",
          per100g: {
            protein: 22.17,
            fat: 22.14,
            carbs: 2.4,
            kcal: 299,
            fiber: 0
          }
        },
        "sesame seeds": {
          unit: "tsp",
          grams: 3,
          cents: 8,
          aisle: "Pantry",
          fdc_id: 170151,
          reference: "Seeds, sesame seeds, whole, roasted and toasted",
          per100g: {
            fat: 48,
            carbs: 25.74,
            kcal: 565,
            protein: 16.96,
            fiber: 14
          }
        },
        "kidney beans": {
          unit: "oz",
          grams: 17,
          cents: 8,
          aisle: "Pantry",
          fdc_id: 174285,
          reference: "Beans, kidney, red, mature seeds, canned, drained solids",
          per100g: {
            fat: 1.05,
            carbs: 21.49,
            kcal: 124,
            protein: 7.98,
            fiber: 5.5
          }
        },
        "ground turkey": {
          unit: "lb",
          grams: 453.592,
          cents: 499,
          aisle: "Meat & seafood",
          fdc_id: 171505,
          reference: "Turkey, Ground, raw",
          per100g: {
            fat: 7.66,
            protein: 19.66,
            kcal: 148,
            carbs: 0,
            fiber: 0
          }
        },
        mushrooms: {
          unit: "oz",
          grams: 28.3495,
          cents: 29,
          aisle: "Produce",
          fdc_id: 169251,
          reference: "Mushrooms, white, raw",
          per100g: {
            fiber: 1,
            fat: 0.34,
            protein: 3.09,
            carbs: 3.26,
            kcal: 22
          }
        },
        cream: {
          unit: "cup",
          grams: 238,
          cents: 190,
          aisle: "Dairy & eggs",
          fdc_id: 170859,
          reference: "Cream, fluid, heavy whipping",
          per100g: {
            fat: 36.08,
            kcal: 340,
            protein: 2.84,
            fiber: 0,
            carbs: 2.84
          }
        },
        "pinto beans": {
          unit: "oz",
          grams: 17,
          cents: 8,
          aisle: "Pantry",
          fdc_id: 173797,
          reference: "Beans, pinto, mature seeds, canned, drained solids, rinsed in tap water",
          per100g: {
            fat: 0.97,
            carbs: 20.77,
            kcal: 117,
            protein: 7.04
          }
        },
        kale: {
          unit: "cup",
          grams: 67,
          cents: 49,
          aisle: "Produce",
          fdc_id: 168421,
          reference: "Kale, raw",
          per100g: {
            protein: 2.92,
            fiber: 4.1,
            fat: 1.49,
            carbs: 4.42,
            kcal: 35
          }
        },
        "rice noodles": {
          unit: "oz",
          grams: 28.3495,
          cents: 29,
          aisle: "Pantry",
          fdc_id: 169742,
          reference: "Rice noodles, dry",
          per100g: {
            fat: 0.56,
            kcal: 364,
            fiber: 1.6,
            protein: 5.95,
            carbs: 80.18
          }
        },
        zucchini: {
          unit: "count",
          grams: 196,
          cents: 85,
          aisle: "Produce",
          fdc_id: 169291,
          reference: "Squash, summer, zucchini, includes skin, raw",
          per100g: {
            fat: 0.32,
            carbs: 3.11,
            kcal: 17,
            fiber: 1,
            protein: 1.21
          }
        }
      };
    }
  });

  // backend/meal-domain.js
  var require_meal_domain = __commonJS({
    "backend/meal-domain.js"(exports, module) {
      "use strict";
      var { randomUUID } = require_crypto();
      var InputError = class extends Error {
        constructor(message, status = 400) {
          super(message);
          this.name = "InputError";
          this.status = status;
        }
      };
      var units = {
        count: ["count", 1],
        clove: ["clove", 1],
        slice: ["slice", 1],
        can: ["can", 1],
        cup: ["volume", 48],
        tbsp: ["volume", 3],
        tsp: ["volume", 1],
        ml: ["volume", 1 / 4.92892159375],
        l: ["volume", 1e3 / 4.92892159375],
        g: ["mass", 1],
        kg: ["mass", 1e3],
        oz: ["mass", 28.349523125],
        lb: ["mass", 453.59237]
      };
      var unitAliases = {
        "": "count",
        item: "count",
        items: "count",
        cups: "cup",
        cloves: "clove",
        slices: "slice",
        cans: "can",
        tablespoons: "tbsp",
        tablespoon: "tbsp",
        teaspoons: "tsp",
        teaspoon: "tsp",
        gram: "g",
        kilogram: "kg",
        ounce: "oz",
        pound: "lb",
        liter: "l",
        milliliter: "ml",
        grams: "g",
        kilograms: "kg",
        ounces: "oz",
        pounds: "lb",
        lbs: "lb",
        liters: "l",
        milliliters: "ml"
      };
      var nameAliases = {
        eggs: "egg",
        bananas: "banana",
        carrots: "carrot",
        tomatoes: "tomato",
        "bell peppers": "bell pepper",
        "chicken breasts": "chicken breast",
        "garlic cloves": "garlic",
        "cloves garlic": "garlic",
        "white rice": "rice",
        "uncooked rice": "rice",
        "dry rice": "rice",
        "olive oils": "olive oil",
        "red lentil": "red lentils",
        chickpea: "chickpeas",
        "black bean": "black beans",
        "white bean": "white beans",
        "pinto bean": "pinto beans",
        "kidney bean": "kidney beans",
        "sweet potatoes": "sweet potato",
        onions: "onion",
        cucumbers: "cucumber",
        avocados: "avocado",
        mushroom: "mushrooms",
        "corn tortillas": "corn tortilla",
        tortillas: "tortilla",
        "sesame seed": "sesame seeds"
      };
      function normalizeName(value) {
        const text2 = String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
        return Object.hasOwn(nameAliases, text2) ? nameAliases[text2] : text2;
      }
      function normalizeUnit(value) {
        const text2 = String(value ?? "count").trim().toLowerCase();
        return Object.hasOwn(unitAliases, text2) ? unitAliases[text2] : text2;
      }
      function text(value, label, max = 80) {
        if (typeof value !== "string" || !value.trim() || value.trim().length > max || /[\x00-\x1f<>]/.test(value))
          throw new InputError(
            `${label} must contain 1-${max} plain-text characters.`
          );
        return value.trim();
      }
      function number(value, label, min, max, integer = false) {
        if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || integer && !Number.isInteger(value))
          throw new InputError(
            `${label} must be ${integer ? "a whole number " : ""}between ${min} and ${max}.`
          );
        return value;
      }
      function ingredient(value) {
        if (!value || typeof value !== "object" || Array.isArray(value))
          throw new InputError("Enter an ingredient name, quantity, and unit.");
        const name = normalizeName(text(value.name, "Ingredient name"));
        const unit = normalizeUnit(value.unit);
        if (!Object.hasOwn(units, unit))
          throw new InputError(
            "Choose a supported unit. Package sizes such as cans stay separate from weights."
          );
        return {
          name,
          quantity: number(value.quantity, "Quantity", 1e-3, 1e5),
          unit
        };
      }
      var round = (n) => Math.round((n + Number.EPSILON) * 1e6) / 1e6;
      var { formatItem: formatItem2 } = require_measures();
      function ingredientKey(item) {
        return `${normalizeName(item.name)}|${units[normalizeUnit(item.unit)]?.[0] || item.unit}`;
      }
      function addPantry(pantry, value) {
        const item = ingredient(value);
        if (value.use_first != null && typeof value.use_first !== "boolean")
          throw new InputError("Choose whether to use this item first.");
        if (value.use_first) item.use_first = true;
        const existing = pantry.find(
          (entry) => entry.quantity != null && ingredientKey(entry) === ingredientKey(item)
        );
        if (existing) {
          if (item.use_first) existing.use_first = true;
          existing.quantity = round(
            existing.quantity + item.quantity * units[item.unit][1] / units[existing.unit][1]
          );
        } else pantry.push({ ...item, id: randomUUID() });
        return pantry.filter(
          (entry) => entry.quantity != null || normalizeName(entry.name) !== item.name
        );
      }
      var diets = ["vegetarian", "vegan", "gluten-free"];
      var exclusionGroups = {
        milk: ["milk"],
        dairy: ["milk"],
        egg: ["egg"],
        eggs: ["egg"],
        soy: ["soy"],
        wheat: ["wheat"],
        gluten: ["wheat", "gluten"],
        peanut: ["peanut"],
        peanuts: ["peanut"],
        "tree nuts": ["tree nuts"],
        nuts: ["tree nuts", "peanut"],
        shellfish: ["shellfish"],
        fish: ["fish"],
        sesame: ["sesame"]
      };
      var families = {
        tomato: ["tomato sauce", "salsa"],
        rice: ["rice noodles"],
        turkey: ["ground turkey"],
        lettuce: ["romaine lettuce"],
        cheese: ["parmesan", "feta", "mozzarella", "caesar dressing"],
        parmesan: ["caesar dressing"],
        bread: ["croutons"],
        beans: ["white beans", "kidney beans", "black beans", "pinto beans"],
        "sesame seeds": ["hummus"],
        coconut: ["coconut milk"],
        lemon: ["lemon juice"],
        corn: ["corn taco shell", "corn tortilla"],
        chickpeas: ["hummus"],
        garlic: ["hummus", "salsa", "caesar dressing"],
        onion: ["salsa"],
        tortilla: ["corn tortilla"],
        chicken: ["chicken breast"],
        beef: ["ground beef"]
      };
      function ingredientMatches(value, name) {
        const key = normalizeName(value);
        return key === name || Object.hasOwn(families, name) && families[name].includes(key);
      }
      function normalizeRestriction(value) {
        return normalizeName(String(value).replace(/^(no|without)\s+/i, ""));
      }
      function preferences(payload, recipes) {
        const selected = payload.dietary_preferences;
        const excluded = payload.dietary_restrictions;
        if (!Array.isArray(selected) || !Array.isArray(excluded) || selected.length > 3 || excluded.length > 30)
          throw new InputError(
            "Choose dietary settings and up to 30 ingredient exclusions."
          );
        if (selected.some((tag) => !diets.includes(tag)))
          throw new InputError(
            "Supported diets are vegetarian, vegan, and gluten-free."
          );
        const names = new Set(
          recipes.flatMap((r) => r.ingredients.map((i) => normalizeName(i.name)))
        );
        const restrictions = [
          ...new Set(
            excluded.map((item) => normalizeRestriction(text(item, "Exclusion")))
          )
        ];
        const unknown = restrictions.filter(
          (name) => !Object.hasOwn(exclusionGroups, name) && !Object.hasOwn(families, name) && !Object.hasOwn(require_foods(), name) && !names.has(name)
        );
        if (unknown.length)
          throw new InputError(
            `Unrecognized exclusion: ${unknown.join(", ")}. Choose a suggested ingredient or group so it can be checked reliably.`
          );
        return {
          dietary_preferences: [...new Set(selected)],
          dietary_restrictions: restrictions
        };
      }
      function forPlan(user, plan) {
        if (!plan?.filters) return user;
        const union = (key) => [
          .../* @__PURE__ */ new Set([...user[key] || [], ...plan.filters[key] || []])
        ];
        return {
          ...user,
          dietary_preferences: union("dietary_preferences"),
          dietary_restrictions: union("dietary_restrictions")
        };
      }
      function matchesDiet(recipe, user) {
        if (!recipe.base_servings || !recipe.ingredients.every((i) => typeof i === "object" && i.quantity > 0))
          return false;
        if (!(user.dietary_preferences || []).every(
          (tag) => recipe.dietary_tags.includes(tag)
        ))
          return false;
        return (user.dietary_restrictions || []).every((value) => {
          const name = normalizeRestriction(value);
          return recipe.ingredients.every(
            (i) => !ingredientMatches(i.name, name) && !(Object.hasOwn(exclusionGroups, name) ? exclusionGroups[name] : []).some((tag) => (i.allergens || []).includes(tag))
          );
        });
      }
      function eligible(recipe, user, maxMinutes = 180) {
        return recipe.meal_type === "dinner" && recipe.prep_time_minutes <= maxMinutes && matchesDiet(recipe, user);
      }
      function matchingRecipes(recipes, user, minutes) {
        preferences(
          {
            dietary_preferences: user.dietary_preferences || [],
            dietary_restrictions: user.dietary_restrictions || []
          },
          recipes
        );
        return recipes.filter((recipe) => eligible(recipe, user, minutes));
      }
      function chooseRecipe(candidates, user, used = [], excluding = null) {
        const available = candidates.filter((recipe) => recipe.id !== excluding);
        if (!available.length)
          throw new InputError(
            "No other dinner matches your saved dietary settings and cooking time. Keep this meal or adjust your settings.",
            422
          );
        return available.map((recipe) => ({
          recipe,
          score: used.filter((id) => id === recipe.id).length * -100 + ((user.favorites || []).includes(recipe.id) ? 10 : 0) + recipe.ingredients.filter(
            (i) => user.pantry.some(
              (p) => p.quantity > 0 && ingredientKey(p) === ingredientKey(i)
            )
          ).length
        })).sort((a, b) => b.score - a.score)[0].recipe;
      }
      function dateString(value) {
        if (typeof value !== "string" || !/^20\d\d-\d\d-\d\d$/.test(value))
          throw new InputError("Choose a valid start date between 2000 and 2099.");
        const date = /* @__PURE__ */ new Date(`${value}T12:00:00Z`);
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value)
          throw new InputError("Choose a valid start date.");
        return date;
      }
      function batchPattern(days, leftovers, pattern) {
        if (pattern === void 0)
          return (leftovers ? "cl" : "c").repeat(days).slice(0, days);
        if (typeof pattern !== "string" || pattern.length !== days || !/^c[cl]{0,6}$/.test(pattern) || pattern.includes("ll") || pattern.includes("l") !== leftovers)
          throw new InputError("Choose a cooking day before each leftover night.");
        return pattern;
      }
      function syncPlan(plan) {
        for (const entry of plan.entries) {
          if (entry.kind === "cook")
            entry.servings = plan.completions?.[entry.id]?.servings ?? plan.servings * (1 + plan.entries.filter((e) => e.source_entry_id === entry.id).length);
          else {
            const source = plan.entries.find((e) => e.id === entry.source_entry_id);
            entry.recipe_id = source.recipe_id;
            entry.servings = plan.servings;
          }
        }
        for (const entry of plan.entries) {
          const progress = plan.progress?.[entry.id];
          if (progress && (progress.recipe_id !== entry.recipe_id || progress.servings !== entry.servings))
            delete plan.progress[entry.id];
        }
        plan.recipe_ids = plan.entries.map((e) => e.recipe_id);
        return plan;
      }
      function generatePlan(payload, user, recipes) {
        const date = dateString(payload.start_date);
        const days = number(payload.days, "Dinners", 1, 7, true);
        const servings = number(payload.servings, "People", 1, 8, true);
        const max = number(payload.max_minutes, "Cooking time", 10, 120, true);
        if (typeof payload.leftovers !== "boolean")
          throw new InputError("Choose whether to plan leftovers.");
        const pattern = batchPattern(days, payload.leftovers, payload.pattern);
        const candidates = matchingRecipes(recipes, user, max);
        if (!candidates.length)
          throw new InputError(
            "No dinners match all your saved dietary settings and cooking time. Adjust your settings or allow more time. Your exclusions have been kept.",
            422
          );
        const plan = {
          id: randomUUID(),
          version: 1,
          start_date: payload.start_date,
          servings,
          max_minutes: max,
          entries: [],
          checked: [],
          progress: {},
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        for (let index = 0; index < days; index++) {
          const day = new Date(date);
          day.setUTCDate(date.getUTCDate() + index);
          if (day.getUTCFullYear() > 2099)
            throw new InputError("The plan must end before 2100.");
          const previous = plan.entries.at(-1);
          const leftover = pattern[index] === "l";
          plan.entries.push({
            id: randomUUID(),
            date: day.toISOString().slice(0, 10),
            kind: leftover ? "leftover" : "cook",
            recipe_id: leftover ? previous.recipe_id : chooseRecipe(
              candidates,
              user,
              plan.entries.map((e) => e.recipe_id)
            ).id,
            source_entry_id: leftover ? previous.id : null,
            locked: false
          });
        }
        return syncPlan(plan);
      }
      function planFrom(user, id) {
        const plan = user.meal_plans.find((p) => p.id === id);
        if (!plan) throw new InputError("Meal plan not found.", 404);
        if (!plan.entries)
          throw new InputError(
            "This is an older plan. Create a dinner plan to use quantities and cooking progress.",
            409
          );
        return plan;
      }
      function checkVersion(plan, value) {
        if (value !== plan.version)
          throw new InputError(
            "This plan changed in another tab. Reload it before editing again.",
            409
          );
      }
      function swapPlan(plan, payload, user, recipes, auto = false) {
        checkVersion(plan, payload.version);
        const entry = plan.entries.find((e) => e.id === payload.entry_id);
        if (!entry) throw new InputError("Dinner not found.", 404);
        if (entry.kind === "leftover")
          throw new InputError(
            "Swap the original cooking day to change its leftovers."
          );
        if (plan.completions?.[entry.id])
          throw new InputError(
            "This dinner is already finished. Undo it before changing the recipe.",
            409
          );
        if (entry.locked)
          throw new InputError("Unlock this dinner before swapping it.", 409);
        const candidates = matchingRecipes(
          recipes,
          forPlan(user, plan),
          plan.max_minutes
        );
        const recipe = auto ? chooseRecipe(candidates, user, plan.recipe_ids, entry.recipe_id) : candidates.find((r) => r.id === payload.new_recipe_id);
        if (!recipe)
          throw new InputError(
            "That dinner does not match your saved dietary settings or cooking time.",
            422
          );
        if (entry.recipe_id !== recipe.id) plan.checked = [];
        entry.recipe_id = recipe.id;
        plan.version++;
        return syncPlan(plan);
      }
      function shoppingList(plan, recipes, pantry, manual) {
        const totals = /* @__PURE__ */ new Map();
        for (const entry of plan.entries.filter(
          (e) => e.kind === "cook" && !plan.completions?.[e.id]
        )) {
          const recipe = recipes.find((r) => r.id === entry.recipe_id);
          if (!recipe?.base_servings)
            throw new InputError(
              "A recipe is unavailable. Swap that dinner before shopping.",
              409
            );
          for (const i of recipe.ingredients) {
            const key = ingredientKey(i);
            const item = totals.get(key) || {
              name: i.name,
              quantity: 0,
              unit: i.unit,
              sources: []
            };
            item.quantity += i.quantity * entry.servings / recipe.base_servings * units[i.unit][1] / units[item.unit][1];
            item.sources.push(recipe.name);
            totals.set(key, item);
          }
        }
        const shopping = [], covered = [];
        function result(item, quantity, manualItem = false) {
          const value = {
            ...item,
            quantity: round(quantity),
            sources: [...new Set(item.sources)],
            manual: manualItem
          };
          value.key = `${manualItem ? `manual:${item.id}` : ingredientKey(item)}|${value.quantity}`;
          value.display = formatItem2(value);
          value.checked = (plan.checked || []).includes(value.key);
          return value;
        }
        for (const [key, item] of totals) {
          const available = pantry.filter((p) => p.quantity > 0 && ingredientKey(p) === key).reduce(
            (total, p) => total + p.quantity * units[p.unit][1] / units[item.unit][1],
            0
          );
          const used = Math.min(available, item.quantity);
          if (used > 1e-6) covered.push(result(item, used));
          if (item.quantity - used > 1e-6)
            shopping.push(result(item, item.quantity - used));
        }
        for (const item of manual)
          shopping.push(
            result({ ...item, sources: ["Extra item"] }, item.quantity, true)
          );
        return { shopping_list_items: shopping, already_have_items: covered };
      }
      module.exports = {
        InputError,
        units,
        diets,
        exclusionGroups,
        families,
        ingredientMatches,
        text,
        number,
        ingredient,
        normalizeName,
        normalizeUnit,
        formatItem: formatItem2,
        ingredientKey,
        addPantry,
        preferences,
        forPlan,
        matchesDiet,
        eligible,
        matchingRecipes,
        chooseRecipe,
        dateString,
        generatePlan,
        batchPattern,
        syncPlan,
        planFrom,
        checkVersion,
        swapPlan,
        shoppingList,
        round
      };
    }
  });

  // backend/kitchen-domain.js
  var require_kitchen_domain = __commonJS({
    "backend/kitchen-domain.js"(exports, module) {
      "use strict";
      var { createHash, randomUUID } = require_crypto();
      var d = require_meal_domain();
      function pantryRevision(pantry) {
        return createHash("sha256").update(JSON.stringify(pantry)).digest("hex");
      }
      function pantryResult(user) {
        return { pantry: user.pantry, pantry_revision: pantryRevision(user.pantry) };
      }
      function checkPantry(user, revision) {
        if (revision !== pantryRevision(user.pantry))
          throw new d.InputError(
            "Your pantry changed. Reload the amounts and review this change again.",
            409
          );
      }
      function completeEntry(plan, id) {
        return plan.completions?.[id] || null;
      }
      function leftoverWarning(plan, entry, now = Date.now()) {
        if (entry.kind !== "leftover" || completeEntry(plan, entry.id)) return null;
        const source = completeEntry(plan, entry.source_entry_id);
        if (!source) return null;
        const age = now - Date.parse(source.recorded_at);
        if (!Number.isFinite(age) || age < 0)
          return "The original cooking time is uncertain. Skip these leftovers and cook fresh.";
        if (age >= 4 * 864e5)
          return "This batch was logged at least 4 days ago. Discard refrigerated leftovers and cook fresh.";
        return null;
      }
      function hasCompletions(plan) {
        return Object.keys(plan.completions || {}).length > 0;
      }
      function remainingEntries(plan) {
        return plan.entries.filter((e) => !completeEntry(plan, e.id));
      }
      function ensureRemainingMealsMatch(plan, recipes, user) {
        user = d.forPlan(user, plan);
        d.preferences(user, recipes);
        if (remainingEntries(plan).filter((e) => e.kind === "cook").some(
          (e) => !d.eligible(
            recipes.find((r) => r.id === e.recipe_id) || { ingredients: [] },
            user,
            plan.max_minutes
          )
        ))
          throw new d.InputError(
            "Some remaining dinners no longer match your settings. Swap them before shopping.",
            422
          );
      }
      function setPantryAmount(user, itemId, payload) {
        checkPantry(user, payload.pantry_revision);
        const item = user.pantry.find((i) => i.id === itemId);
        if (!item)
          throw new d.InputError(
            "That pantry entry no longer exists. Reload your pantry.",
            409
          );
        const quantity = d.number(payload.quantity, "Amount remaining", 0, 1e5);
        if (payload.use_first != null && typeof payload.use_first !== "boolean")
          throw new d.InputError("Choose whether to use this item first.");
        if (quantity === 0) user.pantry = user.pantry.filter((i) => i.id !== itemId);
        else if (item.quantity == null) {
          const measured = d.ingredient({
            name: item.name,
            quantity,
            unit: payload.unit
          });
          user.pantry = d.addPantry(
            user.pantry.filter((i) => i.id !== itemId),
            { ...measured, use_first: payload.use_first }
          );
        } else {
          item.quantity = quantity;
          if (payload.use_first === true) item.use_first = true;
          if (payload.use_first === false) delete item.use_first;
        }
        return pantryResult(user);
      }
      function receiptTotal(value) {
        return value == null ? null : d.number(value, "Receipt total in cents", 0, 1e6, true);
      }
      function recordPurchases(user, plan, payload, recipes) {
        if (!/^[a-f0-9-]{36}$/.test(payload.operation_id || ""))
          throw new d.InputError("Please reopen the purchase review and try again.");
        const previous = (plan.purchases || []).find(
          (p) => p.id === payload.operation_id
        );
        if (previous)
          return { receipt: previous, duplicate: true, ...pantryResult(user) };
        d.checkVersion(plan, payload.version);
        checkPantry(user, payload.pantry_revision);
        ensureRemainingMealsMatch(plan, recipes, user);
        if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 100)
          throw new d.InputError("Select between 1 and 100 purchases.");
        if ((plan.purchases || []).length >= 50)
          throw new d.InputError(
            "This plan has reached its purchase-history limit. Add further stock directly to your pantry."
          );
        const list = d.shoppingList(
          plan,
          recipes,
          user.pantry,
          user.shopping_list_items
        ).shopping_list_items;
        const seen = /* @__PURE__ */ new Set();
        const items = payload.items.map((value) => {
          const item = list.find((i) => i.key === value?.key && i.checked);
          if (!item || seen.has(value.key))
            throw new d.InputError(
              "The checked shopping items changed. Reload the list and review your purchases again.",
              409
            );
          seen.add(value.key);
          const measured = d.ingredient({
            name: item.name,
            quantity: value.quantity,
            unit: item.unit
          });
          return {
            ...measured,
            shopping_key: item.key,
            manual_id: item.manual ? item.id : null
          };
        });
        const total = receiptTotal(payload.total_cents);
        let next = structuredClone(user.pantry);
        for (const item of items) next = d.addPantry(next, item);
        if (next.length > 200 || next.some((i) => i.quantity > 1e5))
          throw new d.InputError(
            "These purchases exceed the pantry limit. Record a smaller amount."
          );
        user.pantry = next;
        const manualIds = items.map((i) => i.manual_id).filter(Boolean);
        user.shopping_list_items = user.shopping_list_items.filter(
          (i) => !manualIds.includes(i.id)
        );
        plan.checked = [];
        const receipt = {
          id: payload.operation_id,
          recorded_at: (/* @__PURE__ */ new Date()).toISOString(),
          total_cents: total,
          items
        };
        plan.purchases ||= [];
        plan.purchases.push(receipt);
        return { receipt, duplicate: false, ...pantryResult(user) };
      }
      function cookingUsage(entry, recipe, pantry) {
        if (entry.kind === "leftover") return [];
        const totals = /* @__PURE__ */ new Map();
        for (const ingredient of recipe.ingredients) {
          const key = d.ingredientKey(ingredient);
          const item = totals.get(key) || {
            name: ingredient.name,
            unit: ingredient.unit,
            quantity: 0,
            key
          };
          item.quantity += ingredient.quantity * entry.servings / recipe.base_servings * d.units[ingredient.unit][1] / d.units[item.unit][1];
          totals.set(key, item);
        }
        return [...totals.values()].map((item) => ({
          ...item,
          quantity: d.round(item.quantity),
          available: d.round(
            pantry.filter((p) => p.quantity > 0 && d.ingredientKey(p) === item.key).reduce(
              (sum, p) => sum + p.quantity * d.units[p.unit][1] / d.units[item.unit][1],
              0
            )
          )
        }));
      }
      function feedback(value = {}) {
        if (!value || typeof value !== "object" || Array.isArray(value))
          throw new d.InputError(
            "Provide cooking observations as fields, or leave them blank."
          );
        const actual_minutes = value.actual_minutes == null ? null : d.number(value.actual_minutes, "Actual minutes", 1, 1440, true);
        const portions = value.portions ?? null;
        if (![null, "too_small", "about_right", "too_large"].includes(portions))
          throw new d.InputError("Choose how the portions worked out.");
        const notes = value.notes ?? "";
        if (typeof notes !== "string" || notes.length > 1e3 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(notes))
          throw new d.InputError(
            "Use up to 1,000 characters for your cooking notes."
          );
        return { actual_minutes, portions, notes: notes.trim() };
      }
      function finishDinner(user, plan, entryId, payload, recipes) {
        const entry = plan.entries.find((e) => e.id === entryId);
        if (!entry) throw new d.InputError("Dinner not found.", 404);
        const previous = completeEntry(plan, entry.id);
        if (previous)
          return { completion: previous, duplicate: true, ...pantryResult(user) };
        d.checkVersion(plan, payload.version);
        checkPantry(user, payload.pantry_revision);
        const recipe = recipes.find((r) => r.id === entry.recipe_id);
        const prefs = d.forPlan(user, plan);
        d.preferences(prefs, recipes);
        if (!recipe || !d.eligible(recipe, prefs, plan.max_minutes))
          throw new d.InputError(
            "This dinner no longer matches your saved settings. Change it before recording cooking.",
            422
          );
        if (entry.kind === "leftover" && !completeEntry(plan, entry.source_entry_id))
          throw new d.InputError(
            "Record the original cooking day before serving its reserved leftovers.",
            409
          );
        const warning = leftoverWarning(plan, entry);
        if (warning) throw new d.InputError(warning, 422);
        const expected = cookingUsage(entry, recipe, user.pantry);
        if (!Array.isArray(payload.used_ingredients) || payload.used_ingredients.length !== expected.length)
          throw new d.InputError("Review each ingredient amount before finishing.");
        const seen = /* @__PURE__ */ new Set();
        const used = payload.used_ingredients.map((value) => {
          const item = expected.find((i) => i.key === value?.key);
          if (!item || seen.has(value.key))
            throw new d.InputError(
              "The ingredients changed. Reopen the cooking review.",
              409
            );
          seen.add(value.key);
          return {
            name: item.name,
            unit: item.unit,
            key: item.key,
            quantity: d.number(value.quantity, "Amount used", 0, 1e5)
          };
        });
        const observations = feedback(payload.feedback);
        const deducted = [], untracked = [];
        const next = structuredClone(user.pantry);
        for (const item of used) {
          let remaining = item.quantity;
          for (const stock of next.filter(
            (p) => p.quantity > 0 && d.ingredientKey(p) === item.key
          )) {
            const factor = d.units[stock.unit][1] / d.units[item.unit][1];
            const take = Math.min(stock.quantity, remaining / factor);
            if (take <= 0) continue;
            stock.quantity = d.round(stock.quantity - take);
            remaining = Math.max(0, d.round(remaining - take * factor));
            deducted.push({
              name: stock.name,
              unit: stock.unit,
              ...stock.use_first ? { use_first: true } : {},
              quantity: d.round(take)
            });
          }
          if (remaining > 1e-6)
            untracked.push({ name: item.name, unit: item.unit, quantity: remaining });
        }
        user.pantry = next.filter((i) => i.quantity == null || i.quantity > 1e-6);
        const completion = {
          entry_id: entry.id,
          recipe_id: entry.recipe_id,
          recipe_name: recipe.name,
          kind: entry.kind,
          servings: entry.servings,
          recorded_at: (/* @__PURE__ */ new Date()).toISOString(),
          used_ingredients: used,
          deducted,
          untracked,
          feedback: observations
        };
        plan.completions ||= {};
        plan.completions[entry.id] = completion;
        plan.progress ||= {};
        plan.progress[entry.id] = {
          recipe_id: entry.recipe_id,
          servings: entry.servings,
          step: (entry.kind === "leftover" ? 1 : recipe.steps.length) - 1,
          completed: true,
          timer_ends_at: null
        };
        plan.checked = [];
        plan.version++;
        return { completion, duplicate: false, ...pantryResult(user) };
      }
      function undoDinner(user, plan, entryId, payload) {
        d.checkVersion(plan, payload.version);
        checkPantry(user, payload.pantry_revision);
        const completion = completeEntry(plan, entryId);
        if (!completion)
          throw new d.InputError("This dinner is not recorded as finished.", 409);
        if (plan.entries.some(
          (e) => e.source_entry_id === entryId && completeEntry(plan, e.id)
        ))
          throw new d.InputError(
            "Undo the served leftovers first, then undo the original dinner.",
            409
          );
        let next = structuredClone(user.pantry);
        for (const item of completion.deducted) {
          const existing = next.find(
            (p) => p.quantity != null && d.ingredientKey(p) === d.ingredientKey(item)
          );
          if (existing)
            existing.quantity = d.round(
              existing.quantity + item.quantity * d.units[item.unit][1] / d.units[existing.unit][1]
            );
          else next.push({ ...item, id: randomUUID() });
        }
        if (next.length > 200 || next.some((i) => i.quantity > 1e5))
          throw new d.InputError(
            "Restoring these ingredients would exceed the pantry limit. Adjust your pantry first."
          );
        user.pantry = next;
        delete plan.completions[entryId];
        delete plan.progress[entryId];
        d.syncPlan(plan);
        plan.checked = [];
        plan.version++;
        return pantryResult(user);
      }
      module.exports = {
        pantryRevision,
        pantryResult,
        checkPantry,
        completeEntry,
        leftoverWarning,
        hasCompletions,
        remainingEntries,
        ensureRemainingMealsMatch,
        setPantryAmount,
        recordPurchases,
        receiptTotal,
        cookingUsage,
        feedback,
        finishDinner,
        undoDinner
      };
    }
  });

  // backend/budget.js
  var require_budget = __commonJS({
    "backend/budget.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      function basket(user, plan, recipes, price) {
        const byId = new Map(recipes.map((r) => [r.id, r]));
        const ingredients = /* @__PURE__ */ new Map();
        const prices = /* @__PURE__ */ new Map();
        const scale = (i) => d.units[i.unit][1];
        for (const p of user.kitchen?.prices || []) {
          if (p.store === plan.store) prices.set(d.ingredientKey(p), [p]);
        }
        for (const r of recipes) {
          ingredients.set(
            r.id,
            r.ingredients.map((i) => ({
              key: d.ingredientKey(i),
              item: i,
              amount: i.quantity * scale(i) / r.base_servings
            }))
          );
        }
        const stock = /* @__PURE__ */ new Map();
        for (const p of user.pantry || []) {
          if (!p.quantity) continue;
          const id = d.ingredientKey(p);
          stock.set(id, (stock.get(id) || 0) + p.quantity * scale(p));
        }
        const batches = plan.entries.filter(
          (e) => e.kind === "cook" && !plan.completions?.[e.id]
        );
        const extra = (user.shopping_list_items || []).map(
          (i) => price(i, prices.get(d.ingredientKey(i)) || [], plan.store)
        );
        const fixed = extra.reduce((n, i) => n + (i.cents || 0), 0);
        const missing = extra.filter((i) => i.cents == null).length;
        function total(target, dish) {
          const rows = /* @__PURE__ */ new Map();
          for (const e of batches) {
            const needs = ingredients.get(e === target ? dish.id : e.recipe_id);
            if (!needs) return null;
            for (const { key, item, amount } of needs) {
              const row = rows.get(key);
              if (row) row.quantity += amount * e.servings;
              else rows.set(key, { item, quantity: amount * e.servings });
            }
          }
          let cents = fixed;
          for (const [key, { item, quantity }] of rows) {
            const amount = (quantity - (stock.get(key) || 0)) / scale(item);
            if (amount <= 1e-6) continue;
            const cost = price(
              { ...item, quantity: d.round(amount) },
              prices.get(key) || [],
              plan.store
            ).cents;
            if (cost == null) return null;
            cents += cost;
          }
          return cents;
        }
        function best(open, pool, threshold = null) {
          const before = total();
          if (before == null || before <= 0 || threshold != null && before <= threshold)
            return null;
          const used = new Set(batches.map((e) => e.recipe_id));
          let found = null;
          for (const entry of open) {
            if (!batches.includes(entry) || entry.locked || plan.progress?.[entry.id])
              continue;
            for (const dish of pool) {
              if (used.has(dish.id)) continue;
              const after = total(entry, dish);
              if (after == null || after >= before) continue;
              const rank = threshold != null && after <= threshold ? threshold - after : after + (threshold || 0);
              if (!found || rank < found.rank || rank === found.rank && dish.id < found.dish.id)
                found = {
                  entry,
                  previous: byId.get(entry.recipe_id),
                  dish,
                  before,
                  after,
                  rank
                };
            }
          }
          return found;
        }
        return { total, best, missing };
      }
      function spending(plan, estimate = {}) {
        const receipts = plan.purchases || [];
        const spent = receipts.reduce((n, r) => n + (r.total_cents ?? 0), 0);
        const missing = receipts.filter((r) => r.total_cents == null).length;
        return {
          spent_cents: spent,
          missing_totals: missing,
          projected_cents: spent + (estimate.cents || 0),
          partial: missing > 0 || Boolean(estimate.unpriced),
          remaining_cents: plan.budget_cents == null ? null : Math.max(0, plan.budget_cents - spent)
        };
      }
      function improve(user, plan, all, pool, open, price) {
        if (plan.budget_cents == null || !open.length) return;
        const target = spending(plan).remaining_cents;
        const cart = basket(user, plan, all, price);
        const remaining = [...open];
        while (remaining.length) {
          const change = cart.best(remaining, pool, target);
          if (!change) break;
          change.entry.recipe_id = change.dish.id;
          remaining.splice(remaining.indexOf(change.entry), 1);
        }
      }
      module.exports = { basket, improve, spending };
    }
  });

  // backend/market.js
  var require_market = __commonJS({
    "backend/market.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      var foods = require_foods();
      var budgetSearch = require_budget();
      var cuisines = {
        Italian: ["r1", "d5", "n04", "n11", "n15"],
        "East Asian": ["r4", "d8", "n06", "n12"],
        Mexican: ["r5", "d1", "d6", "n03", "n07", "n09", "n13"],
        "South Asian": ["n02", "n05"],
        Mediterranean: ["r9", "d2", "d3", "d4", "n08", "n10", "n01"]
      };
      function cuisine(id) {
        return Object.keys(cuisines).find((c) => cuisines[c].includes(id)) || "Everyday";
      }
      function convert(item, to) {
        const from = d.units[d.normalizeUnit(item.unit)];
        const into = d.units[d.normalizeUnit(to)];
        if (!Array.isArray(from) || !Array.isArray(into) || from[0] !== into[0])
          return null;
        return item.quantity * from[1] / into[1];
      }
      function food(name) {
        return Object.hasOwn(foods, name) ? foods[name] : null;
      }
      function nutrition(recipe) {
        const result = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
        for (const ingredient of recipe.ingredients) {
          const f = food(ingredient.name);
          const amount = f && convert(ingredient, f.unit);
          if (amount == null) return null;
          for (const field in result) {
            if (!Number.isFinite(f.per100g[field])) result[field] = null;
            else if (result[field] != null)
              result[field] += f.per100g[field] * f.grams * amount / (100 * recipe.base_servings);
          }
        }
        for (const field in result)
          if (result[field] != null) result[field] = Math.round(result[field]);
        return result;
      }
      function overview(plan, all) {
        const recipes = new Map(all.map((r) => [r.id, r]));
        const batches = plan.entries.filter((e) => e.kind === "cook");
        const dinners = plan.entries.map((e) => recipes.get(e.recipe_id)?.nutrition);
        const known = dinners.length > 0 && dinners.every(Boolean);
        const average = known ? Object.fromEntries(
          ["kcal", "protein", "carbs", "fat", "fiber"].map((key) => [
            key,
            dinners.every((n) => Number.isFinite(n[key])) ? Math.round(
              dinners.reduce((sum, n) => sum + n[key], 0) / dinners.length
            ) : null
          ])
        ) : null;
        return {
          batches: batches.length,
          reheats: plan.entries.length - batches.length,
          cooking_minutes: batches.every((e) => recipes.has(e.recipe_id)) ? batches.reduce(
            (minutes, e) => minutes + recipes.get(e.recipe_id).prep_time_minutes,
            0
          ) : null,
          average
        };
      }
      function observation(payload) {
        const item = d.ingredient(payload);
        const store = d.text(payload.store, "Store", 50);
        if (!["available", "unavailable"].includes(payload.stock))
          throw new d.InputError("Choose a stock status.");
        const cents = payload.cents == null ? null : d.number(payload.cents, "Package price in cents", 1, 1e6, true);
        if (cents == null && payload.stock === "available")
          throw new d.InputError("Enter the package price for an available item.");
        return {
          ...item,
          store,
          cents,
          stock: payload.stock,
          recorded_at: (/* @__PURE__ */ new Date()).toISOString()
        };
      }
      function price(item, prices = [], store = null) {
        const f = food(item.name);
        const obs = store && prices.find(
          (p) => p.store === store && d.ingredientKey(p) === d.ingredientKey(item)
        );
        const source = obs || f;
        const amount = source && convert(item, source.unit);
        const cents = amount == null || source.cents == null || source.stock === "unavailable" ? null : Math.round(amount * source.cents / (source.quantity || 1));
        return {
          ...item,
          aisle: f?.aisle || "Other",
          cents,
          source: obs ? "recorded" : cents == null ? "unknown" : "example",
          unavailable: obs?.stock === "unavailable",
          packages: obs && cents != null ? Math.max(1, Math.ceil(amount / obs.quantity - 1e-12)) : null,
          pack_cents: obs?.cents ?? null
        };
      }
      function quote(items, prices, store = null) {
        const rows = items.map((i) => price(i, prices, store));
        const boxes = /* @__PURE__ */ new Map();
        for (const i of rows) {
          if (i.packages == null) continue;
          const key = d.ingredientKey(i);
          const group = boxes.get(key);
          if (group) group.quantity += convert(i, group.unit);
          else boxes.set(key, { name: i.name, quantity: i.quantity, unit: i.unit });
        }
        let packed = 0;
        for (const item of boxes.values()) {
          const cost = price(item, prices, store);
          packed += cost.packages * cost.pack_cents;
        }
        return {
          store,
          items: rows,
          cents: rows.reduce((s, i) => s + (i.cents ?? 0), 0),
          unpriced: rows.filter((i) => i.cents == null).length,
          unavailable: rows.filter((i) => i.unavailable).length,
          examples: rows.filter((i) => i.source === "example").length,
          recorded: rows.filter((i) => i.source === "recorded" && i.cents != null).length,
          package_total: rows.every((i) => i.packages != null) ? packed : null
        };
      }
      function evaluate(recipe, user, servings = 1, pantry = user.pantry, store = null) {
        const needed = [], covered = [];
        const stock = structuredClone(pantry || []);
        const priority = /* @__PURE__ */ new Set();
        let fraction = 0;
        for (const i of recipe.ingredients) {
          const required = i.quantity * servings / recipe.base_servings;
          let remaining = required;
          for (const p of stock) {
            if (!p.quantity || d.ingredientKey(p) !== d.ingredientKey(i)) continue;
            const take = Math.min(remaining, convert(p, i.unit));
            if (p.use_first && take > 0) priority.add(i.name);
            p.quantity = Math.max(
              0,
              d.round(p.quantity - convert({ ...i, quantity: take }, p.unit))
            );
            remaining = Math.max(0, d.round(remaining - take));
          }
          if (remaining > 1e-6) needed.push({ ...i, quantity: remaining });
          else covered.push(i.name);
          fraction += 1 - remaining / required;
        }
        const cost = quote(needed, user.kitchen?.prices || [], store);
        const total = quote(
          recipe.ingredients.map((i) => ({
            ...i,
            quantity: i.quantity / recipe.base_servings
          })),
          user.kitchen?.prices || [],
          store
        );
        return {
          stock,
          pantry_percent: Math.round(100 * fraction / recipe.ingredients.length),
          priority: [...priority],
          covered,
          missing: needed.map((i) => i.name),
          cost_cents: total.unpriced ? null : total.cents,
          missing_cents: cost.unpriced ? null : cost.cents,
          unavailable: cost.unavailable,
          examples: cost.examples
        };
      }
      function experience(id, events, servings = null) {
        const batches = events.filter(
          (e) => e.recipe_id === id && e.kind === "cook" && (servings == null || e.servings === servings)
        );
        const times = batches.map((e) => e.feedback?.actual_minutes).filter(
          (minutes2) => Number.isInteger(minutes2) && minutes2 > 0 && minutes2 <= 1440
        ).slice(0, 3).sort((a, b) => a - b);
        const portions = batches.find((e) => e.feedback?.portions)?.feedback.portions ?? null;
        if (!times.length && !portions) return null;
        const minutes = times.length === 2 ? Math.round((times[0] + times[1]) / 2) : times[Math.floor(times.length / 2)] ?? null;
        const time = minutes == null ? "" : times.length === 1 ? "You logged " + minutes + " min last time." : "Your typical time is " + minutes + " min across " + times.length + " recent cooks.";
        const size = {
          about_right: "The portions felt right.",
          too_large: "You found the portions generous.",
          too_small: "You wanted larger portions."
        }[portions];
        return {
          minutes,
          samples: times.length,
          portions,
          note: [time, size].filter(Boolean).join(" ")
        };
      }
      function ranked(recipes, user, options = {}) {
        const {
          servings = 1,
          stock = user.pantry,
          used = [],
          store = null,
          budget = null,
          slots = 1,
          cuisines: cuisines2 = [],
          goal = "balanced",
          recent = [],
          history = [],
          max_minutes = 120
        } = options;
        return recipes.map((recipe) => {
          const facts = evaluate(recipe, user, servings, stock, store);
          const favorite = user.favorites.includes(recipe.id);
          const flavor = cuisines2.includes(recipe.cuisine);
          const repeats = used.filter((id) => id === recipe.id).length;
          const familiar = recent.slice(0, 5).includes(recipe.id);
          const money = facts.missing_cents ?? 3e4;
          const protein = recipe.nutrition?.protein || 0;
          const memory = experience(recipe.id, history, servings);
          const over = memory?.minutes ? Math.max(0, memory.minutes - recipe.prep_time_minutes) : 0;
          const late = memory?.minutes > max_minutes;
          const timePenalty = Math.min(30, over * (memory?.samples === 1 ? 0.5 : 1)) * (goal === "quick" ? 2 : late ? 1 : 0);
          const rank = (memory?.portions === "about_right" ? 6 : 0) - timePenalty + Math.min(facts.priority.length, 3) * 46 + (favorite ? 23 : 0) + (flavor ? 29 : 0) + facts.pantry_percent * (goal === "pantry" ? 1.6 : 0.54) + (goal === "protein" ? Math.min(50, protein) : 0) - repeats * 200 - (familiar ? 18 : 0) - (goal === "quick" ? recipe.prep_time_minutes * 3 : 0) - (goal === "budget" ? money / 10 : 0) - (budget != null ? Math.max(0, money - budget / slots) / 3 : 0);
          const reasons = [];
          if (facts.priority.length)
            reasons.push(
              "Uses " + facts.priority.slice(0, 2).join(" and ") + " first"
            );
          else if (facts.covered.length)
            reasons.push("Uses your " + facts.covered.slice(0, 2).join(" and "));
          if (favorite) reasons.push("Saved favorite");
          if (flavor) reasons.push(recipe.cuisine + " pick");
          if (goal === "protein" && protein)
            reasons.push("About " + protein + " g protein per serving");
          if (memory?.minutes && (goal === "quick" || late))
            reasons.push(memory.note);
          else if (goal === "quick" || recipe.prep_time_minutes <= 20)
            reasons.push(recipe.prep_time_minutes + " minutes");
          if (goal === "budget" || budget != null)
            reasons.push("Prioritizes lower grocery cost");
          if (!reasons.length) reasons.push(recipe.cuisine + " dinner");
          return { recipe, facts, rank, reasons };
        }).filter((x) => !x.facts.unavailable).sort((a, b) => b.rank - a.rank || a.recipe.id.localeCompare(b.recipe.id));
      }
      function replacementOptions(user, plan, target, all) {
        let stock = user.pantry;
        let budget = budgetSearch.spending(plan).remaining_cents;
        const used = [];
        if (budget != null)
          budget -= quote(
            user.shopping_list_items || [],
            user.kitchen?.prices || [],
            plan.store
          ).cents;
        for (const e of plan.entries) {
          if (e.kind !== "cook" || e.id === target.id) continue;
          used.push(e.recipe_id);
          if (plan.completions?.[e.id]) continue;
          const dish = all.find((r) => r.id === e.recipe_id);
          if (!dish) continue;
          const facts = evaluate(dish, user, e.servings, stock, plan.store);
          stock = facts.stock;
          if (budget != null) budget -= facts.missing_cents || 0;
        }
        return {
          stock,
          budget,
          used,
          store: plan.store,
          cuisines: plan.cuisines,
          goal: plan.goal,
          servings: target.servings,
          max_minutes: plan.max_minutes
        };
      }
      var goals = ["balanced", "quick", "budget", "pantry", "protein"];
      function generate(payload, user, all, history = []) {
        const plan = d.generatePlan(payload, user, all);
        const candidates = d.matchingRecipes(all, user, plan.max_minutes);
        if (payload.recipe_ids !== void 0 && (!Array.isArray(payload.recipe_ids) || payload.recipe_ids.length !== plan.entries.filter((e) => e.kind === "cook").length || payload.recipe_ids.some((x) => typeof x !== "string" || !x)))
          throw new d.InputError("Provide one recipe for each cooking day.");
        const goal = payload.goal ?? "balanced";
        const flavors = payload.cuisines ?? [];
        if (!goals.includes(goal) || !Array.isArray(flavors) || flavors.length > 6 || flavors.some((x) => !Object.hasOwn(cuisines, x) && x !== "Everyday"))
          throw new d.InputError("Choose a planning preference and cuisines.");
        const store = payload.store || null;
        if (store && !user.kitchen.prices.some((p) => p.store === store))
          throw new d.InputError("Choose a store from your price book.");
        const budget = payload.budget_cents == null ? null : d.number(payload.budget_cents, "Grocery target", 1, 1e6, true);
        const pinned = payload.recipe_id ?? null;
        if (pinned && !all.find((r) => r.id === pinned && d.eligible(r, user, plan.max_minutes)))
          throw new d.InputError(
            "This meal doesn't fit your current diet or time limit.",
            422
          );
        const used = [];
        let stock = user.pantry, remaining = budget == null ? null : budget - quote(
          user.shopping_list_items || [],
          user.kitchen?.prices || [],
          store
        ).cents;
        const cook = plan.entries.filter((e) => e.kind === "cook");
        for (const [index, entry] of cook.entries()) {
          const proposed = payload.recipe_ids?.[index] || !index && pinned;
          const available = proposed ? all.filter(
            (r) => r.id === proposed && d.eligible(r, user, plan.max_minutes)
          ) : candidates;
          const choice = ranked(available, user, {
            servings: entry.servings,
            stock,
            used,
            store,
            budget: remaining,
            slots: cook.length - index,
            max_minutes: plan.max_minutes,
            history,
            cuisines: flavors,
            goal,
            recent: history.filter((h) => h.kind === "cook").map((h) => h.recipe_id)
          })[0];
          if (!choice)
            throw new d.InputError(
              "No matching dinner is available with these dietary, time and store settings. Try a different store or more time.",
              422
            );
          entry.recipe_id = choice.recipe.id;
          used.push(entry.recipe_id);
          stock = choice.facts.stock;
          if (remaining != null) remaining -= choice.facts.missing_cents || 0;
        }
        Object.assign(plan, { goal, cuisines: flavors, store, budget_cents: budget });
        if (!payload.recipe_ids)
          budgetSearch.improve(
            user,
            plan,
            all,
            candidates,
            pinned ? cook.slice(1) : cook,
            price
          );
        return d.syncPlan(plan);
      }
      function replan(plan, user, all, history = []) {
        user = d.forPlan(user, plan);
        const candidates = d.matchingRecipes(all, user, plan.max_minutes);
        const cooking = plan.entries.filter((e) => e.kind === "cook");
        const open = cooking.filter(
          (e) => !plan.completions?.[e.id] && !plan.progress?.[e.id] && !e.locked
        );
        const used = cooking.filter((e) => !open.includes(e)).map((e) => e.recipe_id);
        const recent = history.filter((h) => h.kind === "cook").map((h) => h.recipe_id);
        let stock = user.pantry, budget = budgetSearch.spending(plan).remaining_cents;
        if (budget != null)
          budget -= quote(
            user.shopping_list_items || [],
            user.kitchen?.prices || [],
            plan.store
          ).cents;
        function reserve(facts) {
          stock = facts.stock;
          if (budget != null) budget -= facts.missing_cents || 0;
        }
        for (const entry of cooking.filter(
          (e) => !open.includes(e) && !plan.completions?.[e.id]
        )) {
          const kept = candidates.find((r) => r.id === entry.recipe_id);
          if (!kept)
            throw new d.InputError(
              "Review the saved dinner on " + entry.date + " first. It conflicts with your settings.",
              422
            );
          const facts = evaluate(kept, user, entry.servings, stock, plan.store);
          if (facts.unavailable)
            throw new d.InputError(
              "The kept dinner on " + entry.date + " needs an unavailable item. Review it or update the price book.",
              422
            );
          reserve(facts);
        }
        for (const [index, entry] of open.entries()) {
          const choices = ranked(candidates, user, {
            servings: entry.servings,
            stock,
            used,
            store: plan.store,
            budget,
            slots: open.length - index,
            max_minutes: plan.max_minutes,
            history,
            cuisines: plan.cuisines,
            goal: plan.goal,
            recent
          });
          const choice = choices.find((c) => c.recipe.id !== entry.recipe_id) || choices[0];
          if (!choice)
            throw new d.InputError(
              "No dinners match your diet, time and store settings. Your existing plan was kept.",
              422
            );
          entry.recipe_id = choice.recipe.id;
          used.push(entry.recipe_id);
          reserve(choice.facts);
        }
        budgetSearch.improve(user, plan, all, candidates, open, price);
        return d.syncPlan(plan);
      }
      function details(recipe) {
        return {
          ...recipe,
          image: recipe.image || recipe.id,
          cuisine: recipe.cuisine || cuisine(recipe.id),
          nutrition: nutrition(recipe)
        };
      }
      function explain(recipe, user, servings = 1, store = null) {
        const { stock, ...facts } = evaluate(
          recipe,
          user,
          servings,
          user.pantry,
          store
        );
        return {
          ...recipe,
          ...facts,
          matches_diet: d.matchesDiet(recipe, user),
          eligible: d.eligible(recipe, user)
        };
      }
      module.exports = {
        food,
        convert,
        nutrition,
        overview,
        observation,
        price,
        quote,
        evaluate,
        experience,
        ranked,
        replacementOptions,
        generate,
        replan,
        details,
        explain,
        goals,
        cuisines,
        cuisine
      };
    }
  });

  // backend/dinners.js
  var require_dinners = __commonJS({
    "backend/dinners.js"(exports, module) {
      "use strict";
      module.exports = function dinners({
        ingredient: i,
        recipe,
        step: s,
        riceStep
      }) {
        const vegan = ["vegetarian", "vegan", "gluten-free"];
        const veggie = ["vegetarian", "gluten-free"];
        const gf = ["gluten-free"];
        const oil = i("olive oil", 1, "tbsp");
        const rice = i("rice", 0.75, "cup");
        const garlic = i("garlic", 2, "clove");
        const lemon = i("lemon juice", 1, "tbsp");
        const cumin = i("cumin", 1, "tsp");
        const paprika = i("paprika", 1, "tsp");
        const onion = i("onion", 0.5);
        const salt = i("salt", 0.25, "tsp");
        const tomato = i("tomato sauce", 1, "cup");
        const beans = (name) => i(name, 15, "oz");
        const pasta = i("pasta", 6, "oz");
        const pastaStep = s(
          "Boil the pasta according to the package. Reserve a mug of cooking water, then drain."
        );
        const finish = s(
          "Toss with the pasta, loosening the sauce with a little reserved water as needed."
        );
        const base = s(
          "Finely chop the onion and garlic. Warm the olive oil in a saucepan over medium heat. Soften the onion for 5 minutes and stir in the garlic until fragrant.",
          "Lower the heat if the garlic starts to brown.",
          5
        );
        return [
          recipe(
            "n01",
            "Lemon paprika salmon",
            2,
            30,
            [
              i("salmon", 10, "oz"),
              rice,
              i("broccoli", 3, "cup"),
              oil,
              paprika,
              lemon,
              salt
            ],
            [
              s(
                "Heat the oven to 425 F (220 C). Line a sheet pan and cut the broccoli into florets."
              ),
              riceStep,
              s(
                "Toss the broccoli with half the oil and salt. Spread it out and roast for 8 minutes.",
                "Leave room for the salmon.",
                8
              ),
              s(
                "Brush the salmon with the remaining oil, salt and paprika. Add to the pan and roast until the center reaches 145 F (63 C). Start checking after 10 minutes.",
                "Check the thickest part with a food thermometer. Wash hands and utensils after handling raw fish.",
                10
              ),
              s(
                "Divide the rice and broccoli between bowls. Top with salmon and drizzle with lemon juice."
              )
            ],
            gf
          ),
          recipe(
            "n02",
            "Chickpea masala",
            2,
            30,
            [
              beans("chickpeas"),
              rice,
              tomato,
              onion,
              garlic,
              oil,
              cumin,
              i("turmeric", 0.5, "tsp"),
              i("ginger", 1, "tsp"),
              salt
            ],
            [
              riceStep,
              base,
              s(
                "Grate the ginger. Stir it into the onions with cumin and turmeric for 30 seconds."
              ),
              s(
                "Drain and rinse the chickpeas. Add them with the tomato sauce, salt and a splash of water. Simmer gently for 12 minutes.",
                "Mash a spoonful of chickpeas to thicken the sauce.",
                12
              ),
              s("Taste for seasoning, then spoon the masala over rice.")
            ],
            vegan
          ),
          recipe(
            "n03",
            "Chicken avocado tacos",
            2,
            25,
            [
              i("chicken breast", 0.75, "lb"),
              i("corn tortilla", 6),
              i("avocado", 1),
              i("salsa", 0.5, "cup"),
              oil,
              cumin,
              lemon,
              salt
            ],
            [
              s(
                "Wash and slice the avocado. Drizzle with the lemon juice and put aside on a clean plate."
              ),
              s(
                "Cut the chicken into strips on a separate board. Season with cumin and salt. Wash your hands and clean the board and knife."
              ),
              s(
                "Heat the oil in a skillet. Cook the chicken in a single layer, turning until the thickest strip reaches 165 F (74 C).",
                "Check several strips with a food thermometer."
              ),
              s(
                "Warm the corn tortillas according to the package. Fill each with cooked chicken, avocado and salsa."
              )
            ],
            gf
          ),
          recipe(
            "n04",
            "Lemon garlic shrimp pasta",
            2,
            20,
            [
              pasta,
              i("shrimp", 10, "oz"),
              lemon,
              garlic,
              oil,
              i("parsley", 2, "tbsp"),
              salt
            ],
            [
              pastaStep,
              s(
                "Wash and chop the parsley. Mince the garlic. Use thawed, peeled and deveined shrimp."
              ),
              s(
                "Warm the oil in a skillet over medium heat. Stir in garlic for 30 seconds. Add shrimp and salt. Cook on both sides until the flesh is pearly, opaque and firm throughout.",
                "Use clean utensils for the cooked shrimp."
              ),
              s("Take the pan off the heat. Add the lemon juice and parsley."),
              finish
            ],
            []
          ),
          recipe(
            "n05",
            "Coconut red lentil dal",
            2,
            35,
            [
              i("red lentils", 0.75, "cup"),
              rice,
              i("coconut milk", 0.75, "cup"),
              onion,
              garlic,
              oil,
              cumin,
              i("turmeric", 0.5, "tsp"),
              salt
            ],
            [
              riceStep,
              base,
              s(
                "Rinse the lentils well. Stir the cumin and turmeric into the onions for 30 seconds."
              ),
              s(
                "Add the lentils, coconut milk, salt and 2 cups water per cup of dry lentils. Bring to a simmer. Stir frequently until soft, about 20 minutes.",
                "Thin with water if it starts to stick.",
                20
              ),
              s("Divide the rice between bowls and ladle the dal on top.")
            ],
            vegan
          ),
          recipe(
            "n06",
            "Peanut tofu noodles",
            2,
            25,
            [
              i("rice noodles", 5, "oz"),
              i("tofu", 10, "oz"),
              i("peanut butter", 3, "tbsp"),
              i("soy sauce", 2, "tbsp"),
              i("carrot", 2),
              oil,
              lemon
            ],
            [
              s(
                "Cook the rice noodles according to the package. Drain and rinse. Wash the carrots and shave into ribbons."
              ),
              s(
                "Whisk peanut butter, soy sauce and lemon juice with enough warm water to make a pourable sauce."
              ),
              s(
                "Drain and cube the tofu. Heat the oil in a wide pan. Brown the tofu, turning for 8 minutes.",
                "Pat the tofu dry for crisp edges.",
                8
              ),
              s(
                "Add the carrot ribbons, drained rice noodles and sauce. Toss over low heat until hot."
              )
            ],
            ["vegetarian", "vegan"]
          ),
          recipe(
            "n07",
            "Black bean quesadillas",
            2,
            15,
            [
              beans("black beans"),
              i("tortilla", 2),
              i("cheese", 0.75, "cup"),
              i("salsa", 0.5, "cup"),
              cumin
            ],
            [
              s(
                "Drain and rinse the black beans. Mash lightly with cumin and half the salsa."
              ),
              s(
                "Spread the beans and grated cheese over half of each tortilla. Fold shut."
              ),
              s(
                "Toast in a dry skillet over medium heat until golden and hot in the middle, about 3 minutes per side.",
                "Use a wide spatula to flip from the folded edge.",
                3
              ),
              s("Cut into wedges and serve with the rest of the salsa.")
            ],
            ["vegetarian"]
          ),
          recipe(
            "n08",
            "Chickpea feta salad",
            2,
            12,
            [
              beans("chickpeas"),
              i("tomato", 2),
              i("cucumber", 1),
              i("feta", 0.5, "cup"),
              onion,
              oil,
              lemon,
              i("parsley", 2, "tbsp")
            ],
            [
              s(
                "Drain and rinse the chickpeas. Wash and chop the cucumber, tomato and parsley."
              ),
              s(
                "Thinly slice the onion and toss it with the oil and lemon juice in a large bowl."
              ),
              s(
                "Add the chickpeas, cucumber, tomato and parsley. Toss gently and crumble the feta over the top."
              )
            ],
            veggie
          ),
          recipe(
            "n09",
            "Loaded sweet potatoes",
            2,
            20,
            [
              i("sweet potato", 1, "lb"),
              beans("black beans"),
              i("corn", 1, "cup"),
              i("salsa", 0.5, "cup"),
              cumin
            ],
            [
              s(
                "Scrub the sweet potatoes and pierce several times with a fork. Place on a microwave-safe plate."
              ),
              s(
                "Microwave on high, turning carefully after 5 minutes. Continue in short intervals until tender throughout.",
                "Cook large batches in rounds. Use oven mitts and watch for steam.",
                5
              ),
              s(
                "Drain the canned corn and rinse the drained black beans. Simmer with cumin and salsa in a saucepan for 5 minutes.",
                "Add a splash of water to keep the beans moist.",
                5
              ),
              s("Split the potatoes, fluff the centers and pile the beans on top.")
            ],
            vegan
          ),
          recipe(
            "n10",
            "Skillet shakshuka",
            2,
            25,
            [
              i("egg", 4),
              i("bell pepper", 1),
              i("tomato sauce", 1.5, "cup"),
              onion,
              garlic,
              oil,
              cumin,
              paprika,
              salt
            ],
            [
              base,
              s(
                "Dice the washed bell pepper. Add it to the pan with cumin and paprika and cook until softened, about 5 minutes.",
                "",
                5
              ),
              s(
                "Stir in tomato sauce and salt. Simmer until slightly thick, about 5 minutes.",
                "",
                5
              ),
              s(
                "Make a well for each egg. Crack in the eggs, cover and cook until the whites and yolks are firm and the dish reaches 160 F (71 C).",
                "Verify with a food thermometer."
              )
            ],
            veggie
          ),
          recipe(
            "n11",
            "Tomato basil penne",
            2,
            20,
            [
              pasta,
              i("mozzarella", 4, "oz"),
              i("tomato", 3),
              garlic,
              i("basil", 0.5, "cup"),
              oil,
              salt
            ],
            [
              pastaStep,
              s(
                "Wash and dice the tomatoes, tear the basil and mince the garlic. Cut mozzarella into small pieces."
              ),
              s(
                "Warm the oil, then add garlic, tomatoes and salt. Cook until the tomatoes soften and release their juices, about 6 minutes.",
                "",
                6
              ),
              finish,
              s("Take off the heat and fold in the basil and mozzarella.")
            ],
            ["vegetarian"]
          ),
          recipe(
            "n12",
            "Sesame ginger tofu",
            2,
            30,
            [
              rice,
              i("tofu", 14, "oz"),
              i("cucumber", 1),
              i("soy sauce", 2, "tbsp"),
              oil,
              i("sesame seeds", 2, "tsp"),
              i("ginger", 2, "tsp")
            ],
            [
              riceStep,
              s(
                "Wash and slice the cucumber. Grate the ginger and mix it with the soy sauce."
              ),
              s(
                "Pat the tofu dry and cut into cubes. Heat the oil in a skillet and brown the tofu on several sides, about 10 minutes.",
                "",
                10
              ),
              s(
                "Turn the heat down. Add the ginger mixture and toss to coat. Serve over rice with cucumber and sesame seeds."
              )
            ],
            ["vegetarian", "vegan"]
          ),
          recipe(
            "n13",
            "Smoky two-bean chili",
            2,
            30,
            [
              beans("kidney beans"),
              beans("black beans"),
              i("corn", 1, "cup"),
              tomato,
              garlic,
              onion,
              oil,
              cumin,
              paprika,
              salt
            ],
            [
              base,
              s(
                "Drain and rinse both cans of beans. Drain the corn. Stir cumin and paprika into the onions."
              ),
              s(
                "Stir in beans, corn, tomato sauce and salt. Add water to barely cover the beans. Simmer for 18 minutes, stirring occasionally.",
                "Mash a few beans against the side for a thicker chili.",
                18
              )
            ],
            vegan
          ),
          recipe(
            "n14",
            "Turkey pepper bowls",
            2,
            30,
            [
              i("ground turkey", 0.75, "lb"),
              i("bell pepper", 2),
              rice,
              garlic,
              onion,
              oil,
              paprika,
              cumin,
              salt
            ],
            [
              riceStep,
              base,
              s(
                "Wash and dice the bell peppers. Add them with the spices and cook until beginning to soften, about 4 minutes.",
                "",
                4
              ),
              s(
                "Add ground turkey and salt. Break up the meat as it cooks. Verify that it reaches 165 F (74 C) with a food thermometer. Serve over rice."
              )
            ],
            gf
          ),
          recipe(
            "n15",
            "Creamy mushroom pasta",
            2,
            25,
            [
              pasta,
              i("mushrooms", 8, "oz"),
              i("spinach", 3, "cup"),
              garlic,
              oil,
              i("cream", 0.5, "cup"),
              salt,
              i("pepper", 0.25, "tsp")
            ],
            [
              pastaStep,
              s(
                "Clean and slice the mushrooms, mince the garlic and wash the spinach."
              ),
              s(
                "Heat the oil in a wide skillet. Spread the mushrooms out and brown for 7 minutes, then stir in the garlic.",
                "Avoid crowding the pan so the mushrooms brown.",
                7
              ),
              s(
                "Lower the heat. Add the cream, salt, pepper and spinach. Simmer gently until the spinach wilts."
              ),
              finish
            ],
            ["vegetarian"]
          )
        ];
      };
    }
  });

  // backend/seedRecipes.js
  var require_seedRecipes = __commonJS({
    "backend/seedRecipes.js"(exports, module) {
      "use strict";
      var { normalizeName } = require_meal_domain();
      var allergens = {
        pasta: ["wheat"],
        "chicken breast": [],
        croutons: ["wheat"],
        parmesan: ["milk"],
        "caesar dressing": ["milk", "egg", "fish"],
        "soy sauce": ["soy", "wheat"],
        tofu: ["soy"],
        cheese: ["milk"],
        egg: ["egg"],
        butter: ["milk"],
        milk: ["milk"],
        oats: ["gluten"],
        bread: ["wheat"],
        tortilla: ["wheat"],
        hummus: ["sesame"],
        yogurt: ["milk"],
        cream: ["milk"],
        mozzarella: ["milk"],
        feta: ["milk"],
        "sesame seeds": ["sesame"],
        salmon: ["fish"],
        shrimp: ["shellfish"],
        "peanut butter": ["peanut"]
      };
      var ingredient = (name, quantity, unit = "count") => ({
        name: normalizeName(name),
        quantity,
        unit,
        allergens: allergens[name] || []
      });
      var step = (instruction, tip = "", timer_minutes = null) => ({
        instruction,
        tip,
        timer_minutes
      });
      function recipe(id, name, base_servings, minutes, ingredients, steps, tags = ["vegetarian", "vegan", "gluten-free"], meal_type = "dinner") {
        return {
          id,
          name,
          base_servings,
          ingredients,
          steps,
          dietary_tags: tags,
          meal_type,
          prep_time_minutes: minutes
        };
      }
      var riceStep = step(
        "Cook the measured dry rice using the water ratio and cooking time on its package. Start this first while preparing the other ingredients.",
        "The ingredient amount is dry rice, before cooking."
      );
      var seedRecipes = [
        recipe(
          "r1",
          "Garlic tomato pasta",
          2,
          20,
          [
            ingredient("pasta", 8, "oz"),
            ingredient("tomato sauce", 1, "cup"),
            ingredient("garlic", 2, "clove"),
            ingredient("olive oil", 1, "tbsp")
          ],
          [
            step(
              "Bring a pot of water to a boil. Add the pasta and cook for the time on its package."
            ),
            step(
              "Peel and mince the garlic. Warm the olive oil in a skillet over medium-low heat; stir in the garlic for 1 minute.",
              "Keep the garlic pale so it does not burn.",
              1
            ),
            step(
              "Add the tomato sauce and simmer for 5 minutes. Drain the pasta, reserving a little cooking water, then toss with the sauce.",
              "Add a splash of the reserved water if needed.",
              5
            )
          ],
          ["vegetarian", "vegan"]
        ),
        recipe(
          "r2",
          "Chicken and rice bowls",
          2,
          30,
          [
            ingredient("chicken breast", 1, "lb"),
            ingredient("rice", 1, "cup"),
            ingredient("broccoli", 2, "cup"),
            ingredient("olive oil", 1, "tbsp"),
            ingredient("salt", 0.5, "tsp"),
            ingredient("pepper", 0.25, "tsp")
          ],
          [
            riceStep,
            step(
              "Cut the broccoli into small florets. Steam in a covered pan with a splash of water until tender, about 6 minutes.",
              "",
              6
            ),
            step(
              "Pat the chicken dry and season with salt and pepper. Heat the oil in a skillet over medium heat and cook the chicken, turning halfway, until its thickest part reaches 165 F (74 C).",
              "Use a food thermometer; thickness changes the cooking time."
            ),
            step(
              "Rest the chicken for 5 minutes, then slice and serve with rice and broccoli.",
              "",
              5
            )
          ],
          ["gluten-free"]
        ),
        recipe(
          "r3",
          "Caesar salad",
          2,
          10,
          [
            ingredient("romaine lettuce", 1),
            ingredient("croutons", 1, "cup"),
            ingredient("parmesan", 0.25, "cup"),
            ingredient("caesar dressing", 0.25, "cup")
          ],
          [
            step("Wash, dry, and chop the lettuce."),
            step(
              "Toss with the dressing, then add croutons and parmesan just before serving.",
              "Check the dressing label; traditional Caesar dressing contains fish."
            )
          ],
          [],
          "lunch"
        ),
        recipe(
          "r4",
          "Tofu vegetable stir fry",
          2,
          30,
          [
            ingredient("rice", 1, "cup"),
            ingredient("soy sauce", 2, "tbsp"),
            ingredient("broccoli", 2, "cup"),
            ingredient("carrot", 2),
            ingredient("tofu", 14, "oz"),
            ingredient("olive oil", 1, "tbsp")
          ],
          [
            riceStep,
            step(
              "Drain and pat the tofu dry, then cut into cubes. Thinly slice the carrots and cut the broccoli into small florets."
            ),
            step(
              "Heat the oil in a large skillet over medium-high heat. Add tofu and brown for about 8 minutes, turning occasionally.",
              "",
              8
            ),
            step(
              "Add vegetables with a splash of water. Cover for 4 minutes, then uncover and stir until tender. Add soy sauce and serve over the rice.",
              "",
              4
            )
          ],
          ["vegetarian", "vegan"]
        ),
        recipe(
          "r5",
          "Beef tacos",
          4,
          25,
          [
            ingredient("ground beef", 1, "lb"),
            ingredient("corn taco shell", 8),
            ingredient("cheese", 1, "cup"),
            ingredient("lettuce", 1, "cup"),
            ingredient("salsa", 0.5, "cup"),
            ingredient("cumin", 1, "tsp")
          ],
          [
            step(
              "Wash and shred the lettuce. Warm the taco shells following their package instructions."
            ),
            step(
              "Cook the beef and cumin in a skillet over medium heat, breaking it into small pieces, until it reaches 160 F (71 C).",
              "Check with a food thermometer, then carefully drain excess fat."
            ),
            step(
              "Fill the shells with beef, cheese, lettuce, and salsa. Serve two tacos per person."
            )
          ],
          ["gluten-free"]
        ),
        recipe(
          "r6",
          "Scrambled eggs",
          2,
          10,
          [
            ingredient("egg", 4),
            ingredient("butter", 1, "tbsp"),
            ingredient("salt", 0.25, "tsp"),
            ingredient("milk", 0.25, "cup")
          ],
          [
            step("Whisk the eggs, milk, and salt together."),
            step(
              "Melt the butter in a nonstick pan over medium-low heat. Add the eggs and gently fold until firm with no visible liquid egg.",
              "Egg dishes should reach 160 F (71 C)."
            )
          ],
          ["vegetarian", "gluten-free"],
          "breakfast"
        ),
        recipe(
          "r7",
          "Banana oatmeal",
          2,
          10,
          [
            ingredient("oats", 1, "cup"),
            ingredient("milk", 2, "cup"),
            ingredient("banana", 1),
            ingredient("honey", 1, "tbsp")
          ],
          [
            step(
              "Combine oats and milk in a saucepan. Cook over medium-low heat for the time on the oat package, stirring frequently."
            ),
            step("Divide into bowls and top with sliced banana and honey.")
          ],
          ["vegetarian"],
          "breakfast"
        ),
        recipe(
          "r8",
          "Turkey sandwich",
          1,
          5,
          [
            ingredient("turkey", 4, "oz"),
            ingredient("bread", 2, "slice"),
            ingredient("lettuce", 0.25, "cup"),
            ingredient("tomato", 0.5),
            ingredient("mustard", 1, "tbsp")
          ],
          [
            step("Wash and slice the tomato and lettuce."),
            step(
              "Spread mustard on the bread. Add ready-to-eat turkey, lettuce, and tomato, then close the sandwich."
            )
          ],
          [],
          "lunch"
        ),
        recipe(
          "r9",
          "Hummus veggie wrap",
          1,
          10,
          [
            ingredient("tortilla", 1),
            ingredient("hummus", 0.25, "cup"),
            ingredient("cucumber", 0.5),
            ingredient("bell pepper", 0.5),
            ingredient("spinach", 1, "cup")
          ],
          [
            step("Wash and thinly slice the cucumber and bell pepper."),
            step(
              "Spread hummus on the tortilla, add vegetables and spinach, then roll tightly."
            )
          ],
          ["vegetarian", "vegan"],
          "lunch"
        ),
        recipe(
          "d1",
          "Black bean rice bowls",
          2,
          25,
          [
            ingredient("rice", 1, "cup"),
            ingredient("black beans", 15, "oz"),
            ingredient("salsa", 0.5, "cup"),
            ingredient("spinach", 2, "cup"),
            ingredient("cumin", 1, "tsp")
          ],
          [
            riceStep,
            step(
              "Drain and rinse canned black beans. Add to a saucepan with salsa, cumin, and a splash of water. Simmer for 5 minutes.",
              "",
              5
            ),
            step(
              "Stir in washed spinach until wilted. Divide the rice between bowls and spoon the beans on top."
            )
          ]
        ),
        recipe(
          "d2",
          "Chickpea spinach skillet",
          2,
          20,
          [
            ingredient("chickpeas", 15, "oz"),
            ingredient("tomato sauce", 1, "cup"),
            ingredient("spinach", 3, "cup"),
            ingredient("garlic", 2, "clove"),
            ingredient("olive oil", 1, "tbsp"),
            ingredient("cumin", 0.5, "tsp")
          ],
          [
            step(
              "Drain and rinse canned chickpeas. Wash the spinach and mince the garlic."
            ),
            step(
              "Warm the oil in a skillet over medium-low heat. Stir in garlic and cumin for 1 minute.",
              "",
              1
            ),
            step(
              "Add chickpeas and tomato sauce. Simmer for 8 minutes, stirring occasionally.",
              "",
              8
            ),
            step("Fold in spinach and cook until wilted and everything is hot.")
          ]
        ),
        recipe(
          "d3",
          "Red lentil tomato soup",
          2,
          30,
          [
            ingredient("red lentils", 1, "cup"),
            ingredient("tomato sauce", 1, "cup"),
            ingredient("carrot", 2),
            ingredient("garlic", 2, "clove"),
            ingredient("olive oil", 1, "tbsp"),
            ingredient("cumin", 1, "tsp")
          ],
          [
            step(
              "Rinse the dry red lentils. Peel and finely dice the carrots; mince the garlic."
            ),
            step(
              "Heat the oil in a pot. Soften the carrots over medium heat for 5 minutes, then stir in garlic and cumin.",
              "",
              5
            ),
            step(
              "Add lentils, tomato sauce, and 3 cups of water for each cup of dry lentils. Bring to a boil, then simmer for about 20 minutes until the lentils are tender.",
              "Add water as needed to keep a soup consistency.",
              20
            )
          ]
        ),
        recipe(
          "d4",
          "Chickpea cucumber rice bowls",
          2,
          25,
          [
            ingredient("rice", 1, "cup"),
            ingredient("chickpeas", 15, "oz"),
            ingredient("cucumber", 1),
            ingredient("tomato", 1),
            ingredient("lemon juice", 2, "tbsp"),
            ingredient("olive oil", 1, "tbsp")
          ],
          [
            riceStep,
            step(
              "Drain and rinse canned chickpeas. Wash and dice cucumber and tomato."
            ),
            step(
              "Mix chickpeas and vegetables with lemon juice and olive oil. Serve over the cooked rice."
            )
          ]
        ),
        recipe(
          "d5",
          "Spinach white bean pasta",
          2,
          20,
          [
            ingredient("pasta", 8, "oz"),
            ingredient("white beans", 15, "oz"),
            ingredient("spinach", 3, "cup"),
            ingredient("garlic", 2, "clove"),
            ingredient("olive oil", 1, "tbsp"),
            ingredient("lemon juice", 1, "tbsp")
          ],
          [
            step(
              "Cook pasta according to its package. Drain, reserving some cooking water."
            ),
            step(
              "Drain and rinse canned white beans. Mince garlic and wash spinach."
            ),
            step(
              "Warm oil in a skillet; stir in garlic for 1 minute. Add beans, spinach, and a splash of pasta water. Stir until hot and wilted.",
              "",
              1
            ),
            step(
              "Toss with pasta and lemon juice. Add more cooking water if needed."
            )
          ],
          ["vegetarian", "vegan"]
        ),
        recipe(
          "d6",
          "Black bean corn tacos",
          2,
          15,
          [
            ingredient("black beans", 15, "oz"),
            ingredient("corn", 1, "cup"),
            ingredient("corn taco shell", 6),
            ingredient("salsa", 0.5, "cup"),
            ingredient("lettuce", 1, "cup"),
            ingredient("cumin", 0.5, "tsp")
          ],
          [
            step(
              "Drain and rinse canned black beans. Warm taco shells according to the package."
            ),
            step(
              "Heat beans, drained canned corn, salsa, and cumin in a pan for 5 minutes, stirring and adding a splash of water as needed.",
              "",
              5
            ),
            step(
              "Wash and shred lettuce. Fill the shells with beans and lettuce, serving three tacos per person."
            )
          ]
        ),
        recipe(
          "d7",
          "Sweet potato chickpea tray bake",
          2,
          40,
          [
            ingredient("sweet potato", 1, "lb"),
            ingredient("chickpeas", 15, "oz"),
            ingredient("broccoli", 2, "cup"),
            ingredient("olive oil", 2, "tbsp"),
            ingredient("cumin", 1, "tsp")
          ],
          [
            step(
              "Heat the oven to 425 F (220 C). Wash and cut sweet potato into small cubes and broccoli into florets. Drain and rinse canned chickpeas."
            ),
            step(
              "Toss sweet potato and chickpeas with oil and cumin on a baking tray. Roast for 15 minutes.",
              "",
              15
            ),
            step(
              "Add broccoli, turn the vegetables, and roast for another 15 minutes or until the sweet potato is tender.",
              "Crowded trays cook more slowly; use two trays for a larger batch.",
              15
            )
          ]
        ),
        recipe(
          "d8",
          "Egg and vegetable rice",
          2,
          30,
          [
            ingredient("rice", 1, "cup"),
            ingredient("egg", 3),
            ingredient("carrot", 2),
            ingredient("peas", 1, "cup"),
            ingredient("soy sauce", 1, "tbsp"),
            ingredient("olive oil", 1, "tbsp")
          ],
          [
            riceStep,
            step(
              "Finely dice carrots and whisk the eggs. Heat oil in a large skillet; cook carrots and frozen peas with a splash of water until tender."
            ),
            step(
              "Push vegetables to the side, add eggs, and stir until firm. Mix in the cooked rice and soy sauce, cooking until the egg mixture reaches 160 F (71 C).",
              "Use a food thermometer."
            )
          ],
          ["vegetarian"]
        )
      ];
      seedRecipes.push(
        ...require_dinners()({ ingredient, recipe, step, riceStep })
      );
      module.exports = { seedRecipes, ingredient, step, recipe, riceStep };
    }
  });

  // backend/recipe-studio.js
  var require_recipe_studio = __commonJS({
    "backend/recipe-studio.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      var {
        recipe,
        ingredient: i,
        step,
        riceStep,
        seedRecipes
      } = require_seedRecipes();
      var m = require_market();
      var sets = {
        base: {
          rice: ["Rice", [i("rice", 0.75, "cup")], riceStep, 30],
          noodles: [
            "Rice noodle",
            [i("rice noodles", 6, "oz")],
            step(
              "Cook rice noodles using the timing on the package. Drain and set aside."
            ),
            20
          ],
          pasta: [
            "Pasta",
            [i("pasta", 6, "oz")],
            step("Boil the pasta according to the package and drain."),
            25
          ],
          greens: [
            "Spinach",
            [i("spinach", 5, "cup")],
            step("Rinse and dry the spinach. Divide it between bowls."),
            15
          ]
        },
        protein: {
          chickpeas: [
            "Chickpea",
            [i("chickpeas", 15, "oz")],
            step(
              "Drain and rinse the canned chickpeas. Simmer with a splash of water for 5 minutes and drain.",
              "",
              5
            ),
            5
          ],
          beans: [
            "Black bean",
            [i("black beans", 15, "oz")],
            step(
              "Drain and rinse the canned black beans. Warm in a pan with a splash of water until hot."
            ),
            5
          ],
          tofu: [
            "Crispy tofu",
            [i("tofu", 12, "oz"), i("olive oil", 1, "tbsp")],
            step(
              "Press the tofu dry, cube it and brown in hot olive oil over medium heat, turning for about 10 minutes.",
              "",
              10
            ),
            10
          ],
          chicken: [
            "Chicken",
            [i("chicken breast", 0.75, "lb"), i("olive oil", 1, "tbsp")],
            step(
              "Slice the chicken on a separate board. Wash hands, board and knife. Saute in olive oil until the thickest pieces reach 165 F (74 C).",
              "Check several pieces with a clean food thermometer."
            ),
            15
          ]
        },
        vegetable: {
          cucumber: [
            "Cucumber",
            [i("cucumber", 1), i("tomato", 1)],
            step("Wash and dice the cucumber and tomato. Set aside in a clean bowl."),
            4
          ],
          broccoli: [
            "Broccoli",
            [i("broccoli", 3, "cup")],
            step(
              "Rinse and chop broccoli. Steam over simmering water until tender, about 6 minutes.",
              "",
              6
            ),
            6
          ],
          carrot: [
            "Carrot",
            [i("carrot", 2), i("bell pepper", 1)],
            step(
              "Wash the vegetables. Peel the carrots into ribbons and slice the bell pepper."
            ),
            5
          ],
          corn: [
            "Corn",
            [i("corn", 1, "cup")],
            step(
              "Drain the canned corn. Warm in a saucepan with a little water and drain again."
            ),
            4
          ]
        },
        sauce: {
          lemon: [
            "Lemon",
            [i("lemon juice", 2, "tbsp"), i("parsley", 2, "tbsp")],
            step("Wash and chop parsley and stir it into the lemon juice.")
          ],
          salsa: [
            "Salsa",
            [i("salsa", 0.5, "cup")],
            step("Spoon the salsa over the top.")
          ],
          sesame: [
            "Sesame",
            [i("soy sauce", 2, "tbsp"), i("sesame seeds", 2, "tsp")],
            step(
              "Stir the sesame seeds into the soy sauce and drizzle over the bowls."
            )
          ],
          peanut: [
            "Peanut",
            [i("peanut butter", 2, "tbsp"), i("lemon juice", 1, "tbsp")],
            step(
              "Whisk peanut butter, lemon juice and a little warm water into a sauce. Drizzle over each serving."
            )
          ]
        }
      };
      var slots = Object.keys(sets);
      var options = Object.fromEntries(
        slots.map((k) => [
          k,
          Object.entries(sets[k]).map(([id, [name, ingredients]]) => ({
            id,
            name,
            ingredients: ingredients.map((x) => x.name)
          }))
        ])
      );
      function bowl(input) {
        const keys = slots.map((k) => input?.[k]);
        if (keys.some(
          (v, index) => typeof v !== "string" || !Object.hasOwn(sets[slots[index]], v)
        ))
          throw new d.InputError("Choose a base, protein, vegetable and sauce.");
        const [base, protein, veg, sauce] = keys.map(
          (v, index) => sets[slots[index]][v]
        );
        const ingredients = [...base[1], ...protein[1], ...veg[1], ...sauce[1]];
        const tags = input.protein === "chicken" ? [] : ["vegetarian", "vegan"];
        if (!ingredients.some((x) => x.allergens.includes("wheat")))
          tags.push("gluten-free");
        const id = "bowl." + keys.join(".");
        const minutes = Math.max(base[3], protein[3] + veg[3] + 6);
        const steps = [
          base[2],
          veg[2],
          protein[2],
          step("Divide the base, vegetables and cooked protein between bowls."),
          sauce[2]
        ];
        if (input.sauce === "lemon")
          steps.push(step("Spoon the lemon and parsley dressing over each bowl."));
        const result = recipe(
          id,
          sauce[0] + " " + protein[0].toLowerCase() + " " + base[0].toLowerCase() + " bowl with " + veg[0].toLowerCase(),
          2,
          minutes,
          ingredients,
          steps,
          tags
        );
        return m.details({
          ...result,
          custom: true,
          image: "bowl",
          components: Object.fromEntries(slots.map((k, index) => [k, keys[index]]))
        });
      }
      var swaps = [
        ["d1", "black beans", "pinto beans"],
        ["d2", "chickpeas", "white beans"],
        ["d4", "chickpeas", "white beans"],
        ["d5", "white beans", "chickpeas"],
        ["d6", "black beans", "pinto beans"],
        ["n02", "chickpeas", "white beans"],
        ["n07", "black beans", "pinto beans"],
        ["n08", "chickpeas", "white beans"],
        ["n09", "black beans", "pinto beans"],
        ["n12", "cucumber", "carrot", 2],
        ["n15", "spinach", "kale", 2],
        ["d7", "broccoli", "zucchini", 1, "count"],
        ["d2", "spinach", "kale", 2],
        ["n11", "mozzarella", "feta", 0.5, "cup"]
      ];
      function substitute(base, [id, from, to, quantity, unit]) {
        const label = to[0].toUpperCase() + to.slice(1);
        const single = (a) => a === "chickpeas" ? "chickpea" : a === "black beans" ? "black bean" : a === "white beans" ? "white bean" : a === "pinto beans" ? "pinto bean" : a;
        const replace = (s) => s.replaceAll(new RegExp(from + "|" + single(from), "gi"), (match) => {
          const value = match.toLowerCase() === from ? to : single(to);
          return /^[A-Z]/.test(match) ? value[0].toUpperCase() + value.slice(1) : value;
        });
        const ingredients = base.ingredients.map(
          (x) => x.name === from ? i(to, quantity ?? x.quantity, unit ?? x.unit) : x
        );
        const steps = base.steps.map((s) => ({
          ...s,
          instruction: replace(s.instruction),
          tip: replace(s.tip)
        }));
        if (to === "kale")
          steps.unshift(
            step(
              "Wash the kale, discard tough stems and slice the leaves very thinly. Allow a few extra minutes for the leaves to soften."
            )
          );
        if (to === "zucchini")
          steps[0].instruction = "Heat the oven to 425 F (220 C). Wash and cube the sweet potato and zucchini. Drain and rinse canned chickpeas.";
        const name = replace(base.name).replace("Pinto beans ", "Pinto bean ");
        return m.details({
          ...base,
          id: id + "." + to.replaceAll(" ", "-"),
          image: base.id,
          cuisine: m.cuisine(base.id),
          name: name === base.name ? base.name + " with " + label.toLowerCase() : name,
          ingredients,
          steps,
          custom: true,
          substitution: { from, to, original: id },
          prep_time_minutes: base.prep_time_minutes + (to === "kale" ? 5 : 0)
        });
      }
      function variants(all) {
        return swaps.flatMap((rule) => {
          const original = all.find((r) => r.id === rule[0]);
          return original ? [substitute(original, rule)] : [];
        });
      }
      function resolve(id, all = seedRecipes) {
        if (typeof id !== "string") throw new d.InputError("Choose a recipe.");
        const found = all.find((r) => r.id === id);
        if (found) return m.details(found);
        const parts = id.split(".");
        if (parts.length === 5 && parts[0] === "bowl")
          return bowl(
            Object.fromEntries(slots.map((name, index) => [name, parts[index + 1]]))
          );
        const variant = variants(all).find((r) => r.id === id);
        if (variant) return variant;
        throw new d.InputError("Recipe not found.", 404);
      }
      function withKitchen(all, user) {
        const custom = user?.kitchen?.recipes || [];
        const result = all.map(m.details);
        for (const id of custom)
          if (!result.some((r) => r.id === id)) result.push(resolve(id, all));
        return result;
      }
      function remember(user, r) {
        if (!r.custom || user.kitchen.recipes.includes(r.id)) return;
        if (user.kitchen.recipes.length >= 500)
          throw new d.InputError(
            "Your recipe collection is full. Remove an unused recipe first.",
            409
          );
        user.kitchen.recipes.push(r.id);
      }
      function preview(payload, user, all) {
        const result = payload.components ? bowl(payload.components) : resolve(payload.recipe_id, all);
        const max = d.number(
          payload.max_minutes ?? 120,
          "Cooking time",
          10,
          120,
          true
        );
        d.preferences(user, all);
        if (!d.eligible(result, user, max))
          throw new d.InputError(
            "That combination conflicts with your diet or time limit. Try different ingredients.",
            422
          );
        return m.explain(
          result,
          user,
          payload.servings ? d.number(payload.servings, "People", 1, 8, true) : 1
        );
      }
      function combinations(selected = {}) {
        for (const key of Object.keys(selected))
          if (!slots.includes(key) || !Object.hasOwn(sets[key], selected[key]))
            throw new d.InputError("Choose a supported ingredient.");
        let pool = [{}];
        for (const slot of slots)
          pool = pool.flatMap(
            (p) => (selected[slot] ? [selected[slot]] : Object.keys(sets[slot])).map(
              (k) => ({ ...p, [slot]: k })
            )
          );
        return pool.map(bowl);
      }
      function suggest(payload, user, all) {
        const limit = d.number(
          payload.max_minutes ?? 30,
          "Cooking time",
          10,
          120,
          true
        );
        const servings = d.number(payload.servings ?? 1, "People", 1, 8, true);
        if (!m.goals.includes(payload.goal ?? "pantry"))
          throw new d.InputError("Choose a supported cooking goal.");
        d.preferences(user, all);
        const eligible = combinations(payload.components || {}).filter(
          (r) => d.eligible(r, user, limit)
        );
        const choices = m.ranked(eligible, user, {
          goal: payload.goal ?? "pantry",
          servings
        });
        if (!choices.length)
          throw new d.InputError(
            "No bowls match all your choices. Try more time or clear an ingredient.",
            422
          );
        return choices.slice(0, 3).map((x) => m.explain(x.recipe, user, servings));
      }
      module.exports = {
        options,
        slots,
        bowl,
        combinations,
        variants,
        resolve,
        withKitchen,
        remember,
        preview,
        suggest
      };
    }
  });

  // backend/journal.js
  var require_journal = __commonJS({
    "backend/journal.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      function active(user) {
        return user.meal_plans.flatMap(
          (plan) => (plan.entries || []).flatMap((entry) => {
            const completion = plan.completions?.[entry.id];
            return completion ? [{ ...completion, date: entry.date, plan_id: plan.id }] : [];
          })
        );
      }
      async function history(user, db, { complete = false } = {}) {
        const [rows] = await db.execute(
          "SELECT record FROM meal_archive WHERE user_id=? ORDER BY recorded_at DESC" + (complete ? "" : " LIMIT 500"),
          [user.id]
        );
        const [photos] = await db.execute(
          "SELECT entry_id,revision FROM meal_photos WHERE user_id=?",
          [user.id]
        );
        const images = new Map(photos.map((r) => [r.entry_id, r.revision]));
        return [...active(user), ...rows.map((r) => ({ ...r.record, plan_id: null }))].map((r) => ({ ...r, photo: images.get(r.entry_id) || null })).sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
      }
      async function archive(user, plan, db) {
        for (const event of active({ ...user, meal_plans: [plan] })) {
          await db.execute(
            "INSERT INTO meal_archive (entry_id,user_id,record,recorded_at) VALUES (?,?,?,?)",
            [
              event.entry_id,
              user.id,
              JSON.stringify({ ...event, plan_id: null }),
              new Date(event.recorded_at)
            ]
          );
        }
        await db.execute(
          "DELETE FROM kitchen_shares WHERE owner_id=? AND plan_id=? AND kind='shopping'",
          [user.id, plan.id]
        );
      }
      function destination(user, payload, recipe, all) {
        const plan = d.planFrom(user, payload.plan_id);
        const target = plan.entries.find((e) => e.id === payload.entry_id);
        if (!target) throw new d.InputError("Choose a dinner to replace.", 404);
        const date = payload.local_date;
        if (date && target.date < d.dateString(date).toISOString().slice(0, 10))
          throw new d.InputError("Choose today or a later cooking day.", 422);
        if (plan.entries.some(
          (e) => e.source_entry_id === target.id && plan.completions?.[e.id]
        ))
          throw new d.InputError("This batch has already been served.", 409);
        if (target.recipe_id === recipe.id)
          throw new d.InputError("This recipe is already planned on that day.", 409);
        d.swapPlan(
          plan,
          { version: payload.version, entry_id: target.id, new_recipe_id: recipe.id },
          user,
          all
        );
        plan.checked = [];
        return plan;
      }
      module.exports = { active, history, archive, destination };
    }
  });

  // backend/kitchen-core.js
  var require_kitchen_core = __commonJS({
    "backend/kitchen-core.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      var k = require_kitchen_domain();
      var m = require_market();
      var { spending } = require_budget();
      var s = require_recipe_studio();
      function shopping(user, plan, all) {
        user = d.forPlan(user, plan);
        const warnings = k.remainingEntries(plan).filter(
          (e) => e.kind === "cook" && !d.eligible(
            all.find((r) => r.id === e.recipe_id) || { ingredients: [] },
            user,
            plan.max_minutes
          )
        ).map(
          (e) => `${e.date}: this saved dinner no longer matches your settings. Swap it before using this list.`
        );
        return {
          ...warnings.length ? { shopping_list_items: [], already_have_items: [] } : d.shoppingList(plan, all, user.pantry, user.shopping_list_items),
          warnings
        };
      }
      function shop(plan, user, all) {
        const list = shopping(user, plan, all);
        const prices = user.kitchen.prices;
        const stores = [...new Set(prices.map((i) => i.store))];
        const active = m.quote(list.shopping_list_items, prices, plan.store);
        const comparisons = stores.map((store) => {
          const { items: items2, ...summary } = m.quote(
            list.shopping_list_items,
            prices,
            store
          );
          return summary;
        });
        const { items, ...estimate } = active;
        return {
          ...list,
          shopping_list_items: items,
          comparisons,
          estimate,
          spending: spending(plan, estimate)
        };
      }
      function catalog(all) {
        const guest = { pantry: [], favorites: [], kitchen: { prices: [] } };
        return {
          recipes: all.map((r) => m.explain(r, guest)),
          options: s.options,
          cuisines: [...Object.keys(m.cuisines), "Everyday"],
          units: Object.keys(d.units)
        };
      }
      function snapshot(user, recipes, events, selected, {
        guest = false,
        circle = { people: [], items: [] },
        usage = [],
        assistant = false,
        stores = false
      } = {}) {
        const all = [...recipes];
        const plans = user.meal_plans.filter((p) => p.entries);
        const plan = plans.find((p) => p.id === selected) || plans.at(-1);
        const prefs = d.forPlan(user, plan);
        const explained = (recipe) => ({
          ...m.explain(recipe, user, plan?.servings || 1, plan?.store),
          fits_plan: d.matchesDiet(recipe, prefs),
          experience: m.experience(recipe.id, events)
        });
        const prices = user.kitchen.prices;
        const eligible = m.ranked(
          all.filter((r) => d.eligible(r, user)),
          user,
          {
            servings: plan?.servings || 1,
            goal: plan?.goal || "balanced",
            recent: events.filter((e) => e.kind === "cook").map((r) => r.recipe_id),
            history: events,
            max_minutes: plan?.max_minutes,
            cuisines: plan?.cuisines,
            store: plan?.store
          }
        );
        let list = null;
        if (plan) {
          try {
            d.preferences(prefs, all);
            list = shop(plan, user, all);
          } catch (error) {
            if (!(error instanceof d.InputError)) throw error;
            list = {
              warnings: [error.message],
              already_have_items: [],
              shopping_list_items: [],
              comparisons: [],
              estimate: null
            };
          }
        }
        const shared = new Set(
          circle.items.flatMap(
            (x) => x.body.recipe_id ? [x.body.recipe_id] : x.body.plan?.recipe_ids || []
          )
        );
        for (const id of shared)
          if (!all.some((r) => r.id === id))
            all.push({ ...s.resolve(id, all), shared_only: true });
        return {
          user_id: user.id,
          username: user.username,
          guest,
          dietary_preferences: user.dietary_preferences,
          dietary_restrictions: user.dietary_restrictions,
          ...k.pantryResult(user),
          favorites: user.favorites,
          manual: user.shopping_list_items,
          prices,
          recipes: all.map(explained),
          variants: s.variants(all).filter((r) => d.eligible(r, user)).map(explained),
          recommendations: eligible.slice(0, 10).map((x) => ({ id: x.recipe.id, reasons: x.reasons })),
          plans: plans.map((p) => ({
            id: p.id,
            start_date: p.start_date,
            servings: p.servings,
            count: p.entries.length,
            completed: Object.keys(p.completions || {}).length
          })),
          legacy: user.meal_plans.filter((p) => !p.entries).map((p) => ({ id: p.id, count: p.recipe_ids?.length || 0 })),
          plan: plan ? {
            ...plan,
            overview: m.overview(plan, all),
            leftover_warnings: Object.fromEntries(
              plan.entries.map((e) => [e.id, k.leftoverWarning(plan, e)]).filter(([, warning]) => warning)
            )
          } : null,
          list,
          history: events,
          circle,
          usage,
          assistant,
          stores
        };
      }
      function dietaryOptions(all) {
        return {
          diets: d.diets,
          exclusions: [
            .../* @__PURE__ */ new Set([
              ...Object.keys(d.exclusionGroups),
              ...Object.keys(d.families),
              ...Object.keys(require_foods()),
              ...all.flatMap((r) => r.ingredients.map((i) => i.name).filter(Boolean))
            ])
          ].sort()
        };
      }
      function cooking(plan, entryId, all, user) {
        const entry = plan.entries.find((e) => e.id === entryId);
        if (!entry) throw new d.InputError("Dinner not found.", 404);
        const recipe = all.find((r) => r.id === entry.recipe_id);
        if (!recipe?.base_servings)
          throw new d.InputError("Recipe not available for guided cooking.", 409);
        const completion = k.completeEntry(plan, entry.id);
        const warning = k.leftoverWarning(plan, entry);
        if (warning) throw new d.InputError(warning, 422);
        const prefs = d.forPlan(user, plan);
        if (!completion) d.preferences(prefs, all);
        if (!completion && !d.eligible(recipe, prefs, plan.max_minutes))
          throw new d.InputError(
            "This dinner no longer matches your dietary settings. Swap it before cooking.",
            422
          );
        let progress = plan.progress?.[entryId];
        if (!progress || progress.recipe_id !== recipe.id || progress.servings !== entry.servings)
          progress = {
            recipe_id: recipe.id,
            servings: entry.servings,
            step: 0,
            completed: false,
            timer_ends_at: null
          };
        const displayRecipe = entry.kind === "leftover" ? {
          ...recipe,
          steps: [
            {
              instruction: "Reheat your reserved portion until it reaches 165 F (74 C).",
              tip: "Use a food thermometer. Only use leftovers chilled within 2 hours (1 hour above 90 F) and refrigerated for at most 4 days. Discard if unsure."
            }
          ]
        } : recipe;
        return {
          entry,
          recipe: displayRecipe,
          progress: { ...progress, revision: progress.revision ?? 0 },
          version: plan.version,
          completion,
          usage: k.cookingUsage(entry, recipe, user.pantry),
          pantry_revision: k.pantryRevision(user.pantry),
          source_finished: entry.kind !== "leftover" || Boolean(k.completeEntry(plan, entry.source_entry_id))
        };
      }
      function advance(user, plan, entryId, payload, all) {
        d.checkVersion(plan, payload?.version);
        const result = cooking(plan, entryId, all, user);
        if (result.completion)
          throw new d.InputError(
            "This dinner is already finished. Undo it before restarting.",
            409
          );
        const progress = result.progress;
        if ((payload.revision ?? 0) !== progress.revision)
          throw new d.InputError(
            "Cooking progress changed on another device. Check the latest step and timer before trying again.",
            409
          );
        progress.revision++;
        progress.step = d.number(
          payload.step,
          "Cooking step",
          0,
          result.recipe.steps.length - 1,
          true
        );
        if (typeof payload.completed !== "boolean")
          throw new d.InputError("Choose a cooking status.");
        progress.completed = payload.completed;
        if (payload.timer_ends_at !== null)
          d.number(
            payload.timer_ends_at,
            "Timer",
            0,
            Date.now() + 24 * 60 * 60 * 1e3,
            true
          );
        const held = payload.timer_paused_seconds ?? null;
        if (held !== null) {
          d.number(held, "Paused timer", 1, 86400, true);
          if (payload.timer_ends_at !== null)
            throw new d.InputError("A timer can be running or paused, not both.");
        }
        progress.timer_paused_seconds = held;
        progress.timer_ends_at = payload.timer_ends_at;
        plan.progress ||= {};
        plan.progress[result.entry.id] = progress;
        return { ...result, progress };
      }
      function swap(plan, payload, user, all, auto = false) {
        const target = plan.entries.find((e) => e.id === payload.entry_id);
        if (!target || !auto || target.kind !== "cook" || target.locked || plan.completions?.[target.id])
          return d.swapPlan(plan, payload, user, all, auto);
        d.checkVersion(plan, payload.version);
        const candidates = d.matchingRecipes(all, d.forPlan(user, plan), plan.max_minutes).filter((r) => r.id !== target.recipe_id);
        const selected = m.ranked(
          candidates,
          user,
          m.replacementOptions(user, plan, target, all)
        )[0];
        if (!selected)
          throw new d.InputError(
            "No different dinner fits your dietary, time and store settings.",
            422
          );
        return d.swapPlan(
          plan,
          { ...payload, new_recipe_id: selected.recipe.id },
          user,
          all
        );
      }
      function editPlan(user, plan, payload, all, events) {
        d.checkVersion(plan, payload?.version);
        if (payload.action === "servings") {
          if (k.hasCompletions(plan))
            throw new d.InputError(
              "Portions are fixed after cooking starts. Create a new plan for a different number of people.",
              409
            );
          plan.servings = d.number(payload.servings, "People", 1, 8, true);
        } else if (payload.action === "lock") {
          const entry = plan.entries.find(
            (e) => e.id === payload.entry_id && e.kind === "cook"
          );
          if (!entry || typeof payload.locked !== "boolean")
            throw new d.InputError("Choose a cooking day to keep.");
          entry.locked = payload.locked;
        } else if (payload.action === "fresh") {
          const entry = plan.entries.find((e) => e.id === payload.entry_id);
          if (!entry || entry.kind !== "leftover" || k.completeEntry(plan, entry.id))
            throw new d.InputError("Choose an unserved leftover night.", 409);
          const source = plan.entries.find((e) => e.id === entry.source_entry_id);
          if (!source || !k.completeEntry(plan, source.id) && (source.locked || plan.progress?.[source.id]))
            throw new d.InputError(
              "Finish or unlock the original batch before changing its size.",
              409
            );
          const dish = d.matchingRecipes(all, d.forPlan(user, plan), plan.max_minutes).find((r) => r.id === payload.new_recipe_id);
          if (!dish)
            throw new d.InputError(
              "Choose a dinner within your diet and time limit.",
              422
            );
          const preview = d.syncPlan({
            ...plan,
            progress: {},
            entries: plan.entries.map(
              (e) => e === entry ? { ...e, kind: "cook", source_entry_id: null, recipe_id: dish.id } : { ...e }
            )
          });
          const { stock } = m.replacementOptions(user, preview, entry, all);
          if (m.evaluate(dish, user, plan.servings, stock, plan.store).unavailable)
            throw new d.InputError(
              "This dinner needs an item marked unavailable at your store.",
              422
            );
          Object.assign(entry, {
            kind: "cook",
            source_entry_id: null,
            recipe_id: dish.id,
            locked: false
          });
          if (plan.progress) delete plan.progress[entry.id];
        } else if (payload.action === "receipt") {
          const receipt = plan.purchases?.find((r) => r.id === payload.receipt_id);
          if (!receipt || payload.total_cents === void 0)
            throw new d.InputError(
              "Choose a receipt and enter its total or clear the amount."
            );
          receipt.total_cents = k.receiptTotal(payload.total_cents);
        } else if (payload.action === "store") {
          const name = payload.store;
          if (name !== null && (typeof name !== "string" || !user.kitchen.prices.some((i) => i.store === name)))
            throw new d.InputError("Select a saved store or use example prices.");
          plan.store = name;
        } else if (payload.action === "replan") {
          m.replan(plan, user, all, events);
        } else throw new d.InputError("Unknown plan change.");
        if (!["lock", "store", "receipt"].includes(payload.action)) plan.checked = [];
        plan.version++;
        return d.syncPlan(plan);
      }
      function tick(user, plan, payload, all) {
        if (payload?.version !== void 0) d.checkVersion(plan, payload.version);
        k.ensureRemainingMealsMatch(plan, all, user);
        const list = d.shoppingList(plan, all, user.pantry, user.shopping_list_items);
        if (typeof payload?.checked !== "boolean" || !list.shopping_list_items.some((i) => i.key === payload.key))
          throw new d.InputError(
            "The shopping list changed. Reload it before checking this item.",
            409
          );
        plan.checked = (plan.checked || []).filter(
          (key) => key !== payload.key && list.shopping_list_items.some((i) => i.key === key)
        );
        if (payload.checked) plan.checked.push(payload.key);
        return { checked: plan.checked };
      }
      function updateNotes(plan, entryId, payload) {
        d.checkVersion(plan, payload?.version);
        const completion = k.completeEntry(plan, entryId);
        if (!completion)
          throw new d.InputError(
            "Finish this dinner before saving observations.",
            409
          );
        completion.feedback = k.feedback(payload.feedback);
        plan.version++;
        return { completion, version: plan.version };
      }
      module.exports = {
        shopping,
        shop,
        catalog,
        snapshot,
        dietaryOptions,
        cooking,
        advance,
        swap,
        editPlan,
        tick,
        updateNotes
      };
    }
  });

  // backend/recipe-card.js
  var require_recipe_card = __commonJS({
    "backend/recipe-card.js"(exports, module) {
      "use strict";
      var { createHash } = require_crypto();
      var d = require_meal_domain();
      var m = require_market();
      var s = require_recipe_studio();
      var { shop } = require_kitchen_core();
      var { seedRecipes } = require_seedRecipes();
      var hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
      var invalid = () => new d.InputError(
        "Paste one complete myChef code starting with MC1/. Ask your friend for a fresh copy if needed."
      );
      function parse(code) {
        if (typeof code !== "string" || code.length > 650 || !/^MC1\/[RW]\/[a-z0-9.,/-]+$/.test(code.trim()))
          throw invalid();
        const fields = code.trim().split("/");
        const week = fields[1] === "W";
        if (fields.length !== (week ? 7 : 3)) throw invalid();
        const ids = fields.at(-1).split(",");
        if (ids.length > 7 || ids.some((id) => !/^[a-z][a-z0-9.-]{0,75}$/.test(id)))
          throw invalid();
        let plan = null;
        if (week) {
          if (!/^[1-7]$/.test(fields[2]) || !/^[1-8]$/.test(fields[3]) || !/^[1-9]\d{1,2}$/.test(fields[4]) || Number(fields[4]) > 120 || !/^(?:[01]|c[cl]{0,6})$/.test(fields[5]))
            throw invalid();
          plan = {
            days: Number(fields[2]),
            servings: Number(fields[3]),
            max_minutes: Number(fields[4]),
            leftovers: fields[5] === "1" || fields[5].includes("l"),
            ...fields[5].startsWith("c") ? { pattern: fields[5] } : {}
          };
          if (plan.leftovers && plan.days === 1) throw invalid();
          const pattern = d.batchPattern(plan.days, plan.leftovers, plan.pattern);
          if (ids.length !== pattern.replaceAll("l", "").length) throw invalid();
        } else if (ids.length !== 1) throw invalid();
        try {
          const dishes = ids.map((id) => s.resolve(id, seedRecipes));
          if (week && dishes.some(
            (r) => r.meal_type !== "dinner" || r.prep_time_minutes > plan.max_minutes
          ))
            throw invalid();
          return { plan, dishes };
        } catch {
          throw invalid();
        }
      }
      function alternative(original, user, all, limit, stock, servings, used) {
        if (original.meal_type !== "dinner") return null;
        const base = original.substitution?.original || original.id;
        const pool = all.concat(s.variants(seedRecipes)).filter((r) => d.eligible(r, user, limit));
        if (original.components) {
          try {
            pool.push(
              ...s.suggest(
                { servings, goal: "pantry", max_minutes: limit },
                user,
                all
              )
            );
          } catch (error) {
            if (!(error instanceof d.InputError)) throw error;
          }
        }
        const ingredients = new Set(original.ingredients.map((i) => i.name));
        const ranked = m.ranked(pool, user, {
          stock,
          servings,
          used,
          goal: "pantry"
        });
        let best = null, score = -Infinity;
        for (const item of ranked) {
          const r = item.recipe;
          const overlap = r.ingredients.filter((i) => ingredients.has(i.name)).length;
          const fraction = overlap / (r.ingredients.length + ingredients.size - overlap);
          const total = item.rank + (r.substitution?.original === base ? 500 : 0) + (original.cuisine === r.cuisine ? 35 : 0) + fraction * 175;
          if (total > score) {
            score = total;
            best = r;
          }
        }
        return best;
      }
      function preview(input, user, all) {
        const { plan, dishes } = parse(input.code);
        d.preferences(user, all);
        const prefs = d.forPlan(
          user,
          user.meal_plans.find((p) => p.id === input.plan_id)
        );
        const servings = plan ? d.number(input.servings ?? plan.servings, "People", 1, 8, true) : dishes[0].base_servings;
        if (plan) {
          d.dateString(input.start_date);
          if (input.local_date && d.dateString(input.start_date) < d.dateString(input.local_date))
            throw new d.InputError("Choose today or a later date.");
        }
        const rows = [], used = [];
        let stock = user.pantry, allowed = true;
        const batches = plan ? d.batchPattern(plan.days, plan.leftovers, plan.pattern).match(/cl?/g) : ["c"];
        for (const [index, dish] of dishes.entries()) {
          const count = servings * batches[index].length;
          const conflict = !d.matchesDiet(dish, user);
          let chosen = dish;
          if (conflict && input.adapt === true) {
            chosen = alternative(
              dish,
              user,
              all,
              plan?.max_minutes ?? Math.max(35, dish.prep_time_minutes),
              stock,
              count,
              used
            ) ?? dish;
          }
          const ok = d.matchesDiet(chosen, user);
          if (!ok) allowed = false;
          else {
            stock = m.evaluate(chosen, user, count, stock).stock;
            used.push(chosen.id);
          }
          const displayed = m.explain(chosen, user, count);
          rows.push({
            original: dish.name,
            changed: chosen.id !== dish.id,
            conflict,
            dish: { ...displayed, fits_plan: d.matchesDiet(chosen, prefs) }
          });
        }
        let total = null, items = [];
        if (allowed && plan) {
          const combined = all.concat(rows.map((x) => x.dish));
          const copy = m.generate(
            { ...plan, servings, recipe_ids: used, start_date: input.start_date },
            user,
            combined
          );
          const list = shop(copy, user, combined);
          items = list.shopping_list_items.map(d.formatItem);
          if (!list.estimate.unpriced) total = list.estimate.cents;
        }
        const data = {
          kind: plan ? "plan" : "recipe",
          plan,
          servings,
          rows,
          allowed,
          total_cents: total,
          items
        };
        return {
          ...data,
          preview_id: hash([
            input.code,
            input.adapt === true,
            plan ? input.start_date : null,
            plan ? servings : null,
            data,
            user.dietary_preferences,
            user.dietary_restrictions,
            user.pantry
          ])
        };
      }
      function save(input, user, all) {
        if (typeof input.preview_id !== "string" || !/^[a-f0-9]{64}$/.test(input.preview_id))
          throw new d.InputError("Review the code before saving it.");
        const key = input.operation_id;
        if (typeof key !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key))
          throw new d.InputError("Review the code again to save it.");
        const stamp = hash([
          input.preview_id,
          input.code,
          input.start_date,
          input.local_date,
          input.servings,
          input.adapt
        ]);
        const recent = user.kitchen.imports || [];
        const saved = recent.find((x) => x.key === key);
        if (saved) {
          if (saved.stamp !== stamp)
            throw new d.InputError("Review changes before saving a new copy.", 409);
          return { ...saved.result, replayed: true };
        }
        const receipt = preview(input, user, all);
        if (!receipt.allowed)
          throw new d.InputError(
            "Review the ingredients that conflict with your settings before saving.",
            422
          );
        if (receipt.preview_id !== input.preview_id)
          throw new d.InputError(
            "Your kitchen changed. Preview the code again.",
            409
          );
        if (receipt.plan && user.meal_plans.length >= 100)
          throw new d.InputError("Remove an older plan before adding another.");
        const result = {};
        const dishes = receipt.rows.map((x) => x.dish);
        const newItems = dishes.filter((r) => r.custom && !user.kitchen.recipes.includes(r.id)).map((r) => r.id);
        if (user.kitchen.recipes.length + new Set(newItems).size > 500)
          throw new d.InputError("Remove an unused recipe to make room.");
        if (receipt.plan) {
          const plan = m.generate(
            {
              ...receipt.plan,
              start_date: input.start_date,
              servings: receipt.servings,
              recipe_ids: dishes.map((r) => r.id)
            },
            user,
            all.concat(dishes)
          );
          user.meal_plans.push(plan);
          result.plan_id = plan.id;
        } else {
          result.recipe_id = dishes[0].id;
          user.favorites = [.../* @__PURE__ */ new Set([...user.favorites, result.recipe_id])];
        }
        for (const r of dishes) s.remember(user, r);
        user.kitchen.imports = [...recent, { key, stamp, result }].slice(-32);
        return result;
      }
      module.exports = { parse, preview, save };
    }
  });

  // backend/kitchen-requests.js
  var require_kitchen_requests = __commonJS({
    "backend/kitchen-requests.js"(exports, module) {
      "use strict";
      var { createHash, randomUUID } = require_crypto();
      var d = require_meal_domain();
      var { measure: measure2 } = require_measures();
      var m = require_market();
      var k = require_kitchen_core();
      var studio = require_recipe_studio();
      var { ingredient } = require_seedRecipes();
      var hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
      var answer = (message) => ({ action: "answer", message, recipes: [] });
      var dollar = (n) => "$" + (n / 100).toFixed(2);
      var knownFoods = /* @__PURE__ */ new Set([
        ...Object.keys(require_foods()),
        ...Object.keys(d.families)
      ]);
      var withSpace = (line, phrase) => (" " + line + " ").includes(" " + phrase + " ");
      var counts = "zero one two three four five six seven eight nine ten eleven twelve".split(
        " "
      );
      function normalizeCounts(text) {
        return text.replace(
          /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,
          (match) => String(counts.indexOf(match))
        );
      }
      function stamp(result, user, plan) {
        if (!["draft", "swap", "extra"].includes(result.action)) return result;
        const signature = hash([
          result,
          user.dietary_preferences,
          user.dietary_restrictions,
          user.pantry,
          user.shopping_list_items,
          user.kitchen?.prices,
          plan?.id,
          plan?.version,
          plan?.checked,
          plan?.progress
        ]);
        return { ...result, proposal_id: signature };
      }
      function summarize(list) {
        return {
          total_cents: list.estimate?.unpriced ? null : list.estimate?.cents ?? null,
          count: list.shopping_list_items.length,
          items: list.shopping_list_items.map((i) => d.formatItem(i)),
          unpriced: list.estimate?.unpriced || 0
        };
      }
      function difference(before, after) {
        if (after.warnings.length)
          return { message: after.warnings[0], added: [], removed: [], changed: [] };
        const valid = before.warnings.length === 0;
        const { total_cents: old } = summarize(before), { total_cents: next } = summarize(after);
        const map = (list) => new Map(
          list.shopping_list_items.filter((i) => !i.manual).map((i) => [d.ingredientKey(i), i])
        );
        const a = map(before), b = map(after);
        const added = [], removed = [], changed = [];
        for (const [id, item] of b) {
          const prev = a.get(id);
          if (!prev) added.push(d.formatItem(item));
          else if (Math.abs(m.convert(prev, item.unit) - item.quantity) > 1e-6)
            changed.push(
              item.name + " from " + measure2(prev) + " to " + measure2(item)
            );
        }
        for (const [id, item] of a) if (!b.has(id)) removed.push(d.formatItem(item));
        const delta = old != null && next != null && valid ? next - old : null;
        const note = next == null ? "Some items have no price." : "Estimated list total is " + dollar(next) + "." + (delta ? " That's " + dollar(Math.abs(delta)) + (delta < 0 ? " less." : " more.") : "");
        return {
          added,
          removed,
          changed,
          message: (valid ? "" : "Restores your list. ") + note,
          total_cents: next,
          delta_cents: delta
        };
      }
      function previewChanges(user, plan, entry, ideas, all) {
        const before = k.shop(plan, user, all);
        return ideas.map((idea) => {
          const copy = structuredClone(plan);
          d.swapPlan(
            copy,
            { entry_id: entry.id, version: copy.version, new_recipe_id: idea.id },
            user,
            all
          );
          const after = k.shop(copy, user, all);
          return { ...idea, changes: difference(before, after) };
        });
      }
      function cheaper(user, plan, all) {
        if (!plan)
          return answer("Plan a dinner first so I can compare grocery lists.");
        user = d.forPlan(user, plan);
        const before = k.shop(plan, user, all);
        if (before.warnings.length) return answer(before.warnings[0]);
        if (before.estimate.unpriced)
          return answer(
            "I can't compare complete totals yet. Check your unpriced or unavailable items in Shopping."
          );
        const options = plan.entries.filter(
          (entry2) => entry2.kind === "cook" && !entry2.locked && !plan.completions?.[entry2.id] && !plan.progress?.[entry2.id]
        );
        if (!options.length)
          return answer(
            "All cooking days are kept, started or finished. I left them alone."
          );
        const cart = require_budget().basket(user, plan, all, m.price);
        const choices = d.matchingRecipes(all, user, plan.max_minutes);
        const move = cart.best(options, choices);
        if (!move)
          return answer(
            "I couldn't lower the grocery total in one swap without repeating a dinner. Your plan is unchanged."
          );
        const { entry, dish, previous } = move;
        const article = m.replacementOptions(user, plan, entry, all);
        const details = m.evaluate(
          dish,
          user,
          entry.servings,
          article.stock,
          plan.store
        );
        const ideas = previewChanges(
          user,
          plan,
          entry,
          [
            {
              id: dish.id,
              reasons: [dish.cuisine + " dinner"],
              missing_cents: details.missing_cents,
              servings: entry.servings
            }
          ],
          all
        );
        const delta = ideas[0].changes.delta_cents;
        if (delta == null || delta >= 0)
          return answer("I couldn't verify a lower total. Your plan is unchanged.");
        return stamp(
          {
            action: "swap",
            entry_id: entry.id,
            version: plan.version,
            message: "Swap " + previous.name + " on " + entry.date + " for " + dish.name + " to save an estimated " + dollar(-delta) + " on your list." + (plan.entries.some((e) => e.source_entry_id === entry.id) ? " Its leftover night changes too." : "") + " I used your pantry and " + (plan.store ? "your recorded prices where available, plus example prices." : "example prices.") + " Whole packages may cost more.",
            recipes: ideas
          },
          user,
          plan
        );
      }
      function extraRequest(raw, user, plan, all) {
        if (!/^(?:please )?(?:add|put|buy|pick up)\b/.test(raw)) return null;
        if (!plan)
          return answer(
            "Create a dinner plan before adding an extra to your shopping list."
          );
        const input = normalizeCounts(raw).replace(/^(?:please )?(?:add|put|buy|pick up) /, "").replace(
          / (?:to|on|onto) (?:my |the |our )?(?:shopping |grocery )?list$/,
          ""
        );
        const match = input.match(/^(\d{1,5}(?:\.\d{1,3})?|\d{1,2}\/\d{1,2}) (.+)$/);
        const example = () => answer(
          'Give me one measured ingredient, such as "Add 2 cups of rice to my list". Use Shopping to enter other extras.'
        );
        if (!match) return example();
        const [n, den = 1] = match[1].split("/").map(Number);
        let rest = match[2], unit = "count";
        const first = d.normalizeUnit(rest.split(" ")[0]);
        if (Object.hasOwn(d.units, first)) {
          unit = first;
          rest = rest.split(" ").slice(1).join(" ").replace(/^of /, "");
        }
        const name = d.normalizeName(rest);
        if (!m.food(name) || !Number.isFinite(n / den) || n / den < 1e-3 || n / den > 1e5)
          return example();
        const tagged = ingredient(name, n / den, unit);
        const tags = tagged.allergens;
        const meat = [
          "chicken breast",
          "ground beef",
          "turkey",
          "ground turkey",
          "caesar dressing",
          "salmon",
          "shrimp"
        ].includes(name);
        const labels = [];
        if (!meat) labels.push("vegetarian");
        if (!meat && !["egg", "dairy", "milk"].some((tag) => tags.includes(tag)) && name !== "honey")
          labels.push("vegan");
        if (!tags.includes("wheat") && !tags.includes("gluten"))
          labels.push("gluten-free");
        if (!d.matchesDiet(
          { base_servings: 1, dietary_tags: labels, ingredients: [tagged] },
          user
        ))
          return answer(
            "That item conflicts with your dietary settings. Your shopping list is unchanged."
          );
        const list = k.shop(plan, user, all);
        if (list.warnings.length) return answer(list.warnings[0]);
        const item = d.ingredient(tagged);
        const price = m.price(item, user.kitchen.prices, plan.store);
        if (price.unavailable)
          return answer(
            "Your selected store is marked out of that item. Check your price book."
          );
        return stamp(
          {
            action: "extra",
            message: "Add " + d.formatItem(item) + " as an extra?" + (price.cents == null ? " No matching price." : " About " + dollar(price.cents) + " at " + (price.source === "example" ? "example prices" : "your recorded price") + ".") + " Extras appear on every plan until bought or removed. Check the package for allergens.",
            item,
            recipes: []
          },
          user,
          plan
        );
      }
      function draftRequest(raw, user, plan, all, today, history) {
        if (!/^(?:please )?(?:plan\b|(?:create|make|build) (?:me )?(?:a |my )?(?:meal plan|week|\d+\b))/.test(
          normalizeCounts(raw)
        ))
          return null;
        const unsupported = () => answer(
          'Try "Plan 5 vegan dinners for 2 under $35 with leftovers". I can also use a start day, minutes per meal or a specific ingredient to skip.'
        );
        let input = normalizeCounts(raw).replace(/^please /, "").replace(/gluten free/g, "gluten-free").replace(
          /,\s*(?=(?:no|avoid|without|excluding|starting|with|under|for|in|on)\b)/g,
          " "
        ).replace(/(\d+)[- ](days?|nights?|dinners?)\b/g, "$1 $2").replace(/\s+/g, " ").trim();
        if (/(?:^|\s)(?:-|\+)\s*(?:\d|\$)|\d\s*-\s*\d+(?![\d-])\b/.test(
          input.replace(/\b20\d\d-\d\d-\d\d\b/g, "")
        ) || /\b(?:\d+(?:\.\d+)?)\s*(?:to|through)\s*\d+/.test(input))
          return unsupported();
        if (/\b(?:keto|paleo|halal|kosher|pescatarian|sodium|calories?|diabetic|diabetes|low carb|low fat|low sugar|\S+-free)\b/.test(
          input.replaceAll("gluten-free", "")
        ))
          return unsupported();
        if (/\b(?:or|except|only|breakfast|lunch|instead|change|swap|my current|edit|replace|replan)\b/.test(
          input
        ))
          return unsupported();
        if ((input.match(/\bleftovers?\b/g) || []).length > 1) return unsupported();
        input = input.replace(/\b(?:no|without) leftovers?\b/, "").trim();
        const leftovers = /\bleftovers?\b/.test(input);
        const minutes = input.match(
          /\b(under |less than |within |at most |in )?(\d{1,3})[ -](?:min|mins|minutes?)\b/
        );
        const max = minutes ? Number(minutes[2]) - Number(["under ", "less than "].includes(minutes[1])) : 30;
        if (max < 10 || max > 120)
          return answer("Choose a time between 10 and 120 minutes per dinner.");
        const price = input.match(/\$\s?(\d+(?:\.\d{1,2})?)(?![\d.])/) || input.match(/\b(\d+(?:\.\d{1,2})?) dollars?\b/);
        const budget = price ? Math.round(Number(price[1]) * 100) : null;
        if (input.includes("$") && !price?.[0].includes("$") || price && !budget || budget > 1e6 || /\bper (person|meal|day|dinner)\b/.test(input) && price)
          return answer(
            "Use one grocery target for the plan, like $35. It guides choices and isn't a guaranteed checkout price."
          );
        const explicit = input.match(/\b20\d\d-\d\d-\d\d\b/);
        let size = input;
        for (const x of [minutes, price, explicit])
          if (x) size = size.replace(x[0], " ");
        size = size.replace(/\s+/g, " ").trim();
        const dayMatch = size.match(
          /\b(\d+) (?:(?:quick|fast|easy|cheap|affordable|budget|vegan|vegetarian|gluten-free|high protein|italian|east asian|south asian|mexican|mediterranean|weeknight) )*(?:dinners?|days?|nights?|meals?)\b/
        );
        if (dayMatch) size = size.replace(dayMatch[0], " ");
        const peopleMatch = size.match(/\b(?:for |serves? )(\d+)\b/) || size.match(/\b(\d+) (?:servings?|people|portions?)\b/);
        const days = Number(
          dayMatch?.[1] ?? (/\b(?:dinner|meal tonight)\b/.test(input) ? 1 : 5)
        );
        const servings = Number(peopleMatch?.[1] ?? plan?.servings ?? 2);
        if (!(days >= 1 && days <= 7 && servings >= 1 && servings <= 8))
          return answer("Choose 1 to 7 dinners for 1 to 8 people.");
        const goal = /\b(cheap|cheapest|affordable|budget)\b/.test(input) || budget != null ? "budget" : /\bprotein\b/.test(input) ? "protein" : /\b(quick|fast|easy)\b/.test(input) ? "quick" : input.includes("pantry") ? "pantry" : "balanced";
        const diets = d.diets.filter((t) => withSpace(input, t));
        const avoid = [
          ...input.matchAll(
            /\b(?:without|no|exclude|excluding|avoid|skip) (.+?)(?= for | under | in | with | starting | on | within | and (?:without|no|exclude|avoid|skip) |$)/g
          )
        ];
        const excluded = avoid.flatMap(
          (x) => x[1].split(/(?: and |,\s*)/).map(d.normalizeName)
        );
        if (excluded.some(
          (name) => !knownFoods.has(name) && !Object.hasOwn(d.exclusionGroups, name)
        ))
          return answer(
            "I couldn't verify that exclusion. Choose an ingredient or group in dietary settings before planning."
          );
        const normalized = d.preferences(
          {
            dietary_preferences: [
              .../* @__PURE__ */ new Set([...user.dietary_preferences, ...diets])
            ],
            dietary_restrictions: [
              .../* @__PURE__ */ new Set([...user.dietary_restrictions, ...excluded])
            ]
          },
          all
        );
        const prefs = { ...user, ...normalized };
        const cuisines = Object.keys(m.cuisines).filter(
          (t) => withSpace(input, t.toLowerCase())
        );
        const weekdays = "sunday monday tuesday wednesday thursday friday saturday".split(" ");
        const selected = weekdays.filter((w) => withSpace(input, w));
        const occurrences = input.match(
          /\b(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|tomorrow|today|tonight|20\d\d-\d\d-\d\d)\b/g
        ) || [];
        if (occurrences.length > 1)
          return answer("Give me one start date for the plan.");
        let start = today;
        if (explicit) start = d.dateString(explicit[0]);
        else if (/\btomorrow\b/.test(input))
          start = new Date(today.getTime() + 864e5);
        else if (selected.length) {
          const away = (weekdays.indexOf(selected[0]) - today.getUTCDay() + 7) % 7;
          start = new Date(
            today.getTime() + 864e5 * (away || (input.includes("next ") ? 7 : 0))
          );
        }
        if (start < today) return answer("Choose today or a later start date.");
        let remainder = input;
        for (const x of avoid) remainder = remainder.replace(x[0], "");
        for (const x of [minutes, price, explicit])
          if (x) remainder = remainder.replace(x[0], "");
        for (const v of [
          ...diets,
          ...cuisines.map((t) => t.toLowerCase()),
          ...selected
        ])
          remainder = remainder.replaceAll(v, "");
        remainder = remainder.replace(
          /\b(?:please|plan|me|a|the|my|our|week|weeknight|of|build|new|create|make|dinners?|meals?|nights?|days?|for|to|people|servings?|portions?|serves?|under|with|and|using|use|pantry|leftovers?|up|in|each|per|at|most|within|quick|fast|easy|cheap|affordable|budget|cheapest|high|protein|on|starting|start|next|today|tonight|tomorrow)\b/g,
          ""
        ).replace(/[,\s-]/g, "");
        if (dayMatch) remainder = remainder.replace(dayMatch[1], "");
        if (peopleMatch) remainder = remainder.replace(peopleMatch[1], "");
        if (remainder) return unsupported();
        const params = {
          start_date: start.toISOString().slice(0, 10),
          days,
          servings,
          max_minutes: max,
          leftovers: days > 1 && leftovers,
          goal,
          cuisines,
          budget_cents: budget,
          store: plan?.store || null
        };
        const candidate = m.generate(params, prefs, all, history);
        const quote = summarize(k.shop(candidate, prefs, all));
        const filters = [...diets, ...excluded.map((t) => "no " + t), ...cuisines];
        const draft = {
          ...params,
          recipe_ids: candidate.entries.filter((e) => e.kind === "cook").map((e) => e.recipe_id),
          dates: candidate.entries.map(({ date, kind, recipe_id }) => ({
            date,
            kind,
            recipe_id
          })),
          quote,
          filters,
          preferences: {
            dietary_preferences: diets,
            dietary_restrictions: [...new Set(excluded)]
          }
        };
        const message = (days === 1 ? "Here's one dinner" : "Here are " + days + " dinners") + " for " + servings + (servings === 1 ? " person. " : " people. ") + (filters.length ? "I used these filters for this plan only (" + filters.join(", ") + "). " : "") + "Your saved preferences stay the same.";
        return stamp({ action: "draft", message, recipes: [], draft }, user, plan);
      }
      function confirm(payload, user, all, history, preview) {
        const { operation_id: id, proposal_id: proposal } = payload;
        if (typeof id !== "string" || typeof proposal !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) || !/^[0-9a-f]{64}$/.test(proposal))
          throw new d.InputError("Ask again for a new preview.");
        const key = hash([
          proposal,
          payload.recipe_id,
          payload.message,
          payload.local_date,
          payload.plan_id
        ]);
        const receipts = user.kitchen.helper_receipts || [];
        const existing = receipts.find((item) => item.id === id);
        if (existing) {
          if (existing.key !== key)
            throw new d.InputError(
              "Start a new request before applying a different change.",
              409
            );
          return { ...existing.result, replayed: true };
        }
        const plan = payload.plan_id ? d.planFrom(user, payload.plan_id) : null;
        const result = preview(payload, user, plan, all, history);
        if (result.proposal_id !== proposal)
          throw new d.InputError(
            "Your kitchen changed since this preview. Ask again to see the latest choices.",
            409
          );
        let planId = plan?.id;
        if (result.action === "draft") {
          if (user.meal_plans.length >= 100)
            throw new d.InputError("Remove an older plan before adding another.");
          const { preferences } = result.draft;
          const scoped = d.forPlan(user, { filters: preferences });
          const created = m.generate(result.draft, scoped, all, history);
          if (preferences.dietary_preferences.length || preferences.dietary_restrictions.length)
            created.filters = preferences;
          user.meal_plans.push(created);
          planId = created.id;
        } else if (result.action === "swap" && plan && result.recipes.some((r) => r.id === payload.recipe_id)) {
          const item = result.recipes.find((r) => r.id === payload.recipe_id);
          const addition = item.dish && !all.some((r) => r.id === item.id) ? studio.resolve(item.id, all) : null;
          d.swapPlan(
            plan,
            {
              version: result.version,
              entry_id: result.entry_id,
              new_recipe_id: payload.recipe_id
            },
            user,
            addition ? [...all, addition] : all
          );
          if (addition) studio.remember(user, addition);
        } else if (result.action === "extra" && plan) {
          if (user.shopping_list_items.length >= 100)
            throw new d.InputError("Remove some extra items first.");
          user.shopping_list_items.push({ ...result.item, id: randomUUID() });
        } else throw new d.InputError("Choose one of the previewed actions.", 422);
        const receipt = { plan_id: planId, action: result.action };
        user.kitchen.helper_receipts = [
          ...receipts,
          { id, key, result: receipt }
        ].slice(-32);
        return receipt;
      }
      module.exports = {
        stamp,
        previewChanges,
        cheaper,
        extraRequest,
        draftRequest,
        confirm,
        difference
      };
    }
  });

  // backend/kitchen-questions.js
  var require_kitchen_questions = __commonJS({
    "backend/kitchen-questions.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      var k = require_kitchen_domain();
      var m = require_market();
      var core = require_kitchen_core();
      var answer = (message, action = "answer") => ({
        message,
        action,
        recipes: []
      });
      var money = (cents) => "$" + (cents / 100).toFixed(2);
      var plural = (count, noun) => count + " " + noun + (count === 1 ? "" : "s");
      var facts = (n) => n ? "About " + n.kcal + " kcal, " + n.protein + " g protein, " + n.carbs + " g carbs and " + n.fat + " g fat per serving." : "I don't have a complete nutrition estimate.";
      function budgetAnswer(plan, user, all) {
        const list = core.shop(plan, user, all);
        if (list.warnings.length) return answer(list.warnings[0], "planner");
        const { estimate, spending } = list;
        const projection = spending.projected_cents;
        const lines = [
          money(spending.spent_cents) + " recorded for this plan.",
          "About " + money(estimate.cents) + " still to buy for the quantities listed.",
          money(projection) + " projected" + (spending.partial ? " (partial)." : ".")
        ];
        if (spending.missing_totals)
          lines.push(
            plural(spending.missing_totals, "receipt") + " missing a total."
          );
        if (estimate.unpriced)
          lines.push(plural(estimate.unpriced, "item") + " without a price.");
        if (plan.budget_cents != null) {
          const diff = plan.budget_cents - projection;
          const target = money(plan.budget_cents) + " target";
          lines.push(
            diff < 0 ? "That's " + (spending.partial ? "at least " : "") + money(-diff) + " over your " + target + "." : spending.partial ? "Your " + target + " might still be exceeded." : money(diff) + " left against your " + target + "."
          );
        }
        if (estimate.examples)
          lines.push("Includes example prices. Full packages may cost more.");
        return answer(lines.join(" "), "shopping");
      }
      function question(input, user, plan, all, matches, today) {
        const q = input.replace(/[’]/g, "'").replace(/^please /, "");
        const budget = /^(?:am i (?:over|under|on|within) (?:my )?budget|how (?:much (?:have (?:i|we) spent|did (?:i|we) spend|(?:will|do) (?:my |the )?(?:groceries|dinners) cost|is left (?:in|of) (?:my |the )?budget|is (?:my |the )?(?:shopping list|grocery bill))|(?:is|are) (?:my |our |we )(?:budget|doing (?:on|with) (?:my |our |the )?budget))|(?:check|show)(?: me)? (?:my |the )?(?:budget|spending|grocery total)|what(?:'s| is) (?:my |the )?(?:budget|grocery total|projected total))(?: (?:this week|so far|on groceries|for (?:my|the|this) (?:week|plan)))?$/.test(
          q
        );
        const nutrition = /\b(?:calories|kcal|protein|nutrition|carbs|macros|fat|fiber)\b/.test(q);
        const week = /\b(?:this week|the week|my week|this plan|my plan|on average|average dinner|cook nights|how many nights)\b/.test(
          q
        );
        const meal = /^(?:what(?:'s| is| are| do| did| am| ingredients| meals| dinners| time)|when (?:do|am|are)|how (?:long|many|much)|do (?:i|we) (?:need|have)|is there|show (?:me )?(?:my |the )?(?:week|plan|dinner|nutrition|macros)|(?:dinner|leftovers|nutrition|macros) (?:for |on )?)/.test(
          q
        );
        if (!budget && (!meal || !/\b(?:dinners?|meals?|cooking|cook|leftovers?|eating|eat|having|plan|planned|scheduled|tonight|tomorrow|today|week|ingredients|servings|portions|reheats?)\b/.test(
          q
        ) && !nutrition && !matches.length))
          return null;
        if (/\b(?:change|replace|instead|swap|switch|new|suggest|ideas|could|can|make me)\b/.test(
          q
        ))
          return null;
        if (!plan)
          return answer(
            "There isn't a dinner plan open. Try 'Plan 3 dinners for 2'."
          );
        if (budget) return budgetAnswer(plan, user, all);
        if (matches.length > 1)
          return answer("Ask about one date or the week as a whole.", "planner");
        if (!matches.length && week && !/\b(?:today|tonight|tomorrow|yesterday|sunday|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)\b/.test(
          q
        )) {
          const o = m.overview(plan, all);
          const warning2 = core.shopping(user, plan, all).warnings[0];
          if (warning2) return answer(warning2, "planner");
          return answer(
            plural(o.batches, "cook night") + " and " + plural(o.reheats, "reheat") + ". " + (o.cooking_minutes == null ? "" : "About " + o.cooking_minutes + " minutes of cooking, excluding reheating. ") + "For an average dinner, " + facts(o.average).replace(/^About/, "expect about"),
            "planner"
          );
        }
        const specified = /\b(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|tomorrow|yesterday|20\d\d-\d\d-\d\d)\b/.test(
          q
        );
        const e = matches[0] || !specified && plan.entries.find((x) => x.date === today);
        if (!e)
          return answer(
            "I couldn't match that day in the open plan. Check the dates or open a different week.",
            "planner"
          );
        const r = all.find((recipe) => recipe.id === e.recipe_id);
        if (!r)
          return answer(
            "That recipe is unavailable. Review this dinner in the planner.",
            "planner"
          );
        const done = k.completeEntry(plan, e.id);
        if (!done && !d.eligible(r, d.forPlan(user, plan), plan.max_minutes))
          return answer(
            "This dinner conflicts with your current settings. Review it before cooking.",
            "planner"
          );
        const warning = k.leftoverWarning(plan, e);
        if (warning) return answer(warning, "planner");
        const lines = [r.name + "."];
        if (done) lines.push("Already recorded in your journal.");
        if (e.kind === "leftover") {
          lines.push("Reheat " + plural(e.servings, "reserved serving") + ".");
          if (!done && !k.completeEntry(plan, e.source_entry_id))
            lines.push("Cook and record the original batch first.");
        } else {
          lines.push(
            "About " + r.prep_time_minutes + " minutes for the recipe. " + plural(e.servings, "serving") + " in this batch."
          );
          if (e.servings > plan.servings)
            lines.push(
              plural(e.servings - plan.servings, "serving") + " reserved for the next dinner."
            );
          if (plan.progress?.[e.id] && !done)
            lines.push("Resume at step " + (plan.progress[e.id].step + 1) + ".");
          if (/\b(?:ingredients|need|buy|missing)\b/.test(q)) {
            const rows = k.cookingUsage(e, r, user.pantry);
            lines.push(
              "For this batch you'll need " + rows.map(d.formatItem).join(", ") + "."
            );
          }
        }
        if (nutrition) lines.push(facts(r.nutrition));
        return answer(lines.join(" "), "planner");
      }
      module.exports = { question };
    }
  });

  // backend/recipe-requests.js
  var require_recipe_requests = __commonJS({
    "backend/recipe-requests.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      var m = require_market();
      var s = require_recipe_studio();
      var requests = require_kitchen_requests();
      var answer = (message) => ({ action: "answer", message, recipes: [] });
      var supported = (name) => !!m.food(name) || Object.hasOwn(d.families, name) || Object.hasOwn(d.exclusionGroups, name);
      var term = (name) => d.normalizeName(name.replace(/^(the|my|some) /, ""));
      function hasFood(item, name) {
        return d.ingredientMatches(item.name, name) || Object.hasOwn(d.exclusionGroups, name) && d.exclusionGroups[name].some((tag) => item.allergens?.includes(tag));
      }
      function present(dish, name) {
        return dish.ingredients.some((i) => hasFood(i, name));
      }
      function reviewed(proposals, { target, current, user, plan, all, history }, { goal, limit, servings, message }) {
        const candidates = proposals.filter(
          (r) => r.id !== current?.id && d.eligible(r, user, limit)
        );
        const options = target ? m.replacementOptions(user, plan, target, all) : { store: plan?.store };
        const ranked = m.ranked(candidates, user, {
          ...options,
          goal,
          history,
          servings,
          max_minutes: limit
        }).slice(0, 3);
        if (!ranked.length)
          return answer(
            "I couldn't match those ingredients, time and dietary settings. Try a different ingredient or check the recipe studio. Nothing changed."
          );
        const ideas = ranked.map(({ recipe, reasons, facts }) => ({
          id: recipe.id,
          dish: m.explain(recipe, user, servings, options.store),
          reasons,
          missing_cents: facts.missing_cents,
          servings
        }));
        if (!target) return { action: "suggest", recipes: ideas, message };
        const extended = [
          ...all,
          ...ranked.map((x) => x.recipe).filter((r) => !all.some((a) => a.id === r.id))
        ];
        return requests.stamp(
          {
            action: "swap",
            message: message + " Review the list before changing " + target.date + " and any linked leftovers.",
            entry_id: target.id,
            version: plan.version,
            recipes: requests.previewChanges(user, plan, target, ideas, extended)
          },
          user,
          plan
        );
      }
      function substitution(input, ctx) {
        const { current, target, plan, all } = ctx;
        if (/^(?:please )?(?:swap|replace|change|switch) (?:for|with|to)\b/.test(input))
          return null;
        const m1 = input.match(
          /^(?:please )?(?:swap|replace|change|switch) (.+?) (?:for|with|to) (.+)$/
        );
        const m2 = input.match(
          /^(?:please )?(?:use|substitute) (.+?) (?:instead of|for) (.+)$/
        );
        const invalid = () => answer(
          'I can only change ingredients with an available recipe variation. Try "Replace black beans with pinto beans on Monday" or choose another dinner.'
        );
        if (!m1 && !m2)
          return /\b(instead of|substitute)\b/.test(input) ? invalid() : null;
        const from = term(m1 ? m1[1] : m2[2]), to = term(m1 ? m1[2] : m2[1]);
        if (!supported(from) && !m2 && /^(?:a |the |my )?(?:dinner|meal|it|this|tonight|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)(?:'s dinner)?$/.test(
          from
        ))
          return null;
        if (!supported(from) || !supported(to) || from === to || !target || !current)
          return invalid();
        if (!present(current, from))
          return answer(
            "That dinner doesn't list " + from + ". Open its recipe to check your options."
          );
        let variations = [];
        if (current.components) {
          for (const key of s.slots) {
            const slot = s.options[key].find((v) => v.id === current.components[key]);
            if (!slot.ingredients.some((i) => d.ingredientMatches(i, from))) continue;
            for (const option of s.options[key]) {
              if (!option.ingredients.some((i) => d.ingredientMatches(i, to)))
                continue;
              variations.push(s.bowl({ ...current.components, [key]: option.id }));
            }
          }
        } else if (current.substitution) {
          if (current.substitution.from === to && current.substitution.to === from)
            variations = [s.resolve(current.substitution.original, all)];
        } else {
          variations = s.variants(all).filter(
            (r) => r.substitution.original === current.id && r.substitution.from === from && r.substitution.to === to
          );
        }
        const proposals = variations.filter(
          (r) => !present(r, from) && present(r, to)
        );
        if (!proposals.length) return invalid();
        return reviewed(proposals, ctx, {
          servings: target.servings,
          limit: plan.max_minutes,
          goal: "pantry",
          message: "Use " + to + " in place of " + from + " in " + current.name + "? Check the updated steps and quantities."
        });
      }
      function compose(input, ctx) {
        const { target, plan, user, all } = ctx;
        const invalid = () => answer(
          'Try "Make a high protein bowl with tofu and spinach in 30 minutes". Choose ingredients from the recipe studio.'
        );
        let line = input.replace(/^(?:please )?(?:(?:can|could|would) you )?/, "").replace(
          /^(?:(?:build|make|find|create|suggest|show|give|design|cook|prepare) (?:me )?|i want |i'd like )/,
          ""
        ).replace(
          /^(?:swap|change|replace|switch) (?:it |dinner |the meal )?(?:with|for|to) /,
          ""
        ).replace(/\bhigh-protein\b/g, "high protein").replace(/\bgluten free\b/g, "gluten-free");
        const speed = line.match(
          /\b(under |less than |in |within |up to |at most )?(\d{1,3})[ -]?(?:minutes?|mins?)\b/
        );
        let limit = target ? plan.max_minutes : 45;
        if (speed) {
          const requested = Number(speed[2]) - Number(["under ", "less than "].includes(speed[1]));
          if (requested < 10 || requested > 120) return invalid();
          limit = target ? Math.min(limit, requested) : requested;
          line = line.replace(speed[0], " ");
        }
        const goal = /\bhigh protein\b/.test(line) ? "protein" : /\b(?:quick|fast)\b/.test(line) ? "quick" : /\b(?:budget|cheap|affordable)\b/.test(line) ? "budget" : "pantry";
        const diets = d.diets.filter(
          (name) => (" " + line + " ").includes(" " + name + " ")
        );
        for (const diet of diets) line = line.replace(diet, " ");
        line = line.replace(
          /\b(?:a|an|some|high protein|quick|fast|cheap|budget|affordable|please|dinner|recipe|ideas?|bowls?)\b/g,
          " "
        ).replace(/\s+/g, " ").trim();
        const excluded = [];
        for (const match of line.matchAll(
          /\b(?:no|without|avoid|excluding) (.+?)(?= and (?:no|without|avoid|excluding) | using | with |$)/g
        )) {
          for (const item of match[1].split(/ and | or |, */)) {
            const name = term(item);
            if (!supported(name)) return invalid();
            excluded.push(name);
          }
          line = line.replace(match[0], " ");
        }
        line = line.replace(/\b(?:using|with|use|and|from|my pantry|my|the)\b/g, " ").replace(/,/g, " ").replace(/\s+/g, " ").trim();
        const components = {};
        const aliases = {
          chickpeas: ["chickpea"],
          beans: ["black bean"],
          noodles: ["rice noodle"],
          carrot: ["carrots", "bell peppers"],
          cucumber: ["tomatoes", "cucumbers"],
          sesame: ["sesame seed"],
          peanut: ["peanuts"],
          chicken: ["chicken breasts"]
        };
        const options = s.slots.flatMap(
          (slot) => s.options[slot].flatMap(
            (o) => [
              .../* @__PURE__ */ new Set([
                o.name.toLowerCase(),
                o.id,
                ...o.ingredients.filter((name) => name !== "olive oil"),
                ...aliases[o.id] || []
              ])
            ].map((word) => ({ slot, id: o.id, word }))
          )
        ).sort((a, b) => b.word.length - a.word.length);
        while (line.length) {
          const found = options.find((o) => (line + " ").startsWith(o.word + " "));
          if (!found || components[found.slot] && components[found.slot] !== found.id)
            return invalid();
          components[found.slot] = found.id;
          line = line.slice(found.word.length).trim();
        }
        const prefs = d.preferences(
          {
            dietary_preferences: [
              .../* @__PURE__ */ new Set([...user.dietary_preferences, ...diets])
            ],
            dietary_restrictions: [
              .../* @__PURE__ */ new Set([...user.dietary_restrictions, ...excluded])
            ]
          },
          all
        );
        const servings = target?.servings || plan?.servings || 2;
        return reviewed(
          s.combinations(components),
          { ...ctx, user: { ...user, ...prefs } },
          {
            goal,
            limit,
            servings,
            message: "I matched the ingredients to a measured bowl. Costs cover " + servings + (servings === 1 ? " serving." : " servings.") + " Open a recipe for the quantities and steps."
          }
        );
      }
      function recipeRequest(input, ctx) {
        const line = input.replace(
          /\b(?:(?:on|for|in) )?(?:today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)(?:'s)?\b/g,
          " "
        ).replace(/\s+/g, " ").trim();
        if (/\bbowls?\b/.test(line) && !ctx.all.some((r) => line.includes(r.name.toLowerCase())))
          return compose(line, ctx);
        return substitution(line, ctx);
      }
      module.exports = { recipeRequest };
    }
  });

  // backend/local-helper.js
  var require_local_helper = __commonJS({
    "backend/local-helper.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      var m = require_market();
      var requests = require_kitchen_requests();
      var { question } = require_kitchen_questions();
      var { recipeRequest } = require_recipe_requests();
      function lower(text) {
        return text.toLowerCase().trim().replace(/[?.!,]/g, " ").replace(
          /\b(today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday)[’']s\b/g,
          "$1"
        ).replace(/\s+/g, " ").trim();
      }
      function dayName(date) {
        return (/* @__PURE__ */ new Date(date + "T12:00:00Z")).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toLowerCase();
      }
      function findMatch(text, words2) {
        return [...words2].sort((a, b) => b.length - a.length).find((word) => (" " + text + " ").includes(" " + word + " "));
      }
      function local(payload, user, plan, all, history = []) {
        const input = lower(d.text(payload.message, "Request", 300));
        d.preferences(user, all);
        const today = d.dateString(payload.local_date), tomorrow = new Date(today.getTime() + 864e5).toISOString().slice(0, 10);
        const entries = plan?.entries || [];
        const includes = (word) => (" " + input + " ").includes(" " + word + " ");
        const matches = entries.filter(
          (e) => includes(dayName(e.date)) || includes(e.date) || (includes("today") || includes("tonight")) && e.date === payload.local_date || includes("tomorrow") && e.date === tomorrow
        );
        const swap = /\b(swap|change|replace|switch)\b/.test(input);
        const dialog = (message) => ({ message, recipes: [], action: "answer" });
        if (/\b(allerg(y|ic|en|ies)|safe|spoiled|ill|medical|pregnant|disease|undercooked)\b/.test(
          input
        ))
          return dialog(
            "I can't verify safety or medical suitability. Check ingredients, packaging and handling. I won't change your plan."
          );
        const raw = payload.message.trim().toLowerCase().replace(/[?.!]+$/g, "").replace(/\s+/g, " ");
        if (/^(?:please )?(?:(?:find|show|suggest) (?:me )?(?:a |one |the )?cheaper (?:swap|dinner|meal)|(?:lower|reduce|cut) (?:my |the )?(?:grocery|shopping) (?:cost|bill|total)|make (?:my |this )?(?:plan|week) cheaper|save money)$/.test(
          raw
        ))
          return requests.cheaper(user, plan, all);
        const direct = requests.extraRequest(raw, d.forPlan(user, plan), plan, all) || requests.draftRequest(raw, user, plan, all, today, history);
        if (direct) return direct;
        const info = question(input, user, plan, all, matches, payload.local_date);
        if (info) return info;
        if (matches.length || swap) user = d.forPlan(user, plan);
        if (!swap && /\b(shopping|groceries|buy|list)\b/.test(input)) {
          if (!plan) return dialog("Create a plan to build your grocery list.");
          const list = require_kitchen_core().shop(plan, user, all);
          if (list.warnings.length) return dialog(list.warnings[0]);
          const rows = list.shopping_list_items.filter((i) => !i.checked);
          const est = list.estimate;
          return {
            ...dialog(
              rows.length ? "You have " + rows.length + " unchecked items, including " + rows.slice(0, 4).map((i) => i.display).join(", ") + ". " + (est.unpriced ? "Some items have no price." : "The full list is about $" + (est.cents / 100).toFixed(2) + " at " + (est.examples ? "example or mixed prices." : "recorded prices.")) : "Everything on your list is checked or covered."
            ),
            action: "shopping"
          };
        }
        const hasDay = /(today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)/.test(
          input
        );
        if (matches.length > 1 || (swap || hasDay) && !matches.length)
          return dialog(
            "Choose one cooking day in the open plan. Try \u2018Swap Monday for something quicker\u2019."
          );
        if (!swap && hasDay && /^(?:what|who|when|how|why|is|can|could|should|do)\b/.test(input))
          return dialog(
            "I couldn't tell if you wanted a change. Ask what's for dinner tonight or name a day to swap."
          );
        const target = matches[0];
        if (target && (target.kind !== "cook" || target.locked || plan.completions?.[target.id]))
          return dialog(
            "Choose an unfinished, unlocked cooking day. Change a leftover dinner on its original cooking day."
          );
        const current = all.find((r) => r.id === target?.recipe_id);
        const withoutGluten = input.replace(/\bgluten[- ]free\b/g, "");
        if (/\b(?:keto|paleo|halal|kosher|pescatarian|sodium|calories?|diabetic|diabetes|low[- ](?:carb|fat|sugar)|\w+[- ]free|can't|cannot|except|minus|hold|omit|not|never|intoleran(?:ce|t))\b/.test(
          withoutGluten
        ))
          return dialog(
            "I couldn't verify that restriction. Ask for a supported diet or say which ingredients to exclude, like 'without dairy and soy'."
          );
        const recipe = recipeRequest(raw, {
          target,
          current,
          plan,
          user,
          all,
          history
        });
        if (recipe) return recipe;
        const quicker = /\b(faster|quicker)\b/.test(input);
        const goal = /\b(cheap|cheaper|budget|cheapest|affordable)\b/.test(input) ? "budget" : includes("protein") ? "protein" : quicker || includes("quick") ? "quick" : "pantry";
        const time = input.match(
          /\b(under|within|in|less than|at most|up to)?\s*(\d{1,3})\s*(?:min|minute|minutes|mins)\b/
        );
        const max = Math.min(
          plan?.max_minutes ?? 120,
          time ? Number(time[2]) - Number(["under", "less than"].includes(time[1])) : 120,
          quicker && current ? current.prep_time_minutes - 1 : 120
        );
        const names = /* @__PURE__ */ new Set([
          ...Object.keys(require_foods()),
          ...Object.keys(d.families)
        ]);
        const restrictions = [...user.dietary_restrictions], required = [];
        let portion = input.replace(/\bwith (?:something|a meal|a dinner|one)\b/g, "for something").replace(
          /\bwith (?=(?:vegan|gluten[- ]free|vegetarian|cheaper|quicker|faster|affordable|quick)\b)/g,
          "for "
        ).replace(/\buse up /g, "use ");
        const removed = [
          ...portion.matchAll(
            /\b(?:without|avoid|no|excluding|exclude|skip) (.+?)(?= for | in | with | under | using | on |(?: and)? (?:without|avoid|no|excluding|exclude|skip) |$)/g
          )
        ];
        for (const clause of removed) {
          for (const part of clause[1].split(/\s+(?:or|and)\s+/)) {
            const term = d.normalizeName(part);
            if (!names.has(term) && !Object.hasOwn(d.exclusionGroups, term))
              return dialog(
                "I don't recognize that exclusion. Pick an ingredient in dietary settings before changing a dinner."
              );
            restrictions.push(term);
          }
          portion = portion.replace(clause[0], "").replace(/\s+and\s*$/, "").trim();
        }
        const named = all.find((r) => portion.includes(lower(r.name)));
        const withFood = portion.match(
          /\b(?:using|with|use|include|featuring) (.+?)(?= for | in | under | on | within |$)/
        );
        if (withFood && !named && !/\b(pantry|what i have|my ingredients)\b/.test(withFood[1])) {
          for (const part of withFood[1].split(/\s+(?:and)\s+/)) {
            const term = d.normalizeName(
              part.replace(/^(my|some|the) /, "").replace(/ please$/, "")
            );
            if (!names.has(term))
              return dialog(
                "I couldn't match that ingredient. Try \u2018Find dinners with spinach\u2019 or \u2018Use my pantry\u2019."
              );
            required.push(term);
          }
        }
        if (!required.length && !named) {
          const term = findMatch(portion, names);
          if (term) required.push(term);
        }
        const prefs = d.preferences(
          {
            dietary_preferences: [
              .../* @__PURE__ */ new Set([
                ...user.dietary_preferences,
                ...d.diets.filter(
                  (t) => includes(t) || includes(t.replace("-", " "))
                )
              ])
            ],
            dietary_restrictions: [...new Set(restrictions)]
          },
          all
        );
        const pool = all.filter(
          (r) => r.id !== current?.id && d.eligible(r, prefs, max) && (!named || named.id === r.id) && required.every(
            (name) => r.ingredients.some((i) => d.ingredientMatches(i.name, name))
          )
        );
        if (!swap && !hasDay && !time && !named && !required.length && !removed.length && !/\b(pantry|fast|protein|cheaper|cheap|budget|affordable|cook|meal|dinner|vegetarian|vegan|gluten|quick|suggest|ideas)\b/.test(
          input
        ))
          return dialog(
            "I can suggest a dinner, check your shopping list or suggest a swap. Try \u2018Use my pantry\u2019."
          );
        const servings = target?.servings || plan?.servings || 1;
        const candidates = m.ranked(pool, user, {
          ...target ? m.replacementOptions(user, plan, target, all) : { used: plan?.recipe_ids || [], store: plan?.store },
          goal,
          servings,
          max_minutes: max,
          history
        });
        if (!candidates.length)
          return dialog(
            "I couldn't find a matching dinner. Try a different ingredient or more time. Your plan is unchanged."
          );
        const result = candidates.slice(0, 3).map((x) => ({
          id: x.recipe.id,
          reasons: x.reasons,
          missing_cents: x.facts.missing_cents,
          servings
        }));
        return requests.stamp(
          {
            action: target ? "swap" : "suggest",
            entry_id: target?.id,
            version: plan?.version,
            message: target ? "Pick a replacement for " + current.name + " on " + target.date + ". Your shopping list and any linked leftovers will update together." : "These ideas fit your saved settings. Choose one to see ingredients and steps.",
            recipes: target ? requests.previewChanges(user, plan, target, result, all) : result
          },
          user,
          plan
        );
      }
      module.exports = { local };
    }
  });

  // frontend/src/model.ts
  var import_measures;
  var init_model = __esm({
    "frontend/src/model.ts"() {
      "use strict";
      import_measures = __toESM(require_measures());
    }
  });

  // frontend/src/voice.ts
  var voice_exports = {};
  __export(voice_exports, {
    durationLabel: () => durationLabel,
    interpretCooking: () => interpretCooking,
    speak: () => speak
  });
  function durationLabel(seconds) {
    const parts = [
      [Math.floor(seconds / 3600), "hour"],
      [Math.floor(seconds % 3600 / 60), "minute"],
      [seconds % 60, "second"]
    ];
    return parts.filter(([n]) => n).map(([n, unit]) => n + " " + unit + (n === 1 ? "" : "s")).join(" and ");
  }
  function numeric(phrase) {
    if (/^(?:\d{1,5}(?:\.\d{1,3})?|\.\d{1,3})$/.test(phrase))
      return Number(phrase);
    if (phrase === "a" || phrase === "an") return 1;
    if (["half", "half a", "half an"].includes(phrase)) return 0.5;
    if (phrase.endsWith(" and a half")) {
      const base = numeric(phrase.slice(0, -11));
      return Number.isInteger(base) && base > 0 ? base + 0.5 : NaN;
    }
    const small = words.indexOf(phrase);
    if (small >= 0) return small;
    const parts = phrase.split(" ");
    const place = tens.indexOf(parts[0]);
    const ones = parts.length === 2 ? words.indexOf(parts[1]) : 0;
    if (place >= 0 && parts.length < 3 && ones >= 0 && ones < 10)
      return (place + 2) * 10 + ones;
    return NaN;
  }
  function duration(request) {
    let rest = request.replace(
      /^(?:start|set) (?:me )?(?:(?:a |the )?timer (?:for |to )?|a (?=[\d\w]+[ -]))?/,
      ""
    ).replace(/^timer (?:for )?/, "").replace(/ timer$/, "").replace(/\b(an|a) (half (?:hour|minute))\b/, "$2").replace(/([a-z0-9])-([a-z])/g, "$1 $2").replace(/(\d)([hms])/g, "$1 $2").replace(/^([a-z0-9 ]+) (minute|hour)s? and a half$/, "$1 and a half $2s");
    let last = 86400, seconds = 0;
    for (let i = 0; i < 3 && rest.length; i++) {
      const match = rest.match(
        /^([\w. ]{1,34}?) (hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?: (?:and )?|$)/
      );
      if (!match) return null;
      const n = numeric(match[1]);
      const factor = match[2][0] === "h" ? 3600 : match[2][0] === "m" ? 60 : 1;
      if (!Number.isFinite(n) || n < 0 || factor >= last) return null;
      seconds += n * factor;
      last = factor;
      rest = rest.slice(match[0].length);
    }
    return !rest && seconds >= 1 && seconds <= 86400 && Number.isInteger(seconds) ? seconds : null;
  }
  function ingredientLabel(s) {
    return s.replace(/\b(tomato|potato)es$/, "$1").replace(
      /\b(chickpea|egg|carrot|bean|onion|avocado|breast|cucumber|pepper|tortilla|shell|seed|mushroom|banana|noodle|lentil)s$/,
      "$1"
    );
  }
  function interpretCooking(text, data, now = Date.now()) {
    const q = text.toLowerCase().trim().replace(/[?!.,]+$/g, "").replace(/,\s+/g, " ").replace(/\s+/g, " ").replace(/^please /, "").replace(/ please$/, "");
    const answer = (text2, spoken) => ({
      kind: "answer",
      text: text2,
      spoken
    });
    const { step, timer_ends_at, timer_paused_seconds: held } = data.progress;
    const remaining = held || (timer_ends_at ? Math.max(0, Math.ceil((timer_ends_at - now) / 1e3)) : 0);
    const s = data.recipe.steps[step];
    if (!s) return answer("Reopen this dinner to reload its current step.");
    if (/^(?:next|next step|continue|go forward|go to (?:the )?next step)$/.test(q))
      return step + 1 < data.recipe.steps.length ? { kind: "step", step: step + 1 } : answer(
        "That's the last step. Review ingredients on screen before recording this meal."
      );
    if (/^(?:back|previous|go back|previous step|last step)$/.test(q))
      return step ? { kind: "step", step: step - 1 } : answer("You're on the first step.");
    const jump = q.match(/^(?:go to|jump to|read) step (\w+)$/);
    if (jump) {
      const index = numeric(jump[1]) - 1;
      if (Number.isInteger(index) && data.recipe.steps[index])
        return q.startsWith("read ") ? answer(data.recipe.steps[index].instruction) : { kind: "step", step: index };
      return answer(
        "There are " + data.recipe.steps.length + " steps in this recipe."
      );
    }
    if (/^(?:where am i|what step(?: am i on)?|current step)$/.test(q))
      return answer(
        "Step " + (step + 1) + " of " + data.recipe.steps.length + ". " + s.instruction
      );
    if (/^(?:repeat|read|read it|read step|read this step|repeat step|repeat that|what do i do)$/.test(
      q
    ))
      return answer(s.instruction);
    if (/^(?:what's next|what is next|read the next step)$/.test(q))
      return answer(
        data.recipe.steps[step + 1]?.instruction ?? "You're on the last step."
      );
    if (/^(?:tip|tips|any tips|help me)$/.test(q))
      return answer(s.tip || "No extra tip for this step. " + s.instruction);
    const oven = /^(?:oven (?:temp|temperature)|(?:what|which) (?:oven )?(?:temp|temperature)(?: (?:is|for|do i set|should i set|should) (?:the |my )?oven(?: to| be)?)|what (?:do i|should i) (?:set|preheat) (?:the |my )?oven to)$/.test(
      q
    );
    const internal = /^(?:internal (?:temp|temperature)|what (?:internal )?(?:temp|temperature) (?:is safe|should (?:it|the food) (?:be|reach)|do i (?:need|check))|how (?:do i|can i) (?:know|tell) (?:when|if) (?:it|it's|it is) (?:is )?done|is it done)$/.test(
      q
    );
    const both = /^(?:what (?:is |are )?(?:the )?(?:cooking )?temperatures?|temperature|temperatures|what temp|what temperature should i use)$/.test(
      q
    );
    if (oven || internal || both) {
      const method = data.recipe.steps.map((step2) => step2.instruction + " " + (step2.tip || "")).join(" ");
      const preheat = method.match(/oven to (\d{3} F \(\d{2,3} C\))/i)?.[1];
      const target = method.match(
        /\b(?:145 F \(63 C\)|160 F \(71 C\)|165 F \(74 C\))/
      )?.[0];
      const lines = [];
      if (preheat && !internal) lines.push("Set the oven to " + preheat + ".");
      if (target && !oven)
        lines.push(
          "Use a food thermometer to check for an internal temperature of " + target + "."
        );
      return answer(
        lines.join(" ") || (oven ? "This recipe doesn't specify an oven setting." : "This recipe doesn't specify that temperature. Check the written steps. I can't tell if the food is done.")
      );
    }
    if (/^pause (?:the |my )?timer$/.test(q)) {
      if (held) return answer("Your timer is already paused.");
      return remaining ? { kind: "pause", seconds: remaining } : answer("No timer is running.");
    }
    if (/^resume (?:the |my )?timer$/.test(q))
      return held ? { kind: "resume", seconds: held } : answer("There is no paused timer.");
    const extra = q.match(/^add (.+) to (?:the |my )?timer$/) ?? q.match(/^extend (?:the |my )?timer by (.+)$/);
    if (extra) {
      if (!remaining) return answer("Set a timer first.");
      const by = duration(extra[1]);
      if (!by || remaining + by > 86400)
        return answer(
          "Give a clear duration that keeps the timer within 24 hours."
        );
      return { kind: "extend", seconds: by };
    }
    if (/^(?:stop|cancel|clear) (?:the |my )?timer$/.test(q))
      return { kind: "timer", seconds: null };
    if (/^(?:how much time(?: is)? left|time left|timer status|check timer|how much longer)$/.test(
      q
    ))
      return answer(
        held ? "Timer paused with " + durationLabel(held) + " left." : timer_ends_at ? remaining ? "Timer has " + durationLabel(remaining) + " left." : "Time's up. Check your food." : "No timer is running."
      );
    if (/^(?:start|set)(?: a| the)? timer$/.test(q) && s.timer_minutes)
      return { kind: "timer", seconds: s.timer_minutes * 60 };
    if (/^(?:start|set|timer)\b/.test(q)) {
      const seconds = duration(q);
      if (seconds) return { kind: "timer", seconds };
      return answer(
        `I couldn't set that timer. Try "set a timer for 2 minutes and 30 seconds". Use one second to 24 hours.`
      );
    }
    if (/^(?:how many servings|how many portions|how many people|servings|how many does this serve)$/.test(
      q
    ))
      return answer(
        "This batch makes " + data.entry.servings + (data.entry.servings === 1 ? " serving." : " servings.")
      );
    if (/^(?:read ingredients|read the ingredients|ingredients|what do i need|what are the ingredients)$/.test(
      q
    ))
      return answer(
        data.usage.map((i) => (0, import_measures.measure)(i) + " " + i.name).join(", ") || "Use your reserved leftover portion.",
        data.usage.map((i) => (0, import_measures2.formatItem)(i, true)).join(", ") || void 0
      );
    if (/^(?:what (?:did i|did we) (?:substitute|swap|change)|substitutions?|replacements?|what changed)$/.test(
      q
    )) {
      const change = data.recipe.substitution;
      return answer(
        change ? "This version uses " + change.to + " in place of " + change.from + ". Follow the updated ingredients and method." : "No ingredient swap is recorded for this recipe."
      );
    }
    if (/^(?:nutrition|macros|how (?:much|many) (?:protein|fat|calories|carbs|fiber)(?: (?:is there|are there|in (?:this|one serving)|per serving|in this (?:dish|recipe|meal)))?)$/.test(
      q
    )) {
      const n = data.recipe.nutrition;
      if (!n || q.includes("fiber") && n.fiber == null)
        return answer("That estimate isn't available for this recipe.");
      return answer(
        "One serving has about " + n.kcal + " calories, " + n.protein + " grams of protein, " + n.carbs + " grams of carbs and " + n.fat + " grams of fat." + (n.fiber != null ? " About " + n.fiber + " grams of fiber." : "")
      );
    }
    if (/^(how much|how many|amount of) /.test(q)) {
      const query = ingredientLabel(
        q.replace(/^(how much|how many|amount of) /, "").replace(/^(?:of )?(?:the )?/, "").replace(
          /^(?:cups?|tablespoons?|teaspoons?|cloves?|ounces?|grams?) of /,
          ""
        ).replace(
          / (do i need|should i use|do i use|should i add|do i add|is there|for this batch)$/,
          ""
        )
      );
      const exact = data.usage.find((x) => query === ingredientLabel(x.name));
      const matches = data.usage.filter(
        (x) => query.length >= 3 && (" " + ingredientLabel(x.name) + " ").includes(" " + query + " ")
      );
      const item = exact ?? (matches.length === 1 ? matches[0] : void 0);
      if (item)
        return answer(
          (0, import_measures.measure)(item) + " " + item.name + " for this batch.",
          (0, import_measures2.formatItem)(item, true) + " for this batch."
        );
      return answer(
        matches.length > 1 ? "More than one ingredient matches. Ask for " + matches.map((i) => i.name).join(" or ") + "." : "I couldn't match that ingredient in this batch. Ask me to read ingredients."
      );
    }
    return answer(
      "Try next step, repeat, ingredients, how much rice, or set a timer for five minutes."
    );
  }
  function speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      text.replaceAll(" F (", " degrees Fahrenheit (").replaceAll(" C)", " degrees Celsius)")
    );
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  }
  var import_measures2, words, tens;
  var init_voice = __esm({
    "frontend/src/voice.ts"() {
      "use strict";
      init_model();
      import_measures2 = __toESM(require_measures());
      words = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
        " "
      );
      tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
    }
  });

  // backend/pantry.js
  var require_pantry = __commonJS({
    "backend/pantry.js"(exports, module) {
      "use strict";
      var { createHash } = require_crypto();
      var d = require_meal_domain();
      var k = require_kitchen_domain();
      var foods = require_foods();
      function parse(line, index) {
        const raw = line.toLowerCase().trim().replace(/\s+/g, " ");
        const fail = () => {
          throw new d.InputError(
            "Check item " + (index + 1) + ". Use a measured ingredient like '2 cups rice' or '4 eggs'. Add other items individually."
          );
        };
        const match = raw.match(
          /^(?:(\d{1,5}) )?(\d{1,5}\/\d{1,3}|\d{1,5}(?:\.\d{1,3})?|\.\d{1,3})\s+(.+)$/
        );
        if (!match || match[1] && !match[2].includes("/")) fail();
        const [n, den = 1] = match[2].split("/").map(Number);
        if (!den || match[1] && n >= den) fail();
        const value = Number(match[1] || 0) + n / den;
        if (!Number.isFinite(value) || value < 1e-3 || value > 1e5) fail();
        const parts = match[3].split(" ");
        const measure2 = d.normalizeUnit(parts[0]);
        const measured = Object.hasOwn(d.units, measure2);
        const name = d.normalizeName(
          measured ? parts.slice(1).join(" ").replace(/^of /, "") : match[3]
        );
        if (!Object.hasOwn(foods, name)) fail();
        const expected = foods[name].unit;
        const unit = measured ? measure2 : "count";
        if (d.units[expected][0] !== d.units[unit][0]) {
          throw new d.InputError(
            "Item " + (index + 1) + " needs " + (expected === "count" ? "a count" : "a unit like " + expected) + " for " + name + ". Use the unit in the recipe so it counts toward your list."
          );
        }
        return d.ingredient({ name, unit, quantity: d.round(value) });
      }
      function mark(pantry, key, value) {
        const row = pantry.find(
          (i) => d.ingredientKey(i) === key && i.quantity != null
        );
        if (!row || typeof value !== "boolean")
          throw new d.InputError("Choose an ingredient to use first.");
        if (value) row.use_first = true;
        else delete row.use_first;
      }
      function update(user, action, payload) {
        k.checkPantry(user, payload.pantry_revision);
        if (typeof payload.text !== "string" || payload.text.length > 2200)
          throw new d.InputError("Enter a short list, one measured food per line.");
        const items = payload.text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
        if (!items.length || items.length > 40)
          throw new d.InputError("Add 1 to 40 foods at once.");
        let pantry = structuredClone(user.pantry);
        const totals = /* @__PURE__ */ new Map();
        items.map(parse).forEach((i) => {
          const key = d.ingredientKey(i), prior = totals.get(key);
          if (prior)
            prior.quantity = d.round(
              prior.quantity + i.quantity * d.units[i.unit][1] / d.units[prior.unit][1]
            );
          else totals.set(key, i);
        });
        const rows = [...totals].map(([key, item]) => {
          pantry = d.addPantry(pantry, item);
          const result = pantry.find((i) => d.ingredientKey(i) === key);
          return {
            key,
            ...item,
            after: result.quantity,
            after_unit: result.unit,
            use_first: !!result.use_first
          };
        });
        if (pantry.length > 200 || pantry.some((i) => i.quantity > 1e5))
          throw new d.InputError(
            "This list would exceed the pantry limit. Check the quantities or remove old entries."
          );
        const preview_id = createHash("sha256").update(JSON.stringify([payload.pantry_revision, rows])).digest("hex");
        if (action === "preview") return { rows, preview_id };
        if (action !== "stock" || payload.preview_id !== preview_id)
          throw new d.InputError(
            "Review the amounts again before adding these items.",
            409
          );
        const first = payload.use_first;
        if (!Array.isArray(first) || first.length > rows.length || first.some((key) => !totals.has(key)))
          throw new d.InputError("Choose from the items in this list.");
        for (const row of rows) mark(pantry, row.key, first.includes(row.key));
        user.pantry = pantry;
        return k.pantryResult(user);
      }
      module.exports = { update };
    }
  });

  // ios/Rules/restore.js
  var require_restore = __commonJS({
    "ios/Rules/restore.js"(exports, module) {
      "use strict";
      var d = require_meal_domain();
      var k = require_kitchen_domain();
      var m = require_market();
      var studio = require_recipe_studio();
      var { seedRecipes } = require_seedRecipes();
      function check(condition) {
        if (!condition)
          throw new d.InputError("This backup has an invalid kitchen record.");
      }
      function object(value) {
        check(value && typeof value === "object" && !Array.isArray(value));
        return value;
      }
      function list(value, max) {
        check(Array.isArray(value) && value.length <= max);
        return value;
      }
      function int(value, min, max) {
        return d.number(value, "Backup value", min, max, true);
      }
      function stamp(value) {
        check(typeof value === "string" && new Date(value).toISOString() === value);
        return value;
      }
      function day(value) {
        return d.dateString(value).toISOString().slice(0, 10);
      }
      function amount(item) {
        const { name, unit } = d.ingredient({ ...item, quantity: 1 });
        return { name, unit, quantity: d.number(item.quantity, "Amount", 0, 1e5) };
      }
      function restore(source, fresh) {
        const seen = /* @__PURE__ */ new Set();
        function unique(id) {
          check(
            typeof id === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) && !seen.has(id.toLowerCase())
          );
          seen.add(id.toLowerCase());
          return id;
        }
        const user = fresh();
        check(source.schema === user.schema && source.id === user.id);
        const all = [...seedRecipes];
        for (const id of list(source.kitchen.recipes, 500)) {
          const r = studio.resolve(id, seedRecipes);
          check(r.id === id && r.custom && !user.kitchen.recipes.includes(id));
          all.push(r);
          user.kitchen.recipes.push(id);
        }
        const recipes = new Map(all.map((r) => [r.id, r]));
        function recipe(id) {
          const r = recipes.get(id);
          check(!!r);
          return r;
        }
        Object.assign(user, d.preferences(source, all));
        user.favorites = [
          ...new Set(list(source.favorites, 600).map((id) => recipe(id).id))
        ];
        user.pantry = list(source.pantry, 200).map((i) => ({
          id: unique(i.id),
          ...amount(i),
          ...i.use_first === true ? { use_first: true } : {}
        }));
        user.shopping_list_items = list(source.shopping_list_items, 100).map((i) => ({
          id: unique(i.id),
          ...d.ingredient(i)
        }));
        user.kitchen.prices = list(source.kitchen.prices, 300).map((i) => ({
          id: unique(i.id),
          ...m.observation(i),
          recorded_at: stamp(i.recorded_at)
        }));
        check(new Set(user.kitchen.prices.map((i) => i.store)).size <= 12);
        const finished = /* @__PURE__ */ new Set();
        function meal(event, entry) {
          const r = recipe(event.recipe_id);
          check(event.kind === "cook" || event.kind === "leftover");
          const id = entry ? entry.id : unique(event.entry_id);
          check(
            id === event.entry_id && (!entry || entry.recipe_id === r.id && entry.kind === event.kind)
          );
          finished.add(id);
          return {
            entry_id: id,
            recipe_id: r.id,
            recipe_name: r.name,
            kind: event.kind,
            servings: int(event.servings, 1, 16),
            recorded_at: stamp(event.recorded_at),
            feedback: k.feedback(event.feedback),
            used_ingredients: list(event.used_ingredients, 100).map((i) => {
              const a = amount(i);
              return { ...a, key: d.ingredientKey(a) };
            }),
            deducted: list(event.deducted, 200).map((i) => ({
              ...amount(i),
              ...i.use_first === true ? { use_first: true } : {}
            })),
            untracked: list(event.untracked, 100).map(amount),
            ...!entry ? { date: day(event.date), plan_id: null } : {}
          };
        }
        user.archive = list(source.archive, 2e4).map((event) => meal(event));
        user.meal_plans = list(source.meal_plans, 100).map((p) => {
          const plan = {
            id: unique(p.id),
            version: int(p.version, 1, 1e9),
            start_date: day(p.start_date),
            servings: int(p.servings, 1, 8),
            max_minutes: int(p.max_minutes, 10, 120),
            created_at: stamp(p.created_at),
            goal: p.goal,
            store: p.store == null ? null : d.text(p.store, "Store", 50),
            cuisines: list(p.cuisines, 6),
            budget_cents: p.budget_cents == null ? null : int(p.budget_cents, 1, 1e6),
            entries: [],
            progress: {},
            completions: {},
            checked: [],
            purchases: list(p.purchases ?? [], 50).map((receipt) => ({
              id: unique(receipt.id),
              recorded_at: stamp(receipt.recorded_at),
              total_cents: k.receiptTotal(receipt.total_cents),
              items: list(receipt.items, 100).map(d.ingredient)
            }))
          };
          if (p.filters) plan.filters = d.preferences(p.filters, all);
          check(
            m.goals.includes(plan.goal) && plan.cuisines.every(
              (x) => typeof x === "string" && (x === "Everyday" || Object.hasOwn(m.cuisines, x))
            )
          );
          const date = d.dateString(plan.start_date);
          check(list(p.entries, 7).length > 0);
          for (const e of p.entries) {
            const r = recipe(e.recipe_id), prior = plan.entries.at(-1);
            check(
              r.meal_type === "dinner" && r.prep_time_minutes <= plan.max_minutes
            );
            check(day(e.date) === date.toISOString().slice(0, 10));
            date.setUTCDate(date.getUTCDate() + 1);
            check(
              e.kind === "cook" ? e.source_entry_id == null : e.kind === "leftover" && prior?.kind === "cook" && prior.id === e.source_entry_id && prior.recipe_id === r.id
            );
            check(typeof e.locked === "boolean");
            const entry = {
              id: unique(e.id),
              date: e.date,
              kind: e.kind,
              recipe_id: r.id,
              source_entry_id: e.source_entry_id ?? null,
              locked: e.locked
            };
            plan.entries.push(entry);
            const recorded = p.completions?.[entry.id];
            if (recorded) {
              const item = meal(recorded, entry);
              if (entry.kind === "leftover")
                check(
                  !!plan.completions[prior.id] && item.servings === plan.servings
                );
              check(
                item.servings === plan.servings || item.servings === plan.servings * 2
              );
              plan.completions[entry.id] = item;
            }
            const progress = p.progress?.[entry.id];
            if (progress)
              plan.progress[entry.id] = {
                step: int(
                  progress.step,
                  0,
                  e.kind === "leftover" ? 0 : r.steps.length - 1
                ),
                revision: int(progress.revision ?? 0, 0, 1e9),
                completed: !!recorded,
                recipe_id: r.id,
                servings: int(progress.servings, 1, 16),
                timer_ends_at: null,
                timer_paused_seconds: null
              };
          }
          check(
            Object.keys(object(p.completions ?? {})).length === Object.keys(plan.completions).length
          );
          d.syncPlan(plan);
          const current = new Set(
            d.shoppingList(plan, all, user.pantry, user.shopping_list_items).shopping_list_items.map((i) => i.key)
          );
          plan.checked = [
            ...new Set(list(p.checked, 500).filter((key) => current.has(key)))
          ];
          return plan;
        });
        for (const [entry, revision] of Object.entries(object(source.photos))) {
          check(finished.has(entry));
          user.photos[entry] = unique(revision);
        }
        return user;
      }
      module.exports = { restore };
    }
  });

  // ios/Rules/kitchen.js
  var require_kitchen = __commonJS({
    "ios/Rules/kitchen.js"(exports, module) {
      var { randomUUID } = require_crypto();
      var d = require_meal_domain();
      var k = require_kitchen_domain();
      var m = require_market();
      var s = require_recipe_studio();
      var j = require_journal();
      var core = require_kitchen_core();
      var cards = require_recipe_card();
      var { local } = require_local_helper();
      var { seedRecipes } = require_seedRecipes();
      var { interpretCooking: interpretCooking2 } = (init_voice(), __toCommonJS(voice_exports));
      function fresh() {
        return {
          schema: 1,
          id: "device",
          username: "On this iPhone",
          dietary_preferences: [],
          dietary_restrictions: [],
          pantry: [],
          favorites: [],
          kitchen: { recipes: [], prices: [] },
          meal_plans: [],
          shopping_list_items: [],
          archive: [],
          photos: {}
        };
      }
      function history(user) {
        return [...j.active(user), ...user.archive].map((event) => ({ ...event, photo: user.photos[event.entry_id] ?? null })).sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
      }
      function addPlan(user, options, all) {
        if (user.meal_plans.length >= 100)
          throw new d.InputError(
            "Remove an older plan first. You can keep 100 active plans."
          );
        const plan = m.generate(options, user, all, history(user));
        user.meal_plans.push(plan);
        return plan;
      }
      function execute(user, method, path, body) {
        const [name, id, action, entryId, command] = path.split("/").slice(1);
        const all = s.withKitchen(seedRecipes, user);
        if (path === "/catalog") return core.catalog(all);
        if (path === "/dietary-options") return core.dietaryOptions(all);
        if (path === "/kitchen")
          return core.snapshot(user, all, history(user), body.plan);
        if (path === "/preferences") {
          const result = d.preferences(body, all);
          Object.assign(user, result);
          return result;
        }
        if (name === "favorites") {
          const r = all.find((x) => x.id === id);
          if (method === "DELETE")
            user.favorites = user.favorites.filter((x) => x !== id);
          else {
            if (!r || !d.matchesDiet(r, user))
              throw new d.InputError(
                "This recipe conflicts with your dietary settings.",
                422
              );
            user.favorites = [.../* @__PURE__ */ new Set([...user.favorites, id])];
          }
          return { favorites: user.favorites };
        }
        if (name === "pantry") {
          if (method === "POST" && ["preview", "stock"].includes(id))
            return require_pantry().update(user, id, body);
          if (id) return k.setPantryAmount(user, id, body);
          if (body.pantry_revision !== void 0)
            k.checkPantry(user, body.pantry_revision);
          user.pantry = d.addPantry(user.pantry, body);
          if (user.pantry.length > 200 || user.pantry.some((i) => i.quantity > 1e5))
            throw new d.InputError(
              "Your pantry is full. Remove unused entries first."
            );
          return k.pantryResult(user);
        }
        if (name === "shopping-list" && id === "manual") {
          if (method === "DELETE")
            user.shopping_list_items = user.shopping_list_items.filter(
              (i) => i.id !== action
            );
          else {
            if (user.shopping_list_items.length >= 100)
              throw new d.InputError("Remove some extras first.");
            user.shopping_list_items.push({
              ...d.ingredient(body),
              id: randomUUID()
            });
          }
          return { items: user.shopping_list_items };
        }
        if (name === "price-book") {
          if (method === "DELETE")
            user.kitchen.prices = user.kitchen.prices.filter((x) => x.id !== id);
          else {
            const obs = m.observation(body);
            const prices = user.kitchen.prices.filter(
              (i) => i.store !== obs.store || d.ingredientKey(i) !== d.ingredientKey(obs)
            );
            if (prices.length >= 300 || new Set([...prices, obs].map((p) => p.store)).size > 12)
              throw new d.InputError(
                "Your price book holds 300 observations across 12 stores."
              );
            user.kitchen.prices = [{ ...obs, id: randomUUID() }, ...prices];
          }
          return { prices: user.kitchen.prices };
        }
        if (path === "/cards/preview") return cards.preview(body, user, all);
        if (path === "/cards/save") return cards.save(body, user, all);
        if (path === "/companion")
          return local(
            body,
            user,
            body.plan_id ? d.planFrom(user, body.plan_id) : null,
            all,
            history(user)
          );
        if (path === "/companion/apply")
          return require_kitchen_requests().confirm(
            body,
            user,
            all,
            history(user),
            local
          );
        if (path === "/studio/suggest") return s.suggest(body, user, all);
        if (path === "/studio/preview") return s.preview(body, user, all);
        if (path === "/studio/save") {
          const recipe = s.preview(body, user, all);
          s.remember(user, recipe);
          if (body.plan_id)
            j.destination(user, body, recipe, s.withKitchen(seedRecipes, user));
          else user.favorites = [.../* @__PURE__ */ new Set([...user.favorites, recipe.id])];
          return { recipe_id: recipe.id };
        }
        if (name === "studio" && method === "DELETE") {
          if (user.meal_plans.some((p) => p.recipe_ids.includes(id)) || history(user).some((e) => e.recipe_id === id))
            throw new d.InputError(
              "A plan or journal entry still uses this recipe.",
              409
            );
          user.kitchen.recipes = user.kitchen.recipes.filter((x) => x !== id);
          user.favorites = user.favorites.filter((x) => x !== id);
          return { removed: true };
        }
        if (path === "/meal-plan/generate") return addPlan(user, body, all);
        if (name === "meal-plans") {
          const plan = d.planFrom(user, id);
          if (method === "DELETE" && !action) {
            d.checkVersion(plan, body.version);
            user.archive.push(
              ...j.active({ meal_plans: [plan] }).map((e) => ({ ...e, plan_id: null }))
            );
            user.meal_plans = user.meal_plans.filter((p) => p.id !== id);
            return { removed: true };
          }
          if (!action) return core.editPlan(user, plan, body, all, history(user));
          if (action === "swap" || action === "swap-auto")
            return core.swap(plan, body, user, all, action === "swap-auto");
          if (action === "shopping-list") return core.tick(user, plan, body, all);
          if (action === "purchases") return k.recordPurchases(user, plan, body, all);
          if (action === "cooking") {
            if (command === "finish") {
              if (method === "DELETE") {
                const result = k.undoDinner(user, plan, entryId, body);
                delete user.photos[entryId];
                return result;
              }
              return k.finishDinner(user, plan, entryId, body, all);
            }
            if (command === "feedback") return core.updateNotes(plan, entryId, body);
            if (method === "PATCH")
              return core.advance(user, plan, entryId, body, all);
            return core.cooking(plan, entryId, all, user);
          }
        }
        if (name === "history") {
          const item = history(user).find((e) => e.entry_id === id);
          if (!item) throw new d.InputError("Meal not found.", 404);
          if (action === "again") {
            const recipe = s.resolve(item.recipe_id, all);
            d.dateString(body.local_date);
            if (body.plan_id) return j.destination(user, body, recipe, all);
            if (body.start_date < body.local_date)
              throw new d.InputError("Choose today or a later date.");
            return addPlan(
              user,
              { ...body, days: 1, leftovers: false, recipe_id: recipe.id },
              all
            );
          }
          if (action === "photo") {
            if (method === "DELETE") delete user.photos[id];
            else user.photos[id] = body.revision;
            return { photo: user.photos[id] ?? null };
          }
          if (item.plan_id)
            throw new d.InputError(
              "Undo this dinner in its original plan first.",
              409
            );
          user.archive = user.archive.filter((e) => e.entry_id !== id);
          delete user.photos[id];
          return { removed: true };
        }
        throw new d.InputError("This feature requires a connected kitchen.", 403);
      }
      function run(state, method, path, parameters) {
        try {
          const user = state ? JSON.parse(state) : fresh();
          if (user.schema !== 1)
            throw new d.InputError("This kitchen needs a newer version of myChef.");
          if (path === "/backup" && method === "GET") {
            const clean = require_restore().restore(user, fresh);
            return JSON.stringify({ data: JSON.stringify(clean) });
          }
          if (path === "/export" && method === "GET")
            return JSON.stringify({ data: JSON.stringify(user) });
          const body = JSON.parse(parameters || "{}");
          const value = path === "/voice" ? interpretCooking2(body.command, body.cooking, body.now) : execute(user, method, path, body);
          const changed = method !== "GET" && ![
            "/companion",
            "/cards/preview",
            "/voice",
            "/studio/suggest",
            "/studio/preview"
          ].includes(path);
          return JSON.stringify({
            data: JSON.stringify(value),
            state: changed ? JSON.stringify(user) : null
          });
        } catch (error) {
          return JSON.stringify({
            error: error.message,
            status: error.status || 500
          });
        }
      }
      module.exports = { run, fresh };
    }
  });
  return require_kitchen();
})();

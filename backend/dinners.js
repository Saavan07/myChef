// Amounts make two portions. All grains are measured dry and canned beans by net weight.
module.exports = function dinners({
  ingredient: i,
  recipe,
  step: s,
  riceStep,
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
    "Boil the pasta according to the package. Reserve a mug of cooking water, then drain.",
  );
  const finish = s(
    "Toss with the pasta, loosening the sauce with a little reserved water as needed.",
  );
  const base = s(
    "Finely chop the onion and garlic. Warm the olive oil in a saucepan over medium heat. Soften the onion for 5 minutes and stir in the garlic until fragrant.",
    "Lower the heat if the garlic starts to brown.",
    5,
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
        salt,
      ],
      [
        s(
          "Heat the oven to 425 F (220 C). Line a sheet pan and cut the broccoli into florets.",
        ),
        riceStep,
        s(
          "Toss the broccoli with half the oil and salt. Spread it out and roast for 8 minutes.",
          "Leave room for the salmon.",
          8,
        ),
        s(
          "Brush the salmon with the remaining oil, salt and paprika. Add to the pan and roast until the center reaches 145 F (63 C). Start checking after 10 minutes.",
          "Check the thickest part with a food thermometer. Wash hands and utensils after handling raw fish.",
          10,
        ),
        s(
          "Divide the rice and broccoli between bowls. Top with salmon and drizzle with lemon juice.",
        ),
      ],
      gf,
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
        salt,
      ],
      [
        riceStep,
        base,
        s(
          "Grate the ginger. Stir it into the onions with cumin and turmeric for 30 seconds.",
        ),
        s(
          "Drain and rinse the chickpeas. Add them with the tomato sauce, salt and a splash of water. Simmer gently for 12 minutes.",
          "Mash a spoonful of chickpeas to thicken the sauce.",
          12,
        ),
        s("Taste for seasoning, then spoon the masala over rice."),
      ],
      vegan,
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
        salt,
      ],
      [
        s(
          "Wash and slice the avocado. Drizzle with the lemon juice and put aside on a clean plate.",
        ),
        s(
          "Cut the chicken into strips on a separate board. Season with cumin and salt. Wash your hands and clean the board and knife.",
        ),
        s(
          "Heat the oil in a skillet. Cook the chicken in a single layer, turning until the thickest strip reaches 165 F (74 C).",
          "Check several strips with a food thermometer.",
        ),
        s(
          "Warm the corn tortillas according to the package. Fill each with cooked chicken, avocado and salsa.",
        ),
      ],
      gf,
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
        salt,
      ],
      [
        pastaStep,
        s(
          "Wash and chop the parsley. Mince the garlic. Use thawed, peeled and deveined shrimp.",
        ),
        s(
          "Warm the oil in a skillet over medium heat. Stir in garlic for 30 seconds. Add shrimp and salt. Cook on both sides until the flesh is pearly, opaque and firm throughout.",
          "Use clean utensils for the cooked shrimp.",
        ),
        s("Take the pan off the heat. Add the lemon juice and parsley."),
        finish,
      ],
      [],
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
        salt,
      ],
      [
        riceStep,
        base,
        s(
          "Rinse the lentils well. Stir the cumin and turmeric into the onions for 30 seconds.",
        ),
        s(
          "Add the lentils, coconut milk, salt and 2 cups water per cup of dry lentils. Bring to a simmer. Stir frequently until soft, about 20 minutes.",
          "Thin with water if it starts to stick.",
          20,
        ),
        s("Divide the rice between bowls and ladle the dal on top."),
      ],
      vegan,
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
        lemon,
      ],
      [
        s(
          "Cook the rice noodles according to the package. Drain and rinse. Wash the carrots and shave into ribbons.",
        ),
        s(
          "Whisk peanut butter, soy sauce and lemon juice with enough warm water to make a pourable sauce.",
        ),
        s(
          "Drain and cube the tofu. Heat the oil in a wide pan. Brown the tofu, turning for 8 minutes.",
          "Pat the tofu dry for crisp edges.",
          8,
        ),
        s(
          "Add the carrot ribbons, drained rice noodles and sauce. Toss over low heat until hot.",
        ),
      ],
      ["vegetarian", "vegan"],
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
        cumin,
      ],
      [
        s(
          "Drain and rinse the black beans. Mash lightly with cumin and half the salsa.",
        ),
        s(
          "Spread the beans and grated cheese over half of each tortilla. Fold shut.",
        ),
        s(
          "Toast in a dry skillet over medium heat until golden and hot in the middle, about 3 minutes per side.",
          "Use a wide spatula to flip from the folded edge.",
          3,
        ),
        s("Cut into wedges and serve with the rest of the salsa."),
      ],
      ["vegetarian"],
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
        i("parsley", 2, "tbsp"),
      ],
      [
        s(
          "Drain and rinse the chickpeas. Wash and chop the cucumber, tomato and parsley.",
        ),
        s(
          "Thinly slice the onion and toss it with the oil and lemon juice in a large bowl.",
        ),
        s(
          "Add the chickpeas, cucumber, tomato and parsley. Toss gently and crumble the feta over the top.",
        ),
      ],
      veggie,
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
        cumin,
      ],
      [
        s(
          "Scrub the sweet potatoes and pierce several times with a fork. Place on a microwave-safe plate.",
        ),
        s(
          "Microwave on high, turning carefully after 5 minutes. Continue in short intervals until tender throughout.",
          "Cook large batches in rounds. Use oven mitts and watch for steam.",
          5,
        ),
        s(
          "Drain the canned corn and rinse the drained black beans. Simmer with cumin and salsa in a saucepan for 5 minutes.",
          "Add a splash of water to keep the beans moist.",
          5,
        ),
        s("Split the potatoes, fluff the centers and pile the beans on top."),
      ],
      vegan,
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
        salt,
      ],
      [
        base,
        s(
          "Dice the washed bell pepper. Add it to the pan with cumin and paprika and cook until softened, about 5 minutes.",
          "",
          5,
        ),
        s(
          "Stir in tomato sauce and salt. Simmer until slightly thick, about 5 minutes.",
          "",
          5,
        ),
        s(
          "Make a well for each egg. Crack in the eggs, cover and cook until the whites and yolks are firm and the dish reaches 160 F (71 C).",
          "Verify with a food thermometer.",
        ),
      ],
      veggie,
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
        salt,
      ],
      [
        pastaStep,
        s(
          "Wash and dice the tomatoes, tear the basil and mince the garlic. Cut mozzarella into small pieces.",
        ),
        s(
          "Warm the oil, then add garlic, tomatoes and salt. Cook until the tomatoes soften and release their juices, about 6 minutes.",
          "",
          6,
        ),
        finish,
        s("Take off the heat and fold in the basil and mozzarella."),
      ],
      ["vegetarian"],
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
        i("ginger", 2, "tsp"),
      ],
      [
        riceStep,
        s(
          "Wash and slice the cucumber. Grate the ginger and mix it with the soy sauce.",
        ),
        s(
          "Pat the tofu dry and cut into cubes. Heat the oil in a skillet and brown the tofu on several sides, about 10 minutes.",
          "",
          10,
        ),
        s(
          "Turn the heat down. Add the ginger mixture and toss to coat. Serve over rice with cucumber and sesame seeds.",
        ),
      ],
      ["vegetarian", "vegan"],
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
        salt,
      ],
      [
        base,
        s(
          "Drain and rinse both cans of beans. Drain the corn. Stir cumin and paprika into the onions.",
        ),
        s(
          "Stir in beans, corn, tomato sauce and salt. Add water to barely cover the beans. Simmer for 18 minutes, stirring occasionally.",
          "Mash a few beans against the side for a thicker chili.",
          18,
        ),
      ],
      vegan,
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
        salt,
      ],
      [
        riceStep,
        base,
        s(
          "Wash and dice the bell peppers. Add them with the spices and cook until beginning to soften, about 4 minutes.",
          "",
          4,
        ),
        s(
          "Add ground turkey and salt. Break up the meat as it cooks. Verify that it reaches 165 F (74 C) with a food thermometer. Serve over rice.",
        ),
      ],
      gf,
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
        i("pepper", 0.25, "tsp"),
      ],
      [
        pastaStep,
        s(
          "Clean and slice the mushrooms, mince the garlic and wash the spinach.",
        ),
        s(
          "Heat the oil in a wide skillet. Spread the mushrooms out and brown for 7 minutes, then stir in the garlic.",
          "Avoid crowding the pan so the mushrooms brown.",
          7,
        ),
        s(
          "Lower the heat. Add the cream, salt, pepper and spinach. Simmer gently until the spinach wilts.",
        ),
        finish,
      ],
      ["vegetarian"],
    ),
  ];
};

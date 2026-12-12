import SwiftUI

struct RecipesScreen: View {
  @Environment(KitchenStore.self) var store
  @Environment(\.dynamicTypeSize) private var type
  let k: Kitchen
  @State private var search = ""
  @State private var filter = "All recipes"
  @State private var cuisine = ""
  @State private var limit = 120
  @State private var sort = "Featured"
  private let filters = [
    "All recipes", "Favorites", "Under 25 min", "Vegetarian", "Vegan", "Gluten-free",
    "My creations",
  ]
  var results: [Recipe] {
    let featured = ["n01", "n03", "r4", "n04", "d2", "d6", "n08"]
    let filtered = store.myRecipes.filter { dish in
      let terms = [dish.name, dish.cuisine, dish.mealType] + dish.ingredients.map(\.name)
      guard
        (search.trimmed.isEmpty
          || terms.contains { $0.localizedCaseInsensitiveContains(search.trimmed) })
          && (cuisine.isEmpty || cuisine == dish.cuisine) && dish.prepTimeMinutes <= limit
      else { return false }
      switch filter {
      case "Favorites": return k.favorites.contains(dish.id)
      case "Under 25 min": return dish.prepTimeMinutes < 25
      case "My creations": return dish.custom == true
      case "All recipes": return true
      default: return dish.dietaryTags.contains(filter.lowercased())
      }
    }
    func rank(_ r: Recipe) -> Int {
      switch sort {
      case "Fastest": r.prepTimeMinutes
      case "Pantry match": -(r.pantryPercent ?? 0)
      case "More protein": -(r.nutrition?.protein ?? 0)
      case "Lowest cost": r.costCents ?? Int.max
      default: featured.firstIndex(of: r.id) ?? (r.dinner ? 10 : 12)
      }
    }
    return filtered.sorted { rank($0) < rank($1) }
  }
  var body: some View {
    ChefScroll {
      TopLine()
      HStack {
        Text("Recipes").pageTitle()
        Spacer()
        Button {
          store.show(.studio(nil))
        } label: {
          Label("Build a bowl", systemImage: "plus")
        }.buttonStyle(.chef(.pine, compact: true))
      }
      HStack(spacing: 10) {
        HStack {
          Image(systemName: "magnifyingglass").foregroundStyle(Color.muted)
          TextField("Recipe or ingredient", text: $search)
          if !search.isEmpty {
            Button {
              search = ""
            } label: {
              Image(systemName: "xmark.circle.fill")
            }.accessibilityLabel("Clear search")
          }
        }.fieldBox()
        Menu {
          Picker("Cuisine", selection: $cuisine) {
            Text("All cuisines").tag("")
            ForEach(store.catalog?.cuisines ?? [], id: \.self) { Text($0).tag($0) }
          }
          Picker("Time limit", selection: $limit) {
            ForEach([15, 20, 25, 30, 40, 120], id: \.self) { value in
              Text(value == 120 ? "Any time" : "\(value) min").tag(value)
            }
          }
          Picker("Sort by", selection: $sort) {
            ForEach(
              ["Featured", "Fastest", "Pantry match", "More protein", "Lowest cost"], id: \.self
            ) { Text($0).tag($0) }
          }
          Button("Dietary settings") { store.show(.diet) }
          Button("Reset filters") { reset() }
        } label: {
          Image(systemName: "slider.horizontal.3").frame(width: 45, height: 45).background(
            Color.sage, in: RoundedRectangle(cornerRadius: 12))
        }.accessibilityLabel("Filters and sort")
      }
      ScrollView(.horizontal, showsIndicators: false) {
        HStack {
          ForEach(filters, id: \.self) { name in
            Button {
              filter = name
            } label: {
              Chip(title: name, selected: filter == name)
            }.accessibilityAddTraits(filter == name ? .isSelected : [])
          }
        }
      }
      if limit < 120 || !cuisine.isEmpty || sort != "Featured" {
        Button {
          reset()
        } label: {
          Label(
            [cuisine, limit < 120 ? "\(limit) min" : "", sort].filter { !$0.isEmpty }.joined(
              separator: " · "), systemImage: "xmark.circle")
        }.font(.footnote)
      }
      let matches = results
      HStack {
        Text("\(matches.count) " + (matches.count == 1 ? "recipe" : "recipes")).chefTitle()
        Spacer()
        Button("Dietary settings") { store.show(.diet) }.font(.footnote.bold())
      }
      if matches.isEmpty {
        ContentUnavailableView {
          Label("No matching recipes", systemImage: "book")
        } description: {
          Text(
            filter == "Favorites"
              ? "Save a recipe by tapping its heart."
              : "Try another ingredient or clear the filters.")
        } actions: {
          Button("Reset filters") { reset() }.buttonStyle(.chef(.soft, compact: true))
        }
      } else {
        LazyVGrid(
          columns: Array(
            repeating: GridItem(.flexible(), spacing: 13, alignment: .top),
            count: type.isAccessibilitySize ? 1 : 2), spacing: 19
        ) {
          ForEach(matches) { r in
            RecipeCard(
              recipe: r,
              subtitle: sort == "Pantry match"
                ? "\(r.pantryPercent ?? 0)% in pantry"
                : sort == "More protein"
                  ? "\(r.nutrition?.protein ?? 0) g protein"
                  : sort == "Lowest cost" ? KitchenFormat.price(r.costCents) + " est." : nil)
          }
        }
      }
    }
  }
  func reset() {
    filter = "All recipes"
    search = ""
    cuisine = ""
    limit = 120
    sort = "Featured"
  }
}

struct RecipeScreen: View {
  @Environment(KitchenStore.self) var store
  let r: Recipe
  @State private var servings: Int
  @State private var confirmDelete = false
  init(r: Recipe) {
    self.r = r
    _servings = State(initialValue: r.baseServings)
  }
  var body: some View {
    ChefScroll {
      FoodImage(name: r.image, height: 231, radius: 22).overlay(alignment: .topTrailing) {
        FavoriteButton(recipe: r).padding(10)
      }
      VStack(alignment: .leading, spacing: 9) {
        Text(r.cuisine + " · " + r.mealType).overline().foregroundStyle(Color.pine)
        Text(r.name).pageTitle()
        HStack {
          Label("\(r.prepTimeMinutes) minutes", systemImage: "clock")
          Spacer()
          if let c = r.costCents { Text(KitchenFormat.price(c) + " est. per serving") }
        }.font(.footnote.weight(.medium)).foregroundStyle(Color.muted)
        if !r.dietaryTags.isEmpty {
          Text(r.dietaryTags.map(\.label).joined(separator: " · ")).font(.footnote.bold())
            .foregroundStyle(Color.pine)
        }
      }
      if let note = r.experience?.note { Callout(text: note, symbol: "book") }
      if let facts = r.nutrition {
        VStack(alignment: .leading, spacing: 12) {
          Text("Per serving, estimated" + (facts.fiber.map { " · \($0) g fiber" } ?? "")).font(
            .footnote.bold()
          ).foregroundStyle(Color.muted)
          HStack {
            metric(String(facts.kcal), "kcal")
            metric("\(facts.protein) g", "Protein")
            metric("\(facts.carbs) g", "Carbs")
            metric("\(facts.fat) g", "Fat")
          }
        }.panel()
      }
      if let sub = r.substitution {
        Callout(
          text: sub.to.label + " replaces " + sub.from + ". The image shows the original recipe.")
      }
      if r.components != nil {
        Callout(text: "This is a bowl illustration. Follow your selected ingredients below.")
      }
      if r.matchesDiet == false {
        Callout(
          text: "This recipe conflicts with your saved dietary settings.",
          symbol: "exclamationmark.triangle")
      } else if r.dinner {
        Button {
          store.show(.schedule(r, nil))
        } label: {
          Label("Add to plan", systemImage: "calendar.badge.plus")
        }.buttonStyle(.chef())
        if r.components != nil {
          Button("Customize bowl") { store.show(.studio(r.components)) }.buttonStyle(.chef(.soft))
        }
      } else {
        Text("The planner schedules dinners. You can still use this recipe here.").hint()
      }
      VStack(alignment: .leading, spacing: 12) {
        Text("Ingredients").chefTitle()
        Stepper("Servings: \(servings)", value: $servings, in: 1...16)
        if servings > r.baseServings {
          Text(
            "Scaled up from \(r.baseServings) servings. Use a larger pan or cook in batches and allow extra time."
          ).hint()
        }
        ForEach(r.ingredients, id: \.name) { ingredient in
          Divider()
          HStack {
            Text(ingredient.name.label)
            Spacer()
            Text(ingredient.measure(Double(servings) / Double(r.baseServings))).fontWeight(
              .semibold)
          }
        }
        let tags =
          r.allergens.isEmpty
          ? "" : "Tagged allergens include " + r.allergens.joined(separator: ", ") + ". "
        Text(
          tags
            + "Check packages for other ingredients and cross-contact. Measure grains dry and canned beans by net weight."
        ).hint()
      }.panel()
      let variants = store.kitchen?.variants.filter { $0.substitution?.original == r.id } ?? []
      if !variants.isEmpty {
        VStack(alignment: .leading, spacing: 12) {
          Text("Make it yours").chefTitle()
          ForEach(variants) { v in
            if let sub = v.substitution {
              Button {
                store.show(.recipe(v))
              } label: {
                Label("Swap " + sub.from + " for " + sub.to, systemImage: "arrow.left.arrow.right")
              }.buttonStyle(.chef(.soft))
            }
          }
        }
      }
      Text("Method").chefTitle()
      ForEach(r.steps.indices, id: \.self) { i in
        HStack(alignment: .top, spacing: 13) {
          Text(String(i + 1)).font(.subheadline.bold()).foregroundStyle(Color.pine).frame(
            width: 31, height: 31
          ).background(Color.sage, in: Circle())
          VStack(alignment: .leading, spacing: 8) {
            Text(r.steps[i].instruction).fixedSize(horizontal: false, vertical: true)
            if let tip = r.steps[i].tip, !tip.isEmpty { Text(tip).hint() }
          }
        }
      }
      if r.dinner {
        Button("Plan just this meal") { store.show(.newPlan(r, nil)) }.buttonStyle(.chef())
      }
      if store.isMember {
        Button {
          store.show(.share(.recipe(r)))
        } label: {
          Label("Share recipe", systemImage: "square.and.arrow.up")
        }.buttonStyle(.chef(.soft))
      }
      SendCode(code: "MC1/R/" + r.id).panel()
      ShareLink(item: recipeText) {
        Label("Share a text copy", systemImage: "square.and.arrow.up")
      }.buttonStyle(.chef(.soft))
      if r.custom == true
        && store.kitchen?.recipes.contains(where: { $0.id == r.id && $0.sharedOnly != true })
          == true
      {
        Button("Remove saved creation", role: .destructive) { confirmDelete = true }.frame(
          maxWidth: .infinity
        )
        .confirmationDialog(
          "Remove this recipe from your collection?", isPresented: $confirmDelete,
          titleVisibility: .visible
        ) {
          Button("Remove recipe", role: .destructive) {
            store.change("/studio/" + r.id, method: "DELETE", notice: "Recipe removed.") {
              store.close()
            }
          }
        }
      }
    }.navigationTitle("Recipe")
  }
  private var recipeText: String {
    let factor = Double(servings) / Double(r.baseServings)
    let items = r.ingredients.map { $0.measure(factor) + " " + $0.name }.joined(separator: "\n")
    let method = r.steps.enumerated().map {
      String($0.offset + 1) + ". " + $0.element.instruction
        + ($0.element.tip.map { " " + $0 } ?? "")
    }.joined(separator: "\n\n")
    return r.name + " · \(servings) " + (servings == 1 ? "serving" : "servings") + "\n\n" + items
      + "\n\n" + method + "\n\nCheck ingredients and labels for allergies. Shared from myChef."
  }
  func metric(_ value: String, _ name: String) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(value).font(.headline)
      Text(name).font(.caption).foregroundStyle(Color.muted)
    }.frame(maxWidth: .infinity, alignment: .leading)
  }
}

struct StudioScreen: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  @State private var components: [String: String]
  @State private var time = 30
  @State private var goal = "pantry"
  @State private var recipes: [Recipe] = []
  @State private var ai = false
  @State private var request = ""
  init(k: Kitchen, initial: [String: String]?) {
    self.k = k
    _components = State(initialValue: initial ?? [:])
  }
  var body: some View {
    ChefScroll {
      FoodImage(name: "bowl", height: 182)
      Text("Build a bowl").pageTitle()
      Text(
        "Pick what you have or leave a few choices open. Every combination is checked against your saved settings."
      ).hint()
      if k.assistant {
        Picker("Method", selection: $ai) {
          Text("Pick ingredients").tag(false)
          Text("Ask AI").tag(true)
        }.pickerStyle(.segmented)
      }
      VStack(spacing: 14) {
        if ai {
          TextField("Describe your dinner", text: $request, axis: .vertical).lineLimit(2...4)
            .fieldBox()
          Text(
            "Sends your request, pantry names and dietary settings to OpenAI. Uses your server's AI allowance."
          ).hint()
        } else {
          ForEach(["base", "protein", "vegetable", "sauce"], id: \.self) { key in
            HStack {
              Text(key.label)
              Spacer()
              Picker(
                key.label,
                selection: Binding(
                  get: { components[key] ?? "" }, set: { components[key] = $0.isEmpty ? nil : $0 })
              ) {
                Text("Choose for me").tag("")
                ForEach(store.catalog?.options[key] ?? []) { item in Text(item.name).tag(item.id) }
              }.labelsHidden()
            }
            Divider()
          }
          HStack {
            Text("Prioritize")
            Spacer()
            GoalPicker(goal: $goal)
          }
        }
        HStack {
          Text("Time limit")
          Spacer()
          TimePicker(minutes: $time)
        }
        Button {
          generate()
        } label: {
          Label(ai ? "Compose with AI" : "Find combinations", systemImage: "sparkles")
        }
        .buttonStyle(.chef()).disabled(
          store.busy || (ai && (request.trimmed.isEmpty || request.count > 400)))
      }.panel()
      ForEach(recipes) { recipe in
        VStack(spacing: 13) {
          DishRow(
            dish: recipe,
            detail: "\(recipe.prepTimeMinutes) min · \(recipe.nutrition?.protein ?? 0) g protein · "
              + KitchenFormat.price(recipe.costCents) + " est.")
          HStack {
            Button("Save bowl") { store.toggle(recipe) }.buttonStyle(.chef(.soft)).disabled(
              k.favorites.contains(recipe.id))
            Button("Add to plan") { store.show(.schedule(recipe, nil)) }.buttonStyle(.chef())
          }
        }.panel()
      }
    }.navigationTitle("Recipe studio")
      .onChange(of: components) { _, _ in recipes = [] }.onChange(of: time) { _, _ in recipes = [] }
      .onChange(of: goal) { _, _ in recipes = [] }.onChange(of: ai) { _, _ in recipes = [] }
      .onChange(of: request) { _, _ in recipes = [] }
  }
  private func generate() {
    store.run {
      if ai {
        let r: Recipe = try await store.request(
          "/studio/compose", method: "POST", fields: ["message": request, "max_minutes": time])
        recipes = [r]
      } else {
        recipes = try await store.request(
          "/studio/suggest", method: "POST",
          fields: [
            "components": components, "max_minutes": time, "goal": goal,
            "servings": k.plan?.servings ?? 1,
          ])
      }
    }
  }
}

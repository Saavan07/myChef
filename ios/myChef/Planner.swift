import SwiftUI

struct GoalPicker: View {
  @Binding var goal: String
  var body: some View {
    Picker("Prioritize", selection: $goal) {
      ForEach(KitchenFormat.goals, id: \.0) { value in Text(value.1).tag(value.0) }
    }.labelsHidden()
  }
}
struct TimePicker: View {
  @Binding var minutes: Int
  var body: some View {
    Picker("Time limit", selection: $minutes) {
      ForEach(Array(Set([15, 20, 25, 30, 35, 40, 45, 60, 90, 120, minutes])).sorted(), id: \.self) {
        n in Text("\(n) min").tag(n)
      }
    }.labelsHidden()
  }
}
struct PlanPicker: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  var body: some View {
    if let plan = k.plan {
      HStack {
        let title =
          KitchenFormat.date(plan.startDate) + " · \(plan.entries.count) "
          + (plan.entries.count == 1 ? "dinner" : "dinners")
        if k.plans.count <= 1 {
          Label(title, systemImage: "calendar").font(.subheadline.bold()).foregroundStyle(
            Color.pine)
        } else {
          Menu {
            ForEach(Array(k.plans.reversed())) { p in
              Button {
                store.run { try await store.refresh(p.id) }
              } label: {
                if p.id == plan.id {
                  Label(label(p), systemImage: "checkmark")
                } else {
                  Text(label(p))
                }
              }
            }
          } label: {
            Label(title, systemImage: "calendar")
            Image(systemName: "chevron.down").font(.caption.bold())
          }.font(.subheadline.bold())
        }
        Spacer()
        Button {
          store.run { try await store.refresh() }
        } label: {
          Image(systemName: "arrow.clockwise").frame(width: 40, height: 39)
        }.accessibilityLabel("Reload plan")
      }.padding(.horizontal, 12).padding(.vertical, 3).background(
        Color.surface, in: RoundedRectangle(cornerRadius: 15)
      ).overlay { RoundedRectangle(cornerRadius: 15).strokeBorder(Color.edge) }
    }
  }
  func label(_ p: PlanSummary) -> String {
    let index = k.plans.firstIndex { $0.id == p.id } ?? 0
    return "#\(index+1)  " + p.title + (p.servings == 1 ? " · 1 person" : " · \(p.servings) people")
  }
}
struct PlannerScreen: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  var body: some View {
    ChefScroll {
      TopLine()
      HStack {
        Text("Meal planner").pageTitle()
        Spacer()
        if k.plan != nil {
          Button {
            store.show(.newPlan(nil, nil))
          } label: {
            Label("New", systemImage: "plus")
          }.buttonStyle(.chef(.pine, compact: true)).accessibilityLabel("New plan")
        }
      }
      if let p = k.plan {
        PlanPicker(k: k)
        VStack(alignment: .leading, spacing: 13) {
          HStack {
            Label(
              "\(p.servings) " + (p.servings == 1 ? "person" : "people"), systemImage: "person.2")
            Spacer()
            Label("Up to \(p.maxMinutes) min", systemImage: "clock")
          }.font(.subheadline.weight(.medium))
          if let filters = p.filters {
            Text("For this plan only (" + filters.description + ")").hint()
          }
          ProgressView(value: Double(p.count), total: Double(max(p.entries.count, 1))).tint(.pine)
          HStack {
            Text("\(p.count) of \(p.entries.count) served").hint()
            Spacer()
            Button {
              store.go(.shopping)
            } label: {
              Label(
                (k.list?.estimate?.price ?? "Groceries")
                  + (k.list?.estimate == nil ? "" : " to buy"),
                systemImage: "basket")
            }.font(.subheadline.bold())
          }
          if let overview = p.overview {
            Divider()
            DisclosureGroup("Week at a glance") {
              DinnerOverview(k: k, plan: p, overview: overview)
            }.font(.subheadline.bold())
          }
        }.panel(tint: .sage)
        HStack {
          Button("Manage") { store.show(.manage) }.buttonStyle(.chef(.soft))
          if store.isMember {
            Button("Share") { store.show(.share(.plan)) }.buttonStyle(.chef(.soft))
          }
          Button("Ask myChef") { store.show(.companion) }.buttonStyle(.chef())
        }
        if let warning = k.list?.warnings.first {
          Callout(text: warning, symbol: "exclamationmark.triangle")
        }
        ForEach(p.entries) { entry in
          PlanRow(k: k, plan: p, entry: entry)
        }
        Button {
          store.change(
            p.path, ["version": p.version, "action": "replan"], method: "PATCH",
            notice: "Replanned dinners. Kept locked and started meals.")
        } label: {
          Label("Replan unlocked meals", systemImage: "arrow.clockwise")
        }
        .buttonStyle(.chef(.soft)).disabled(
          store.busy || !p.entries.contains(where: { p.editable($0) && p.progress?[$0.id] == nil }))
        if p.entries.contains(where: { p.progress?[$0.id] != nil && !p.finished($0) }) {
          Text("Meals in progress stay in place.").hint()
        }
        VStack(alignment: .leading, spacing: 8) {
          Text("Your plan").chefTitle()
          Text(KitchenFormat.goals.first { $0.0 == p.goal }?.1 ?? "A little of everything")
          if let budget = p.budgetCents {
            Text(KitchenFormat.price(budget) + " target · " + (p.store ?? "Example prices")).hint()
          }
          if let cuisines = p.cuisines, !cuisines.isEmpty {
            Text(cuisines.joined(separator: ", ")).hint()
          }
          Divider()
          SendCode(code: p.code)
          Divider()
          ShareLink(item: planDetails(p)) {
            Label("Share a text copy of this plan", systemImage: "square.and.arrow.up")
          }.font(.callout.bold())
          Divider()
          NavigationRow(icon: "slider.horizontal.3", title: "Dietary settings", detail: k.settings)
          { store.show(.diet) }
        }.panel()
      } else {
        FoodImage(name: "tacos", height: 205)
        Text("Plan a week you can cook.").chefTitle()
        Text(
          "Pick 1 to 7 dinners, plan leftovers and make a list for the ingredients you still need."
        ).foregroundStyle(Color.muted)
        Button("Plan dinners") { store.show(.newPlan(nil, nil)) }.buttonStyle(.chef())
        NavigationRow(
          icon: "carrot", title: "Start with the pantry", detail: "Use what you have at home"
        ) { store.show(.pantry) }.panel()
      }
    }
  }
  private func planDetails(_ p: Plan) -> String {
    let rows = p.entries.map { entry in
      KitchenFormat.date(entry.date) + " · " + (k.recipe(entry.recipeId)?.name ?? "Dinner")
        + (entry.leftover ? " (leftovers)" : "")
    }
    return "My dinners for \(p.servings)\n\n" + rows.joined(separator: "\n")
      + "\n\nShared from myChef."
  }
}
struct DinnerOverview: View {
  let k: Kitchen, plan: Plan, overview: Plan.Overview
  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      let nights = overview.batches == 1 ? "cook night" : "cook nights"
      let repeats = overview.reheats == 1 ? "reheat" : "reheats"
      Text("\(overview.batches) \(nights) · \(overview.reheats) \(repeats)")
      if let time = overview.cookingMinutes {
        Text("About \(time) min of cooking, excluding reheating.").hint()
      }
      if let n = overview.average {
        Text("Average dinner per person").font(.headline)
        Text("\(n.kcal) kcal · \(n.protein) g protein")
        Text("\(n.carbs) g carbs · \(n.fat) g fat" + (n.fiber.map { " · \($0) g fiber" } ?? ""))
        Text("Estimates for one serving of each planned dinner.").hint()
      }
      ForEach(plan.entries) { e in
        if let dish = k.recipe(e.recipeId) {
          Divider()
          Text(KitchenFormat.date(e.date) + " · " + dish.name).bold()
          if let n = dish.nutrition {
            let time = e.leftover ? "Reheat" : "\(dish.prepTimeMinutes) min"
            Text("\(time) · \(n.kcal) kcal · \(n.protein) g protein").hint()
          }
        }
      }
    }.font(.subheadline).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 12)
  }
}
struct PlanRow: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  let plan: Plan
  let entry: Entry
  var body: some View {
    let today = entry.date == KitchenFormat.day()
    let done = plan.finished(entry)
    VStack(alignment: .leading, spacing: 11) {
      HStack {
        Text(today ? "Today" : KitchenFormat.date(entry.date, weekday: true)).font(
          .subheadline.bold())
        Spacer()
        Text(KitchenFormat.date(entry.date)).hint()
      }
      if let r = k.recipe(entry.recipeId) {
        let fits = r.dinner && r.fitsPlan != false && r.prepTimeMinutes <= plan.maxMinutes
        let warning = plan.leftoverWarnings?[entry.id]
        DishRow(
          dish: r,
          detail: entry.leftover
            ? "Reserved leftovers"
            : "\(r.prepTimeMinutes) min · \(entry.servings) "
              + (entry.servings == 1 ? "serving" : "servings")
              + (entry.servings > plan.servings ? " with leftovers" : ""))
        if !done && !entry.leftover, let history = r.experience, let minutes = history.minutes,
          minutes > plan.maxMinutes
        {
          Text(history.note).hint()
        }
        if !fits && !done {
          Text("This meal conflicts with your current settings.").font(.footnote.bold())
            .foregroundStyle(.orange)
        }
        if let warning { Text(warning).font(.footnote.bold()) }
        if !plan.sourceReady(entry) {
          Text("Record the original batch before serving leftovers.").hint()
        }
        HStack {
          if !entry.leftover && !done {
            Button {
              store.change(
                plan.path,
                [
                  "action": "lock", "entry_id": entry.id, "locked": !entry.locked,
                  "version": plan.version,
                ], method: "PATCH",
                notice: entry.locked ? "Dinner unlocked." : "Keep this dinner when replanning.")
            } label: {
              Image(systemName: entry.locked ? "lock.fill" : "lock.open").frame(
                width: 40, height: 44)
            }.accessibilityLabel(entry.locked ? "Unlock dinner" : "Keep dinner")
            Button {
              store.show(.swap(entry))
            } label: {
              Image(systemName: "arrow.left.arrow.right").frame(width: 42, height: 44)
            }.accessibilityLabel("Swap dinner").disabled(entry.locked)
          }
          if entry.leftover && !done,
            let source = plan.entries.first(where: { $0.id == entry.sourceEntryId }),
            plan.finished(source) || (!source.locked && plan.progress?[source.id] == nil)
          {
            Button("Cook fresh") { store.show(.swap(entry)) }.buttonStyle(.chef(.soft))
          }
          Button(
            done
              ? "View record"
              : entry.leftover ? "Reheat" : plan.progress?[entry.id] != nil ? "Resume" : "Cook"
          ) {
            store.show(.cook(entry))
          }.buttonStyle(.chef(done ? .soft : .pine)).disabled(
            !done && (!fits || warning != nil || !plan.sourceReady(entry)))
        }.disabled(store.busy)
      } else {
        Text("This recipe is unavailable.").hint()
      }
    }.panel(tint: today ? .sage : .surface).overlay {
      if today { RoundedRectangle(cornerRadius: 20).strokeBorder(Color.pine.opacity(0.6)) }
    }
  }
}
struct PlanForm: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  let recipe: Recipe?
  let again: Meal?
  @State private var date = Date()
  @State private var days: Int
  @State private var people: Int
  @State private var minutes: Int
  @State private var leftovers = false
  @State private var nights: Set<Int> = [1, 3, 5]
  private var reserved: Set<Int> { leftovers ? nights.filter { $0 < days } : [] }
  private var pattern: String { (0..<days).map { reserved.contains($0) ? "l" : "c" }.joined() }
  @State private var goal = "balanced"
  @State private var budget = ""
  @State private var cuisines = Set<String>()
  @State private var market = ""
  init(k: Kitchen, recipe: Recipe?, again: Meal?) {
    self.k = k
    self.recipe = recipe
    self.again = again
    _days = State(initialValue: recipe == nil ? 5 : 1)
    _people = State(initialValue: k.plan?.servings ?? 2)
    _minutes = State(initialValue: max(30, recipe?.prepTimeMinutes ?? 0))
  }
  var body: some View {
    Form {
      if let recipe { Section("First dinner") { DishRow(dish: recipe) } }
      Section {
        DatePicker(
          "Start date", selection: $date, in: Calendar.current.startOfDay(for: .now)...,
          displayedComponents: .date)
        Stepper("People: \(people)", value: $people, in: 1...8)
        if again == nil { Stepper("Dinners: \(days)", value: $days, in: 1...7) }
        HStack {
          Text("Time per dinner")
          Spacer()
          TimePicker(minutes: $minutes)
        }
        if days > 1 {
          Toggle("Cook extra for the next night", isOn: $leftovers).onChange(of: leftovers) {
            _, enabled in
            if enabled && reserved.isEmpty { nights = [1, 3, 5] }
          }
        }
        if days > 1 && leftovers {
          VStack(alignment: .leading, spacing: 10) {
            Text("Leftover nights").font(.subheadline.bold())
            Text("Pick the nights to reheat. Each needs a fresh batch the day before.").hint()
            Flow {
              ForEach(1..<days, id: \.self) { n in
                let next = Calendar.current.date(byAdding: .day, value: n, to: date) ?? date
                Button {
                  if nights.contains(n) {
                    nights.remove(n)
                  } else {
                    nights.remove(n - 1)
                    nights.remove(n + 1)
                    nights.insert(n)
                  }
                } label: {
                  Chip(
                    title: next.formatted(.dateTime.weekday(.abbreviated).day()),
                    selected: reserved.contains(n))
                }.buttonStyle(.plain).accessibilityValue(
                  reserved.contains(n) ? "Reheat" : "Cook fresh")
              }
            }
          }.padding(.vertical, 5)
        }
      } footer: {
        if leftovers && days > 1 {
          Text(
            "\(days-reserved.count) cooking \(days-reserved.count == 1 ? "day" : "days") for \(days) dinners."
          )
        }
      }
      if again == nil {
        Section {
          HStack {
            Text("Prioritize")
            Spacer()
            GoalPicker(goal: $goal)
          }
          HStack {
            Text("Grocery target ($)")
            TextField("Optional", text: $budget).keyboardType(.decimalPad).multilineTextAlignment(
              .trailing)
          }
          if !k.prices.isEmpty {
            Picker("Store", selection: $market) {
              Text("Example prices").tag("")
              ForEach(Array(Set(k.prices.map(\.store))).sorted(), id: \.self) { Text($0).tag($0) }
            }
          }
        } footer: {
          Text(
            "Your target guides the choices. Costs estimate quantities used, before buying full packages."
          )
        }
        Section("Favorite cuisines") {
          Flow {
            ForEach((store.catalog?.cuisines ?? []).filter { $0 != "Everyday" }, id: \.self) {
              name in
              Button {
                if !cuisines.insert(name).inserted { cuisines.remove(name) }
              } label: {
                Chip(title: name, selected: cuisines.contains(name))
              }.buttonStyle(.plain)
            }
          }
        }
      }
      Section {
        NavigationRow(icon: "slider.horizontal.3", title: "Dietary settings", detail: k.settings) {
          store.show(.diet)
        }
      }
      Section {
        Button(days == 1 ? "Plan dinner" : "Plan \(days) dinners") { create() }.buttonStyle(.chef())
          .disabled(store.busy)
      }.listRowBackground(Color.clear).listRowInsets(EdgeInsets())
    }.chefForm().navigationTitle(
      again != nil ? "Cook again" : recipe != nil ? "Plan a dinner" : "Plan your week")
  }
  private func create() {
    store.run {
      var fields: [String: Any] = [
        "start_date": KitchenFormat.day(date), "local_date": KitchenFormat.day(), "days": days,
        "servings": people, "max_minutes": minutes, "leftovers": !reserved.isEmpty,
        "pattern": pattern,
        "goal": goal, "cuisines": Array(cuisines).sorted(),
      ]
      if !market.isEmpty { fields["store"] = market }
      if !budget.trimmed.isEmpty {
        guard let value = KitchenFormat.decimal(budget), value >= 0.01, value <= 10000 else {
          throw KitchenError("Enter a grocery target between $0.01 and $10,000.")
        }
        fields["budget_cents"] = Int((value * 100).rounded())
      }
      if let recipe {
        if recipe.custom == true
          && !k.recipes.contains(where: { $0.id == recipe.id && $0.sharedOnly != true })
        {
          try await store.write("/studio/save", fields: ["recipe_id": recipe.id])
        }
        fields["recipe_id"] = recipe.id
      }
      let path = again.map { "/history/" + $0.id + "/again" } ?? "/meal-plan/generate"
      let created: Identifier = try await store.request(path, method: "POST", fields: fields)
      try await store.refresh(created.id)
      store.go(.planner)
      store.notify("Dinner plan saved. Your shopping list is ready.")
    }
  }
}

struct ManagePlan: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  @State private var servings: Int
  @State private var removing = false
  init(k: Kitchen) {
    self.k = k
    _servings = State(initialValue: k.plan?.servings ?? 2)
  }
  var body: some View {
    Form {
      if let p = k.plan {
        Section {
          Stepper("People: \(servings)", value: $servings, in: 1...8).disabled(p.count > 0)
          Button("Update portions") {
            store.change(
              p.path, ["action": "servings", "version": p.version, "servings": servings],
              method: "PATCH", notice: "Portions updated."
            ) { store.close() }
          }.disabled(p.count > 0 || servings == p.servings)
        } footer: {
          Text(
            p.count > 0
              ? "Portions are fixed after the first meal is recorded."
              : "Resizing recalculates groceries and resets cooking progress.")
        }
        Section {
          Button("Remove plan", role: .destructive) { removing = true }
        } footer: {
          Text(
            "Journal records and notes stay in your kitchen. Removing a plan revokes its live lists."
          )
        }
        .confirmationDialog("Remove this plan?", isPresented: $removing, titleVisibility: .visible)
        {
          Button("Remove plan", role: .destructive) {
            store.run {
              try await store.write(p.path, method: "DELETE", fields: ["version": p.version])
              for entry in p.entries { CookingAlert.cancel(entry.id) }
              try await store.refresh("")
              store.close()
              store.notify("Plan removed.")
            }
          }
        }
      }
    }.chefForm().navigationTitle("Manage plan")
  }
}
struct ScheduleScreen: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  let dish: Recipe
  let again: Meal?
  var body: some View {
    ChefScroll {
      DishRow(dish: dish).panel()
      if dish.dinner {
        if let p = k.plan {
          PlanPicker(k: k)
          Text("Replace a dinner").chefTitle()
          let open = p.entries.filter {
            p.editable($0) && $0.date >= KitchenFormat.day() && $0.recipeId != dish.id
          }
          if dish.fitsPlan == false {
            Callout(
              text:
                "This recipe conflicts with this plan's dietary filters. Start a separate plan to use it."
            )
          } else if dish.prepTimeMinutes > p.maxMinutes {
            Callout(text: "This recipe needs more time than your current plan allows.")
          } else if open.isEmpty {
            Callout(text: "No unlocked, upcoming dinner to replace.")
          } else {
            Text(
              "Linked leftovers will change with it. Review shopping items again after the swap."
            ).hint()
            ForEach(open) { entry in
              NavigationRow(
                icon: "arrow.left.arrow.right",
                title: KitchenFormat.date(entry.date, weekday: true),
                detail: k.recipe(entry.recipeId)?.name
              ) { put(dish, in: entry, plan: p) }.panel()
            }
          }
        }
        Button("Start a new plan") { store.show(.newPlan(dish, again)) }.buttonStyle(.chef())
      } else {
        Callout(text: "This recipe does not fit your current settings. Try a different dinner.")
      }
    }.navigationTitle(again == nil ? "Add to plan" : "Cook again")
  }
  func put(_ r: Recipe, in e: Entry, plan p: Plan) {
    let payload: [String: Any] = [
      "version": p.version, "local_date": KitchenFormat.day(), "entry_id": e.id, "plan_id": p.id,
      "new_recipe_id": r.id, "recipe_id": r.id,
    ]
    let path =
      again.map { "/history/" + $0.id + "/again" }
      ?? (r.custom == true ? "/studio/save" : p.path + "/swap")
    store.change(path, payload, notice: "Updated dinner and shopping list.") { store.go(.planner) }
  }
}

struct SwapScreen: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  let entry: Entry
  @State private var query = ""
  var body: some View {
    ChefScroll {
      if let p = k.plan {
        Text(
          entry.leftover
            ? "Cook a fresh dinner on this night. Finished batches stay in your journal. Unstarted batches shrink to fit. Review your shopping list again after the change."
            : "Choose a replacement within \(p.maxMinutes) minutes. Your list and any leftovers will update together."
        ).hint()
        TextField("Search dinners", text: $query).fieldBox()
        let variants = k.variants.filter {
          !entry.leftover && $0.substitution?.original == entry.recipeId
        }
        let dishes =
          (variants + store.myRecipes.filter { r in !variants.contains(where: { $0.id == r.id }) })
          .filter {
            $0.dinner && $0.fitsPlan != false && (entry.leftover || $0.id != entry.recipeId)
              && $0.prepTimeMinutes <= p.maxMinutes
              && (query.isEmpty || $0.name.localizedCaseInsensitiveContains(query))
          }
        if dishes.isEmpty {
          Callout(
            text:
              "No matching alternatives. Try a different search or increase the time in a new plan."
          )
        }
        ForEach(dishes) { r in
          VStack {
            DishRow(dish: r)
            Button("Choose") {
              if entry.leftover {
                store.change(
                  p.path,
                  [
                    "version": p.version, "entry_id": entry.id, "action": "fresh",
                    "new_recipe_id": r.id,
                  ], method: "PATCH", notice: "Fresh dinner planned. Shopping list updated."
                ) { store.close() }
                return
              }
              store.change(
                r.custom == true ? "/studio/save" : p.path + "/swap",
                [
                  "version": p.version, "entry_id": entry.id, "recipe_id": r.id,
                  "new_recipe_id": r.id, "plan_id": p.id,
                ], notice: "Dinner swapped."
              ) { store.close() }
            }
            .buttonStyle(.chef(.soft)).accessibilityLabel("Choose " + r.name)
          }.panel(12)
        }
      }
    }.navigationTitle(
      (entry.leftover ? "Cook fresh on " : "Swap ") + KitchenFormat.date(entry.date, weekday: true))
  }
}

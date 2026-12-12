import SwiftUI

extension Plan {
  var code: String {
    let meals = entries.filter { !$0.leftover }.map(\.recipeId)
    return SharePlan(
      recipeIds: meals, days: entries.count, servings: servings,
      leftovers: meals.count != entries.count,
      pattern: entries.map { $0.leftover ? "l" : "c" }.joined(), maxMinutes: maxMinutes
    ).code
  }
}
extension SharePlan {
  var code: String {
    let alternating = String("clclclc".prefix(days))
    let schedule =
      leftovers ? (pattern == nil || pattern == alternating ? "1" : pattern ?? "1") : "0"
    return [
      "MC1", "W", String(days), String(servings), String(maxMinutes), schedule,
      recipeIds.joined(separator: ","),
    ].joined(separator: "/")
  }
}
struct CodePreview: Decodable {
  struct Row: Decodable {
    let original: String
    let changed, conflict: Bool
    let dish: Recipe
  }
  struct Week: Decodable {
    let days: Int
    let leftovers: Bool
  }
  let previewId: String
  let plan: Week?
  let allowed: Bool
  let servings: Int
  let totalCents: Int?
  let items: [String]
  let rows: [Row]
}
struct SavedCode: Decodable {
  let planId, recipeId: String?
}
struct SendCode: View {
  let code: String
  var body: some View {
    DisclosureGroup(code.hasPrefix("MC1/W/") ? "Share a plan code" : "Share a recipe code") {
      VStack(alignment: .leading, spacing: 14) {
        CodeBadge(code: code)
        Text(code).font(.footnote.monospaced()).textSelection(.enabled).fixedSize(
          horizontal: false, vertical: true)
        Text(
          "Ask your friend to paste this in Friends, under Open a code. Anyone with the code can use it. It includes the recipe choices and plan size, without private dates, photos, notes or account details."
        ).hint()
        ShareLink(item: code) { Label("Send code", systemImage: "square.and.arrow.up") }
          .buttonStyle(.chef(.soft))
      }.padding(.top, 12)
    }.font(.subheadline.bold())
  }
}

struct OpenCode: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  let initial: String?
  @State private var code: String
  @State private var adapt: Bool
  @State private var people: Int?
  @State private var start = Date()
  @State private var review: CodePreview?
  @State private var fields: [String: Any] = [:]
  init(k: Kitchen, initial: String?) {
    self.k = k
    self.initial = initial
    _code = State(initialValue: initial ?? "")
    _adapt = State(initialValue: initial != nil)
  }
  private var week: Bool { code.trimmed.hasPrefix("MC1/W/") }
  private var servings: Binding<Int> {
    let parts = code.trimmed.split(separator: "/")
    let value = parts.count > 3 ? Int(parts[3]) ?? 2 : 2
    return Binding(
      get: { people ?? min(8, max(1, value)) },
      set: {
        people = $0
        review = nil
      })
  }
  var body: some View {
    ChefScroll {
      if initial == nil {
        ReadDinnerImage(code: $code)
        Text("Or paste a recipe or meal plan code from a friend.").font(.body)
        TextField("myChef code", text: $code, axis: .vertical).textInputAutocapitalization(.never)
          .autocorrectionDisabled().lineLimit(2...6).fieldBox()
          .onChange(of: code) { _, _ in
            review = nil
            people = nil
            adapt = false
          }
      }
      if week {
        DatePicker(
          "Start", selection: $start, in: Calendar.current.startOfDay(for: Date())...,
          displayedComponents: .date
        )
        .onChange(of: start) { _, _ in review = nil }
        Stepper("People  \(servings.wrappedValue)", value: servings, in: 1...8)
      }
      Text("Review the dishes and any suggested replacements before saving a separate copy.").hint()
      Button(adapt ? "Preview alternatives" : "Preview code") { preview(adapt) }.buttonStyle(
        .chef()
      ).disabled(store.busy || code.trimmed.isEmpty || code.count > 650)
      if let review {
        if let plan = review.plan {
          Text(
            "\(plan.days) " + (plan.days == 1 ? "dinner" : "dinners") + " for \(review.servings)"
              + (plan.leftovers ? " with leftovers" : "")
          ).chefTitle()
        }
        ForEach(review.rows.indices, id: \.self) { i in row(review.rows[i]) }
        if review.allowed {
          if review.plan != nil { groceries(review) }
          Text("Check package labels for allergens and cross-contact before cooking.").hint()
          Button(review.plan == nil ? "Save to favorites" : "Save my copy") { save(review) }
            .buttonStyle(.chef()).disabled(store.busy)
        } else if !adapt && review.rows.allSatisfy({ $0.dish.mealType == "dinner" }) {
          Button("Suggest replacements") { preview(true) }.buttonStyle(.chef(.soft)).disabled(
            store.busy)
        } else {
          Callout(
            text:
              "This copy can't be saved. No matching version was found. Your current plan is unchanged."
          )
        }
      }
    }.navigationTitle(initial == nil ? "Open a code" : "Adapt for my kitchen")
  }
  private func groceries(_ value: CodePreview) -> some View {
    DisclosureGroup(
      value.totalCents.map { KitchenFormat.price($0) + " estimated groceries" }
        ?? "Review groceries"
    ) {
      VStack(alignment: .leading, spacing: 8) {
        Text("Uses your pantry, shopping extras and example prices. Whole packages may cost more.")
          .hint()
        ForEach(value.items.indices, id: \.self) { i in Text(value.items[i]).font(.subheadline) }
        if value.items.isEmpty { Text("Your pantry covers this plan.").hint() }
      }.padding(.top, 7).frame(maxWidth: .infinity, alignment: .leading)
    }
  }
  private func row(_ item: CodePreview.Row) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      if item.changed { Text("Replaces " + item.original + " to fit your settings").hint() }
      DishRow(dish: item.dish)
      Text(item.dish.ingredients.map(\.name).joined(separator: ", ")).hint()
      if item.dish.matchesDiet == false { Callout(text: "Conflicts with your dietary settings.") }
    }.panel()
  }
  private func preview(_ fitting: Bool) {
    adapt = fitting
    review = nil
    var query: [String: Any] = [
      "code": code.trimmed, "start_date": KitchenFormat.day(start),
      "local_date": KitchenFormat.day(), "operation_id": UUID().uuidString, "adapt": fitting,
    ]
    if let p = k.plan { query["plan_id"] = p.id }
    if week { query["servings"] = servings.wrappedValue }
    store.run {
      let data: CodePreview = try await store.request(
        "/cards/preview", method: "POST", fields: query)
      guard query["code"] as? String == code.trimmed,
        query["start_date"] as? String == KitchenFormat.day(start),
        !week || (query["servings"] as? Int) == servings.wrappedValue
      else { return }
      fields = query
      review = data
    }
  }
  private func save(_ value: CodePreview) {
    var body = fields
    body["preview_id"] = value.previewId
    store.run {
      let result: SavedCode = try await store.request("/cards/save", method: "POST", fields: body)
      try await store.refresh(result.planId)
      if let id = result.recipeId, let recipe = store.kitchen?.recipe(id) {
        store.go(.recipes)
        store.show(.recipe(recipe))
        store.notify("Saved to favorites.")
      } else {
        store.go(.planner)
        store.notify("Saved a copy with your own shopping list.")
      }
    }
  }
}

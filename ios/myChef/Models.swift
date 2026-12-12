import Foundation

struct Session: Codable, Equatable {
  let userId: String
  let username: String
  let guest: Bool?
}

struct Ingredient: Codable, Hashable {
  let name, unit: String
  let quantity: Double
  var allergens: [String]? = nil
  var key: String? = nil
  var available: Double? = nil
  func measure(_ factor: Double = 1) -> String { KitchenFormat.measure(quantity * factor, unit) }
}
struct Stock: Decodable, Identifiable {
  let id, name, unit: String
  let quantity: Double?
  let useFirst: Bool?
}
struct Step: Codable, Hashable {
  let instruction: String
  let tip: String?
  let timerMinutes: Double?
}
struct Nutrition: Codable, Hashable {
  let kcal, protein, carbs, fat: Int
  let fiber: Int?
}
struct Substitution: Codable, Hashable {
  let from, to, original: String
}
struct Recipe: Codable, Identifiable, Hashable {
  let id, name, mealType, image, cuisine: String
  let ingredients: [Ingredient]
  let steps: [Step]
  let dietaryTags: [String]
  let baseServings, prepTimeMinutes: Int
  let matchesDiet, eligible, fitsPlan: Bool?
  let pantryPercent, costCents, missingCents: Int?
  let priority: [String]?
  struct Experience: Codable, Hashable {
    let note: String
    let minutes: Int?
    let samples: Int
  }
  let experience: Experience?
  let nutrition: Nutrition?
  let components: [String: String]?
  let substitution: Substitution?
  let sharedOnly, custom: Bool?
  var allergens: [String] { Array(Set(ingredients.flatMap { $0.allergens ?? [] })).sorted() }
  var dinner: Bool { mealType == "dinner" && eligible != false && matchesDiet != false }
}
struct ComponentChoice: Decodable, Identifiable {
  let id, name: String
  let ingredients: [String]
}
struct Catalog: Decodable {
  let recipes: [Recipe]
  let cuisines, units: [String]
  let options: [String: [ComponentChoice]]
}
struct DietOptions: Decodable {
  let diets, exclusions: [String]
}
struct Entry: Codable, Identifiable, Hashable {
  let id, date, kind, recipeId: String
  let sourceEntryId: String?
  let servings: Int
  let locked: Bool
  var leftover: Bool { kind == "leftover" }
}
struct CookingProgress: Codable, Hashable {
  let step: Int
  let completed: Bool
  let timerEndsAt: Int64?
  let timerPausedSeconds: Int?
  let revision: Int?
  var deadline: Date? { timerEndsAt.map { Date(timeIntervalSince1970: Double($0) / 1000) } }
}
struct Feedback: Codable, Hashable {
  var actualMinutes: Int? = nil
  var portions: String? = nil
  var notes = ""
  var fields: [String: Any] {
    var payload: [String: Any] = ["notes": notes]
    if let actualMinutes { payload["actual_minutes"] = actualMinutes }
    if let portions { payload["portions"] = portions }
    return payload
  }
}
struct Meal: Codable, Identifiable, Hashable {
  let entryId, recipeId, recipeName, kind, recordedAt: String
  let servings: Int
  let feedback: Feedback
  let planId, photo, date: String?
  let usedIngredients, deducted, untracked: [Ingredient]
  var id: String { entryId }
}
struct Receipt: Decodable, Identifiable {
  let id, recordedAt: String
  let totalCents: Int?
  let items: [Ingredient]
}
struct Plan: Decodable, Identifiable {
  let id, startDate: String
  let servings, version, maxMinutes: Int
  let entries: [Entry]
  let completions: [String: Meal]?
  let leftoverWarnings: [String: String]?
  let progress: [String: CookingProgress]?
  let purchases: [Receipt]?
  struct Overview: Decodable {
    let batches, reheats: Int
    let cookingMinutes: Int?
    let average: Nutrition?
  }
  let overview: Overview?
  struct Filters: Decodable {
    let dietaryPreferences, dietaryRestrictions: [String]
    var description: String {
      (dietaryPreferences + dietaryRestrictions.map { "no " + $0 }).joined(separator: ", ")
    }
  }
  let filters: Filters?
  let budgetCents: Int?
  let goal, store: String?
  let cuisines: [String]?
  var count: Int { completions?.count ?? 0 }
  var path: String { "/meal-plans/" + id }
  func finished(_ entry: Entry) -> Bool { completions?[entry.id] != nil }
  func editable(_ entry: Entry) -> Bool { !entry.locked && !entry.leftover && !finished(entry) }
  func sourceReady(_ entry: Entry) -> Bool {
    guard let source = entry.sourceEntryId else { return true }
    return completions?[source] != nil
  }
  var upcoming: Entry? {
    let open = entries.filter { !finished($0) && sourceReady($0) }
    return open.first(where: { $0.date >= KitchenFormat.day() }) ?? open.first ?? entries.first
  }
}
struct PlanSummary: Decodable, Identifiable {
  let id, startDate: String
  let count, servings, completed: Int
  var title: String {
    KitchenFormat.date(startDate) + " · " + String(count) + (count == 1 ? " dinner" : " dinners")
  }
}
struct Cooking: Codable {
  let recipe: Recipe
  let entry: Entry
  let version: Int
  let progress: CookingProgress
  let usage: [Ingredient]
  let pantryRevision: String
  let sourceFinished: Bool
  let completion: Meal?
  var currentStep: Step? {
    recipe.steps.indices.contains(progress.step) ? recipe.steps[progress.step] : nil
  }
}
struct Grocery: Decodable, Identifiable {
  let key, name, unit: String
  let checked: Bool
  let quantity: Double
  let manual, unavailable: Bool?
  let sources: [String]?
  let cents, packages, packCents: Int?
  let aisle, source: String?
  let id: String?
  var section: String { manual == true ? "Extras" : aisle ?? "Other" }
  var measure: String { KitchenFormat.measure(quantity, unit) }
}
struct Estimate: Decodable {
  let store: String?
  let cents, examples, recorded, unavailable, unpriced: Int
  let packageTotal: Int?
  var price: String { KitchenFormat.price(cents) + (unpriced > 0 ? " +" : "") }
}
struct GroceryList: Decodable {
  struct Spending: Decodable {
    let spentCents, projectedCents, missingTotals: Int
    let remainingCents: Int?
    let partial: Bool
  }
  let spending: Spending?
  let shoppingListItems, alreadyHaveItems: [Grocery]
  let warnings: [String]
  let estimate: Estimate?
  let comparisons: [Estimate]
  var checked: [Grocery] { shoppingListItems.filter(\.checked) }
}
struct PriceEntry: Decodable, Identifiable {
  let id, store, stock, recordedAt, name, unit: String
  let quantity: Double
  let cents: Int?
}
struct Friend: Decodable, Identifiable {
  let username, state: String
  let sent: Bool
  var id: String { username }
}
struct SharePlan: Decodable {
  let recipeIds: [String]
  let days, servings: Int
  let leftovers: Bool
  let pattern: String?
  let maxMinutes: Int
}
struct SharedContent: Decodable {
  let message: String
  let recipeId, photo, startDate: String?
  let plan: SharePlan?
}
struct Reply: Decodable, Identifiable {
  let id, username, body: String
}
struct Shared: Decodable, Identifiable {
  let id, kind, createdAt, sender, recipient: String
  let sent: Bool
  let body: SharedContent
  let replies: [Reply]
  var path: String { "/circle/shares/" + id }
}
struct SharedList: Decodable {
  let version: Int
  let items: [Grocery]
}
struct FriendCircle: Decodable {
  let people: [Friend]
  let items: [Shared]
  var friends: [Friend] { people.filter { $0.state == "friends" } }
}
struct Recommendation: Decodable, Identifiable {
  let id: String
  let reasons: [String]
}
struct Usage: Decodable {
  let model: String
  let requests, measured, inputTokens, outputTokens: Int
}
struct Kitchen: Decodable {
  let userId, username, pantryRevision: String
  let guest, assistant, stores: Bool
  let dietaryPreferences, dietaryRestrictions, favorites: [String]
  let pantry: [Stock]
  let recipes, variants: [Recipe]
  let plan: Plan?
  let plans: [PlanSummary]
  let recommendations: [Recommendation]
  let list: GroceryList?
  let prices: [PriceEntry]
  let history: [Meal]
  let circle: FriendCircle
  let usage: [Usage]
  func recipe(_ id: String) -> Recipe? { recipes.first { $0.id == id } }
  var connected: Bool { userId != "device" }
  var settings: String {
    let labels = dietaryPreferences.map(\.capitalized) + dietaryRestrictions.map { "No " + $0 }
    return labels.isEmpty ? "No exclusions selected" : labels.joined(separator: ", ")
  }
}
struct Suggestion: Decodable {
  struct Idea: Decodable, Identifiable {
    let id: String
    let reasons: [String]
    let missingCents: Int?
    let changes: ShoppingImpact?
    let dish: Recipe?
  }
  struct ShoppingImpact: Decodable {
    let message: String
    let added, removed, changed: [String]
  }
  struct Draft: Decodable {
    struct Day: Decodable {
      let date, kind, recipeId: String
    }
    struct Quote: Decodable {
      let totalCents: Int?
      let count, unpriced: Int
      let items: [String]
    }
    let dates: [Day]
    let maxMinutes: Int
    let budgetCents: Int?
    let store: String?
    let quote: Quote
  }
  var draft: Draft? = nil
  var proposalId: String? = nil
  let message, action: String
  let entryId: String?
  let version: Int?
  let recipes: [Idea]
}
struct AISwap: Decodable {
  let message, status: String
  let replayed: Bool?
}
struct VoiceOutcome: Decodable {
  let kind: String
  let text, spoken: String?
  let seconds, step: Int?
}
struct Identifier: Decodable { let id: String }
struct PlanCopy: Decodable { let planId: String }
struct Recovery: Decodable { let code: String }
struct NoContent: Decodable {}

enum KitchenFormat {
  static let goals = [
    ("balanced", "A little of everything"), ("quick", "Less time cooking"),
    ("budget", "Lower grocery cost"), ("pantry", "Use my pantry"), ("protein", "More protein"),
  ]
  static func day(_ date: Date = Date()) -> String {
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 2000, parts.month ?? 1, parts.day ?? 1)
  }
  static func date(_ value: String, weekday: Bool = false) -> String {
    let source = String(value.prefix(10))
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.calendar = Calendar(identifier: .gregorian)
    format.dateFormat = "yyyy-MM-dd"
    guard let date = format.date(from: source) else { return source }
    format.dateFormat = weekday ? "EEEE" : "MMM d"
    return format.string(from: date)
  }
  static func price(_ cents: Int?) -> String {
    guard let cents else { return "No price" }
    return String(format: "$%.2f", Double(cents) / 100)
  }
  static func number(_ value: Double) -> String {
    value.formatted(
      .number.locale(Locale(identifier: "en_US_POSIX")).grouping(.never).precision(
        .fractionLength(0...6)))
  }
  static func decimal(_ string: String) -> Double? {
    let result = Double(
      string.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: "."))
    guard let value = result, value.isFinite else { return nil }
    return value
  }
  static func measure(_ amount: Double, _ unit: String) -> String {
    var n = number(amount)
    if ["cup", "tbsp", "tsp", "count", "can", "slice", "clove", "oz", "lb"].contains(unit) {
      let whole = Int(amount.rounded(.down))
      let rest = amount - Double(whole)
      for denominator in [2, 3, 4, 6, 8, 12, 16] {
        let numerator = Int((rest * Double(denominator)).rounded())
        if numerator > 0 && numerator < denominator
          && abs(rest - Double(numerator) / Double(denominator)) < 0.000001
        {
          n = (whole > 0 ? "\(whole) " : "") + "\(numerator)/\(denominator)"
          break
        }
      }
    }
    if unit == "count" { return n }
    let plural = amount > 1 && ["cup", "clove", "slice", "can"].contains(unit)
    return n + " " + unit + (plural ? "s" : "")
  }
  static func durationLabel(_ seconds: Int) -> String {
    var parts: [String] = []
    let values: [(Int, String)] = [
      (seconds / 3600, "hour"), (seconds % 3600 / 60, "minute"), (seconds % 60, "second"),
    ]
    for (count, label) in values where count > 0 {
      let suffix = count == 1 ? "" : "s"
      parts.append("\(count) \(label)\(suffix)")
    }
    return parts.joined(separator: " and ")
  }
  static func clock(_ end: Date, now: Date = Date()) -> String {
    let secs = max(0, Int(end.timeIntervalSince(now).rounded(.up)))
    return secs == 0 ? "Time's up" : String(format: "%d:%02d", secs / 60, secs % 60)
  }
}
extension String {
  var label: String { prefix(1).uppercased() + dropFirst() }
  var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}

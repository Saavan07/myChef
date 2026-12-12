import SwiftUI

struct CompanionScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  var savings = false
  @State private var started = false
  @State private var message = ""
  @State private var previous = ""
  @State private var result: Suggestion?
  @State private var ai = false
  @State private var messages = [[String: String]]()
  @State private var operation: Operation?
  @State private var planID: String?
  @State private var proposal: Operation?
  private struct Operation {
    let id = UUID().uuidString.lowercased()
    let message: String
    let day: String
    let version: Int
  }
  var body: some View {
    ChefScroll {
      Text("What would make dinner easier?").pageTitle()
      if k.assistant && k.plan != nil {
        Picker("Helper", selection: $ai) {
          Text("Kitchen helper").tag(false)
          Text("AI swap").tag(true)
        }.pickerStyle(.segmented).disabled(store.busy)
          .onChange(of: ai) { _, _ in
            result = nil
            operation = nil
            messages = []
            message = ""
          }
      }
      if ai {
        Callout(
          text:
            "An AI swap can change your plan and shopping list immediately. Sending shares your request, plan details and dietary settings with OpenAI. Your server may incur a charge.",
          symbol: "sparkles")
      } else {
        Text(
          (store.connected ? "The server" : "Your iPhone")
            + " checks your pantry and saved settings. Draft a week, build a bowl, swap a dinner or add groceries. Review changes before saving. No AI credits needed."
        ).hint()
      }
      if result == nil {
        VStack(alignment: .leading, spacing: 10) {
          ForEach(examples, id: \.self) { example in
            Button {
              message = example
            } label: {
              HStack {
                Text(example).multilineTextAlignment(.leading)
                Spacer()
                Image(systemName: "arrow.up.left")
              }
              .font(.subheadline.weight(.medium)).panel(14)
            }.buttonStyle(.plain).foregroundStyle(Color.pine)
          }
        }
      }
      if let result {
        Text(previous).font(.callout).padding(13).background(
          Color.sage, in: RoundedRectangle(cornerRadius: 18)
        ).frame(maxWidth: .infinity, alignment: .trailing)
        Text(result.message).fixedSize(horizontal: false, vertical: true)
        if let draft = result.draft {
          DraftPreview(k: k, draft: draft) { apply(result) }
        }
        if result.action == "extra" {
          Button("Add extra to list") { apply(result) }.buttonStyle(.chef()).disabled(store.busy)
        }
        if result.action == "shopping" {
          Button("Open shopping list") { store.go(.shopping) }.buttonStyle(.chef(.soft))
        }
        if result.action == "planner" {
          Button("Open planner") { store.go(.planner) }.buttonStyle(.chef(.soft))
        }
        if result.action == "swapped" {
          Button("See my week") { store.go(.planner) }.buttonStyle(.chef())
        }
        ForEach(result.recipes) { idea in
          if let r = k.recipe(idea.id) ?? idea.dish {
            VStack(alignment: .leading, spacing: 10) {
              DishRow(dish: r)
              if !idea.reasons.isEmpty { Text(idea.reasons.joined(separator: " · ")).hint() }
              if let cost = idea.missingCents {
                Text("Estimated missing ingredients " + KitchenFormat.price(cost)).hint()
              }
              if let changes = idea.changes { ShoppingImpactView(impact: changes) }
              if result.entryId != nil, let p = k.plan, p.id == planID,
                let version = result.version
              {
                if version != p.version {
                  Text("Your week has changed. Ask again to refresh this suggestion.").hint()
                } else {
                  Button("Swap in this dinner") {
                    apply(result, recipeID: r.id)
                  }.buttonStyle(.chef()).disabled(store.busy)
                }
              } else if result.action == "suggest" {
                Button("Add to plan") { store.show(.schedule(r, nil)) }.buttonStyle(.chef(.soft))
              }
            }.panel()
          }
        }
        if !ai {
          Button("Edit request") {
            message = previous
            self.result = nil
          }
        }
        Button("Start over") {
          self.result = nil
          messages = []
          message = ""
          operation = nil
        }.font(.callout)
      }
      VStack(alignment: .leading, spacing: 12) {
        TextField(
          ai ? "Describe a swap" : "Ask about dinner or groceries", text: $message, axis: .vertical
        ).lineLimit(2...5).fieldBox().disabled(store.busy)
        if message.count > 300 { Text("Use up to 300 characters.").hint() }
        Button(ai ? "Send AI swap request" : "Ask myChef", action: ask).buttonStyle(.chef())
          .disabled(store.busy || message.trimmed.isEmpty || message.count > 300)
      }
      if operation != nil && !store.busy {
        Text("Retry the same message to check the existing request.").hint()
      }
      Button("Review dietary settings") { store.show(.diet) }.font(.callout)
    }.navigationTitle("Ask myChef").onAppear {
      if savings && !started {
        started = true
        message = "Find a cheaper swap"
        ask()
      }
    }
  }
  var examples: [String] {
    var list =
      ai
      ? []
      : [
        "Find dinners with spinach", "Plan 5 vegan dinners for 2 under $35 with leftovers",
        "Make a bowl with chickpeas and spinach", "Use my pantry",
      ]
    if !ai && k.plan != nil {
      list.append("What's for dinner tonight?")
      list.append("Check my budget")
      list.append("Find a cheaper swap")
      list.append("Add 2 cups of rice to my list")
      list.append("What do I still need to buy?")
    }
    if let p = k.plan, let e = p.entries.first(where: p.editable) {
      list.insert(
        "Swap " + KitchenFormat.date(e.date, weekday: true) + " for something quicker", at: 0)
    }
    return list
  }
  private func apply(_ suggestion: Suggestion, recipeID: String? = nil) {
    guard let proposal, let stamp = suggestion.proposalId else { return }
    store.run {
      var fields: [String: Any] = [
        "local_date": proposal.day, "message": proposal.message, "proposal_id": stamp,
        "operation_id": proposal.id,
      ]
      if let planID { fields["plan_id"] = planID }
      if let recipeID { fields["recipe_id"] = recipeID }
      let receipt: PlanCopy = try await store.request(
        "/companion/apply", method: "POST", fields: fields)
      try await store.refresh(receipt.planId)
      store.go(suggestion.action == "extra" ? .shopping : .planner)
      store.notify(
        suggestion.action == "draft"
          ? "Plan saved. Your list is ready."
          : suggestion.action == "swap"
            ? "Dinner and shopping list updated." : "Extra added to your lists.")
    }
  }
  private func ask() {
    let text = message.trimmed
    store.run {
      planID = k.plan?.id
      if ai, let p = k.plan {
        let batch = messages + [["role": "user", "content": text]]
        let current =
          operation.flatMap { $0.message == text ? $0 : nil }
          ?? Operation(message: text, day: KitchenFormat.day(), version: p.version)
        operation = current
        let response: AISwap = try await store.request(
          p.path + "/assistant", method: "POST",
          fields: [
            "messages": batch, "version": current.version, "operation_id": current.id,
            "local_date": current.day,
          ])
        try await store.refresh()
        result = Suggestion(
          message: (response.replayed == true ? "This request was already processed. " : "")
            + response.message, action: response.status, entryId: nil, version: nil, recipes: [])
        messages =
          response.status == "clarify" && batch.count < 7
          ? batch + [["role": "assistant", "content": response.message]] : []
        operation = nil
      } else {
        let request = Operation(
          message: text, day: KitchenFormat.day(), version: k.plan?.version ?? 0)
        proposal = request
        result = nil
        var fields: [String: Any] = ["local_date": request.day, "message": text]
        if let p = k.plan { fields["plan_id"] = p.id }
        result = try await store.request("/companion", method: "POST", fields: fields)
      }
      message = ""
      previous = text
    }
  }
}

struct ShoppingImpactView: View {
  let impact: Suggestion.ShoppingImpact
  var body: some View {
    DisclosureGroup("Shopping changes") {
      VStack(alignment: .leading, spacing: 10) {
        Text(impact.message).font(.subheadline.bold())
        if !impact.added.isEmpty { Text("Add " + impact.added.joined(separator: ", ") + ".") }
        if !impact.removed.isEmpty {
          Text("Remove " + impact.removed.joined(separator: ", ") + ".")
        }
        if !impact.changed.isEmpty {
          Text("Adjust " + impact.changed.joined(separator: ", ") + ".")
        }
        Text("Totals estimate quantities needed. Review checkmarks after a swap.").hint()
      }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 12)
    }.font(.subheadline)
  }
}
struct DraftPreview: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  let draft: Suggestion.Draft
  let apply: () -> Void
  private var explanation: String {
    let basis = draft.store.map { "your " + $0 + " prices and example prices" } ?? "example prices"
    let warning = draft.quote.unpriced > 0 ? " Some items have no price." : ""
    return
      "Up to \(draft.maxMinutes) minutes per dinner. Uses \(basis) for missing quantities and extras. Whole packages may cost more."
      + warning
  }
  private var summary: some View {
    VStack(alignment: .leading, spacing: 10) {
      if let cost = draft.quote.totalCents {
        Text(KitchenFormat.price(cost) + " estimated").chefTitle()
      }
      if let target = draft.budgetCents {
        Text("Grocery target " + KitchenFormat.price(target)).font(.subheadline.bold())
        if let cost = draft.quote.totalCents, cost > target {
          Text(KitchenFormat.price(cost - target) + " above target").hint()
        }
      }
      Text(explanation).hint()
    }.panel(tint: .sage)
  }
  @ViewBuilder private func meal(_ entry: Suggestion.Draft.Day) -> some View {
    if let dish = k.recipe(entry.recipeId) {
      let detail = entry.kind == "cook" ? "\(dish.prepTimeMinutes) minutes" : "Reserved leftovers"
      DishRow(dish: dish, detail: KitchenFormat.date(entry.date) + " · " + detail)
    }
  }
  private var groceries: some View {
    DisclosureGroup("Preview \(draft.quote.count) shopping items") {
      ForEach(draft.quote.items.indices, id: \.self) { index in
        Text(draft.quote.items[index]).frame(maxWidth: .infinity, alignment: .leading).padding(
          .top, 4)
      }
      if draft.quote.count == 0 { Text("Your pantry covers this plan.").hint() }
    }.font(.callout)
  }
  var body: some View {
    summary
    VStack(spacing: 13) {
      ForEach(draft.dates, id: \.date) { entry in meal(entry) }
      groceries
      Button("Save this plan", action: apply).buttonStyle(.chef()).disabled(store.busy)
    }.panel()
  }
}

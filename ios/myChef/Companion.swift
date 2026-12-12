import SwiftUI

struct CompanionScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  @State private var message = ""
  @State private var previous = ""
  @State private var result: Suggestion?
  @State private var ai = false
  @State private var messages = [[String: String]]()
  @State private var operation: Operation?
  @State private var planID: String?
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
            + " checks your pantry and saved settings. Review a swap before it changes your week. No AI credits needed."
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
        if result.action == "shopping" {
          Button("Open shopping list") { store.go(.shopping) }.buttonStyle(.chef(.soft))
        }
        if result.action == "swapped" {
          Button("See my week") { store.go(.planner) }.buttonStyle(.chef())
        }
        ForEach(result.recipes) { idea in
          if let r = k.recipe(idea.id) {
            VStack(alignment: .leading, spacing: 10) {
              DishRow(dish: r)
              if !idea.reasons.isEmpty { Text(idea.reasons.joined(separator: " · ")).hint() }
              if let cost = idea.missingCents {
                Text("Estimated missing ingredients " + KitchenFormat.price(cost)).hint()
              }
              if let id = result.entryId, let p = k.plan, p.id == planID,
                let version = result.version
              {
                if version != p.version {
                  Text("Your week has changed. Ask again to refresh this suggestion.").hint()
                } else {
                  Button("Swap in this dinner") {
                    store.change(
                      p.path + "/swap",
                      ["version": version, "entry_id": id, "new_recipe_id": r.id],
                      notice: "Dinner and shopping list updated."
                    ) { store.go(.planner) }
                  }.buttonStyle(.chef()).disabled(store.busy)
                }
              }
            }.panel()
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
    }.navigationTitle("Ask myChef")
  }
  var examples: [String] {
    var list =
      ai ? [] : ["Find dinners with spinach", "Use my pantry", "What do I still need to buy?"]
    if let p = k.plan, let e = p.entries.first(where: p.editable) {
      list.insert(
        "Swap " + KitchenFormat.date(e.date, weekday: true) + " for something quicker", at: 0)
    }
    return list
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
        var fields: [String: Any] = ["local_date": KitchenFormat.day(), "message": text]
        if let p = k.plan { fields["plan_id"] = p.id }
        result = try await store.request("/companion", method: "POST", fields: fields)
      }
      message = ""
      previous = text
    }
  }
}

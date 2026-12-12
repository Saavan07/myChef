import SwiftUI

struct StockPreview: Decodable {
  let previewId: String
  let rows: [Row]
  struct Row: Decodable, Identifiable {
    let name, key, unit, afterUnit: String
    let quantity, after: Double
    let useFirst: Bool
    var id: String { key }
    var detail: String {
      "Add " + KitchenFormat.measure(quantity, unit) + " / "
        + KitchenFormat.measure(after, afterUnit) + " on hand after saving"
    }
  }
}

struct StockListScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  @State private var text = ""
  @State private var review: StockPreview?
  @State private var revision = ""
  @State private var first = Set<String>()
  var body: some View {
    ChefScroll {
      if let review {
        Text(
          "These amounts will be added to your pantry. Select foods you want to use first when planning."
        )
        VStack(alignment: .leading, spacing: 12) {
          ForEach(review.rows) { row in
            Toggle(
              isOn: Binding(
                get: { first.contains(row.key) },
                set: { yes in
                  if yes { first.insert(row.key) } else { first.remove(row.key) }
                })
            ) {
              VStack(alignment: .leading, spacing: 4) {
                Text(row.name.label).font(.headline)
                Text(row.detail).hint()
              }
            }.accessibilityLabel("Use " + row.name + " first")
            if row.id != review.rows.last?.id { Divider() }
          }
        }.panel()
        Text("Priority affects new suggestions. Saved meals and dietary settings stay in place.")
          .hint()
        Button("Add to pantry") {
          store.change(
            "/pantry/stock",
            [
              "pantry_revision": revision, "text": text, "preview_id": review.previewId,
              "use_first": first.sorted(),
            ], notice: "Pantry updated."
          ) { store.back() }
        }.buttonStyle(.chef()).disabled(store.busy)
        Button("Edit list") { self.review = nil }.buttonStyle(.chef(.soft)).disabled(store.busy)
      } else {
        Text("Paste up to 40 measured ingredients, one per line or separated by commas.")
        TextField(
          "1 1/2 cups rice\n2 cups spinach\n4 eggs\n15 oz black beans", text: $text, axis: .vertical
        )
        .lineLimit(5...12).fieldBox().accessibilityLabel("Ingredients on hand").disabled(store.busy)
        Text(
          "Use dry amounts for grains and net weights for canned beans. Use Add ingredient for other foods."
        ).hint()
        Button("Review amounts") {
          revision = k.pantryRevision
          store.run {
            let proposal: StockPreview = try await store.request(
              "/pantry/preview", method: "POST",
              fields: ["text": text, "pantry_revision": revision])
            first = Set(proposal.rows.filter(\.useFirst).map(\.key))
            review = proposal
          }
        }.buttonStyle(.chef()).disabled(store.busy || text.trimmed.isEmpty)
      }
    }.navigationTitle("Stock your pantry")
  }
}

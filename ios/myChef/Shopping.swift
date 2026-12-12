import MapKit
import SwiftUI

struct ShoppingScreen: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  @State private var hideChecked = false
  @State private var buying = false
  @State private var correcting: Receipt?
  var body: some View {
    ChefScroll {
      TopLine()
      HStack {
        Text("Shopping list").pageTitle()
        Spacer()
        if let p = k.plan, let list = k.list, list.warnings.isEmpty {
          Menu {
            Button("Add extra", systemImage: "plus") { store.show(.extra) }
            Button("Price book", systemImage: "tag") { store.show(.prices) }
            Button("Find groceries", systemImage: "map") { store.show(.stores) }
            if store.isMember {
              Button("Share live list", systemImage: "person.2") { store.show(.share(.shopping)) }
            }
            ShareLink(item: plainList(list, p)) {
              Label("Send a text copy", systemImage: "square.and.arrow.up")
            }
          } label: {
            Image(systemName: "ellipsis.circle").font(.title2).frame(width: 44, height: 44)
          }.accessibilityLabel("Shopping options")
        }
      }
      if let p = k.plan, let list = k.list {
        PlanPicker(k: k)
        if !list.warnings.isEmpty {
          ForEach(list.warnings, id: \.self) {
            Callout(text: $0, symbol: "exclamationmark.triangle")
          }
          Button("Review dinners") { store.go(.planner) }.buttonStyle(.chef())
        } else {
          summary(list, p)
          if let quote = list.estimate, quote.cents > 0, quote.unpriced == 0,
            p.entries.contains(where: { p.editable($0) && p.progress?[$0.id] == nil })
          {
            Button("Find a cheaper swap") { store.show(.savings) }.buttonStyle(.chef(.soft))
          }
          if !list.shoppingListItems.isEmpty {
            HStack {
              Button {
                hideChecked.toggle()
              } label: {
                Label("Hide checked", systemImage: hideChecked ? "checkmark.square.fill" : "square")
              }
              .font(.subheadline.weight(.medium))
              Spacer()
              Button {
                store.show(.extra)
              } label: {
                Label("Add extra", systemImage: "plus")
              }.font(.subheadline.bold())
            }
          }
          let items = list.shoppingListItems.filter { !hideChecked || !$0.checked }
          if items.isEmpty {
            ContentUnavailableView {
              Label(
                list.shoppingListItems.isEmpty ? "All stocked up" : "All items checked",
                systemImage: "basket.fill")
            } description: {
              Text(
                list.shoppingListItems.isEmpty
                  ? "Your pantry covers the plan."
                  : "Review what you bought to add it to the pantry.")
            }
            if list.shoppingListItems.isEmpty {
              Button("Add an extra item") { store.show(.extra) }.buttonStyle(.chef(.soft))
            }
          }
          ForEach(Array(Set(items.map(\.section))).sorted(), id: \.self) { aisle in
            VStack(alignment: .leading, spacing: 13) {
              Text(aisle).chefTitle()
              ForEach(items.filter { $0.section == aisle }, id: \.key) { item in
                Divider()
                row(item, p)
              }
            }.panel()
          }
          if !list.alreadyHaveItems.isEmpty {
            DisclosureGroup("Already in your pantry") {
              ForEach(list.alreadyHaveItems, id: \.key) { item in
                LabeledContent(item.name.label, value: item.measure).font(.subheadline).padding(
                  .top, 8)
              }
            }.panel()
          }
          if let history = p.purchases, !history.isEmpty {
            DisclosureGroup("Purchase history") {
              ForEach(Array(history.reversed())) { receipt in
                VStack(alignment: .leading, spacing: 5) {
                  Text(KitchenFormat.date(receipt.recordedAt)).font(.subheadline.bold())
                  Button {
                    correcting = receipt
                  } label: {
                    Label(
                      receipt.totalCents.map { "Edit total " + KitchenFormat.price($0) }
                        ?? "Add total", systemImage: "pencil")
                  }.font(.subheadline.bold())
                  Text(receipt.items.map { $0.measure() + " " + $0.name }.joined(separator: ", "))
                    .hint()
                }.frame(maxWidth: .infinity, alignment: .leading).padding(.top, 9)
              }
            }.panel()
          }
          compare(list, p)
        }
      } else {
        ContentUnavailableView {
          Label("Start with a meal", systemImage: "basket")
        } description: {
          Text("Plan dinners to combine ingredients and subtract what you have.")
        } actions: {
          Button("Plan dinners") { store.show(.newPlan(nil, nil)) }.buttonStyle(
            .chef(.pine, compact: true))
        }
      }
      NavigationRow(icon: "carrot", title: "My pantry", detail: "Check what you have on hand") {
        store.show(.pantry)
      }.panel(14, tint: .sage)
    }.task(id: store.tab) {
      guard store.tab == .shopping && store.connected else { return }
      while !Task.isCancelled {
        do { try await Task.sleep(for: .seconds(8)) } catch { return }
        if store.sheet == nil && !buying && correcting == nil { await store.refreshQuietly() }
      }
    }.sheet(item: $correcting) { receipt in
      if let p = k.plan { ReceiptCorrection(plan: p, receipt: receipt) }
    }.sheet(isPresented: $buying) {
      if let plan = k.plan, let list = k.list {
        PurchaseReview(plan: plan, items: list.checked, revision: k.pantryRevision)
      }
    }
  }
  private func plainList(_ list: GroceryList, _ plan: Plan) -> String {
    "myChef shopping list, " + KitchenFormat.date(plan.startDate) + "\n"
      + list.shoppingListItems.map { ($0.checked ? "[x] " : "[ ] ") + $0.measure + " " + $0.name }
      .joined(separator: "\n")
  }
  @ViewBuilder func summary(_ list: GroceryList, _ p: Plan) -> some View {
    VStack(alignment: .leading, spacing: 12) {
      if let quote = list.estimate {
        if p.purchases?.isEmpty == false { Text("Still to buy (est.)").font(.footnote.bold()) }
        HStack(alignment: .firstTextBaseline) {
          Text(quote.price).font(.titleFace(.largeTitle))
          Spacer()
          Text(quote.store ?? "Example prices").font(.subheadline.weight(.semibold))
        }
        if let packages = quote.packageTotal, quote.recorded > 0 {
          Text(KitchenFormat.price(packages) + " for whole packages").font(.subheadline.bold())
        }
        if let s = list.spending, p.purchases?.isEmpty == false {
          Text(
            "Spent " + KitchenFormat.price(s.spentCents) + " · Projected "
              + KitchenFormat.price(s.projectedCents) + (s.partial ? " (partial)" : "")
          ).font(.subheadline.bold())
          if s.missingTotals > 0 {
            Text("Add missing totals in Purchase history to include them.").font(.footnote)
          }
        }
        if let target = p.budgetCents {
          let projection = list.spending?.projectedCents ?? quote.cents
          let note = list.spending?.partial == true ? " · Over by at least " : " · Over by "
          Text(
            "Target " + KitchenFormat.price(target)
              + (projection > target ? note + KitchenFormat.price(projection - target) : "")
          ).font(.subheadline.bold())
        }
        Text(
          "\(quote.examples) example prices, \(quote.recorded) recorded, \(quote.unpriced) missing. Full packages may cost more."
        ).font(.footnote).foregroundStyle(.white.opacity(0.88))
        if quote.unavailable > 0 {
          Text("\(quote.unavailable) marked unavailable").foregroundStyle(Color.honey).font(
            .subheadline.bold())
        }
      }
      Text("\(list.checked.count) of \(list.shoppingListItems.count) checked").font(
        .subheadline.weight(.semibold))
      ProgressView(
        value: Double(list.checked.count), total: Double(max(1, list.shoppingListItems.count))
      ).tint(.honey)
      Button("Review purchases") { buying = true }.buttonStyle(.chef(.gold)).disabled(
        list.checked.isEmpty || store.busy)
    }.foregroundStyle(.white).panel(18, tint: .forest)
  }
  @ViewBuilder func row(_ item: Grocery, _ p: Plan) -> some View {
    HStack(spacing: 9) {
      Button {
        store.change(
          p.path + "/shopping-list",
          ["version": p.version, "key": item.key, "checked": !item.checked], method: "PATCH")
      } label: {
        HStack(spacing: 10) {
          Image(systemName: item.checked ? "checkmark.circle.fill" : "circle").font(.title2)
            .foregroundStyle(Color.pine)
          VStack(alignment: .leading, spacing: 4) {
            Text(item.name.label).font(.body.weight(.medium)).strikethrough(item.checked)
            Text(item.sources?.joined(separator: ", ") ?? "").hint()
          }
          Spacer()
          VStack(alignment: .trailing, spacing: 4) {
            Text(item.measure).font(.subheadline.bold())
            Text(
              item.unavailable == true
                ? "Unavailable"
                : KitchenFormat.price(item.cents) + (item.source == "example" ? " est." : "")
            ).hint()
            if let count = item.packages { Text("\(count) pack" + (count == 1 ? "" : "s")).hint() }
          }
        }.multilineTextAlignment(.leading).frame(minHeight: 44).contentShape(Rectangle())
      }.buttonStyle(.plain).disabled(store.busy).accessibilityLabel(
        (item.checked ? "Uncheck " : "Check ") + item.name + ", " + item.measure)
      if item.manual == true, let id = item.id {
        Button(role: .destructive) {
          store.change("/shopping-list/manual/" + id, method: "DELETE", notice: "Extra removed.")
        } label: {
          Image(systemName: "trash").frame(width: 33, height: 44)
        }.accessibilityLabel("Remove extra " + item.name)
      }
    }
  }
  private func changePrices(_ plan: Plan, _ storeName: String?) {
    let value: Any = storeName as Any? ?? NSNull()
    store.change(
      plan.path, ["action": "store", "version": plan.version, "store": value], method: "PATCH",
      notice: "Updated prices. Your dinners and checkmarks stayed the same.")
  }
  @ViewBuilder func compare(_ list: GroceryList, _ p: Plan) -> some View {
    VStack(alignment: .leading, spacing: 12) {
      Text("Compare stores").chefTitle()
      if p.store != nil {
        Button("Use example prices") { changePrices(p, nil) }.font(.callout.bold()).disabled(
          store.busy)
      }
      if list.comparisons.isEmpty {
        Text("Record prices you see to compare stores using this shopping list.").hint()
      }
      ForEach(list.comparisons, id: \.store) { quote in
        HStack {
          Text(quote.store ?? "").bold()
          Spacer()
          Text(quote.price).bold()
        }
        Text("\(quote.recorded) recorded, \(quote.examples) example, \(quote.unpriced) missing")
          .hint()
        if let full = quote.packageTotal {
          Text(KitchenFormat.price(full) + " for whole packages").hint()
        }
        if quote.unavailable > 0 { Text("\(quote.unavailable) unavailable").hint() }
        if quote.store == p.store {
          Text("Using these prices").hint()
        } else if let name = quote.store {
          Button("Use " + name + " prices") { changePrices(p, name) }.font(.callout.bold())
            .disabled(store.busy)
        }
      }
      HStack {
        Button("Price book") { store.show(.prices) }.buttonStyle(.chef(.soft))
        Button("Stores") { store.show(.stores) }.buttonStyle(.chef(.soft))
      }
    }.panel()
  }
}

struct ReceiptAmount: View {
  @Binding var total: String
  var body: some View {
    Section {
      TextField("Receipt total ($)", text: $total).keyboardType(.decimalPad)
    } header: {
      Text("Receipt total ($)")
    } footer: {
      Text("Include the full cost of the items you selected. Leave blank if unknown.")
    }
  }

  static func cents(_ value: String) throws -> Any {
    let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty { return NSNull() }
    guard let dollars = KitchenFormat.decimal(trimmed), dollars >= 0, dollars <= 10000,
      abs((dollars * 100).rounded() - dollars * 100) < 0.0000001
    else { throw KitchenError("Enter a total from $0 to $10,000 with up to two decimal places.") }
    return Int((dollars * 100).rounded())
  }
}

struct ReceiptCorrection: View {
  @Environment(KitchenStore.self) var store
  @Environment(\.dismiss) var dismiss
  let plan: Plan, receipt: Receipt
  @State private var total: String
  @State private var issue: String?
  @State private var saving = false
  init(plan: Plan, receipt: Receipt) {
    self.plan = plan
    self.receipt = receipt
    _total = State(
      initialValue: receipt.totalCents.map { String(format: "%.2f", Double($0) / 100) } ?? "")
  }
  var body: some View {
    NavigationStack {
      Form {
        Section(KitchenFormat.date(receipt.recordedAt)) {
          ForEach(receipt.items.indices, id: \.self) { n in
            let item = receipt.items[n]
            Text(item.measure() + " " + item.name)
          }
        }
        ReceiptAmount(total: $total)
        if let issue { Text(issue).foregroundStyle(.red) }
        Button("Save total") {
          saving = true
          Task {
            defer { saving = false }
            do {
              let fields: [String: Any] = [
                "action": "receipt", "version": plan.version, "receipt_id": receipt.id,
                "total_cents": try ReceiptAmount.cents(total),
              ]
              try await store.write(plan.path, method: "PATCH", fields: fields)
              try await store.refresh()
              dismiss()
              store.notify("Receipt updated.")
            } catch { issue = error.localizedDescription }
          }
        }.buttonStyle(.chef())
      }.chefForm().navigationTitle("Edit receipt").disabled(saving)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel") { dismiss() }.disabled(saving)
          }
        }.interactiveDismissDisabled(saving)
    }
  }
}

struct PurchaseReview: View {
  @Environment(KitchenStore.self) var store
  @Environment(\.dismiss) var dismiss
  let plan: Plan, items: [Grocery], revision: String
  @State private var quantities: [String: String]
  @State private var omitted = Set<String>()
  @State private var total = ""
  @State private var operation = UUID().uuidString.lowercased()
  @State private var error: String?
  @State private var saving = false
  init(plan: Plan, items: [Grocery], revision: String) {
    self.plan = plan
    self.items = items
    self.revision = revision
    _quantities = State(
      initialValue: Dictionary(
        uniqueKeysWithValues: items.map { ($0.key, KitchenFormat.number($0.quantity)) }))
  }
  var body: some View {
    NavigationStack {
      Form {
        Section {
          ForEach(items, id: \.key) { item in
            VStack(alignment: .leading, spacing: 9) {
              Toggle(
                item.name.label + (item.manual == true ? " (extra)" : ""),
                isOn: Binding(
                  get: { !omitted.contains(item.key) },
                  set: { include in
                    if include { omitted.remove(item.key) } else { omitted.insert(item.key) }
                  }))
              HStack {
                Text("Bought").foregroundStyle(Color.muted)
                TextField(
                  "Amount",
                  text: Binding(
                    get: { quantities[item.key] ?? "" }, set: { quantities[item.key] = $0 })
                ).multilineTextAlignment(.trailing).keyboardType(.decimalPad)
                  .accessibilityLabel("Bought " + item.name)
                Text(item.unit == "count" ? "each" : item.unit)
              }.disabled(omitted.contains(item.key))
            }
          }
        } header: {
          Text("Check the amounts you actually bought")
        }
        ReceiptAmount(total: $total)
        if let error { Text(error).foregroundStyle(.red) }
        Button("Add to pantry") { save() }.buttonStyle(.chef()).disabled(
          omitted.count == items.count || saving)
      }.chefForm().navigationTitle("Review purchases")
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel") { dismiss() }.disabled(saving)
          }
        }
        .interactiveDismissDisabled(saving)
    }
  }
  private func save() {
    saving = true
    error = nil
    Task {
      defer { saving = false }
      do {
        let purchases = try items.filter { !omitted.contains($0.key) }.map {
          item -> [String: Any] in
          guard let value = KitchenFormat.decimal(quantities[item.key] ?? ""), value >= 0.001,
            value <= 100000
          else { throw KitchenError("Enter the quantity you bought for " + item.name + ".") }
          return ["key": item.key, "quantity": value]
        }
        try await store.write(
          plan.path + "/purchases",
          fields: [
            "items": purchases, "version": plan.version, "pantry_revision": revision,
            "operation_id": operation, "total_cents": try ReceiptAmount.cents(total),
          ])
        try await store.refresh()
        dismiss()
        store.notify("Added purchases to your pantry.")
      } catch let issue as KitchenError where issue.status == 409 {
        try? await store.refresh()
        error = "Your list changed. Close this review and check the latest quantities."
      } catch { self.error = error.localizedDescription }
    }
  }
}
struct PantryScreen: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  @State private var query = ""
  var body: some View {
    ChefScroll {
      Button {
        store.show(.stock(nil))
      } label: {
        Label("Add ingredient", systemImage: "plus")
      }.buttonStyle(.chef())
      Button {
        store.show(.stockList)
      } label: {
        Label("Add several", systemImage: "list.bullet")
      }.buttonStyle(.chef(.soft))
      TextField("Search pantry", text: $query).fieldBox()
      let items = k.pantry.filter {
        query.isEmpty || $0.name.localizedCaseInsensitiveContains(query)
      }.sorted { a, b in
        if (a.useFirst == true) != (b.useFirst == true) { return a.useFirst == true }
        return a.name < b.name
      }
      if items.isEmpty {
        ContentUnavailableView {
          Label("No matching ingredients", systemImage: "carrot")
        } description: {
          Text("Add a measured amount to subtract it from your list.")
        }
      } else {
        VStack(spacing: 11) {
          ForEach(items) { item in
            NavigationRow(
              icon: "carrot", title: item.name.label,
              detail: (item.quantity.map { KitchenFormat.measure($0, item.unit) } ?? "Add an amount")
                + (item.useFirst == true ? " / Use first" : "")
            ) { store.show(.stock(item.id)) }
            if item.id != items.last?.id { Divider() }
          }
        }.panel()
        Text("Cook with what you have").chefTitle()
        ForEach(
          store.myRecipes.filter { $0.dinner && ($0.pantryPercent ?? 0) > 0 }.sorted {
            let a = $0.priority?.count ?? 0
            let b = $1.priority?.count ?? 0
            return a != b ? a > b : ($0.pantryPercent ?? 0) > ($1.pantryPercent ?? 0)
          }.prefix(3)
        ) { r in
          let names = r.priority ?? []
          DishRow(
            dish: r,
            detail: names.isEmpty
              ? "\(r.pantryPercent ?? 0)% ingredient coverage"
              : "Uses " + names.joined(separator: ", ")
          ).panel(12)
        }
      }
      Button("Build a bowl") { store.show(.studio(nil)) }.buttonStyle(.chef(.soft))
    }.navigationTitle("My pantry")
  }
}
struct IngredientFields: View {
  @Environment(KitchenStore.self) var store
  @Binding var name: String
  @Binding var quantity: String
  @Binding var unit: String
  var immutable = false
  var ingredients: [Ingredient] { (store.catalog?.recipes ?? []).flatMap(\.ingredients) }
  var body: some View {
    TextField("Ingredient", text: $name).textInputAutocapitalization(.never).disabled(immutable)
      .onChange(of: name) { _, value in
        if !immutable, let i = ingredients.first(where: { $0.name == value.trimmed.lowercased() }) {
          unit = i.unit
        }
      }
    if !immutable && !name.trimmed.isEmpty {
      let names = Set(ingredients.map(\.name)).filter {
        $0.localizedCaseInsensitiveContains(name.trimmed) && $0 != name.trimmed.lowercased()
      }.sorted().prefix(5)
      if !names.isEmpty {
        Flow {
          ForEach(Array(names), id: \.self) { item in
            Button {
              name = item
            } label: {
              Chip(title: item.label)
            }.buttonStyle(.plain)
          }
        }
      }
    }
    LabeledContent("Quantity") {
      TextField("Amount", text: $quantity).multilineTextAlignment(.trailing).keyboardType(
        .decimalPad)
    }
    Picker("Unit", selection: $unit) {
      ForEach(store.catalog?.units ?? ["count"], id: \.self) {
        Text($0 == "count" ? "each" : $0).tag($0)
      }
    }
  }
}
struct StockForm: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen, stock: Stock?, extra: Bool
  @State private var name: String
  @State private var quantity: String
  @State private var unit: String
  @State private var confirming = false
  @State private var first: Bool
  init(k: Kitchen, stock: Stock?, extra: Bool) {
    self.k = k
    self.stock = stock
    self.extra = extra
    _first = State(initialValue: stock?.useFirst == true)
    _name = State(initialValue: stock?.name ?? "")
    _quantity = State(initialValue: stock?.quantity.map(KitchenFormat.number) ?? "1")
    _unit = State(initialValue: stock?.unit ?? "count")
  }
  var body: some View {
    Form {
      Section {
        if let stock, stock.quantity != nil {
          LabeledContent(stock.name.label + " (" + stock.unit + ")") {
            TextField("Remaining", text: $quantity).multilineTextAlignment(.trailing).keyboardType(
              .decimalPad)
          }
        } else {
          IngredientFields(name: $name, quantity: $quantity, unit: $unit, immutable: stock != nil)
        }
      } footer: {
        Text(
          extra
            ? "Extras appear on every list until you buy or remove them."
            : "Use the recipe unit when possible. Weight and volume stay separate.")
      }
      if !extra { Toggle("Use first when planning", isOn: $first) }
      Button(stock == nil ? "Add item" : "Save amount") { save() }.buttonStyle(.chef()).disabled(
        store.busy || name.trimmed.isEmpty)
      if let stock {
        Button("Remove item", role: .destructive) { confirming = true }.confirmationDialog(
          "Remove " + stock.name + "?", isPresented: $confirming, titleVisibility: .visible
        ) {
          Button("Remove", role: .destructive) { save(remove: true) }
        }
      }
    }.chefForm().navigationTitle(
      extra ? "Shopping extra" : stock == nil ? "Add to pantry" : "Edit pantry")
  }
  private func save(remove: Bool = false) {
    guard let n = KitchenFormat.decimal(remove ? "0" : quantity), n >= 0 else {
      store.failure = "Enter a valid amount."
      return
    }
    let path = extra ? "/shopping-list/manual" : stock.map { "/pantry/" + $0.id } ?? "/pantry"
    store.change(
      path,
      [
        "name": name, "quantity": n, "unit": unit, "pantry_revision": k.pantryRevision,
        "use_first": first,
      ],
      method: stock == nil ? "POST" : "PATCH",
      notice: extra ? "Added to your list." : "Pantry updated."
    ) { store.back() }
  }
}
struct PricesScreen: View {
  @Environment(KitchenStore.self) var store
  let k: Kitchen
  @State private var market = ""
  @State private var name = ""
  @State private var quantity = "1"
  @State private var unit = "count"
  @State private var cost = ""
  @State private var available = true
  var body: some View {
    Form {
      Section {
        TextField("Store name", text: $market)
        IngredientFields(name: $name, quantity: $quantity, unit: $unit)
        Toggle("In stock", isOn: $available)
        if available { TextField("Package price ($)", text: $cost).keyboardType(.decimalPad) }
        Button("Save observation") { save() }.disabled(
          store.busy || name.trimmed.isEmpty || market.trimmed.isEmpty)
      } footer: {
        Text(
          "Prices are your observations in USD. An updated package price replaces the previous one at this store for compatible units."
        )
      }
      if !k.prices.isEmpty {
        Section("Your prices") {
          ForEach(k.prices) { p in
            Button {
              market = p.store
              name = p.name
              quantity = KitchenFormat.number(p.quantity)
              unit = p.unit
              cost = p.cents.map { KitchenFormat.number(Double($0) / 100) } ?? ""
              available = p.stock == "available"
            } label: {
              VStack(alignment: .leading) {
                Text(p.name.label + " · " + p.store)
                Text(
                  KitchenFormat.measure(p.quantity, p.unit) + " · "
                    + (p.stock == "available" ? KitchenFormat.price(p.cents) : "Unavailable")
                    + " · " + KitchenFormat.date(p.recordedAt)
                ).hint()
              }
            }.swipeActions {
              Button("Remove", role: .destructive) {
                store.change("/price-book/" + p.id, method: "DELETE")
              }
            }
          }
        }
      }
    }.chefForm().navigationTitle("Price book")
  }
  private func save() {
    guard let amount = KitchenFormat.decimal(quantity) else {
      store.failure = "Enter a package size."
      return
    }
    var fields: [String: Any] = [
      "name": name, "quantity": amount, "unit": unit,
      "stock": available ? "available" : "unavailable", "store": market,
    ]
    if available {
      guard let price = KitchenFormat.decimal(cost), price > 0, price <= 10000 else {
        store.failure = "Enter a valid package price."
        return
      }
      fields["cents"] = Int((price * 100).rounded())
    }
    store.change("/price-book", fields, notice: "Price recorded.") {
      name = ""
      cost = ""
      quantity = "1"
    }
  }
}

struct StoresScreen: View {
  let k: Kitchen
  @State private var query = ""
  @State private var places: [MKMapItem] = []
  @State private var searching = false
  @State private var error = ""
  var body: some View {
    ChefScroll {
      Text("Shop nearby").pageTitle()
      Text(
        "Search by city, campus or ZIP code with Apple Maps. No location permission is required. Store prices come from your price book."
      ).hint()
      TextField("Campus, city or ZIP code", text: $query).fieldBox()
      Button {
        search()
      } label: {
        Label("Search Apple Maps", systemImage: "magnifyingglass")
      }.buttonStyle(.chef()).disabled(query.trimmed.isEmpty || searching)
      if searching { ProgressView() }
      if !error.isEmpty { Callout(text: error) }
      ForEach(Array(places.enumerated()), id: \.offset) { _, item in
        NavigationRow(
          icon: "storefront", title: item.name ?? "Grocery store", detail: item.placemark.title
        ) {
          item.openInMaps()
        }.panel()
      }
    }.navigationTitle("Find groceries")
  }
  private func search() {
    let request = MKLocalSearch.Request()
    request.naturalLanguageQuery = "Grocery stores in " + query.trimmed
    request.resultTypes = .pointOfInterest
    let search = MKLocalSearch(request: request)
    searching = true
    error = ""
    places = []
    Task {
      defer { searching = false }
      do {
        places = try await search.start().mapItems
        if places.isEmpty { error = "No results. Try a nearby town." }
      } catch {
        self.error =
          "Could not find stores here. Check your connection or try a different location."
      }
    }
  }
}

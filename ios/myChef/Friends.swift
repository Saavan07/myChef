import SwiftUI

struct FriendsScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  @State private var username = ""
  @State private var filter = 0
  private var visible: [Shared] {
    k.circle.items.filter {
      filter == 0 || (filter == 1 && !$0.sent) || (filter == 2 && $0.sent)
        || (filter == 3 && $0.kind == "shopping")
    }
  }
  var body: some View {
    ChefScroll {
      NavigationRow(
        icon: "tray.and.arrow.down", title: "Open a code",
        detail: "Paste a recipe or plan, then check your ingredients."
      ) { store.show(.portable(nil)) }.panel(tint: .sage)
      if !store.isMember {
        ContentUnavailableView {
          Label("Cook with friends", systemImage: "person.2")
        } description: {
          Text(
            store.connectedAvailable
              ? "Sign in to a connected kitchen. Exchange your favorite meals, send a plan or shop from the same list. Your device kitchen stays private."
              : "Find a code on any recipe or plan and send it with the share sheet. You can also share a shopping list. Live lists and replies need a connected kitchen."
          )
        }
        if store.connectedAvailable {
          Button("Kitchen settings") { store.show(.account) }.buttonStyle(.chef())
        } else {
          Button("Find a recipe") { store.go(.recipes) }.buttonStyle(.chef())
        }
      } else {
        VStack(alignment: .leading, spacing: 12) {
          Text("Invite a cook").chefTitle()
          Text("You're signed in as " + k.username + ". Sharing starts after both people agree.")
            .hint()
          TextField("Friend's exact username", text: $username).autocorrectionDisabled()
            .textInputAutocapitalization(.never).fieldBox()
          Button("Send request") {
            store.change(
              "/circle/people", ["username": username.trimmed, "action": "invite"],
              notice: "Friend request sent."
            ) { username = "" }
          }.buttonStyle(.chef()).disabled(username.trimmed.isEmpty || store.busy)
          ForEach(k.circle.people) { person in
            Divider()
            FriendRow(person: person)
          }
        }.panel()
        HStack {
          Text("Shared with friends").chefTitle()
          Spacer()
          Button {
            store.run { try await store.refresh() }
          } label: {
            Image(systemName: "arrow.clockwise").frame(width: 44, height: 44)
          }.accessibilityLabel("Refresh friends")
        }
        Picker("Show", selection: $filter) {
          Text("All").tag(0)
          Text("Received").tag(1)
          Text("Sent").tag(2)
          Text("Lists").tag(3)
        }.pickerStyle(.segmented)
        if visible.isEmpty {
          Text("Share from a recipe, your planner, shopping list or cooking journal.").hint()
        }
        LazyVStack(spacing: 16) {
          ForEach(visible) { item in SharedCard(item: item, k: k) }
        }
      }
    }.navigationTitle("Friends").refreshable { await store.refreshQuietly() }.task {
      await store.refreshQuietly()
    }
  }
}
struct FriendRow: View {
  @Environment(KitchenStore.self) private var store
  let person: Friend
  @State private var action = ""
  @State private var confirming = false
  @State private var reporting = false
  @State private var reason = ""
  var label: String {
    switch person.state {
    case "blocked": "Blocked"
    case "pending": person.sent ? "Request sent" : "Wants to connect"
    default: "Friend"
    }
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack {
        VStack(alignment: .leading) {
          Text(person.username).bold()
          Text(label).hint()
        }
        Spacer()
        if person.state == "pending" && !person.sent {
          Button("Accept") { perform("accept") }.buttonStyle(.chef(.soft, compact: true))
        }
        Menu {
          Button(
            person.state == "blocked"
              ? "Unblock" : person.state == "pending" ? "Dismiss request" : "Remove friend",
            role: .destructive
          ) {
            action = "remove"
            confirming = true
          }
          if person.state != "blocked" {
            Button("Block", role: .destructive) {
              action = "block"
              confirming = true
            }
            Button("Report & block", role: .destructive) { reporting = true }
          }
        } label: {
          Image(systemName: "ellipsis.circle").font(.title3).frame(width: 44, height: 44)
        }.accessibilityLabel("Manage " + person.username)
      }
      if reporting {
        TextField("What happened?", text: $reason, axis: .vertical).lineLimit(2...6).fieldBox()
        Button("Report & block", role: .destructive) {
          action = "report"
          confirming = true
        }.disabled(reason.trimmed.isEmpty || reason.count > 400)
        Button("Cancel") {
          reporting = false
          reason = ""
        }
      }
    }.disabled(store.busy)
      .confirmationDialog(
        "Update connection with " + person.username + "?", isPresented: $confirming,
        titleVisibility: .visible
      ) {
        Button("Confirm", role: .destructive) { perform(action) }
      } message: {
        Text(
          person.state == "blocked"
            ? "They will be able to send you a new request."
            : (action == "report" ? "Your reason will be sent to the server. " : "")
              + "Shared items and replies between you will be deleted for both people. Saved copies can remain."
        )
      }
  }
  func perform(_ name: String) {
    store.change(
      "/circle/people", ["username": person.username, "action": name, "reason": reason.trimmed],
      notice: "Connection updated."
    ) {
      reporting = false
      reason = ""
    }
  }
}
struct SharedCard: View {
  @Environment(KitchenStore.self) private var store
  let item: Shared
  let k: Kitchen
  @State private var start = Date()
  @State private var servings = 2
  @State private var reply = ""
  @State private var deleting = false
  private var label: String {
    ["shopping": "Shopping list", "plan": "Meal plan", "recipe": "Recipe", "photo": "Cooked meal"][
      item.kind] ?? "Shared item"
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack {
        VStack(alignment: .leading, spacing: 5) {
          Text((item.sent ? "To " + item.recipient : "From " + item.sender)).font(.headline)
          Text(label + " · " + KitchenFormat.date(item.createdAt)).hint()
        }
        Spacer()
        Button(role: .destructive) {
          deleting = true
        } label: {
          Image(systemName: "trash").frame(width: 44, height: 44)
        }.accessibilityLabel("Remove share")
      }
      if let revision = item.body.photo {
        PhotoView(path: item.path + "/photo", revision: revision)
      }
      if !item.body.message.isEmpty { Text(item.body.message) }
      if let id = item.body.recipeId, let dish = k.recipe(id) {
        DishRow(dish: dish)
        if dish.matchesDiet == false {
          Callout(text: "This recipe conflicts with your dietary settings.")
          if !item.sent && dish.mealType == "dinner" {
            Button("Find a version that fits") { store.show(.portable("MC1/R/" + dish.id)) }
              .buttonStyle(.chef(.soft))
          }
        } else if !item.sent {
          Button(k.favorites.contains(id) ? "Recipe saved" : "Save recipe") {
            store.change(item.path + "/save", notice: "Recipe saved.")
          }.buttonStyle(.chef(.soft)).disabled(k.favorites.contains(id))
          if dish.dinner {
            Button("Add to my plan") { store.show(.schedule(dish, nil)) }.buttonStyle(.chef())
          }
        }
      }
      if let plan = item.body.plan { planCopy(plan) }
      if item.kind == "shopping" {
        Button("Open shared list") { store.show(.sharedList(item.id)) }.buttonStyle(.chef())
      }
      Divider()
      ForEach(item.replies) { reply in
        Text("\(Text(reply.username).bold())  \(reply.body)")
      }
      HStack {
        TextField("Write a reply", text: $reply, axis: .vertical).lineLimit(1...4).fieldBox()
        Button {
          store.change(item.path + "/replies", ["message": reply.trimmed], notice: "Reply sent.") {
            reply = ""
          }
        } label: {
          Image(systemName: "arrow.up.circle.fill").font(.title).frame(width: 44, height: 44)
        }.accessibilityLabel("Send reply").disabled(reply.trimmed.isEmpty || reply.count > 400)
      }
    }.panel().disabled(store.busy)
      .confirmationDialog(
        "Remove this share and its replies for both people?", isPresented: $deleting,
        titleVisibility: .visible
      ) {
        Button("Remove share", role: .destructive) {
          store.change(item.path, method: "DELETE", notice: "Share removed.")
        }
      }
  }
  @ViewBuilder func planCopy(_ plan: SharePlan) -> some View {
    Text("\(plan.days) dinners for \(plan.servings)" + (plan.leftovers ? " with leftovers" : ""))
      .font(.headline)
    ForEach(Array(plan.recipeIds.enumerated()), id: \.offset) { _, id in
      if let r = k.recipe(id) { DishRow(dish: r) }
    }
    if !item.sent {
      if plan.recipeIds.contains(where: { k.recipe($0)?.dinner != true }) {
        Callout(
          text:
            "A dinner doesn't fit your current settings. Review alternatives before copying the plan."
        )
        Button("Review and adapt this plan") { store.show(.portable(plan.code)) }.buttonStyle(
          .chef(.soft))
      } else {
        DatePicker(
          "Start", selection: $start, in: Calendar.current.startOfDay(for: Date())...,
          displayedComponents: .date)
        Stepper("People  \(servings)", value: $servings, in: 1...8)
        Button("Copy plan") {
          store.run {
            let result: PlanCopy = try await store.request(
              item.path + "/save", method: "POST",
              fields: ["start_date": KitchenFormat.day(start), "servings": servings])
            try await store.refresh(result.planId)
            store.go(.planner)
            store.notify("Saved a copy with your own shopping list.")
          }
        }.buttonStyle(.chef())
      }
    }
  }
}

struct ShareScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  let target: ShareTarget
  @State private var name = ""
  @State private var tip = ""
  @State private var photo = false
  var body: some View {
    ChefScroll {
      if store.people.isEmpty {
        ContentUnavailableView(
          "Add a friend first", systemImage: "person.2",
          description: Text("Both people need to accept before sharing."))
        Button("Open friends") { store.show(.friends) }.buttonStyle(.chef())
      } else {
        Picker("Share with", selection: $name) {
          Text("Choose a friend").tag("")
          ForEach(store.people) { friend in Text(friend.username).tag(friend.username) }
        }.pickerStyle(.menu).panel()
        switch target {
        case .meal(let meal):
          Text(meal.recipeName).chefTitle()
          Callout(
            text:
              "Only the dish and what you add here will be shared. Your private notes stay in the journal."
          )
          if let revision = meal.photo {
            Toggle("Include my photo", isOn: $photo)
            if photo { PhotoView(path: "/history/" + meal.id + "/photo", revision: revision) }
          }
        case .recipe(let r):
          Text(r.name).chefTitle()
          Callout(
            text:
              "Send this recipe and your own tip. New custom recipes will also be saved to your kitchen."
          )
        case .plan:
          Callout(
            text:
              "Send a copy of the dinners and portions. Shopping data, progress and private notes stay in your kitchen."
          )
        case .shopping:
          Callout(
            text:
              "Your friend can view and check all the items on your list, including extras and future changes. Only you can record purchases."
          )
        }
        TextField("Message, change or tip (optional)", text: $tip, axis: .vertical).lineLimit(3...7)
          .fieldBox()
        Text("A recipient may save a copy. You can revoke the share from Friends.").hint()
        Button("Share with " + (name.isEmpty ? "a friend" : name), action: send).buttonStyle(
          .chef()
        ).disabled(store.busy || name.isEmpty || tip.count > 400)
      }
    }.navigationTitle("Share privately")
  }
  private func send() {
    store.run {
      var fields: [String: Any] = ["username": name, "message": tip.trimmed]
      switch target {
      case .meal(let meal):
        fields["kind"] = "photo"
        fields["entry_id"] = meal.id
        fields["photo"] = photo
      case .recipe(let r):
        if r.custom == true
          && !k.recipes.contains(where: { $0.id == r.id && $0.sharedOnly != true })
        {
          try await store.write("/studio/save", fields: ["recipe_id": r.id])
        }
        fields["kind"] = "recipe"
        fields["recipe_id"] = r.id
      case .plan, .shopping:
        guard let p = k.plan else { throw KitchenError("Choose a plan first.") }
        fields["kind"] = target == .plan ? "plan" : "shopping"
        fields["plan_id"] = p.id
        fields["version"] = p.version
      }
      try await store.write("/circle/shares", fields: fields)
      try await store.refresh()
      store.close()
      store.notify("Shared with " + name + ".")
    }
  }
}

struct SharedListScreen: View {
  @Environment(KitchenStore.self) private var store
  @Environment(\.scenePhase) private var scene
  let id: String
  @State private var list: SharedList?
  @State private var problem: String?
  @State private var revision = 0
  var path: String { "/circle/shares/" + id + "/list" }
  var body: some View {
    ChefScroll {
      Callout(
        text:
          "Checks sync while this list is open. Only the owner can change the list or record purchases."
      )
      if let problem {
        Text(problem)
        Button("Try again") { Task { await fetch() } }.buttonStyle(.chef(.soft))
      } else if let list {
        if list.items.isEmpty { Text("Nothing left to buy.").chefTitle() }
        ForEach(list.items, id: \.key) { item in
          Button {
            check(item, list)
          } label: {
            HStack {
              Image(systemName: item.checked ? "checkmark.circle.fill" : "circle").font(.title2)
              Text(item.name.label).strikethrough(item.checked)
              Spacer()
              Text(item.measure).font(.subheadline.weight(.medium))
            }.panel(14, tint: item.checked ? .sage : .surface)
          }.buttonStyle(.plain).disabled(store.busy).accessibilityValue(
            item.checked ? "Checked" : "Unchecked")
        }
      } else {
        ProgressView("Opening shared list")
      }
    }.navigationTitle("Shared shopping list")
      .refreshable { await fetch() }
      .task(id: scene) {
        guard scene == .active else { return }
        while !Task.isCancelled {
          await fetch()
          if problem != nil { return }
          do { try await Task.sleep(for: .seconds(5)) } catch { return }
        }
      }
      .onDisappear { Task { await store.refreshQuietly() } }
  }
  private func fetch() async {
    guard !store.busy else { return }
    revision += 1
    let ticket = revision
    do {
      let value: SharedList = try await store.request(path)
      if !Task.isCancelled && ticket == revision {
        list = value
        problem = nil
      }
    } catch is CancellationError {} catch {
      if !Task.isCancelled && ticket == revision {
        list = nil
        problem = error.localizedDescription
        await store.refreshQuietly()
      }
    }
  }
  private func check(_ item: Grocery, _ value: SharedList) {
    revision += 1
    store.run {
      do {
        list = try await store.request(
          path, method: "PATCH",
          fields: ["version": value.version, "key": item.key, "checked": !item.checked])
        try await store.refresh()
      } catch {
        list = nil
        problem = error.localizedDescription
        throw error
      }
    }
  }
}

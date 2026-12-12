import AVFoundation
import SwiftUI

struct CookScreen: View {
  @Environment(KitchenStore.self) private var store
  @Environment(\.scenePhase) private var scene
  let entry: Entry
  @State private var session: Cooking?
  @State private var problem: String?
  @State private var reviewing = false
  @State private var speech = CookingSpeech()
  @State private var readSteps = false
  @State private var response = ""
  @State private var command = ""
  @State private var minutes = "5"
  @State private var seconds = ""
  @State private var confirmUndo = false
  @State private var pendingAlert = false
  @State private var feedback = Feedback()
  @State private var quantities = [String: String]()
  @State private var alertTime: Int64?
  @State private var confirmTimer = false
  @State private var nextDuration: Int?
  @State private var readReplacement = false
  @State private var loadedPath: String?
  @FocusState private var focus: Bool
  var path: String { loadedPath ?? ((store.plan?.path ?? "") + "/cooking/" + entry.id) }
  var body: some View {
    Group {
      if let c = session {
        if !c.sourceFinished {
          ContentUnavailableView(
            "Cook the first dinner", systemImage: "fork.knife",
            description: Text("Record the original meal before serving the portion saved from it."))
        } else if reviewing {
          review(c)
        } else if let meal = c.completion {
          completed(c, meal)
        } else {
          guide(c)
        }
      } else if let problem {
        ContentUnavailableView {
          Label("Cooking paused", systemImage: "exclamationmark.circle")
        } description: {
          Text(problem)
        } actions: {
          Button("Reload dinner") { Task { await load() } }
          Button("See my plan") { store.go(.planner) }
        }
      } else {
        ProgressView("Gathering ingredients")
      }
    }.navigationTitle(reviewing ? "Review dinner" : "Cook along")
      .navigationBarTitleDisplayMode(.inline)
      .task { if session == nil { await load() } }
      .onDisappear { speech.stop() }
      .onChange(of: scene) { _, phase in
        if phase == .background { speech.stop() }
        if phase == .active, store.connected, !reviewing, !store.busy { Task { await load() } }
      }
      .onReceive(NotificationCenter.default.publisher(for: AVAudioSession.interruptionNotification))
    { _ in speech.stop() }
      .task(id: session?.progress.timerEndsAt) {
        guard let stamp = session?.progress.timerEndsAt, let end = session?.progress.deadline else {
          return
        }
        if end.timeIntervalSinceNow > 0 {
          do { try await Task.sleep(for: .seconds(end.timeIntervalSinceNow)) } catch { return }
        }
        guard !Task.isCancelled, session?.progress.timerEndsAt == stamp, alertTime != stamp else {
          return
        }
        alertTime = stamp
        pendingAlert = false
        if scene == .active {
          UINotificationFeedbackGenerator().notificationOccurred(.success)
          response = "Time's up. Check your food."
          if readSteps { speech.read(response) }
        }
      }
      .confirmationDialog(
        "Replace the current timer?", isPresented: $confirmTimer, titleVisibility: .visible
      ) {
        Button("Replace timer") {
          if let c = session, let nextDuration {
            start(c, nextDuration, replace: true, aloud: readReplacement)
          }
        }
      }
  }
  private func load() async {
    if loadedPath == nil { loadedPath = (store.plan?.path ?? "") + "/cooking/" + entry.id }
    problem = nil
    do {
      let data: Cooking = try await store.request(path)
      guard !Task.isCancelled else { return }
      session = data
      feedback = data.completion?.feedback ?? Feedback()
      pendingAlert = await CookingAlert.pending(entry.id)
    } catch is CancellationError {} catch {
      session = nil
      problem = error.localizedDescription
      if (error as? KitchenError)?.status == 401 { await store.present(error) }
    }
  }
  private func update(_ changes: @escaping () async throws -> Void) {
    store.run {
      do { try await changes() } catch {
        if (error as? KitchenError)?.status == 409 {
          reviewing = false
          await load()
        }
        throw error
      }
    }
  }
  private func advance(
    _ c: Cooking, step: Int, end: Date?, held: Int? = nil, read: Bool = false,
    announce: Bool = false
  ) {
    speech.stop()
    let when = end.map { Int64(($0.timeIntervalSince1970 * 1000).rounded()) }
    let fields: [String: Any] = [
      "revision": c.progress.revision ?? 0, "step": step, "completed": false,
      "timer_ends_at": when as Any? ?? NSNull(), "timer_paused_seconds": held as Any? ?? NSNull(),
      "version": c.version,
    ]
    update {
      let next: Cooking = try await store.request(path, method: "PATCH", fields: fields)
      session = next
      if next.progress.timerEndsAt != c.progress.timerEndsAt {
        CookingAlert.cancel(entry.id)
        pendingAlert = false
      }
      if read, let instruction = next.currentStep?.instruction { speech.read(instruction) }
      if next.progress.timerEndsAt != c.progress.timerEndsAt
        || next.progress.timerPausedSeconds != c.progress.timerPausedSeconds
      {
        if let held = next.progress.timerPausedSeconds {
          response = "Timer paused with " + KitchenFormat.durationLabel(held) + " left."
        } else if let end = next.progress.deadline {
          let seconds = max(0, Int(end.timeIntervalSinceNow.rounded(.up)))
          response =
            seconds > 0
            ? "Timer set for " + KitchenFormat.durationLabel(seconds) + "."
            : "Time's up. Check your food."
        } else {
          response = "Timer cleared."
        }
        if (announce || readSteps) && scene == .active { speech.read(response) }
      }
      try await store.refresh()
    }
  }
  private func move(_ c: Cooking, _ step: Int, aloud: Bool = false) {
    response = ""
    speech.stop()
    advance(
      c, step: step, end: c.progress.deadline, held: c.progress.timerPausedSeconds,
      read: aloud || readSteps)
  }
  private func start(_ c: Cooking, _ duration: Int, replace: Bool = false, aloud: Bool = false) {
    guard duration > 0 && duration <= 86400 else {
      store.failure = "Choose a time between one second and 24 hours."
      return
    }
    if !replace,
      c.progress.timerPausedSeconds != nil || (c.progress.deadline?.timeIntervalSinceNow ?? 0) > 0
    {
      nextDuration = duration
      readReplacement = aloud
      confirmTimer = true
      return
    }
    advance(
      c, step: c.progress.step, end: Date.now.addingTimeInterval(Double(duration)), announce: aloud)
  }
  private func ask(_ c: Cooking, _ value: String, aloud: Bool = false) {
    guard !store.busy, !value.trimmed.isEmpty else { return }
    command = ""
    focus = false
    speech.stop()
    Task {
      do {
        let action = try await store.command(value, session: c)
        guard !Task.isCancelled, !reviewing, scene == .active, session?.progress == c.progress
        else { return }
        switch action.kind {
        case "timer":
          response = ""
          if let duration = action.seconds {
            start(c, duration, aloud: aloud)
          } else {
            advance(c, step: c.progress.step, end: nil, announce: aloud)
          }
        case "pause":
          if let remaining = action.seconds {
            advance(c, step: c.progress.step, end: nil, held: remaining, announce: aloud)
          }
        case "resume":
          if let remaining = action.seconds { start(c, remaining, replace: true, aloud: aloud) }
        case "extend":
          if let more = action.seconds {
            if let held = c.progress.timerPausedSeconds {
              advance(c, step: c.progress.step, end: nil, held: held + more, announce: aloud)
            } else if let until = c.progress.deadline {
              advance(
                c, step: c.progress.step, end: until.addingTimeInterval(Double(more)),
                announce: aloud)
            }
          }
        case "step": if let step = action.step { move(c, step, aloud: aloud) }
        default:
          response = action.text ?? "Try asking for a tip."
          if aloud || readSteps { speech.read(action.spoken ?? response) }
        }
      } catch { await store.present(error) }
    }
  }
  private func guide(_ c: Cooking) -> some View {
    ChefScroll {
      HStack(spacing: 12) {
        FoodImage(name: c.recipe.image, height: 72, radius: 13).frame(width: 72)
        VStack(alignment: .leading, spacing: 5) {
          Text(c.recipe.name).chefTitle()
          Text(
            "\(c.entry.servings) \(c.entry.servings==1 ? "serving":"servings") · "
              + KitchenFormat.date(c.entry.date)
          ).hint()
        }
      }
      if !c.entry.leftover, let note = store.kitchen?.recipe(c.recipe.id)?.experience?.note {
        Callout(text: note, symbol: "book")
      }
      if let first = c.recipe.substitution {
        Callout(text: "This version uses " + first.to + " in place of " + first.from + ".")
      }
      if let other = store.plan?.entries.first(where: { $0.sourceEntryId == entry.id }) {
        Callout(
          text:
            "Save \(other.servings) for \(KitchenFormat.date(other.date)). Chill promptly within 2 hours, or 1 hour above 90°F. Use within 4 days.",
          symbol: "refrigerator")
      }
      if let current = c.currentStep {
        directions(c, current)
      }
      if c.progress.deadline != nil || c.progress.timerPausedSeconds != nil { timer(c) }
      if !response.isEmpty { Callout(text: response, symbol: "bubble.left") }
      controls(c)
      if !c.usage.isEmpty {
        DisclosureGroup("Ingredients for this batch") {
          if c.entry.servings > c.recipe.baseServings {
            Text(
              "These amounts include all \(c.entry.servings) servings. Use a larger pan or cook in batches if crowded. Allow extra time."
            ).hint()
          }
          ForEach(Array(c.usage.enumerated()), id: \.offset) { _, i in
            HStack {
              Text(i.name.label)
              Spacer()
              Text(i.measure()).bold()
            }.padding(.top, 8)
          }
        }.font(.callout).panel()
      }
      DisclosureGroup("Set a custom timer") {
        HStack {
          TextField("Minutes", text: $minutes).keyboardType(.numberPad).fieldBox()
          Text("min")
          TextField("Seconds", text: $seconds).keyboardType(.numberPad).fieldBox()
          Text("sec")
        }.padding(.vertical, 10)
        Button("Start custom timer") {
          guard let m = Int(minutes.isEmpty ? "0" : minutes),
            let s = Int(seconds.isEmpty ? "0" : seconds), (0...1440).contains(m),
            (0...59).contains(s)
          else {
            store.failure = "Use whole minutes and 0 to 59 seconds."
            return
          }
          start(c, m * 60 + s)
        }.buttonStyle(.chef(.soft)).disabled(store.busy)
      }.panel()
      if let note = store.kitchen?.history.first(where: {
        $0.recipeId == c.recipe.id && $0.kind == c.entry.kind && !$0.feedback.notes.isEmpty
      }) {
        VStack(alignment: .leading, spacing: 6) {
          Text("Your note from last time").font(.headline)
          Text(note.feedback.notes)
        }.panel(tint: .sage)
      }
      if c.progress.step + 1 < c.recipe.steps.count {
        Button("Already cooked? Review dinner") { begin(c) }.font(.callout).frame(
          maxWidth: .infinity)
      }
    }
    .safeAreaInset(edge: .bottom) {
      HStack {
        Button {
          move(c, c.progress.step - 1)
        } label: {
          Image(systemName: "arrow.left").frame(width: 23)
        }.accessibilityLabel("Previous step").buttonStyle(.chef(.soft, compact: true)).disabled(
          c.progress.step == 0)
        if c.progress.step + 1 < c.recipe.steps.count {
          Button("Next step") { move(c, c.progress.step + 1) }.buttonStyle(.chef())
        } else {
          Button("Review dinner") { begin(c) }.buttonStyle(.chef())
        }
      }.disabled(store.busy).padding().background(.regularMaterial)
    }
  }
  private func directions(_ c: Cooking, _ current: Step) -> some View {
    VStack(alignment: .leading, spacing: 15) {
      HStack {
        Text("Step \(c.progress.step+1) of \(c.recipe.steps.count)").overline()
        Spacer()
        Button {
          speech.read(current.instruction)
        } label: {
          Label("Read", systemImage: "speaker.wave.2.fill").font(.callout.bold())
        }.buttonStyle(.chef(.glass, compact: true))
      }
      ProgressView(value: Double(c.progress.step + 1), total: Double(c.recipe.steps.count)).tint(
        Color.honey)
      Text(current.instruction).font(.title2.weight(.medium)).lineSpacing(4).fixedSize(
        horizontal: false, vertical: true)
      if let tip = current.tip {
        Text(tip).font(.callout).foregroundStyle(Color.white.opacity(0.88)).fixedSize(
          horizontal: false, vertical: true)
      }
      if let duration = current.timerMinutes {
        Button {
          start(c, Int((duration * 60).rounded()))
        } label: {
          Label("Start " + KitchenFormat.number(duration) + " min timer", systemImage: "timer")
        }.buttonStyle(.chef(.gold)).disabled(store.busy)
      }
    }.foregroundStyle(.white).padding(20).background(
      Color.forest, in: RoundedRectangle(cornerRadius: 23))
  }
  private func timer(_ c: Cooking) -> some View {
    VStack(spacing: 12) {
      if let held = c.progress.timerPausedSeconds {
        Label(
          "Paused with " + KitchenFormat.durationLabel(held) + " left", systemImage: "pause.circle"
        ).font(.headline)
        HStack {
          Button("Resume timer") { ask(c, "resume timer") }.buttonStyle(.chef(.pine, compact: true))
          Button("Clear") { advance(c, step: c.progress.step, end: nil) }.buttonStyle(
            .chef(.soft, compact: true))
        }.disabled(store.busy)
      }
      if let end = c.progress.deadline {
        HStack {
          TimelineView(.periodic(from: .now, by: 1)) { tick in
            Label(KitchenFormat.clock(end, now: tick.date), systemImage: "timer").font(
              .title2.bold().monospacedDigit())
          }
          Spacer()
          Button("Clear") {
            advance(c, step: c.progress.step, end: nil)
          }.buttonStyle(.chef(.soft, compact: true)).disabled(store.busy)
        }
        if end > Date.now {
          Button("Pause timer") { ask(c, "pause timer") }.buttonStyle(.chef(.soft, compact: true))
            .disabled(store.busy)
        }
        if pendingAlert {
          Text("Alert set on this iPhone. Changing the timer cancels this alert.").hint()
        } else if alertTime != c.progress.timerEndsAt {
          Button("Alert me outside myChef") {
            store.run {
              try await CookingAlert.schedule(c.entry.id, end: end)
              pendingAlert = true
            }
          }.disabled(store.busy)
          Text("Without an alert, check the timer in the app.").hint()
        }
      }
      if c.progress.timerPausedSeconds != nil
        || (c.progress.deadline?.timeIntervalSinceNow ?? 0) > 0
      {
        Button("Add one minute") { ask(c, "add one minute to the timer") }.disabled(store.busy)
      }
    }.panel()
  }
  private func controls(_ c: Cooking) -> some View {
    VStack(alignment: .leading, spacing: 12) {
      Toggle("Read each new step aloud", isOn: $readSteps).font(.callout.weight(.medium)).onChange(
        of: readSteps
      ) { _, active in
        if active { speech.read(c.currentStep?.instruction ?? "") } else { speech.stop() }
      }
      HStack {
        Button {
          if speech.listening {
            speech.stop()
          } else {
            Task { await speech.listen { ask(c, $0, aloud: true) } }
          }
        } label: {
          Label(
            speech.listening ? "Listening, tap to stop" : "Speak",
            systemImage: speech.listening ? "stop.fill" : "mic.fill")
        }.buttonStyle(.chef(.soft)).disabled(store.busy)
        Button("Stop audio") { speech.stop() }.font(.footnote.weight(.semibold)).fixedSize(
          horizontal: true, vertical: false)
      }
      if let message = speech.message { Text(message).hint() }
      Text(
        "Try \"how much rice?\", \"what temperature?\", \"repeat\", \"set a timer for five minutes\" or \"pause my timer\". Speak listens for one command on this iPhone."
      ).hint()
      HStack {
        TextField("Type a command", text: $command).fieldBox().focused($focus).submitLabel(.send)
          .onSubmit { ask(c, command) }
        Button {
          ask(c, command)
        } label: {
          Image(systemName: "arrow.up.circle.fill").font(.title).frame(width: 44, height: 44)
        }.accessibilityLabel("Send command").disabled(command.trimmed.isEmpty || store.busy)
      }
    }.panel()
  }
  private func begin(_ c: Cooking) {
    speech.stop()
    quantities = Dictionary(
      uniqueKeysWithValues: c.usage.compactMap { i in
        i.key.map { ($0, KitchenFormat.number(i.quantity)) }
      })
    feedback = Feedback()
    reviewing = true
  }
  private func review(_ c: Cooking) -> some View {
    Form {
      Section {
        Text(c.recipe.name).chefTitle()
        Text(
          c.usage.isEmpty
            ? "This reserved portion won't deduct ingredients again."
            : "Enter what you actually used, including zero for anything skipped. myChef deducts up to what you have in the pantry."
        ).hint()
      }
      if !c.usage.isEmpty {
        Section("Amounts used") {
          ForEach(Array(c.usage.enumerated()), id: \.offset) { _, i in
            if let key = i.key {
              HStack {
                VStack(alignment: .leading, spacing: 4) {
                  Text(i.name.label)
                  if let q = i.available {
                    Text("On hand " + KitchenFormat.measure(q, i.unit)).hint()
                  }
                }
                Spacer()
                TextField(
                  i.name,
                  text: Binding(get: { quantities[key] ?? "" }, set: { quantities[key] = $0 })
                ).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(width: 95)
                  .textFieldStyle(.roundedBorder)
                Text(i.unit).hint()
              }
            }
          }
        }
      }
      Section("For your journal") { FeedbackFields(value: $feedback) }
      Section {
        Button("Record dinner") { record(c) }.disabled(store.busy)
        Button("Back to cooking") { reviewing = false }.disabled(store.busy)
      }
    }.chefForm()
  }
  private func record(_ c: Cooking) {
    var used = [[String: Any]]()
    for i in c.usage {
      guard let key = i.key, let value = KitchenFormat.decimal(quantities[key] ?? ""),
        (0...100000).contains(value)
      else {
        store.failure = "Check the amount for " + i.name + "."
        return
      }
      used.append(["key": key, "quantity": value])
    }
    update {
      try await store.write(
        path + "/finish",
        fields: [
          "version": c.version, "pantry_revision": c.pantryRevision, "used_ingredients": used,
          "feedback": feedback.fields,
        ])
      CookingAlert.cancel(entry.id)
      try await store.refresh()
      reviewing = false
      await load()
    }
  }
  private func completed(_ c: Cooking, _ meal: Meal) -> some View {
    ChefScroll {
      VStack(alignment: .leading, spacing: 10) {
        Label("Dinner recorded", systemImage: "checkmark.circle.fill").font(.headline)
          .foregroundStyle(Color.pine)
        Text(meal.recipeName).pageTitle()
        Text(
          meal.deducted.isEmpty
            ? "No pantry stock changed."
            : "Pantry updated. "
              + meal.deducted.map { $0.measure() + " " + $0.name }.joined(separator: ", ") + "."
        ).hint()
        if !meal.untracked.isEmpty {
          Text(
            "Used beyond your tracked stock: "
              + meal.untracked.map { $0.measure() + " " + $0.name }.joined(separator: ", ") + "."
          ).hint()
        }
      }.panel(tint: .sage)
      Button("See journal & add photo") {
        store.show(.meal(store.kitchen?.history.first { $0.id == entry.id } ?? meal))
      }.buttonStyle(.chef())
      Button("Back to my week") { store.go(.planner) }.buttonStyle(.chef(.soft))
      VStack(alignment: .leading, spacing: 12) {
        Text("Notes for next time").chefTitle()
        FeedbackFields(value: $feedback)
        Button("Save notes") {
          update {
            try await store.write(
              path + "/feedback", method: "PATCH",
              fields: ["version": c.version, "feedback": feedback.fields])
            try await store.refresh()
            await load()
            store.notify("Saved your notes.")
          }
        }.buttonStyle(.chef(.soft)).disabled(store.busy)
      }.panel()
      Button("Undo dinner", role: .destructive) { confirmUndo = true }.disabled(store.busy)
    }.confirmationDialog("Undo dinner?", isPresented: $confirmUndo, titleVisibility: .visible) {
      Button("Undo dinner", role: .destructive) {
        update {
          try await store.write(
            path + "/finish", method: "DELETE",
            fields: ["version": c.version, "pantry_revision": c.pantryRevision])
          try await store.refresh()
          await load()
          store.notify("Dinner undone. Pantry restored.")
        }
      }
    } message: {
      Text(
        "This restores the ingredients deducted and removes the journal entry, its photo and related shares."
      )
    }
  }
}

struct FeedbackFields: View {
  @Binding var value: Feedback
  var body: some View {
    TextField("Actual minutes (optional)", value: $value.actualMinutes, format: .number)
      .keyboardType(.numberPad).textFieldStyle(.roundedBorder)
    Picker("Portions", selection: $value.portions) {
      Text("No rating").tag(String?.none)
      Text("Too small").tag(String?.some("too_small"))
      Text("Just right").tag(String?.some("about_right"))
      Text("Too large").tag(String?.some("too_large"))
    }
    TextField("What would you change?", text: $value.notes, axis: .vertical).lineLimit(2...6)
      .textFieldStyle(.roundedBorder)
  }
}

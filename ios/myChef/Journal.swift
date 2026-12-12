import ImageIO
import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

struct JournalScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  @State private var search = ""
  @State private var filter = 0
  private var meals: [Meal] {
    k.history.filter {
      (filter == 0 || (filter == 1 && $0.kind == "cook") || (filter == 2 && $0.kind == "leftover")
        || (filter == 3 && $0.photo != nil))
        && (search.trimmed.isEmpty || $0.recipeName.localizedCaseInsensitiveContains(search.trimmed)
          || $0.feedback.notes.localizedCaseInsensitiveContains(search.trimmed))
    }
  }
  var body: some View {
    ChefScroll {
      if k.history.isEmpty {
        ContentUnavailableView(
          "Your first dinner goes here", systemImage: "book.closed",
          description: Text(
            "Finish a dinner in your plan to save its recipe, a photo and notes for next time."))
        Button("Open planner") { store.go(.planner) }.buttonStyle(.chef())
      } else {
        HStack {
          metric(k.history.filter { $0.kind == "cook" }.count, "Cooked")
          metric(k.history.filter { $0.kind == "leftover" }.count, "Leftovers")
          metric(k.history.filter { $0.photo != nil }.count, "Photos")
        }.panel(tint: .sage)
        TextField("Find a recipe or note", text: $search).fieldBox()
        Picker("Show", selection: $filter) {
          Text("All").tag(0)
          Text("Cooked").tag(1)
          Text("Leftovers").tag(2)
          Text("Photos").tag(3)
        }.pickerStyle(.segmented)
        if meals.isEmpty { Text("No meals here yet. Change the filters or search.").hint() }
        LazyVStack(alignment: .leading, spacing: 15) {
          ForEach(meals) { meal in
            Button {
              store.show(.meal(meal))
            } label: {
              VStack(alignment: .leading, spacing: 9) {
                if let photo = meal.photo {
                  PhotoView(path: "/history/" + meal.id + "/photo", revision: photo, height: 180)
                } else if let r = k.recipe(meal.recipeId) {
                  FoodImage(name: r.image, height: 145, radius: 15)
                }
                HStack {
                  Text(
                    KitchenFormat.date(meal.recordedAt) + " · "
                      + (meal.kind == "cook" ? "Cooked" : "Leftovers")
                  ).overline().foregroundStyle(Color.pine)
                  Spacer()
                  Label(
                    meal.photo == nil ? "Illustration" : "Your photo",
                    systemImage: meal.photo == nil ? "book" : "camera"
                  ).hint()
                }
                Text(meal.recipeName).chefTitle()
                if !meal.feedback.notes.isEmpty {
                  Text(meal.feedback.notes).lineLimit(3).foregroundStyle(Color.muted)
                }
              }.multilineTextAlignment(.leading).panel(12)
            }.buttonStyle(.plain)
          }
        }
      }
    }.navigationTitle("Cooking journal")
  }
  private func metric(_ count: Int, _ title: String) -> some View {
    VStack(spacing: 5) {
      Text("\(count)").font(.titleFace(.title)).foregroundStyle(Color.pine)
      Text(title).hint()
    }.frame(maxWidth: .infinity)
  }
}

enum PhotoProcessor {
  // Re-encode just the rendered pixels. Never copy EXIF, GPS or the source filename.
  static func jpeg(_ data: Data) throws -> Data {
    let invalid = KitchenError("Choose a smaller, readable photo.")
    guard data.count <= 40 * 1024 * 1024,
      let source = CGImageSourceCreateWithData(data as CFData, nil)
    else { throw invalid }
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 1280,
    ]
    guard let pixels = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    else { throw invalid }
    let output = NSMutableData()
    guard
      let dest = CGImageDestinationCreateWithData(
        output, UTType.jpeg.identifier as CFString, 1, nil)
    else { throw invalid }
    CGImageDestinationAddImage(
      dest, pixels, [kCGImageDestinationLossyCompressionQuality: 0.86] as CFDictionary)
    guard CGImageDestinationFinalize(dest), output.length <= 5 * 1024 * 1024 else { throw invalid }
    return output as Data
  }
}

struct MealScreen: View {
  @Environment(KitchenStore.self) private var store
  let meal: Meal
  @State private var photoItem: PhotosPickerItem?
  @State private var showRemoval = false
  @State private var deleteMeal = false
  @State private var savingFile = false
  @State private var download: ImageExport?
  @State private var processing = false
  private var path: String { "/history/" + meal.id }
  private var dish: Recipe? { store.kitchen?.recipe(meal.recipeId) }
  var body: some View {
    ChefScroll {
      Text(meal.recipeName).pageTitle()
      Text(
        KitchenFormat.date(meal.recordedAt) + " · " + (meal.kind == "cook" ? "Cooked" : "Leftovers")
          + " · \(meal.servings) " + (meal.servings == 1 ? "serving" : "servings")
      ).hint()
      picture
      if let dish {
        if dish.dinner {
          Button("Cook again") { store.show(.schedule(dish, meal)) }.buttonStyle(.chef())
        } else {
          Callout(text: "This meal doesn't match your current dinner settings.")
        }
        Button("View recipe") { store.show(.recipe(dish)) }.buttonStyle(.chef(.soft))
        DinnerCardMaker(recipe: dish, meal: meal)
        if let sub = dish.substitution {
          Text("Made with " + sub.to + " in place of " + sub.from + ".").hint()
        }
      }
      if store.isMember {
        Button {
          store.show(.share(.meal(meal)))
        } label: {
          Label("Share with a friend", systemImage: "person.2")
        }.buttonStyle(.chef(.soft))
      }
      VStack(alignment: .leading, spacing: 12) {
        Text("Private notes").chefTitle()
        if let time = meal.feedback.actualMinutes { Label("\(time) minutes", systemImage: "clock") }
        if let portions = meal.feedback.portions {
          Text("Portions felt " + portions.replacingOccurrences(of: "_", with: " ") + ".")
        }
        Text(meal.feedback.notes.isEmpty ? "No notes for this meal." : meal.feedback.notes)
        if let id = meal.planId {
          Button("Edit notes or undo") {
            store.run {
              try await store.refresh(id)
              guard let entry = store.plan?.entries.first(where: { $0.id == meal.id }) else {
                throw KitchenError("That dinner has changed. Reopen the journal.")
              }
              store.show(.cook(entry))
            }
          }.disabled(store.busy)
        }
      }.panel()
      if !meal.usedIngredients.isEmpty {
        VStack(alignment: .leading, spacing: 10) {
          Text("What you used").chefTitle()
          ForEach(Array(meal.usedIngredients.enumerated()), id: \.offset) { _, i in
            HStack {
              Text(i.name.label)
              Spacer()
              Text(i.measure()).bold()
            }
          }
        }.panel()
      }
      if meal.planId == nil {
        Button("Delete archived meal", role: .destructive) { deleteMeal = true }
          .confirmationDialog(
            "Delete this archived meal, photo and shares?", isPresented: $deleteMeal,
            titleVisibility: .visible
          ) {
            Button("Delete meal", role: .destructive) {
              store.change(path, method: "DELETE", notice: "Archived meal removed.") {
                store.back()
              }
            }
          }
      }
    }.navigationTitle("Journal entry")
      .fileExporter(
        isPresented: $savingFile, document: download, contentType: .jpeg,
        defaultFilename: "myChef-dinner"
      ) { result in
        download = nil
        if case .failure(let error) = result { store.failure = error.localizedDescription }
      }
  }
  private var picture: some View {
    VStack(alignment: .leading, spacing: 10) {
      if let photo = meal.photo {
        PhotoView(path: path + "/photo", revision: photo, height: 240)
      } else if let dish {
        FoodImage(name: dish.image, height: 215, radius: 20)
      }
      Text(
        meal.photo == nil
          ? "Recipe illustration. Add your own photo below."
          : "Your photo. Replacing or removing it also removes the image from earlier shares."
      ).hint()
      HStack {
        PhotosPicker(selection: $photoItem, matching: .images, photoLibrary: .shared()) {
          Label(meal.photo == nil ? "Add photo" : "Replace", systemImage: "camera")
        }.disabled(store.busy || processing)
        if let photo = meal.photo {
          Spacer()
          Button("Export") {
            store.run {
              guard let bytes = try await store.image(path + "/photo", revision: photo) else {
                throw KitchenError("Photo unavailable.")
              }
              download = ImageExport(bytes)
              savingFile = true
            }
          }
          Spacer()
          Button(role: .destructive) {
            showRemoval = true
          } label: {
            Image(systemName: "trash").frame(width: 40, height: 44)
          }.accessibilityLabel("Remove photo")
        }
      }.font(.callout.bold())
      if processing { ProgressView("Preparing your photo") }
      Text(
        store.connected
          ? "Your selected photo will be saved to your connected kitchen."
          : "Your selected photo stays in this device kitchen."
      ).hint()
    }
    .onChange(of: photoItem) { _, item in
      guard let item, !store.busy else { return }
      let user = store.kitchen?.userId
      store.run {
        processing = true
        defer {
          photoItem = nil
          processing = false
        }
        guard let source = try await item.loadTransferable(type: Data.self) else {
          throw KitchenError("Unable to open that photo.")
        }
        let data = try await Task.detached(priority: .userInitiated) {
          try PhotoProcessor.jpeg(source)
        }.value
        guard store.kitchen?.userId == user else {
          throw KitchenError("Kitchen changed. Select your photo again.")
        }
        try await store.photo(data, for: meal)
        store.notify("Saved your meal photo.")
      }
    }
    .confirmationDialog(
      "Remove the photo from your journal and earlier shares?", isPresented: $showRemoval,
      titleVisibility: .visible
    ) {
      Button("Remove photo", role: .destructive) {
        store.change(path + "/photo", method: "DELETE", notice: "Photo removed.")
      }
    }
  }
}
struct ImageExport: FileDocument {
  static var readableContentTypes: [UTType] { [.jpeg] }
  let data: Data
  init(_ bytes: Data) { data = bytes }
  init(configuration: ReadConfiguration) throws {
    data = configuration.file.regularFileContents ?? Data()
  }
  func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
    FileWrapper(regularFileWithContents: data)
  }
}

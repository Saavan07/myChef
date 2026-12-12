import CoreImage.CIFilterBuiltins
import PhotosUI
import SwiftUI

enum DinnerImage {
  // Scan a selected picture locally. Never open a URL or import user-entered
  // text. The same recipe, diet and grocery checks as typed codes still run.
  static func code(in data: Data) throws -> String {
    let missing = KitchenError("No myChef code found. Try a clear image or paste the code.")
    guard !data.isEmpty, data.count <= 16 * 1024 * 1024,
      let source = CGImageSourceCreateWithData(data as CFData, nil),
      let input = CGImageSourceCreateThumbnailAtIndex(
        source, 0,
        [
          kCGImageSourceCreateThumbnailFromImageAlways: true,
          kCGImageSourceCreateThumbnailWithTransform: true,
          kCGImageSourceThumbnailMaxPixelSize: 2000,
        ] as CFDictionary)
    else { throw missing }
    let context = CIContext(options: [.useSoftwareRenderer: true])
    guard
      let reader = CIDetector(
        ofType: CIDetectorTypeQRCode, context: context,
        options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])
    else { throw missing }
    let results = reader.features(in: CIImage(cgImage: input)).compactMap {
      ($0 as? CIQRCodeFeature)?.messageString
    }
    let codes = results.filter {
      $0.utf8.count <= 650
        && $0.range(of: #"^MC1/[RW]/[a-z0-9.,/-]+$"#, options: .regularExpression) != nil
    }
    guard codes.count == 1, let code = codes.first else { throw missing }
    return code
  }
  static func symbol(_ code: String) -> UIImage? {
    guard !code.isEmpty, code.utf8.count <= 650 else { return nil }
    let filter = CIFilter.qrCodeGenerator()
    filter.message = Data(code.utf8)
    filter.correctionLevel = "M"
    guard let output = filter.outputImage else { return nil }
    let expanded = output.extent.insetBy(dx: -4, dy: -4)
    let image = output.composited(over: CIImage(color: .white).cropped(to: expanded))
    let scaled = image.transformed(by: .init(scaleX: 8, y: 8))
    guard
      let pixels = CIContext(options: [.useSoftwareRenderer: true]).createCGImage(
        scaled, from: scaled.extent)
    else { return nil }
    return UIImage(cgImage: pixels)
  }

  // Only these inputs enter the image. Journal records, dates and user IDs
  // never reach the renderer. The photo has already been re-encoded.
  @MainActor static func render(recipe: Recipe, photo: UIImage?, tip: String) throws -> UIImage {
    guard let qr = symbol("MC1/R/" + recipe.id),
      let food = photo ?? FoodImage.image(named: recipe.image)
    else {
      throw KitchenError("Could not load the recipe illustration.")
    }
    let panel = DinnerPicture(
      recipe: recipe, food: food, personal: photo != nil, tip: String(tip.trimmed.prefix(100)),
      qr: qr
    )
    .environment(\.colorScheme, .light).environment(\.layoutDirection, .leftToRight)
    .environment(\.dynamicTypeSize, .medium)
    let renderer = ImageRenderer(content: panel)
    renderer.scale = 3
    renderer.isOpaque = true
    guard let image = renderer.uiImage else { throw KitchenError("Could not make a dinner card.") }
    return image
  }
}

private struct DinnerPicture: View {
  let recipe: Recipe, food: UIImage, personal: Bool, tip: String, qr: UIImage
  private var note: String {
    if !tip.isEmpty { return tip }
    if let sub = recipe.substitution {
      return "I used " + sub.to + " in place of " + sub.from + "."
    }
    return recipe.cuisine + "  /  About \(recipe.prepTimeMinutes) minutes"
  }
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Image(uiImage: food).resizable().scaledToFill().frame(width: 360, height: 228).clipped()
        .overlay(alignment: .topLeading) {
          Text("myChef").font(.system(size: 18, weight: .bold, design: .serif)).foregroundStyle(
            Color.paper
          )
          .padding(.horizontal, 12).padding(.vertical, 6).background(Color.forest, in: Capsule())
          .padding(16)
        }
      VStack(alignment: .leading, spacing: 6) {
        Text(personal ? "FROM MY KITCHEN" : "RECIPE ILLUSTRATION").tracking(1.3).font(
          .system(size: 10, weight: .bold)
        ).foregroundStyle(Color.muted)
        Text(recipe.name).font(.system(size: 24, weight: .bold, design: .serif)).foregroundStyle(
          Color.forest
        )
        .lineLimit(2).minimumScaleFactor(0.7)
        Text(note).font(.system(size: 14, weight: .medium)).lineLimit(3)
          .foregroundStyle(Color.muted).minimumScaleFactor(0.8)
      }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(.horizontal, 19).padding(.vertical, 7)
      HStack(spacing: 8) {
        VStack(alignment: .leading, spacing: 5) {
          Text("Make it your own").font(.system(size: 16, weight: .bold, design: .serif))
            .foregroundStyle(Color.honey)
          Text(
            "In myChef, open Friends, choose Open a code and select this image to see the recipe."
          )
          .font(.system(size: 11, weight: .medium)).foregroundStyle(Color.white)
        }.frame(maxWidth: .infinity, alignment: .leading)
        Image(uiImage: qr).interpolation(.none).resizable().frame(width: 76, height: 76)
      }.padding(.horizontal, 16).frame(height: 92).background(Color.forest)
    }.frame(width: 360, height: 450).background(Color.paper)
  }
}

struct DinnerCardMaker: View {
  @Environment(KitchenStore.self) private var store
  let recipe: Recipe, meal: Meal
  @State private var tip = ""
  @State private var include = false
  @State private var card: UIImage?
  @State private var busy = false
  @State private var issue: String?
  var body: some View {
    DisclosureGroup("Make a dinner card") {
      VStack(alignment: .leading, spacing: 10) {
        Text(
          "Only the picture, recipe and tip below go on the card. Check the preview for personal details. Anyone with the image can open the recipe."
        ).hint()
        if meal.photo != nil { Toggle("Use my meal photo", isOn: $include) }
        TextField("Tip for a friend (optional)", text: $tip, axis: .vertical)
          .lineLimit(2...4).fieldBox()
        if tip.count > 100 { Text("Use up to 100 characters.").hint() }
        if let issue { Text(issue).foregroundStyle(.red).font(.footnote) }
        if let card {
          Image(uiImage: card).resizable().scaledToFit()
            .clipShape(RoundedRectangle(cornerRadius: 16))
            .accessibilityLabel("Dinner card for " + recipe.name + ". " + tip)
          let image = Image(uiImage: card)
          ShareLink(item: image, preview: SharePreview(recipe.name, image: image)) {
            Label("Share card", systemImage: "square.and.arrow.up")
          }.buttonStyle(.chef())
        } else {
          Button("Preview card", action: make).buttonStyle(.chef(.soft)).disabled(tip.count > 100)
        }
      }.padding(.top, 10).disabled(busy)
    }.font(.subheadline.bold()).panel().onChange(of: tip) { _, _ in card = nil }
      .onChange(of: include) { _, _ in card = nil }.onChange(of: meal.photo) { _, _ in
        include = false
        card = nil
      }
  }
  private func make() {
    issue = nil
    busy = true
    Task {
      defer { busy = false }
      do {
        var photo: UIImage?
        if include {
          guard let id = meal.photo,
            let bytes = try await store.image("/history/" + meal.id + "/photo", revision: id),
            let picture = UIImage(data: bytes),
            store.kitchen?.history.first(where: { $0.id == meal.id })?.photo == id
          else {
            throw KitchenError("The meal photo changed. Reopen this meal or use the illustration.")
          }
          photo = picture
        }
        card = try DinnerImage.render(recipe: recipe, photo: photo, tip: tip)
      } catch { issue = error.localizedDescription }
    }
  }
}

struct ReadDinnerImage: View {
  @Binding var code: String
  @State private var item: PhotosPickerItem?
  @State private var scanning = false
  @State private var problem: String?
  var body: some View {
    PhotosPicker(selection: $item, matching: .images, photoLibrary: .shared()) {
      Label(scanning ? "Reading..." : "Read a dinner card or QR", systemImage: "qrcode.viewfinder")
    }.buttonStyle(.chef(.soft)).disabled(scanning)
      .onChange(of: item) { _, selection in
        guard let selection else { return }
        scanning = true
        problem = nil
        let previous = code
        Task {
          defer {
            item = nil
            scanning = false
          }
          do {
            guard let data = try await selection.loadTransferable(type: Data.self) else {
              throw KitchenError("Choose a readable picture.")
            }
            let result = try await Task.detached(priority: .userInitiated) {
              try DinnerImage.code(in: data)
            }.value
            if previous == code { code = result }
          } catch { problem = error.localizedDescription }
        }
      }
    Text("The picture stays on this device. Check the code before previewing.").hint()
    if let problem { Text(problem).font(.footnote).foregroundStyle(.red) }
  }
}

struct CodeBadge: View {
  let code: String
  @State private var badge: UIImage?
  var body: some View {
    Group {
      if let badge {
        Image(uiImage: badge).interpolation(.none).resizable().frame(width: 168, height: 168)
          .accessibilityLabel("QR code for the myChef code below")
      }
    }.task(id: code) { badge = DinnerImage.symbol(code) }
  }
}

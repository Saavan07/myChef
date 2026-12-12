import SwiftUI
import UIKit

extension Color {
  static func chefColor(_ light: UInt32, _ dark: UInt32) -> Color {
    Color(
      uiColor: UIColor { traits in
        let value = traits.userInterfaceStyle == .dark ? dark : light
        return UIColor(
          red: CGFloat((value >> 16) & 255) / 255, green: CGFloat((value >> 8) & 255) / 255,
          blue: CGFloat(value & 255) / 255, alpha: 1)
      })
  }
  static let paper = chefColor(0xFBFAF6, 0x101B16)
  static let surface = chefColor(0xFFFFFF, 0x1B2A23)
  static let ink = chefColor(0x172E23, 0xF1F4ED)
  static let muted = chefColor(0x56665C, 0xB5C3B9)
  static let pine = chefColor(0x164D3C, 0xAFDEB6)
  static let sage = chefColor(0xE6EFDF, 0x283F32)
  static let edge = chefColor(0xDFE6DB, 0x374B40)
  static let forest = Color(red: 0.073, green: 0.281, blue: 0.216)
  static let honey = Color(red: 1, green: 0.858, blue: 0.52)
  static let charcoal = Color(red: 0.105, green: 0.156, blue: 0.105)
}
extension Font {
  static func titleFace(_ style: Font.TextStyle = .title2) -> Font {
    .system(style, design: .serif, weight: .semibold)
  }
}
struct ChefButtonStyle: ButtonStyle {
  enum Tone { case pine, soft, gold, danger, glass }
  let tone: Tone
  var compact = false
  @Environment(\.isEnabled) private var enabled
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.font(compact ? .subheadline.bold() : .body.weight(.semibold))
      .frame(maxWidth: compact ? nil : .infinity, minHeight: compact ? 39 : 48)
      .padding(.horizontal, compact ? 14 : 12).padding(.vertical, 2)
      .foregroundStyle(ink)
      .background(tint, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
      .overlay {
        if tone == .glass { RoundedRectangle(cornerRadius: 15).stroke(.white.opacity(0.5)) }
      }
      .opacity(enabled ? (configuration.isPressed ? 0.78 : 1) : 0.4)
  }
  var tint: Color {
    switch tone {
    case .pine: .forest
    case .soft: .sage
    case .gold: .honey
    case .danger: Color(red: 0.6, green: 0.16, blue: 0.12)
    case .glass: .black.opacity(0.3)
    }
  }
  var ink: Color {
    switch tone {
    case .pine, .danger, .glass: .white
    case .soft: .pine
    case .gold: .charcoal
    }
  }
}
extension ButtonStyle where Self == ChefButtonStyle {
  static func chef(_ tone: ChefButtonStyle.Tone = .pine, compact: Bool = false) -> Self {
    Self(tone: tone, compact: compact)
  }
}
extension View {
  func panel(_ padding: CGFloat = 16, tint: Color = .surface) -> some View {
    self.padding(padding).frame(maxWidth: .infinity, alignment: .leading)
      .background(tint, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
      .overlay {
        RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(
          Color.edge, lineWidth: 0.8)
      }
  }
  func hint() -> some View {
    self.font(.footnote).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
  }
  func fieldBox() -> some View {
    self.padding(12).background(Color.surface, in: RoundedRectangle(cornerRadius: 13)).overlay {
      RoundedRectangle(cornerRadius: 13).strokeBorder(Color.edge)
    }
  }
  func chefForm() -> some View {
    self.scrollContentBackground(.hidden).background(Color.paper).scrollDismissesKeyboard(
      .interactively
    ).navigationBarTitleDisplayMode(.inline)
  }
  func pageTitle() -> some View {
    self.font(.titleFace(.largeTitle)).tracking(-1.1).foregroundStyle(Color.ink)
      .accessibilityAddTraits(.isHeader)
  }
  func chefTitle() -> some View {
    self.font(.titleFace()).tracking(-0.4).foregroundStyle(Color.ink).accessibilityAddTraits(
      .isHeader)
  }
  func overline() -> some View { self.font(.caption2.bold()).tracking(1.35).textCase(.uppercase) }
}
struct FoodImage: View {
  let name: String
  let height: CGFloat
  var radius: CGFloat = 17
  var body: some View {
    Color.sage.frame(height: height)
      .overlay {
        if let image = Self.image(named: name) {
          Image(uiImage: image).resizable().scaledToFill()
        } else {
          Image(systemName: "fork.knife").foregroundStyle(Color.pine)
        }
      }
      .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous)).accessibilityHidden(
        true)
  }
  private static let cache = NSCache<NSString, UIImage>()
  static func image(named name: String) -> UIImage? {
    if let image = cache.object(forKey: name as NSString) { return image }
    guard let url = Bundle.main.url(forResource: name, withExtension: "webp", subdirectory: "food"),
      let img = UIImage(contentsOfFile: url.path)
    else { return nil }
    cache.totalCostLimit = 32 * 1024 * 1024
    cache.setObject(img, forKey: name as NSString, cost: Int(img.size.width * img.size.height * 4))
    return img
  }
}
struct PhotoView: View {
  @Environment(KitchenStore.self) var store
  let path: String
  let revision: String
  var height: CGFloat = 200
  @State private var image: UIImage?
  @State private var unavailable = false
  var body: some View {
    Color.sage.frame(height: height)
      .overlay {
        if let image {
          Image(uiImage: image).resizable().scaledToFill()
        } else if unavailable {
          Label("Photo unavailable", systemImage: "photo.badge.exclamationmark").font(.footnote)
        } else {
          ProgressView()
        }
      }
      .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
      .task(id: revision + path) {
        image = nil
        unavailable = false
        if let data = try? await store.image(path, revision: revision), !Task.isCancelled {
          image = UIImage(data: data)
        }
        unavailable = image == nil
      }
  }
}
struct FavoriteButton: View {
  @Environment(KitchenStore.self) var store
  let recipe: Recipe
  var body: some View {
    let saved = store.kitchen?.favorites.contains(recipe.id) == true
    Button {
      store.toggle(recipe)
    } label: {
      Image(systemName: saved ? "heart.fill" : "heart").foregroundStyle(
        saved ? Color(red: 0.76, green: 0.21, blue: 0.085) : .charcoal
      ).font(.body.weight(.medium)).frame(width: 37, height: 37).background(
        .white.opacity(0.97), in: Circle()
      ).shadow(color: .black.opacity(0.09), radius: 4, y: 2).frame(width: 44, height: 44)
        .contentShape(Circle())
    }.buttonStyle(.plain)
      .disabled(store.busy || (!saved && recipe.matchesDiet == false))
      .accessibilityLabel((saved ? "Unsave " : "Save ") + recipe.name)
  }
}
struct RecipeCard: View {
  @Environment(KitchenStore.self) var store
  let recipe: Recipe
  var subtitle: String?
  var body: some View {
    Button {
      store.show(.recipe(recipe))
    } label: {
      VStack(alignment: .leading, spacing: 7) {
        FoodImage(name: recipe.image, height: 151)
          .overlay(alignment: .bottomLeading) {
            Label("\(recipe.prepTimeMinutes) min", systemImage: "clock")
              .font(.caption2.weight(.semibold)).foregroundStyle(Color.charcoal)
              .padding(.horizontal, 9).padding(.vertical, 6).background(
                .white.opacity(0.96), in: Capsule()
              ).padding(9)
          }
        Text(recipe.name).font(.subheadline.bold()).foregroundStyle(Color.ink)
          .multilineTextAlignment(.leading)
        Text(
          subtitle
            ?? [recipe.nutrition.map { "\($0.kcal) kcal" }, recipe.cuisine].compactMap { $0 }
            .joined(separator: " · ")
        ).font(.caption).foregroundStyle(Color.muted).multilineTextAlignment(.leading)
        Spacer(minLength: 0)
      }
    }.buttonStyle(.plain)
      .accessibilityLabel("View " + recipe.name)
      .overlay(alignment: .topTrailing) { FavoriteButton(recipe: recipe).padding(6) }
  }
}
struct DishRow: View {
  @Environment(KitchenStore.self) var store
  let dish: Recipe
  var detail: String?
  var body: some View {
    Button {
      store.show(.recipe(dish))
    } label: {
      HStack(spacing: 12) {
        FoodImage(name: dish.image, height: 64, radius: 13).frame(width: 64)
        VStack(alignment: .leading, spacing: 4) {
          Text(dish.name).font(.subheadline.bold()).foregroundStyle(Color.ink)
          Text(detail ?? "\(dish.prepTimeMinutes) min · \(dish.cuisine)").hint()
        }
        Spacer(minLength: 0)
        Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(Color.muted)
      }.multilineTextAlignment(.leading).contentShape(Rectangle())
    }.buttonStyle(.plain)
  }
}
struct Chip: View {
  let title: String
  var selected: Bool = false
  var body: some View {
    Text(title).font(.subheadline.weight(.medium)).padding(.horizontal, 13).padding(.vertical, 9)
      .foregroundStyle(selected ? .white : Color.pine)
      .background(selected ? Color.forest : Color.surface, in: Capsule())
      .overlay { Capsule().strokeBorder(Color.edge) }
  }
}
struct Flow: Layout {
  var spacing: CGFloat = 8
  private func layout(_ children: Subviews, _ width: CGFloat) -> ([CGPoint], CGFloat) {
    var positions = [CGPoint]()
    var x: CGFloat = 0
    var y: CGFloat = 0
    var line: CGFloat = 0
    for child in children {
      let size = child.sizeThatFits(.init(width: width, height: nil))
      if x > 0 && x + size.width > width {
        x = 0
        y += line + spacing
        line = 0
      }
      positions.append(CGPoint(x: x, y: y))
      x += size.width + spacing
      line = max(line, size.height)
    }
    return (positions, y + line)
  }
  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let width = proposal.width ?? 320
    return CGSize(width: width, height: layout(subviews, width).1)
  }
  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let placements = layout(subviews, bounds.width).0
    for (index, child) in subviews.enumerated() {
      let p = placements[index]
      child.place(
        at: CGPoint(x: bounds.minX + p.x, y: bounds.minY + p.y),
        proposal: .init(width: bounds.width, height: nil))
    }
  }
}
struct NavigationRow: View {
  var icon: String
  var title: String
  var detail: String? = nil
  let action: () -> Void
  var body: some View {
    Button(action: action) {
      HStack(spacing: 12) {
        Image(systemName: icon).font(.title3).frame(width: 28).foregroundStyle(Color.pine)
        VStack(alignment: .leading, spacing: 4) {
          Text(title).font(.callout.bold()).foregroundStyle(Color.ink)
          if let detail { Text(detail).hint() }
        }
        Spacer(minLength: 4)
        Image(systemName: "chevron.right").foregroundStyle(Color.muted).font(.caption.bold())
      }.frame(minHeight: 42).multilineTextAlignment(.leading).contentShape(Rectangle())
    }.buttonStyle(.plain)
  }
}
struct Callout: View {
  let text: String
  var symbol = "info.circle"
  var body: some View {
    Label(text, systemImage: symbol).font(.footnote).foregroundStyle(Color.pine)
      .fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading)
      .padding(14).background(Color.sage, in: RoundedRectangle(cornerRadius: 15))
  }
}
struct ChefScroll<Content: View>: View {
  @ViewBuilder var content: () -> Content
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20, content: content)
        .padding(.horizontal, 18).padding(.top, 8).padding(.bottom, 30)
        .frame(maxWidth: 760, alignment: .leading)
        .frame(maxWidth: .infinity)
    }.background(Color.paper).scrollDismissesKeyboard(.interactively).navigationBarTitleDisplayMode(
      .inline)
  }
}

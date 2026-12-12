import SwiftUI

struct TodayScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  @State private var selected: String?
  @State private var slide = 0
  @Environment(\.dynamicTypeSize) private var type
  var plan: Plan? { k.plan }
  var current: Entry? { plan?.entries.first { $0.id == selected } ?? plan?.upcoming }
  var spotlight: [Recipe] {
    let ids = ["n01", "d6", "n11", "n06", "n08"] + k.recommendations.map(\.id)
    var seen = Set<String>()
    return ids.filter { seen.insert($0).inserted }.compactMap(k.recipe).filter(\.dinner)
  }
  var featured: Recipe? {
    if let current { return k.recipe(current.recipeId) }
    let choices = spotlight
    return choices.isEmpty ? nil : choices[slide % choices.count]
  }
  var ideas: [Recipe] {
    let standard = ["n03", "r4", "n04", "d2", "n10", "n08", "n14", "d3"]
    let ids =
      plan == nil && k.pantry.isEmpty && k.favorites.isEmpty
      ? standard + k.recommendations.map(\.id) : k.recommendations.map(\.id) + standard
    var seen = Set<String>()
    return Array(
      ids.filter { $0 != featured?.id && seen.insert($0).inserted }.compactMap(k.recipe).filter(
        \.dinner
      ).prefix(4))
  }
  var body: some View {
    ChefScroll {
      TopLine()
      VStack(alignment: .leading, spacing: 7) {
        Text(Date.now.formatted(.dateTime.weekday(.wide).month(.wide).day())).font(
          .subheadline.weight(.medium)
        ).foregroundStyle(Color.muted)
        Text(plan == nil ? "What's for dinner?" : "Your kitchen").pageTitle()
      }
      if let r = featured {
        hero(r)
      } else {
        Callout(
          text:
            "No dinner matches your current settings. Review your choices or try building a bowl.")
        Button("Dietary settings") { store.show(.diet) }.buttonStyle(.chef())
      }
      if let plan {
        HStack {
          Text("Your week").chefTitle()
          Spacer()
          Button("Edit plan") { store.go(.planner) }.font(.footnote.bold())
        }
        ScrollView(.horizontal, showsIndicators: false) {
          HStack(alignment: .top, spacing: 10) {
            ForEach(plan.entries) { e in
              Button {
                selected = e.id
              } label: {
                VStack(alignment: .leading, spacing: 9) {
                  HStack {
                    Text(e.date == KitchenFormat.day() ? "Today" : KitchenFormat.date(e.date)).font(
                      .caption.bold())
                    Spacer()
                    if plan.finished(e) {
                      Image(systemName: "checkmark.circle.fill")
                    } else if e.leftover {
                      Image(systemName: "arrow.triangle.2.circlepath")
                    }
                  }
                  if let r = k.recipe(e.recipeId) {
                    FoodImage(name: r.image, height: 79, radius: 10)
                    Text(r.name).multilineTextAlignment(.leading).font(.caption.bold())
                      .foregroundStyle(Color.ink).frame(minHeight: 34, alignment: .topLeading)
                  }
                }.frame(width: 113).panel(10, tint: current?.id == e.id ? .sage : .surface)
                  .overlay {
                    if current?.id == e.id {
                      RoundedRectangle(cornerRadius: 20).strokeBorder(Color.pine, lineWidth: 1.5)
                    }
                  }
              }.buttonStyle(.plain)
            }
          }
        }
        NavigationRow(
          icon: "basket", title: "Shopping list",
          detail: k.list?.warnings.isEmpty == false
            ? "Review your dinners"
            : String(k.list?.shoppingListItems.filter { !$0.checked }.count ?? 0)
              + " items remaining"
        ) { store.go(.shopping) }.panel(13, tint: .sage)
      } else {
        NavigationRow(
          icon: "slider.horizontal.3", title: "Personalize your kitchen", detail: k.settings
        ) { store.show(.diet) }.panel(13, tint: .sage)
      }
      if !ideas.isEmpty {
        HStack {
          Text(plan == nil ? "Weeknight favorites" : "Picked for you").chefTitle()
          Spacer()
          Button("All recipes") { store.go(.recipes) }.font(.footnote.bold())
        }
        LazyVGrid(
          columns: Array(
            repeating: GridItem(.flexible(), spacing: 13, alignment: .top),
            count: type.isAccessibilitySize ? 1 : 2), spacing: 18
        ) {
          ForEach(ideas) { recipe in RecipeCard(recipe: recipe) }
        }
      }
      VStack(spacing: 12) {
        NavigationRow(icon: "carrot", title: "My pantry", detail: "Plan around ingredients on hand")
        { store.show(.pantry) }
        Divider()
        NavigationRow(
          icon: "bubble.left", title: "Ask myChef", detail: "Find a dinner or change your plan"
        ) { store.show(.companion) }
      }.panel()
      Text("Prices and nutrition are estimates. Recipe images are illustrations.").hint()
    }.onChange(of: k.plan?.id) { _, _ in selected = nil }
  }
  @ViewBuilder func hero(_ r: Recipe) -> some View {
    let e = current
    let done = current.map { plan?.finished($0) == true } ?? false
    let title =
      done
      ? "Dinner recorded"
      : e == nil
        ? "Dinner spotlight"
        : e?.date == KitchenFormat.day()
          ? "Tonight's dinner" : KitchenFormat.date(e?.date ?? "", weekday: true) + " dinner"
    VStack(alignment: .leading, spacing: 11) {
      HStack {
        if e == nil && spotlight.count > 1 {
          ForEach([-1, 1], id: \.self) { n in
            Button {
              slide = (slide + spotlight.count + n) % spotlight.count
            } label: {
              Image(systemName: n < 0 ? "arrow.left" : "arrow.right").font(
                .subheadline.weight(.medium)
              )
              .frame(width: 38, height: 38).background(.black.opacity(0.48), in: Circle()).overlay {
                Circle().strokeBorder(.white.opacity(0.5))
              }
            }.accessibilityLabel(n < 0 ? "Previous featured dinner" : "Next featured dinner")
          }
        }
        Spacer()
        FavoriteButton(recipe: r)
      }
      Spacer(minLength: 92)
      Label(title, systemImage: "fork.knife").overline().foregroundStyle(Color.honey)
      Text(r.name).font(.titleFace(.largeTitle)).tracking(-0.9).fixedSize(
        horizontal: false, vertical: true)
      ViewThatFits(in: .horizontal) {
        HStack(spacing: 13) { metadata(r, e) }
        VStack(alignment: .leading, spacing: 5) { metadata(r, e) }
      }.font(.caption.weight(.semibold))
      if let e, let plan {
        if let warning = plan.leftoverWarnings?[e.id] {
          Text(warning).font(.footnote.weight(.medium))
          Button("Cook fresh") { store.show(.swap(e)) }.buttonStyle(.chef(.gold))
        } else if (!r.dinner || r.fitsPlan == false) && !done {
          Text("This dinner conflicts with your saved settings.").font(.footnote.weight(.medium))
          Button("Review plan") { store.go(.planner) }.buttonStyle(.chef(.gold))
        } else if !plan.sourceReady(e) {
          Button("Cook the original batch first") { store.go(.planner) }.buttonStyle(.chef(.gold))
        } else {
          HStack {
            Button(
              done
                ? "View record"
                : plan.progress?[e.id] != nil
                  ? "Resume cooking" : e.leftover ? "Serve leftovers" : "Start cooking"
            ) { store.show(.cook(e)) }.buttonStyle(.chef(.gold))
            Button("Recipe") { store.show(.recipe(r)) }.buttonStyle(.chef(.glass))
          }
        }
      } else {
        ViewThatFits(in: .horizontal) {
          HStack { actions(r) }
          VStack { actions(r) }
        }
      }
    }.padding(18).frame(maxWidth: .infinity, minHeight: 351, alignment: .bottomLeading)
      .foregroundStyle(.white)
      .background {
        GeometryReader { proxy in
          FoodImage(name: r.image, height: proxy.size.height, radius: 0)
            .frame(width: proxy.size.width)
            .overlay {
              LinearGradient(
                stops: [
                  .init(color: .black.opacity(0.02), location: 0),
                  .init(color: .black.opacity(0.1), location: 0.24),
                  .init(color: .black.opacity(0.66), location: 0.54),
                  .init(color: .black.opacity(0.87), location: 1),
                ], startPoint: .top, endPoint: .bottom)
            }
        }
      }.clipShape(RoundedRectangle(cornerRadius: 25, style: .continuous))
  }
  @ViewBuilder private func actions(_ r: Recipe) -> some View {
    Button("View recipe") { store.show(.recipe(r)) }.buttonStyle(.chef(.gold))
    Button("Plan my week") { store.show(.newPlan(nil, nil)) }.buttonStyle(.chef(.glass))
  }
  @ViewBuilder private func metadata(_ r: Recipe, _ e: Entry?) -> some View {
    Label(e?.leftover == true ? "Reheat" : "\(r.prepTimeMinutes) min", systemImage: "clock")
    let n = e?.servings ?? r.baseServings
    Label(n == 1 ? "1 serving" : "\(n) servings", systemImage: "person.2")
    if let n = r.nutrition { Label("\(n.kcal) kcal", systemImage: "flame") }
  }
}

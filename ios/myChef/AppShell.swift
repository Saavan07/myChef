import SwiftUI

struct AppShell: View {
  @Environment(KitchenStore.self) private var store
  @Environment(\.scenePhase) private var scene
  @State private var showGuide = false
  @State private var recovering = false
  var body: some View {
    @Bindable var state = store
    ZStack {
      Color.paper.ignoresSafeArea()
      if let kitchen = store.kitchen {
        TabView(selection: $state.tab) {
          ForEach(KitchenTab.allCases, id: \.self) { tab in
            NavigationStack {
              screen(tab, kitchen)
                .toolbar(.hidden, for: .navigationBar)
                .refreshable { await store.refreshQuietly() }
            }
            .tabItem { Label(tab.rawValue, systemImage: tab.icon) }.tag(tab)
            .badge(
              tab == .shopping
                ? (kitchen.list?.shoppingListItems.filter { !$0.checked }.count ?? 0) : 0)
          }
        }
        .tint(.pine)
        .overlay(alignment: .top) { if store.sheet == nil { KitchenStatus() } }
        .sheet(item: $state.sheet, onDismiss: { store.route = [] }) { target in
          NavigationStack(path: $state.route) {
            detail(target)
              .navigationDestination(for: Destination.self) { destination in detail(destination) }
              .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                  Button {
                    store.close()
                  } label: {
                    Image(systemName: "xmark")
                  }.accessibilityLabel("Close").disabled(store.busy)
                }
              }
          }.overlay(alignment: .top) { KitchenStatus() }
            .presentationDragIndicator(.visible)
            .interactiveDismissDisabled(store.busy)
            .tint(.pine)
            .alert("Check your kitchen", isPresented: alert(true)) {
              Button("OK", role: .cancel) { store.failure = nil }
            } message: {
              Text(store.failure ?? "")
            }
        }
      } else {
        VStack(spacing: 14) {
          Image("Brand").resizable().frame(width: 70, height: 70).clipShape(
            RoundedRectangle(cornerRadius: 17))
          Text("myChef").font(.titleFace(.largeTitle)).foregroundStyle(Color.pine)
          if store.busy {
            ProgressView("Opening your kitchen")
          } else {
            Button("Try again") { Task { await store.start() } }.buttonStyle(
              .chef(.pine, compact: true))
            if !store.connected {
              Button("Restore from backup") { recovering = true }
                .sheet(isPresented: $recovering) {
                  NavigationStack {
                    BackupScreen(recovery: true).toolbar {
                      ToolbarItem(placement: .topBarTrailing) {
                        Button("Close") { recovering = false }.disabled(store.busy)
                      }
                    }
                  }.interactiveDismissDisabled(store.busy)
                    .alert("Check your kitchen", isPresented: alert(false)) {
                      Button("OK", role: .cancel) { store.failure = nil }
                    } message: {
                      Text(store.failure ?? "")
                    }
                }
            }
          }
        }
      }
    }.task { await store.start() }
      .alert("Check your kitchen", isPresented: alert(false)) {
        Button("OK", role: .cancel) { store.failure = nil }
      } message: {
        Text(store.failure ?? "")
      }
      .onChange(of: scene) { _, phase in
        if phase == .active && store.sheet == nil { Task { await store.refreshQuietly() } }
      }
      .onChange(of: store.tab) { _, _ in
        if store.sheet == nil { Task { await store.refreshQuietly() } }
      }
  }
  private func alert(_ inside: Bool) -> Binding<Bool> {
    Binding(
      get: { store.failure != nil && (store.sheet != nil) == inside },
      set: { if !$0 { store.failure = nil } })
  }
  @ViewBuilder private func screen(_ tab: KitchenTab, _ k: Kitchen) -> some View {
    switch tab {
    case .today: TodayScreen(k: k)
    case .planner: PlannerScreen(k: k)
    case .recipes: RecipesScreen(k: k)
    case .shopping: ShoppingScreen(k: k)
    case .more: MoreScreen(k: k)
    }
  }
  @ViewBuilder private func detail(_ d: Destination) -> some View {
    if let k = store.kitchen {
      switch d {
      case .account: AccountScreen(k: k)
      case .login, .register, .recover: AuthScreen(mode: d)
      case .diet: DietScreen(k: k)
      case .privacy: PrivacyScreen()
      case .security: SecurityScreen(k: k)
      case .backup: BackupScreen()
      case .recipe(let r): RecipeScreen(r: k.recipe(r.id) ?? r)
      case .newPlan(let r, let meal): PlanForm(k: k, recipe: r, again: meal)
      case .schedule(let r, let meal): ScheduleScreen(k: k, dish: r, again: meal)
      case .swap(let e): SwapScreen(k: k, entry: e)
      case .manage: ManagePlan(k: k)
      case .studio(let c): StudioScreen(k: k, initial: c)
      case .companion: CompanionScreen(k: k)
      case .savings: CompanionScreen(k: k, savings: true)
      case .cook(let entry): CookScreen(entry: entry)
      case .pantry: PantryScreen(k: k)
      case .stockList: StockListScreen(k: k)
      case .stock(let id): StockForm(k: k, stock: k.pantry.first { $0.id == id }, extra: false)
      case .extra: StockForm(k: k, stock: nil, extra: true)
      case .prices: PricesScreen(k: k)
      case .stores: StoresScreen(k: k)
      case .journal: JournalScreen(k: k)
      case .meal(let meal): MealScreen(meal: k.history.first { $0.id == meal.id } ?? meal)
      case .friends: FriendsScreen(k: k)
      case .portable(let code): OpenCode(k: k, initial: code)
      case .share(let target): ShareScreen(k: k, target: target)
      case .sharedList(let id): SharedListScreen(id: id)
      }
    }
  }
}
struct KitchenStatus: View {
  @Environment(KitchenStore.self) var store
  var body: some View {
    if store.busy {
      ProgressView().padding(9).background(.regularMaterial, in: Circle()).padding(.top, 5)
        .allowsHitTesting(false)
    } else if let toast = store.toast {
      Text(toast).font(.subheadline.weight(.semibold)).foregroundStyle(.white).padding(
        .horizontal, 17
      ).padding(.vertical, 13)
        .background(Color.forest, in: RoundedRectangle(cornerRadius: 20)).padding(.horizontal, 20)
        .padding(.top, 10)
        .shadow(color: .black.opacity(0.09), radius: 9, y: 4).allowsHitTesting(false)
        .accessibilityAddTraits(.isStaticText)
    }
  }
}
struct TopLine: View {
  @Environment(KitchenStore.self) private var store
  var body: some View {
    HStack(spacing: 10) {
      Image("Brand").resizable().frame(width: 34, height: 34).clipShape(
        RoundedRectangle(cornerRadius: 8)
      ).accessibilityHidden(true)
      Text("myChef").font(.titleFace(.title)).tracking(-1.1).foregroundStyle(Color.pine)
      Spacer(minLength: 1)
      Button {
        store.show(.companion)
      } label: {
        Image(systemName: "bubble.left.and.text.bubble.right").font(.title3).frame(
          width: 40, height: 44)
      }.accessibilityLabel("Ask myChef")
      Button {
        store.show(.account)
      } label: {
        if store.connected {
          Text(String((store.kitchen?.username ?? "K").prefix(1)).uppercased()).font(.headline)
            .frame(width: 39, height: 39).background(Color.sage, in: Circle())
        } else {
          Image(systemName: "person").font(.body.weight(.medium)).frame(width: 39, height: 39)
            .background(Color.sage, in: Circle())
        }
      }.accessibilityLabel("Kitchen settings")
    }.foregroundStyle(Color.pine)
  }
}

struct MoreScreen: View {
  @Environment(KitchenStore.self) private var store
  let k: Kitchen
  var body: some View {
    ChefScroll {
      TopLine()
      Text("Your kitchen").pageTitle()
      VStack(alignment: .leading, spacing: 12) {
        NavigationRow(icon: "carrot", title: "Pantry", detail: "\(k.pantry.count) ingredients") {
          store.show(.pantry)
        }
        Divider()
        NavigationRow(
          icon: "book.closed", title: "Cooking journal",
          detail: k.history.count == 1 ? "1 meal recorded" : "\(k.history.count) meals recorded"
        ) { store.show(.journal) }
        Divider()
        NavigationRow(
          icon: "person.2", title: "Friends",
          detail: store.isMember
            ? "Meals, messages and shared shopping" : "Connect a kitchen to share meals"
        ) { store.show(.friends) }
        Divider()
        NavigationRow(icon: "fork.knife", title: "Build a bowl", detail: "Start from what you have")
        { store.show(.studio(nil)) }
      }.panel()
      VStack(spacing: 12) {
        NavigationRow(icon: "slider.horizontal.3", title: "Dietary settings", detail: k.settings) {
          store.show(.diet)
        }
        Divider()
        NavigationRow(icon: "tag", title: "Price book", detail: "\(k.prices.count) observations") {
          store.show(.prices)
        }
        Divider()
        NavigationRow(icon: "map", title: "Find groceries") { store.show(.stores) }
        Divider()
        NavigationRow(icon: "person.crop.circle", title: "Kitchen settings", detail: k.username) {
          store.show(.account)
        }
        Divider()
        NavigationRow(icon: "hand.raised", title: "About & privacy") { store.show(.privacy) }
      }.panel()
    }
  }
}

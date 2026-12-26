import Foundation
import StoreKit

/// The one-time unlock (StoreKit 2). The page shows the offer (offerUnlock in index.html) and asks this to buy, restore
/// or look up the price; the answers go back through onAnswer. On only once the app is free: ios/release.json's
/// first_free_build (UnlockRule). The answer is kept in the keychain, so the app knows it offline and from its first frame.
@MainActor
final class Store {
    static let shared = Store()

    let firstFree = UnlockRule.firstFree(Bundle.main.object(forInfoDictionaryKey: "KWFirstFreeBuild") as? String)
    var isOn: Bool { firstFree != nil }
    /// what the page is told: full, price and result (kingWalkStore in index.html)
    var onAnswer: (([String: Any]) -> Void)?

    private static let key = "unlock"
    private let productID = (Bundle.main.bundleIdentifier ?? "") + ".unlock"
    private var state = UnlockRule.State(rawValue: String(data: SharedStore.read(Store.key) ?? Data(), encoding: .utf8) ?? "") ?? .unknown
    private var product: Product?
    private var updates: Task<Void, Never>?

    /// true, false, or null while the App Store hasn't answered, as JavaScript
    var fullLiteral: String { state == .unknown ? "null" : state == .locked ? "false" : "true" }

    func start() {
        guard isOn, updates == nil else { return }
        // purchases made elsewhere: another device, Ask to Buy approved, a refund
        updates = Task { [weak self] in
            for await update in Transaction.updates {
                if case .verified(let transaction) = update { await transaction.finish() }
                await self?.refresh()
            }
        }
        Task { await refresh(); await loadPrice() }
    }

    /// a message from the page: buy, restore or price
    func handle(_ action: String) {
        guard isOn else { return }
        Task {
            if action == "buy" { await buy() } else if action == "restore" { await restore() } else { await loadPrice() }
        }
    }

    /// restoring: the player asked, so the answer says whether anything was found (in one message: the page thanks them on it)
    private func refresh(restoring: Bool = false) async {
        guard let firstFree else { return }
        var owned = false
        for await entitlement in Transaction.currentEntitlements {
            if case .verified(let t) = entitlement, t.productID == productID, t.revocationDate == nil { owned = true }
        }
        var early: Bool?
        if !owned, case .verified(let app)? = try? await AppTransaction.shared {
            early = UnlockRule.boughtEarly(originalBuild: app.originalAppVersion, production: app.environment == .production, firstFree: firstFree)
        }
        let next = UnlockRule.next(state, owned: owned, early: early)
        if next != state {
            state = next
            SharedStore.write(Store.key, Data(next.rawValue.utf8))
        }
        answer(!restoring ? nil : state == .bought || state == .early ? "restored" : "none")
    }

    private func answer(_ result: String?) {
        var out: [String: Any] = [:]
        if state != .unknown { out["full"] = state != .locked }
        if let product { out["price"] = product.displayPrice }
        if let result { out["result"] = result }
        onAnswer?(out)
    }

    private func loadPrice() async {
        if product == nil { product = try? await Product.products(for: [productID]).first }
        answer(nil)
    }

    private func buy() async {
        if product == nil { product = try? await Product.products(for: [productID]).first }
        guard let product else { return answer("failed") }
        do {
            switch try await product.purchase() {
            case .success(.verified(let transaction)):
                await transaction.finish()
                state = .bought
                SharedStore.write(Store.key, Data(state.rawValue.utf8))
                answer("bought")
            case .success(.unverified): answer("failed")
            case .pending: answer("pending")
            case .userCancelled: answer("cancelled")
            @unknown default: answer("failed")
            }
        } catch {
            answer("failed")
        }
    }

    private func restore() async {
        do { try await AppStore.sync() } catch StoreKitError.userCancelled { return answer("cancelled") } catch { return answer("failed") }
        await refresh(restoring: true)
    }
}

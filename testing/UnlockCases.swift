// Runs ios/KingWalk/UnlockRule.swift: who keeps everything when the app becomes free.
// swiftc ios/KingWalk/UnlockRule.swift testing/UnlockCases.swift -o /tmp/unlock && /tmp/unlock
@main
enum UnlockCases {
    static func main() {
        var bad = 0
        func check(_ ok: Bool, _ what: String) { if !ok { bad += 1; print("FAIL \(what)") } }
        let free = 2701150000
        func early(_ build: String, production: Bool = true) -> Bool {
            UnlockRule.boughtEarly(originalBuild: build, production: production, firstFree: free)
        }
        check(early("2611162307"), "a buyer of the first version keeps everything")
        check(early("2612230301"), "a buyer of the last paid version keeps everything")
        check(!early("2701150000") && !early("2702010900"), "the first free build and later ones don't")
        check(!early("1.0", production: false), "TestFlight and App Review (always 1.0) see the free app")
        check(!early("2611162307", production: false), "a test receipt never counts as a buyer")
        check(!early("") && !early("1.0"), "a build that isn't a number isn't a buyer")

        check(UnlockRule.firstFree("2701150000") == free, "the setting is read")
        check(UnlockRule.firstFree("") == nil && UnlockRule.firstFree(nil) == nil && UnlockRule.firstFree("1.1.0") == nil
              && UnlockRule.firstFree("$(KW_FIRST_FREE_BUILD)") == nil, "no setting: the app sells and locks nothing")

        check(UnlockRule.next(.unknown, owned: false, early: nil) == .unknown, "offline on the first launch: nothing is locked")
        check(UnlockRule.next(.early, owned: false, early: nil) == .early, "an early buyer offline keeps everything")
        check(UnlockRule.next(.bought, owned: false, early: nil) == .bought, "a buyer offline keeps the unlock")
        check(UnlockRule.next(.unknown, owned: false, early: true) == .early, "an early buyer is recognized")
        check(UnlockRule.next(.locked, owned: true, early: nil) == .bought, "a purchase unlocks")
        check(UnlockRule.next(.bought, owned: false, early: false) == .locked, "a refund locks again")
        check(UnlockRule.next(.bought, owned: false, early: true) == .early, "a refund to an early buyer changes nothing")
        check(UnlockRule.next(.unknown, owned: false, early: false) == .locked, "a new free player starts locked")
        print(bad == 0 ? "unlock rule: all passed" : "\(bad) failed")
        if bad > 0 { fatalError() }
    }
}

import Foundation

/// Who keeps everything when the app becomes free: anyone whose first build is older than the first free one. Build
/// numbers are the UTC date and time they were made (yyMMddHHmm, .github/workflows/ios.yml), so older is smaller.
/// Kept apart from Store so it compiles alone: the Test workflow runs it on testing/UnlockCases.swift, as TestFlight
/// can't (Apple's test environment gives everyone the first version "1.0").
enum UnlockRule {
    enum State: String {
        case early      // bought the app when it cost money
        case bought     // bought the unlock
        case locked     // neither
        case unknown    // the App Store hasn't answered yet: nothing is locked
    }

    /// the first free build as Info.plist has it (KWFirstFreeBuild, from ios/release.json's first_free_build); nil when
    /// the app isn't free, and then it sells nothing and locks nothing
    static func firstFree(_ setting: String?) -> Int? {
        guard let s = setting?.trimmingCharacters(in: .whitespaces), s.count == 10, let n = Int(s), n > 0 else { return nil }
        return n
    }

    static func boughtEarly(originalBuild: String, production: Bool, firstFree: Int) -> Bool {
        guard production, let build = Int(originalBuild) else { return false }
        return build < firstFree
    }

    /// owned: the unlock is among the player's purchases. early: what the App Store says about their first build, or nil
    /// when it couldn't be asked (offline), which changes nothing already known.
    static func next(_ now: State, owned: Bool, early: Bool?) -> State {
        if owned { return .bought }
        guard let early else { return now }
        if early { return .early }
        return .locked
    }
}

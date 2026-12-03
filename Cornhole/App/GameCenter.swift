import GameKit
import UIKit
import WebKit

/// Game Center: signs the player in (most iPhone owners already are), posts their career to the leaderboards and
/// opens Apple's leaderboard screen. The web game hears about the player through window.__gcPlayer.
///
/// It also runs live matches: the game asks to find a player in the same court (a Game Center player group), and
/// the two phones then pass small JSON messages (throws, final bag spots) through the match.
///
/// Leaderboard IDs must match the ones created in App Store Connect (Features > Game Center).
final class GameCenter: NSObject, GKGameCenterControllerDelegate, GKMatchDelegate {
    static let leaderboards = [
        "stars": "com.lawnchairgames.cornhole.stars",            // total career stars
        "wins": "com.lawnchairgames.cornhole.wins",              // career wins
        "fourBaggers": "com.lawnchairgames.cornhole.fourbaggers", // 4-baggers thrown
    ]

    weak var webView: WKWebView?
    private var started = false
    private var match: GKMatch?
    private var searching = false

    /// iOS's sign-in screen, kept so a tap on "Sign in" or Rankings can show it again later.
    private var signInSheet: UIViewController?
    private var signInError: Error?
    /// Set when the player tapped something that needs Game Center, so the sign-in screen is shown as soon as iOS has it.
    private var wantsSignIn = false
    /// Started quietly (at launch): iOS's sign-in screen is kept for later instead of popping up over the game. The game
    /// asks during its welcome tour, or the player taps Sign in in Settings or opens Rankings.
    private var quiet = false

    /// Call once the page has loaded (silent: iOS shows its sign-in sheet itself the first time). The game calls
    /// signIn() when the player taps "Sign in" in Settings or opens Rankings while signed out.
    func authenticate(quiet: Bool = false) {
        guard !started else { reportPlayer(); return }
        started = true
        self.quiet = quiet
        GKLocalPlayer.local.authenticateHandler = { [weak self] viewController, error in
            guard let self else { return }
            self.signInSheet = viewController
            self.signInError = error
            if let viewController {
                if !self.quiet || self.wantsSignIn { // (quiet: keep it until the player asks to sign in)
                    Self.topViewController()?.present(viewController, animated: true)
                    self.signInSheet = nil
                }
            } else if self.wantsSignIn, !GKLocalPlayer.local.isAuthenticated {
                self.explainSignIn()
            }
            if GKLocalPlayer.local.isAuthenticated { self.wantsSignIn = false }
            self.reportPlayer()
        }
    }

    /// The player asked to sign in: show iOS's sign-in screen if it is available, otherwise say how to sign in.
    func signIn() {
        if GKLocalPlayer.local.isAuthenticated { reportPlayer(); return }
        wantsSignIn = true
        if !started { authenticate(); return } // the sheet (or an error) arrives in the handler
        if let sheet = signInSheet {
            signInSheet = nil
            Self.topViewController()?.present(sheet, animated: true)
        } else {
            explainSignIn()
        }
    }

    /// iOS shows its Game Center sign-in screen only once per launch. After that (or if Game Center is off on the
    /// phone), the player signs in from the iPhone's Settings app; this offers to take them there.
    private func explainSignIn() {
        wantsSignIn = false
        let notRecognized = (signInError as NSError?).map { $0.domain == GKErrorDomain && $0.code == GKError.Code.gameUnrecognized.rawValue } ?? false
        let message = notRecognized
            ? "Game Center doesn't recognise this app yet. It needs Game Center turned on for the app in App Store Connect."
            : "Open the Settings app, tap Game Center, and sign in with your Apple Account. Then come back to the game."
        let alert = UIAlertController(title: "Sign in to Game Center", message: message, preferredStyle: .alert)
        if !notRecognized, let url = URL(string: UIApplication.openSettingsURLString) {
            alert.addAction(UIAlertAction(title: "Open Settings", style: .default) { _ in UIApplication.shared.open(url) })
        }
        alert.addAction(UIAlertAction(title: notRecognized ? "OK" : "Not Now", style: .cancel))
        DispatchQueue.main.async { Self.topViewController()?.present(alert, animated: true) }
    }

    /// Body is JSON from the game, e.g. {"stars": 42, "wins": 7, "fourBaggers": 1}.
    func submit(_ json: String) {
        guard GKLocalPlayer.local.isAuthenticated,
              let data = json.data(using: .utf8),
              let values = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
        for (key, id) in Self.leaderboards {
            guard let value = (values[key] as? NSNumber)?.intValue, value > 0 else { continue }
            GKLeaderboard.submitScore(value, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [id]) { _ in }
        }
    }

    func showLeaderboards() {
        guard GKLocalPlayer.local.isAuthenticated else { signIn(); return }
        // iOS shows (and closes) its own Game Center leaderboards. The older full-screen controller could close without
        // telling the app on newer iOS, leaving an invisible layer over the game that swallowed every tap.
        clearStalePresentation()
        GKAccessPoint.shared.trigger(state: .leaderboards) {}
    }

    func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }

    /// If a Game Center screen closed without dismissing its controller, it would sit (invisible) over the game and block
    /// every tap. Dismiss anything left over that isn't actually on screen any more.
    func clearStalePresentation() {
        guard let root = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).flatMap({ $0.windows }).first(where: { $0.isKeyWindow })?.rootViewController,
              let presented = root.presentedViewController, presented is GKGameCenterViewController || presented.view.window == nil || presented.view.alpha == 0 else { return }
        root.dismiss(animated: false)
    }

    // MARK: Seasons

    /// Season leagues: one recurring (monthly) leaderboard per title, e.g. com.lawnchairgames.cornhole.season.t0 for Rookie.
    /// {"op":"submit","title":2,"points":57} posts this month's points.
    /// {"op":"result","title":2} / {"op":"standings","title":2} load every score in last month's / this month's league
    /// and hand them to the game (window.__seasonEntries), which splits the league into groups of 100 or fewer the
    /// same way on every phone and ranks you within your group.
    func season(_ body: String) {
        guard let data = body.data(using: .utf8),
              let msg = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let op = msg["op"] as? String,
              let title = (msg["title"] as? NSNumber)?.intValue, (0...20).contains(title) else { return }
        let id = "com.lawnchairgames.cornhole.season.t\(title)"
        guard GKLocalPlayer.local.isAuthenticated else { if op != "submit" { sendEntries(op, [], me: "") }; return }
        if op == "submit", let points = (msg["points"] as? NSNumber)?.intValue {
            // context: when you joined this season (seconds in), so every phone fills groups in the same join order
            let joined = (msg["joined"] as? NSNumber)?.intValue ?? 0
            GKLeaderboard.submitScore(points, context: max(0, joined), player: GKLocalPlayer.local, leaderboardIDs: [id]) { _ in }
            return
        }
        GKLeaderboard.loadLeaderboards(IDs: [id]) { [weak self] boards, _ in
            guard let self, let board = boards?.first else { self?.sendEntries(op, [], me: ""); return }
            if op == "result" {
                board.loadPreviousOccurrence { previous, _ in
                    guard let previous else { self.sendEntries(op, [], me: ""); return }
                    self.loadAll(previous) { self.sendEntries(op, $0, me: GKLocalPlayer.local.gamePlayerID) }
                }
            } else {
                self.loadAll(board) { self.sendEntries(op, $0, me: GKLocalPlayer.local.gamePlayerID) }
            }
        }
    }

    /// Every entry on a leaderboard, 100 at a time (capped at 20,000 players).
    private func loadAll(_ board: GKLeaderboard, from start: Int = 1, into list: [[Any]] = [], done: @escaping ([[Any]]) -> Void) {
        board.loadEntries(for: .global, timeScope: .allTime, range: NSRange(location: start, length: 100)) { [weak self] _, entries, total, _ in
            let more = list + (entries ?? []).map { [$0.player.gamePlayerID, $0.score, $0.player.displayName, $0.context] }
            if let entries, !entries.isEmpty, more.count < total, more.count < 20_000 { self?.loadAll(board, from: start + 100, into: more, done: done) }
            else { done(more) }
        }
    }

    private func sendEntries(_ op: String, _ entries: [[Any]], me: String) {
        guard let data = try? JSONSerialization.data(withJSONObject: ["op": op, "me": me, "entries": entries]),
              let json = String(data: data, encoding: .utf8) else { return }
        callJS("window.__seasonEntries && window.__seasonEntries(\(json))")
    }

    // MARK: Live matches

    /// Body is JSON from the game: {"op":"find","group":3}, {"op":"cancel"}, {"op":"send","data":"..."} or {"op":"leave"}.
    func net(_ body: String) {
        guard let data = body.data(using: .utf8),
              let msg = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let op = msg["op"] as? String else { return }
        switch op {
        case "find": find(group: (msg["group"] as? NSNumber)?.intValue ?? 0)
        case "cancel":
            searching = false
            GKMatchmaker.shared().cancel()
        case "send":
            if let text = msg["data"] as? String, let match {
                try? match.sendData(toAllPlayers: Data(text.utf8), with: .reliable)
            }
        case "leave": endMatch()
        default: break
        }
    }

    private func find(group: Int) {
        endMatch()
        guard GKLocalPlayer.local.isAuthenticated else { sendToGame(["t": "nomatch"]); return } // play a CPU instead
        let request = GKMatchRequest()
        request.minPlayers = 2
        request.maxPlayers = 2
        request.playerGroup = group // only players at the same court
        searching = true
        GKMatchmaker.shared().findMatch(for: request) { [weak self] match, error in
            DispatchQueue.main.async {
                guard let self, self.searching else { match?.disconnect(); return }
                guard let match, error == nil else { self.searching = false; self.sendToGame(["t": "nomatch"]); return }
                self.searching = false
                self.match = match
                match.delegate = self
                if match.expectedPlayerCount == 0 { self.matched(match) }
            }
        }
    }

    private func matched(_ match: GKMatch) {
        guard let opponent = match.players.first else { return }
        // Both phones agree on who sets up the match: the lower player ID hosts.
        let host = GKLocalPlayer.local.gamePlayerID < opponent.gamePlayerID
        sendToGame(["t": "matched", "host": host, "name": opponent.displayName])
    }

    private func endMatch() {
        match?.delegate = nil
        match?.disconnect()
        match = nil
    }

    func match(_ match: GKMatch, player: GKPlayer, didChange state: GKPlayerConnectionState) {
        DispatchQueue.main.async { [weak self] in
            guard let self, match === self.match else { return }
            switch state {
            case .connected: if match.expectedPlayerCount == 0 { self.matched(match) }
            case .disconnected: self.sendToGame(["t": "left"]); self.endMatch()
            default: break
            }
        }
    }

    func match(_ match: GKMatch, didFailWithError error: Error?) {
        DispatchQueue.main.async { [weak self] in self?.sendToGame(["t": "left"]); self?.endMatch() }
    }

    /// The opponent's message is handed to the game as a quoted string and parsed there, never run as code.
    func match(_ match: GKMatch, didReceive data: Data, fromRemotePlayer player: GKPlayer) {
        guard let text = String(data: data, encoding: .utf8), text.count < 200_000,
              let quoted = try? JSONSerialization.data(withJSONObject: [text]),
              let array = String(data: quoted, encoding: .utf8) else { return }
        callJS("(function(){ try { var m = JSON.parse(\(array)[0]); window.__net && window.__net(m); } catch (e) {} })()")
    }

    private func sendToGame(_ object: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: object), let json = String(data: data, encoding: .utf8) else { return }
        callJS("window.__net && window.__net(\(json))")
    }

    private func reportPlayer() {
        let player = GKLocalPlayer.local
        guard player.isAuthenticated else { callJS("window.__gcPlayer && window.__gcPlayer(null)"); return }
        // persistent is false while the game isn't set up for Game Center in App Store Connect: the IDs are then temporary
        let info: [String: Any] = ["name": player.displayName, "id": player.gamePlayerID, "persistent": player.scopedIDsArePersistent()]
        guard let data = try? JSONSerialization.data(withJSONObject: info), let json = String(data: data, encoding: .utf8) else { return }
        callJS("window.__gcPlayer && window.__gcPlayer(\(json))")
        // the career saved in their Game Center account (a new iPhone or iPad picks up where they left off)
        CareerStore.fetchFromGameCenter { [weak self] saved in
            self?.callJS("window.__cloudCareer && window.__cloudCareer(\(saved))")
        }
        // The player's Game Center photo, if they have one: sent as a small PNG data URL for their default avatar.
        player.loadPhoto(for: .small) { [weak self] image, _ in
            guard let image, let png = image.pngData(), png.count < 400_000 else { return }
            let url = "data:image/png;base64," + png.base64EncodedString()
            self?.callJS("window.__gcPhoto && window.__gcPhoto('\(url)')")
        }
    }

    private func callJS(_ script: String) {
        DispatchQueue.main.async { [weak self] in self?.webView?.evaluateJavaScript(script, completionHandler: nil) }
    }

    private static func topViewController() -> UIViewController? {
        let window = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }
        var top = window?.rootViewController
        while let presented = top?.presentedViewController { top = presented }
        return top
    }
}

import AppKit
import ApplicationServices

let documents = [
    ("Levantamiento de campo", "/diagrams/a7f84031-db86-43ab-9d51-9095f060095c"),
    ("Muestras antiguas", "/diagrams/legacy-diagram-number-42"),
    ("Revisión de sitio", "/templates/ec19309b-48fc-4b90-a429-09d157166d02")
]

let origin = CommandLine.arguments[1]
let archive = CommandLine.arguments[2]
guard ProcessInfo.processInfo.environment["RUNNER_ENVIRONMENT"] == "github-hosted",
      AXIsProcessTrusted(), CGPreflightPostEventAccess() else {
    fatalError("Requires an ephemeral GitHub runner with GUI automation enabled")
}
guard let safari = NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Safari").first,
      let url = safari.bundleURL,
      let version = Bundle(url: url)?.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String else {
    fatalError("Safari is unavailable")
}
let app = AXUIElementCreateApplication(safari.processIdentifier)
print("Native Safari", version)

func attribute(_ item: AXUIElement, _ key: String) -> AnyObject? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(item, key as CFString, &value) == .success else { return nil }
    return value
}

func role(_ item: AXUIElement) -> String { attribute(item, "AXRole") as? String ?? "" }
func text(_ item: AXUIElement) -> String {
    for key in ["AXTitle", "AXDescription", "AXValue"] {
        if let value = attribute(item, key) as? String, !value.isEmpty {
            // Ignore the zero-width space preceding MUI start icons.
            let padding = CharacterSet.whitespacesAndNewlines.union(CharacterSet(charactersIn: "\u{200B}"))
            return value.trimmingCharacters(in: padding)
        }
    }
    return ""
}

func tree(_ item: AXUIElement, _ depth: Int = 0) -> [AXUIElement] {
    let children = attribute(item, depth == 0 ? "AXWindows" : "AXChildren") as? [AXUIElement] ?? []
    if depth > 32 { return [] }
    return [item] + children.flatMap { tree($0, depth + 1) }
}

func wait(_ label: String, _ check: (AXUIElement) -> Bool) -> AXUIElement {
    let limit = Date().addingTimeInterval(12)
    repeat {
        if let node = tree(app).first(where: check) {
            print("UI TEST", label, role(node), text(node))
            fflush(stdout)
            return node
        }
        Thread.sleep(forTimeInterval: 0.25)
    } while Date() < limit
    fatalError("Not found: \(label)")
}

func labelled(_ label: String) -> AXUIElement {
    wait(label) { text($0).contains(label) }
}

func page(_ path: String) {
    _ = wait(path) { role($0) == "AXWebArea" && (attribute($0, "AXURL") as? URL)?.absoluteString == origin + path }
}

func press(_ label: String) {
    let node = wait(label) {
        ["AXButton", "AXPopUpButton"].contains(role($0))
            && text($0) == label && (attribute($0, "AXEnabled") as? Bool != false)
    }
    guard AXUIElementPerformAction(node, kAXPressAction as CFString) == .success else { fatalError(label) }
}

func key(_ code: CGKeyCode, _ flags: CGEventFlags = []) {
    guard NSWorkspace.shared.frontmostApplication?.processIdentifier == safari.processIdentifier else {
        fatalError("Lost Safari focus")
    }
    for down in [true, false] {
        let event = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: down)!
        event.flags = flags
        event.post(tap: .cghidEventTap)
    }
    Thread.sleep(forTimeInterval: 0.9)
}

func verifyInventory() {
    let expected = documents.map { "Open " + $0.0 }.sorted()
    let limit = Date().addingTimeInterval(12)
    repeat {
        let buttons = tree(app).filter { role($0) == "AXButton" }.map(text)
        if buttons.filter({ $0.hasPrefix("Open ") }).sorted() == expected {
            print("UI TEST Verified three unique library entries")
            return
        }
        Thread.sleep(forTimeInterval: 0.25)
    } while Date() < limit
    fatalError("Library contents differ from the original ZIP")
}

page("/")
press("My diagrams")
_ = labelled("This browser has no saved diagrams yet")
_ = labelled("This browser cannot connect folders")
for result in ["3 imported", "This import was already applied"] {
    press("Import file")
    _ = wait("Open panel") { role($0) == "AXSheet" && text($0).lowercased() == "open" }
    key(5, [.maskCommand, .maskShift]) // Go to Folder
    NSPasteboard.general.clearContents()
    guard NSPasteboard.general.setString(archive, forType: .string) else { fatalError("Cannot paste fixture path") }
    key(9, .maskCommand) // Paste
    key(36) // Select
    key(36) // Open
    NSPasteboard.general.clearContents()
    press("Apply import")
    _ = labelled(result)
    press("Back to My diagrams")
    verifyInventory()
}

for (name, path) in documents {
    press("Open " + name)
    page(path)
    key(15, .maskCommand) // Reload
    page(path)
    _ = wait(name) { role($0) == "AXHeading" && text($0) == name }
    press("My diagrams")
    verifyInventory()
}

// snap <res dir> <js file> <out.png>: runs a script in the overlay page and saves the data URL it returns
import AppKit
import WebKit
@MainActor final class D: NSObject, WKNavigationDelegate {
  var web: WKWebView!; let a = CommandLine.arguments
  override init() { super.init()
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 480, height: 480)); web.navigationDelegate = self
    let u = URL(fileURLWithPath: a[1]); web.loadFileURL(u.appendingPathComponent("overlay.html"), allowingReadAccessTo: u)
  }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    let js = try! String(contentsOfFile: a[2], encoding: .utf8)
    web.evaluateJavaScript(js) { [a] r, e in
      if let e { print("ERR", (e as NSError).userInfo); exit(1) }
      let s = r as! String
      if s.hasPrefix("data:") { try! Data(base64Encoded: String(s.split(separator: ",")[1]))!.write(to: URL(fileURLWithPath: a[3])); print("saved") } else { print(s) }
      exit(0)
    }
  }
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let d = MainActor.assumeIsolated { D() }
DispatchQueue.main.asyncAfter(deadline: .now() + 60) { print("timeout"); exit(1) }
app.run(); _ = d

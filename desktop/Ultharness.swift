import AppKit
import CryptoKit
import Security
import WebKit
import UserNotifications

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, UNUserNotificationCenterDelegate, WKScriptMessageHandler {
    private let gatewayControl = UUID().uuidString + UUID().uuidString
    private let desktopToken = UUID().uuidString + UUID().uuidString
    private var editorDirty = false
    private var terminalActive = false
    private var checkingUpdates = false
    private let keychainService = "local.ultharness.gateway"
    private var window: NSWindow!
    private var webView: WKWebView!
    private var engine: Process?
    private var services: [Process] = []
    private var notificationTimer: Timer?
    private var taskStatuses: [String: String] = [:]
    private var notificationsPrimed = false
    private var notificationPollPending = false
    private var output = ""
    private var log: FileHandle?
    private var baseURL: URL?
    private var dataFolder: URL!
    private var ownsEngine = false
    private var quitting = false
    private var smokeFinished = false
    private let smoke = CommandLine.arguments.contains("--smoke-test")

    func applicationDidFinishLaunching(_ notification: Notification) {
        do {
            let override = ProcessInfo.processInfo.environment["ULTHARNESS_DESKTOP_DATA_DIR"]
            dataFolder = override.map { URL(fileURLWithPath: $0, isDirectory: true) } ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Ultharness", isDirectory: true)
            try FileManager.default.createDirectory(at: dataFolder, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            let logURL = dataFolder.appendingPathComponent("desktop.log")
            if let size = try? logURL.resourceValues(forKeys: [.fileSizeKey]).fileSize, size > 2_000_000 {
                let previous = dataFolder.appendingPathComponent("desktop.previous.log")
                try? FileManager.default.removeItem(at: previous)
                try FileManager.default.moveItem(at: logURL, to: previous)
            }
            if !FileManager.default.fileExists(atPath: logURL.path) { FileManager.default.createFile(atPath: logURL.path, contents: nil, attributes: [.posixPermissions: 0o600]) }
            log = try FileHandle(forWritingTo: logURL)
            try log?.seekToEnd()
            UNUserNotificationCenter.current().delegate = self
            configureMenus()
            if !smoke {
                notificationTimer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
                    Task { @MainActor in self?.pollTaskNotifications() }
                }
            }
            let configuration = WKWebViewConfiguration()
            configuration.userContentController.add(self, name: "gatewayCredential")
            configuration.userContentController.add(self, name: "editorDirty")
            configuration.userContentController.add(self, name: "terminalActive")
            webView = WKWebView(frame: .zero, configuration: configuration)
            webView.navigationDelegate = self
            webView.uiDelegate = self
            webView.underPageBackgroundColor = NSColor(calibratedRed: 0.067, green: 0.09, blue: 0.15, alpha: 1)
            window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1380, height: 900), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
            window.delegate = self
            window.title = "Ultharness"
            window.minSize = NSSize(width: 760, height: 540)
            window.backgroundColor = NSColor(calibratedRed: 0.067, green: 0.09, blue: 0.15, alpha: 1)
            window.appearance = NSAppearance(named: .darkAqua)
            window.titlebarAppearsTransparent = true
            window.tabbingMode = .disallowed
            window.contentView = webView
            window.center()
            window.makeKeyAndOrderFront(nil)
            window.setFrameAutosaveName("UltharnessMainWindow")
            NSApp.activate(ignoringOtherApps: true)
            webView.loadHTMLString("<body style='background:#141a2b;color:#bddaf4;font:18px -apple-system;padding:60px'>Opening Ultharness…</body>", baseURL: nil)
            startEngine()
            DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
                guard let self, self.baseURL == nil else { return }
                self.fail("The local engine did not start. Check desktop.log in the app data folder.")
            }
        } catch { fail(error.localizedDescription) }
    }

    private func item(_ title: String, _ action: Selector, _ key: String = "") -> NSMenuItem {
        let result = NSMenuItem(title: title, action: action, keyEquivalent: key)
        result.target = self
        return result
    }

    private struct Gateway: Decodable {
        let id: String?
        let name: String?
        let baseUrl: String
        let locked: Bool?
    }

    private struct WorkspaceGateways: Decodable {
        let routing: Gateway
        let integrations: [Gateway]
    }

    private func workspaceGateways() async throws -> WorkspaceGateways {
        guard let baseURL else { throw desktopError("The workspace is still starting.") }
        let (data, response) = try await URLSession.shared.data(from: baseURL.appendingPathComponent("api/state"))
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw desktopError("Could not read gateway settings.") }
        return try JSONDecoder().decode(WorkspaceGateways.self, from: data)
    }

    private func desktopError(_ message: String) -> NSError {
        NSError(domain: "Ultharness", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }

    private func keychainQuery(_ endpoint: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: keychainService,
         kSecAttrAccount as String: endpoint]
    }

    private func gatewayKey(_ endpoint: String) -> String? {
        var query = keychainQuery(endpoint)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private func storeGatewayKey(_ key: String?, endpoint: String) throws {
        var query = keychainQuery(endpoint)
        let status: OSStatus
        if let key {
            let data = Data(key.utf8)
            let update = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
            if update == errSecItemNotFound {
                query[kSecValueData as String] = data
                status = SecItemAdd(query as CFDictionary, nil)
            } else { status = update }
        } else {
            let deletion = SecItemDelete(query as CFDictionary)
            status = deletion == errSecItemNotFound ? errSecSuccess : deletion
        }
        guard status == errSecSuccess else {
            throw desktopError(SecCopyErrorMessageString(status, nil) as String? ?? "Keychain error \(status)")
        }
    }

    private func sendGatewayKey(_ key: String?, endpoint: String) async throws {
        guard let baseURL else { throw desktopError("The workspace is still starting.") }
        var request = URLRequest(url: baseURL.appendingPathComponent("api/desktop/keychain"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(desktopToken, forHTTPHeaderField: "X-Ultharness-Desktop")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["endpoint": endpoint, "key": key as Any? ?? NSNull()])
        let (_, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw desktopError("The workspace rejected the credential update. Check that the endpoint is still configured.") }
    }

    private func restoreGatewayKeys() async {
        guard let state = try? await workspaceGateways() else { return }
        let gateways = state.routing.locked == true ? [state.routing] : [state.routing] + state.integrations
        for endpoint in Set(gateways.map(\.baseUrl)) {
            if let key = gatewayKey(endpoint) { try? await sendGatewayKey(key, endpoint: endpoint) }
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              let baseURL, let url = message.frameInfo.request.url,
              url.scheme == baseURL.scheme, url.host == baseURL.host, url.port == baseURL.port else { return }
        if message.name == "terminalActive", let active = message.body as? Bool {
            terminalActive = active
            return
        }
        if message.name == "editorDirty", let dirty = message.body as? Bool {
            editorDirty = dirty
            window.isDocumentEdited = dirty
            return
        }
        guard message.name == "gatewayCredential", let id = message.body as? String else { return }
        Task {
            do {
                let state = try await workspaceGateways()
                let gateway = id == "current" ? state.routing : state.integrations.first { $0.id == id }
                guard let gateway, state.routing.locked != true || id == "current" else { throw desktopError("This gateway is unavailable.") }
                let secret = NSSecureTextField(frame: NSRect(x: 0, y: 0, width: 360, height: 24))
                secret.placeholderString = "Gateway API key"
                let alert = NSAlert()
                alert.messageText = "Manage gateway key"
                alert.informativeText = "Save a key for \(gateway.baseUrl). Connections sharing this exact endpoint share its key."
                alert.accessoryView = secret
                alert.addButton(withTitle: "Save to Keychain")
                alert.addButton(withTitle: "Cancel")
                alert.addButton(withTitle: "Remove Keychain Key")
                alert.window.initialFirstResponder = secret
                let button = alert.runModal()
                guard button == .alertFirstButtonReturn || button == .alertThirdButtonReturn else { return }
                let value = secret.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
                let key = button == .alertThirdButtonReturn ? nil : value
                if let key, key.isEmpty || key.count > 4096 || key.contains(where: \.isNewline) {
                    throw desktopError("Enter a nonempty API key on one line.")
                }
                try storeGatewayKey(key, endpoint: gateway.baseUrl)
                try await sendGatewayKey(key, endpoint: gateway.baseUrl)
                showMessage(key == nil ? "Keychain key removed" : "Keychain key saved", "The workspace credential has been updated.")
            } catch { showMessage("Gateway key update", error.localizedDescription) }
        }
    }

    private struct LatestRelease: Decodable {
        struct Asset: Decodable {
            let name: String
            let browser_download_url: URL
            let digest: String?
        }
        let tag_name: String
        let assets: [Asset]
    }

    private func showMessage(_ title: String, _ detail: String) {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = detail
        alert.runModal()
    }

    @objc private func checkForUpdates() {
        guard !checkingUpdates else { return }
        checkingUpdates = true
        Task {
            defer { checkingUpdates = false }
            do {
                let endpoint = URL(string: "https://api.github.com/repos/atulvjd/ultharness/releases/latest")!
                var request = URLRequest(url: endpoint, timeoutInterval: 20)
                request.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
                let (data, response) = try await URLSession.shared.data(for: request)
                guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw desktopError("GitHub did not return a release. Check your connection and try again.") }
                let release = try JSONDecoder().decode(LatestRelease.self, from: data)
                let version = String(release.tag_name.dropFirst(release.tag_name.hasPrefix("v") ? 1 : 0))
                guard version.range(of: #"^[0-9]+\.[0-9]+\.[0-9]+$"#, options: .regularExpression) != nil else {
                    throw desktopError("The latest release has an unsupported version format.")
                }
                let installed = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
                guard version.compare(installed, options: .numeric) == .orderedDescending else {
                    return showMessage("Ultharness is up to date", "Installed version \(installed).")
                }
                #if arch(arm64)
                let architecture = "arm64"
                #else
                let architecture = "x64"
                #endif
                let name = "Ultharness-\(version)-\(architecture).dmg"
                guard let asset = release.assets.first(where: { $0.name == name }),
                      asset.browser_download_url.absoluteString == "https://github.com/atulvjd/ultharness/releases/download/\(release.tag_name)/\(name)",
                      let digest = asset.digest, digest.range(of: #"^sha256:[a-f0-9]{64}$"#, options: .regularExpression) != nil else {
                    throw desktopError("The release has no matching Mac installer with a SHA-256 digest.")
                }
                let panel = NSSavePanel()
                panel.title = "Download Ultharness \(version)"
                panel.nameFieldStringValue = name
                panel.message = "Download and verify the installer, then reveal it in Finder."
                guard panel.runModal() == .OK, let destination = panel.url else { return }
                let (temporary, downloadResponse) = try await URLSession.shared.download(from: asset.browser_download_url)
                defer { try? FileManager.default.removeItem(at: temporary) }
                guard (downloadResponse as? HTTPURLResponse)?.statusCode == 200 else { throw desktopError("The installer download failed.") }
                let actual = try await Task.detached {
                    let handle = try FileHandle(forReadingFrom: temporary)
                    defer { try? handle.close() }
                    var hash = SHA256()
                    while let chunk = try handle.read(upToCount: 1024 * 1024), !chunk.isEmpty { hash.update(data: chunk) }
                    return "sha256:" + hash.finalize().map { String(format: "%02x", $0) }.joined()
                }.value
                guard actual == digest else { throw desktopError("The downloaded installer could not be verified.") }
                try Data(contentsOf: temporary, options: .mappedIfSafe).write(to: destination, options: .atomic)
                NSWorkspace.shared.activateFileViewerSelecting([destination])
            } catch { showMessage("Update check", error.localizedDescription) }
        }
    }

    private func configureMenus() {
        let bar = NSMenu()
        let appItem = NSMenuItem(); let appMenu = NSMenu()
        appMenu.addItem(item("About Ultharness", #selector(about)))
        appMenu.addItem(item("Check for Updates…", #selector(checkForUpdates)))
        appMenu.addItem(item("Enable Task Notifications…", #selector(enableNotifications)))
        appMenu.addItem(.separator())
        appMenu.addItem(item("Quit Ultharness", #selector(quit), "q"))
        appItem.submenu = appMenu; bar.addItem(appItem)
        let fileItem = NSMenuItem(); let fileMenu = NSMenu(title: "File")
        fileMenu.addItem(item("Quick Ask…", #selector(newAsk), "n"))
        fileMenu.addItem(item("New Build Mission…", #selector(newBuild)))
        fileMenu.addItem(.separator())
        fileMenu.addItem(item("Save Active File", #selector(saveActiveFile), "s"))
        fileMenu.addItem(item("Connect Project Folder…", #selector(connectFolder), "o"))
        fileMenu.addItem(item("Open App Data Folder", #selector(openData)))
        fileMenu.addItem(item("Open Desktop Log", #selector(openLog)))
        fileItem.submenu = fileMenu; bar.addItem(fileItem)
        let editItem = NSMenuItem(); let editMenu = NSMenu(title: "Edit")
        for (title, action, key) in [("Undo", "undo:", "z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] {
            editMenu.addItem(NSMenuItem(title: title, action: Selector(action), keyEquivalent: key))
        }
        editItem.submenu = editMenu; bar.addItem(editItem)
        let viewItem = NSMenuItem(); let viewMenu = NSMenu(title: "View")
        viewMenu.addItem(item("Overview", #selector(showOverview), "1"))
        viewMenu.addItem(item("Tasks", #selector(showTasks), "2"))
        viewMenu.addItem(item("Apps & Gateways", #selector(showIntegrations), "3"))
        viewMenu.addItem(item("Token Usage", #selector(showUsage), "4"))
        viewMenu.addItem(item("Projects", #selector(showProjects), "5"))
        viewMenu.addItem(.separator())
        viewMenu.addItem(item("Reload Workspace", #selector(reload), "r"))
        viewItem.submenu = viewMenu; bar.addItem(viewItem)
        let servicesItem = NSMenuItem(); let servicesMenu = NSMenu(title: "Model Services")
        servicesMenu.addItem(item("Model Connections…", #selector(showIntegrations)))
        servicesMenu.addItem(item("Start Installed OmniRoute", #selector(startGateway)))
        servicesMenu.addItem(item("Start Installed Ollama", #selector(startOllama)))
        servicesItem.submenu = servicesMenu; bar.addItem(servicesItem)
        NSApp.mainMenu = bar
    }

    @objc private func enableNotifications() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, error in
            Task { @MainActor in
                let alert = NSAlert()
                alert.messageText = granted ? "Task notifications enabled" : "Task notifications are unavailable"
                alert.informativeText = error?.localizedDescription ?? (granted ? "Ultharness will notify you of task completion, failures and approvals while running." : "Allow Ultharness notifications in macOS System Settings → Notifications.")
                alert.runModal()
            }
        }
    }

    private func pollTaskNotifications() {
        guard baseURL != nil, webView != nil, !notificationPollPending else { return }
        notificationPollPending = true
        webView.evaluateJavaScript("window.ultharnessTaskStatuses || null") { [weak self] result, _ in
            guard let self else { return }
            self.notificationPollPending = false
            guard let tasks = result as? [[String: String]] else { return }
            for task in tasks {
                guard let id = task["id"], let status = task["status"] else { continue }
                let previous = self.taskStatuses[id]
                self.taskStatuses[id] = status
                guard self.notificationsPrimed, previous != status,
                      ["done", "failed", "approval"].contains(status) else { continue }
                let content = UNMutableNotificationContent()
                content.title = status == "done" ? "Task completed" : status == "failed" ? "Task needs attention" : "Approval needed"
                content.body = task["title"] ?? "Ultharness task"
                content.sound = .default
                content.userInfo = ["taskId": id]
                UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id + "-" + status, content: content, trigger: nil))
            }
            self.notificationsPrimed = true
        }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let taskID = response.notification.request.content.userInfo["taskId"] as? String
        Task { @MainActor in
            self.window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
            if let taskID, let data = try? JSONSerialization.data(withJSONObject: taskID, options: [.fragmentsAllowed]), let encoded = String(data: data, encoding: .utf8) {
                _ = try? await self.webView.evaluateJavaScript("window.dispatchEvent(new CustomEvent('ultharness-open-task', {detail: \(encoded)}))")
            }
        }
        completionHandler()
    }

    private func environment() -> [String: String] {
        var env = ProcessInfo.processInfo.environment
        let home = FileManager.default.homeDirectoryForCurrentUser
        let resources = Bundle.main.resourceURL!
        var paths = [resources.appendingPathComponent("runtime").path, "/opt/homebrew/bin", "/usr/local/bin", home.appendingPathComponent(".local/bin").path]
        let versions = home.appendingPathComponent(".nvm/versions/node")
        if let entries = try? FileManager.default.contentsOfDirectory(at: versions, includingPropertiesForKeys: nil) {
            paths += entries.sorted { $0.lastPathComponent.localizedStandardCompare($1.lastPathComponent) == .orderedDescending }.map { $0.appendingPathComponent("bin").path }
        }
        paths += (env["PATH"] ?? "/usr/bin:/bin:/usr/sbin:/sbin").components(separatedBy: ":")
        env["PATH"] = Array(NSOrderedSet(array: paths)) .compactMap { $0 as? String }.joined(separator: ":")
        return env
    }

    private func startEngine() {
        let resources = Bundle.main.resourceURL!
        let node = resources.appendingPathComponent("runtime/node")
        let entry = resources.appendingPathComponent("app/desktop/server-entry.mjs")
        guard FileManager.default.isExecutableFile(atPath: node.path), FileManager.default.fileExists(atPath: entry.path) else { fail("The bundled Node runtime or application files are missing. Reinstall Ultharness."); return }
        var env = environment()
        env["ULTHARNESS_GATEWAY_CONTROL"] = gatewayControl
        env["ULTHARNESS_DESKTOP_CONTROL"] = desktopToken
        env["ULTHARNESS_DATA"] = dataFolder.appendingPathComponent("workspace").path
        env["ULTHARNESS_ROOT"] = ProcessInfo.processInfo.environment["ULTHARNESS_DESKTOP_ROOT"] ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Documents").path
        let process = Process()
        process.executableURL = node
        process.arguments = ["--env-file-if-exists=\(dataFolder.appendingPathComponent("settings.env").path)", entry.path]
        process.environment = env
        process.currentDirectoryURL = dataFolder
        let pipe = Pipe(); process.standardOutput = pipe
        process.standardError = log ?? FileHandle.standardError
        pipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            if data.isEmpty { handle.readabilityHandler = nil; return }
            DispatchQueue.main.async {
                guard let self else { return }
                try? self.log?.write(contentsOf: data)
                self.output += String(decoding: data, as: UTF8.self)
                while let newline = self.output.firstIndex(of: "\n") {
                    let line = String(self.output[..<newline]); self.output.removeSubrange(...newline)
                    if let bytes = line.data(using: .utf8), let ready = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any], ready["event"] as? String == "ultharness-ready", let port = ready["port"] as? Int, port > 0, port < 65536 {
                        self.showDashboard(URL(string: "http://127.0.0.1:\(port)")!)
                    }
                }
            }
        }
        process.terminationHandler = { [weak self] child in
            DispatchQueue.main.async { guard let self, !self.quitting else { return }; self.fail("The local engine stopped (exit \(child.terminationStatus)). Check the desktop log for details.") }
        }
        do { engine = process; ownsEngine = true; try process.run() }
        catch { fail(error.localizedDescription) }
    }

    private func showDashboard(_ url: URL) {
        guard baseURL == nil else { return }
        baseURL = url
        let control = WKUserScript(source: "if(location.origin === '\(url.absoluteString)') window.ultharnessGatewayControl = '\(gatewayControl)'", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        webView.configuration.userContentController.addUserScript(control)
        window.subtitle = "Private desktop workspace"
        Task {
            if !smoke { await restoreGatewayKeys() }
            webView.load(URLRequest(url: url))
        }
    }

    private func openProviderLink(_ url: URL) {
        if url.absoluteString == "https://openrouter.ai/settings/keys",
           let brave = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.brave.Browser") {
            NSWorkspace.shared.open([url], withApplicationAt: brave, configuration: NSWorkspace.OpenConfiguration())
        } else {
            NSWorkspace.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if navigationAction.targetFrame?.isMainFrame == false, url.scheme == "http", url.host == "127.0.0.1" { decisionHandler(.allow); return }
        if url.scheme == "about" { decisionHandler(.allow); return }
        if let base = baseURL, url.scheme == base.scheme, url.host == base.host, url.port == base.port { decisionHandler(.allow); return }
        if navigationAction.navigationType == .linkActivated, ["http", "https"].contains(url.scheme ?? "") { openProviderLink(url) }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, ["http", "https"].contains(url.scheme ?? "") { openProviderLink(url) }
        return nil
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let attachment = (navigationResponse.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition")?.lowercased().contains("attachment") == true
        decisionHandler(attachment ? .download : .allow)
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel(); panel.nameFieldStringValue = suggestedFilename
        panel.beginSheetModal(for: window) { result in
            guard result == .OK, let url = panel.url else { completionHandler(nil); return }
            do { if FileManager.default.fileExists(atPath: url.path) { try FileManager.default.removeItem(at: url) }; completionHandler(url) }
            catch { completionHandler(nil); self.fail(error.localizedDescription) }
        }
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) { fail("Report download failed: \(error.localizedDescription)") }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard smoke, baseURL != nil, !smokeFinished else { return }
        smokeFinished = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            webView.evaluateJavaScript("JSON.stringify({title:document.title, heading:document.querySelector('main h1')?.innerText || '', agentRows:document.querySelectorAll('.mission-team-member').length,glassStyles:!!document.querySelector('link[href=\"/workspace.css\"]')?.sheet,completionRing:!!document.querySelector('.completion-dial svg'),deliveryNavigation:!!document.querySelector('nav a[href=\"#deliveries\"]'),connectionsNavigation:!!document.querySelector('nav a[href=\"#connections\"]'),missionNavigation:!!document.querySelector('nav a[href=\"#live\"]'),integrationsNavigation:!!document.querySelector('nav a[href=\"#integrations\"]')})") { value, error in
                guard error == nil, let text = value as? String, let bytes = text.data(using: .utf8), let result = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any], (result["agentRows"] as? Int ?? 0) >= 4, result["glassStyles"] as? Bool == true, result["completionRing"] as? Bool == true, result["integrationsNavigation"] as? Bool == true, result["deliveryNavigation"] as? Bool == true, result["connectionsNavigation"] as? Bool == true, result["missionNavigation"] as? Bool == true else { self.fail("Desktop rendering check did not load the complete workspace."); return }
                try? bytes.write(to: self.dataFolder.appendingPathComponent("smoke-result.json"))
                webView.takeSnapshot(with: nil) { image, _ in
                    if let tiff = image?.tiffRepresentation, let bitmap = NSBitmapImageRep(data: tiff), let png = bitmap.representation(using: .png, properties: [:]) { try? png.write(to: self.dataFolder.appendingPathComponent("smoke.png")) }
                    print("ULTHARNESS_DESKTOP_SMOKE_OK \(text)")
                    NSApp.terminate(nil)
                }
            }
        }
    }

    private func fail(_ message: String) {
        if smoke { fputs("Ultharness desktop: \(message)\n", stderr); engine?.terminate(); exit(1) }
        let alert = NSAlert(); alert.messageText = "Ultharness needs attention"; alert.informativeText = message; alert.runModal()
    }
    @objc private func about() { NSApp.orderFrontStandardAboutPanel(nil) }
    @objc private func quit() { NSApp.terminate(nil) }
    @objc private func saveActiveFile() {
        webView.evaluateJavaScript("window.dispatchEvent(new Event('ultharness-save'))", completionHandler: nil)
    }
    private func confirmDiscard() -> Bool {
        guard editorDirty || terminalActive else { return true }
        let alert = NSAlert()
        alert.messageText = terminalActive ? "End active terminals?" : "Leave without saving files?"
        alert.informativeText = (terminalActive ? "Running shells and commands will stop. " : "") + (editorDirty ? "Local recovery may retain drafts. Recent or sensitive edits may be lost. Save files before leaving." : "")
        alert.addButton(withTitle: "Keep Editing")
        alert.addButton(withTitle: terminalActive ? (editorDirty ? "End and Leave" : "End Terminals") : "Leave Without Saving")
        guard alert.runModal() == .alertSecondButtonReturn else { return false }
        terminalActive = false
        editorDirty = false
        window.isDocumentEdited = false
        return true
    }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        confirmDiscard() ? .terminateNow : .terminateCancel
    }
    func windowShouldClose(_ sender: NSWindow) -> Bool { confirmDiscard() }
    @objc private func reload() {
        let endSessions = terminalActive
        guard confirmDiscard() else { return }
        if !endSessions { webView.reload(); return }
        webView.evaluateJavaScript("fetch('/api/editor/end-terminals',{method:'POST',headers:{'X-Ultharness-Control':window.ultharnessGatewayControl}}).then(()=>location.reload()); void 0", completionHandler: nil)
    }
    private func navigate(_ section: String) {
        webView.evaluateJavaScript("location.hash = '\(section)'", completionHandler: nil)
    }
    @objc private func showProjects() { navigate("projects") }
    @objc private func showOverview() { navigate("overview") }
    @objc private func showTasks() { navigate("tasks") }
    @objc private func showIntegrations() { navigate("integrations") }
    @objc private func showUsage() { navigate("usage") }
    @objc private func newAsk() { webView.evaluateJavaScript("document.querySelector('[data-action=\"new-ask\"]')?.click()", completionHandler: nil) }
    @objc private func newBuild() { webView.evaluateJavaScript("document.querySelector('[data-action=\"new-mission\"]')?.click()", completionHandler: nil) }
    @objc private func openData() { NSWorkspace.shared.open(dataFolder) }
    @objc private func openLog() { NSWorkspace.shared.open(dataFolder.appendingPathComponent("desktop.log")) }
    @objc private func connectFolder() {
        guard let base = baseURL else { return }
        let panel = NSOpenPanel(); panel.canChooseFiles = false; panel.canChooseDirectories = true; panel.allowsMultipleSelection = false; panel.canCreateDirectories = true; panel.prompt = "Connect Project"
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let folder = panel.url else { return }
            var request = URLRequest(url: base.appendingPathComponent("api/projects")); request.httpMethod = "POST"; request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try? JSONSerialization.data(withJSONObject: ["name": folder.lastPathComponent, "path": folder.path])
            URLSession.shared.dataTask(with: request) { _, response, error in
                DispatchQueue.main.async {
                    if let error { self.fail(error.localizedDescription) }
                    else if (response as? HTTPURLResponse)?.statusCode != 201 { self.fail("Could not connect this folder. Confirm that it is still available.") }
                    else { self.webView.load(URLRequest(url: URL(string: "\(base.absoluteString)/#projects")!)) }
                }
            }.resume()
        }
    }
    private func startService(_ name: String, arguments: [String], port: Int) {
        var request = URLRequest(url: URL(string: "http://127.0.0.1:\(port)")!); request.timeoutInterval = 1
        URLSession.shared.dataTask(with: request) { _, response, _ in
            DispatchQueue.main.async {
                if response != nil { if name == "omniroute" { self.showIntegrations() }; return }
                let env = self.environment(); let paths = (env["PATH"] ?? "").components(separatedBy: ":")
                guard let binary = paths.map({ URL(fileURLWithPath: $0).appendingPathComponent(name) }).first(where: { FileManager.default.isExecutableFile(atPath: $0.path) }) else { self.fail("Install \(name) separately to use this service. The dashboard and local checks work without it."); return }
                let process = Process(); process.executableURL = binary; process.arguments = arguments; process.currentDirectoryURL = FileManager.default.homeDirectoryForCurrentUser
                var serviceEnv = env; serviceEnv.removeValue(forKey: "OMNIROUTE_API_KEY"); serviceEnv.removeValue(forKey: "OMNIROUTE_BASE_URL"); serviceEnv["OMNIROUTE_SERVER_HOST"] = "127.0.0.1"; serviceEnv["OLLAMA_HOST"] = "127.0.0.1:11434"
                process.environment = serviceEnv; process.standardOutput = self.log; process.standardError = self.log
                do { try process.run(); self.services.append(process); if name == "omniroute" { DispatchQueue.main.asyncAfter(deadline: .now() + 4) { self.showIntegrations() } } }
                catch { self.fail(error.localizedDescription) }
            }
        }.resume()
    }
    @objc private func startGateway() { startService("omniroute", arguments: ["serve", "--no-open", "--no-tray"], port: 20128) }
    @objc private func startOllama() { startService("ollama", arguments: ["serve"], port: 11434) }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool { window?.makeKeyAndOrderFront(nil); return true }
    func applicationWillTerminate(_ notification: Notification) {
        notificationTimer?.invalidate()
        quitting = true
        for service in services where service.isRunning { service.terminate() }
        if ownsEngine, let engine, engine.isRunning {
            engine.terminate()
            let deadline = Date().addingTimeInterval(3)
            while engine.isRunning && Date() < deadline { Thread.sleep(forTimeInterval: 0.05) }
            if engine.isRunning { kill(engine.processIdentifier, SIGKILL) }
        }
        try? log?.close()
    }
}

@main
struct UltharnessApplication {
    @MainActor
    static func main() {
        let application = NSApplication.shared
        let delegate = AppDelegate()
        application.setActivationPolicy(.regular)
        application.delegate = delegate
        withExtendedLifetime(delegate) { application.run() }
    }
}

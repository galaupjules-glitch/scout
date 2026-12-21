// Upscaler — fenêtre Mac native (WKWebView) qui démarre son propre serveur
// local (empaqueté dans Resources/upscaler_server/) et affiche son interface.
//
// Même principe que Vexa (vexa-native/app/main.swift) :
//   - choix des vidéos (NSOpenPanel) et glisser-déposer depuis le Finder
//     gérés côté natif, plusieurs fichiers à la fois, sans limite. Comme
//     tout est sur le même Mac, on donne simplement le CHEMIN des vidéos au
//     serveur : rien n'est copié ni envoyé, l'original n'est jamais touché ;
//   - partage : menu de partage de macOS (AirDrop, Messages, Mail...) avec
//     TOUTES les vidéos sélectionnées d'un coup (NSSharingServicePicker).
// Pont JS -> natif : window.webkit.messageHandlers.upscaler.postMessage({action, ...})
import Cocoa
import WebKit

let PORT = 8767
let URL_LOCALE = URL(string: "http://127.0.0.1:\(PORT)/")!
let DOSSIER_SORTIES = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Documents/Upscaler/sorties").standardizedFileURL

func journaliser(_ message: String) {
    let formateur = DateFormatter()
    formateur.dateFormat = "HH:mm:ss.SSS"
    let ligne = "[\(formateur.string(from: Date()))] \(message)\n"
    print(ligne, terminator: "")
    guard let dossierLogs = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first?
        .appendingPathComponent("Logs") else { return }
    try? FileManager.default.createDirectory(at: dossierLogs, withIntermediateDirectories: true)
    let fichierLog = dossierLogs.appendingPathComponent("Upscaler.log")
    guard let donnees = ligne.data(using: .utf8) else { return }
    if let ecriture = try? FileHandle(forWritingTo: fichierLog) {
        ecriture.seekToEndOfFile()
        ecriture.write(donnees)
        try? ecriture.close()
    } else {
        try? donnees.write(to: fichierLog)
    }
}

// Glisser-déposer natif depuis le Finder : plusieurs fichiers d'un coup.
final class UpscalerWebView: WKWebView {
    weak var appDelegate: AppDelegate?

    func activerGlisserDeposer() {
        registerForDraggedTypes([.fileURL])
    }

    private func fichiersDepuis(_ sender: NSDraggingInfo) -> [URL] {
        let options: [NSPasteboard.ReadingOptionKey: Any] = [.urlReadingFileURLsOnly: true]
        return (sender.draggingPasteboard.readObjects(forClasses: [NSURL.self], options: options) as? [URL]) ?? []
    }

    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        return fichiersDepuis(sender).isEmpty ? super.draggingEntered(sender) : .copy
    }

    override func draggingUpdated(_ sender: NSDraggingInfo) -> NSDragOperation {
        return fichiersDepuis(sender).isEmpty ? super.draggingUpdated(sender) : .copy
    }

    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        let fichiers = fichiersDepuis(sender)
        if fichiers.isEmpty { return super.performDragOperation(sender) }
        journaliser("Glisser-déposer : \(fichiers.count) fichier(s)")
        appDelegate?.envoyerFichiersALaPage(fichiers)
        return true
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate,
                          WKDownloadDelegate, WKScriptMessageHandler {
    var window: NSWindow!
    var webView: UpscalerWebView!
    var serveur: Process?
    var pickerPartage: NSSharingServicePicker?  // retenu tant que le menu est ouvert

    func applicationDidFinishLaunching(_ notification: Notification) {
        journaliser("--- Lancement de l'Upscaler ---")
        demarrerServeur()

        let controleur = WKUserContentController()
        controleur.add(self, name: "upscaler")
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController = controleur

        webView = UpscalerWebView(frame: .zero, configuration: config)
        webView.appDelegate = self
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.activerGlisserDeposer()

        let ecran = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 900)
        let largeur = min(1000, ecran.width - 80)
        let hauteur = min(920, ecran.height - 80)
        let rect = NSRect(x: ecran.midX - largeur / 2, y: ecran.midY - hauteur / 2, width: largeur, height: hauteur)
        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "Upscaler"
        window.contentView = webView
        window.setFrameAutosaveName("UpscalerWindow")
        window.makeKeyAndOrderFront(nil)

        chargerPageQuandPrete()
        construireMenu()
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func applicationWillTerminate(_ notification: Notification) {
        serveur?.terminate()
    }

    // MARK: - Pont JS -> natif

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let corps = message.body as? [String: Any], let action = corps["action"] as? String else { return }
        journaliser("Message de la page : \(action)")
        switch action {
        case "choisir":
            ouvrirSelecteur()
        case "partager":
            let chemins = (corps["chemins"] as? [String]) ?? []
            partager(chemins: chemins, options: corps)
        default:
            break
        }
    }

    private func ouvrirSelecteur() {
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = true
        panel.canChooseDirectories = false
        panel.canChooseFiles = true
        panel.prompt = "Ajouter"
        panel.message = "Choisis une ou plusieurs vidéos (⌘ ou ⇧ pour en sélectionner plusieurs)"
        panel.begin { reponse in
            if reponse == .OK { self.envoyerFichiersALaPage(panel.urls) }
        }
    }

    func envoyerFichiersALaPage(_ urls: [URL]) {
        let liste = urls.map { ["chemin": $0.path, "nom": $0.lastPathComponent] }
        guard let donnees = try? JSONSerialization.data(withJSONObject: liste),
              let json = String(data: donnees, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.__fichiersNatifs && window.__fichiersNatifs(\(json))")
    }

    // Menu de partage macOS (AirDrop en tête) avec toutes les vidéos
    // sélectionnées. Seuls des fichiers du dossier de sortie de l'Upscaler
    // sont acceptés.
    private func partager(chemins: [String], options: [String: Any]) {
        let fichiers = chemins.map { URL(fileURLWithPath: $0).standardizedFileURL }.filter {
            $0.deletingLastPathComponent().path == DOSSIER_SORTIES.path
                && FileManager.default.fileExists(atPath: $0.path)
        }
        guard !fichiers.isEmpty else {
            appelerErreur("Aucune vidéo à partager (fichiers déplacés ou supprimés ?).")
            return
        }
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        let x = (options["x"] as? Double) ?? 0
        let y = (options["y"] as? Double) ?? 0
        let largeur = (options["width"] as? Double) ?? 0
        let hauteur = (options["height"] as? Double) ?? 0
        // Origine web en haut-à-gauche, AppKit en bas-à-gauche : on inverse Y.
        let rectVue = NSRect(x: x, y: webView.bounds.height - y - hauteur, width: largeur, height: hauteur)
        let picker = NSSharingServicePicker(items: fichiers)
        pickerPartage = picker
        picker.show(relativeTo: rectVue, of: webView, preferredEdge: .minY)
        journaliser("Menu de partage affiché pour \(fichiers.count) vidéo(s)")
    }

    private func appelerErreur(_ texte: String) {
        guard let donnees = try? JSONSerialization.data(withJSONObject: [texte]),
              let json = String(data: donnees, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.__erreurNative && window.__erreurNative.apply(null, \(json))")
    }

    // MARK: - Bouton « Télécharger » -> copie dans Téléchargements

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let url = navigationResponse.response.url
        let telechargement = (url?.path.hasPrefix("/fichier/") ?? false) && (url?.query?.contains("dl=1") ?? false)
        decisionHandler(telechargement || !navigationResponse.canShowMIMEType ? .download : .allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(navigationAction.shouldPerformDownload ? .download : .allow)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let dossier = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
            ?? FileManager.default.homeDirectoryForCurrentUser
        var destination = dossier.appendingPathComponent(suggestedFilename)
        let base = destination.deletingPathExtension().lastPathComponent
        let ext = destination.pathExtension
        var compteur = 1
        while FileManager.default.fileExists(atPath: destination.path) {
            destination = dossier.appendingPathComponent(ext.isEmpty ? "\(base) (\(compteur))" : "\(base) (\(compteur)).\(ext)")
            compteur += 1
        }
        completionHandler(destination)
    }

    func downloadDidFinish(_ download: WKDownload) {
        journaliser("Téléchargement terminé")
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        appelerErreur("Le téléchargement a échoué : \(error.localizedDescription)")
    }

    // MARK: - Serveur local

    private func demarrerServeur() {
        guard let exe = Bundle.main.path(forResource: "upscaler_server/Upscaler", ofType: nil) else {
            afficherErreur("Le serveur de l'Upscaler est introuvable dans l'application.")
            return
        }
        let process = Process()
        process.executableURL = URL(fileURLWithPath: exe)
        var env = ProcessInfo.processInfo.environment
        env["UPSCALER_NO_BROWSER"] = "1"
        env["UPSCALER_NATIF"] = "1"
        // Un Mac lancé depuis le Finder n'a pas Homebrew dans son PATH :
        // on l'ajoute pour profiter de ffmpeg/ffprobe s'ils sont installés.
        env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:" + (env["PATH"] ?? "/usr/bin:/bin")
        process.environment = env
        if let logs = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first?
            .appendingPathComponent("Logs/Upscaler-serveur.log") {
            FileManager.default.createFile(atPath: logs.path, contents: nil)
            if let sortie = try? FileHandle(forWritingTo: logs) {
                process.standardOutput = sortie
                process.standardError = sortie
            }
        }
        do {
            try process.run()
            serveur = process
        } catch {
            afficherErreur("Impossible de démarrer l'Upscaler : \(error.localizedDescription)")
        }
    }

    private func chargerPageQuandPrete(tentative: Int = 0) {
        var requete = URLRequest(url: URL_LOCALE)
        requete.timeoutInterval = 1
        URLSession.shared.dataTask(with: requete) { _, reponse, _ in
            DispatchQueue.main.async {
                if let http = reponse as? HTTPURLResponse, (200...399).contains(http.statusCode) {
                    self.webView.load(URLRequest(url: URL_LOCALE))
                } else if tentative < 150 {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
                        self.chargerPageQuandPrete(tentative: tentative + 1)
                    }
                } else {
                    self.afficherErreur("L'Upscaler n'a pas démarré à temps. Réessaie d'ouvrir l'application.")
                }
            }
        }.resume()
    }

    private func afficherErreur(_ message: String) {
        let alerte = NSAlert()
        alerte.messageText = "Upscaler"
        alerte.informativeText = message
        alerte.alertStyle = .warning
        alerte.runModal()
    }

    private func construireMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem(); main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Masquer Upscaler", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quitter Upscaler", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let editItem = NSMenuItem(); main.addItem(editItem)
        let edit = NSMenu(title: "Édition")
        edit.addItem(withTitle: "Copier", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Coller", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Tout sélectionner", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit

        let fenetreItem = NSMenuItem(); main.addItem(fenetreItem)
        let fenetre = NSMenu(title: "Fenêtre")
        fenetre.addItem(withTitle: "Réduire", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        fenetreItem.submenu = fenetre
        NSApp.mainMenu = main
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()

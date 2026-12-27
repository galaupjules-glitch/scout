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
        guard let corps = message.body as? [String: Any], let action = corps["action"] as? String else {
            journaliser("Message de la page illisible : \(message.body)")
            return
        }
        if action == "log" {
            journaliser("Page : \((corps["texte"] as? String) ?? "")")
            return
        }
        journaliser("Action demandée par la page : \(action)")
        let chemins = (corps["chemins"] as? [String]) ?? []
        switch action {
        case "choisir":
            ouvrirSelecteur(mode: (corps["mode"] as? String) ?? "video")
        case "airdrop":
            airdrop(chemins: chemins, options: corps)
        case "partager":
            partager(chemins: chemins, options: corps)
        case "finder":
            afficherDansFinder(chemins: chemins)
        case "telecharger":
            copierDansTelechargements(chemins: chemins)
        default:
            journaliser("Action inconnue : \(action)")
        }
    }

    private func ouvrirSelecteur(mode: String) {
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = true
        panel.canChooseDirectories = false
        panel.canChooseFiles = true
        panel.prompt = "Ajouter"
        panel.message = mode == "photo"
            ? "Choisis une ou plusieurs photos (⌘A pour tout sélectionner)"
            : "Choisis une ou plusieurs vidéos (⌘A pour tout sélectionner)"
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

    // Seuls des fichiers existants du dossier de sortie de l'Upscaler sont acceptés.
    private func fichiersValides(_ chemins: [String]) -> [URL] {
        let dossier = DOSSIER_SORTIES.resolvingSymlinksInPath().path
        let fichiers = chemins.map { URL(fileURLWithPath: $0).standardizedFileURL }.filter {
            $0.resolvingSymlinksInPath().deletingLastPathComponent().path == dossier
                && FileManager.default.fileExists(atPath: $0.path)
        }
        journaliser("\(fichiers.count)/\(chemins.count) fichier(s) valides pour l'action")
        if fichiers.isEmpty {
            repondre("Aucun fichier trouvé (déplacé ou supprimé ?). Dossier : Documents/Upscaler/sorties", erreur: true)
        }
        return fichiers
    }

    private func pluriel(_ n: Int) -> String { n > 1 ? "\(n) fichiers" : "le fichier" }

    // AirDrop direct : ouvre la fenêtre AirDrop de macOS sans passer par le
    // menu de partage (le plus fiable).
    private func airdrop(chemins: [String], options: [String: Any]) {
        let fichiers = fichiersValides(chemins)
        guard !fichiers.isEmpty else { return }
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        guard let service = NSSharingService(named: .sendViaAirDrop), service.canPerform(withItems: fichiers) else {
            journaliser("AirDrop indisponible, repli sur le menu de partage")
            repondre("AirDrop n'est pas disponible directement (Wi-Fi/Bluetooth coupés ?) : j'ouvre le menu de partage.", erreur: true)
            partager(chemins: chemins, options: options)
            return
        }
        service.perform(withItems: fichiers)
        journaliser("Fenêtre AirDrop ouverte pour \(fichiers.count) fichier(s)")
        repondre("AirDrop ouvert avec \(pluriel(fichiers.count)) : choisis l'appareil.")
    }

    // Menu de partage macOS (AirDrop, Messages, Mail...), ancré sur le bouton.
    private func partager(chemins: [String], options: [String: Any]) {
        let fichiers = fichiersValides(chemins)
        guard !fichiers.isEmpty else { return }
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        let x = (options["x"] as? NSNumber)?.doubleValue ?? 0
        let y = (options["y"] as? NSNumber)?.doubleValue ?? 0
        let largeur = max((options["width"] as? NSNumber)?.doubleValue ?? 1, 1)
        let hauteur = max((options["height"] as? NSNumber)?.doubleValue ?? 1, 1)
        let bornes = webView.bounds
        // Coordonnées de la page : origine en haut à gauche. On les convertit
        // selon le sens de la vue, puis on garde le rectangle DANS la fenêtre
        // (sinon macOS n'affiche pas le menu).
        var rect = NSRect(x: x, y: webView.isFlipped ? y : bornes.height - y - hauteur, width: largeur, height: hauteur)
        if !bornes.intersects(rect) || rect.minX < 0 || rect.minY < 0 || rect.maxX > bornes.maxX || rect.maxY > bornes.maxY {
            rect = NSRect(x: bornes.midX - 1, y: bornes.midY - 1, width: 2, height: 2)
        }
        let picker = NSSharingServicePicker(items: fichiers)
        pickerPartage = picker
        picker.show(relativeTo: rect, of: webView, preferredEdge: .minY)
        journaliser("Menu de partage affiché pour \(fichiers.count) fichier(s)")
    }

    private func afficherDansFinder(chemins: [String]) {
        let fichiers = fichiersValides(chemins)
        guard !fichiers.isEmpty else { return }
        NSWorkspace.shared.activateFileViewerSelecting(fichiers)
        journaliser("Finder ouvert sur \(fichiers.count) fichier(s)")
        repondre("Finder ouvert : \(pluriel(fichiers.count)) sélectionné(s).")
    }

    // « Télécharger » : copie dans le dossier Téléchargements (sans écraser).
    private func copierDansTelechargements(chemins: [String]) {
        let fichiers = fichiersValides(chemins)
        guard !fichiers.isEmpty else { return }
        let dossier = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Downloads")
        var copies: [URL] = []
        var echecs = 0
        for fichier in fichiers {
            var destination = dossier.appendingPathComponent(fichier.lastPathComponent)
            let base = destination.deletingPathExtension().lastPathComponent
            let ext = destination.pathExtension
            var compteur = 1
            while FileManager.default.fileExists(atPath: destination.path) {
                destination = dossier.appendingPathComponent(ext.isEmpty ? "\(base) (\(compteur))" : "\(base) (\(compteur)).\(ext)")
                compteur += 1
            }
            do {
                try FileManager.default.copyItem(at: fichier, to: destination)
                copies.append(destination)
            } catch {
                echecs += 1
                journaliser("Échec copie \(fichier.lastPathComponent) : \(error.localizedDescription)")
            }
        }
        if !copies.isEmpty { NSWorkspace.shared.activateFileViewerSelecting(copies) }
        if echecs > 0 {
            repondre("\(copies.count) copié(s) dans Téléchargements, \(echecs) en échec (voir ~/Library/Logs/Upscaler.log).", erreur: true)
        } else {
            repondre("\(copies.count > 1 ? "\(copies.count) fichiers copiés" : "Fichier copié") dans Téléchargements.")
        }
    }

    // Réponse visible dans la page (bandeau en bas de la fenêtre).
    private func repondre(_ texte: String, erreur: Bool = false) {
        journaliser("Réponse à la page : \(texte)")
        guard let donnees = try? JSONSerialization.data(withJSONObject: [texte]),
              let json = String(data: donnees, encoding: .utf8) else { return }
        let arguments = String(json.dropFirst().dropLast())
        webView.evaluateJavaScript("window.__retourNatif && window.__retourNatif(\(arguments), \(erreur ? "true" : "false"))")
    }

    private func appelerErreur(_ texte: String) {
        repondre(texte, erreur: true)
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

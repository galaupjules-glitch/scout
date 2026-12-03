// QCM Mac — bouton flottant toujours au premier plan.
// Clic : capture de l'écran -> Gemini (gratuit) -> bulle avec la ou les réponses.
// Glisser : déplace le bouton. Clic droit : menu (clé API, quitter).

import Cocoa

let MODELE = "gemini-flash-latest"
let CONSIGNE = """
Tu reçois une capture d'écran contenant une ou plusieurs questions à choix multiples (QCM). \
Lis chaque question et toutes ses propositions, puis trouve la ou les bonnes réponses \
(il peut y en avoir plusieurs par question). Réponds UNIQUEMENT avec les lettres/numéros des \
bonnes réponses suivis de leur texte court, par exemple « B — Paris » ou « A, C — 12 et 24 ». \
S'il y a plusieurs questions, une ligne par question : « Q1 : B — Paris ». Aucune explication. \
Si aucun QCM n'est visible, réponds « Aucun QCM détecté ».
"""
let CLE_DEFAULTS = "gemini_api_key"
let TAILLE_BOUTON: CGFloat = 64

// MARK: - Panneau flottant qui ne vole pas le focus

final class PanneauFlottant: NSPanel {
    init(rect: NSRect) {
        super.init(contentRect: rect, styleMask: [.borderless, .nonactivatingPanel],
                   backing: .buffered, defer: false)
        level = .statusBar
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        hidesOnDeactivate = false
    }
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

// MARK: - Le bouton rond (clic = analyser, glisser = déplacer)

final class VueBouton: NSView {
    var auClic: (() -> Void)?
    var menuClicDroit: NSMenu?
    var enCours = false { didSet { needsDisplay = true } }
    private var departSouris: NSPoint = .zero
    private var departFenetre: NSPoint = .zero
    private var aBouge = false

    override func draw(_ dirtyRect: NSRect) {
        let rond = NSBezierPath(ovalIn: bounds.insetBy(dx: 3, dy: 3))
        (enCours ? NSColor.systemOrange : NSColor.systemBlue).withAlphaComponent(0.92).setFill()
        rond.fill()
        NSColor.white.withAlphaComponent(0.9).setStroke()
        rond.lineWidth = 2
        rond.stroke()

        let texte = (enCours ? "…" : "QCM") as NSString
        let attributs: [NSAttributedString.Key: Any] = [
            .font: NSFont.boldSystemFont(ofSize: enCours ? 24 : 15),
            .foregroundColor: NSColor.white,
        ]
        let taille = texte.size(withAttributes: attributs)
        texte.draw(at: NSPoint(x: (bounds.width - taille.width) / 2,
                               y: (bounds.height - taille.height) / 2), withAttributes: attributs)
    }

    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override func mouseDown(with event: NSEvent) {
        departSouris = NSEvent.mouseLocation
        departFenetre = window?.frame.origin ?? .zero
        aBouge = false
    }

    override func mouseDragged(with event: NSEvent) {
        let p = NSEvent.mouseLocation
        let dx = p.x - departSouris.x, dy = p.y - departSouris.y
        if abs(dx) + abs(dy) > 4 { aBouge = true }
        if aBouge { window?.setFrameOrigin(NSPoint(x: departFenetre.x + dx, y: departFenetre.y + dy)) }
    }

    override func mouseUp(with event: NSEvent) {
        if aBouge {
            if let o = window?.frame.origin {
                UserDefaults.standard.set(NSStringFromPoint(o), forKey: "position_bouton")
            }
        } else if !enCours {
            auClic?()
        }
    }

    override func rightMouseDown(with event: NSEvent) {
        if let menu = menuClicDroit { NSMenu.popUpContextMenu(menu, with: event, for: self) }
    }
}

// MARK: - Bulle de réponse

final class Bulle: NSObject {
    private var panneau: PanneauFlottant?
    private var minuterie: Timer?

    func afficher(_ texte: String, pres ancre: NSRect, erreur: Bool = false) {
        fermer()
        let champ = NSTextField(wrappingLabelWithString: texte)
        champ.font = NSFont.systemFont(ofSize: 16, weight: .semibold)
        champ.textColor = erreur ? .systemRed : .labelColor
        champ.isSelectable = true
        champ.preferredMaxLayoutWidth = 380
        let tailleTexte = champ.fittingSize
        let marge: CGFloat = 14
        let taille = NSSize(width: min(tailleTexte.width, 380) + 2 * marge,
                            height: tailleTexte.height + 2 * marge)

        // À gauche du bouton si la place manque à droite.
        let ecran = NSScreen.screens.first { $0.frame.intersects(ancre) }?.visibleFrame
            ?? NSScreen.main?.visibleFrame ?? .zero
        var x = ancre.maxX + 8
        if x + taille.width > ecran.maxX { x = ancre.minX - 8 - taille.width }
        var y = ancre.midY - taille.height / 2
        y = max(ecran.minY + 4, min(y, ecran.maxY - taille.height - 4))

        let p = PanneauFlottant(rect: NSRect(origin: NSPoint(x: x, y: y), size: taille))
        let fond = NSVisualEffectView(frame: NSRect(origin: .zero, size: taille))
        fond.material = .popover
        fond.state = .active
        fond.wantsLayer = true
        fond.layer?.cornerRadius = 12
        fond.layer?.masksToBounds = true
        champ.frame = NSRect(x: marge, y: marge, width: taille.width - 2 * marge, height: tailleTexte.height)
        fond.addSubview(champ)
        let fermerAuClic = NSClickGestureRecognizer(target: self, action: #selector(clicFermer))
        fond.addGestureRecognizer(fermerAuClic)
        p.contentView = fond
        p.orderFrontRegardless()
        panneau = p

        minuterie = Timer.scheduledTimer(withTimeInterval: 30, repeats: false) { [weak self] _ in self?.fermer() }
    }

    @objc private func clicFermer() { fermer() }

    func fermer() {
        minuterie?.invalidate()
        panneau?.orderOut(nil)
        panneau = nil
    }
}

// MARK: - Application

final class Appli: NSObject, NSApplicationDelegate {
    private var panneau: PanneauFlottant!
    private var bouton: VueBouton!
    private let bulle = Bulle()

    func applicationDidFinishLaunching(_ notification: Notification) {
        let ecran = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 800)
        var origine = NSPoint(x: ecran.maxX - TAILLE_BOUTON - 20, y: ecran.midY)
        if let s = UserDefaults.standard.string(forKey: "position_bouton") { origine = NSPointFromString(s) }

        panneau = PanneauFlottant(rect: NSRect(origin: origine, size: NSSize(width: TAILLE_BOUTON, height: TAILLE_BOUTON)))
        bouton = VueBouton(frame: NSRect(x: 0, y: 0, width: TAILLE_BOUTON, height: TAILLE_BOUTON))
        bouton.auClic = { [weak self] in self?.analyser() }

        let menu = NSMenu()
        menu.addItem(withTitle: "Changer la clé API Gemini…", action: #selector(changerCle), keyEquivalent: "").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "Quitter QCM", action: #selector(quitter), keyEquivalent: "").target = self
        bouton.menuClicDroit = menu

        panneau.contentView = bouton
        panneau.orderFrontRegardless()

        if cleAPI() == nil { _ = demanderCle() }
    }

    // MARK: Clé API

    private func cleAPI() -> String? {
        let c = UserDefaults.standard.string(forKey: CLE_DEFAULTS)?.trimmingCharacters(in: .whitespacesAndNewlines)
        return (c?.isEmpty ?? true) ? nil : c
    }

    @objc private func changerCle() { _ = demanderCle() }
    @objc private func quitter() { NSApp.terminate(nil) }

    private func demanderCle() -> String? {
        NSApp.activate(ignoringOtherApps: true)
        let alerte = NSAlert()
        alerte.messageText = "Clé API Gemini (gratuite)"
        alerte.informativeText = "Crée-la sur aistudio.google.com/apikey puis colle-la ici (elle commence par AIza…)."
        let champ = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        champ.stringValue = cleAPI() ?? ""
        champ.placeholderString = "AIza…"
        alerte.accessoryView = champ
        alerte.addButton(withTitle: "Enregistrer")
        alerte.addButton(withTitle: "Annuler")
        alerte.window.initialFirstResponder = champ
        guard alerte.runModal() == .alertFirstButtonReturn else { return nil }
        let cle = champ.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cle.isEmpty else { return nil }
        UserDefaults.standard.set(cle, forKey: CLE_DEFAULTS)
        return cle
    }

    // MARK: Analyse

    private func analyser() {
        guard let cle = cleAPI() ?? demanderCle() else { return }
        bulle.fermer()
        bouton.enCours = true

        // On cache le bouton le temps de la capture pour qu'il ne masque pas le QCM.
        panneau.orderOut(nil)
        let indexEcran = (NSScreen.screens.firstIndex { $0.frame.intersects(panneau.frame) } ?? 0) + 1
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
            DispatchQueue.global(qos: .userInitiated).async {
                let image = self.capturerEcran(indexEcran: indexEcran)
                DispatchQueue.main.async {
                    self.panneau.orderFrontRegardless()
                    guard let image else {
                        self.terminer("Capture impossible. Autorise QCM dans Réglages Système → Confidentialité et sécurité → Enregistrement de l'écran, puis relance l'app.", erreur: true)
                        return
                    }
                    self.envoyerAGemini(image: image, cle: cle)
                }
            }
        }
    }

    /// Capture l'écran sur lequel se trouve le bouton, réduite à 1600 px, en JPEG.
    private func capturerEcran(indexEcran: Int) -> Data? {
        let chemin = NSTemporaryDirectory() + "qcm-capture.jpg"
        try? FileManager.default.removeItem(atPath: chemin)

        guard lancer("/usr/sbin/screencapture", ["-x", "-t", "jpg", "-D", String(indexEcran), chemin]) else { return nil }
        _ = lancer("/usr/bin/sips", ["-Z", "1600", chemin])
        return FileManager.default.contents(atPath: chemin)
    }

    private func lancer(_ executable: String, _ arguments: [String]) -> Bool {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: executable)
        p.arguments = arguments
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        do { try p.run() } catch { return false }
        p.waitUntilExit()
        return p.terminationStatus == 0
    }

    private func envoyerAGemini(image: Data, cle: String) {
        let corps: [String: Any] = [
            "systemInstruction": ["parts": [["text": CONSIGNE]]],
            "contents": [[
                "parts": [
                    ["inline_data": ["mime_type": "image/jpeg", "data": image.base64EncodedString()]],
                    ["text": "Donne la ou les bonnes réponses."],
                ],
            ]],
        ]
        var requete = URLRequest(url: URL(string: "https://generativelanguage.googleapis.com/v1beta/models/\(MODELE):generateContent")!)
        requete.httpMethod = "POST"
        requete.timeoutInterval = 60
        requete.setValue("application/json", forHTTPHeaderField: "Content-Type")
        requete.setValue(cle, forHTTPHeaderField: "x-goog-api-key")
        requete.httpBody = try? JSONSerialization.data(withJSONObject: corps)

        URLSession.shared.dataTask(with: requete) { donnees, _, erreur in
            let (texte, estErreur) = Appli.lireReponse(donnees: donnees, erreur: erreur)
            DispatchQueue.main.async { self.terminer(texte, erreur: estErreur) }
        }.resume()
    }

    private static func lireReponse(donnees: Data?, erreur: Error?) -> (String, Bool) {
        if let erreur { return ("Pas de connexion : \(erreur.localizedDescription)", true) }
        guard let donnees,
              let json = try? JSONSerialization.jsonObject(with: donnees) as? [String: Any]
        else { return ("Réponse illisible de Gemini.", true) }

        if let e = json["error"] as? [String: Any] {
            let message = e["message"] as? String ?? "erreur inconnue"
            let statut = e["status"] as? String ?? ""
            if statut == "RESOURCE_EXHAUSTED" { return ("Limite gratuite atteinte. Réessaie dans une minute.", true) }
            if message.contains("API key") { return ("Clé API invalide. Clic droit sur le bouton → Changer la clé.", true) }
            return ("Erreur Gemini : \(message)", true)
        }

        let candidats = json["candidates"] as? [[String: Any]]
        let parts = (candidats?.first?["content"] as? [String: Any])?["parts"] as? [[String: Any]] ?? []
        let texte = parts
            .filter { ($0["thought"] as? Bool) != true }
            .compactMap { $0["text"] as? String }
            .joined()
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return texte.isEmpty ? ("Aucune réponse reçue.", true) : (texte, false)
    }

    private func terminer(_ texte: String, erreur: Bool = false) {
        bouton.enCours = false
        bulle.afficher(texte, pres: panneau.frame, erreur: erreur)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory) // pas d'icône dans le Dock
let delegue = Appli()
app.delegate = delegue
app.run()

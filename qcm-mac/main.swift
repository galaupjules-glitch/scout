// QCM Mac — bouton flottant toujours au premier plan.
// Clic : capture de l'écran -> analyse -> bulle avec la ou les réponses.
// Deux moteurs :
//   - Mac (local) : lecture du texte par Vision + IA d'Apple sur l'appareil.
//     Aucune clé, aucun envoi sur internet (macOS 26 + Apple Intelligence).
//   - Gemini (en ligne, gratuit) : lit directement l'image, plus précis.
// Glisser : déplace le bouton. Clic droit : moteur, clé API, quitter.

import Cocoa
import Vision
#if canImport(FoundationModels) && !SANS_IA_LOCALE
import FoundationModels
#endif

let MODELE = "gemini-flash-latest"
let CONSIGNE = """
Tu reçois une capture d'écran contenant une ou plusieurs questions à choix multiples (QCM). \
Lis chaque question et toutes ses propositions, puis trouve la ou les bonnes réponses \
(il peut y en avoir plusieurs par question). Réponds UNIQUEMENT avec les lettres/numéros des \
bonnes réponses suivis de leur texte court, par exemple « B — Paris » ou « A, C — 12 et 24 ». \
S'il y a plusieurs questions, une ligne par question : « Q1 : B — Paris ». Aucune explication. \
Si aucun QCM n'est visible, réponds « Aucun QCM détecté ».
"""
let CONSIGNE_TEXTE = """
Tu reçois le texte lu sur un écran (reconnaissance de caractères, l'ordre peut être imparfait). \
Il contient une ou plusieurs questions à choix multiples (QCM). Pour chaque question, trouve la \
ou les bonnes réponses parmi les propositions (il peut y en avoir plusieurs). Réponds UNIQUEMENT \
avec les lettres/numéros des bonnes réponses suivis de leur texte court, une ligne par question : \
« Q1 : B — Paris ». Aucune explication. Si aucun QCM n'est présent, réponds « Aucun QCM détecté ».
"""
let CLE_DEFAULTS = "gemini_api_key"
let MOTEUR_DEFAULTS = "moteur"   // "local" ou "gemini"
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

// MARK: - Moteur local (Vision + IA Apple sur l'appareil)

enum IALocale {
    /// Vrai si l'IA d'Apple est utilisable sur ce Mac (macOS 26, Apple Intelligence activée).
    static var disponible: Bool {
        #if canImport(FoundationModels) && !SANS_IA_LOCALE
        if #available(macOS 26.0, *) {
            if case .available = SystemLanguageModel.default.availability { return true }
        }
        #endif
        return false
    }

    /// Pourquoi l'IA locale n'est pas utilisable, en clair.
    static var raison: String {
        #if canImport(FoundationModels) && !SANS_IA_LOCALE
        if #available(macOS 26.0, *) {
            switch SystemLanguageModel.default.availability {
            case .available: return ""
            case .unavailable(.appleIntelligenceNotEnabled):
                return "Active Apple Intelligence dans Réglages Système → Apple Intelligence et Siri."
            case .unavailable(.modelNotReady):
                return "Le modèle d'Apple se télécharge encore. Réessaie dans quelques minutes."
            case .unavailable(.deviceNotEligible):
                return "Ce Mac ne prend pas en charge Apple Intelligence."
            default:
                return "L'IA d'Apple n'est pas disponible sur ce Mac."
            }
        }
        #endif
        return "L'IA locale demande macOS 26 et un Mac Apple Silicon avec Apple Intelligence."
    }

    /// Lit tout le texte de l'image, de haut en bas.
    static func lireTexte(_ donnees: Data) throws -> String {
        guard let source = CGImageSourceCreateWithData(donnees as CFData, nil),
              let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
        else { throw ErreurQCM("Image illisible.") }
        let requete = VNRecognizeTextRequest()
        requete.recognitionLevel = .accurate
        requete.usesLanguageCorrection = true
        requete.recognitionLanguages = ["fr-FR", "en-US"]
        try VNImageRequestHandler(cgImage: image, options: [:]).perform([requete])
        let lignes = (requete.results ?? [])
            .sorted { a, b in
                let dy = a.boundingBox.midY - b.boundingBox.midY
                return abs(dy) > 0.01 ? dy > 0 : a.boundingBox.minX < b.boundingBox.minX
            }
            .compactMap { $0.topCandidates(1).first?.string }
        return lignes.joined(separator: "\n")
    }

    static func repondre(texte: String) async throws -> String {
        #if canImport(FoundationModels) && !SANS_IA_LOCALE
        if #available(macOS 26.0, *) {
            let session = LanguageModelSession(instructions: CONSIGNE_TEXTE)
            let extrait = String(texte.prefix(6000)) // le modèle local a une petite mémoire
            let reponse = try await session.respond(to: "Texte lu à l'écran :\n\n" + extrait)
            return reponse.content.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        #endif
        throw ErreurQCM(raison)
    }
}

struct ErreurQCM: Error { let message: String; init(_ m: String) { message = m } }

// MARK: - Moteur Gemini (en ligne, gratuit)

enum Gemini {
    /// Modèles essayés dans l'ordre : si le premier est surchargé, on passe au suivant.
    static let modeles = [MODELE, "gemini-flash-lite-latest", "gemini-2.5-flash"]

    static func repondre(image: Data, cle: String) async throws -> String {
        var derniere = ErreurQCM("Gemini ne répond pas.")
        for modele in modeles {
            for essai in 0..<2 {
                do { return try await appeler(modele: modele, image: image, cle: cle) }
                catch let e as ErreurSurcharge {
                    derniere = ErreurQCM(e.message)
                    if essai == 0 { try? await Task.sleep(nanoseconds: 1_500_000_000) }
                }
            }
        }
        throw derniere
    }

    /// Erreur passagère (serveur surchargé, modèle introuvable) : on réessaie ailleurs.
    struct ErreurSurcharge: Error { let message: String }

    private static func appeler(modele: String, image: Data, cle: String) async throws -> String {
        let corps: [String: Any] = [
            "systemInstruction": ["parts": [["text": CONSIGNE]]],
            "contents": [[
                "parts": [
                    ["inline_data": ["mime_type": "image/jpeg", "data": image.base64EncodedString()]],
                    ["text": "Donne la ou les bonnes réponses."],
                ],
            ]],
        ]
        var requete = URLRequest(url: URL(string: "https://generativelanguage.googleapis.com/v1beta/models/\(modele):generateContent")!)
        requete.httpMethod = "POST"
        requete.timeoutInterval = 60
        requete.setValue("application/json", forHTTPHeaderField: "Content-Type")
        requete.setValue(cle, forHTTPHeaderField: "x-goog-api-key")
        requete.httpBody = try JSONSerialization.data(withJSONObject: corps)

        let donnees: Data, reponse: URLResponse
        do { (donnees, reponse) = try await URLSession.shared.data(for: requete) }
        catch { throw ErreurQCM("Pas de connexion internet.") }
        let code = (reponse as? HTTPURLResponse)?.statusCode ?? 0

        guard let json = try? JSONSerialization.jsonObject(with: donnees) as? [String: Any] else {
            if code >= 500 { throw ErreurSurcharge(message: "Gemini est surchargé. Réessaie dans un instant.") }
            throw ErreurQCM("Réponse illisible de Gemini.")
        }

        if let e = json["error"] as? [String: Any] {
            let message = e["message"] as? String ?? "erreur inconnue"
            let statut = e["status"] as? String ?? ""
            if message.localizedCaseInsensitiveContains("API key") || statut == "PERMISSION_DENIED" || statut == "UNAUTHENTICATED" {
                throw ErreurQCM("Clé Gemini invalide. Clic droit sur le bouton → Changer la clé.")
            }
            if statut == "UNAVAILABLE" || code >= 500 || message.localizedCaseInsensitiveContains("high demand") || message.localizedCaseInsensitiveContains("overloaded") {
                throw ErreurSurcharge(message: "Gemini est surchargé en ce moment. Réessaie dans un instant.")
            }
            if statut == "NOT_FOUND" { throw ErreurSurcharge(message: "Modèle Gemini introuvable.") }
            if statut == "RESOURCE_EXHAUSTED" { throw ErreurSurcharge(message: "Limite gratuite Gemini atteinte. Réessaie dans une minute.") }
            throw ErreurQCM("Erreur Gemini : \(message)")
        }
        let candidats = json["candidates"] as? [[String: Any]]
        let parts = (candidats?.first?["content"] as? [String: Any])?["parts"] as? [[String: Any]] ?? []
        let texte = parts.filter { ($0["thought"] as? Bool) != true }
            .compactMap { $0["text"] as? String }.joined()
            .trimmingCharacters(in: .whitespacesAndNewlines)
        if texte.isEmpty { throw ErreurQCM("Aucune réponse reçue.") }
        return texte
    }
}

// MARK: - Application

final class Appli: NSObject, NSApplicationDelegate {
    private var panneau: PanneauFlottant!
    private var bouton: VueBouton!
    private let bulle = Bulle()
    private let menu = NSMenu()

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Une seule copie à la fois : on ferme les anciennes, on garde celle-ci (la plus récente).
        let moi = ProcessInfo.processInfo.processIdentifier
        for autre in NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier ?? "com.ryva.qcm")
        where autre.processIdentifier != moi {
            if !autre.terminate() { autre.forceTerminate() }
        }

        let ecran = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 800)
        var origine = NSPoint(x: ecran.maxX - TAILLE_BOUTON - 20, y: ecran.midY)
        if let s = UserDefaults.standard.string(forKey: "position_bouton") { origine = NSPointFromString(s) }

        panneau = PanneauFlottant(rect: NSRect(origin: origine, size: NSSize(width: TAILLE_BOUTON, height: TAILLE_BOUTON)))
        bouton = VueBouton(frame: NSRect(x: 0, y: 0, width: TAILLE_BOUTON, height: TAILLE_BOUTON))
        bouton.auClic = { [weak self] in self?.analyser() }
        menu.delegate = self
        bouton.menuClicDroit = menu
        panneau.contentView = bouton
        panneau.orderFrontRegardless()

        // Premier lancement : local si possible, sinon on demande une clé Gemini.
        if UserDefaults.standard.string(forKey: MOTEUR_DEFAULTS) == nil {
            UserDefaults.standard.set(IALocale.disponible ? "local" : "gemini", forKey: MOTEUR_DEFAULTS)
        }
        if moteur == "gemini" && cleAPI() == nil { _ = demanderCle() }
    }

    private var moteur: String { UserDefaults.standard.string(forKey: MOTEUR_DEFAULTS) ?? "gemini" }

    // MARK: Menu clic droit

    @objc private func choisirLocal() {
        if IALocale.disponible { UserDefaults.standard.set("local", forKey: MOTEUR_DEFAULTS) }
        else { bulle.afficher(IALocale.raison, pres: panneau.frame, erreur: true) }
    }
    @objc private func choisirGemini() {
        UserDefaults.standard.set("gemini", forKey: MOTEUR_DEFAULTS)
        if cleAPI() == nil { _ = demanderCle() }
    }
    @objc private func changerCle() { _ = demanderCle() }
    @objc private func quitter() { NSApp.terminate(nil) }

    /// Désinstalle l'app : efface la clé et les réglages, met QCM.app à la corbeille, puis quitte.
    @objc private func supprimer() {
        NSApp.activate(ignoringOtherApps: true)
        let alerte = NSAlert()
        alerte.alertStyle = .warning
        alerte.messageText = "Supprimer QCM ?"
        alerte.informativeText = "Le bouton disparaît, ta clé Gemini et tes réglages sont effacés, et l'app part à la corbeille."
        alerte.addButton(withTitle: "Supprimer")
        alerte.addButton(withTitle: "Annuler")
        alerte.buttons.first?.hasDestructiveAction = true
        guard alerte.runModal() == .alertFirstButtonReturn else { return }

        if let id = Bundle.main.bundleIdentifier { UserDefaults.standard.removePersistentDomain(forName: id) }
        UserDefaults.standard.synchronize()
        try? FileManager.default.removeItem(atPath: NSTemporaryDirectory() + "qcm-capture.jpg")
        try? FileManager.default.removeItem(atPath: NSTemporaryDirectory() + "qcm-capture-1600.jpg")

        panneau.orderOut(nil)
        bulle.fermer()
        NSWorkspace.shared.recycle([Bundle.main.bundleURL]) { _, _ in
            DispatchQueue.main.async { NSApp.terminate(nil) }
        }
    }

    // MARK: Clé API

    private func cleAPI() -> String? {
        let c = UserDefaults.standard.string(forKey: CLE_DEFAULTS)?.trimmingCharacters(in: .whitespacesAndNewlines)
        return (c?.isEmpty ?? true) ? nil : c
    }

    private func demanderCle() -> String? {
        NSApp.activate(ignoringOtherApps: true)
        let alerte = NSAlert()
        alerte.messageText = "Clé API Gemini (gratuite)"
        alerte.informativeText = "Crée-la sur aistudio.google.com/apikey puis colle-la ici (elle commence par AIza… ou AQ.…)."
        let champ = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        champ.stringValue = cleAPI() ?? ""
        champ.placeholderString = "AIza… ou AQ.…"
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
        let moteurChoisi = moteur
        let cle = cleAPI()
        if moteurChoisi == "gemini" && cle == nil && demanderCle() == nil { return }

        bulle.fermer()
        bouton.enCours = true
        // On cache le bouton le temps de la capture pour qu'il ne masque pas le QCM.
        panneau.orderOut(nil)
        let indexEcran = (NSScreen.screens.firstIndex { $0.frame.intersects(panneau.frame) } ?? 0) + 1

        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 250_000_000)
            let image = await Task.detached { Appli.capturerEcran(indexEcran: indexEcran) }.value
            self.panneau.orderFrontRegardless()
            guard let image else {
                self.terminer("Capture impossible. Autorise QCM dans Réglages Système → Confidentialité et sécurité → Enregistrement de l'écran, puis relance l'app.", erreur: true)
                return
            }
            do {
                let texte = try await Appli.resoudre(image: image, moteur: moteurChoisi, cle: self.cleAPI())
                self.terminer(texte)
            } catch let e as ErreurQCM {
                self.terminer(e.message, erreur: true)
            } catch {
                self.terminer("Erreur : \(error.localizedDescription)", erreur: true)
            }
        }
    }

    /// Lance le moteur choisi. Si Gemini échoue (quota, réseau) et que l'IA locale existe, on bascule dessus.
    private static func resoudre(image: Capture, moteur: String, cle: String?) async throws -> String {
        if moteur == "gemini", let cle {
            do { return try await Gemini.repondre(image: image.reduite, cle: cle) }
            catch let e as ErreurQCM where IALocale.disponible && !e.message.contains("Clé") {
                return try await local(image) + "\n(" + e.message + " Réponse de l'IA du Mac.)"
            }
        }
        return try await local(image)
    }

    private static func local(_ image: Capture) async throws -> String {
        guard IALocale.disponible else { throw ErreurQCM(IALocale.raison) }
        let texte = try await Task.detached { try IALocale.lireTexte(image.complete) }.value
        guard texte.count > 10 else { throw ErreurQCM("Aucun texte lisible à l'écran.") }
        return try await IALocale.repondre(texte: texte)
    }

    struct Capture: Sendable { let complete: Data; let reduite: Data }

    /// Capture l'écran du bouton : pleine résolution (lecture locale) et réduite à 1600 px (Gemini).
    private static func capturerEcran(indexEcran: Int) -> Capture? {
        let dossier = NSTemporaryDirectory()
        let complet = dossier + "qcm-capture.jpg", reduit = dossier + "qcm-capture-1600.jpg"
        try? FileManager.default.removeItem(atPath: complet)
        try? FileManager.default.removeItem(atPath: reduit)
        guard lancer("/usr/sbin/screencapture", ["-x", "-t", "jpg", "-D", String(indexEcran), complet]),
              let donnees = FileManager.default.contents(atPath: complet)
        else { return nil }
        _ = lancer("/usr/bin/sips", ["-Z", "1600", complet, "--out", reduit])
        return Capture(complete: donnees, reduite: FileManager.default.contents(atPath: reduit) ?? donnees)
    }

    private static func lancer(_ executable: String, _ arguments: [String]) -> Bool {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: executable)
        p.arguments = arguments
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        do { try p.run() } catch { return false }
        p.waitUntilExit()
        return p.terminationStatus == 0
    }

    private func terminer(_ texte: String, erreur: Bool = false) {
        bouton.enCours = false
        bulle.afficher(texte, pres: panneau.frame, erreur: erreur)
    }
}

extension Appli: NSMenuDelegate {
    /// Reconstruit le menu à chaque ouverture pour cocher le moteur actif.
    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        let local = menu.addItem(withTitle: "Moteur : IA du Mac (sans internet)", action: #selector(choisirLocal), keyEquivalent: "")
        local.target = self
        local.state = moteur == "local" ? .on : .off
        let gemini = menu.addItem(withTitle: "Moteur : Gemini (en ligne, plus précis)", action: #selector(choisirGemini), keyEquivalent: "")
        gemini.target = self
        gemini.state = moteur == "gemini" ? .on : .off
        menu.addItem(.separator())
        menu.addItem(withTitle: "Changer la clé API Gemini…", action: #selector(changerCle), keyEquivalent: "").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "Quitter QCM", action: #selector(quitter), keyEquivalent: "").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "Supprimer QCM…", action: #selector(supprimer), keyEquivalent: "").target = self
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory) // pas d'icône dans le Dock

// Sans menu « Édition », macOS ignore ⌘V / ⌘C / ⌘X / ⌘A dans les champs de texte
// (ex. la fenêtre de clé API). On en crée un, invisible puisque l'app n'a pas de Dock.
let menuPrincipal = NSMenu()
let itemEdition = NSMenuItem()
menuPrincipal.addItem(itemEdition)
let menuEdition = NSMenu(title: "Édition")
menuEdition.addItem(withTitle: "Annuler", action: Selector(("undo:")), keyEquivalent: "z")
menuEdition.addItem(.separator())
menuEdition.addItem(withTitle: "Couper", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
menuEdition.addItem(withTitle: "Copier", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
menuEdition.addItem(withTitle: "Coller", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
menuEdition.addItem(withTitle: "Tout sélectionner", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
itemEdition.submenu = menuEdition
app.mainMenu = menuPrincipal
let delegue = Appli()
app.delegate = delegue
app.run()

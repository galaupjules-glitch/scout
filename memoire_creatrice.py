#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Memoire corporelle des creatrices (couche au-dessus de Higgsfield).

Higgsfield garde les vraies donnees (photos, videos, Element "personnage",
Soul Character). Ce fichier garde le registre : quelle creatrice a quel
Element / Soul, toutes ses references, tous les swaps faits, et ce qui a ete
valide ou rejete. C'est ce registre que Claude relit avant chaque generation.

    python3 memoire_creatrice.py voir                      -> toutes les creatrices
    python3 memoire_creatrice.py voir "Lea"                -> fiche complete
    python3 memoire_creatrice.py ajouter "Lea" --consentement "contrat signe 2026-11-20"
    python3 memoire_creatrice.py lier "Lea" --element UUID [--soul UUID]
    python3 memoire_creatrice.py reference "Lea" UUID --type image --note "plein pied, face"
    python3 memoire_creatrice.py swap "Lea" --source UUID --image-depart UUID --resultat UUID --scene video
    python3 memoire_creatrice.py verdict "Lea" RESULTAT_UUID ok|rejet [--note "..."]
    python3 memoire_creatrice.py corps "Lea" --note "se touche souvent les cheveux"
    python3 memoire_creatrice.py soul-entraine "Lea" UUID
    python3 memoire_creatrice.py extraire video.mp4 dossier/ [--n 8]
"""
import argparse
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path

BASE = Path(__file__).parent
REGISTRE = BASE / "creatrices" / "registre.json"
MAX_MEDIAS_ELEMENT = 51        # limite Higgsfield par Element (images, et pareil pour videos)
REENTRAINER_APRES = 10         # nouvelles references validees avant de proposer un nouveau Soul


def _maintenant():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


def charger():
    if REGISTRE.exists():
        return json.loads(REGISTRE.read_text(encoding="utf-8"))
    return {"creatrices": {}}


def sauver(reg):
    REGISTRE.parent.mkdir(parents=True, exist_ok=True)
    REGISTRE.write_text(json.dumps(reg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _cle(nom):
    return nom.strip().lower()


def trouver(reg, nom):
    c = reg["creatrices"].get(_cle(nom))
    if not c:
        noms = ", ".join(x["nom"] for x in reg["creatrices"].values()) or "aucune"
        sys.exit(f"Creatrice inconnue : {nom}. Enregistrees : {noms}")
    return c


def etat(c):
    """Ce qu'il manque / ce qu'il faut faire ensuite, en clair."""
    imgs = [r for r in c["references"] if r["type"] == "image" and r.get("statut") != "retiree"]
    vids = [r for r in c["references"] if r["type"] == "video" and r.get("statut") != "retiree"]
    conseils = []
    if not c.get("consentement"):
        conseils.append("BLOQUANT : consentement non renseigne.")
    if not c.get("element_id"):
        conseils.append("Creer son Element personnage (au moins 1 photo, ideal 6-12 : face, profil, dos, plein pied).")
    if not c.get("soul_id"):
        if len(imgs) >= 5:
            conseils.append(f"Entrainer son Soul Character ({len(imgs)} photos dispo, 5-20 requises).")
        else:
            conseils.append(f"Soul Character : il manque {5 - len(imgs)} photo(s) pour l'entrainer.")
    else:
        depuis = [r for r in imgs if r["date"] > c.get("soul_date", "")]
        if len(depuis) >= REENTRAINER_APRES:
            conseils.append(f"{len(depuis)} nouvelles photos depuis le dernier Soul : proposer un re-entrainement.")
    angles = " ".join(r.get("note", "").lower() for r in imgs)
    for mot, label in [("profil", "profil"), ("dos", "de dos"), ("pied", "plein pied")]:
        if mot not in angles:
            conseils.append(f"Aucune reference '{label}' : en ajouter une ameliore les mouvements.")
    if len(imgs) >= MAX_MEDIAS_ELEMENT:
        conseils.append("Element plein (51 photos) : remplacer les moins bonnes plutot qu'ajouter.")
    return {"photos": len(imgs), "videos": len(vids), "conseils": conseils}


def cmd_voir(a):
    reg = charger()
    if not a.nom:
        if not reg["creatrices"]:
            print("Aucune creatrice enregistree.")
        for c in reg["creatrices"].values():
            e = etat(c)
            ok = sum(1 for s in c["swaps"] if s.get("verdict") == "ok")
            print(f"- {c['nom']}: {e['photos']} photos, {e['videos']} videos, "
                  f"{len(c['swaps'])} swaps ({ok} valides), element={c.get('element_id') or '-'}, "
                  f"soul={c.get('soul_id') or '-'}")
        return
    c = trouver(reg, a.nom)
    print(json.dumps({**c, "etat": etat(c)}, ensure_ascii=False, indent=2))


def cmd_ajouter(a):
    reg = charger()
    if _cle(a.nom) in reg["creatrices"]:
        sys.exit(f"{a.nom} existe deja.")
    if not a.consentement:
        sys.exit("Indique --consentement (ex: 'contrat signe 2026-11-20') : "
                 "on ne construit la memoire que d'une creatrice qui a donne son accord.")
    reg["creatrices"][_cle(a.nom)] = {
        "nom": a.nom, "cree_le": _maintenant(), "consentement": a.consentement,
        "element_id": None, "soul_id": None, "soul_date": "",
        "corps": [],          # notes de morphologie / gestuelle apprises
        "references": [],     # photos et videos d'elle (media_id Higgsfield)
        "swaps": [],          # chaque video refaite avec elle
    }
    sauver(reg)
    print(f"{a.nom} ajoutee.")


def cmd_lier(a):
    reg = charger()
    c = trouver(reg, a.nom)
    if a.element:
        c["element_id"] = a.element
    if a.soul:
        c["soul_id"], c["soul_date"] = a.soul, _maintenant()
    sauver(reg)
    print(f"{c['nom']} : element={c['element_id']} soul={c['soul_id']}")


def cmd_soul(a):
    a.element = None
    cmd_lier(a)


def cmd_reference(a):
    reg = charger()
    c = trouver(reg, a.nom)
    if any(r["id"] == a.media_id for r in c["references"]):
        print("Deja en memoire.")
        return
    c["references"].append({"id": a.media_id, "type": a.type, "note": a.note or "",
                            "source": a.source or "", "date": _maintenant()})
    sauver(reg)
    e = etat(c)
    print(f"Ajoutee. {c['nom']} : {e['photos']} photos, {e['videos']} videos.")


def cmd_swap(a):
    reg = charger()
    c = trouver(reg, a.nom)
    c["swaps"].append({"source": a.source, "image_depart": a.image_depart, "resultat": a.resultat,
                       "scene": a.scene, "resolution": a.resolution, "note": a.note or "",
                       "date": _maintenant(), "verdict": None})
    sauver(reg)
    print(f"Swap enregistre ({len(c['swaps'])} pour {c['nom']}).")


def cmd_verdict(a):
    reg = charger()
    c = trouver(reg, a.nom)
    for s in c["swaps"]:
        if s["resultat"] == a.resultat:
            s["verdict"], s["verdict_note"] = a.verdict, a.note or ""
            sauver(reg)
            print(f"Verdict '{a.verdict}' enregistre.")
            return
    sys.exit("Resultat introuvable dans ses swaps.")


def cmd_corps(a):
    reg = charger()
    c = trouver(reg, a.nom)
    c["corps"].append({"note": a.note, "date": _maintenant()})
    sauver(reg)
    print(f"Note corporelle ajoutee ({len(c['corps'])}).")


def _duree(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", str(video)], capture_output=True, text=True)
    return float(out.stdout.strip() or 0)


def cmd_extraire(a):
    """Images nettes reparties sur la video (pour enrichir la memoire, ou image 0 pour le swap)."""
    video, dossier = Path(a.video), Path(a.dossier)
    dossier.mkdir(parents=True, exist_ok=True)
    d = _duree(video)
    if d <= 0:
        sys.exit("Video illisible.")
    instants = [0.05] if a.n == 1 else [d * (i + 0.5) / a.n for i in range(a.n)]
    for i, t in enumerate(instants):
        sortie = dossier / f"{video.stem}_{i:02d}.jpg"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", str(video),
                        "-frames:v", "1", "-q:v", "2", str(sortie)], check=True)
        print(sortie)


def main():
    p = argparse.ArgumentParser(description="Memoire corporelle des creatrices")
    s = p.add_subparsers(dest="cmd", required=True)

    x = s.add_parser("voir"); x.add_argument("nom", nargs="?"); x.set_defaults(f=cmd_voir)
    x = s.add_parser("ajouter"); x.add_argument("nom"); x.add_argument("--consentement")
    x.set_defaults(f=cmd_ajouter)
    x = s.add_parser("lier"); x.add_argument("nom"); x.add_argument("--element"); x.add_argument("--soul")
    x.set_defaults(f=cmd_lier)
    x = s.add_parser("soul-entraine"); x.add_argument("nom"); x.add_argument("soul")
    x.set_defaults(f=cmd_soul)
    x = s.add_parser("reference"); x.add_argument("nom"); x.add_argument("media_id")
    x.add_argument("--type", choices=["image", "video"], required=True)
    x.add_argument("--note"); x.add_argument("--source"); x.set_defaults(f=cmd_reference)
    x = s.add_parser("swap"); x.add_argument("nom"); x.add_argument("--source", required=True)
    x.add_argument("--image-depart", required=True); x.add_argument("--resultat", required=True)
    x.add_argument("--scene", choices=["image", "video"], default="video")
    x.add_argument("--resolution", default="1080p"); x.add_argument("--note"); x.set_defaults(f=cmd_swap)
    x = s.add_parser("verdict"); x.add_argument("nom"); x.add_argument("resultat")
    x.add_argument("verdict", choices=["ok", "rejet"]); x.add_argument("--note"); x.set_defaults(f=cmd_verdict)
    x = s.add_parser("corps"); x.add_argument("nom"); x.add_argument("--note", required=True)
    x.set_defaults(f=cmd_corps)
    x = s.add_parser("extraire"); x.add_argument("video"); x.add_argument("dossier")
    x.add_argument("--n", type=int, default=8); x.set_defaults(f=cmd_extraire)

    a = p.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Upscaler — interface locale (glisser-déposer, analyse, conseil, résultat).

Lancement :
    python3 upscaler_web.py      -> ouvre http://127.0.0.1:8767/
Tout reste sur ta machine (127.0.0.1) : rien n'est envoyé sur internet.
"""

import os
import queue
import subprocess
import sys
import threading
import time
import traceback
import uuid
import webbrowser
from pathlib import Path

from flask import Flask, abort, jsonify, render_template, request, send_from_directory

import upscaler

PORT = 8767
MODE_NATIF = os.environ.get("UPSCALER_NATIF") == "1"  # lancé par la fenêtre Mac (Upscaler.app)
BASE_DIR = Path.home() / "Documents" / "Upscaler"
UPLOAD_DIR = BASE_DIR / "depots"
OUTPUT_DIR = BASE_DIR / "sorties"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

EXTENSIONS = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".3gp", ".wmv", ".flv",
              ".mpeg", ".mpg", ".ts", ".m2ts", ".mts"}

app = Flask(__name__, template_folder=str(upscaler.DOSSIER_SCRIPT / "templates"),
            static_folder=str(upscaler.DOSSIER_SCRIPT / "static"))
app.config["MAX_CONTENT_LENGTH"] = 4 * 1024 * 1024 * 1024  # 4 Go

JOBS = {}
LOCK = threading.Lock()
FILE = queue.Queue()  # une vidéo à la fois : ffmpeg utilise déjà tous les coeurs


def _maj(job_id, **champs):
    with LOCK:
        JOBS[job_id].update(champs)


def _ouvrier():
    while True:
        job_id = FILE.get()
        with LOCK:
            job = dict(JOBS[job_id])
        _maj(job_id, statut="traitement", debut=time.time())
        try:
            upscaler.upscale(
                job["source"], job["sortie_tmp"], job["info"], job["cible"],
                moteur=job["moteur"], nettete=job["nettete"], intensite=job["intensite"],
                progression=lambda p, j=job_id: _maj(j, progression=p),
            )
            os.replace(job["sortie_tmp"], OUTPUT_DIR / job["nom_sortie"])
            taille = (OUTPUT_DIR / job["nom_sortie"]).stat().st_size
            _maj(job_id, statut="termine", progression=1.0, taille=taille, fin=time.time())
        except Exception as exc:  # noqa: BLE001 - affichée à l'utilisateur
            traceback.print_exc()
            Path(job["sortie_tmp"]).unlink(missing_ok=True)
            _maj(job_id, statut="erreur", erreur=str(exc))
        finally:
            if not job.get("garder_source"):
                Path(job["source"]).unlink(missing_ok=True)
        FILE.task_done()


threading.Thread(target=_ouvrier, daemon=True).start()


def _public(job):
    publics = {k: v for k, v in job.items() if k not in ("source", "sortie_tmp")}
    if job.get("statut") == "termine":
        publics["chemin"] = str(OUTPUT_DIR / job["nom_sortie"])  # pour le partage natif (AirDrop)
    return publics


def _creer_job(source, nom_original, garder_source):
    try:
        info = upscaler.analyser(source)
    except Exception as exc:  # noqa: BLE001
        if not garder_source:
            Path(source).unlink(missing_ok=True)
        return jsonify(erreur=f"Impossible de lire cette vidéo : {exc}"), 400
    job_id = uuid.uuid4().hex[:10]
    with LOCK:
        JOBS[job_id] = {"id": job_id, "statut": "analyse", "nom_original": nom_original,
                        "source": str(source), "garder_source": garder_source, "info": info, "progression": 0}
        return jsonify(_public(JOBS[job_id]))


@app.route("/")
def index():
    return render_template(
        "upscaler.html", cibles=upscaler.CIBLES, ia_dispo=bool(upscaler.moteur_ia()),
        est_mac=sys.platform == "darwin", natif=MODE_NATIF,
    )


@app.route("/api/analyser", methods=["POST"])
def api_analyser():
    fichier = request.files.get("video")
    if not fichier or not fichier.filename:
        return jsonify(erreur="Aucun fichier reçu."), 400
    ext = Path(fichier.filename).suffix.lower()
    if ext not in EXTENSIONS:
        return jsonify(erreur=f"Format non supporté ({ext})."), 400
    source = UPLOAD_DIR / f"{uuid.uuid4().hex[:10]}{ext}"
    fichier.save(source)
    return _creer_job(source, fichier.filename, garder_source=False)


@app.route("/api/analyser-chemin", methods=["POST"])
def api_analyser_chemin():
    """App Mac native : la fenêtre donne directement le chemin du fichier
    choisi/déposé (pas d'envoi, la vidéo d'origine n'est ni copiée ni
    supprimée). JSON strict : une autre page web ne peut pas appeler ça."""
    if not MODE_NATIF or not request.is_json:
        abort(404)
    chemin = Path(str((request.get_json(silent=True) or {}).get("chemin", ""))).expanduser()
    if not chemin.is_absolute() or not chemin.is_file():
        return jsonify(erreur="Fichier introuvable."), 400
    if chemin.suffix.lower() not in EXTENSIONS:
        return jsonify(erreur=f"Format non supporté ({chemin.suffix})."), 400
    return _creer_job(chemin, chemin.name, garder_source=True)


@app.route("/api/lancer/<job_id>", methods=["POST"])
def api_lancer(job_id):
    with LOCK:
        job = JOBS.get(job_id)
    if not job or job["statut"] != "analyse":
        return jsonify(erreur="Vidéo inconnue ou déjà traitée."), 404
    d = request.get_json(force=True, silent=True) or {}
    cible = d.get("cible", job["info"]["conseil"]["cible"])
    if cible != "origine":
        try:
            cible = int(cible)
        except (TypeError, ValueError):
            return jsonify(erreur="Qualité invalide."), 400
        if cible not in upscaler.CIBLES:
            return jsonify(erreur="Qualité invalide."), 400
    moteur = "ia" if d.get("moteur") == "ia" and upscaler.moteur_ia() else "fidele"
    try:
        intensite = max(0.3, min(1.0, float(d.get("intensite", 0.8))))
    except (TypeError, ValueError):
        intensite = 0.8
    w, h = upscaler.dimensions_cible(job["info"], cible)
    nom = f"{Path(job['nom_original']).stem}_{upscaler.nom_resolution(min(w, h))}"
    nom_sortie = f"{nom}.mp4"
    n = 2
    while (OUTPUT_DIR / nom_sortie).exists():
        nom_sortie = f"{nom}_{n}.mp4"
        n += 1
    _maj(job_id, statut="attente", cible=cible, moteur=moteur, nettete=bool(d.get("nettete", True)),
         intensite=intensite, largeur=w, hauteur=h, nom_sortie=nom_sortie,
         sortie_tmp=str(OUTPUT_DIR / f".{job_id}.tmp.mp4"))
    FILE.put(job_id)
    return jsonify(ok=True)


@app.route("/api/annuler/<job_id>", methods=["POST"])
def api_annuler(job_id):
    with LOCK:
        job = JOBS.get(job_id)
    if job and job["statut"] == "analyse":
        if not job.get("garder_source"):
            Path(job["source"]).unlink(missing_ok=True)
        with LOCK:
            JOBS.pop(job_id, None)
    return jsonify(ok=True)


@app.route("/api/supprimer/<job_id>", methods=["POST"])
def api_supprimer(job_id):
    """Supprime une vidéo prête (le fichier amélioré, jamais l'original)."""
    with LOCK:
        job = JOBS.get(job_id)
        if not job or job["statut"] not in ("termine", "erreur"):
            return jsonify(erreur="Vidéo introuvable ou encore en cours."), 404
        JOBS.pop(job_id, None)
    if job.get("nom_sortie"):
        chemin = (OUTPUT_DIR / job["nom_sortie"]).resolve()
        if chemin.parent == OUTPUT_DIR.resolve():
            chemin.unlink(missing_ok=True)
    return jsonify(ok=True)


@app.route("/api/etat/<job_id>")
def api_etat(job_id):
    with LOCK:
        job = JOBS.get(job_id)
        if not job:
            return jsonify(erreur="inconnu"), 404
        return jsonify(_public(job))


def _chemin_sortie(nom):
    chemin = (OUTPUT_DIR / nom).resolve()
    if chemin.parent != OUTPUT_DIR.resolve() or not chemin.exists():
        abort(404)
    return chemin


@app.route("/fichier/<path:nom>")
def fichier(nom):
    _chemin_sortie(nom)
    return send_from_directory(OUTPUT_DIR, nom, as_attachment=request.args.get("dl") == "1")


@app.route("/api/finder/<path:nom>", methods=["POST"])
def finder(nom):
    chemin = _chemin_sortie(nom)
    if sys.platform != "darwin":
        return jsonify(erreur="Disponible sur Mac uniquement.", chemin=str(chemin)), 400
    subprocess.run(["open", "-R", str(chemin)], check=False)
    return jsonify(ok=True)


if __name__ == "__main__":
    if os.environ.get("UPSCALER_NO_BROWSER") != "1":
        threading.Thread(target=lambda: (time.sleep(1.2), webbrowser.open(f"http://127.0.0.1:{PORT}/")),
                         daemon=True).start()
    print(f"Upscaler sur http://127.0.0.1:{PORT}/  (fichiers finis : {OUTPUT_DIR})")
    app.run(host="127.0.0.1", port=PORT, debug=False, threaded=True)

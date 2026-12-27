#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Upscaler — analyse une vidéo et la sort dans la meilleure qualité pour les
réseaux sociaux (Instagram, TikTok, X...), sans abîmer ni l'image ni les
couleurs.

Deux moteurs :
  - "fidele" (par défaut) : agrandissement Lanczos haute précision + netteté
    douce, encodage quasi sans perte visible. Rapide, ne change jamais le
    rendu de la vidéo, gère le HDR des iPhone.
  - "ia" : Real-ESRGAN (reconstruit vraiment du détail). Plus lent, demande
    l'installation du moteur IA (installer-ia-upscaler.command). Vidéos SDR
    uniquement (une vidéo HDR passe automatiquement en mode fidèle).

Ligne de commande :
    python3 upscaler.py ma_video.mp4                 # analyse + conseil
    python3 upscaler.py ma_video.mp4 --go            # applique le conseil
    python3 upscaler.py ma_video.mp4 --cible 2160 --moteur ia --go
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

# ---------------------------------------------------------------- outils ---

DOSSIER_SCRIPT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))


def _trouver(nom):
    for candidat in (shutil.which(nom), f"/opt/homebrew/bin/{nom}", f"/usr/local/bin/{nom}"):
        if candidat and os.path.exists(candidat):
            return candidat
    return None


def _ffmpeg():
    chemin = _trouver("ffmpeg")
    if chemin:
        return chemin
    from imageio_ffmpeg import get_ffmpeg_exe  # ffmpeg embarqué (pip)
    return get_ffmpeg_exe()


FFMPEG = _ffmpeg()
FFPROBE = _trouver("ffprobe")  # optionnel : sinon on lit la sortie de ffmpeg -i

DOSSIERS_IA = [
    DOSSIER_SCRIPT / "outils" / "realesrgan",
    Path.home() / "Documents" / "Upscaler" / "outils" / "realesrgan",
]


def moteur_ia():
    """Chemin du binaire Real-ESRGAN s'il est installé, sinon None."""
    for dossier in DOSSIERS_IA:
        binaire = dossier / "realesrgan-ncnn-vulkan"
        if binaire.exists() and (dossier / "models" / "realesrgan-x4plus.param").exists():
            return binaire
    return _trouver("realesrgan-ncnn-vulkan")


# ---------------------------------------------------------------- cibles ---

# "p" = le petit côté de l'image (1080p vertical = 1080x1920)
CIBLES = {
    720: "720p (HD)",
    1080: "1080p (Full HD)",
    1440: "1440p (2K)",
    2160: "2160p (4K)",
}
CODECS_OK = {"h264", "hevc"}
CONTENEURS_OK = {".mp4", ".mov", ".m4v"}


# --------------------------------------------------------------- analyse ---

def _fps(texte):
    try:
        f = Fraction(texte)
        return f if f > 0 else None
    except (ValueError, ZeroDivisionError, TypeError):
        return None


def _analyse_ffprobe(path):
    sortie = subprocess.run(
        [FFPROBE, "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    data = json.loads(sortie)
    video = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"
                  and not s.get("disposition", {}).get("attached_pic")), None)
    if not video:
        raise ValueError("Aucune piste vidéo trouvée dans ce fichier.")
    audio = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), None)

    rotation = 0
    if "rotate" in video.get("tags", {}):
        rotation = int(float(video["tags"]["rotate"]))
    for sd in video.get("side_data_list", []) or []:
        if "rotation" in sd:
            rotation = int(float(sd["rotation"]))

    fmt = data.get("format", {})
    pix = video.get("pix_fmt", "")
    return {
        "largeur_brute": int(video["width"]),
        "hauteur_brute": int(video["height"]),
        "rotation": rotation,
        "codec": video.get("codec_name", "?"),
        "profil": video.get("profile", ""),
        "pix_fmt": pix,
        "primaries": video.get("color_primaries"),
        "transfer": video.get("color_transfer"),
        "matrix": video.get("color_space"),
        "range": video.get("color_range"),
        "entrelace": video.get("field_order", "progressive") not in ("progressive", "unknown", ""),
        "fps": _fps(video.get("avg_frame_rate")) or _fps(video.get("r_frame_rate")),
        "duree": float(fmt.get("duration") or video.get("duration") or 0),
        "debit": int(fmt.get("bit_rate") or 0),
        "audio": audio.get("codec_name") if audio else None,
    }


def _analyse_ffmpeg(path):
    """Secours sans ffprobe : on lit ce que ffmpeg -i affiche."""
    err = subprocess.run([FFMPEG, "-hide_banner", "-i", str(path)], capture_output=True, text=True).stderr
    ligne = next((l for l in err.splitlines() if re.search(r"Stream #.*Video:", l)
                  and "attached pic" not in l), None)
    if not ligne:
        raise ValueError("Aucune piste vidéo trouvée dans ce fichier.")
    m = re.search(r"Video: (\w+)(?: \(([^)]*)\))?", ligne)
    codec, profil = m.group(1), (m.group(2) or "")
    m = re.search(r", (\w+)(?:\(([^)]*)\))?, (\d{2,5})x(\d{2,5})", ligne)
    pix, couleur, w, h = m.group(1), (m.group(2) or ""), int(m.group(3)), int(m.group(4))
    parts = [p.strip() for p in couleur.split(",")]
    rng = next((p for p in parts if p in ("tv", "pc")), None)
    entrelace = any(p in ("top first", "bottom first", "top coded first (swapped)") for p in parts)
    trio = next((p for p in parts if "/" in p), "")
    matrix = primaries = transfer = None
    if trio:
        t = trio.split("/")
        matrix, primaries, transfer = (t + [None, None, None])[:3]
    elif any(p.startswith("bt") for p in parts):
        matrix = primaries = transfer = next(p for p in parts if p.startswith("bt"))
    m = re.search(r"([\d.]+) fps", ligne)
    fps = _fps(m.group(1)) if m else None
    m = re.search(r"rotation of (-?[\d.]+) degrees", err) or re.search(r"rotate\s*:\s*(-?\d+)", err)
    rotation = int(float(m.group(1))) if m else 0
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", err)
    duree = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else 0
    m = re.search(r"bitrate: (\d+) kb/s", err)
    debit = int(m.group(1)) * 1000 if m else 0
    m = re.search(r"Stream #.*Audio: (\w+)", err)
    return {
        "largeur_brute": w, "hauteur_brute": h, "rotation": rotation,
        "codec": codec, "profil": profil, "pix_fmt": pix,
        "primaries": primaries, "transfer": transfer, "matrix": matrix, "range": rng,
        "entrelace": entrelace, "fps": fps, "duree": duree, "debit": debit,
        "audio": m.group(1) if m else None,
    }


def analyser(path):
    path = Path(path)
    info = _analyse_ffprobe(path) if FFPROBE else _analyse_ffmpeg(path)
    w, h = info["largeur_brute"], info["hauteur_brute"]
    if abs(info["rotation"]) % 180 == 90:
        w, h = h, w
    info["largeur"], info["hauteur"] = w, h
    info["petit_cote"] = min(w, h)
    info["orientation"] = "verticale" if h > w else ("horizontale" if w > h else "carrée")
    info["hdr"] = info["transfer"] in ("smpte2084", "arib-std-b67")
    m = re.search(r"p(\d+)", info["pix_fmt"] or "")
    info["bits"] = int(m.group(1)) if m and int(m.group(1)) > 8 else 8
    info["conteneur"] = path.suffix.lower()
    info["fps_float"] = round(float(info["fps"]), 3) if info["fps"] else None
    info["nom_resolution"] = nom_resolution(info["petit_cote"])
    info["type"] = "video"
    info["conseil"] = conseiller(info)
    if info["fps"]:
        info["fps"] = str(info["fps"])  # Fraction -> texte (JSON)
    return info


def nom_resolution(petit_cote):
    for seuil, nom in ((2160, "4K"), (1440, "2K"), (1080, "1080p"), (720, "720p"), (480, "480p")):
        if petit_cote >= seuil * 0.97:
            return nom
    return f"{petit_cote}p"


def conseiller(info):
    """Le conseil affiché + la cible pré-sélectionnée. Franc : si la vidéo
    est déjà bonne, on le dit et on ne pousse pas à la retraiter."""
    pc = info["petit_cote"]
    remarques = []
    compatible = (info["codec"] in CODECS_OK and info["conteneur"] in CONTENEURS_OK
                  and not info["entrelace"] and (info["fps_float"] or 30) <= 60)

    if info["hdr"]:
        remarques.append("Vidéo HDR (typique iPhone) : le HDR et ses couleurs sont conservés tels quels.")
    if info["fps_float"] and info["fps_float"] > 60:
        remarques.append(f"{info['fps_float']:g} i/s : les réseaux plafonnent à 60 i/s, ils réduiront eux-mêmes.")

    if pc >= 1080 * 0.97:
        if compatible:
            return {
                "verdict": "optimale",
                "cible": "origine",
                "titre": f"Déjà en {info['nom_resolution']} — aucune retouche nécessaire",
                "message": "Ta vidéo est déjà dans la qualité maximale qu'Instagram, TikTok et X affichent. "
                           "La retraiter n'apporterait rien (et un ré-encodage ne peut jamais ajouter de qualité). "
                           "Publie-la telle quelle.",
                "remarques": remarques,
            }
        raison = []
        if info["codec"] not in CODECS_OK:
            raison.append(f"codec {info['codec']}")
        if info["conteneur"] not in CONTENEURS_OK:
            raison.append(f"format {info['conteneur']}")
        if info["entrelace"]:
            raison.append("image entrelacée")
        return {
            "verdict": "conversion",
            "cible": "origine",
            "titre": f"Résolution déjà bonne ({info['nom_resolution']}) — conversion conseillée",
            "message": f"La résolution est parfaite, mais le fichier ({', '.join(raison) or 'format'}) "
                       "n'est pas idéal pour les réseaux. Conseil : convertir en MP4 sans changer la résolution.",
            "remarques": remarques,
        }

    if pc < 400:
        remarques.append("Source très petite : l'agrandissement aide, mais ne peut pas inventer une vraie HD. "
                         "Le moteur IA donnera le meilleur résultat.")
    return {
        "verdict": "upscale",
        "cible": 1080,
        "titre": f"Vidéo en {info['nom_resolution']} — passage en 1080p conseillé",
        "message": "1080p est la qualité maximale affichée par Instagram, TikTok et X : c'est le meilleur choix. "
                   "Le 2K/4K n'est utile que pour YouTube (ces réseaux le redescendent en 1080p).",
        "remarques": remarques,
    }


# --------------------------------------------------------------- calculs ---

def dimensions_cible(info, cible):
    w, h = info["largeur"], info["hauteur"]
    if cible == "origine" or int(cible) <= info["petit_cote"]:
        return w - w % 2, h - h % 2
    facteur = int(cible) / min(w, h)
    nw, nh = round(w * facteur), round(h * facteur)
    return nw - nw % 2, nh - nh % 2


def _matrice_source(info):
    """Matrice de couleur de la source. Une vidéo non étiquetée en SD est en
    BT.601 : si on l'agrandit en HD sans convertir, les lecteurs la liront en
    BT.709 et les couleurs se décalent (peau plus verte/rouge). D'où la
    conversion explicite."""
    m = (info.get("matrix") or "").lower()
    if m in ("bt709",):
        return "bt709"
    if m in ("smpte170m", "bt470bg", "bt601", "fcc"):
        return "bt601"
    if m.startswith("bt2020"):
        return "bt2020"
    return "bt709" if info["petit_cote"] >= 720 else "bt601"


def _plage(info):
    return "pc" if (info.get("range") or "").lower() in ("pc", "jpeg", "full") else "tv"


def _options_audio(info):
    if not info.get("audio"):
        return ["-an"]
    if info["audio"] == "aac":
        return ["-c:a", "copy"]
    return ["-c:a", "aac", "-b:a", "320k", "-ar", "48000"]


def _options_encodage(info, threads=0):
    """Encodage quasi transparent : CRF bas + preset lent."""
    commun = ["-movflags", "+faststart", "-threads", str(threads)]
    if info["hdr"]:
        prim = info.get("primaries") or "bt2020"
        trc = info["transfer"]
        mat = info.get("matrix") or "bt2020nc"
        return [
            "-c:v", "libx265", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p10le",
            "-tag:v", "hvc1", "-color_primaries", prim, "-color_trc", trc, "-colorspace", mat,
            "-color_range", "tv",
            "-x265-params", f"colorprim={prim}:transfer={trc}:colormatrix={mat}:range=limited:log-level=error",
        ] + commun
    return [
        "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
    ] + commun


def _executer_avec_progression(cmd, duree, progression):
    cmd = cmd[:1] + ["-hide_banner", "-loglevel", "error", "-nostats", "-progress", "pipe:1", "-y"] + cmd[1:]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    for ligne in proc.stdout:
        if ligne.startswith("out_time_us=") and duree and progression:
            try:
                progression(min(0.99, int(ligne.split("=")[1]) / 1e6 / duree))
            except ValueError:
                pass
    err = proc.stderr.read()
    if proc.wait() != 0:
        raise RuntimeError(f"ffmpeg a échoué : {err.strip()[-600:]}")


# -------------------------------------------------------- moteur fidèle ---

def upscale_fidele(src, dst, info, cible, nettete=True, progression=None, threads=0):
    w, h = dimensions_cible(info, cible)
    agrandit = min(w, h) > info["petit_cote"]
    filtres = []
    if info["entrelace"]:
        filtres.append("bwdif=mode=send_frame")
    flags = "lanczos+accurate_rnd+full_chroma_int+full_chroma_inp"
    if info["hdr"]:
        # HDR : on garde la matrice BT.2020 telle quelle, en 10 bits
        filtres.append(f"scale={w}:{h}:flags={flags}")
        filtres.append("format=yuv420p10le")
    else:
        filtres.append(
            f"scale={w}:{h}:flags={flags}:in_color_matrix={_matrice_source(info)}:out_color_matrix=bt709"
            f":in_range={_plage(info)}:out_range=tv"
        )
        filtres.append("format=yuv420p")
    if nettete and agrandit:
        filtres.append("cas=strength=0.35")  # netteté adaptative douce, sans halo
    cmd = [FFMPEG, "-i", str(src), "-map", "0:v:0", "-map", "0:a:0?", "-vf", ",".join(filtres)]
    cmd += _options_encodage(info, threads) + _options_audio(info) + ["-map_metadata", "0", str(dst)]
    _executer_avec_progression(cmd, info["duree"], progression)


# ------------------------------------------------------------- moteur IA ---

def upscale_ia(src, dst, info, cible, intensite=0.8, progression=None, threads=0, lot=24):
    """Real-ESRGAN image par image, par petits lots (disque constant), puis
    mélange léger avec un agrandissement classique (`intensite`) pour garder
    une texture de peau naturelle et limiter le scintillement."""
    import cv2
    import numpy as np

    binaire = moteur_ia()
    if not binaire:
        raise RuntimeError("Moteur IA non installé (lance installer-ia-upscaler.command).")
    if info["hdr"]:
        raise RuntimeError("Le moteur IA ne gère pas le HDR : utilise le moteur fidèle.")

    sw, sh = info["largeur"], info["hauteur"]
    sw, sh = sw - sw % 2, sh - sh % 2
    w, h = dimensions_cible(info, cible)
    fps = info["fps"] or "30"
    total = max(1, round(info["duree"] * float(Fraction(fps))))

    filtre_dec = (f"scale={sw}:{sh}:flags=lanczos+accurate_rnd+full_chroma_int"
                  f":in_color_matrix={_matrice_source(info)}:in_range={_plage(info)},format=rgb24")
    if info["entrelace"]:
        filtre_dec = "bwdif=mode=send_frame," + filtre_dec
    dec = subprocess.Popen(
        [FFMPEG, "-hide_banner", "-loglevel", "error", "-i", str(src), "-map", "0:v:0",
         "-vf", filtre_dec, "-r", fps, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
    )
    enc = subprocess.Popen(
        [FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", fps, "-i", "-",
         "-i", str(src), "-map", "0:v:0", "-map", "1:a:0?",
         "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p"]
        + _options_encodage(info, threads) + _options_audio(info) + ["-shortest", str(dst)],
        stdin=subprocess.PIPE, stderr=subprocess.PIPE,
    )

    taille = sw * sh * 3
    faites = 0
    with tempfile.TemporaryDirectory(prefix="upscale_ia_") as tmp:
        entree, sortie = Path(tmp, "in"), Path(tmp, "out")
        entree.mkdir()
        sortie.mkdir()
        fin = False
        while not fin:
            images = []
            while len(images) < lot:
                brut = dec.stdout.read(taille)
                if len(brut) < taille:
                    fin = True
                    break
                images.append(np.frombuffer(brut, np.uint8).reshape(sh, sw, 3))
            if not images:
                break
            for i, img in enumerate(images):
                cv2.imwrite(str(entree / f"{i:05d}.png"), cv2.cvtColor(img, cv2.COLOR_RGB2BGR),
                            [cv2.IMWRITE_PNG_COMPRESSION, 1])
            r = subprocess.run([str(binaire), "-i", str(entree), "-o", str(sortie), "-n", "realesrgan-x4plus",
                                "-s", "4", "-f", "png", "-m", str(binaire.parent / "models")
                                if (binaire.parent / "models").exists() else str(binaire.parent)],
                               capture_output=True, text=True)
            if r.returncode != 0:
                enc.kill()
                dec.kill()
                raise RuntimeError(f"Real-ESRGAN a échoué : {r.stderr.strip()[-400:]}")
            for i, img in enumerate(images):
                ia = cv2.imread(str(sortie / f"{i:05d}.png"), cv2.IMREAD_COLOR)
                ia = cv2.cvtColor(cv2.resize(ia, (w, h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
                if intensite < 1:
                    classique = cv2.resize(img, (w, h), interpolation=cv2.INTER_LANCZOS4)
                    ia = cv2.addWeighted(ia, intensite, classique, 1 - intensite, 0)
                enc.stdin.write(ia.tobytes())
            for f in list(entree.iterdir()) + list(sortie.iterdir()):
                f.unlink()
            faites += len(images)
            if progression:
                progression(min(0.99, faites / total))
    enc.stdin.close()
    err = enc.stderr.read().decode(errors="replace")
    dec.wait()
    if enc.wait() != 0:
        raise RuntimeError(f"Encodage final échoué : {err.strip()[-600:]}")


def upscale(src, dst, info, cible, moteur="fidele", nettete=True, intensite=0.8, progression=None, threads=0):
    if moteur == "ia" and not info["hdr"] and int(cible if cible != "origine" else 0) > info["petit_cote"]:
        upscale_ia(src, dst, info, cible, intensite=intensite, progression=progression, threads=threads)
    else:
        upscale_fidele(src, dst, info, cible, nettete=nettete, progression=progression, threads=threads)
    if progression:
        progression(1.0)


# ================================================================ PHOTOS ===
# Même logique que pour les vidéos : analyse, conseil franc, agrandissement
# fidèle (Lanczos + netteté douce) ou IA (Real-ESRGAN). Le profil couleur
# (ICC, ex. Display P3 des iPhone) et les métadonnées sont conservés, et
# l'orientation de la photo est appliquée : les couleurs ne bougent pas.

EXT_PHOTO = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".tif", ".tiff", ".bmp"}
EXT_VIDEO = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".3gp", ".wmv", ".flv",
             ".mpeg", ".mpg", ".ts", ".m2ts", ".mts"}
FORMATS_PHOTO_OK = {"JPEG", "PNG"}


def est_photo(path):
    return Path(path).suffix.lower() in EXT_PHOTO


def _ouvrir_photo(path):
    """(image Pillow déjà tournée dans le bon sens, format d'origine)."""
    from PIL import Image, ImageOps
    path = Path(path)
    if path.suffix.lower() in (".heic", ".heif"):
        try:
            import pillow_heif
            pillow_heif.register_heif_opener()
        except ImportError:
            if sys.platform != "darwin":
                raise ValueError("Format HEIC non pris en charge sur cet ordinateur.")
            # secours Mac : conversion par l'outil intégré de macOS
            tmp = Path(tempfile.mkdtemp(prefix="upscale_heic_")) / "photo.jpg"
            subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "best",
                            str(path), "--out", str(tmp)], check=True, capture_output=True)
            path = tmp
    img = Image.open(path)
    fmt = (img.format or path.suffix.lstrip(".")).upper()
    img.load()
    return ImageOps.exif_transpose(img), fmt


def analyser_photo(path):
    img, fmt = _ouvrir_photo(path)
    w, h = img.size
    info = {
        "type": "photo", "largeur": w, "hauteur": h, "petit_cote": min(w, h),
        "orientation": "verticale" if h > w else ("horizontale" if w > h else "carrée"),
        "codec": fmt.lower(), "format": fmt, "conteneur": Path(path).suffix.lower(),
        "transparence": img.mode in ("RGBA", "LA", "PA") or "transparency" in img.info,
        "profil_couleur": bool(img.info.get("icc_profile")), "hdr": False,
        "bits": 16 if img.mode in ("I;16", "I", "RGB;16") else 8,
        "duree": 0, "fps": None, "fps_float": None, "debit": 0, "audio": None,
    }
    info["nom_resolution"] = f"{w}×{h}"
    info["conseil"] = conseiller_photo(info)
    return info


def conseiller_photo(info):
    pc = info["petit_cote"]
    remarques = []
    if info["profil_couleur"]:
        remarques.append("Profil couleur détecté (ex. Display P3 d'iPhone) : il est conservé, les couleurs ne bougent pas.")
    if info["transparence"]:
        remarques.append("Photo avec transparence : la sortie reste en PNG pour la garder.")
    if pc >= 1080 * 0.97:
        if info["format"] in FORMATS_PHOTO_OK:
            return {
                "verdict": "optimale", "cible": "origine",
                "titre": f"Déjà en haute définition ({info['largeur']}×{info['hauteur']}) — aucune retouche nécessaire",
                "message": "Instagram, TikTok et X affichent les photos en 1080 px de large au maximum : la tienne "
                           "est déjà au-dessus. La retraiter n'apporterait rien. Publie-la telle quelle.",
                "remarques": remarques,
            }
        return {
            "verdict": "conversion", "cible": "origine",
            "titre": f"Résolution déjà bonne — conversion en JPEG conseillée",
            "message": f"La résolution est parfaite, mais le format {info['format']} n'est pas accepté partout. "
                       "Conseil : convertir en JPEG haute qualité sans changer la taille.",
            "remarques": remarques,
        }
    if pc < 500:
        remarques.append("Photo très petite : le moteur IA donnera un résultat bien plus net que l'agrandissement classique.")
    return {
        "verdict": "upscale", "cible": 1080,
        "titre": f"Photo en {info['largeur']}×{info['hauteur']} — passage en 1080 px conseillé",
        "message": "1080 px (petit côté) est la taille maximale qu'affichent Instagram, TikTok et X. "
                   "Au-delà, ces réseaux la redescendent eux-mêmes.",
        "remarques": remarques,
    }


def extension_sortie_photo(info):
    return ".png" if info.get("transparence") or info.get("format") == "PNG" else ".jpg"


def upscale_photo(src, dst, info, cible, moteur="fidele", nettete=True, intensite=0.8, progression=None):
    import cv2
    import numpy as np
    from PIL import Image

    img, _fmt = _ouvrir_photo(src)
    icc = img.info.get("icc_profile")
    exif = img.getexif()
    alpha = img.getchannel("A") if img.mode in ("RGBA", "LA", "PA") else None
    rgb = np.asarray(img.convert("RGB"))
    w, h = dimensions_cible(info, cible)
    agrandit = min(w, h) > info["petit_cote"]
    if progression:
        progression(0.1)

    binaire = moteur_ia()
    if moteur == "ia" and agrandit and binaire:
        with tempfile.TemporaryDirectory(prefix="upscale_photo_ia_") as tmp:
            entree, sortie = Path(tmp, "in.png"), Path(tmp, "out.png")
            cv2.imwrite(str(entree), cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
            modeles = binaire.parent / "models"
            r = subprocess.run([str(binaire), "-i", str(entree), "-o", str(sortie), "-n", "realesrgan-x4plus",
                                "-s", "4", "-f", "png"] + (["-m", str(modeles)] if modeles.exists() else []),
                               capture_output=True, text=True)
            if r.returncode != 0 or not sortie.exists():
                raise RuntimeError(f"Real-ESRGAN a échoué : {r.stderr.strip()[-400:]}")
            ia = cv2.cvtColor(cv2.imread(str(sortie), cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
        res = cv2.resize(ia, (w, h), interpolation=cv2.INTER_AREA)
        if intensite < 1:
            classique = cv2.resize(rgb, (w, h), interpolation=cv2.INTER_LANCZOS4)
            res = cv2.addWeighted(res, intensite, classique, 1 - intensite, 0)
    else:
        interp = cv2.INTER_LANCZOS4 if agrandit else cv2.INTER_AREA
        res = cv2.resize(rgb, (w, h), interpolation=interp) if (w, h) != (rgb.shape[1], rgb.shape[0]) else rgb.copy()
        if nettete and agrandit:
            flou = cv2.GaussianBlur(res, (0, 0), 1.0)
            res = cv2.addWeighted(res, 1.35, flou, -0.35, 0)  # netteté douce, sans halo marqué
    if progression:
        progression(0.8)

    sortie = Image.fromarray(res)
    options = {}
    if icc:
        options["icc_profile"] = icc
    if exif:
        exif.pop(0x0112, None)  # orientation déjà appliquée aux pixels
        options["exif"] = exif.tobytes()
    dst = Path(dst)
    if dst.suffix.lower() == ".png":
        if alpha is not None:
            sortie.putalpha(alpha.resize((w, h), Image.LANCZOS))
        sortie.save(dst, format="PNG", optimize=False, **options)
    else:
        sortie.save(dst, format="JPEG", quality=95, subsampling=0, optimize=True, **options)
    if progression:
        progression(1.0)


CODECS_IMAGE = {"mjpeg", "png", "bmp", "tiff", "webp", "gif", "jpeg2000", "heif"}


def analyser_media(path):
    if est_photo(path):
        return analyser_photo(path)
    info = analyser(path)
    # photo déguisée (ex. image renommée en .mp4) : on la traite comme une photo
    if info.get("codec") in CODECS_IMAGE and (info.get("duree") or 0) < 0.5:
        try:
            return analyser_photo(path)
        except Exception:  # noqa: BLE001
            pass
    return info


def upscale_media(src, dst, info, cible, moteur="fidele", nettete=True, intensite=0.8, progression=None, threads=0):
    if info.get("type") == "photo":
        upscale_photo(src, dst, info, cible, moteur, nettete, intensite, progression)
    else:
        upscale(src, dst, info, cible, moteur, nettete, intensite, progression, threads)


# ------------------------------------------------------------------- CLI ---

def main():
    import argparse
    p = argparse.ArgumentParser(description="Analyse et upscale une vidéo pour les réseaux sociaux.")
    p.add_argument("video")
    p.add_argument("--cible", default=None, help="720, 1080, 1440, 2160 ou origine (défaut : le conseil)")
    p.add_argument("--moteur", choices=["fidele", "ia"], default="fidele")
    p.add_argument("--sans-nettete", action="store_true")
    p.add_argument("--go", action="store_true", help="lancer le traitement (sinon : analyse seule)")
    p.add_argument("-o", "--sortie")
    a = p.parse_args()

    info = analyser(a.video)
    c = info["conseil"]
    print(f"Vidéo : {info['largeur']}x{info['hauteur']} ({info['nom_resolution']}, {info['orientation']}), "
          f"{info['codec']}, {info['fps_float']} i/s, {info['bits']} bits{', HDR' if info['hdr'] else ''}")
    print(f"\n{c['titre']}\n{c['message']}")
    for r in c["remarques"]:
        print(f"  - {r}")
    if not a.go:
        return
    cible = a.cible or c["cible"]
    if cible != "origine":
        cible = int(cible)
    w, h = dimensions_cible(info, cible)
    dst = a.sortie or str(Path(a.video).with_name(f"{Path(a.video).stem}_{min(w, h)}p.mp4"))
    print(f"\n→ {w}x{h}, moteur {a.moteur} → {dst}")
    upscale(a.video, dst, info, cible, a.moteur, not a.sans_nettete,
            progression=lambda x: print(f"\r  {x*100:5.1f} %", end="", flush=True))
    print("\nTerminé.")


if __name__ == "__main__":
    main()

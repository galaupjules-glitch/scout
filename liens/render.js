/* Génère la page publique (HTML autonome) à partir d'un profil. */
(function () {
  var ICON_GRAD = ["#ff2e8a", "#ff7a59", "#ffc46b"];

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function safeUrl(u) {
    u = String(u || "").trim();
    if (!u) return "#";
    if (/^(javascript|data|vbscript):/i.test(u)) return "#";
    if (/^(https?:|mailto:|tel:|sms:)/i.test(u)) return u;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u)) return "mailto:" + u;
    if (/^\+?[\d\s().-]{6,}$/.test(u)) return "tel:" + u.replace(/[^\d+]/g, "");
    return "https://" + u.replace(/^\/+/, "");
  }

  function iconSvg(pid, cls, fill) {
    var p = (window.PLATFORMS[pid] || window.PLATFORMS.link).path;
    return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="' +
      (fill || "currentColor") + '" d="' + p + '"/></svg>';
  }

  function bgCss(l) {
    if (l.gradient && l.gradient.length === 2) return "linear-gradient(135deg," + l.gradient[0] + "," + l.gradient[1] + ")";
    return l.bgColor || "#1c1c1e";
  }

  function linkAttrs(l) {
    var a = ' href="' + esc(safeUrl(l.url)) + '" target="_blank" rel="noopener"';
    var attr = (l.attribution || []).filter(function (x) { return x.source && x.url; })
      .map(function (x) { return { s: x.source, u: safeUrl(x.url) }; });
    if (attr.length) a += " data-attr='" + esc(JSON.stringify(attr)) + "'";
    if (l.hideCountries && l.hideCountries.length) a += ' data-hide="' + esc(l.hideCountries.join(",")) + '"';
    return a;
  }

  function featured(l) {
    var hasImg = !!l.image;
    var size = hasImg ? (l.size || "big") : "button";
    var anim = l.animation && l.animation !== "none" ? " anim-" + l.animation : "";
    var tStyle = l.titleColor ? ' style="color:' + esc(l.titleColor) + '"' : "";
    var icon = "";
    if (l.icon) icon = '<img class="ficon" src="' + l.icon + '" alt="">';
    else if (l.useIcon) icon = iconSvg(l.platform || guessPlatform(l.url), "ficon");
    var cls = "flink f-" + size + anim;
    if (size === "big" || size === "medium") {
      return '<a class="' + cls + '"' + linkAttrs(l) + '><img class="fimg" src="' + l.image + '" alt="" loading="lazy">' +
        '<span class="fshade"></span><span class="ftitle"' + tStyle + ">" + icon + esc(l.title) + "</span></a>";
    }
    var bg = ' style="background:' + esc(bgCss(l)) + '"';
    if (size === "small") {
      return '<a class="' + cls + '"' + linkAttrs(l) + bg + '><img class="fthumb" src="' + l.image + '" alt="" loading="lazy">' +
        '<span class="ftitle"' + tStyle + ">" + esc(l.title) + "</span>" + (icon || '<span class="fpad"></span>') + "</a>";
    }
    return '<a class="' + cls + '"' + linkAttrs(l) + bg + ">" + (icon || '<span class="fpad"></span>') +
      '<span class="ftitle"' + tStyle + ">" + esc(l.title || l.url) + '</span><span class="fpad"></span></a>';
  }

  function guessPlatform(url) {
    url = String(url || "").toLowerCase();
    var map = { "instagram.": "instagram", "tiktok.": "tiktok", "x.com": "x", "twitter.": "x", "snapchat.": "snapchat",
      "facebook.": "facebook", "youtube.": "youtube", "youtu.be": "youtube", "onlyfans.": "onlyfans", "t.me": "telegram",
      "telegram.": "telegram", "wa.me": "whatsapp", "whatsapp.": "whatsapp", "threads.": "threads", "twitch.": "twitch",
      "reddit.": "reddit", "discord.": "discord", "spotify.": "spotify", "pinterest.": "pinterest", "patreon.": "patreon",
      "kick.com": "kick", "linktr.ee": "linktree", "fansly.": "fansly", "mym.": "mym", "paypal.": "paypal",
      "mailto:": "email", "tel:": "phone" };
    for (var k in map) if (url.indexOf(k) !== -1) return map[k];
    return "link";
  }

  function socialIcon(s, style) {
    var name = (window.PLATFORMS[s.platform] || {}).name || "Lien";
    var inner = style === "white-circle" ? iconSvg(s.platform, "sico", "url(#ig)") : iconSvg(s.platform, "sico");
    return '<a class="soc soc-' + style + '" href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener" aria-label="' +
      esc(name) + '">' + inner + "</a>";
  }

  function socialGrid(socials) {
    return '<div class="sgrid">' + socials.map(function (s) {
      var name = (window.PLATFORMS[s.platform] || {}).name || "Lien";
      return '<a class="sgi" href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener">' + iconSvg(s.platform, "sgico") +
        "<span>" + esc(name) + "</span></a>";
    }).join("") + "</div>";
  }

  function section(sec, p) {
    if (!sec.enabled) return "";
    if (sec.type === "featured") {
      var items = (sec.items || []).filter(function (l) { return l.url || l.title; });
      if (!items.length) return "";
      return '<section class="sec">' + items.map(featured).join("") + "</section>";
    }
    if (sec.type === "gallery") {
      if (!(sec.photos || []).length) return "";
      return '<section class="sec"><div class="gal">' + sec.photos.map(function (ph, i) {
        return '<button class="gph" data-i="' + i + '"><img src="' + ph + '" alt="" loading="lazy"></button>';
      }).join("") + "</div></section>";
    }
    if (sec.type === "contact") {
      var c = sec.contact || {}, rows = [];
      if (c.email) rows.push(["email", "mailto:" + c.email, c.email]);
      if (c.phone) rows.push(["phone", "tel:" + c.phone.replace(/[^\d+]/g, ""), c.phone]);
      if (c.whatsapp) rows.push(["whatsapp", "https://wa.me/" + c.whatsapp.replace(/[^\d]/g, ""), "WhatsApp"]);
      if (!rows.length) return "";
      return '<section class="sec"><h2 class="sh">Coordonnées</h2><div class="contact">' + rows.map(function (r) {
        return '<a class="crow" href="' + esc(r[1]) + '">' + iconSvg(r[0], "cico") + "<span>" + esc(r[2]) + "</span></a>";
      }).join("") + '<button class="crow vcard">' + iconSvg("link", "cico") + "<span>Enregistrer le contact</span></button></div></section>";
    }
    if (sec.type === "socialgrid") {
      if (!(p.socials || []).length) return "";
      return '<section class="sec">' + socialGrid(p.socials) + "</section>";
    }
    return "";
  }

  /* --- Script exécuté sur la page publique --- */
  function runtime() {
    var D = JSON.parse(document.getElementById("pdata").textContent);
    var ua = navigator.userAgent || "";
    var inApp = /Instagram|FBAN|FBAV|FB_IAB|BytedanceWebview|musical_ly|TikTok|Snapchat|Twitter/i.test(ua);
    var isAndroid = /Android/i.test(ua), isIOS = /iPhone|iPad|iPod/i.test(ua);

    // Âge
    var gate = document.getElementById("gate");
    if (gate) {
      var ok = false;
      try { ok = sessionStorage.getItem("age-ok") === "1"; } catch (e) {}
      if (ok) gate.remove();
      else {
        gate.hidden = false;
        gate.querySelector(".gyes").onclick = function () { try { sessionStorage.setItem("age-ok", "1"); } catch (e) {} gate.remove(); };
        gate.querySelector(".gno").onclick = function () { location.href = "https://www.google.com"; };
      }
    }

    // Bannière deeplink : sortir du navigateur intégré Instagram / TikTok
    if (D.deeplink && inApp && (isAndroid || isIOS)) {
      var here = location.href, target;
      if (isAndroid) target = "intent://" + here.replace(/^https?:\/\//, "") + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(here) + ";end";
      else target = "x-safari-" + here;
      var b = document.getElementById("dl");
      b.hidden = false;
      b.querySelector("a").href = target;
      if (isAndroid) { try { if (!sessionStorage.getItem("dl-tried")) { sessionStorage.setItem("dl-tried", "1"); location.href = target; } } catch (e) {} }
    }

    // Liens d'attribution selon la provenance du visiteur
    var q = new URLSearchParams(location.search);
    var src = (q.get("src") || q.get("utm_source") || "").toLowerCase();
    if (!src) {
      var ref = (document.referrer || "").toLowerCase(), tests = [
        ["instagram", /instagram/i], ["tiktok", /tiktok|bytedance|musical_ly/i], ["x", /twitter|t\.co|x\.com/i],
        ["facebook", /facebook|fban|fbav|fb_iab/i], ["snapchat", /snapchat/i], ["reddit", /reddit/i], ["youtube", /youtube/i]];
      for (var i = 0; i < tests.length; i++) if (tests[i][1].test(ua) || tests[i][1].test(ref)) { src = tests[i][0]; break; }
    }
    if (src) document.querySelectorAll("[data-attr]").forEach(function (a) {
      JSON.parse(a.getAttribute("data-attr")).forEach(function (x) { if (x.s === src) a.href = x.u; });
    });

    // Masquer certains liens selon le pays
    var hidden = document.querySelectorAll("[data-hide]");
    if (hidden.length) {
      hidden.forEach(function (a) { a.style.display = "none"; });
      var done = false;
      var reveal = function (cc) {
        if (done) return; done = true;
        hidden.forEach(function (a) {
          if (!cc || a.getAttribute("data-hide").split(",").indexOf(cc) === -1) a.style.display = "";
        });
      };
      setTimeout(function () { reveal(null); }, 3000);
      fetch("https://api.country.is/").then(function (r) { return r.json(); })
        .then(function (j) { reveal((j.country || "").toUpperCase()); })
        .catch(function () {
          fetch("https://ipapi.co/country/").then(function (r) { return r.text(); })
            .then(function (t) { reveal(t.trim().toUpperCase()); }).catch(function () { reveal(null); });
        });
    }

    // Galerie plein écran
    var lb = document.getElementById("lb");
    document.querySelectorAll(".gph").forEach(function (g) {
      g.onclick = function () { lb.querySelector("img").src = g.querySelector("img").src; lb.hidden = false; };
    });
    if (lb) lb.onclick = function () { lb.hidden = true; };

    // Fiche contact (vCard)
    var vc = document.querySelector(".vcard");
    if (vc) vc.onclick = function () {
      var c = D.contact || {};
      var v = "BEGIN:VCARD\nVERSION:3.0\nFN:" + D.name + "\n" + (c.phone ? "TEL:" + c.phone + "\n" : "") +
        (c.email ? "EMAIL:" + c.email + "\n" : "") + "URL:" + location.href + "\nEND:VCARD";
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([v], { type: "text/vcard" }));
      a.download = (D.name || "contact") + ".vcf"; a.click();
    };
  }

  var CSS = [
    "*{box-sizing:border-box;margin:0;padding:0}",
    "html,body{background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Inter','Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased}",
    "a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}",
    ".bgblur{position:fixed;inset:0;background-size:cover;background-position:center;filter:blur(40px) brightness(.35);transform:scale(1.2);z-index:0}",
    ".wrap{position:relative;z-index:1;max-width:480px;margin:0 auto;min-height:100vh;background:#000;padding-bottom:48px;overflow:hidden}",
    ".hero{position:relative;height:min(72vh,640px);overflow:hidden}",
    ".hero img,.hero video{width:100%;height:100%;object-fit:cover;display:block}",
    ".hero:after{content:'';position:absolute;inset:auto 0 0 0;height:55%;background:linear-gradient(to bottom,rgba(0,0,0,0),rgba(0,0,0,.75) 60%,#000)}",
    ".hero.none{height:220px;background:linear-gradient(160deg,#2b1030,#000)}",
    ".id{position:relative;margin-top:-120px;z-index:2;text-align:center;padding:0 20px}",
    ".name{font-size:40px;font-weight:800;letter-spacing:-.02em;line-height:1.05;display:inline-flex;align-items:center;gap:8px}",
    ".badge{width:30px;height:30px;flex:none}",
    ".handle{margin-top:6px;color:rgba(255,255,255,.62);font-size:18px;font-weight:500}",
    ".bio{margin:12px auto 0;max-width:360px;color:rgba(255,255,255,.82);font-size:15px;line-height:1.45;white-space:pre-line}",
    ".socs{display:flex;justify-content:center;flex-wrap:wrap;gap:16px;margin-top:22px}",
    ".soc{display:grid;place-items:center;transition:transform .15s}.soc:active{transform:scale(.92)}",
    ".sico{width:30px;height:30px}",
    ".soc-plain .sico{width:38px;height:38px;color:#fff}",
    ".soc-grad-circle,.soc-white-circle{width:52px;height:52px;border-radius:50%}",
    ".soc-grad-circle{background:linear-gradient(135deg," + ICON_GRAD.join(",") + ");color:#fff}",
    ".soc-white-circle{background:#fff}",
    ".soc-grad-square{width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg," + ICON_GRAD.join(",") + ");color:#fff}",
    ".sec{padding:0 16px;margin-top:26px;display:flex;flex-direction:column;gap:14px}",
    ".sh{font-size:15px;font-weight:600;color:rgba(255,255,255,.55);text-transform:uppercase;letter-spacing:.06em;padding-left:4px}",
    ".flink{position:relative;display:flex;align-items:center;border-radius:22px;overflow:hidden;transition:transform .15s}.flink:active{transform:scale(.98)}",
    ".f-big{aspect-ratio:16/11}.f-medium{aspect-ratio:16/7}",
    ".fimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}",
    ".fshade{position:absolute;inset:auto 0 0 0;height:50%;background:linear-gradient(to bottom,transparent,rgba(0,0,0,.65))}",
    ".f-big .ftitle,.f-medium .ftitle{position:absolute;left:12px;right:12px;bottom:16px;text-align:center;font-size:24px;font-weight:800;text-shadow:0 2px 12px rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;gap:8px}",
    ".f-medium .ftitle{font-size:20px;bottom:12px}",
    ".f-small{min-height:76px;padding:8px;gap:12px}.fthumb{width:60px;height:60px;border-radius:14px;object-fit:cover;flex:none}",
    ".f-small .ftitle{flex:1;font-weight:700;font-size:16px;text-align:center}",
    ".f-button{min-height:60px;padding:8px 14px;gap:10px}.f-button .ftitle{flex:1;text-align:center;font-weight:700;font-size:16px}",
    ".ficon{width:26px;height:26px;flex:none;border-radius:6px;object-fit:cover}.fpad{width:26px;flex:none}",
    ".anim-pulse{animation:pulse 1.8s ease-in-out infinite}@keyframes pulse{50%{transform:scale(1.035)}}",
    ".anim-shake{animation:shake 3s ease-in-out infinite}@keyframes shake{0%,84%,100%{transform:rotate(0)}87%{transform:rotate(-2deg)}90%{transform:rotate(2deg)}93%{transform:rotate(-1.5deg)}96%{transform:rotate(1.5deg)}}",
    ".anim-bounce{animation:bounce 2s ease infinite}@keyframes bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-7px)}}",
    ".anim-glow{animation:glow 2s ease-in-out infinite}@keyframes glow{50%{box-shadow:0 0 0 3px rgba(255,79,163,.6),0 0 28px rgba(255,79,163,.65)}}",
    ".anim-shine:before{content:'';position:absolute;z-index:3;top:0;bottom:0;width:45%;background:linear-gradient(105deg,transparent,rgba(255,255,255,.35),transparent);animation:shine 2.8s ease-in-out infinite;left:-60%}@keyframes shine{60%,100%{left:130%}}",
    ".gal{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.gph{aspect-ratio:1;border-radius:12px;overflow:hidden}.gph img{width:100%;height:100%;object-fit:cover;display:block}",
    ".contact{display:flex;flex-direction:column;gap:8px}.crow{display:flex;align-items:center;gap:12px;background:#1c1c1e;border-radius:16px;padding:14px 16px;font-weight:600;text-align:left;width:100%}.cico{width:22px;height:22px;flex:none}",
    ".sgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.sgi{display:flex;align-items:center;gap:10px;background:#1c1c1e;border-radius:16px;padding:14px;font-weight:600}.sgico{width:24px;height:24px;flex:none}",
    "#dl{position:fixed;top:0;left:0;right:0;z-index:20;display:flex;align-items:center;gap:10px;padding:10px 14px;background:rgba(20,20,22,.94);backdrop-filter:blur(12px);font-size:14px;border-bottom:1px solid rgba(255,255,255,.08)}",
    "#dl span{flex:1}#dl a{background:linear-gradient(90deg,#ff2e8a,#ffb36b);padding:8px 14px;border-radius:99px;font-weight:700;white-space:nowrap}",
    "#lb{position:fixed;inset:0;z-index:30;background:rgba(0,0,0,.94);display:grid;place-items:center;padding:16px}#lb img{max-width:100%;max-height:100%;border-radius:12px}",
    "#gate{position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.7);backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px);display:grid;place-items:center;padding:24px;text-align:center}",
    "#gate .gbox{max-width:340px}#gate h2{font-size:26px;margin-bottom:10px}#gate p{color:rgba(255,255,255,.7);line-height:1.45;margin-bottom:22px}",
    "#gate button{display:block;width:100%;padding:15px;border-radius:99px;font-weight:700;margin-top:10px}.gyes{background:#fff;color:#000!important}.gno{background:#222}",
    "[hidden]{display:none!important}",
    ".foot{text-align:center;margin-top:36px;font-size:12px;color:rgba(255,255,255,.3)}"
  ].join("\n");

  var BADGE = '<svg class="badge" viewBox="0 0 24 24" aria-label="Vérifié"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b7bff"/><stop offset="1" stop-color="#5b6cff"/></linearGradient></defs>' +
    '<path fill="url(#bg)" d="M12 1.5l2.6 1.9 3.2-.2 1 3 2.6 1.9-1 3 1 3-2.6 1.9-1 3-3.2-.2L12 22.5l-2.6-1.9-3.2.2-1-3-2.6-1.9 1-3-1-3 2.6-1.9 1-3 3.2.2z"/>' +
    '<path fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M7.8 12.3l2.8 2.8 5.6-5.8"/></svg>';

  window.buildPage = function (p, opts) {
    opts = opts || {};
    var socials = (p.socials || []).filter(function (s) { return s.url; });
    var useGrid = (p.sections || []).some(function (s) { return s.type === "socialgrid" && s.enabled; });
    var contactSec = (p.sections || []).filter(function (s) { return s.type === "contact"; })[0];
    var title = (p.name || "Profil") + (p.handle ? " (@" + p.handle.replace(/^@/, "") + ")" : "");
    var hero = !p.cover ? '<div class="hero none"></div>' :
      p.coverType === "video"
        ? '<div class="hero"><video src="' + p.cover + '" autoplay muted loop playsinline></video></div>'
        : '<div class="hero"><img src="' + p.cover + '" alt="' + esc(p.name) + '"></div>';
    var data = { name: p.name, deeplink: !!p.deeplink, contact: contactSec && contactSec.enabled ? contactSec.contact : null };

    return "<!doctype html>\n<html lang=\"fr\"><head><meta charset=\"utf-8\">" +
      '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
      "<title>" + esc(title) + "</title>" +
      '<meta name="description" content="' + esc(p.bio || ("Tous les liens de " + (p.name || ""))) + '">' +
      '<meta property="og:title" content="' + esc(title) + '">' +
      (p.shareImage ? '<meta property="og:image" content="' + esc(p.shareImage) + '">' : "") +
      '<meta name="theme-color" content="#000000">' +
      (p.adult ? '<meta name="rating" content="adult">' : "") +
      "<style>" + CSS + "</style></head><body>" +
      (p.cover && p.coverType !== "video" ? '<div class="bgblur" style="background-image:url(' + p.cover + ')"></div>' : "") +
      '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="ig" x1="0" y1="0" x2="1" y2="1">' +
      ICON_GRAD.map(function (c, i) { return '<stop offset="' + i / 2 + '" stop-color="' + c + '"/>'; }).join("") + "</linearGradient></defs></svg>" +
      '<div id="dl" hidden><span>Pour une meilleure expérience, ouvre cette page dans ton navigateur</span><a href="#">Ouvrir</a></div>' +
      (p.adult ? '<div id="gate" hidden><div class="gbox"><h2>Contenu 18+</h2><p>Cette page peut contenir des liens vers du contenu réservé aux adultes. Confirme que tu as au moins 18 ans pour continuer.</p><button class="gyes">J\'ai 18 ans ou plus</button><button class="gno">Quitter</button></div></div>' : "") +
      '<main class="wrap">' + hero +
      '<div class="id"><h1 class="name">' + esc(p.name) + (p.verified ? BADGE : "") + "</h1>" +
      (p.handle ? '<div class="handle">@' + esc(p.handle.replace(/^@/, "")) + "</div>" : "") +
      (p.bio ? '<p class="bio">' + esc(p.bio) + "</p>" : "") +
      (socials.length && !useGrid ? '<nav class="socs">' + socials.map(function (s) { return socialIcon(s, p.iconStyle || "plain"); }).join("") + "</nav>" : "") +
      "</div>" +
      (p.sections || []).map(function (s) { return section(s, Object.assign({}, p, { socials: socials })); }).join("") +
      '<div class="foot">© ' + new Date().getFullYear() + " " + esc(p.name) + "</div>" +
      '</main><div id="lb" hidden><img alt=""></div>' +
      '<script type="application/json" id="pdata">' + JSON.stringify(data).replace(/</g, "\\u003c") + "</script>" +
      (opts.preview ? "" : "<script>(" + runtime.toString() + ")();</script>") +
      (opts.preview ? "<script>(" + runtime.toString().replace("var gate = document.getElementById(\"gate\");", "var gate = null;") + ")();document.addEventListener('click',function(e){var a=e.target.closest('a');if(a){e.preventDefault();}},true);</script>" : "") +
      "</body></html>";
  };

  // Aperçu d'un seul lien en vedette (utilisé par l'éditeur)
  window.buildPage.linkPreview = function (l) {
    return '<!doctype html><html><head><meta charset="utf-8"><style>' + CSS +
      'body{background:transparent}.sec{margin:0;padding:0}</style></head><body><div class="sec">' + featured(l) + '</div></body></html>';
  };
  window.buildPage.safeUrl = safeUrl;
  window.buildPage.iconSvg = iconSvg;
  window.buildPage.guessPlatform = guessPlatform;
})();

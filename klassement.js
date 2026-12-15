/* =====================================================================
   Spelplein klassement
   Bewaart scores in Supabase en toont een top 10 na elk spel.
   Gebruik in een spel:
     <script src="klassement.js"></script>
     Spelplein.eindKaart({spel:"spellingrace", titel:"Spellingrace", vak:"Taal", score:420});
   ===================================================================== */
(function () {
  const SUPABASE_URL = "https://hnglwugrvqkifylkykqb.supabase.co";
  const SUPABASE_KEY = "sb_publishable_OrSLeEVN28dPeqfROXJI9Q_8rA_5JuB"; // publieke sleutel, mag in de code
  const API = SUPABASE_URL + "/rest/v1/";
  const KOP = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };
  const NAAM_SLEUTEL = "spelplein-naam";

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const schoon = n => String(n || "").replace(/\s+/g, " ").trim().slice(0, 20);

  function naam() { try { return localStorage.getItem(NAAM_SLEUTEL) || ""; } catch (e) { return ""; } }
  function bewaarNaam(n) { try { localStorage.setItem(NAAM_SLEUTEL, schoon(n)); } catch (e) {} }

  async function stuurScore(d) {
    const rij = { naam: schoon(d.naam), spel: d.spel, vak: d.vak, score: Math.max(0, Math.min(1000, Math.round(d.score))) };
    const r = await fetch(API + "scores", { method: "POST", headers: Object.assign({ Prefer: "return=minimal" }, KOP), body: JSON.stringify(rij) });
    if (!r.ok) throw new Error("Score niet bewaard (" + r.status + ")");
  }

  // Beste score per leerling per spel
  async function haalKlassement(filter) {
    let q = "klassement?select=naam,spel,vak,score,laatst&order=score.desc&limit=1000";
    if (filter && filter.spel) q += "&spel=eq." + encodeURIComponent(filter.spel);
    if (filter && filter.vak) q += "&vak=eq." + encodeURIComponent(filter.vak);
    const r = await fetch(API + q, { headers: KOP });
    if (!r.ok) throw new Error("Klassement niet geladen (" + r.status + ")");
    return r.json();
  }

  // Telt per leerling de beste score van elk spel op
  function optellen(rijen) {
    const m = new Map();
    rijen.forEach(r => {
      const k = r.naam.toLowerCase();
      const p = m.get(k) || { naam: r.naam, score: 0, spellen: 0 };
      p.score += r.score; p.spellen++; m.set(k, p);
    });
    return [...m.values()].sort((a, b) => b.score - a.score || a.naam.localeCompare(b.naam));
  }

  function lijstHTML(lijst, eigen, max) {
    if (!lijst.length) return '<p class="sp-leeg">Nog geen scores. Wie wordt de eerste?</p>';
    const eigenK = (eigen || "").toLowerCase();
    let rijen = lijst.slice(0, max || 10).map((p, i) => rijHTML(p, i + 1, p.naam.toLowerCase() === eigenK));
    const pos = lijst.findIndex(p => p.naam.toLowerCase() === eigenK);
    if (pos >= (max || 10)) rijen.push('<li class="sp-stip">…</li>' + rijHTML(lijst[pos], pos + 1, true));
    return '<ol class="sp-lijst">' + rijen.join("") + "</ol>";
  }
  function rijHTML(p, plaats, ik) {
    const medaille = ["", "🥇", "🥈", "🥉"][plaats] || plaats;
    return '<li class="' + (ik ? "sp-ik" : "") + '"><span class="sp-plaats">' + medaille + '</span><span class="sp-naam">' + esc(p.naam) + (ik ? " (jij)" : "") + '</span><span class="sp-score">' + p.score + "</span></li>";
  }

  const CSS = `
  .sp-scherm{position:fixed;inset:0;z-index:99999;background:rgba(20,24,48,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:ui-rounded,"Nunito","Segoe UI",system-ui,sans-serif;animation:spIn .25s ease}
  @keyframes spIn{from{opacity:0}to{opacity:1}}
  .sp-doos{background:#fff;color:#1F2340;border-radius:24px;max-width:420px;width:100%;max-height:92vh;overflow:auto;padding:24px 22px 20px;box-shadow:0 20px 60px rgba(0,0,0,.3);text-align:center}
  .sp-doos h2{margin:0 0 4px;font-size:26px;font-weight:900}
  .sp-sub{margin:0 0 14px;color:#5B6080;font-size:16px}
  .sp-groot{font-size:48px;font-weight:900;line-height:1;background:linear-gradient(90deg,#6C4CF1,#FF5C8A);-webkit-background-clip:text;background-clip:text;color:transparent;margin:6px 0 2px}
  .sp-veld{font:inherit;font-size:20px;font-weight:800;width:100%;padding:12px 14px;border:3px solid #DCD3FF;border-radius:14px;text-align:center;outline:none;margin:6px 0 4px}
  .sp-veld:focus{border-color:#6C4CF1}
  .sp-tip{font-size:13px;color:#5B6080;margin:0 0 12px}
  .sp-knoppen{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:14px}
  .sp-knop{font:inherit;font-weight:900;font-size:17px;border:0;border-radius:999px;padding:12px 20px;cursor:pointer;background:#6C4CF1;color:#fff;box-shadow:0 4px 0 #4B32B8;text-decoration:none;display:inline-block}
  .sp-knop:active{transform:translateY(2px);box-shadow:0 2px 0 #4B32B8}
  .sp-knop.wit{background:#F1EEFF;color:#4B32B8;box-shadow:0 4px 0 #DCD3FF}
  .sp-lijst{list-style:none;margin:10px 0 0;padding:0;text-align:left}
  .sp-lijst li{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:12px;font-weight:800;font-size:17px}
  .sp-lijst li:nth-child(odd){background:#F7F5FF}
  .sp-lijst li.sp-ik{background:#FFF3C4;outline:2px solid #FFC93C}
  .sp-lijst li.sp-stip{background:none;justify-content:center;color:#9AA0BC;padding:0}
  .sp-plaats{width:32px;text-align:center;font-size:18px}
  .sp-naam{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sp-score{font-variant-numeric:tabular-nums;color:#6C4CF1}
  .sp-leeg{color:#5B6080}
  .sp-fout{color:#D93A5B;font-weight:800}
  @media print{.sp-scherm{display:none}}`;
  function stijl() {
    if (document.getElementById("sp-stijl")) return;
    const s = document.createElement("style"); s.id = "sp-stijl"; s.textContent = CSS; document.head.appendChild(s);
  }
  function scherm(html) {
    stijl();
    const d = document.createElement("div"); d.className = "sp-scherm";
    d.innerHTML = '<div class="sp-doos" role="dialog" aria-modal="true">' + html + "</div>";
    document.body.appendChild(d); return d;
  }

  // Vraagt de naam (of bevestigt de bewaarde naam). Geeft een Promise met de naam, of "" als de leerling overslaat.
  function vraagNaam(voorstel, score) {
    return new Promise(klaar => {
      const huidig = schoon(voorstel || naam());
      const d = scherm(
        '<h2>Knap gespeeld!</h2><div class="sp-groot">' + esc(score) + '</div><p class="sp-sub">punten</p>' +
        '<p style="margin:10px 0 0;font-weight:800">Met welke naam wil je in het klassement?</p>' +
        '<input class="sp-veld" maxlength="20" autocomplete="off" placeholder="Jouw voornaam" value="' + esc(huidig) + '">' +
        '<p class="sp-tip">Gebruik je voornaam of een bijnaam.</p>' +
        '<div class="sp-knoppen"><button class="sp-knop" data-ok>In het klassement</button><button class="sp-knop wit" data-nee>Overslaan</button></div>');
      const veld = d.querySelector("input");
      setTimeout(() => { veld.focus(); veld.select(); }, 50);
      const ok = () => { const n = schoon(veld.value); if (!n) { veld.focus(); return; } bewaarNaam(n); d.remove(); klaar(n); };
      d.querySelector("[data-ok]").onclick = ok;
      veld.addEventListener("keydown", e => { if (e.key === "Enter") ok(); e.stopPropagation(); });
      d.querySelector("[data-nee]").onclick = () => { d.remove(); klaar(""); };
    });
  }

  // Na het spel: naam vragen, score insturen en de top 10 van dit spel tonen
  async function eindKaart(o) {
    const score = Math.max(0, Math.min(1000, Math.round(o.score)));
    const n = await vraagNaam(o.naam, score);
    if (!n) return;
    const d = scherm('<h2>🏆 Klassement</h2><p class="sp-sub">' + esc(o.titel || o.spel) + '</p><div data-inhoud><p class="sp-sub">Even laden…</p></div>' +
      '<div class="sp-knoppen"><a class="sp-knop" href="' + (o.klassementLink || "klassement.html") + '">Alle klassementen</a><button class="sp-knop wit" data-sluit>Sluiten</button></div>');
    d.querySelector("[data-sluit]").onclick = () => d.remove();
    const inhoud = d.querySelector("[data-inhoud]");
    try {
      await stuurScore({ naam: n, spel: o.spel, vak: o.vak, score });
      const lijst = optellen(await haalKlassement({ spel: o.spel }));
      inhoud.innerHTML = '<p class="sp-sub" style="margin:0">Jij scoorde <b>' + score + '</b> punten. Je beste score telt.</p>' + lijstHTML(lijst, n, 10);
    } catch (e) {
      inhoud.innerHTML = '<p class="sp-fout">Het klassement is nu niet bereikbaar. Je score is niet bewaard.</p>';
    }
  }

  window.Spelplein = { naam, bewaarNaam, stuurScore, haalKlassement, optellen, lijstHTML, vraagNaam, eindKaart, esc };
})();

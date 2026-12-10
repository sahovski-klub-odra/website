/**
 * HTML shell for the Sveltia CMS pages (/admin/ and /admin/trener/).
 *
 * Besides loading the CMS it adds a small "publishing status" badge: after a save, Sveltia commits to
 * GitHub and GitHub Actions rebuilds the site (~1–3 min). The badge polls the public GitHub API for the
 * latest "Deploy to GitHub Pages" run and shows "Objavljivanje u tijeku… / Objavljeno ✓ / Greška".
 * For a private repository the API needs a token, so the badge then only links to the Actions page.
 */
export function adminPage(opts: { title: string; assets: string; repo: string; workflowFile?: string }): string {
  const { title, assets, repo, workflowFile = 'deploy.yml' } = opts;
  return `<!doctype html>
<html lang="hr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>${title}</title>
  <link rel="icon" href="${assets}../favicon.svg" type="image/svg+xml" />
  <style>
    #odra-publish{position:fixed;right:12px;bottom:12px;z-index:2147483000;font:600 13px/1.2 system-ui,-apple-system,'Segoe UI',sans-serif;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:999px;background:#17191c;color:#f5f0e6;box-shadow:0 6px 24px -8px rgba(0,0,0,.6);text-decoration:none;opacity:.94}
    #odra-publish[hidden]{display:none}
    #odra-publish i{width:9px;height:9px;border-radius:50%;background:#9aa0a6;flex:none}
    #odra-publish[data-s=running] i{background:#d9b56d;animation:odra-p 1.2s ease-in-out infinite}
    #odra-publish[data-s=ok] i{background:#81b64c}
    #odra-publish[data-s=fail] i{background:#e5484d}
    @keyframes odra-p{50%{opacity:.25}}
    @media (prefers-reduced-motion:reduce){#odra-publish i{animation:none!important}}
    /* phones: the status badge shrinks to a dot (text only while publishing or on error) so it does not cover fields */
    @media (max-width:640px){#odra-publish{right:8px;bottom:72px;padding:9px;font-size:12px}#odra-publish:not([data-s=running]):not([data-s=fail]) span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
    /* ---- ŠK Odra look for the CMS: warm neutral surfaces + gold accent (Sveltia's own theme variable) ---- */
    :root:root{--sui-base-hue:40}
    /* section headings in the article form (field type "odra-section", src/cms/editorial/index.ts) */
    .odra-section{border-top:2px solid #d9b56d;margin-top:-4px;padding-top:6px}
    .odra-section p{margin:0;font-size:13px;line-height:1.45;color:var(--sui-secondary-foreground-color,#6b6f75)}
    [data-key-path^="_odra_s"] > header, [data-key-path^="_odra_s"] .label{font-size:17px!important;letter-spacing:.01em}
    /* SEO panel */
    .odra-seo{display:grid;gap:12px;font-size:14px}
    .odra-serp{background:#fff;color:#202124;border:1px solid #e4e1da;border-radius:12px;padding:12px 14px;font-family:Arial,sans-serif;max-width:640px}
    .odra-serp-url{font-size:12px;color:#4d5156;overflow-wrap:anywhere}
    .odra-serp-title{font-size:19px;line-height:1.3;color:#1a0dab;margin:4px 0;overflow-wrap:anywhere}
    .odra-serp-desc{font-size:13.5px;line-height:1.5;color:#4d5156}
    .odra-meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;color:var(--sui-secondary-foreground-color,#6b6f75)}
    .odra-count{font-variant-numeric:tabular-nums;font-weight:700;color:#2f7d32}
    .odra-count.over{color:#c0392b}
    .odra-suggs{display:grid;gap:8px}
    .odra-sugg{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center;padding:8px 10px;border-radius:10px;background:hsl(40 60% 50% / .1);border:1px solid hsl(40 60% 45% / .3)}
    .odra-sugg span{grid-column:1/-1;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:hsl(40 70% 30%)}
    .odra-sugg q{quotes:none;line-height:1.4}
    .odra-sugg button,.odra-ai button{font:600 13px/1 inherit;cursor:pointer;border-radius:999px;padding:9px 14px;min-height:36px;border:1px solid hsl(40 70% 35%);background:transparent;color:inherit}
    .odra-ai button{background:#17191c;color:#f5d58f;border-color:#17191c}
    .odra-sugg button:hover,.odra-ai button:hover{filter:brightness(1.1)}
    .odra-checks{list-style:none;margin:0;padding:10px 12px;display:grid;gap:5px;border-radius:10px;border:1px solid var(--sui-primary-border-color,#ddd)}
    .odra-checks li{display:flex;gap:8px;align-items:baseline;line-height:1.35}
    .odra-checks i{font-style:normal;font-weight:800;width:1.2em;text-align:center}
    .odra-checks .ok i{color:#2f7d32}.odra-checks .todo i{color:#c0392b}.odra-checks .opt i{color:#9a8a5a}
    .odra-checks small{color:var(--sui-secondary-foreground-color,#6b6f75)}
    .odra-ai{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
    .odra-ai small{flex:1 1 220px;color:var(--sui-secondary-foreground-color,#6b6f75);line-height:1.4}
    /* match table preview inside the text editor */
    .odra-mt{overflow-x:auto}
    .odra-mt table{border-collapse:collapse;font:14px system-ui,sans-serif;min-width:100%;background:#17191c;color:#f5f0e6;border-radius:10px;overflow:hidden}
    .odra-mt th{color:#d9b56d;text-align:left;padding:7px 9px;border-bottom:1px solid rgba(217,181,109,.6);font-size:12px;text-transform:uppercase;letter-spacing:.05em}
    .odra-mt td{padding:6px 9px;border-top:1px solid rgba(255,255,255,.06)}
    .odra-mt .t,.odra-mt .r{color:#d9b56d;font-weight:700;text-align:center;white-space:nowrap}
    .odra-mt small{opacity:.6}
    /* "Novi članak" page */
    .odra-new{max-width:980px;margin:0 auto;padding:24px 20px 60px;line-height:1.5}
    .odra-new h1{font-size:28px;margin:0 0 6px}
    .odra-new h2{font-size:19px;margin:36px 0 10px}
    .odra-new-lead{margin:0 0 20px;color:var(--sui-secondary-foreground-color,#6b6f75)}
    .odra-new-grid{list-style:none;margin:0;padding:0;display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
    .odra-new-grid a,.odra-new-grid a *{text-decoration:none!important}
    .odra-new-grid a{display:grid;align-content:start;justify-items:start;gap:6px;height:100%;box-sizing:border-box;padding:18px;border-radius:14px;text-decoration:none;color:inherit;background:var(--sui-primary-background-color,#fff);border:1px solid var(--sui-primary-border-color,#ddd);transition:border-color .15s,transform .15s}
    .odra-new-grid a:hover,.odra-new-grid a:focus-visible{border-color:#c9a14f;transform:translateY(-2px)}
    .odra-new-grid a:focus-visible{outline:2px solid #c9a14f;outline-offset:2px}
    .odra-new-grid .material-symbols-outlined{font-size:30px;color:#b8892f}
    .odra-new-grid strong{font-size:17px}
    .odra-new-grid small{font-size:13.5px;color:var(--sui-secondary-foreground-color,#6b6f75)}
    .odra-stats-btn{display:inline-block;padding:12px 22px;border-radius:999px;background:#17191c;color:#f5d58f!important;font-weight:700;text-decoration:none!important}
    .odra-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:8px 0 6px}
    .odra-stat{padding:16px 18px;border-radius:14px;background:#17191c;color:#f5f0e6;display:grid;gap:4px}
    .odra-stat b{font-size:30px;line-height:1;color:#d9b56d;font-variant-numeric:tabular-nums}
    .odra-stat span{font-size:13px;text-transform:uppercase;letter-spacing:.08em;opacity:.75}
    .odra-top{padding:0;margin:0;list-style:none;counter-reset:t;display:grid;gap:2px}
    .odra-top li{counter-increment:t;display:flex;gap:10px;align-items:baseline;padding:9px 12px;border-radius:10px;background:var(--sui-primary-background-color,#fff);border:1px solid var(--sui-primary-border-color,#e5e5e5)}
    .odra-top li::before{content:counter(t) '.';width:1.8em;color:#b8892f;font-weight:700}
    .odra-top a{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit}
    .odra-top b{font-variant-numeric:tabular-nums}
    .odra-new-steps{padding-left:22px;display:grid;gap:6px}
    .odra-new-note{margin-top:18px;padding:12px 14px;border-radius:10px;background:hsl(40 60% 50% / .1);border:1px solid hsl(40 60% 45% / .3)}
    @media (prefers-reduced-motion:reduce){.odra-new-grid a{transition:none}.odra-new-grid a:hover{transform:none}}
  </style>
</head>
<body>
  <!-- Croatian interface by default (Sveltia ships a Croatian translation). Anyone can still switch the
       language in the CMS under account menu → Settings → Language; that choice is kept. -->
  <script>
  try {
    var k = 'sveltia-cms.prefs', p = JSON.parse(localStorage.getItem(k) || '{}') || {};
    if (!p.locale) { p.locale = 'hr'; localStorage.setItem(k, JSON.stringify(p)); }
  } catch (e) {}
  </script>
  <!-- Sveltia CMS, self-hosted (version pinned in package.json, copied by scripts/copy-vendor-assets.mjs) -->
  <script src="${assets}sveltia/sveltia-cms.js"></script>
  <!-- add-ons (src/cms/main.ts): chess game/diagram/table, match table, article templates, SEO panel, live preview -->
  <script src="${assets}cms.js"></script>
  <a id="odra-publish" href="https://github.com/${repo}/actions/workflows/${workflowFile}" target="_blank" rel="noopener" hidden aria-live="polite"><i></i><span>Status objave</span></a>
  <script>
  (function () {
    var repo = ${JSON.stringify(repo)}, file = ${JSON.stringify(workflowFile)};
    var el = document.getElementById('odra-publish'), txt = el.querySelector('span');
    if (!/^[\\w.-]+\\/[\\w.-]+$/.test(repo) || repo === 'OWNER/REPO') return;
    var labels = { running: 'Objavljivanje u tijeku…', ok: 'Objavljeno na stranici ✓', fail: 'Objava nije uspjela – otvori detalje', none: 'Status objave' };
    var timer, fast = false;
    function show(state, when) {
      el.hidden = false; el.dataset.s = state;
      txt.textContent = labels[state] + (when && state === 'ok' ? ' (' + when + ')' : '');
      el.title = 'Otvara GitHub Actions – zadnja izgradnja stranice';
    }
    function poll() {
      if (document.hidden) return schedule();
      fetch('https://api.github.com/repos/' + repo + '/actions/workflows/' + file + '/runs?per_page=1', { headers: { Accept: 'application/vnd.github+json' } })
        .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
        .then(function (d) {
          var run = d.workflow_runs && d.workflow_runs[0];
          if (!run) return show('none');
          if (run.status !== 'completed') { fast = true; return show('running'); }
          fast = false;
          var t = new Date(run.updated_at);
          show(run.conclusion === 'success' ? 'ok' : 'fail', t.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' }));
        })
        .catch(function () { show('none'); })
        .finally(schedule);
    }
    function schedule() { clearTimeout(timer); timer = setTimeout(poll, fast ? 15000 : 60000); }
    // a save in the CMS = a commit; check soon after the user clicks Save
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (b && /^(Save|Spremi|Publish|Objavi)/i.test((b.textContent || '').trim())) { fast = true; clearTimeout(timer); timer = setTimeout(poll, 8000); }
    }, true);
    poll();
  })();
  </script>
</body>
</html>`;
}

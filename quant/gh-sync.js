/* GitHub backup for the practice tools. Each tool's sessions live in one JSON file on a data branch of a repo
   (default: the practice-data branch of this site's repo). Syncing pulls the file, merges by session id
   (deletions are remembered as tombstones so they do not come back), and commits the result through the
   GitHub contents API. The token is a fine-grained personal access token the user creates; it is kept in this
   browser's localStorage only and sent only to api.github.com. */
(function () {
  'use strict';
  const { h, store, fmtDate } = window.Drill;

  /* make() builds an independent sync instance with its own saved connection settings.
     opts.key: localStorage key for the settings; opts.defaults: owner/repo/branch; opts.listName: the array field
     in the JSON file; opts.texts: panel wording; opts.requirePrivate: refuse to write to a public repository.
     The default instance (window.GHSync) serves the practice tools. */
  function make(opts) {
  opts = opts || {};
  const LIST = opts.listName || 'sessions';
  const TX = Object.assign({
    title: 'GitHub backup',
    intro: 'Saved sessions are committed to a JSON file in your GitHub repository, so they survive a cleared browser and follow you to other devices. File: ',
    noun: 'session', nouns: 'sessions',
    where: 'Your sessions are saved to the practice-data branch, which the published site does not use. If the repository is public, the files are public too. For private storage, point Repository at a private repo (with a branch that exists) and give the token access to that repo instead.',
  }, opts.texts || {});
  const CFG = store(opts.key || 'quant-gh-v1', () => ({}));
  const DEF = Object.assign({ owner: 'Hrishi314', repo: 'Hrishi314.github.io', branch: 'practice-data' }, opts.defaults || {}, { token: '', auto: true, last: {} });
  let cfg = Object.assign({}, DEF, CFG.load());
  cfg.last = cfg.last || {};
  const saveCfg = () => CFG.save(cfg);
  const ready = () => !!(cfg.owner && cfg.repo && cfg.branch && cfg.token);

  const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
  const apiURL = (path) => `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${enc(path)}`;
  const webURL = (path) => `https://github.com/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/blob/${encodeURIComponent(cfg.branch)}/${enc(path)}`;
  const headers = (accept) => ({ Authorization: 'Bearer ' + cfg.token, Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
  const b64 = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const unb64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

  async function fail(r, phase) {
    let detail = '';
    try { detail = (await r.json()).message || ''; } catch (e) { /* ignore */ }
    const m = {
      401: 'GitHub rejected the token (wrong or expired).',
      403: /rate limit/i.test(detail) ? 'GitHub rate limit reached; try again later.' : 'The token is not allowed to do this. It needs Contents: Read and write on this repository.',
      404: phase === 'put' ? `Repository or branch "${cfg.branch}" not found, or the token cannot see it.` : 'Repository not found, or the token cannot see it.',
    }[r.status];
    const e = new Error(m || `GitHub error ${r.status}${detail ? ': ' + detail : ''}`);
    e.status = r.status;
    return e;
  }

  async function getFile(path) {
    const url = apiURL(path) + '?ref=' + encodeURIComponent(cfg.branch);
    const r = await fetch(url, { headers: headers(), cache: 'no-store' });
    if (r.status === 404) {
      // distinguish "file not there yet" from "repo/branch missing"
      const b = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/branches/${encodeURIComponent(cfg.branch)}`, { headers: headers(), cache: 'no-store' });
      if (!b.ok) {
        // an empty new repository has no branch yet: the first commit creates it
        const repo = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`, { headers: headers(), cache: 'no-store' });
        if (repo.ok && (await repo.json()).size === 0) return { sha: null, data: null, empty: true };
        throw await fail(b, 'put');
      }
      return { sha: null, data: null };
    }
    if (!r.ok) throw await fail(r, 'get');
    const j = await r.json();
    let text;
    if (j.content && j.encoding === 'base64') text = unb64(j.content);
    else { // files over 1 MB come without inline content
      const r2 = await fetch(url, { headers: headers('application/vnd.github.raw+json'), cache: 'no-store' });
      if (!r2.ok) throw await fail(r2, 'get');
      text = await r2.text();
    }
    let data = null;
    try { data = JSON.parse(text); } catch (e) { throw new Error(`The file on GitHub is not valid JSON (${path}). Fix or delete it, then sync again.`); }
    return { sha: j.sha, data };
  }

  function merge(local, remote) {
    const deleted = new Set([].concat(local.deleted || [], (remote && remote.deleted) || []));
    const byId = new Map();
    (local.sessions || []).forEach((s) => s && s.id && byId.set(s.id, s));
    let pulled = 0;
    ((remote && (remote[LIST] || remote.sessions)) || []).forEach((s) => {
      if (!s || !s.id) return;
      const mine = byId.get(s.id);
      if (!mine) { byId.set(s.id, s); if (!deleted.has(s.id)) pulled++; }
      else if ((s.updated || 0) > (mine.updated || 0)) { byId.set(s.id, s); pulled++; } // edited on another device more recently
    });
    const sessions = [...byId.values()].filter((s) => !deleted.has(s.id)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    return { sessions, deleted: [...deleted].sort(), pulled };
  }

  // One session per line, so commits on GitHub show a readable diff.
  function serialize(spec, m) {
    return '{\n' +
      `"tool": ${JSON.stringify(spec.tool)},\n` +
      `"updated": ${JSON.stringify(new Date().toISOString())},\n` +
      `"count": ${m.sessions.length},\n` +
      `"deleted": ${JSON.stringify(m.deleted)},\n` +
      `"${LIST}": [\n` + m.sessions.map((s) => JSON.stringify(s)).join(',\n') + '\n]\n}\n';
  }
  const fingerprint = (d) => JSON.stringify([(d[LIST] || d.sessions || []).map((s) => [s.id, s.updated || 0]), (d.deleted || []).slice().sort()]);

  const state = new Map(); // path -> { running, again, ui:Set<fn> }
  const st = (spec) => { if (!state.has(spec.path)) state.set(spec.path, { running: false, again: false, ui: new Set() }); return state.get(spec.path); };
  const report = (spec, kind, text) => st(spec).ui.forEach((fn) => fn(kind, text));

  async function sync(spec) {
    if (!ready()) { report(spec, 'idle', `Not connected to GitHub. Add a token below to back up your ${TX.nouns}.`); return; }
    const s = st(spec);
    if (s.running) { s.again = true; return; }
    s.running = true;
    report(spec, 'busy', 'Syncing with GitHub…');
    try {
      if (opts.requirePrivate) {
        // checked on every sync, so changing the repository setting cannot slip past it
        const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`, { headers: headers(), cache: 'no-store' });
        if (!r.ok) throw await fail(r, 'get');
        if ((await r.json()).private !== true) throw new Error(`${cfg.owner}/${cfg.repo} is a public repository. This data is private: create a private repository and enter its name instead. Nothing was uploaded.`);
      }
      let result = null;
      for (let attempt = 0; attempt < 3 && !result; attempt++) {
        const remote = await getFile(spec.path);
        const m = merge(spec.getDb(), remote.data);
        let pushed = false;
        if (!remote.data || fingerprint(remote.data) !== fingerprint(m)) {
          const body = { message: `${spec.label}: ${m.sessions.length} ${m.sessions.length === 1 ? TX.noun : TX.nouns}`, content: b64(serialize(spec, m)) };
          if (!remote.empty) body.branch = cfg.branch;
          if (remote.sha) body.sha = remote.sha;
          const r = await fetch(apiURL(spec.path), { method: 'PUT', headers: Object.assign(headers(), { 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
          if (r.status === 409 || (r.status === 422 && remote.sha)) continue; // file changed underneath us: re-read and retry
          if (!r.ok) throw await fail(r, 'put');
          pushed = true;
        }
        // merge again with whatever is local now, so a session finished mid-sync is never dropped
        const now = merge(spec.getDb(), m);
        spec.setDb({ sessions: now.sessions, deleted: now.deleted });
        if (now.sessions.length !== m.sessions.length) s.again = true;
        result = { pushed, pulled: m.pulled, total: now.sessions.length };
      }
      if (!result) throw new Error('GitHub kept reporting a conflicting change. Try again in a moment.');
      cfg.last[spec.path] = Date.now(); saveCfg();
      const bits = [`${result.total} ${result.total === 1 ? TX.noun : TX.nouns} on GitHub`];
      if (result.pulled) bits.push(`${result.pulled} pulled from another device`);
      report(spec, 'ok', `Synced ${fmtDate(Date.now())} · ${bits.join(' · ')}`);
      spec.markClean && spec.markClean();
    } catch (e) {
      report(spec, 'err', (e && e.message) || 'Sync failed.');
    } finally {
      s.running = false;
      if (s.again) { s.again = false; setTimeout(() => sync(spec), 300); }
    }
  }

  function autoSync(spec) { if (ready() && cfg.auto) sync(spec); }

  /* ---------- panel ---------- */
  function panel(container, spec) {
    const status = h('p', { class: 'small gh-status', role: 'status' });
    const setStatus = (kind, text) => {
      status.textContent = text;
      status.className = 'small gh-status' + (kind === 'err' ? ' bad' : kind === 'ok' ? ' ok' : ' muted');
      document.querySelectorAll(`.gh-inline[data-path="${spec.path}"]`).forEach((el) => { el.textContent = 'GitHub backup: ' + text; el.className = status.className.replace('gh-status', 'gh-inline'); el.dataset.path = spec.path; });
    };
    st(spec).ui.add(setStatus);

    const field = (label, input) => h('label', { class: 'field' }, [label, input]);
    const owner = h('input', { class: 'input', value: cfg.owner, autocomplete: 'off', spellcheck: 'false' });
    const repo = h('input', { class: 'input', value: cfg.repo, autocomplete: 'off', spellcheck: 'false' });
    const branch = h('input', { class: 'input', value: cfg.branch, autocomplete: 'off', spellcheck: 'false' });
    const token = h('input', { class: 'input', type: 'password', value: cfg.token, autocomplete: 'off', spellcheck: 'false', placeholder: 'github_pat_…' });
    const auto = h('input', { type: 'checkbox', checked: cfg.auto });
    const fileLink = h('a', { target: '_blank', rel: 'noopener' });
    const refreshLink = () => { fileLink.href = webURL(spec.path); fileLink.textContent = `${cfg.owner}/${cfg.repo} · ${cfg.branch} · ${spec.path}`; };
    refreshLink();

    const form = h('details', { class: 'gh-settings', open: !ready() }, [
      h('summary', null, ready() ? 'Connection settings' : 'Connect to GitHub'),
      h('div', { class: 'gh-grid' }, [field('Owner', owner), field('Repository', repo), field('Branch', branch), field('Access token', token)]),
      h('label', { class: 'small', style: 'display:flex; gap:0.45rem; align-items:center; margin-top:0.6rem' }, [auto, 'Sync automatically after every session and when this page opens']),
      h('div', { class: 'btn-row', style: 'margin-top:0.75rem' }, [
        h('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: () => {
          Object.assign(cfg, { owner: owner.value.trim(), repo: repo.value.trim(), branch: branch.value.trim() || DEF.branch, token: token.value.trim(), auto: auto.checked });
          saveCfg(); refreshLink();
          sync(spec);
        } }, 'Save and sync'),
        h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { cfg.token = ''; token.value = ''; saveCfg(); setStatus('idle', 'Token removed from this browser.'); } }, 'Forget token'),
      ]),
      h('div', { class: 'callout', style: 'margin-top:0.9rem' }, [
        h('p', null, [h('strong', null, 'Making a token (once per device). '), 'On GitHub open ',
          h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'Settings → Developer settings → Fine-grained tokens → Generate new token'),
          '. Under Repository access choose "Only select repositories" and pick ', h('code', null, cfg.repo || 'your repo'),
          '. Under Permissions → Repository permissions set ', h('strong', null, 'Contents: Read and write'), '. Give it an expiry date, generate it and paste it above.']),
        h('p', null, 'The token stays in this browser\'s local storage and is only sent to api.github.com. It is never written to the repository. Anyone who can use this browser profile can use it, so use "Forget token" on shared computers.'),
        h('p', null, TX.where),
      ]),
    ]);

    container.replaceChildren(
      h('h3', { style: 'margin-top:0' }, TX.title),
      h('p', { class: 'small' }, [TX.intro, fileLink]),
      status,
      h('div', { class: 'btn-row' }, [h('button', { class: 'btn btn-sm', type: 'button', onclick: () => sync(spec) }, 'Sync now')]),
      form,
    );
    const last = cfg.last[spec.path];
    setStatus('idle', ready() ? (last ? `Last synced ${fmtDate(last)}.` : 'Connected, not synced yet.') : `Not connected to GitHub. Add a token below to back up your ${TX.nouns}.`);
  }

  return { panel, sync, autoSync, ready, merge, config: () => Object.assign({}, cfg, { token: cfg.token ? '•••' : '' }) };
  }

  window.GHSync = Object.assign(make(), { make });
})();

// Token Launch Radar — dashboard logic. Reads window.RADAR (written by main.ts
// into data.js), renders the board, the filters, the sort and the detail view.
// No fetch, no network: every number on the page comes from that one script.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) {
    document.getElementById('rows').innerHTML = '<tr><td colspan="8">No data loaded.</td></tr>';
    return;
  }

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var money = function (n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  };
  var moneyFull = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var pct = function (n) {
    if (n === null || n === undefined) return '&mdash;';
    var cls = n >= 0 ? 'up' : 'down';
    return '<span class="' + cls + '">' + (n >= 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  };
  var ageText = function (d) {
    if (d === null || d === undefined) return '&mdash;';
    if (d < 30) return d + 'd';
    if (d < 365) return (d / 30).toFixed(0) + ' mo';
    return (d / 365).toFixed(1) + ' yr';
  };

  // ---- header: snapshot date, stats, formula -------------------------------
  $('asof').textContent = D.as_of;
  var topValue = D.rows.length ? D.rows[0].implied_value_usd : 0;
  $('stats').innerHTML =
    stat(D.board_size, 'pre-token rows') +
    stat(D.watchlist_size, 'watchlist covered') +
    stat(D.early_size, 'early finds beyond watchlist') +
    stat(D.live_size, 'live tokens set aside') +
    stat(money(topValue), 'top implied value');
  function stat(v, label) {
    return '<div class="stat"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></div>';
  }
  $('formula').textContent = D.model_version + ': ' + D.model_formula;

  // ---- category filter options ---------------------------------------------
  var cats = {};
  D.rows.forEach(function (r) { if (r.category) cats[r.category] = true; });
  D.live.forEach(function (r) { if (r.category) cats[r.category] = true; });
  Object.keys(cats).sort().forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c;
    $('cat').appendChild(o);
  });

  // ---- filtering + sorting ---------------------------------------------------
  function currentRows() {
    var q = $('q').value.trim().toLowerCase();
    var cat = $('cat').value;
    var minTvl = Number($('mintvl').value);
    var list = $('status').value === 'live' ? D.live : D.rows;
    var out = list.filter(function (r) {
      if (cat && r.category !== cat) return false;
      if (r.tvl_usd < minTvl) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var sort = $('sort').value;
    var by = {
      rank: function (a, b) { return (a.rank || 9999) - (b.rank || 9999); },
      value: function (a, b) { return (b.implied_value_usd || b.mcap_usd || 0) - (a.implied_value_usd || a.mcap_usd || 0); },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      growth: function (a, b) { return (b.change_7d === null ? -9999 : b.change_7d) - (a.change_7d === null ? -9999 : a.change_7d); },
      age: function (a, b) { return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days); },
    }[sort] || function (a, b) { return 0; };
    return out.sort(by);
  }

  function renderTable() {
    var live = $('status').value === 'live';
    $('live-note').hidden = !live;
    var list = currentRows();
    $('count').textContent = list.length + ' of ' + (live ? D.live_size + ' live tokens' : D.board_size + ' pre-token protocols') + ' shown';
    var html = list.map(function (r) {
      var valueCell = live
        ? money(r.mcap_usd === null ? 0 : r.mcap_usd)
        : money(r.implied_value_usd);
      var rankCell = live ? '&mdash;' : r.rank;
      var link = '<a href="#/protocol/' + esc(r.slug) + '">' + esc(r.name) + '</a><span class="slug">' + esc(r.slug) + '</span>';
      return '<tr><td class="num">' + rankCell + '</td><td class="name">' + link + '</td>' +
        '<td>' + (r.category ? '<span class="pill">' + esc(r.category) + '</span>' : '&mdash;') + '</td>' +
        '<td>' + esc((r.chains || []).slice(0, 2).join(', ') || '&mdash;') + '</td>' +
        '<td class="num"><b>' + valueCell + '</b></td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageText(r.age_days) + '</td></tr>';
    }).join('');
    $('rows').innerHTML = html || '<tr><td colspan="8">Nothing matches these filters.</td></tr>';
  }

  // ---- detail view -----------------------------------------------------------
  function findRow(slug) {
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) return { row: D.rows[i], live: false };
    for (var j = 0; j < D.live.length; j++) if (D.live[j].slug === slug) return { row: D.live[j], live: true };
    return null;
  }

  function renderDetail() {
    var m = window.location.hash.match(/^#\/protocol\/([A-Za-z0-9._-]+)$/);
    var box = $('detail');
    if (!m) { box.hidden = true; box.innerHTML = ''; return; }
    var found = findRow(m[1]);
    if (!found) { box.hidden = true; box.innerHTML = ''; return; }
    var r = found.row;
    var cells = [
      ['Implied value', found.live ? money(r.mcap_usd || 0) + ' market cap' : moneyFull(r.implied_value_usd)],
      ['TVL', moneyFull(r.tvl_usd)],
      ['7d change', r.change_7d === null ? 'not reported' : (r.change_7d >= 0 ? '+' : '') + r.change_7d.toFixed(2) + '%'],
      ['Age', r.age_days === null ? 'unknown' : r.age_days + ' days'],
      ['Category', r.category || 'not named'],
      ['Chains', (r.chains || []).length > 4 ? (r.chains || []).slice(0, 4).join(', ') + ' + ' + ((r.chains || []).length - 4) + ' more' : (r.chains || []).join(', ') || 'not named'],
    ];
    var h = '<h2>' + esc(r.name) + '</h2><p class="fine">' + esc(r.slug) +
      (found.live ? ' &middot; token already trades — shown apart from the ranked board' : ' &middot; rank #' + r.rank + ' &middot; records no token') + '</p>';
    h += '<div class="grid">' + cells.map(function (c) {
      return '<div class="cell"><span>' + esc(c[0]) + '</span><b>' + esc(c[1]) + '</b></div>';
    }).join('') + '</div>';
    if (!found.live) {
      h += '<h3>Why this value</h3><p class="fine">Model ' + esc(D.model_version) + ': growth multiplier &times;' +
        r.growth_multiplier.toFixed(2) + ', maturity multiplier &times;' + r.maturity_multiplier.toFixed(2) +
        ', chain-breadth multiplier &times;' + r.breadth_multiplier.toFixed(2) +
        ' — applied to a damped TVL base (TVL^0.9 &times; 2.0). Recompute it from the snapshot and the formula above; no name is special-cased.</p>';
      h += '<h3>How to farm it</h3><ol>' + (r.farm_steps || []).map(function (s) {
        return '<li>' + esc(s) + '</li>';
      }).join('') + '</ol>';
    } else {
      h += '<p class="fine">This protocol already has a token trading, so the radar does not rank it or write it a farm plan. It is listed here only so a reader can tell it apart from the pre-token board.</p>';
    }
    h += '<button class="back" id="back">Back to the board</button>';
    box.innerHTML = h;
    box.hidden = false;
    $('back').addEventListener('click', function () { window.location.hash = ''; });
    box.scrollIntoView({ behavior: 'auto', block: 'start' });
  }

  // ---- wiring ----------------------------------------------------------------
  ['q', 'cat', 'status', 'mintvl', 'sort'].forEach(function (id) {
    $(id).addEventListener('input', renderTable);
    $(id).addEventListener('change', renderTable);
  });
  document.querySelectorAll('th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () {
      $('sort').value = th.getAttribute('data-sort');
      renderTable();
    });
  });
  window.addEventListener('hashchange', renderDetail);

  renderTable();
  renderDetail();
})();

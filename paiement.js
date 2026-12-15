/* Paiement (simulateur de devis + bulletin d'inscription).
   JCReglement : 1) l'acompte (30 %), à régler avant la formation ; 2) le reste, réglé pendant la formation.
   Pour chacun, l'élève coche un ou plusieurs modes. Un seul mode : il porte tout le montant.
   Plusieurs modes : elle saisit les montants, le dernier mode coché reçoit automatiquement le reste.
   Espèces : 1 000 € maximum au total (acompte + reste), limite légale.
   form = texte EXACT de l'option « Mode de financement » de la Google Form. */
(function () {
  var CASH_MAX = 1000;
  var MODES = [
    { k: 'esp', t: 'Espèces', form: 'Espèce', n: 'Sur place, sur rendez-vous · 1 000 € maximum au total', max: CASH_MAX },
    { k: 'cb', t: 'Carte bancaire', form: 'Carte bancaire', n: 'Sur place, sur rendez-vous' },
    { k: 'vir', t: 'Virement bancaire', form: 'Virement ou Wero', n: 'Mon RIB vous est envoyé avec votre dossier' },
    { k: 'wero', t: 'Wero', form: 'Virement ou Wero', n: 'Le bon numéro Wero à utiliser vous est envoyé par e-mail' }
  ];
  var CSS = '.jcp-row{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;padding:12px 14px;margin:0 0 10px;border:1px solid #e4d9c9;border-radius:12px;background:var(--creme)}' +
    '.jcp-row.on{border-color:var(--or);background:#fff;box-shadow:0 0 0 2px rgba(201,169,110,.4)}' +
    '.jcp-row label{display:flex;gap:12px;align-items:center;cursor:pointer;font-weight:600;margin:0;flex:1 1 160px}' +
    '.jcp-row label small{display:block;font-weight:400;color:var(--gris);font-size:.8rem}' +
    '.jcp-row input[type=checkbox]{accent-color:var(--or-fonce);width:18px;height:18px;flex:none}' +
    '.jcp-amt{display:flex;align-items:center;gap:6px}' +
    '.jcp-row .jcp-amt input{width:120px!important;padding:10px 12px!important;border:1px solid #d9cdbd!important;border-radius:10px!important;font:inherit;font-size:16px;text-align:right;background:#fff!important;margin:0!important;box-sizing:border-box}' +
    '.jcp-row .jcp-amt input[readonly]{background:var(--creme2)!important;color:var(--noir);font-weight:600;border-color:transparent!important;outline:none}' +
    '.jcp-amt small{color:var(--gris);font-size:.8rem;white-space:nowrap}' +
    '.jcp-sum{display:flex;justify-content:space-between;gap:10px;margin:4px 0 6px;font-weight:500}' +
    '.jcp-amt[hidden],.jcp-sum[hidden]{display:none!important}.jcp-sum.ko{color:#b3261e}.jcp-hint{color:var(--gris);font-size:.88rem;margin:0 0 12px}' +
    '.jcr-step{margin:0 0 18px}.jcr-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin:6px 0 4px}' +
    '.jcr-head b{font-family:var(--serif);font-size:1.3rem;color:var(--noir)}.jcr-head span{font-family:var(--serif);font-size:1.45rem;font-weight:700;color:var(--or-fonce)}' +
    '.jcr-when{color:var(--gris);font-size:.9rem;margin:0 0 10px}.jcr-step+.jcr-step .jcp-hint{display:none}';

  function eur(n) { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n) + ' €'; }
  function num(s) { var n = parseFloat(String(s || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; }
  function css() { if (!document.getElementById('jcp-css')) document.head.insertAdjacentHTML('beforeend', '<style id="jcp-css">' + CSS + '</style>'); }

  /* Un bloc « modes de paiement » pour un montant donné. */
  function JCPaiement(box, onChange) {
    css();
    var total = 0, on = {}, amt = {}, order = [], lim = {};
    box.innerHTML = '<p class="jcp-hint">Cochez un ou plusieurs modes. Avec plusieurs modes, indiquez les montants : le dernier mode coché reçoit automatiquement le reste.</p>' +
      MODES.map(function (m) {
        return '<div class="jcp-row" data-k="' + m.k + '"><label><input type="checkbox" data-jcp="' + m.k + '"> <span>' + m.t + (m.n ? '<small>' + m.n + '</small>' : '') + '</span></label>' +
          '<span class="jcp-amt" hidden><input type="text" inputmode="decimal" autocomplete="off" data-jcpa="' + m.k + '" aria-label="Montant en ' + m.t + '"> €<small></small></span></div>';
      }).join('') + '<div class="jcp-sum" hidden></div>';
    function auto() { var c = order.filter(function (k) { return on[k]; }); return c.length ? c[c.length - 1] : null; }
    function state() {
      var c = MODES.filter(function (m) { return on[m.k]; }), a = auto(), vals = {}, autres = 0;
      c.forEach(function (m) { if (m.k !== a) { vals[m.k] = num(amt[m.k]); autres += vals[m.k]; } });
      if (a) vals[a] = Math.round((total - autres) * 100) / 100;
      var err = '';
      if (!c.length) err = 'Choisissez au moins un mode de paiement.';
      else if (a && vals[a] < 0) err = 'Les montants dépassent ' + eur(total) + '.';
      else if (c.length > 1 && c.some(function (m) { return !(vals[m.k] > 0); })) err = 'Indiquez un montant pour chaque mode coché (ou décochez-le).';
      else c.forEach(function (m) {
        var mx = lim[m.k] != null ? lim[m.k] : m.max;
        if (!err && mx != null && vals[m.k] > mx + 0.001) err = 'Les espèces sont acceptées jusqu\'à ' + eur(CASH_MAX) + ' au total, acompte et reste compris (limite légale). Ici : ' + eur(Math.max(0, mx)) + ' maximum en espèces ; réglez le reste par carte, virement ou Wero.';
      });
      var texte = c.map(function (m) { return m.t + ' ' + eur(Math.max(0, vals[m.k] || 0)); }).join(' + ');
      return { modes: c, vals: vals, auto: a, err: err, texte: texte, forms: c.map(function (m) { return m.form; }) };
    }
    function draw() {
      var s = state();
      MODES.forEach(function (m) {
        var row = box.querySelector('[data-k="' + m.k + '"]'), w = row.querySelector('.jcp-amt'), i = w.querySelector('input'), sm = w.querySelector('small');
        row.classList.toggle('on', !!on[m.k]); w.hidden = !on[m.k];
        if (!on[m.k]) return;
        var isAuto = m.k === s.auto;
        i.readOnly = isAuto;
        if (isAuto) i.value = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Math.max(0, s.vals[m.k]));
        sm.textContent = isAuto ? (s.modes.length > 1 ? 'le reste' : 'la totalité') : '';
      });
      var sum = box.querySelector('.jcp-sum');
      sum.hidden = !(s.err && s.modes.length);
      sum.className = 'jcp-sum ko';
      sum.textContent = s.err;
      if (onChange) onChange(s);
    }
    box.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-jcp'); if (!k) return;
      e.stopPropagation();
      var prev = auto();
      on[k] = e.target.checked;
      order = order.filter(function (x) { return x !== k; }); if (on[k]) order.push(k);
      var a = auto(); if (a) amt[a] = '';
      if (prev && prev !== a && on[prev]) amt[prev] = '';
      MODES.forEach(function (m) { if (on[m.k] && m.k !== a) box.querySelector('[data-jcpa="' + m.k + '"]').value = amt[m.k] || ''; });
      draw();
      // le mode qui portait tout devient modifiable : on y place le curseur pour saisir son montant
      if (on[k] && prev && prev !== a && on[prev]) box.querySelector('[data-jcpa="' + prev + '"]').focus();
    });
    box.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-jcpa'); if (!k) return;
      e.stopPropagation(); amt[k] = e.target.value; draw();
    });
    return {
      setTotal: function (t) { total = Math.round((Number(t) || 0) * 100) / 100; draw(); },
      setMax: function (k, n) { if (lim[k] !== n) { lim[k] = n; draw(); } },
      get: state
    };
  }

  window.JCPaiement = JCPaiement; // ancienne version des pages (compatibilité)

  /* Acompte + reste. Les montants sont fournis par la page (acompte = 30 % de chaque formule, arrondi au centime). */
  window.JCReglement = function (box) {
    css();
    var total = 0, acompte = 0, busy = false;
    box.innerHTML =
      '<div class="jcr-step"><div class="jcr-head"><b>1. L\'acompte <small data-r="pct"></small></b><span data-r="acompte"></span></div>' +
      '<p class="jcr-when">À régler avant la formation, à l\'issue du délai de rétractation de 14 jours après la signature du contrat.</p><div data-r="a"></div></div>' +
      '<div class="jcr-step"><div class="jcr-head"><b>2. Le reste</b><span data-r="solde"></span></div>' +
      '<p class="jcr-when">Réglé pendant la formation, au fur et à mesure (le jour même pour une formation d\'une journée).</p><div data-r="b"></div></div>';
    var q = function (r) { return box.querySelector('[data-r="' + r + '"]'); };
    function lier() {
      if (busy) return; busy = true;
      var ea = A.get().vals.esp || 0, eb = B.get().vals.esp || 0;
      A.setMax('esp', Math.round((CASH_MAX - eb) * 100) / 100);
      B.setMax('esp', Math.round((CASH_MAX - ea) * 100) / 100);
      busy = false;
    }
    var A = JCPaiement(q('a'), lier), B = JCPaiement(q('b'), lier);
    return {
      set: function (t, a, pct) {
        total = Math.round((Number(t) || 0) * 100) / 100; acompte = Math.round((Number(a) || 0) * 100) / 100;
        q('pct').textContent = pct ? '(' + pct + ' %)' : '';
        q('acompte').textContent = eur(acompte); q('solde').textContent = eur(Math.round((total - acompte) * 100) / 100);
        A.setTotal(acompte); B.setTotal(total - acompte); lier();
      },
      get: function () {
        var a = A.get(), b = B.get(), solde = Math.round((total - acompte) * 100) / 100;
        var err = a.err ? 'Acompte : ' + a.err : (b.err ? 'Reste à payer : ' + b.err : '');
        var forms = a.forms.concat(b.forms).filter(function (x, i, l) { return l.indexOf(x) === i; });
        var texte = 'Acompte avant la formation (' + eur(acompte) + ') : ' + a.texte + ' — Reste pendant la formation (' + eur(solde) + ') : ' + b.texte;
        return { err: err, forms: forms, texte: texte, acompte: acompte, solde: solde };
      }
    };
  };
})();

/* Répartition du paiement entre plusieurs modes (simulateur de devis + bulletin d'inscription).
   L'élève coche un ou plusieurs modes. Un seul mode : il porte tout le montant.
   Plusieurs modes : elle saisit les montants, le dernier mode coché reçoit automatiquement le reste.
   form = texte EXACT de l'option « Mode de financement » de la Google Form. */
(function () {
  var MODES = [
    { k: 'esp', t: 'Espèces', form: 'Espèce', n: '1 000 € maximum', max: 1000 },
    { k: 'cb', t: 'Carte bancaire', form: 'Carte bancaire', n: '' },
    { k: 'vir', t: 'Virement ou Wero', form: 'Virement ou Wero', n: '' }
  ];
  var CSS = '.jcp-row{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;padding:12px 14px;margin:0 0 10px;border:1px solid #e4d9c9;border-radius:12px;background:var(--creme)}' +
    '.jcp-row.on{border-color:var(--or);background:#fff;box-shadow:0 0 0 2px rgba(201,169,110,.4)}' +
    '.jcp-row label{display:flex;gap:12px;align-items:center;cursor:pointer;font-weight:600;margin:0;flex:1 1 160px}' +
    '.jcp-row input[type=checkbox]{accent-color:var(--or-fonce);width:18px;height:18px;flex:none}' +
    '.jcp-amt{display:flex;align-items:center;gap:6px}' +
    '.jcp-row .jcp-amt input{width:120px!important;padding:10px 12px!important;border:1px solid #d9cdbd!important;border-radius:10px!important;font:inherit;font-size:16px;text-align:right;background:#fff!important;margin:0!important;box-sizing:border-box}' +
    '.jcp-row .jcp-amt input[readonly]{background:var(--creme2)!important;color:var(--noir);font-weight:600;border-color:transparent!important;outline:none}' +
    '.jcp-amt small{color:var(--gris);font-size:.8rem;white-space:nowrap}' +
    '.jcp-sum{display:flex;justify-content:space-between;gap:10px;margin:4px 0 6px;font-weight:500}' +
    '.jcp-amt[hidden],.jcp-sum[hidden]{display:none!important}.jcp-sum.ko{color:#b3261e}.jcp-hint{color:var(--gris);font-size:.88rem;margin:0 0 12px}';

  function eur(n) { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n) + ' €'; }
  function num(s) { var n = parseFloat(String(s || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; }

  window.JCPaiement = function (box, onChange) {
    if (!document.getElementById('jcp-css')) document.head.insertAdjacentHTML('beforeend', '<style id="jcp-css">' + CSS + '</style>');
    var total = 0, on = {}, amt = {}, order = [];
    box.innerHTML = '<p class="jcp-hint">Cochez un ou plusieurs modes de paiement. Avec plusieurs modes, indiquez les montants : le dernier mode coché reçoit automatiquement le reste.</p>' +
      MODES.map(function (m) {
        return '<div class="jcp-row" data-k="' + m.k + '"><label><input type="checkbox" data-jcp="' + m.k + '"> <span>' + m.t + (m.n ? '<small style="display:block;font-weight:400;color:var(--gris);font-size:.8rem">' + m.n + '</small>' : '') + '</span></label>' +
          '<span class="jcp-amt" hidden><input type="text" inputmode="decimal" autocomplete="off" data-jcpa="' + m.k + '" aria-label="Montant en ' + m.t + '"> €<small></small></span></div>';
      }).join('') + '<div class="jcp-sum" hidden></div>';
    function auto() { var c = order.filter(function (k) { return on[k]; }); return c.length ? c[c.length - 1] : null; }
    function state() {
      var c = MODES.filter(function (m) { return on[m.k]; }), a = auto(), vals = {}, autres = 0;
      c.forEach(function (m) { if (m.k !== a) { vals[m.k] = num(amt[m.k]); autres += vals[m.k]; } });
      if (a) vals[a] = Math.round((total - autres) * 100) / 100;
      var err = '';
      if (!c.length) err = 'Choisissez au moins un mode de paiement.';
      else if (a && vals[a] < 0) err = 'Les montants dépassent le total de ' + eur(total) + '.';
      else if (c.length > 1 && c.some(function (m) { return !(vals[m.k] > 0); })) err = 'Indiquez un montant pour chaque mode coché (ou décochez-le).';
      else c.forEach(function (m) { if (!err && m.max && vals[m.k] > m.max) err = 'Les espèces sont acceptées jusqu\'à ' + eur(m.max) + ' au total (limite légale) : réglez le reste par carte bancaire ou par virement.'; });
      var texte = c.map(function (m) { return m.t + ' : ' + eur(Math.max(0, vals[m.k] || 0)); }).join(' · ') + (c.length ? ' (total ' + eur(total) + ')' : '');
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
      sum.hidden = s.modes.length < 2 && !s.err;
      sum.className = 'jcp-sum' + (s.err && s.modes.length ? ' ko' : '');
      sum.innerHTML = s.err && s.modes.length ? s.err : '<span>Total réparti</span><span>' + eur(total) + '</span>';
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
      get: state
    };
  };
})();

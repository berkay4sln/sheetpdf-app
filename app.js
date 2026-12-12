/* WorkFlow SheetPDF App — tablo editörü, içe/dışa aktarma, formüller, geri al/yinele, kalıcılık */
(function () {
  'use strict';

  const STORE_KEY = 'wfs.project.v1';
  const MAX_HISTORY = 40;
  const $ = (sel, root) => (root || document).querySelector(sel);

  const DEFAULT_META = {
    paper: 'a4', orientation: 'portrait', margin: 'normal', autoFit: true,
    theme: 'navy', striped: true, grid: 'clean', font: 'helvetica', fontSize: 10,
    currency: '$', align: 'right', title: '', subtitle: '', dateStamp: true,
    footerNotes: '', signature: false, pageNumbers: true, logo: null, logoRatio: 0.4
  };

  let data = null;          // { sheets:[...], active:0, meta:{...} }
  let history = [];
  let future = [];
  let lastSnap = '';
  let filter = '';
  let sel = { r: 0, c: 0 };
  let saveTimer = null;
  let renderTimer = null;

  /* ---------- veri modeli ---------- */
  function newSheet(name, headers, rows) {
    return { name, headers, rows, summaryOn: false, summary: {}, totals: { on: false, col: 0, tax: 0, disc: 0 } };
  }

  function freshData() {
    const rows = Array.from({ length: 5 }, () => ['', '', '']);
    return { sheets: [newSheet(t('sheet') + ' 1', ['Item', 'Qty', 'Price'], rows)], active: 0, meta: Object.assign({}, DEFAULT_META) };
  }

  function validData(d) {
    return d && Array.isArray(d.sheets) && d.sheets.length > 0 && d.sheets.every(s =>
      s && Array.isArray(s.headers) && Array.isArray(s.rows)) && d.meta && typeof d.meta === 'object';
  }

  function normalizeSheet(s) {
    return {
      name: String(s.name || t('sheet')),
      headers: s.headers.map(h => String(h == null ? '' : h)),
      rows: s.rows.map(r => Array.isArray(r) ? r : []),
      summaryOn: !!s.summaryOn,
      summary: s.summary || {},
      totals: Object.assign({ on: false, col: 0, tax: 0, disc: 0 }, s.totals || {})
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (validData(d)) {
          d.sheets = d.sheets.map(normalizeSheet);
          d.active = Math.min(d.active || 0, d.sheets.length - 1);
          d.meta = Object.assign({}, DEFAULT_META, d.meta);
          return d;
        }
      }
    } catch (e) { /* bozuk kayıt: yeni proje */ }
    return freshData();
  }

  function cur() { return data.sheets[data.active]; }

  function snap() { return JSON.stringify({ sheets: data.sheets, active: data.active, meta: data.meta }); }

  function restore(s) {
    const d = JSON.parse(s);
    data.sheets = d.sheets;
    data.active = d.active;
    data.meta = d.meta;
    lastSnap = s;
    afterChange();
  }

  /* Geri al / yinele: değişiklik onaylandığında (change olayında) çağrılır */
  function checkpoint() {
    const now = snap();
    if (now !== lastSnap) {
      history.push(lastSnap);
      if (history.length > MAX_HISTORY) history.shift();
      future = [];
      lastSnap = now;
    }
  }

  function mutate(fn) {
    fn();
    checkpoint();
    afterChange();
  }

  function undo() {
    checkpoint();
    if (!history.length) return;
    future.push(snap());
    restore(history.pop());
  }

  function redo() {
    if (!future.length) return;
    history.push(snap());
    restore(future.pop());
  }

  /* ---------- kalıcılık ---------- */
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORE_KEY, snap());
        setStatus(t('saved'));
      } catch (e) {
        toast(t('saveFailed'), true);
      }
    }, 300);
  }

  function setStatus(msg) {
    const el = $('#saveStatus');
    if (el) el.textContent = msg;
  }

  function toast(msg, isError) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 3200);
  }

  /* ---------- çizim ---------- */
  function afterChange() {
    syncControls();
    renderSheetTabs();
    renderGrid();
    renderTotals();
    schedulePreview();
    scheduleSave();
  }

  function schedulePreview() {
    cancelAnimationFrame(renderTimer);
    renderTimer = requestAnimationFrame(renderPreview);
  }

  function renderPreview() {
    const sh = cur();
    PDFEngine.renderPreview($('#paperPreview'), { sheet: sh, meta: data.meta, lang: I18N.current });
  }

  function renderSheetTabs() {
    const wrap = $('#sheetTabs');
    wrap.innerHTML = '';
    data.sheets.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'sheet-tab' + (i === data.active ? ' active' : '');
      b.textContent = s.name;
      b.addEventListener('click', () => { data.active = i; sel = { r: 0, c: 0 }; afterChange(); });
      wrap.appendChild(b);
    });
    const sortSel = $('#sortCol');
    const cur0 = sortSel.value;
    sortSel.innerHTML = '';
    cur().headers.forEach((h, c) => {
      const o = document.createElement('option');
      o.value = c;
      o.textContent = h || (t('colName') + ' ' + (c + 1));
      sortSel.appendChild(o);
    });
    if (cur0 && cur().headers[cur0] != null) sortSel.value = cur0;
    const totCol = $('#totalsCol');
    if (totCol) {
      totCol.innerHTML = '';
      cur().headers.forEach((h, c) => {
        const o = document.createElement('option');
        o.value = c;
        o.textContent = h || (t('colName') + ' ' + (c + 1));
        totCol.appendChild(o);
      });
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderGrid() {
    const sh = cur();
    const table = $('#grid');
    const cols = sh.headers.length;
    if (sel.r >= sh.rows.length) sel.r = Math.max(0, sh.rows.length - 1);
    if (sel.c >= cols) sel.c = Math.max(0, cols - 1);
    const q = filter.trim().toLowerCase();
    const visible = sh.rows.map((_, r) => r).filter(r => !q || sh.rows[r].some(v => String(v == null ? '' : v).toLowerCase().includes(q)));
    const alignCls = 'al-' + (data.meta.align || 'right');

    const head = '<thead><tr><th class="rownum">' + esc(t('rowNum')) + '</th>' +
      sh.headers.map((h, c) => '<th><input class="hdr" data-c="' + c + '" value="' + esc(h) + '" aria-label="' + esc(t('colName')) + ' ' + (c + 1) + '"></th>').join('') +
      '</tr></thead>';

    const body = '<tbody>' + visible.map(r => '<tr><td class="rownum" data-r="' + r + '">' + (r + 1) + '</td>' +
      sh.headers.map((_, c) => '<td><input class="cell ' + alignCls + '" data-r="' + r + '" data-c="' + c + '" value="' + esc(sh.rows[r][c]) + '"></td>').join('') +
      '</tr>').join('') + '</tbody>';

    let foot = '';
    if (sh.summaryOn) {
      foot = '<tfoot><tr class="sumrow"><td>Σ</td>' + sh.headers.map((_, c) => {
        const fn = sh.summary[c] || '';
        const opts = [['', t('formulaNone')], ['SUM', 'SUM'], ['AVERAGE', 'AVERAGE'], ['COUNT', 'COUNT'], ['MIN', 'MIN'], ['MAX', 'MAX']]
          .map(([v, l]) => '<option value="' + v + '"' + (v === fn ? ' selected' : '') + '>' + l + '</option>').join('');
        return '<td><select class="sumsel" data-c="' + c + '">' + opts + '</select><div class="sumval" data-c="' + c + '"></div></td>';
      }).join('') + '</tr></tfoot>';
    }
    table.innerHTML = head + body + foot;
    const wrap = $('#gridWrap');
    const oldNote = wrap.querySelector('.empty-note');
    if (oldNote) oldNote.remove();
    if (!visible.length) {
      const note = document.createElement('div');
      note.className = 'empty-note';
      note.textContent = sh.rows.length ? t('tblEmpty') : t('noData');
      wrap.appendChild(note);
    }
    const focusRow = visible.indexOf(sel.r);
    if (focusRow >= 0) {
      const inp = table.querySelector('input.cell[data-r="' + sel.r + '"][data-c="' + sel.c + '"]');
      if (inp && document.activeElement && document.activeElement.closest && document.activeElement.closest('#grid')) inp.focus();
    }
    renderSummaryValues();
  }

  function renderSummaryValues() {
    const sh = cur();
    if (!sh.summaryOn) return;
    document.querySelectorAll('.sumval').forEach(el => {
      const c = Number(el.dataset.c);
      const fn = sh.summary[c];
      if (!fn) { el.textContent = ''; return; }
      const v = PDFEngine.summarize(sh.rows, c, fn);
      el.textContent = v == null ? '' : (fn === 'COUNT' ? String(v) : PDFEngine.fmtNum(v, I18N.current));
    });
  }

  function renderTotals() {
    const sh = cur();
    const box = $('#totalsBox');
    const tot = sh.totals;
    $('#totalsToggle').checked = !!tot.on;
    box.hidden = !tot.on;
    $('#totalsCol').value = tot.col;
    $('#taxInput').value = tot.tax;
    $('#discInput').value = tot.disc;
    const lines = PDFEngine.totalsRows(sh, data.meta, I18N.current);
    $('#totalsLines').innerHTML = lines.map((r, i) =>
      '<div class="tline' + (i === lines.length - 1 ? ' grand' : '') + '"><span>' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span></div>').join('');
  }

  /* Tablo değişikliklerinde pahalı yeniden çizim yerine hafif güncelleme */
  function liveUpdate() {
    renderSummaryValues();
    renderTotals();
    schedulePreview();
    scheduleSave();
  }

  /* ---------- şablon, örnek, ayar senkronu ---------- */
  function syncControls() {
    const m = data.meta;
    const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
    const chk = (id, v) => { const el = $(id); if (el) el.checked = !!v; };
    set('#paperSel', m.paper);
    set('#orientSel', m.orientation);
    set('#marginSel', m.margin);
    chk('#autoFitChk', m.autoFit);
    set('#pdfThemeSel', m.theme);
    chk('#stripedChk', m.striped);
    set('#gridStyleSel', m.grid);
    set('#fontSel', m.font);
    set('#fontSizeRange', m.fontSize);
    $('#fontSizeVal').textContent = m.fontSize + ' pt';
    set('#currencySel', m.currency);
    set('#alignSel', m.align);
    chk('#summaryToggle', cur().summaryOn);
    set('#docTitle', m.title);
    set('#docSubtitle', m.subtitle);
    chk('#dateStampChk', m.dateStamp);
    set('#footerNotes', m.footerNotes);
    chk('#signatureChk', m.signature);
    chk('#pageNumbersChk', m.pageNumbers);
    const logoPrev = $('#logoPreview');
    logoPrev.src = m.logo || '';
    logoPrev.hidden = !m.logo;
    $('#logoRemoveBtn').hidden = !m.logo;
    $('#undoBtn').disabled = !history.length;
    $('#redoBtn').disabled = !future.length;
  }

  function loadTemplate(tpl) {
    const sheet = normalizeSheet({
      name: tpl.sheet.name,
      headers: tpl.sheet.headers.slice(),
      rows: tpl.sheet.rows.map(r => r.slice()),
      summaryOn: tpl.summaryOn,
      summary: Object.assign({}, tpl.summary),
      totals: Object.assign({}, tpl.totals)
    });
    mutate(() => { data.sheets = [sheet]; data.active = 0; sel = { r: 0, c: 0 }; });
    toast(t('loaded'));
  }

  function loadSample() {
    const wb = window.WFS_TEMPLATES.sample;
    mutate(() => {
      data.sheets = wb.sheets.map(s => normalizeSheet({ name: s.name, headers: s.headers, rows: s.rows, summaryOn: false, summary: {}, totals: { on: false, col: 5, tax: 0, disc: 0 } }));
      data.active = wb.active || 0;
      sel = { r: 0, c: 0 };
    });
    toast(t('loaded'));
  }

  function populateSelects() {
    const fill = (id, items) => {
      const el = $(id);
      if (!el) return;
      const prev = el.value;
      el.innerHTML = items.map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join('');
      if (prev) el.value = prev;
    };
    fill('#templateSelect', window.WFS_TEMPLATES.list.map(tp => [tp.id, tp.name[I18N.current] || tp.name.en]));
    fill('#pdfThemeSel', PDFEngine.THEME_KEYS.map(k => [k, t('theme' + k.charAt(0).toUpperCase() + k.slice(1))]));
    fill('#currencySel', [['$', '$ USD'], ['€', '€ EUR'], ['£', '£ GBP'], ['¥', '¥ JPY'], ['₺', '₺ TRY'], ['', '—']]);
  }

  function renderLangMenu() {
    const menu = $('#langMenu');
    menu.innerHTML = I18N.LANGS.map(l => '<li role="option"><button type="button" data-lang="' + l.code + '">' +
      '<span class="flag">' + l.flag + '</span> ' + esc(l.name) + '</button></li>').join('');
    const info = I18N.langInfo(I18N.current);
    $('#langFlag').textContent = info.flag;
    $('#langCode').textContent = info.code.toUpperCase();
  }

  function applyLanguage(code) {
    I18N.setLang(code);
    renderLangMenu();
    populateSelects();
    afterChange();
    renderTotals();
    $('#themeBtn').textContent = document.body.dataset.theme === 'dark' ? '☀' : '☾';
    $('#themeBtn').title = document.body.dataset.theme === 'dark' ? t('lightMode') : t('darkMode');
  }

  /* ---------- tablo olayları ---------- */
  function bindGrid() {
    const table = $('#grid');
    table.addEventListener('focusin', e => {
      const el = e.target;
      if (el.dataset.r != null && el.dataset.c != null) sel = { r: Number(el.dataset.r), c: Number(el.dataset.c) };
    });
    table.addEventListener('click', e => {
      const td = e.target.closest('td.rownum');
      if (td && td.dataset.r != null) sel = { r: Number(td.dataset.r), c: 0 };
    });
    table.addEventListener('input', e => {
      const el = e.target;
      if (el.classList.contains('cell')) {
        cur().rows[Number(el.dataset.r)][Number(el.dataset.c)] = el.value;
        liveUpdate();
      } else if (el.classList.contains('hdr')) {
        cur().headers[Number(el.dataset.c)] = el.value;
        liveUpdate();
      }
    });
    table.addEventListener('change', e => {
      const el = e.target;
      if (el.classList.contains('cell') || el.classList.contains('hdr')) {
        checkpoint();
        afterChange();
      } else if (el.classList.contains('sumsel')) {
        const c = Number(el.dataset.c);
        mutate(() => {
          if (el.value) cur().summary[c] = el.value; else delete cur().summary[c];
        });
      }
    });
    table.addEventListener('keydown', e => {
      if (e.target.classList.contains('cell') && (e.key === 'Enter' || e.key === 'ArrowDown') && !e.shiftKey) {
        e.preventDefault();
        const r = Number(e.target.dataset.r), c = Number(e.target.dataset.c);
        const next = table.querySelector('input.cell[data-r="' + (r + 1) + '"][data-c="' + c + '"]');
        if (next) next.focus();
      }
    });
  }

  function addRow() { mutate(() => { const sh = cur(); const at = Math.min(sel.r + 1, sh.rows.length); sh.rows.splice(at, 0, sh.headers.map(() => '')); sel.r = at; }); }
  function dupRow() { mutate(() => { const sh = cur(); if (!sh.rows.length) return; const src = sh.rows[sel.r] || sh.rows[0]; sh.rows.splice(sel.r + 1, 0, src.slice()); sel.r = sel.r + 1; }); }
  function delRow() {
    const sh = cur();
    if (!sh.rows.length) return;
    if (!confirm(t('confirmDelete'))) return;
    mutate(() => { sh.rows.splice(sel.r, 1); });
  }
  function addCol() {
    mutate(() => {
      const sh = cur();
      sh.headers.push(t('colName') + ' ' + (sh.headers.length + 1));
      sh.rows.forEach(r => r.push(''));
    });
  }
  function delCol() {
    const sh = cur();
    if (sh.headers.length <= 1) return;
    if (!confirm(t('confirmDelete'))) return;
    const c = sel.c;
    mutate(() => {
      sh.headers.splice(c, 1);
      sh.rows.forEach(r => r.splice(c, 1));
      const newSum = {};
      Object.keys(sh.summary).forEach(k => {
        const n = Number(k);
        if (n === c) return;
        newSum[n > c ? n - 1 : n] = sh.summary[k];
      });
      sh.summary = newSum;
      if (sh.totals.col === c) sh.totals.col = 0; else if (sh.totals.col > c) sh.totals.col--;
      sel.c = Math.max(0, Math.min(c, sh.headers.length - 1));
    });
  }

  function sortRows(dir) {
    const c = Number($('#sortCol').value) || 0;
    mutate(() => {
      const sh = cur();
      const vals = sh.rows.map(r => r[c]);
      const numeric = vals.every(v => v === '' || v == null || !isNaN(PDFEngine.parseNum(v)));
      const cmp = numeric
        ? (a, b) => {
          const na = PDFEngine.parseNum(a[c]), nb = PDFEngine.parseNum(b[c]);
          if (isNaN(na) && isNaN(nb)) return 0;
          if (isNaN(na)) return 1;
          if (isNaN(nb)) return -1;
          return na - nb;
        }
        : (a, b) => String(a[c] == null ? '' : a[c]).localeCompare(String(b[c] == null ? '' : b[c]), I18N.langInfo(I18N.current).locale, { numeric: true });
      sh.rows.sort((a, b) => (dir === 'desc' ? -cmp(a, b) : cmp(a, b)));
    });
  }

  /* ---------- içe aktarma ---------- */
  function parseCsvText(text) {
    const first = text.split(/\r?\n/)[0] || '';
    const counts = { ',': 0, ';': 0, '\t': 0 };
    for (const ch of first) if (counts[ch] !== undefined) counts[ch]++;
    const delim = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const rows = [];
    let row = [], field = '', inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(v => String(v).trim() !== ''));
  }

  function rowsToSheet(name, aoa) {
    if (!aoa.length) return newSheet(name, [t('colName') + ' 1'], []);
    const width = Math.max(...aoa.map(r => r.length));
    const pad = r => { const out = r.slice(); while (out.length < width) out.push(''); return out; };
    const headers = pad(aoa[0]).map((h, i) => String(h == null || h === '' ? t('colName') + ' ' + (i + 1) : h));
    const rows = aoa.slice(1).map(pad);
    return newSheet(name, headers, rows);
  }

  function importFile(file) {
    const name = (file.name || '').toLowerCase();
    if (/\.(xlsx|xls)$/.test(name)) {
      if (!window.XLSX) return toast(t('libMissing'), true);
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const wb = XLSX.read(reader.result, { type: 'array' });
          const sheets = wb.SheetNames.map(n => {
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true });
            return rowsToSheet(n, aoa.map(r => r.map(v => (v instanceof Date ? v.toISOString().slice(0, 10) : v))));
          });
          mutate(() => { data.sheets = sheets; data.active = 0; sel = { r: 0, c: 0 }; });
          toast(t('loaded'));
        } catch (e) { toast(t('error', { m: e.message }), true); }
      };
      reader.readAsArrayBuffer(file);
    } else if (/\.csv$/.test(name) || /\.txt$/.test(name)) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          let aoa;
          if (window.XLSX) {
            const wb = XLSX.read(reader.result, { type: 'string' });
            aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
          } else {
            aoa = parseCsvText(reader.result);
          }
          mutate(() => { data.sheets = [rowsToSheet(file.name.replace(/\.[^.]+$/, ''), aoa)]; data.active = 0; sel = { r: 0, c: 0 }; });
          toast(t('loaded'));
        } catch (e) { toast(t('error', { m: e.message }), true); }
      };
      reader.readAsText(file);
    } else if (/\.json$/.test(name)) {
      importProject(file);
    } else {
      toast(t('invalidFile'), true);
    }
  }

  function importProject(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        const d = obj.data || obj;
        if (!validData(d)) throw new Error(t('badProject'));
        d.sheets = d.sheets.map(normalizeSheet);
        d.active = Math.min(d.active || 0, d.sheets.length - 1);
        d.meta = Object.assign({}, DEFAULT_META, d.meta);
        mutate(() => { data.sheets = d.sheets; data.active = d.active; data.meta = d.meta; sel = { r: 0, c: 0 }; });
        toast(t('loaded'));
      } catch (e) { toast(t('badProject'), true); }
    };
    reader.readAsText(file);
  }

  /* ---------- dışa aktarma ---------- */
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function baseName() {
    return (cur().name || 'workflow').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'workflow';
  }

  function exportXlsx() {
    if (!window.XLSX) return toast(t('libMissing'), true);
    const wb = XLSX.utils.book_new();
    data.sheets.forEach(s => {
      const aoa = [s.headers].concat(s.rows.map(r => r.map(v => { const n = PDFEngine.parseNum(v); return v !== '' && !isNaN(n) && /\d/.test(String(v)) ? n : v; })));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), String(s.name).slice(0, 31));
    });
    XLSX.writeFile(wb, baseName() + '.xlsx');
  }

  function exportCsv() {
    const sh = cur();
    const esc2 = v => { const s = String(v == null ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const text = [sh.headers].concat(sh.rows).map(r => r.map(esc2).join(',')).join('\r\n');
    download(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), baseName() + '.csv');
  }

  function exportJson() {
    const payload = { app: 'WorkFlow SheetPDF App', version: 1, savedAt: new Date().toISOString(), data: JSON.parse(snap()) };
    download(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), baseName() + '.backup.json');
  }

  function downloadPdf() {
    try {
      PDFEngine.generate({ sheet: cur(), meta: data.meta, lang: I18N.current }, baseName() + '.pdf');
      toast(t('pdfDone'));
    } catch (e) { toast(e.message, true); }
  }

  /* ---------- logo ---------- */
  function handleLogo(file) {
    if (!file || !/^image\//.test(file.type)) return toast(t('invalidFile'), true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 600 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        mutate(() => {
          data.meta.logo = canvas.toDataURL('image/png');
          data.meta.logoRatio = img.height / img.width;
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ---------- ayar alanları ---------- */
  function bindSettings() {
    const pick = (id, key, parse) => {
      const el = $(id);
      el.addEventListener('change', () => { data.meta[key] = parse ? parse(el.value) : el.value; checkpoint(); afterChange(); });
      el.addEventListener('input', () => { data.meta[key] = parse ? parse(el.value) : el.value; liveUpdate(); });
    };
    const flag = (id, key) => {
      const el = $(id);
      el.addEventListener('change', () => { data.meta[key] = el.checked; checkpoint(); afterChange(); });
    };
    pick('#paperSel', 'paper');
    pick('#orientSel', 'orientation');
    pick('#marginSel', 'margin');
    pick('#pdfThemeSel', 'theme');
    pick('#gridStyleSel', 'grid');
    pick('#fontSel', 'font');
    pick('#currencySel', 'currency');
    pick('#alignSel', 'align');
    pick('#docTitle', 'title');
    pick('#docSubtitle', 'subtitle');
    pick('#footerNotes', 'footerNotes');
    pick('#fontSizeRange', 'fontSize', v => Number(v));
    flag('#autoFitChk', 'autoFit');
    flag('#stripedChk', 'striped');
    flag('#dateStampChk', 'dateStamp');
    flag('#signatureChk', 'signature');
    flag('#pageNumbersChk', 'pageNumbers');
    $('#fontSizeRange').addEventListener('input', e => { $('#fontSizeVal').textContent = e.target.value + ' pt'; });

    $('#summaryToggle').addEventListener('change', e => { mutate(() => { cur().summaryOn = e.target.checked; }); });
    $('#totalsToggle').addEventListener('change', e => { mutate(() => { cur().totals.on = e.target.checked; }); });
    $('#totalsCol').addEventListener('change', e => { mutate(() => { cur().totals.col = Number(e.target.value); }); });
    $('#taxInput').addEventListener('input', e => { cur().totals.tax = Number(e.target.value) || 0; liveUpdate(); });
    $('#discInput').addEventListener('input', e => { cur().totals.disc = Number(e.target.value) || 0; liveUpdate(); });
    $('#taxInput').addEventListener('change', () => checkpoint());
    $('#discInput').addEventListener('change', () => checkpoint());

    $('#logoInput').addEventListener('change', e => { handleLogo(e.target.files[0]); e.target.value = ''; });
    $('#logoRemoveBtn').addEventListener('click', () => mutate(() => { data.meta.logo = null; }));
  }

  function bindWorkspace() {
    $('#undoBtn').addEventListener('click', undo);
    $('#redoBtn').addEventListener('click', redo);
    $('#loadTemplateBtn').addEventListener('click', () => {
      const id = $('#templateSelect').value;
      const tpl = window.WFS_TEMPLATES.list.find(x => x.id === id);
      if (!tpl) return;
      if (cur().rows.some(r => r.some(v => v !== '' && v != null)) && !confirm(t('confirmReplace'))) return;
      loadTemplate(tpl);
    });
    $('#sampleBtn').addEventListener('click', loadSample);
    $('#clearBtn').addEventListener('click', () => {
      if (!confirm(t('confirmClear'))) return;
      mutate(() => { data.sheets = freshData().sheets; data.active = 0; sel = { r: 0, c: 0 }; });
    });

    const dz = $('#dropzone');
    dz.addEventListener('click', () => $('#fileInput').click());
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#fileInput').click(); } });
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) importFile(f); });
    $('#fileInput').addEventListener('change', e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });

    $('#addRowBtn').addEventListener('click', addRow);
    $('#addColBtn').addEventListener('click', addCol);
    $('#dupRowBtn').addEventListener('click', dupRow);
    $('#delRowBtn').addEventListener('click', delRow);
    $('#delColBtn').addEventListener('click', delCol);
    $('#sortAscBtn').addEventListener('click', () => sortRows('asc'));
    $('#sortDescBtn').addEventListener('click', () => sortRows('desc'));
    $('#searchInput').addEventListener('input', e => { filter = e.target.value; renderGrid(); });

    $('#exportXlsxBtn').addEventListener('click', exportXlsx);
    $('#exportCsvBtn').addEventListener('click', exportCsv);
    $('#exportJsonBtn').addEventListener('click', exportJson);
    $('#importProjectBtn').addEventListener('click', () => $('#projectInput').click());
    $('#projectInput').addEventListener('change', e => { if (e.target.files[0]) importProject(e.target.files[0]); e.target.value = ''; });
    bindGrid();
  }

  function bindChrome() {
    const langBtn = $('#langBtn'), langMenu = $('#langMenu');
    langBtn.addEventListener('click', () => {
      const open = langMenu.hidden;
      langMenu.hidden = !open;
      langBtn.setAttribute('aria-expanded', String(open));
    });
    langMenu.addEventListener('click', e => {
      const b = e.target.closest('button[data-lang]');
      if (!b) return;
      applyLanguage(b.dataset.lang);
      langMenu.hidden = true;
      langBtn.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('#langPicker')) { langMenu.hidden = true; langBtn.setAttribute('aria-expanded', 'false'); }
    });

    $('#themeBtn').addEventListener('click', () => {
      const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
      document.body.dataset.theme = next;
      try { localStorage.setItem('wfs.theme', next); } catch (e) { /* ignore */ }
      applyLanguage(I18N.current);
    });

    $('#helpBtn').addEventListener('click', () => { $('#helpModal').hidden = false; });
    $('#helpClose').addEventListener('click', () => { $('#helpModal').hidden = true; });
    $('#helpModal').addEventListener('click', e => { if (e.target.id === 'helpModal') e.target.hidden = true; });

    document.querySelectorAll('.mobile-tabs button').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('.mobile-tabs button').forEach(x => x.classList.toggle('active', x === b));
      $('#layout').dataset.tabActive = b.dataset.tab;
    }));

    $('#downloadPdfBtn').addEventListener('click', downloadPdf);
    $('#printBtn').addEventListener('click', () => window.print());

    document.addEventListener('keydown', e => {
      const mod = e.ctrlKey || e.metaKey;
      const typing = e.target.matches && e.target.matches('input, textarea, select');
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) { e.preventDefault(); undo(); }
      else if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z')) && !typing) { e.preventDefault(); redo(); }
      else if (e.key === 'Escape') { $('#helpModal').hidden = true; }
    });
  }

  function initTheme() {
    let th = 'dark';
    try { th = localStorage.getItem('wfs.theme') || 'dark'; } catch (e) { /* ignore */ }
    document.body.dataset.theme = th === 'light' ? 'light' : 'dark';
  }

  function init() {
    initTheme();
    data = loadData();
    lastSnap = snap();
    I18N.setLang(I18N.initialLang());
    renderLangMenu();
    populateSelects();
    bindWorkspace();
    bindSettings();
    bindChrome();
    applyLanguage(I18N.current);
    afterChange();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('service-worker.js').catch(() => { /* offline cache optional */ });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();

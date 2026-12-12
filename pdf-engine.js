/* WorkFlow SheetPDF App — canlı önizleme ve jsPDF/AutoTable PDF üretimi */
const PDFEngine = (function () {
  'use strict';

  const PAPER = { a4: [210, 297], letter: [215.9, 279.4] };
  const MARGIN_MM = { compact: 8, normal: 14, wide: 22 };
  const THEMES = {
    navy:       { head: [15, 23, 42],   text: [255, 255, 255], accent: [212, 175, 55], stripe: [241, 245, 249], line: [203, 213, 225] },
    emerald:    { head: [4, 120, 87],   text: [255, 255, 255], accent: [16, 185, 129], stripe: [236, 253, 245], line: [167, 243, 208] },
    charcoal:   { head: [55, 65, 81],   text: [255, 255, 255], accent: [107, 114, 128], stripe: [243, 244, 246], line: [209, 213, 219] },
    royal:      { head: [29, 78, 216],  text: [255, 255, 255], accent: [59, 130, 246], stripe: [239, 246, 255], line: [191, 219, 254] },
    terracotta: { head: [154, 52, 18],  text: [255, 247, 237], accent: [234, 88, 12],  stripe: [255, 247, 237], line: [254, 215, 170] },
    mono:       { head: [255, 255, 255], text: [0, 0, 0],      accent: [0, 0, 0],       stripe: [255, 255, 255], line: [0, 0, 0] }
  };
  const THEME_KEYS = Object.keys(THEMES);
  const FONT_MAP = { helvetica: 'helvetica', times: 'times', courier: 'courier' };

  /* ---------- hesaplama yardımcıları ---------- */
  function parseNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (v == null) return NaN;
    let s = String(v).trim().replace(/\s/g, '').replace(/[€$£¥₺]/g, '').replace(/%$/, '');
    if (!s) return NaN;
    if (s.includes(',') && s.includes('.')) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (s.includes(',')) {
      s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    }
    const n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function summarize(rows, c, fn) {
    if (!fn) return null;
    const nums = rows.map(r => parseNum(r[c])).filter(n => !isNaN(n));
    const filled = rows.filter(r => String(r[c] == null ? '' : r[c]).trim() !== '').length;
    switch (fn) {
      case 'SUM': return nums.reduce((a, b) => a + b, 0);
      case 'AVERAGE': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
      case 'COUNT': return filled;
      case 'MIN': return nums.length ? Math.min.apply(null, nums) : null;
      case 'MAX': return nums.length ? Math.max.apply(null, nums) : null;
      default: return null;
    }
  }

  function localeOf(lang) {
    const info = (window.I18N && window.I18N.langInfo(lang)) || { locale: 'en-US' };
    return info.locale;
  }

  function fmtNum(n, lang) {
    if (n == null || isNaN(n)) return '';
    return Number(n).toLocaleString(localeOf(lang), { maximumFractionDigits: 2 });
  }

  function money(n, currency, lang) {
    const amount = fmtNum(n, lang);
    const sym = currency || '';
    return (sym === '€' || sym === '₺') ? amount + ' ' + sym : sym + ' ' + amount;
  }

  function cellText(v, lang) {
    if (typeof v === 'number') return fmtNum(v, lang);
    const n = parseNum(v);
    if (!isNaN(n) && String(v).trim() !== '' && /[\d]/.test(String(v))) return String(v);
    return v == null ? '' : String(v);
  }

  function isNumericColumn(rows, c) {
    const vals = rows.map(r => r[c]).filter(v => v !== '' && v != null);
    return vals.length > 0 && vals.every(v => !isNaN(parseNum(v)));
  }

  /* Toplam bloğu satırları: [etiket, değer] */
  function totalsRows(sheet, meta, lang) {
    const tot = sheet.totals || {};
    if (!tot.on || tot.col == null || tot.col < 0 || tot.col >= sheet.headers.length) return [];
    const sub = summarize(sheet.rows, tot.col, 'SUM') || 0;
    const taxV = sub * (Number(tot.tax) || 0) / 100;
    const discV = sub * (Number(tot.disc) || 0) / 100;
    const grand = sub + taxV - discV;
    const cur = meta.currency;
    const rows = [
      [t('subtotal'), money(sub, cur, lang)]
    ];
    if (tot.tax) rows.push([t('tax') + ' (' + tot.tax + '%)', money(taxV, cur, lang)]);
    if (tot.disc) rows.push([t('discount') + ' (' + tot.disc + '%)', '−' + money(discV, cur, lang)]);
    rows.push([t('grandTotal'), money(grand, cur, lang)]);
    return rows;
  }

  function summaryRowValues(sheet, lang) {
    return sheet.headers.map((_, c) => {
      const fn = sheet.summary && sheet.summary[c];
      if (!fn) return '';
      const v = summarize(sheet.rows, c, fn);
      return v == null ? '' : (fn === 'COUNT' ? String(v) : fmtNum(v, lang));
    });
  }

  /* ---------- canlı önizleme (HTML) ---------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderPreview(el, state) {
    const { sheet, meta, lang } = state;
    const th = THEMES[meta.theme] || THEMES.navy;
    const style = [
      '--ph:rgb(' + th.head.join(',') + ')',
      '--pt:rgb(' + th.text.join(',') + ')',
      '--pa:rgb(' + th.accent.join(',') + ')',
      '--ps:rgb(' + th.stripe.join(',') + ')',
      '--pl:rgb(' + th.line.join(',') + ')',
      '--pfs:' + (Number(meta.fontSize) || 10) + 'px'
    ].join(';');
    const numCols = sheet.headers.map((_, c) => isNumericColumn(sheet.rows, c));
    const align = meta.align || 'right';
    const headHtml = sheet.headers.map((h, c) => '<th style="text-align:' + (numCols[c] ? align : 'left') + '">' + escapeHtml(h) + '</th>').join('');
    const bodyHtml = sheet.rows.map(r => '<tr>' + sheet.headers.map((_, c) =>
      '<td style="text-align:' + (numCols[c] ? align : 'left') + '">' + escapeHtml(cellText(r[c], lang)) + '</td>').join('') + '</tr>').join('');
    const foot = sheet.summaryOn ? '<tfoot><tr>' + summaryRowValues(sheet, lang).map((v, c) =>
      '<td style="text-align:' + (numCols[c] ? align : 'left') + '">' + (c === 0 && !v ? escapeHtml(t('summary')) : escapeHtml(v)) + '</td>').join('') + '</tr></tfoot>' : '';
    const totals = totalsRows(sheet, meta, lang);
    const totalsHtml = totals.length ? '<table class="ptotals">' + totals.map((r, i) =>
      '<tr class="' + (i === totals.length - 1 ? 'grand' : '') + '"><td>' + escapeHtml(r[0]) + '</td><td>' + escapeHtml(r[1]) + '</td></tr>').join('') + '</table>' : '';
    const today = new Date().toLocaleDateString(localeOf(lang));
    const logo = meta.logo ? '<img class="plogo" src="' + meta.logo + '" alt="">' : '';
    const header = '<div class="phead">' + logo + '<div class="ptitles">' +
      (meta.title ? '<h1>' + escapeHtml(meta.title) + '</h1>' : '') +
      (meta.subtitle ? '<p>' + escapeHtml(meta.subtitle).replace(/\n/g, '<br>') + '</p>' : '') + '</div>' +
      (meta.dateStamp ? '<div class="pdate">' + escapeHtml(t('date')) + ': ' + escapeHtml(today) + '</div>' : '') + '</div>';
    const sig = meta.signature ? '<div class="psig"><span>' + escapeHtml(t('signatureLabel')) + '</span></div>' : '';
    const footer = '<div class="pfoot">' + (meta.footerNotes ? '<span>' + escapeHtml(meta.footerNotes) + '</span>' : '<span></span>') +
      (meta.pageNumbers ? '<span>' + escapeHtml(t('pageOf', { x: 1, y: 1 })) + '</span>' : '') + '</div>';

    el.innerHTML = '<div class="paper ' + meta.paper + ' ' + meta.orientation + ' m-' + meta.margin +
      ' grid-' + meta.grid + (meta.striped ? ' striped' : '') + ' font-' + meta.font + '" style="' + style + '">' +
      header +
      (sheet.headers.length ? '<table class="ptable"><thead><tr>' + headHtml + '</tr></thead><tbody>' + bodyHtml + '</tbody>' + foot + '</table>' : '<p class="pempty">' + escapeHtml(t('tblEmpty')) + '</p>') +
      totalsHtml + sig + footer + '</div>';
  }

  /* ---------- PDF üretimi (jsPDF + AutoTable) ---------- */
  function generate(state, filename) {
    const JsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!JsPDF) throw new Error(t('libMissing'));
    const { sheet, meta, lang } = state;
    const th = THEMES[meta.theme] || THEMES.navy;
    const landscape = meta.orientation === 'landscape';
    const paperKey = meta.paper === 'letter' ? 'letter' : 'a4';
    const doc = new JsPDF({ orientation: landscape ? 'l' : 'p', unit: 'mm', format: paperKey });
    const [pw, ph] = PAPER[paperKey];
    const W = landscape ? ph : pw;
    const H = landscape ? pw : ph;
    const m = MARGIN_MM[meta.margin] || MARGIN_MM.normal;
    const font = FONT_MAP[meta.font] || 'helvetica';
    const fs = Number(meta.fontSize) || 10;
    const contentW = W - 2 * m;
    const titleColor = meta.theme === 'mono' ? [0, 0, 0] : th.head;
    let y = m;

    if (meta.logo) {
      const lw = 40;
      const lh = lw * (Number(meta.logoRatio) || 0.4);
      try { doc.addImage(meta.logo, 'PNG', m, y, lw, lh); y += lh + 3; } catch (e) { /* logo skipped */ }
    }
    doc.setFont(font, 'bold');
    if (meta.title) {
      doc.setFontSize(fs + 8);
      doc.setTextColor(titleColor[0], titleColor[1], titleColor[2]);
      doc.text(String(meta.title), m, y + 6);
      y += 10;
    }
    doc.setFont(font, 'normal');
    if (meta.subtitle) {
      doc.setFontSize(fs);
      doc.setTextColor(71, 85, 105);
      const lines = doc.splitTextToSize(String(meta.subtitle), contentW);
      doc.text(lines, m, y + 4);
      y += lines.length * 4.5 + 2;
    }
    if (meta.dateStamp) {
      doc.setFontSize(fs - 1);
      doc.setTextColor(100, 116, 139);
      doc.text(t('date') + ': ' + new Date().toLocaleDateString(localeOf(lang)), W - m, m, { align: 'right' });
    }
    if (meta.title || meta.subtitle || meta.logo) y += 2;

    const numCols = sheet.headers.map((_, c) => isNumericColumn(sheet.rows, c));
    const align = meta.align || 'right';
    const columnStyles = {};
    numCols.forEach((isNum, c) => { columnStyles[c] = { halign: isNum ? align : 'left' }; });
    const lineWidth = meta.grid === 'bordered' ? 0.3 : meta.grid === 'minimal' ? 0.15 : 0.1;
    const body = sheet.rows.map(r => sheet.headers.map((_, c) => cellText(r[c], lang)));
    const foot = sheet.summaryOn ? [summaryRowValues(sheet, lang).map((v, c) => (c === 0 && !v ? t('summary') : v))] : undefined;
    const reserveBottom = m + (meta.footerNotes ? 14 : 8);

    doc.autoTable({
      head: [sheet.headers.map(String)],
      body,
      foot,
      startY: y,
      margin: { left: m, right: m, top: m, bottom: reserveBottom },
      tableWidth: meta.autoFit ? contentW : 'wrap',
      horizontalPageBreak: !meta.autoFit,
      theme: 'grid',
      styles: {
        font, fontSize: fs, cellPadding: 2, overflow: 'linebreak',
        lineColor: th.line, lineWidth, textColor: [30, 41, 59]
      },
      headStyles: { fillColor: th.head, textColor: th.text, fontStyle: 'bold', lineColor: th.line, lineWidth },
      footStyles: { fillColor: th.stripe, textColor: th.head === THEMES.mono.head ? [0, 0, 0] : th.head, fontStyle: 'bold', lineColor: th.line, lineWidth },
      alternateRowStyles: meta.striped ? { fillColor: th.stripe } : {},
      columnStyles
    });

    let yAfter = doc.lastAutoTable.finalY + 6;
    const totals = totalsRows(sheet, meta, lang);
    if (totals.length) {
      if (yAfter + totals.length * 7 > H - reserveBottom) { doc.addPage(); yAfter = m; }
      doc.autoTable({
        body: totals,
        startY: yAfter,
        theme: 'plain',
        tableWidth: 90,
        margin: { left: W - m - 90 },
        styles: { font, fontSize: fs, cellPadding: 1.8, textColor: [30, 41, 59] },
        columnStyles: { 0: { halign: 'left' }, 1: { halign: 'right' } },
        didParseCell: data => {
          if (data.row.index === totals.length - 1) { data.cell.styles.fontStyle = 'bold'; data.cell.styles.textColor = th.head; }
        }
      });
      yAfter = doc.lastAutoTable.finalY + 6;
    }

    if (meta.signature) {
      if (yAfter + 32 > H - reserveBottom) { doc.addPage(); yAfter = m + 10; }
      const sx = W - m - 60;
      doc.setDrawColor(100, 116, 139);
      doc.line(sx, yAfter + 16, sx + 60, yAfter + 16);
      doc.setFontSize(fs - 1);
      doc.setTextColor(71, 85, 105);
      doc.text(String(t('signatureLabel')), sx, yAfter + 21);
    }

    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setFont(font, 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      const footY = H - m / 2;
      if (meta.footerNotes) {
        const lines = doc.splitTextToSize(String(meta.footerNotes), contentW - 30);
        doc.text(lines, m, footY - (lines.length - 1) * 3.2);
      }
      if (meta.pageNumbers) doc.text(t('pageOf', { x: i, y: total }), W - m, footY, { align: 'right' });
    }

    doc.save(filename);
  }

  return {
    PAPER, MARGIN_MM, THEMES, THEME_KEYS, parseNum, summarize, fmtNum, money,
    totalsRows, renderPreview, generate
  };
})();

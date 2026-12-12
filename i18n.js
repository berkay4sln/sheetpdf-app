/* WorkFlow SheetPDF Studio — çoklu dil (varsayılan: Türkçe) */
(function () {
  'use strict';

  const LANGS = [
    { code: 'tr', flag: '🇹🇷', name: 'Türkçe', locale: 'tr-TR' },
    { code: 'en', flag: '🇺🇸', name: 'English (US)', locale: 'en-US' },
    { code: 'es', flag: '🇪🇸', name: 'Español', locale: 'es-ES' },
    { code: 'fr', flag: '🇫🇷', name: 'Français', locale: 'fr-FR' },
    { code: 'de', flag: '🇩🇪', name: 'Deutsch', locale: 'de-DE' },
    { code: 'it', flag: '🇮🇹', name: 'Italiano', locale: 'it-IT' },
    { code: 'pt', flag: '🇵🇹', name: 'Português', locale: 'pt-PT' },
    { code: 'nl', flag: '🇳🇱', name: 'Nederlands', locale: 'nl-NL' },
    { code: 'pl', flag: '🇵🇱', name: 'Polski', locale: 'pl-PL' },
    { code: 'ja', flag: '🇯🇵', name: '日本語', locale: 'ja-JP' },
    { code: 'ko', flag: '🇰🇷', name: '한국어', locale: 'ko-KR' },
    { code: 'ar', flag: '🇸🇦', name: 'العربية', locale: 'ar', rtl: true }
  ];

  const TR = {
    appName: 'WorkFlow SheetPDF App',
    tagline: 'Excel → PDF · Tamamen gizli · Ücretsiz',
    help: 'Yardım', helpTitle: 'Kısayollar ve ipuçları', close: 'Kapat',
    helpBody: 'Ctrl/⌘+Z geri al · Ctrl/⌘+Y yinele · Tabloda bir hücreye tıklayıp yazın · Veriler yalnızca bu tarayıcıda saklanır ve hiçbir sunucuya gönderilmez.',
    tabTable: 'Tablo', tabPreview: 'PDF Önizleme', preview: 'Canlı PDF önizleme',
    undo: 'Geri al', redo: 'Yinele', loadTemplate: 'Şablonu yükle', loadSample: 'Örnek veri',
    clearAll: 'Temizle', dropTitle: 'Excel / CSV dosyanızı buraya sürükleyin',
    dropHint: 'veya tıklayıp seçin (.xlsx, .xls, .csv, proje yedeği .json)',
    sheet: 'Sayfa', addRow: '+ Satır', addCol: '+ Sütun', dupRow: 'Satırı çoğalt',
    delRow: 'Satırı sil', delCol: 'Sütunu sil', sortBy: 'Sıralama sütunu',
    sortAsc: 'A→Z / 1→9', sortDesc: 'Z→A / 9→1', search: 'Tabloda ara…',
    calcRow: 'Özet satırı', totalsBlock: 'Ara toplam / KDV / İndirim', amountCol: 'Tutar sütunu',
    taxPct: 'KDV %', discountPct: 'İndirim %', subtotal: 'Ara toplam', tax: 'KDV',
    discount: 'İndirim', grandTotal: 'Genel toplam', summary: 'Özet', total: 'Toplam',
    currency: 'Para birimi', align: 'Sayı hizalama', alignLeft: 'Sol', alignCenter: 'Orta', alignRight: 'Sağ',
    exportXlsx: 'Excel (.xlsx) indir', exportCsv: 'CSV indir', exportJson: 'Proje yedeği (.json)',
    importProject: 'Proje yedeğini yükle',
    downloadPdf: 'PDF indir', print: 'Yazdır',
    pageSetup: 'Sayfa ayarları', paper: 'Kağıt', orientation: 'Yön', portrait: 'Dikey', landscape: 'Yatay',
    margins: 'Kenar boşluğu', marginCompact: 'Dar', marginNormal: 'Normal', marginWide: 'Geniş',
    autoFit: 'Otomatik sığdır (sütun kesilmesin)',
    branding: 'Marka ve stil', pdfTheme: 'PDF teması', stripedRows: 'Zebra satırlar',
    gridStyle: 'Çizgi stili', gridClean: 'Temiz', gridMinimal: 'Minimal', gridBordered: 'Çerçeveli',
    fontFamily: 'Yazı tipi', fontSize: 'Yazı boyutu', logo: 'Firma logosu', uploadLogo: 'Logo yükle', removeLogo: 'Logoyu kaldır',
    documentBlocks: 'Belge alanları', docTitle: 'Belge başlığı', docSubtitle: 'Alt başlık / firma bilgisi',
    dateStamp: 'Tarih damgası', footerNotes: 'Alt not', signature: 'İmza alanı', signatureLabel: 'İmza / Kaşe',
    pageNumbers: 'Sayfa numarası (Sayfa X / Y)', pageOf: 'Sayfa {x} / {y}', date: 'Tarih',
    themeNavy: 'Lacivert & Altın', themeEmerald: 'Kurumsal Zümrüt', themeCharcoal: 'Minimal Antrasit',
    themeRoyal: 'Kraliyet Mavisi', themeTerracotta: 'Sıcak Terrakota', themeMono: 'Monokrom (Tasarruflu)',
    fontHelvetica: 'Sans (Helvetica)', fontTimes: 'Serif (Times)', fontCourier: 'Mono (Courier)',
    lang: 'Dil', theme: 'Tema', darkMode: 'Koyu tema', lightMode: 'Açık tema',
    noData: 'Henüz veri yok. Bir dosya yükleyin, şablon seçin veya örnek veriyi deneyin.',
    confirmDelete: 'Bu öğe silinsin mi?', confirmReplace: 'Mevcut tablo şablonla değiştirilecek. Devam edilsin mi?',
    confirmClear: 'Tüm veriler silinecek. Emin misiniz?', invalidFile: 'Desteklenmeyen dosya türü.',
    loaded: 'Dosya yüklendi.', saved: 'Otomatik kaydedildi', saveFailed: 'Kayıt alanı dolu. Logoyu küçültmeyi deneyin.',
    pdfDone: 'PDF hazırlandı.', libMissing: 'Dosya kütüphanesi yüklenemedi. İlk açılışta internet bağlantısı gerekir.',
    badProject: 'Proje dosyası geçersiz.', colName: 'Sütun', rowsLabel: 'satır', sumLabel: 'Toplam satır',
    tblEmpty: 'Tablo boş', copied: 'Kopyalandı', error: 'Hata: {m}',
    formulaNone: 'Yok', sheetsOf: 'Sayfa seçin', rowNum: 'No'
  };

  const EN = {
    appName: 'WorkFlow SheetPDF App',
    tagline: 'Excel → PDF · 100% private · Free',
    help: 'Help', helpTitle: 'Shortcuts & tips', close: 'Close',
    helpBody: 'Ctrl/⌘+Z undo · Ctrl/⌘+Y redo · Click any cell in the table to type · Your data stays in this browser and is never uploaded.',
    tabTable: 'Table', tabPreview: 'PDF Preview', preview: 'Live PDF preview',
    undo: 'Undo', redo: 'Redo', loadTemplate: 'Load template', loadSample: 'Sample data',
    clearAll: 'Clear', dropTitle: 'Drop your Excel / CSV file here',
    dropHint: 'or click to choose (.xlsx, .xls, .csv, project backup .json)',
    sheet: 'Sheet', addRow: '+ Row', addCol: '+ Column', dupRow: 'Duplicate row',
    delRow: 'Delete row', delCol: 'Delete column', sortBy: 'Sort column',
    sortAsc: 'A→Z / 1→9', sortDesc: 'Z→A / 9→1', search: 'Search table…',
    calcRow: 'Summary row', totalsBlock: 'Subtotal / Tax / Discount', amountCol: 'Amount column',
    taxPct: 'Tax %', discountPct: 'Discount %', subtotal: 'Subtotal', tax: 'Tax',
    discount: 'Discount', grandTotal: 'Grand total', summary: 'Summary', total: 'Total',
    currency: 'Currency', align: 'Number alignment', alignLeft: 'Left', alignCenter: 'Center', alignRight: 'Right',
    exportXlsx: 'Download Excel (.xlsx)', exportCsv: 'Download CSV', exportJson: 'Project backup (.json)',
    importProject: 'Import project backup',
    downloadPdf: 'Download PDF', print: 'Print',
    pageSetup: 'Page setup', paper: 'Paper', orientation: 'Orientation', portrait: 'Portrait', landscape: 'Landscape',
    margins: 'Margins', marginCompact: 'Compact', marginNormal: 'Normal', marginWide: 'Wide',
    autoFit: 'Auto-fit columns (never clip)',
    branding: 'Branding & style', pdfTheme: 'PDF theme', stripedRows: 'Striped rows',
    gridStyle: 'Grid style', gridClean: 'Clean', gridMinimal: 'Minimal', gridBordered: 'Bordered',
    fontFamily: 'Font family', fontSize: 'Font size', logo: 'Company logo', uploadLogo: 'Upload logo', removeLogo: 'Remove logo',
    documentBlocks: 'Document blocks', docTitle: 'Document title', docSubtitle: 'Subtitle / company info',
    dateStamp: 'Date stamp', footerNotes: 'Footer notes', signature: 'Signature line', signatureLabel: 'Signature / Stamp',
    pageNumbers: 'Page numbers (Page X of Y)', pageOf: 'Page {x} of {y}', date: 'Date',
    themeNavy: 'Navy & Gold', themeEmerald: 'Corporate Emerald', themeCharcoal: 'Minimal Charcoal',
    themeRoyal: 'Royal Blue', themeTerracotta: 'Warm Terracotta', themeMono: 'Monochrome Print-Saver',
    fontHelvetica: 'Sans (Helvetica)', fontTimes: 'Serif (Times)', fontCourier: 'Mono (Courier)',
    lang: 'Language', theme: 'Theme', darkMode: 'Dark mode', lightMode: 'Light mode',
    noData: 'No data yet. Upload a file, pick a template or try the sample data.',
    confirmDelete: 'Delete this item?', confirmReplace: 'The current table will be replaced by the template. Continue?',
    confirmClear: 'All data will be removed. Are you sure?', invalidFile: 'Unsupported file type.',
    loaded: 'File loaded.', saved: 'Auto-saved', saveFailed: 'Browser storage is full. Try a smaller logo.',
    pdfDone: 'PDF ready.', libMissing: 'The file library could not load. An internet connection is needed on first open.',
    badProject: 'Invalid project file.', colName: 'Column', rowsLabel: 'rows', sumLabel: 'Total row',
    tblEmpty: 'Table is empty', copied: 'Copied', error: 'Error: {m}',
    formulaNone: 'None', sheetsOf: 'Pick a sheet', rowNum: 'No'
  };

  const DICT = { tr: TR, en: EN };
  let current = 'en';

  function t(key, vars) {
    const d = DICT[current] || {};
    let s = d[key] != null ? d[key] : (EN[key] != null ? EN[key] : (TR[key] != null ? TR[key] : key));
    if (vars) Object.keys(vars).forEach(k => { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }

  function langInfo(code) {
    return LANGS.find(l => l.code === code) || LANGS.find(l => l.code === 'en');
  }

  function translateDOM(root) {
    const r = root || document;
    r.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    r.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    r.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', t(el.dataset.i18nTitle)); });
  }

  function setLang(code) {
    const info = langInfo(code);
    current = info.code;
    document.documentElement.lang = info.code;
    document.documentElement.dir = info.rtl ? 'rtl' : 'ltr';
    try { localStorage.setItem('wfs.lang', current); } catch (e) { /* storage unavailable */ }
    translateDOM();
  }

  function initialLang() {
    try {
      const saved = localStorage.getItem('wfs.lang');
      if (saved && langInfo(saved).code === saved) return saved;
    } catch (e) { /* ignore */ }
    return 'en';
  }

  window.I18N = { LANGS, DICT, t, langInfo, setLang, translateDOM, initialLang, get current() { return current; } };
  window.t = t;
})();

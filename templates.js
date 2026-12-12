/* WorkFlow SheetPDF Studio — hazır şablonlar ve örnek veri */
(function () {
  'use strict';

  const TEMPLATES = [
    {
      id: 'invoice',
      name: { tr: 'Müşteri Faturası & Teklif', en: 'Client Invoice & Quote' },
      sheet: {
        name: 'Fatura',
        headers: ['Ürün / Hizmet', 'Adet', 'Birim Fiyat', 'Tutar'],
        rows: [
          ['Web sitesi tasarımı', 1, 4500, 4500],
          ['SEO danışmanlığı (aylık)', 3, 1200, 3600],
          ['Alan adı yenileme', 1, 350, 350],
          ['Barındırma paketi', 12, 150, 1800]
        ]
      },
      summaryOn: true,
      summary: { 1: 'SUM', 3: 'SUM' },
      totals: { on: true, col: 3, tax: 20, disc: 5 }
    },
    {
      id: 'pricelist',
      name: { tr: 'Ürün Fiyat Listesi & Katalog', en: 'Product Price List & Catalog' },
      sheet: {
        name: 'Fiyat Listesi',
        headers: ['SKU', 'Ürün Adı', 'Kategori', 'Birim Fiyat', 'KDV %'],
        rows: [
          ['WF-001', 'Premium Kahve Çekirdeği 1kg', 'Gıda', 540, 8],
          ['WF-002', 'Seramik Kupa Seti (4 adet)', 'Ev', 680, 20],
          ['WF-003', 'Bambu Laptop Standı', 'Ofis', 890, 20],
          ['WF-004', 'Deri Not Defteri A5', 'Ofis', 320, 20],
          ['WF-005', 'Organik Bal 500g', 'Gıda', 455, 8]
        ]
      },
      summaryOn: false,
      summary: {},
      totals: { on: false, col: 3, tax: 0, disc: 0 }
    },
    {
      id: 'inventory',
      name: { tr: 'Stok & Envanter Takibi', en: 'Inventory & Stock Tracker' },
      sheet: {
        name: 'Stok',
        headers: ['Kod', 'Ürün', 'Mevcut Stok', 'Minimum Stok', 'Birim Maliyet', 'Stok Değeri'],
        rows: [
          ['STK-101', 'A4 Kağıt (500 yaprak)', 42, 20, 115, 4830],
          ['STK-102', 'Toner Kartuşu', 6, 4, 1250, 7500],
          ['STK-103', 'Kargo Kutusu (Orta)', 130, 50, 18, 2340],
          ['STK-104', 'Etiket Rulosu', 3, 5, 85, 255]
        ]
      },
      summaryOn: true,
      summary: { 2: 'SUM', 5: 'SUM' },
      totals: { on: false, col: 5, tax: 0, disc: 0 }
    },
    {
      id: 'budget',
      name: { tr: 'Aylık Bütçe & Gider Raporu', en: 'Monthly Budget & Expense Report' },
      sheet: {
        name: 'Aralık Giderleri',
        headers: ['Tarih', 'Kategori', 'Açıklama', 'Tutar'],
        rows: [
          ['2026-12-01', 'Kira', 'Ofis kirası', 32000],
          ['2026-12-03', 'Yazılım', 'Bulut depolama aboneliği', 480],
          ['2026-12-05', 'Ulaşım', 'Toplu taşıma kartı', 900],
          ['2026-12-09', 'Ofis', 'Kırtasiye alımı', 1150],
          ['2026-12-11', 'Pazarlama', 'Reklam bütçesi', 2500]
        ]
      },
      summaryOn: true,
      summary: { 3: 'SUM' },
      totals: { on: false, col: 3, tax: 0, disc: 0 }
    },
    {
      id: 'schedule',
      name: { tr: 'Proje Takvimi & Görev Matrisi', en: 'Project Schedule / Task Matrix' },
      sheet: {
        name: 'Proje Takvimi',
        headers: ['Görev', 'Sorumlu', 'Başlangıç', 'Bitiş', 'Durum', 'İlerleme %'],
        rows: [
          ['Gereksinim analizi', 'Ayşe', '2026-12-01', '2026-12-04', 'Tamamlandı', 100],
          ['Tasarım taslağı', 'Mehmet', '2026-12-05', '2026-12-10', 'Devam ediyor', 70],
          ['Geliştirme', 'Zeynep', '2026-12-11', '2026-12-20', 'Devam ediyor', 25],
          ['Test ve düzeltmeler', 'Ayşe', '2026-12-21', '2026-12-26', 'Bekliyor', 0],
          ['Yayın', 'Mehmet', '2026-12-28', '2026-12-29', 'Bekliyor', 0]
        ]
      },
      summaryOn: false,
      summary: {},
      totals: { on: false, col: 5, tax: 0, disc: 0 }
    }
  ];

  const SAMPLE_WORKBOOK = {
    sheets: [
      {
        name: 'Satışlar',
        headers: ['Tarih', 'Bölge', 'Ürün', 'Adet', 'Birim Fiyat', 'Tutar'],
        rows: [
          ['2026-11-02', 'İstanbul', 'Kahve Çekirdeği', 14, 540, 7560],
          ['2026-11-05', 'Ankara', 'Seramik Kupa', 22, 680, 14960],
          ['2026-11-09', 'İzmir', 'Laptop Standı', 8, 890, 7120],
          ['2026-11-14', 'İstanbul', 'Not Defteri', 31, 320, 9920],
          ['2026-11-18', 'Bursa', 'Organik Bal', 17, 455, 7735],
          ['2026-11-23', 'Antalya', 'Kahve Çekirdeği', 9, 540, 4860],
          ['2026-11-27', 'Ankara', 'Laptop Standı', 5, 890, 4450]
        ]
      },
      {
        name: 'Müşteriler',
        headers: ['Müşteri', 'Şehir', 'E-posta', 'Segment'],
        rows: [
          ['Lale Tasarım', 'İstanbul', 'iletisim@ornek.com', 'Kurumsal'],
          ['Deniz Muhasebe', 'Ankara', 'info@ornek.com', 'KOBİ'],
          ['Yıldız Kafe', 'İzmir', 'merhaba@ornek.com', 'Perakende']
        ]
      }
    ],
    active: 0
  };

  window.WFS_TEMPLATES = { list: TEMPLATES, sample: SAMPLE_WORKBOOK };
})();

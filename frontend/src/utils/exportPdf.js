import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatRp } from './format';

export function exportFinancialReportPdf({ report, startDate, endDate }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pl = report?.profitAndLoss || {};
  const cf = report?.cashFlow || {};
  const margins = report?.productMargins || [];

  const periodLabel =
    startDate && endDate
      ? `${formatDate(startDate)} - ${formatDate(endDate)}`
      : startDate
      ? `Mulai ${formatDate(startDate)}`
      : endDate
      ? `Sampai ${formatDate(endDate)}`
      : 'Semua Periode';

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setFillColor(234, 88, 12); // orange-600 accent bar
  doc.rect(0, 34, pageWidth, 2.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('CAHAYA MULUR BAROKAH', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text('Laporan Keuangan, Arus Kas & Margin Produk', 14, 22);

  doc.setFontSize(9);
  doc.text(`Periode: ${periodLabel}`, pageWidth - 14, 15, { align: 'right' });
  doc.text(`Dicetak: ${new Date().toLocaleDateString('id-ID')}`, pageWidth - 14, 22, { align: 'right' });

  // KPI Summary Cards
  const cardY = 42;
  const cardW = (pageWidth - 28 - 8) / 3;
  const kpis = [
    { label: 'TOTAL PENJUALAN', val: formatRp(pl.revenue), sub: `${pl.txCount || 0} Transaksi`, color: [15, 23, 42] },
    { label: 'LABA KOTOR', val: formatRp(pl.grossProfit), sub: `Margin ${pl.grossMarginPercent || 0}%`, color: [5, 150, 105] },
    { label: 'ARUS KAS BERSIH', val: formatRp(cf.netCashFlow), sub: `Masuk ${formatRp(cf.cashIn)}`, color: [37, 99, 235] },
  ];

  kpis.forEach((k, idx) => {
    const x = 14 + idx * (cardW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardY, cardW, 22, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 4, cardY + 6.5);

    doc.setFontSize(11.5);
    doc.setTextColor(...k.color);
    doc.text(k.val, x + 4, cardY + 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.sub, x + 4, cardY + 19);
  });

  // Table 1: Ringkasan Laba Rugi & Arus Kas
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Ringkasan Laba Rugi & Arus Kas', 14, 74);

  autoTable(doc, {
    startY: 77,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    head: [['Keterangan', 'Nominal']],
    body: [
      ['Total Penjualan (Omzet)', formatRp(pl.revenue)],
      ['Total Diskon Diberikan', `-${formatRp(pl.totalDiscount)}`],
      ['Harga Pokok Penjualan (HPP)', formatRp(pl.totalHpp)],
      [`Laba Kotor (${pl.grossMarginPercent || 0}%)`, formatRp(pl.grossProfit)],
      ['Kas Masuk (Penjualan + Pelunasan Piutang)', formatRp(cf.cashIn)],
      ['Kas Keluar (Pembayaran PO Supplier)', `-${formatRp(cf.cashOut)}`],
      ['Arus Kas Bersih', formatRp(cf.netCashFlow)],
    ],
  });

  // Table 2: Analisis Margin per Produk
  const nextY = doc.lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Analisis Margin per Produk', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    theme: 'striped',
    headStyles: { fillColor: [234, 88, 12], textColor: 255, fontSize: 8, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'right' },
    },
    head: [['Produk (SKU)', 'Terjual', 'Omzet', 'HPP', 'Profit', 'Margin']],
    body: margins.map((m) => [
      `${m.name} (${m.sku})`,
      String(m.sold_qty),
      formatRp(m.revenue),
      formatRp(m.hpp),
      formatRp(m.profit),
      `${m.margin_percent}%`,
    ]),
  });

  // Footer page numbers
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Cahaya Mulur Barokah • Halaman ${i} dari ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const fileSuffix = startDate && endDate ? `${startDate}_sd_${endDate}` : 'semua-periode';
  doc.save(`Laporan-Keuangan-${fileSuffix}.pdf`);
}

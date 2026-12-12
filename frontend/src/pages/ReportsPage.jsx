import { useEffect, useState, useCallback } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { BarChart3, TrendingUp, DollarSign, Download, FileText, Calendar, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatRp } from '@/utils/format';
import { exportFinancialReportPdf } from '@/utils/exportPdf';
import { TableSkeleton, ErrorState } from '@/components/DataState';

const toIsoDate = (date) => {
  if (!date) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (startDate) params.start_date = toIsoDate(startDate);
      if (endDate) params.end_date = toIsoDate(endDate);
      const res = await request({ url: API_ENDPOINTS.REPORTS.SUMMARY, params, showErrorToast: false });
      setReport(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    // Load when both dates are picked OR both are cleared
    if ((startDate && endDate) || (!startDate && !endDate)) {
      loadReports();
    }
  }, [startDate, endDate, loadReports]);

  const applyPreset = (type) => {
    const now = new Date();
    if (type === 'today') {
      setDateRange([now, now]);
    } else if (type === '7days') {
      const prev = new Date();
      prev.setDate(now.getDate() - 6);
      setDateRange([prev, now]);
    } else if (type === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setDateRange([firstDay, now]);
    } else {
      setDateRange([null, null]);
    }
  };

  const handleExportPdf = () => {
    if (!report) return;
    exportFinancialReportPdf({
      report,
      startDate: toIsoDate(startDate),
      endDate: toIsoDate(endDate),
    });
    toast.success('Laporan PDF berhasil diunduh');
  };

  const exportMarginCsv = () => {
    const header = ['SKU', 'Produk', 'Terjual', 'Omzet', 'HPP', 'Laba', 'Margin(%)'];
    const rows = (report?.productMargins || []).map((m) => [
      m.sku,
      `"${m.name}"`,
      m.sold_qty,
      m.revenue,
      m.hpp,
      m.profit,
      m.margin_percent,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-margin-produk.csv';
    a.click();
    toast.success('Laporan CSV berhasil diunduh');
  };

  const pl = report?.profitAndLoss || {};
  const cf = report?.cashFlow || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-orange-600" /> Laporan Keuangan
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={loading || !report}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50 shadow-xs"
          >
            <FileText className="w-4 h-4" /> Export PDF
          </button>
          <button
            type="button"
            onClick={exportMarginCsv}
            disabled={loading || !report}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filter Rentang Tanggal (Date Picker) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 z-10 pointer-events-none" />
            <DatePicker
              selectsRange
              startDate={startDate}
              endDate={endDate}
              onChange={(update) => setDateRange(update)}
              dateFormat="dd MMM yyyy"
              placeholderText="Pilih rentang tanggal..."
              className="pl-9 pr-8 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 w-64"
            />
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => setDateRange([null, null])}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600"
                title="Reset tanggal"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => applyPreset('today')}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => applyPreset('7days')}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700"
          >
            7 Hari
          </button>
          <button
            type="button"
            onClick={() => applyPreset('month')}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700"
          >
            Bulan Ini
          </button>
          <button
            type="button"
            onClick={() => applyPreset('all')}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700"
          >
            Semua
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReports} />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Laba Rugi */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-600" /> Ringkasan Laba Rugi (P&L)
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Total Penjualan ({pl.txCount} transaksi)</span>
                  <span className="font-semibold text-slate-900">{formatRp(pl.revenue)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Total Diskon Diberikan</span>
                  <span className="font-semibold text-red-600">-{formatRp(pl.totalDiscount)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Harga Pokok Penjualan (HPP)</span>
                  <span className="font-semibold text-slate-900">{formatRp(pl.totalHpp)}</span>
                </div>
                <div className="flex justify-between py-2 text-base font-bold">
                  <span className="text-emerald-700">Laba Kotor ({pl.grossMarginPercent}%)</span>
                  <span className="text-emerald-700">{formatRp(pl.grossProfit)}</span>
                </div>
              </div>
            </div>

            {/* Arus Kas */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-blue-600" /> Laporan Arus Kas (Cash Flow)
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Kas Masuk (Penjualan + Pelunasan Piutang)</span>
                  <span className="font-semibold text-emerald-600">{formatRp(cf.cashIn)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Kas Keluar (Pembayaran PO Supplier)</span>
                  <span className="font-semibold text-red-600">-{formatRp(cf.cashOut)}</span>
                </div>
                <div className="flex justify-between py-2 text-base font-bold">
                  <span className="text-slate-900">Arus Kas Bersih</span>
                  <span className={cf.netCashFlow >= 0 ? 'text-blue-700' : 'text-red-600'}>{formatRp(cf.netCashFlow)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Product Margin Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-800">Analisis Margin per Produk</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 rounded-l-xl">Produk</th>
                    <th className="px-4 py-3">Terjual</th>
                    <th className="px-4 py-3">Omzet</th>
                    <th className="px-4 py-3">HPP</th>
                    <th className="px-4 py-3">Profit</th>
                    <th className="px-4 py-3 rounded-r-xl">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report?.productMargins || []).map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{m.name}</p>
                        <p className="text-xs text-slate-500">{m.sku}</p>
                      </td>
                      <td className="px-4 py-3">{m.sold_qty}</td>
                      <td className="px-4 py-3">{formatRp(m.revenue)}</td>
                      <td className="px-4 py-3">{formatRp(m.hpp)}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">{formatRp(m.profit)}</td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                          {m.margin_percent}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

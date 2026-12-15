"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpRight, BarChart3, CalendarDays, Info, TrendingUp, Wallet } from "lucide-react";
import { addDays, formatDateId, formatPercent, formatRupiah } from "@/domain/formatting";
import { useAppStore } from "@/hooks/useAppStore";

type Period = 7 | 30 | 90;

export default function LaporanPage() {
  const { hydrated, today, products, records } = useAppStore();
  const [period, setPeriod] = useState<Period>(7);

  const report = useMemo(() => {
    const start = addDays(today, -(period - 1));
    const scoped = records.filter((r) => r.date >= start && r.date <= today);
    const productMap = new Map(products.map((p) => [p.id, p]));
    const daily = Array.from({ length: period }, (_, index) => {
      const date = addDays(start, index);
      const rows = scoped.filter((r) => r.date === date);
      const sold = rows.reduce((sum, r) => sum + r.soldQty, 0);
      const revenue = rows.reduce((sum, r) => {
        const price = productMap.get(r.productId)?.sellingPrice;
        return sum + (price == null ? 0 : price * r.soldQty);
      }, 0);
      return { date, sold, revenue, wasted: rows.reduce((sum, r) => sum + r.wastedQty, 0) };
    });
    let revenue = 0, cogs = 0, wasteCost = 0, sold = 0, produced = 0, wasted = 0;
    let revenueCoverage = 0, costCoverage = 0;
    const byProduct = new Map<string, { name: string; sold: number; revenue: number; waste: number; wasteCost: number; profit: number; covered: boolean }>();
    for (const r of scoped) {
      const p = productMap.get(r.productId);
      const name = p?.name ?? "Produk terhapus";
      const row = byProduct.get(r.productId) ?? { name, sold: 0, revenue: 0, waste: 0, wasteCost: 0, profit: 0, covered: true };
      const price = p?.sellingPrice ?? null;
      const unitCost = r.costPerUnitSnapshot ?? p?.costPerUnit ?? null;
      const rowRevenue = price == null ? 0 : price * r.soldQty;
      const rowCost = unitCost == null ? 0 : unitCost * r.soldQty;
      const rowWaste = unitCost == null ? 0 : unitCost * r.wastedQty;
      revenue += rowRevenue; cogs += rowCost; wasteCost += rowWaste;
      sold += r.soldQty; produced += r.producedQty; wasted += r.wastedQty;
      if (price != null) revenueCoverage += r.soldQty;
      if (unitCost != null) costCoverage += r.soldQty;
      row.sold += r.soldQty; row.revenue += rowRevenue; row.waste += r.wastedQty;
      row.wasteCost += rowWaste; row.profit += rowRevenue - rowCost;
      row.covered = row.covered && price != null && unitCost != null;
      byProduct.set(r.productId, row);
    }
    return { start, daily, revenue, cogs, wasteCost, grossProfit: revenue - cogs, sold, produced, wasted,
      sellThrough: produced ? sold / produced : 0, wasteRate: produced ? wasted / produced : 0,
      products: [...byProduct.values()].sort((a,b) => b.revenue - a.revenue), revenueCoverage, costCoverage };
  }, [today, period, records, products]);

  const exportCsv = () => {
    const rows = [["Tanggal", "Unit terjual", "Omzet estimasi", "Unit terbuang"], ...report.daily.map(d => [d.date, String(d.sold), String(d.revenue), String(d.wasted)])];
    const csv = rows.map(row => row.map(v => `"${v.replaceAll('"','""')}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `laporan-larisrapi-${period}-hari-${today}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  if (!hydrated) return <div className="py-16 text-center text-sm text-neutral-400">Menyiapkan laporan...</div>;
  const maxRevenue = Math.max(1, ...report.daily.map(d => d.revenue));
  const hasData = report.sold > 0 || report.produced > 0;

  return <div className="space-y-7 animate-enter">
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div><div className="flex items-center gap-2 text-xs font-medium text-amber-800 mb-2"><BarChart3 className="h-4 w-4"/> ANALISIS USAHA</div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight">Laporan & Keuangan</h1>
        <p className="text-sm text-neutral-500 mt-1">Pantau omzet, estimasi biaya produksi, dan potensi kerugian dari produk terbuang.</p></div>
      <div className="flex flex-wrap gap-2">
        <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
          {([7,30,90] as Period[]).map(n => <button key={n} onClick={() => setPeriod(n)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${period===n ? "bg-neutral-900 text-white" : "text-neutral-500 hover:bg-neutral-100"}`}>{n} hari</button>)}
        </div>
        <button onClick={exportCsv} disabled={!hasData} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-700 text-white text-xs font-medium hover:bg-amber-800 disabled:opacity-40"><ArrowDownToLine className="h-4 w-4"/> Ekspor CSV</button>
      </div>
    </div>

    <div className="flex items-center gap-2 text-xs text-neutral-500"><CalendarDays className="h-4 w-4"/> Periode {formatDateId(report.start)} – {formatDateId(today)}</div>

    {!hasData ? <section className="rounded-2xl border border-neutral-200 bg-white p-8 text-center"><BarChart3 className="h-8 w-8 mx-auto text-neutral-300 mb-3"/><h2 className="font-semibold">Belum ada data untuk dianalisis</h2><p className="text-sm text-neutral-500 mt-1 max-w-md mx-auto">Catat aktivitas produksi dan penjualan terlebih dahulu, atau gunakan simulasi untuk melihat contoh laporan.</p><div className="flex justify-center gap-2 mt-5"><Link href="/catat" className="rounded-xl bg-amber-700 text-white px-4 py-2 text-xs font-medium">Catat penjualan</Link><Link href="/" className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-medium">Ke ringkasan</Link></div></section> : <>
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Metric icon={<Wallet className="h-4 w-4"/>} label="Omzet estimasi" value={formatRupiah(report.revenue)} detail="Harga jual × unit terjual"/>
        <Metric icon={<TrendingUp className="h-4 w-4"/>} label="Laba kotor estimasi" value={formatRupiah(report.grossProfit)} detail="Omzet dikurangi HPP produk terjual" tone={report.grossProfit < 0 ? "negative" : "normal"}/>
        <Metric icon={<BarChart3 className="h-4 w-4"/>} label="Estimasi HPP terbuang" value={formatRupiah(report.wasteCost)} detail={`${report.wasted} unit produk terbuang`} tone="negative"/>
        <Metric icon={<TrendingUp className="h-4 w-4"/>} label="Rasio produk terjual" value={formatPercent(report.sellThrough)} detail={`${report.sold} dari ${report.produced} unit diproduksi`}/>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 space-y-5">
        <div><h2 className="font-semibold">Tren omzet harian</h2><p className="text-xs text-neutral-500 mt-1">Omzet dihitung dari harga jual produk yang tercatat.</p></div>
        <div className="flex items-end gap-1.5 sm:gap-2 h-48 border-b border-neutral-100 pb-1">
          {report.daily.map((d, i) => <div key={d.date} className="flex-1 h-full flex flex-col justify-end items-center gap-2 min-w-0" title={`${formatDateId(d.date)}: ${formatRupiah(d.revenue)}`}>
            <span className="text-[9px] sm:text-[10px] text-neutral-500 tabular truncate max-w-full">{d.revenue ? (d.revenue/1000).toFixed(0)+"k" : "–"}</span>
            <div className="w-full max-w-10 rounded-t-md bg-amber-600/85 hover:bg-amber-700 transition-colors min-h-0" style={{height: `${d.revenue ? Math.max(4, d.revenue/maxRevenue*100) : 0}%`}}/>
            <span className="text-[9px] sm:text-[10px] text-neutral-400">{d.date.slice(8)}</span>
          </div>)}
        </div>
        <p className="text-[11px] text-neutral-400">Angka di atas batang dalam ribuan rupiah. Hari tanpa pencatatan ditampilkan sebagai nol.</p>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4"><div><h2 className="font-semibold">Efisiensi produksi</h2><p className="text-xs text-neutral-500 mt-1">Komposisi dari seluruh unit yang diproduksi.</p></div>
          <Progress label="Terjual" value={report.sold} total={report.produced} color="bg-neutral-900"/>
          <Progress label="Terbuang" value={report.wasted} total={report.produced} color="bg-rose-400"/>
          <div className="pt-3 border-t border-neutral-100 flex justify-between text-xs"><span className="text-neutral-500">Unit diproduksi</span><strong className="tabular">{report.produced.toLocaleString("id-ID")}</strong></div>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3"><h2 className="font-semibold">Catatan akurasi laporan</h2>
          <div className="flex gap-2 text-xs text-neutral-600 leading-relaxed"><Info className="h-4 w-4 shrink-0 text-amber-700 mt-0.5"/><p>Omzet dan laba merupakan estimasi berdasarkan harga jual dan HPP yang tersimpan pada produk/catatan. Produk tanpa data harga tidak masuk ke perhitungan nominal.</p></div>
          <div className="flex gap-2 text-xs text-neutral-600 leading-relaxed"><Info className="h-4 w-4 shrink-0 text-amber-700 mt-0.5"/><p>Laba kotor belum mengurangi biaya operasional seperti listrik, transportasi, sewa, atau tenaga kerja. Ini bukan laba bersih.</p></div>
          <Link href="/produk" className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline">Lengkapi harga jual & HPP produk <ArrowUpRight className="h-3.5 w-3.5"/></Link>
        </div>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden"><div className="p-5 border-b border-neutral-100"><h2 className="font-semibold">Performa per produk</h2><p className="text-xs text-neutral-500 mt-1">Diurutkan berdasarkan omzet estimasi tertinggi.</p></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-xs min-w-[620px]"><thead className="bg-neutral-50 text-neutral-500"><tr><th className="px-5 py-3 font-medium">Produk</th><th className="px-4 py-3 font-medium text-right">Terjual</th><th className="px-4 py-3 font-medium text-right">Omzet</th><th className="px-4 py-3 font-medium text-right">Terbuang</th><th className="px-5 py-3 font-medium text-right">Estimasi laba kotor</th></tr></thead>
          <tbody className="divide-y divide-neutral-100">{report.products.map((p,i)=><tr key={p.name+i} className="hover:bg-neutral-50/70"><td className="px-5 py-3 font-medium text-neutral-900">{p.name}</td><td className="px-4 py-3 text-right tabular">{p.sold}</td><td className="px-4 py-3 text-right tabular">{formatRupiah(p.revenue)}</td><td className="px-4 py-3 text-right tabular">{p.waste}</td><td className="px-5 py-3 text-right tabular">{formatRupiah(p.profit)}</td></tr>)}</tbody></table></div>
      </section>
    </>}
    <div className="text-xs text-neutral-400">Laporan dihitung dari data lokal pada browser ini. <Link href="/" className="text-amber-800 hover:underline">Kembali ke ringkasan</Link></div>
  </div>;
}

function Metric({ icon, label, value, detail, tone="normal" }: { icon: React.ReactNode; label: string; value: string; detail: string; tone?: "normal" | "negative" }) {
  return <div className="rounded-2xl border border-neutral-200 bg-white p-5"><div className="flex items-center gap-2 text-xs text-neutral-500">{icon}{label}</div><p className={`mt-3 text-xl sm:text-2xl font-semibold tracking-tight tabular ${tone === "negative" ? "text-rose-700" : "text-neutral-950"}`}>{value}</p><p className="mt-1 text-[11px] text-neutral-400">{detail}</p></div>;
}
function Progress({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total ? Math.min(100, value / total * 100) : 0;
  return <div className="space-y-2"><div className="flex justify-between text-xs"><span className="text-neutral-600">{label}</span><strong className="tabular">{value.toLocaleString("id-ID")} <span className="text-neutral-400 font-normal">({formatPercent(pct/100)})</span></strong></div><div className="h-2.5 rounded-full bg-neutral-100 overflow-hidden"><div className={`h-full rounded-full ${color}`} style={{width: `${pct}%`}}/></div></div>;
}

"use client";

import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { defaultSettings } from "@/lib/settings";
import { loadHistory, loadScanCache, loadSettings, saveHistory, saveScanCache, saveSettings } from "@/lib/storage";
import type { AnalyzeResponse, ManualSoldComp, SavedScan, ScoutSettings } from "@/lib/types";
import { currency, makeId, normalizeNumber, percent } from "@/lib/utils";

type Tab = "Scan" | "Search" | "History" | "Settings";

export default function Home() {
  const [tab, setTab] = useState<Tab>("Scan");
  const [settings, setSettings] = useState<ScoutSettings>(defaultSettings);
  const [history, setHistory] = useState<SavedScan[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [manualText, setManualText] = useState("");
  const [purchaseCost, setPurchaseCost] = useState(defaultSettings.defaultPurchaseCost);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [manualQuery, setManualQuery] = useState("");
  const [manualSoldComps, setManualSoldComps] = useState<ManualSoldComp[]>(emptySoldComps());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    setPurchaseCost(loaded.defaultPurchaseCost);
    setHistory(loadHistory());
  }, []);

  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveHistory(history), [history]);

  const dashboard = useMemo(() => {
    const purchased = history.filter((item) => item.purchased).length;
    const buys = history.filter((item) => item.decision === "BUY").length;
    const maybe = history.filter((item) => item.decision === "MAYBE").length;
    const profit = history.reduce((sum, item) => sum + item.expectedProfit, 0);
    return { total: history.length, purchased, buys, maybe, profit };
  }, [history]);

  async function addPhotos(fileList: FileList | null) {
    setError("");
    setAnalysis(null);
    if (!fileList?.length) return;
    try {
      const compressed = await Promise.all(Array.from(fileList).slice(0, 4).map(compressImage));
      setPhotos((current) => [...current, ...compressed].slice(0, 4));
      const urls = await Promise.all(compressed.map(fileToDataUrl));
      setPreviews((current) => [...current, ...urls].slice(0, 4));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Could not read that photo.");
    }
  }

  async function analyzeScan() {
    if (!photos.length && !manualText.trim()) {
      setError("Take/upload a photo or type a manual search first.");
      return;
    }
    const cacheKey = await buildCacheKey(photos, manualText, purchaseCost, settings);
    const cache = loadScanCache();
    if (cache[cacheKey]) {
      setAnalysis(cache[cacheKey] as AnalyzeResponse);
      setError("");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("note", manualText);
      body.append("purchaseCost", String(purchaseCost));
      body.append("settings", JSON.stringify(settings));
      photos.forEach((photo) => body.append("photos", photo, photo.name));
      const response = await fetch("/api/analyze", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Scan failed.");
      setAnalysis(result as AnalyzeResponse);
      saveScanCache({ ...cache, [cacheKey]: result });
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Scan failed.");
    } finally {
      setLoading(false);
    }
  }

  async function runManualSearch(useManualComps: boolean) {
    if (!manualQuery.trim()) {
      setError("Type a search first, like Nike golf polo XL blue.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = {
        query: manualQuery,
        purchaseCost,
        settings,
        ...(useManualComps ? {
          manualSoldComps: cleanManualSoldComps(manualSoldComps),
          identification: analysis?.identification,
          currentResearch: analysis?.ebayResearch
        } : {})
      };
      const response = await fetch("/api/ebay/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Search failed.");
      setAnalysis(result as AnalyzeResponse);
      setTab("Search");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function applyManualSoldComps() {
    if (!analysis) {
      setError("Run a scan or search before adding manual sold comps.");
      return;
    }
    const comps = cleanManualSoldComps(manualSoldComps);
    if (comps.length < 3) {
      setError("Enter at least 3 sold prices for a better sold-comp decision.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/ebay/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: analysis.ebayResearch.query,
          purchaseCost,
          settings,
          identification: analysis.identification,
          currentResearch: analysis.ebayResearch,
          manualSoldComps: comps
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Manual sold comp update failed.");
      setAnalysis(result as AnalyzeResponse);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Manual sold comp update failed.");
    } finally {
      setLoading(false);
    }
  }

  function saveCurrentScan() {
    if (!analysis) return;
    const item: SavedScan = {
      id: makeId(),
      photos: previews,
      dateScanned: new Date().toISOString(),
      brand: analysis.identification.brand,
      itemName: [analysis.identification.brand, analysis.identification.modelOrLine, analysis.identification.itemType].filter((part) => part && part !== "Unknown").join(" ") || analysis.ebayResearch.query,
      itemCategory: analysis.identification.itemCategory,
      itemType: analysis.identification.itemType,
      purchaseCost,
      decision: analysis.recommendation.recommendation,
      expectedProfit: analysis.recommendation.estimatedNetProfit,
      expectedResalePrice: analysis.recommendation.expectedResalePrice,
      searchTerms: analysis.identification.suggestedSearchTerms,
      notes: manualText,
      purchased: false,
      analysis
    };
    setHistory((items) => [item, ...items]);
    setTab("History");
  }

  function clearScan() {
    setPhotos([]);
    setPreviews([]);
    setManualText("");
    setAnalysis(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function deleteScan(id: string) {
    setHistory((items) => items.filter((item) => item.id !== id));
  }

  function togglePurchased(id: string) {
    setHistory((items) => items.map((item) => item.id === id ? { ...item, purchased: !item.purchased } : item));
  }

  function rescan(item: SavedScan) {
    setManualText(item.notes || item.searchTerms[0] || item.itemName);
    setPurchaseCost(item.purchaseCost);
    setPreviews(item.photos);
    setPhotos([]);
    setAnalysis(item.analysis);
    setTab("Scan");
  }

  return (
    <main className="min-h-screen bg-paper pb-28 text-ink">
      <div className="mx-auto max-w-4xl px-4 py-5">
        <header className="rounded-[1.75rem] bg-ink p-5 text-white shadow-soft">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-lime-200">JKE Collective</p>
          <h1 className="mt-2 text-3xl font-black tracking-normal">Sourcing Scout</h1>
          <p className="mt-2 text-sm leading-6 text-slate-200">Fast photo comps for thrift stores, bins, and Goodwill runs. Scan, research, decide.</p>
        </header>

        {tab === "Scan" ? (
          <ScanTab
            photos={photos}
            previews={previews}
            manualText={manualText}
            purchaseCost={purchaseCost}
            settings={settings}
            analysis={analysis}
            loading={loading}
            error={error}
            fileInputRef={fileInputRef}
            addPhotos={addPhotos}
            setManualText={setManualText}
            setPurchaseCost={setPurchaseCost}
            analyzeScan={analyzeScan}
            clearScan={clearScan}
            saveCurrentScan={saveCurrentScan}
            manualSoldComps={manualSoldComps}
            setManualSoldComps={setManualSoldComps}
            applyManualSoldComps={applyManualSoldComps}
          />
        ) : null}

        {tab === "Search" ? (
          <SearchTab
            manualQuery={manualQuery}
            setManualQuery={setManualQuery}
            manualSoldComps={manualSoldComps}
            setManualSoldComps={setManualSoldComps}
            purchaseCost={purchaseCost}
            setPurchaseCost={setPurchaseCost}
            settings={settings}
            loading={loading}
            error={error}
            analysis={analysis}
            runManualSearch={runManualSearch}
            saveCurrentScan={saveCurrentScan}
            applyManualSoldComps={applyManualSoldComps}
          />
        ) : null}

        {tab === "History" ? (
          <HistoryTab dashboard={dashboard} history={history} deleteScan={deleteScan} togglePurchased={togglePurchased} rescan={rescan} />
        ) : null}

        {tab === "Settings" ? <SettingsTab settings={settings} setSettings={setSettings} /> : null}
      </div>
      <BottomNav tab={tab} setTab={setTab} />
    </main>
  );
}

function ScanTab(props: {
  photos: File[];
  previews: string[];
  manualText: string;
  purchaseCost: number;
  settings: ScoutSettings;
  analysis: AnalyzeResponse | null;
  loading: boolean;
  error: string;
  fileInputRef: RefObject<HTMLInputElement | null>;
  addPhotos: (files: FileList | null) => void;
  setManualText: (value: string) => void;
  setPurchaseCost: (value: number) => void;
  analyzeScan: () => void;
  clearScan: () => void;
  saveCurrentScan: () => void;
  manualSoldComps: ManualSoldComp[];
  setManualSoldComps: (value: ManualSoldComp[]) => void;
  applyManualSoldComps: () => void;
}) {
  return (
    <section className="mt-5 space-y-4">
      <Panel title="Bins Mode">
        <label className="block rounded-3xl border-2 border-dashed border-slate-300 bg-field p-4 text-center active:bg-slate-100">
          <input
            ref={props.fileInputRef}
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={(event) => {
              props.addPhotos(event.target.files);
              event.currentTarget.value = "";
            }}
          />
          <div className="py-5">
            <p className="text-2xl font-black">Tap to scan item</p>
            <p className="mt-1 text-sm text-slate-500">Add up to 4 photos: whole item, tag, size, SKU/model.</p>
          </div>
        </label>
        {props.previews.length ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {props.previews.map((preview, index) => (
              <img key={preview} src={preview} alt={"Scan photo " + (index + 1)} className="h-36 w-full rounded-2xl object-cover" />
            ))}
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberInput label="Buy Cost" value={props.purchaseCost} onChange={props.setPurchaseCost} />
          <Metric label="AI Mode" value={props.settings.aiEnabled ? "On" : "Off"} />
        </div>
        <label className="mt-3 block">
          <span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Notes / Manual Search</span>
          <textarea value={props.manualText} onChange={(event) => props.setManualText(event.target.value)} placeholder="Example: Abercrombie check shirt XL cotton" className="mt-1 min-h-24 w-full rounded-2xl border-slate-300 bg-white p-3" />
        </label>
        <ErrorText error={props.error} />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={props.analyzeScan} disabled={props.loading} className="rounded-2xl bg-ink px-4 py-4 font-black text-white disabled:bg-slate-400">{props.loading ? "Checking" : "Analyze Item"}</button>
          <button onClick={props.clearScan} className="rounded-2xl border border-slate-300 bg-white px-4 py-4 font-black">Clear Scan</button>
        </div>
      </Panel>
      <ResultCard
        analysis={props.analysis}
        saveCurrentScan={props.saveCurrentScan}
        settings={props.settings}
        manualSoldComps={props.manualSoldComps}
        setManualSoldComps={props.setManualSoldComps}
        applyManualSoldComps={props.applyManualSoldComps}
        loading={props.loading}
      />
    </section>
  );
}

function SearchTab(props: {
  manualQuery: string;
  setManualQuery: (value: string) => void;
  manualSoldComps: ManualSoldComp[];
  setManualSoldComps: (value: ManualSoldComp[]) => void;
  purchaseCost: number;
  setPurchaseCost: (value: number) => void;
  settings: ScoutSettings;
  loading: boolean;
  error: string;
  analysis: AnalyzeResponse | null;
  runManualSearch: (useManualComps: boolean) => void;
  saveCurrentScan: () => void;
  applyManualSoldComps: () => void;
}) {
  return (
    <section className="mt-5 space-y-4">
      <Panel title="Manual Search Backup">
        <TextInput label="Search" value={props.manualQuery} onChange={props.setManualQuery} placeholder="Nike golf polo XL blue" />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberInput label="Buy Cost" value={props.purchaseCost} onChange={props.setPurchaseCost} />
          <button onClick={() => props.runManualSearch(false)} disabled={props.loading} className="mt-5 rounded-2xl bg-ink px-4 py-3 font-black text-white disabled:bg-slate-400">Search eBay</button>
        </div>
        <ErrorText error={props.error} />
      </Panel>
      <Panel title="Manual Sold Comps">
        <p className="text-sm text-slate-500">Enter real sold prices you found on eBay. Active prices are asking prices, not sold comps.</p>
        <ManualSoldCompEditor comps={props.manualSoldComps} setComps={props.setManualSoldComps} />
        <button onClick={() => props.runManualSearch(true)} disabled={props.loading} className="mt-4 w-full rounded-2xl bg-ink px-4 py-3 font-black text-white disabled:bg-slate-400">Use Manual Comps</button>
      </Panel>
      <ResultCard
        analysis={props.analysis}
        saveCurrentScan={props.saveCurrentScan}
        settings={{ ...props.settings, compMode: "manualSold" }}
        manualSoldComps={props.manualSoldComps}
        setManualSoldComps={props.setManualSoldComps}
        applyManualSoldComps={props.applyManualSoldComps}
        loading={props.loading}
      />
    </section>
  );
}

function ResultCard({
  analysis,
  saveCurrentScan,
  settings,
  manualSoldComps,
  setManualSoldComps,
  applyManualSoldComps,
  loading
}: {
  analysis: AnalyzeResponse | null;
  saveCurrentScan: () => void;
  settings: ScoutSettings;
  manualSoldComps: ManualSoldComp[];
  setManualSoldComps: (value: ManualSoldComp[]) => void;
  applyManualSoldComps: () => void;
  loading: boolean;
}) {
  if (!analysis) {
    return <Panel title="Decision"><p className="text-sm text-slate-500">Your BUY / MAYBE / PASS card will show here.</p></Panel>;
  }
  const rec = analysis.recommendation;
  const color = rec.recommendation === "BUY" ? "bg-green-700" : rec.recommendation === "MAYBE" ? "bg-yellow-600" : "bg-red-700";
  return (
    <Panel title="Decision">
      <div className={"rounded-3xl p-5 text-white " + color}>
        <p className="text-xs font-black uppercase tracking-[0.16em]">Sourcing Call</p>
        <p className="mt-1 text-5xl font-black">{rec.recommendation}</p>
        <p className="mt-2 text-sm">Score {rec.score}/100 - Profit {currency(rec.estimatedNetProfit)} - ROI {percent(rec.roi)}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Metric label="Resale" value={currency(rec.expectedResalePrice)} />
        <Metric label="Max Buy" value={currency(rec.maxBuyPrice)} />
        <Metric label="Fees" value={currency(rec.estimatedFees)} />
        <Metric label="Shipping" value={currency(rec.estimatedShipping)} />
        <Metric label="Buy Cost" value={currency(rec.purchaseCost)} />
        <Metric label="Sell-through" value={rec.sellThroughRate === null ? "Unavailable" : percent(rec.sellThroughRate)} />
      </div>
      <ul className="mt-4 space-y-2 rounded-2xl bg-field p-3 text-sm text-slate-700">
        {rec.reasons.map((reason) => <li key={reason}>- {reason}</li>)}
      </ul>
      <IdentificationCard analysis={analysis} />
      <MarketCard analysis={analysis} />
      {settings.compMode === "manualSold" ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <p className="font-black text-amber-950">Manual Sold Comps Mode</p>
          <p className="mt-1 text-sm text-amber-800">Enter 3-10 real sold prices from eBay. When entered, the decision uses sold comps instead of active asking prices.</p>
          <ManualSoldCompEditor comps={manualSoldComps} setComps={setManualSoldComps} />
          <button onClick={applyManualSoldComps} disabled={loading} className="mt-4 w-full rounded-2xl bg-ink px-4 py-3 font-black text-white disabled:bg-slate-400">{loading ? "Updating" : "Recalculate From Sold Comps"}</button>
        </div>
      ) : null}
      <button onClick={saveCurrentScan} className="mt-4 w-full rounded-2xl bg-ink px-4 py-4 font-black text-white">Save Result</button>
    </Panel>
  );
}

function IdentificationCard({ analysis }: { analysis: AnalyzeResponse }) {
  const item = analysis.identification;
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 p-3">
      <p className="font-black">AI Identification</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Metric label="Brand" value={item.brand} />
        <Metric label="Type" value={item.itemType} />
        <Metric label="Category" value={item.itemCategory} />
        <Metric label="Confidence" value={item.confidence + "%"} />
        <Metric label="Size" value={item.size} />
        <Metric label="Color" value={item.color} />
      </div>
      <TextBlock title="Visible Text" text={item.visibleText} />
      <TextBlock title="SKU / Style / RN" text={item.styleCodeOrSku} />
      <TextBlock title="Condition" text={item.conditionNotes} />
      <p className="mt-3 text-xs font-black uppercase tracking-[0.12em] text-slate-500">Search Terms</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {item.suggestedSearchTerms.map((term) => <span key={term} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{term}</span>)}
      </div>
    </div>
  );
}

function MarketCard({ analysis }: { analysis: AnalyzeResponse }) {
  const market = analysis.ebayResearch;
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 p-3">
      <p className="font-black">eBay Active Market Data</p>
      <p className="mt-1 text-sm font-bold text-amber-700">Active prices are asking prices, not sold comps.</p>
      {market.error ? <p className="mt-2 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{market.error}</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Metric label="Active" value={market.activeListingCount === null ? "Unavailable" : String(market.activeListingCount)} />
        <Metric label="Avg Active" value={market.averageActivePrice === null ? "Unavailable" : currency(market.averageActivePrice)} />
        <Metric label="Median Active" value={market.medianActivePrice === null ? "Unavailable" : currency(market.medianActivePrice)} />
        <Metric label="Active Range" value={market.lowActivePrice === null || market.highActivePrice === null ? "Unavailable" : currency(market.lowActivePrice) + " - " + currency(market.highActivePrice)} />
      </div>
      <div className="mt-3 rounded-2xl bg-field p-3">
        <p className="font-black">Sold Comps</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
        <Metric label="Sold" value={market.soldListingCount === null ? "Unavailable" : String(market.soldListingCount)} />
        <Metric label="Avg Sold" value={market.averageSoldPrice === null ? "Unavailable" : currency(market.averageSoldPrice)} />
        <Metric label="Median Sold" value={market.medianSoldPrice === null ? "Unavailable" : currency(market.medianSoldPrice)} />
        <Metric label="Sold Range" value={market.lowSoldPrice === null || market.highSoldPrice === null ? "Unavailable" : currency(market.lowSoldPrice) + " - " + currency(market.highSoldPrice)} />
        <Metric label="Sell-through" value={market.sellThroughRate === null ? "Unavailable" : percent(market.sellThroughRate)} />
        </div>
        {market.manualSoldComps.length ? (
          <div className="mt-3 space-y-2">
            {market.manualSoldComps.map((comp, index) => (
              <p key={index} className="rounded-xl bg-white p-2 text-sm text-slate-700">{currency(comp.price)} - {comp.condition || "Condition not noted"}{comp.notes ? " - " + comp.notes : ""}</p>
            ))}
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-sm text-slate-600">{market.confidenceNote}</p>
      <p className="mt-2 text-sm font-bold text-amber-700">{market.soldDataNote}</p>
      {market.sampleListings.length ? (
        <div className="mt-4 space-y-2">
          {market.sampleListings.map((comp) => (
            <a key={comp.itemUrl || comp.title} href={comp.itemUrl} target="_blank" rel="noreferrer" className="flex gap-3 rounded-xl border border-slate-200 p-2 active:bg-slate-50">
              {comp.imageUrl ? <img src={comp.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : null}
              <span className="min-w-0">
                <span className="block text-sm font-bold">{comp.title}</span>
                <span className="mt-1 block text-xs text-slate-500">{currency(comp.price)} - {comp.condition}</span>
              </span>
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function HistoryTab({ dashboard, history, deleteScan, togglePurchased, rescan }: {
  dashboard: { total: number; purchased: number; buys: number; maybe: number; profit: number };
  history: SavedScan[];
  deleteScan: (id: string) => void;
  togglePurchased: (id: string) => void;
  rescan: (item: SavedScan) => void;
}) {
  return (
    <section className="mt-5 space-y-4">
      <Panel title="Scout Log">
        <div className="grid grid-cols-2 gap-3">
          <Metric label="Scans" value={String(dashboard.total)} />
          <Metric label="Purchased" value={String(dashboard.purchased)} />
          <Metric label="Buy Calls" value={String(dashboard.buys)} />
          <Metric label="Maybe Calls" value={String(dashboard.maybe)} />
          <Metric label="Potential Profit" value={currency(dashboard.profit)} />
          <button onClick={() => exportNotes(history)} className="rounded-2xl bg-ink px-3 py-3 text-sm font-black text-white">Export Notes</button>
        </div>
      </Panel>
      <div className="space-y-3">
        {history.length === 0 ? <Panel title="No Scans Yet"><p className="text-sm text-slate-500">Saved sourcing decisions will appear here.</p></Panel> : null}
        {history.map((item) => (
          <div key={item.id} className="rounded-[1.5rem] bg-white p-4 shadow-soft">
            <div className="flex gap-3">
              {item.photos[0] ? <img src={item.photos[0]} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : null}
              <div className="min-w-0 flex-1">
                <p className="font-black">{item.itemName}</p>
                <p className="text-sm text-slate-500">{new Date(item.dateScanned).toLocaleDateString()} - {item.decision} - Profit {currency(item.expectedProfit)}</p>
                <p className="mt-1 text-xs text-slate-500">{item.searchTerms[0]}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button onClick={() => togglePurchased(item.id)} className={(item.purchased ? "bg-green-700 text-white" : "bg-slate-100 text-slate-700") + " rounded-xl px-2 py-2 text-xs font-black"}>{item.purchased ? "Purchased" : "Mark Buy"}</button>
              <button onClick={() => rescan(item)} className="rounded-xl bg-slate-100 px-2 py-2 text-xs font-black text-slate-700">Rescan</button>
              <button onClick={() => deleteScan(item.id)} className="rounded-xl bg-red-50 px-2 py-2 text-xs font-black text-red-700">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SettingsTab({ settings, setSettings }: { settings: ScoutSettings; setSettings: (settings: ScoutSettings) => void }) {
  return (
    <section className="mt-5">
      <Panel title="Settings">
        <div className="grid grid-cols-2 gap-3">
          <NumberInput label="Default Cost" value={settings.defaultPurchaseCost} onChange={(value) => setSettings({ ...settings, defaultPurchaseCost: value })} />
          <NumberInput label="Min Profit" value={settings.minimumProfit} onChange={(value) => setSettings({ ...settings, minimumProfit: value })} />
          <NumberInput label="Target ROI" value={settings.targetRoi} onChange={(value) => setSettings({ ...settings, targetRoi: value })} />
          <NumberInput label="Fee %" value={settings.marketplaceFeePercent} onChange={(value) => setSettings({ ...settings, marketplaceFeePercent: value })} />
          <NumberInput label="Shipping" value={settings.defaultShippingEstimate} onChange={(value) => setSettings({ ...settings, defaultShippingEstimate: value })} />
          <Toggle label="Buyer Pays Shipping" value={settings.buyerPaysShipping} onChange={(value) => setSettings({ ...settings, buyerPaysShipping: value })} />
          <Toggle label="Use AI Vision" value={settings.aiEnabled} onChange={(value) => setSettings({ ...settings, aiEnabled: value })} />
          <button onClick={() => setSettings({ ...settings, compMode: settings.compMode === "activeOnly" ? "manualSold" : "activeOnly" })} className={(settings.compMode === "manualSold" ? "bg-ink text-white" : "bg-slate-100 text-slate-700") + " rounded-2xl p-3 text-left"}>
            <span className="block text-xs font-black uppercase tracking-[0.12em] opacity-70">Comp Mode</span>
            <span className="mt-1 block text-lg font-black">{settings.compMode === "manualSold" ? "Manual Sold" : "Active Only"}</span>
          </button>
        </div>
        <p className="mt-4 text-sm text-slate-500">Active-only mode uses eBay asking prices. Manual sold comps mode lets you enter real sold prices and uses those for the BUY / MAYBE / PASS decision.</p>
      </Panel>
    </section>
  );
}

function ManualSoldCompEditor({ comps, setComps }: { comps: ManualSoldComp[]; setComps: (value: ManualSoldComp[]) => void }) {
  function updateComp(index: number, patch: Partial<ManualSoldComp>) {
    setComps(comps.map((comp, currentIndex) => currentIndex === index ? { ...comp, ...patch } : comp));
  }

  function addComp() {
    if (comps.length >= 10) return;
    setComps([...comps, { price: 0, condition: "", notes: "" }]);
  }

  function removeComp(index: number) {
    if (comps.length <= 3) return;
    setComps(comps.filter((_, currentIndex) => currentIndex !== index));
  }

  return (
    <div className="mt-3 space-y-3">
      {comps.map((comp, index) => (
        <div key={index} className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Sold Comp {index + 1}</p>
            {comps.length > 3 ? <button onClick={() => removeComp(index)} className="rounded-xl bg-red-50 px-2 py-1 text-xs font-black text-red-700">Remove</button> : null}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <NumberInput label="Price" value={comp.price} onChange={(price) => updateComp(index, { price })} />
            <TextInput label="Condition" value={comp.condition} onChange={(condition) => updateComp(index, { condition })} placeholder="Pre-owned" />
          </div>
          <label className="mt-2 block">
            <span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Notes</span>
            <input value={comp.notes} onChange={(event) => updateComp(index, { notes: event.target.value })} placeholder="Similar color, better condition, free shipping, etc." className="mt-1 w-full rounded-2xl border-slate-300 bg-white" />
          </label>
        </div>
      ))}
      <button onClick={addComp} disabled={comps.length >= 10} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 font-black disabled:text-slate-400">Add Sold Comp</button>
    </div>
  );
}

function BottomNav({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  const tabs: Tab[] = ["Scan", "Search", "History", "Settings"];
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-3 pt-2 backdrop-blur">
      <div className="mx-auto grid max-w-xl grid-cols-4 gap-2">
        {tabs.map((next) => <button key={next} onClick={() => setTab(next)} className={(tab === next ? "bg-ink text-white" : "text-slate-600") + " rounded-2xl px-2 py-3 text-xs font-black"}>{next}</button>)}
      </div>
    </nav>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-[1.75rem] bg-white p-4 shadow-soft"><h2 className="text-xl font-black">{title}</h2><div className="mt-4">{children}</div></section>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-field p-3"><p className="text-[0.68rem] font-black uppercase tracking-[0.12em] text-slate-500">{label}</p><p className="mt-1 break-words text-lg font-black">{value}</p></div>;
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return <div className="mt-3 rounded-2xl bg-field p-3"><p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{title}</p><p className="mt-1 text-sm leading-6 text-slate-700">{text}</p></div>;
}

function TextInput({ label, value, onChange, placeholder = "" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block"><span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{label}</span><input value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-2xl border-slate-300 bg-white" /></label>;
}

function NumberInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="block"><span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{label}</span><input type="number" inputMode="decimal" value={value} onChange={(event) => onChange(normalizeNumber(event.target.value))} className="mt-1 w-full rounded-2xl border-slate-300 bg-white" /></label>;
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <button onClick={() => onChange(!value)} className={(value ? "bg-ink text-white" : "bg-slate-100 text-slate-700") + " rounded-2xl p-3 text-left"}><span className="block text-xs font-black uppercase tracking-[0.12em] opacity-70">{label}</span><span className="mt-1 block text-lg font-black">{value ? "On" : "Off"}</span></button>;
}

function ErrorText({ error }: { error: string }) {
  return error ? <p className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p> : null;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(sourceUrl);
    const maxSide = 1400;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the image.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.76));
    if (!blob) throw new Error("This photo format could not be compressed. Try a JPEG photo.");
    return new File([blob], "scan-" + Date.now() + ".jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This photo could not be opened. Try taking a new JPEG photo."));
    image.src = url;
  });
}

async function buildCacheKey(files: File[], note: string, purchaseCost: number, settings: ScoutSettings): Promise<string> {
  const parts = await Promise.all(files.map(async (file) => {
    const buffer = await file.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hash)).slice(0, 8).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }));
  return [parts.join("-"), note.trim().toLowerCase(), purchaseCost, settings.aiEnabled, settings.marketplaceFeePercent].join("|");
}

function exportNotes(history: SavedScan[]): void {
  const lines = history.map((item) => [
    item.dateScanned,
    item.decision,
    item.itemName,
    currency(item.expectedResalePrice),
    currency(item.expectedProfit),
    item.searchTerms.join(" | "),
    item.notes
  ].join("\t"));
  navigator.clipboard.writeText(["Date\tDecision\tItem\tResale\tProfit\tSearch Terms\tNotes", ...lines].join("\n"));
}

function emptySoldComps(): ManualSoldComp[] {
  return [
    { price: 0, condition: "", notes: "" },
    { price: 0, condition: "", notes: "" },
    { price: 0, condition: "", notes: "" }
  ];
}

function cleanManualSoldComps(comps: ManualSoldComp[]): ManualSoldComp[] {
  return comps
    .map((comp) => ({
      price: normalizeNumber(comp.price),
      condition: comp.condition.trim(),
      notes: comp.notes.trim()
    }))
    .filter((comp) => comp.price > 0)
    .slice(0, 10);
}

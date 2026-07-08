"use client";

import { useEffect, useMemo, useState } from "react";
import { evaluateOffer } from "@/lib/pricing";
import { defaultSettings, platforms } from "@/lib/settings";
import { loadCloset, loadSettings, saveCloset, saveSettings } from "@/lib/storage";
import type { AnalyzeResponse, ClosetItem, ListingStatus, OfferInput, OfferResult, Platform, ScoutSettings } from "@/lib/types";
import { currency, makeId, normalizeNumber, percent, platformColor } from "@/lib/utils";

type Tab = "Dashboard" | "Scan" | "Closet" | "Offers" | "Settings";

const statuses: ListingStatus[] = ["Draft", "Ready", "Listed", "Sold"];

export default function Home() {
  const [tab, setTab] = useState<Tab>("Dashboard");
  const [closet, setCloset] = useState<ClosetItem[]>([]);
  const [settings, setSettings] = useState<ScoutSettings>(defaultSettings);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [scanNote, setScanNote] = useState("");
  const [sku, setSku] = useState("");
  const [purchaseCost, setPurchaseCost] = useState(defaultSettings.defaultPurchaseCost);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [offerInput, setOfferInput] = useState<OfferInput>({
    offerAmount: 18,
    originalListingPrice: 25,
    itemCost: 2,
    daysListed: 12,
    watcherCount: 3,
    expectedShipping: 0,
    platform: "eBay"
  });

  useEffect(() => {
    const loadedSettings = loadSettings();
    setSettings(loadedSettings);
    setPurchaseCost(loadedSettings.defaultPurchaseCost);
    setCloset(loadCloset());
  }, []);

  useEffect(() => {
    saveCloset(closet);
  }, [closet]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const dashboard = useMemo(() => {
    const total = closet.length;
    const listed = closet.filter((item) => item.listingStatus === "Listed").length;
    const sold = closet.filter((item) => item.listingStatus === "Sold").length;
    const ready = closet.filter((item) => item.listingStatus === "Ready").length;
    const crossList = closet.filter((item) => item.listingStatus !== "Sold" && item.platformsListedOn.length < platforms.length).length;
    const value = closet.filter((item) => item.listingStatus !== "Sold").reduce((sum, item) => sum + item.suggestedPrice, 0);
    return { total, listed, sold, ready, crossList, value, recent: closet.slice(0, 5) };
  }, [closet]);

  const offerResult: OfferResult = useMemo(() => evaluateOffer({ ...offerInput, settings }), [offerInput, settings]);
  const selectedItem = closet.find((item) => item.id === selectedId) ?? null;

  async function setImage(file: File | null) {
    setScanError("");
    setAnalysis(null);
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview("");
      return;
    }
    try {
      const compressed = await compressImage(file);
      setPhotoFile(compressed);
      setPhotoPreview(await fileToDataUrl(compressed));
    } catch (error) {
      setPhotoFile(null);
      setPhotoPreview("");
      setScanError(error instanceof Error ? error.message : "Could not read that image.");
    }
  }

  async function analyzeItem() {
    if (!photoFile) {
      setScanError("Please take or upload a photo before analyzing.");
      return;
    }
    setScanLoading(true);
    setScanError("");
    try {
      const data = new FormData();
      data.append("note", scanNote);
      data.append("purchaseCost", String(purchaseCost));
      data.append("photo", photoFile, photoFile.name || "scan.jpg");
      const response = await fetch("/api/analyze", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Analysis failed. Try again.");
      setAnalysis(result as AnalyzeResponse);
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "Analysis failed.");
    } finally {
      setScanLoading(false);
    }
  }

  function saveCurrentScan() {
    if (!analysis) return;
    const item: ClosetItem = {
      id: makeId(),
      photos: photoPreview ? [photoPreview] : [],
      dateAdded: new Date().toISOString(),
      sku,
      brand: analysis.identification.brand,
      itemName: analysis.listingCopy.ebayTitle,
      itemCategory: analysis.identification.itemCategory,
      itemType: analysis.identification.itemType,
      department: analysis.identification.department,
      size: analysis.identification.size,
      color: analysis.identification.color,
      material: analysis.identification.material,
      condition: analysis.identification.conditionNotes,
      purchaseCost,
      suggestedPrice: analysis.recommendation.estimatedResalePrice,
      platformPrices: analysis.platformPrices,
      listingStatus: "Draft",
      platformsListedOn: [],
      generatedListingCopy: analysis.listingCopy,
      notes: scanNote
    };
    setCloset((items) => [item, ...items]);
    setSelectedId(item.id);
    setTab("Closet");
  }

  function clearScan() {
    setPhotoFile(null);
    setPhotoPreview("");
    setScanNote("");
    setSku("");
    setPurchaseCost(settings.defaultPurchaseCost);
    setAnalysis(null);
    setScanError("");
  }

  function updateItem(id: string, patch: Partial<ClosetItem>) {
    setCloset((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function deleteItem(id: string) {
    setCloset((items) => items.filter((item) => item.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  function togglePlatform(item: ClosetItem, platform: Platform) {
    const exists = item.platformsListedOn.includes(platform);
    updateItem(item.id, { platformsListedOn: exists ? item.platformsListedOn.filter((next) => next !== platform) : [...item.platformsListedOn, platform] });
  }

  return (
    <main className="min-h-screen bg-paper pb-28 text-ink">
      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
        <header className="rounded-[2rem] bg-ink p-5 text-white shadow-soft">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-lime-200">JKE Collective</p>
          <h1 className="mt-2 text-3xl font-black tracking-normal">Sourcing Scout v2</h1>
          <p className="mt-2 text-sm leading-6 text-slate-200">Scan finds, save closet items, generate listings, and make offer calls from one phone-first workspace.</p>
        </header>

        {tab === "Dashboard" && <Dashboard dashboard={dashboard} setTab={setTab} setSelectedId={setSelectedId} />}
        {tab === "Scan" && (
          <ScanView
            photoPreview={photoPreview}
            scanNote={scanNote}
            sku={sku}
            purchaseCost={purchaseCost}
            analysis={analysis}
            scanLoading={scanLoading}
            scanError={scanError}
            setImage={setImage}
            setScanNote={setScanNote}
            setSku={setSku}
            setPurchaseCost={setPurchaseCost}
            analyzeItem={analyzeItem}
            clearScan={clearScan}
            saveCurrentScan={saveCurrentScan}
          />
        )}
        {tab === "Closet" && (
          <ClosetView
            closet={closet}
            selectedItem={selectedItem}
            setSelectedId={setSelectedId}
            updateItem={updateItem}
            deleteItem={deleteItem}
            togglePlatform={togglePlatform}
          />
        )}
        {tab === "Offers" && <OfferView offerInput={offerInput} setOfferInput={setOfferInput} result={offerResult} />}
        {tab === "Settings" && <SettingsView settings={settings} setSettings={setSettings} />}
      </div>
      <BottomNav tab={tab} setTab={setTab} />
    </main>
  );
}

function Dashboard({ dashboard, setTab, setSelectedId }: { dashboard: { total: number; listed: number; sold: number; ready: number; crossList: number; value: number; recent: ClosetItem[] }; setTab: (tab: Tab) => void; setSelectedId: (id: string | null) => void }) {
  return (
    <section className="mt-5 space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Metric label="Closet Items" value={String(dashboard.total)} />
        <Metric label="Active/Listed" value={String(dashboard.listed)} />
        <Metric label="Sold" value={String(dashboard.sold)} />
        <Metric label="Inventory Value" value={currency(dashboard.value)} />
        <Metric label="Ready to List" value={String(dashboard.ready)} />
        <Metric label="Needs Cross-list" value={String(dashboard.crossList)} />
      </div>
      <Panel title="Recent Saved Items">
        {dashboard.recent.length === 0 ? <p className="text-sm text-slate-500">No saved items yet. Start with Scan.</p> : null}
        <div className="space-y-2">
          {dashboard.recent.map((item) => (
            <button key={item.id} onClick={() => { setSelectedId(item.id); setTab("Closet"); }} className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-left active:bg-slate-50">
              <p className="font-bold">{item.itemName}</p>
              <p className="text-sm text-slate-500">{item.sku || "No SKU"} ? {item.listingStatus} ? {currency(item.suggestedPrice)}</p>
            </button>
          ))}
        </div>
      </Panel>
    </section>
  );
}

function ScanView(props: {
  photoPreview: string;
  scanNote: string;
  sku: string;
  purchaseCost: number;
  analysis: AnalyzeResponse | null;
  scanLoading: boolean;
  scanError: string;
  setImage: (file: File | null) => void;
  setScanNote: (value: string) => void;
  setSku: (value: string) => void;
  setPurchaseCost: (value: number) => void;
  analyzeItem: () => void;
  clearScan: () => void;
  saveCurrentScan: () => void;
}) {
  return (
    <section className="mt-5 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <Panel title="Scan / Analyze">
        <label className="block rounded-3xl border-2 border-dashed border-slate-300 bg-field p-4 text-center active:bg-slate-100">
          <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" capture="environment" onChange={(event) => { props.setImage(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }} />
          {props.photoPreview ? <img src={props.photoPreview} alt="Selected item" className="max-h-80 w-full rounded-2xl object-cover" /> : <div className="py-8"><p className="text-lg font-black">Tap to take or upload photo</p><p className="mt-1 text-sm text-slate-500">Item, tag, logo, label, or garment.</p></div>}
        </label>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <TextInput label="SKU / Bin" value={props.sku} onChange={props.setSku} />
          <NumberInput label="Purchase Cost" value={props.purchaseCost} onChange={props.setPurchaseCost} />
        </div>
        <label className="mt-3 block">
          <span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Manual Notes</span>
          <textarea value={props.scanNote} onChange={(event) => props.setScanNote(event.target.value)} placeholder="Example: Columbia khaki outdoor shorts size 40, marks on back" className="mt-1 min-h-28 w-full rounded-2xl border-slate-300 bg-white p-3" />
        </label>
        {props.scanError ? <p className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">{props.scanError}</p> : null}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={props.analyzeItem} disabled={props.scanLoading} className="rounded-2xl bg-ink px-4 py-3 font-black text-white disabled:bg-slate-400">{props.scanLoading ? "Analyzing" : "Analyze Item"}</button>
          <button onClick={props.clearScan} className="rounded-2xl border border-slate-300 bg-white px-4 py-3 font-black">Clear Scan</button>
        </div>
      </Panel>
      <AnalysisCard analysis={props.analysis} saveCurrentScan={props.saveCurrentScan} />
    </section>
  );
}

function AnalysisCard({ analysis, saveCurrentScan }: { analysis: AnalyzeResponse | null; saveCurrentScan: () => void }) {
  if (!analysis) return <Panel title="Results"><p className="text-sm text-slate-500">AI identification, eBay research, recommendation, and listing copy will appear here.</p></Panel>;
  const recColor = analysis.recommendation.recommendation === "BUY" ? "bg-green-700" : analysis.recommendation.recommendation === "MAYBE" ? "bg-yellow-600" : "bg-red-700";
  return (
    <Panel title="Results">
      <div className={"rounded-3xl p-4 text-white " + recColor}>
        <p className="text-xs font-black uppercase tracking-[0.16em]">Recommendation</p>
        <p className="text-3xl font-black">{analysis.recommendation.recommendation}</p>
        <p className="mt-1 text-sm">Score {analysis.recommendation.score}/100 · Profit {currency(analysis.recommendation.estimatedProfit)} · ROI {percent(analysis.recommendation.roi)}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Metric label="Category" value={analysis.identification.itemCategory} />
        <Metric label="Brand" value={analysis.identification.brand} />
        <Metric label="Item Type" value={analysis.identification.itemType} />
        <Metric label="Size" value={analysis.identification.size} />
        <Metric label="Color" value={analysis.identification.color} />
        <Metric label="Material" value={analysis.identification.material} />
        <Metric label="Confidence" value={analysis.identification.confidence + "%"} />
      </div>
      <TextBlock title="Model / Line" text={analysis.identification.modelOrLine} />
      <TextBlock title="Visible Text" text={analysis.identification.visibleText} />
      <TextBlock title="Style Code / SKU" text={analysis.identification.styleCodeOrSku} />
      <TextBlock title="Condition" text={analysis.identification.conditionNotes} />
      <TextBlock title="Authenticity" text={analysis.identification.authenticityNotes} />
      <TextBlock title="Resale Notes" text={analysis.identification.resaleNotes} />
      <ul className="mt-4 space-y-2 rounded-2xl bg-field p-3 text-sm text-slate-700">
        {analysis.recommendation.reasons.map((reason) => <li key={reason}>- {reason}</li>)}
      </ul>
      <EbayMarketData research={analysis.ebayResearch} />
      <p className="mt-4 text-xs font-black uppercase tracking-[0.12em] text-slate-500">Suggested Search Terms</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {analysis.identification.suggestedSearchTerms.map((term) => <span key={term} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{term}</span>)}
      </div>
      <button onClick={saveCurrentScan} className="mt-4 w-full rounded-2xl bg-ink px-4 py-3 font-black text-white">Save to Closet</button>
    </Panel>
  );
}

function EbayMarketData({ research }: { research: AnalyzeResponse["ebayResearch"] }) {
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-black">eBay {research.label}</p>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold">{research.query}</span>
      </div>
      {research.error ? <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{research.error}</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Metric label="Active Listings" value={research.activeListingCount === null ? "Unavailable" : String(research.activeListingCount)} />
        <Metric label="Price Range" value={research.minimumActivePrice === null || research.maximumActivePrice === null ? "Unavailable" : currency(research.minimumActivePrice) + " - " + currency(research.maximumActivePrice)} />
        <Metric label="Average Active" value={research.averageActivePrice === null ? "Unavailable" : currency(research.averageActivePrice)} />
        <Metric label="Median Active" value={research.medianActivePrice === null ? "Unavailable" : currency(research.medianActivePrice)} />
      </div>
      <p className="mt-3 text-sm text-slate-600">{research.confidenceNote}</p>
      <p className="mt-2 text-sm font-bold text-amber-700">{research.soldDataNote}</p>
      {research.sampleListings.length ? (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Sample Active Comps</p>
          {research.sampleListings.map((comp) => (
            <a key={comp.itemUrl || comp.title} href={comp.itemUrl} target="_blank" rel="noreferrer" className="flex gap-3 rounded-xl border border-slate-200 p-2">
              {comp.imageUrl ? <img src={comp.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : null}
              <span className="min-w-0">
                <span className="block line-clamp-2 text-sm font-bold">{comp.title}</span>
                <span className="mt-1 block text-xs text-slate-500">{currency(comp.price)} · {comp.condition}</span>
              </span>
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ClosetView(props: { closet: ClosetItem[]; selectedItem: ClosetItem | null; setSelectedId: (id: string | null) => void; updateItem: (id: string, patch: Partial<ClosetItem>) => void; deleteItem: (id: string) => void; togglePlatform: (item: ClosetItem, platform: Platform) => void }) {
  return (
    <section className="mt-5 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
      <Panel title="Closet">
        <div className="space-y-2">
          {props.closet.map((item) => (
            <button key={item.id} onClick={() => props.setSelectedId(item.id)} className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-left active:bg-slate-50">
              <p className="font-bold">{item.itemName}</p>
              <p className="text-sm text-slate-500">{item.sku || "No SKU"} ? {item.listingStatus} ? {currency(item.suggestedPrice)}</p>
            </button>
          ))}
        </div>
      </Panel>
      {props.selectedItem ? <ItemEditor item={props.selectedItem} updateItem={props.updateItem} deleteItem={props.deleteItem} togglePlatform={props.togglePlatform} /> : <Panel title="Item Details"><p className="text-sm text-slate-500">Select an item to edit, list, copy descriptions, or delete.</p></Panel>}
    </section>
  );
}

function ItemEditor({ item, updateItem, deleteItem, togglePlatform }: { item: ClosetItem; updateItem: (id: string, patch: Partial<ClosetItem>) => void; deleteItem: (id: string) => void; togglePlatform: (item: ClosetItem, platform: Platform) => void }) {
  const copy = item.generatedListingCopy;
  return (
    <Panel title="Item Details">
      {item.photos[0] ? <img src={item.photos[0]} alt={item.itemName} className="mb-4 max-h-80 w-full rounded-2xl object-cover" /> : null}
      <TextInput label="Item Name" value={item.itemName} onChange={(value) => updateItem(item.id, { itemName: value })} />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <TextInput label="SKU" value={item.sku} onChange={(value) => updateItem(item.id, { sku: value })} />
        <NumberInput label="Suggested Price" value={item.suggestedPrice} onChange={(value) => updateItem(item.id, { suggestedPrice: value })} />
        <TextInput label="Brand" value={item.brand} onChange={(value) => updateItem(item.id, { brand: value })} />
        <TextInput label="Size" value={item.size} onChange={(value) => updateItem(item.id, { size: value })} />
      </div>
      <label className="mt-3 block"><span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Status</span><select value={item.listingStatus} onChange={(event) => updateItem(item.id, { listingStatus: event.target.value as ListingStatus })} className="mt-1 w-full rounded-2xl border-slate-300">{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
      <div className="mt-4"><p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Platforms Listed On</p><div className="mt-2 flex flex-wrap gap-2">{platforms.map((platform) => <button key={platform} onClick={() => togglePlatform(item, platform)} className={(item.platformsListedOn.includes(platform) ? platformColor(platform) : "bg-slate-100 text-slate-600") + " rounded-full px-3 py-2 text-xs font-black"}>{platform}</button>)}</div></div>
      <ListingCopies copy={copy} />
      <button onClick={() => deleteItem(item.id)} className="mt-5 w-full rounded-2xl bg-red-700 px-4 py-3 font-black text-white">Delete Item</button>
    </Panel>
  );
}

function ListingCopies({ copy }: { copy: ClosetItem["generatedListingCopy"] }) {
  const blocks = [
    ["eBay Title", copy.ebayTitle], ["eBay Description", copy.ebayDescription], ["Depop Description", copy.depopDescription], ["Mercari Title", copy.mercariTitle], ["Mercari Description", copy.mercariDescription], ["Poshmark Title", copy.poshmarkTitle], ["Poshmark Description", copy.poshmarkDescription], ["Vinted Title", copy.vintedTitle], ["Vinted Description", copy.vintedDescription]
  ];
  return <div className="mt-5 space-y-3">{blocks.map(([label, text]) => <CopyBlock key={label} label={label} text={text} />)}</div>;
}

function OfferView({ offerInput, setOfferInput, result }: { offerInput: OfferInput; setOfferInput: (input: OfferInput) => void; result: OfferResult }) {
  return (
    <section className="mt-5 grid gap-4 lg:grid-cols-2">
      <Panel title="Offer Assistant">
        <div className="grid grid-cols-2 gap-3">
          <NumberInput label="Offer Amount" value={offerInput.offerAmount} onChange={(value) => setOfferInput({ ...offerInput, offerAmount: value })} />
          <NumberInput label="Original Price" value={offerInput.originalListingPrice} onChange={(value) => setOfferInput({ ...offerInput, originalListingPrice: value })} />
          <NumberInput label="Item Cost" value={offerInput.itemCost} onChange={(value) => setOfferInput({ ...offerInput, itemCost: value })} />
          <NumberInput label="Days Listed" value={offerInput.daysListed} onChange={(value) => setOfferInput({ ...offerInput, daysListed: value })} />
          <NumberInput label="Watchers" value={offerInput.watcherCount} onChange={(value) => setOfferInput({ ...offerInput, watcherCount: value })} />
          <NumberInput label="Shipping" value={offerInput.expectedShipping} onChange={(value) => setOfferInput({ ...offerInput, expectedShipping: value })} />
        </div>
        <label className="mt-3 block"><span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">Platform</span><select value={offerInput.platform} onChange={(event) => setOfferInput({ ...offerInput, platform: event.target.value as Platform })} className="mt-1 w-full rounded-2xl border-slate-300">{platforms.map((platform) => <option key={platform}>{platform}</option>)}</select></label>
      </Panel>
      <Panel title="Offer Call">
        <div className="rounded-3xl bg-ink p-5 text-white"><p className="text-xs font-black uppercase tracking-[0.16em]">Decision</p><p className="text-4xl font-black">{result.decision}</p></div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Metric label="Counter" value={currency(result.suggestedCounterPrice)} />
          <Metric label="Fees" value={currency(result.estimatedFees)} />
          <Metric label="Net" value={currency(result.estimatedNet)} />
          <Metric label="Profit" value={currency(result.estimatedProfit)} />
        </div>
        <ul className="mt-4 space-y-2 text-sm text-slate-600">{result.reasons.map((reason) => <li key={reason}>- {reason}</li>)}</ul>
      </Panel>
    </section>
  );
}

function SettingsView({ settings, setSettings }: { settings: ScoutSettings; setSettings: (settings: ScoutSettings) => void }) {
  return (
    <section className="mt-5"><Panel title="Settings"><div className="grid grid-cols-2 gap-3">
      <NumberInput label="Default Cost" value={settings.defaultPurchaseCost} onChange={(value) => setSettings({ ...settings, defaultPurchaseCost: value })} />
      <NumberInput label="Target ROI" value={settings.targetRoi} onChange={(value) => setSettings({ ...settings, targetRoi: value })} />
      <NumberInput label="Min Profit" value={settings.minimumProfit} onChange={(value) => setSettings({ ...settings, minimumProfit: value })} />
      <NumberInput label="Shipping" value={settings.defaultShippingEstimate} onChange={(value) => setSettings({ ...settings, defaultShippingEstimate: value })} />
      <NumberInput label="eBay Fee %" value={settings.ebayFeePercent} onChange={(value) => setSettings({ ...settings, ebayFeePercent: value })} />
      <NumberInput label="Depop Fee %" value={settings.depopFeePercent} onChange={(value) => setSettings({ ...settings, depopFeePercent: value })} />
      <NumberInput label="Mercari Fee %" value={settings.mercariFeePercent} onChange={(value) => setSettings({ ...settings, mercariFeePercent: value })} />
      <NumberInput label="Poshmark Fee %" value={settings.poshmarkFeePercent} onChange={(value) => setSettings({ ...settings, poshmarkFeePercent: value })} />
      <NumberInput label="Vinted Fee %" value={settings.vintedFeePercent} onChange={(value) => setSettings({ ...settings, vintedFeePercent: value })} />
    </div><p className="mt-4 text-sm text-slate-500">Platform pricing multipliers are saved in localStorage and can later move to Supabase or Firebase.</p></Panel></section>
  );
}

function BottomNav({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  const tabs: Tab[] = ["Dashboard", "Scan", "Closet", "Offers", "Settings"];
  return <nav className="safe-bottom fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-2 pt-2 backdrop-blur"><div className="mx-auto grid max-w-2xl grid-cols-5 gap-1">{tabs.map((next) => <button key={next} onClick={() => setTab(next)} className={(tab === next ? "bg-ink text-white" : "text-slate-600") + " rounded-2xl px-2 py-3 text-xs font-black"}>{next}</button>)}</div></nav>;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-[2rem] bg-white p-4 shadow-soft sm:p-5"><h2 className="text-xl font-black">{title}</h2><div className="mt-4">{children}</div></section>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-field p-3"><p className="text-[0.68rem] font-black uppercase tracking-[0.12em] text-slate-500">{label}</p><p className="mt-1 break-words text-lg font-black">{value}</p></div>;
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return <div className="mt-4 rounded-2xl bg-field p-3"><p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{title}</p><p className="mt-1 text-sm leading-6 text-slate-700">{text}</p></div>;
}

function TextInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-2xl border-slate-300 bg-white" /></label>;
}

function NumberInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="block"><span className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{label}</span><input type="number" inputMode="decimal" value={value} onChange={(event) => onChange(normalizeNumber(event.target.value))} className="mt-1 w-full rounded-2xl border-slate-300 bg-white" /></label>;
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  return <div className="rounded-2xl border border-slate-200 p-3"><div className="flex items-center justify-between gap-3"><p className="font-black">{label}</p><button onClick={() => navigator.clipboard.writeText(text)} className="rounded-xl bg-ink px-3 py-2 text-xs font-black text-white">Copy</button></div><pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-field p-3 text-xs leading-5 text-slate-700">{text}</pre></div>;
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
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the image.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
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

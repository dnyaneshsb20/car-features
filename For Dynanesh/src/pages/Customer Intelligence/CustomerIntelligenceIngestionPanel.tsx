import React, { useState, useRef } from "react";
import {
  UploadCloud,
  Database,
  FileSpreadsheet,
  Loader2,
  AlertCircle,
  CheckCircle2
} from "lucide-react";
import { ingestFile } from "./vocApi";

interface IngestionPanelProps {
  onIngested: () => void; // called after a successful ingest so App can refresh the dashboard
  onClose: () => void;
}

export default function CustomerIntelligenceIngestionPanel({ onIngested, onClose }: IngestionPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (file: File | null) => {
    setError(null);
    setSuccessMsg(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "csv" && ext !== "xlsx" && ext !== "xls") {
      setError("Only .csv or .xlsx files are supported (same shape as main_data_updated.csv / reddit_reviews.xlsx).");
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files?.[0] ?? null);
  };

  const handleProcess = async () => {
    if (!selectedFile) {
      setError("Choose a .csv or .xlsx file first.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const result = await ingestFile(selectedFile);
      setSuccessMsg(`Ingested ${result.rows_ingested} rows from ${selectedFile.name}. Recomputing dashboard...`);
      onIngested();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to reach the ingestion backend.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="ingestion-core-panel" className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm space-y-6 animate-fade-in">
      <div className="flex justify-between items-center border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-blue-600" />
          <h3 className="font-bold text-slate-900 text-xs tracking-wider uppercase font-display">Data Ingestion</h3>
        </div>
        <button
          onClick={onClose}
          className="text-[10px] font-bold text-slate-400 hover:text-slate-600 tracking-wider uppercase"
        >
          Close
        </button>
      </div>

      <p className="text-xs text-slate-500 max-w-2xl">
        Upload a new export in the same shape as <code className="font-mono text-slate-700">main_data_updated.csv</code> or{" "}
        <code className="font-mono text-slate-700">reddit_reviews.xlsx</code>. Rows are appended to the real dataset
        (deduplicated by source URL + text) and every metric on this dashboard is recomputed directly from the data —
        nothing here is generated or guessed.
      </p>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className="border-2 border-dashed border-slate-300 rounded-lg p-10 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-blue-400 hover:bg-slate-50 transition-colors"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
        />
        {selectedFile ? (
          <>
            <FileSpreadsheet className="w-8 h-8 text-blue-600" />
            <p className="text-sm font-semibold text-slate-700">{selectedFile.name}</p>
            <p className="text-[11px] text-slate-400">{(selectedFile.size / 1024).toFixed(1)} KB - click to change</p>
          </>
        ) : (
          <>
            <UploadCloud className="w-8 h-8 text-slate-400" />
            <p className="text-sm font-semibold text-slate-600">Drop a .csv or .xlsx file here, or click to browse</p>
          </>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <button
          id="process-file-btn"
          onClick={handleProcess}
          disabled={isLoading || !selectedFile}
          className="flex items-center gap-1.5 px-4 py-2 rounded bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 shadow-sm"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Ingesting & recomputing...</span>
            </>
          ) : (
            <>
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Ingest File</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2 text-rose-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2 text-emerald-700 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}

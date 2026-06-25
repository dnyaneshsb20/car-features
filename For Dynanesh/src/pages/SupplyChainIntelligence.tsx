import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import SupplyChainPanel from "./Supply-Chain-Intelligence/SupplyChainPanel";
import { getDateRange } from "../utils/utils";

const POWERBI_URL =
  "https://app.powerbi.com/reportEmbed?reportId=8b0d58ee-f705-4522-91f5-58543818b7c0&appId=18e1fb18-c998-4429-906e-37a6c35d4856&autoAuth=true&ctid=a3fb180d-23c4-44c9-a241-c78109202bd3";

const SupplyChainIntelligence: React.FC = () => {
  const [searchParams] = useSearchParams();

  // ── Read URL params (same pattern as RiskIntelligence) ────────────────────
  const daysBackParam = parseInt(searchParams.get("daysBack") || "7");
  const dateFromParam = searchParams.get("dateFrom") || "";
  const dateToParam = searchParams.get("dateTo") || "";
  const isCustom = searchParams.get("period") === "custom";

  const [apiDateFrom, setApiDateFrom] = useState<string>("");
  const [apiDateTo, setApiDateTo] = useState<string>("");

  // ── Calculate date range whenever URL params change ───────────────────────
  useEffect(() => {
    if (isCustom && dateFromParam && dateToParam) {
      setApiDateFrom(dateFromParam);
      setApiDateTo(dateToParam);
    } else {
      const range = getDateRange(daysBackParam);
      setApiDateFrom(range.start);
      setApiDateTo(range.end);
    }
  }, [daysBackParam, dateFromParam, dateToParam, isCustom]);

  // ── Wait until dates are ready ────────────────────────────────────────────
  if (!apiDateFrom || !apiDateTo) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-row gap-0 overflow-hidden">
      {/* ── Left: News Feed ── */}
      <div className="w-1/2 min-w-0 overflow-y-auto border-r border-gray-200">
        <SupplyChainPanel dateFrom={apiDateFrom} dateTo={apiDateTo} />
      </div>

      {/* ── Right: Power BI Dashboard ── */}
      <div className="w-1/2 min-w-0 flex flex-col bg-white">
        <iframe
          src={POWERBI_URL}
          title="Supply Chain Power BI Dashboard"
          className="flex-1 w-full border-0"
          allowFullScreen={true}
        />
      </div>
    </div>
  );
};

export default SupplyChainIntelligence;
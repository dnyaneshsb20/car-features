import React, { useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  FileText,
  Lightbulb,
  HelpCircle,
  ExternalLink,
  Sparkles,
  Shield,
  ThumbsUp,
  ThumbsDown,
  Info
} from "lucide-react";

import tataLogo from "../../assets/logos/tata.svg";
import toyotaLogo from "../../assets/logos/toyota.svg";
import hyundaiLogo from "../../assets/logos/hyundai.svg";
import suzukiLogo from "../../assets/logos/suzuki.svg";
import hondaLogo from "../../assets/logos/honda.svg";
import kiaLogo from "../../assets/logos/kia.svg";
import mahindraLogo from "../../assets/logos/mahindra.svg";
import skodaLogo from "../../assets/logos/skoda.svg";
import volkswagenLogo from "../../assets/logos/volkswagen.svg";
import renaultLogo from "../../assets/logos/renault.svg";
import nissanLogo from "../../assets/logos/nissan.svg";
import fordLogo from "../../assets/logos/ford.svg";
import mgLogo from "../../assets/logos/mg.svg";
import { CustomerPersona, type MavenmagnetDashboardData } from "../../types/customerIntelligence";
import NewsInsights from "./News Insights/NewsInsights";
import ImportantUpdates from "./ImportantUpdates";

interface ViewsProps {
  currentView: string;
  data: MavenmagnetDashboardData;
  spiroType: "risk" | "opportunity";
}

export default function CustomerIntelligenceViews({ currentView, data, spiroType}: ViewsProps) {
  const [selectedCategoryDriver, setSelectedCategoryDriver] = useState<string | null>(null);
  const [selectedSubCategoryDriver, setSelectedSubCategoryDriver] = useState<string | null>(null);
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const [hoveredAuraWord, setHoveredAuraWord] = useState<any | null>(null);
  const [activePersona, setActivePersona] = useState<string>("All Personas");
  const [activeTemporalBucket, setActiveTemporalBucket] = useState<"All" | "Pre" | "Post">("All");
  const [expandedFrameworkL1, setExpandedFrameworkL1] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState<Record<string, boolean>>({});

  if (currentView === "news-insights") {
    return <NewsInsights spiroType={spiroType} />;
  }

  if (currentView === "important-updates") {
    return <ImportantUpdates />;
  }

  // Render Study Setup view
  if (currentView === "study-setup") {
    const setup = data.mavenmagnet_dashboard_mapping;
    return (
      <div id="view-study-setup" className="space-y-6 animate-fade-in">
        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm border-l-4 border-l-blue-600">
            <span className="text-[9px] font-bold tracking-widest text-slate-500 uppercase font-display">Geography</span>
            <p className="text-lg font-bold text-slate-900 mt-1">{setup.geography}</p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm border-l-4 border-l-emerald-500">
            <span className="text-[9px] font-bold tracking-widest text-slate-500 uppercase font-display">Category Analyzed</span>
            <p className="text-lg font-bold text-slate-900 mt-1">{setup.category}</p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm border-l-4 border-l-orange-500">
            <span className="text-[9px] font-bold tracking-widest text-slate-500 uppercase font-display">Total Conversations Analyzed</span>
            <p className="text-lg font-extrabold text-slate-900 mt-1 font-mono">{setup.postsAggregated}</p>
          </div>
        </div>

        {/* Data Distribution ring charts */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm md:col-span-2">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display mb-6">Distribution of Analysed Data</h3>

            <div className="flex flex-col md:flex-row items-center justify-around gap-8 py-4">
              {/* Concentric rings represented via styled circular layers */}
              <div className="relative w-48 h-48 flex items-center justify-center">
                {/* Outermost ring: Forums */}
                <div className="absolute inset-0 rounded-full border-8 border-slate-100 border-t-slate-800 border-r-slate-800 rotate-45"></div>
                {/* Second ring: YouTube */}
                <div className="absolute inset-3 rounded-full border-8 border-slate-100 border-t-red-600 border-l-red-600 -rotate-12"></div>
                {/* Third ring: Reddit */}
                <div className="absolute inset-6 rounded-full border-8 border-slate-100 border-t-orange-500 border-b-orange-500 rotate-90"></div>
                {/* Innermost ring: Google Reviews */}
                <div className="absolute inset-9 rounded-full border-8 border-slate-100 border-t-blue-500 border-r-blue-300"></div>

                <div className="text-center z-10">
                  <span className="text-2xl font-bold text-slate-800 font-mono">{setup.postsAggregated}</span>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">Posts</p>
                </div>
              </div>

              {/* Legends with data indicators */}
              <div className="space-y-3.5 w-full max-w-xs">
                {setup.platformDistribution.map((p, idx) => {
                  const colors = ["bg-slate-800", "bg-red-600", "bg-orange-500", "bg-blue-500"];
                  const color = colors[idx % colors.length];
                  return (
                    <div key={p.platform} className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-3 h-3 rounded-full ${color}`} />
                        <span className="text-xs font-semibold text-slate-700">{p.platform}</span>
                      </div>
                      <span className="text-xs font-bold font-mono text-slate-900 bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                        {p.percentage}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display mb-3">Data Cleansing Core</h3>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Our platform uses robust filter logic to ingest feedback pertaining to the Premium Hatchback segment, systematically purging spam, promotions, dealer bots, duplication, and unrelated queries.
              </p>
            </div>
            <div className="space-y-3 bg-slate-50 p-4 rounded border border-slate-150">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Ingested Raw Posts:</span>
                <span className="font-mono font-bold">{setup.dataCleansing.ingestedRaw.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Bot/Spam/Noise Purged:</span>
                <span className="font-mono text-red-500 font-bold">
                  -{setup.dataCleansing.noisePurged.toLocaleString()} ({setup.dataCleansing.purgedPercent}%)
                </span>
              </div>
              <div className="flex justify-between text-xs border-t border-slate-200 pt-2 font-bold text-slate-800">
                <span>Refined Study Corpus:</span>
                <span className="font-mono">{setup.dataCleansing.refinedCorpus.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Customer Voice (VOC) Intelligence Architecture */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display">
                Customer Voice (VOC) Intelligence Architecture
              </h3>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-semibold">
              <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-100">Data Sources (Inputs)</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="px-2.5 py-1 rounded-md bg-slate-50 text-slate-700 border border-slate-200">AI / NLP Model</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 border border-purple-100">Customer &amp; Competitive Intel</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100">Product Planning Output</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Multi-source inputs */}
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-widest">
                  Multi-Source Inputs (100K+ Records)
                </h4>
              </div>

              <div className="space-y-2.5">
                {[
                  { title: "Warranty & Service Quality Logs", tag: "Failures", question: "What customers Suffer?" },
                  { title: "iRA Telematics & Connected Car", tag: "Usage Patterns", question: "What customers Do?" },
                  { title: "Lost Booking & Rejection Surveys", tag: "Lost Customers", question: "What customers Reject?" },
                  { title: "Creators, Media & Social Verbatims", tag: "Social Sentiment", question: "What customers Say?", sub: "MotorBeam, Faisal Khan, Gagan Choudhary, MotorOctane, Autocar India, Team-BHP, CarWale +" },
                  { title: "Jato & VAHAN Registration Datasets", tag: "Competition", question: "What customers Buy?" },
                  { title: "Media Benchmark & Offline Reports", tag: "ARS / Industry", question: "What reports Say?" },
                ].map((item) => (
                  <div key={item.title} className="p-2.5 rounded-lg border border-slate-150 bg-slate-50">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-900 leading-snug">{item.title}</span>
                      <span className="text-[9px] font-medium text-slate-400 whitespace-nowrap pt-0.5">{item.tag}</span>
                    </div>
                    {item.sub && (
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">{item.sub}</p>
                    )}
                    <p className="text-[10px] italic text-slate-400 mt-1">"{item.question}"</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Core engine */}
            <div className="p-6 bg-slate-900 lg:bg-slate-900 flex flex-col">
              <span className="self-start text-[9px] font-bold uppercase tracking-widest text-emerald-400 bg-emerald-400/10 border border-emerald-400/30 px-2 py-0.5 rounded mb-4">
                Core Engine
              </span>
              <h4 className="text-base font-bold text-white mb-1.5">VOC Intelligence AI Model</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed mb-6">
                Deep NLP Classification, Aspect-Based Sentiment Analysis &amp; Intent Triangulation
              </p>

              <div className="space-y-3 mb-8">
                {[
                  "Entity & Keyword Extraction",
                  "Sentiment & Driver Scoring",
                  "Source & Author Attribution",
                  "Cross-Shopping Interlinkages",
                ].map((line) => (
                  <div key={line} className="flex items-center gap-2 pb-3 border-b border-slate-700/60 last:border-b-0">
                    <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-xs text-slate-200">{line}</span>
                  </div>
                ))}
              </div>

              <div className="mt-auto flex items-center gap-2 text-[10px] text-slate-500">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Status: Active Stream</span>
                <span>•</span>
                <span>100% Traceable</span>
              </div>
            </div>

            {/* Outputs */}
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-widest">
                  Outputs (Product Planning Strategic Intelligence)
                </h4>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md whitespace-nowrap">
                  6 Key Answers
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    icon: HelpCircle,
                    color: "text-blue-600",
                    title: "Who is my Customer?",
                    body: "Customer Profiling / Digital Twin - Age, Income, Urban/Rural, Profession, Daily usage.",
                  },
                  {
                    icon: Lightbulb,
                    color: "text-purple-600",
                    title: "What Customers Want?",
                    body: "Top Desired Features - Variant/Trim Price Sensitivity, Trend Rising/Falling, Regional nuances.",
                  },
                  {
                    icon: ThumbsUp,
                    color: "text-emerald-600",
                    title: "Why We Win?",
                    body: "Top Purchase Drivers - 5-Star Safety, Muscular Stance, Ride Comfort & VFM Value.",
                  },
                  {
                    icon: ThumbsDown,
                    color: "text-red-500",
                    title: "Why We Lose?",
                    body: "Lost Booking Reasons - Dealer Waiting Times, Feature Gaps & Nexon Base Price Overlap.",
                  },
                  {
                    icon: Info,
                    color: "text-orange-500",
                    title: "What Is Breaking?",
                    body: "Warranty Failures - IPTV, Service Workshop Response & Regional Heatmap Issues.",
                  },
                  {
                    icon: FileText,
                    color: "text-purple-600",
                    title: "Competitor Gaps?",
                    body: "Feature Gap, Price Gap, Engine Refinement & Brand Perception vs Exter & Fronx.",
                  },
                ].map((out) => (
                  <div key={out.title} className="p-3 rounded-lg border border-slate-150 bg-slate-50">
                    <div className="flex items-center gap-1.5 mb-1">
                      <out.icon className={`w-3.5 h-3.5 ${out.color}`} />
                      <span className="text-xs font-bold text-slate-800">{out.title}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-snug">{out.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render Insights Mining Framework Tree view - built live from data.five_level_drilldown,
  // which aggregate.py derives directly from the aspect_breakdown column in voc.db.
  if (currentView === "framework") {
    return (
      <div id="view-framework" className="space-y-6 animate-fade-in">
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest font-display">Taxonomy Mining Framework</h3>
              <p className="text-xs text-slate-500 mt-1">Classification model used to drill-down customer unstructured text into strict structural layers, derived live from `aspect_breakdown` in the dataset</p>
            </div>
            <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1 rounded-full border border-slate-200">
              5-Level Classification
            </span>
          </div>

          {data.five_level_drilldown.length === 0 ? (
            <div className="text-xs text-slate-400 italic py-8 text-center">
              No aspect taxonomy could be derived from the current dataset/filter.
            </div>
          ) : (
            <div className="space-y-3">
              {/* L1 categories, ranked by mention volume (largest first) - real counts from aspect_breakdown */}
              {data.five_level_drilldown.map((cat, idx) => {
                const shades = ["bg-slate-900", "bg-slate-800", "bg-slate-700", "bg-slate-600", "bg-slate-500"];
                const shade = shades[idx % shades.length];
                const isExpanded = expandedFrameworkL1 === cat.name;

                return (
                  <div key={cat.name} className="border border-slate-200 rounded-lg bg-slate-50/50 overflow-hidden">
                    <div
                      onClick={() => setExpandedFrameworkL1(isExpanded ? null : cat.name)}
                      className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center p-4 cursor-pointer hover:bg-slate-100/40 transition-colors"
                    >
                      <div className={`${shade} text-white font-semibold text-xs px-3 py-2 rounded uppercase tracking-wider text-center flex items-center justify-center gap-1.5`}>
                        {isExpanded ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                        <span className="truncate">{cat.name}</span>
                      </div>
                      <div className="col-span-3 flex flex-wrap gap-2">
                        {/* L2 sub-categories, e.g. "Engine", "Suspension" under an L1 like "Performance" */}
                        {cat.subCategories.slice(0, 6).map((sub) => (
                          <div key={sub.name} className="bg-white px-2.5 py-1.5 rounded border border-slate-200 text-xs text-slate-700 font-medium">
                            {sub.name}
                          </div>
                        ))}
                        {cat.subCategories.length > 6 && (
                          <div className="px-2.5 py-1.5 text-xs text-slate-400 italic">
                            +{cat.subCategories.length - 6} more
                          </div>
                        )}
                      </div>
                      <div className="text-xs text-right font-mono text-slate-500">
                        {cat.volume.toLocaleString()} mentions
                      </div>
                    </div>

                    {/* Expanded: L2 -> L3 breakdown for this L1, straight from the taxonomy the ETL derived per-review */}
                    {isExpanded && (
                      <div className="border-t border-slate-200 bg-white p-4 space-y-3">
                        {cat.subCategories.map((sub) => (
                          <div key={sub.name} className="flex flex-col md:flex-row md:items-center gap-2">
                            <div className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded text-[11px] font-semibold uppercase tracking-wide shrink-0 md:w-48">
                              {sub.name}
                            </div>
                            <div className="flex flex-wrap gap-1.5 items-center">
                              {sub.components.map((comp, cIdx) => (
                                <React.Fragment key={comp.name}>
                                  {cIdx > 0 && <span className="text-slate-300">→</span>}
                                  <span className="bg-slate-50 px-2 py-1 rounded border border-slate-150 text-[11px] text-slate-600 font-medium">
                                    {comp.name}
                                  </span>
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Helper for rendering stacked horizontal sentiment bars
  const renderSentimentBar = (split: { positive: number; neutral: number; mixed: number; negative: number }, height = "h-4.5") => {
    const total = split.positive + split.neutral + split.mixed + split.negative;
    const posPercent = total > 0 ? (split.positive / total) * 100 : 0;
    const neuPercent = total > 0 ? ((split.neutral + split.mixed) / total) * 100 : 0;
    const negPercent = total > 0 ? (split.negative / total) * 100 : 0;

    return (
      <div className={`w-full ${height} rounded-full flex overflow-hidden bg-slate-100 font-mono text-[9px] text-white font-bold`}>
        {posPercent > 0 && (
          <div
            style={{ width: `${posPercent}%` }}
            className="bg-emerald-500 flex items-center justify-center transition-all duration-300"
            title={`Positive: ${split.positive}%`}
          >
            {posPercent > 12 && `${Math.round(posPercent)}%`}
          </div>
        )}
        {neuPercent > 0 && (
          <div
            style={{ width: `${neuPercent}%` }}
            className="bg-slate-400 flex items-center justify-center transition-all duration-300"
            title={`Neutral/Mixed: ${split.neutral + split.mixed}%`}
          >
            {neuPercent > 12 && `${Math.round(neuPercent)}%`}
          </div>
        )}
        {negPercent > 0 && (
          <div
            style={{ width: `${negPercent}%` }}
            className="bg-rose-500 flex items-center justify-center transition-all duration-300"
            title={`Negative: ${split.negative}%`}
          >
            {negPercent > 12 && `${Math.round(negPercent)}%`}
          </div>
        )}
      </div>
    );
  };

  // Render Category Brand Drivers (5-Level Taxonomy Drilldown)
  if (currentView === "category-drivers") {
    return (
      <div id="view-category-drivers" className="space-y-6 animate-fade-in">
        {/* Filters */}
        <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-wrap gap-4 items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-display">Filter Persona:</span>
            <select
              id="filter-persona-select"
              value={activePersona}
              onChange={(e) => setActivePersona(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:border-slate-400"
            >
              <option>All Personas</option>
              <option>{CustomerPersona.VERIFIED_OWNER}</option>
              <option>{CustomerPersona.PRODUCT_EVALUATOR}</option>
              <option>{CustomerPersona.COMPETITOR_OWNER}</option>
              <option>{CustomerPersona.GENERAL_ENTHUSIAST}</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-display">Temporal Filter:</span>
            <div className="flex rounded border border-slate-200 p-0.5 bg-slate-50">
              <button
                onClick={() => setActiveTemporalBucket("All")}
                className={`px-3 py-1 rounded text-xs font-semibold transition-all ${activeTemporalBucket === "All" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                All Data
              </button>
              <button
                onClick={() => setActiveTemporalBucket("Pre")}
                className={`px-3 py-1 rounded text-xs font-semibold transition-all ${activeTemporalBucket === "Pre" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                Pre-May 2025
              </button>
              <button
                onClick={() => setActiveTemporalBucket("Post")}
                className={`px-3 py-1 rounded text-xs font-semibold transition-all ${activeTemporalBucket === "Post" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                Post-May 2025
              </button>
            </div>
          </div>
        </div>

        {/* Categories List */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 grid grid-cols-12 gap-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest font-display">
            <div className="col-span-3">Category Driver</div>
            <div className="col-span-5 text-center">Sentiment Split (Pos | Neu | Neg)</div>
            <div className="col-span-4 text-right">Associated Attributes</div>
          </div>

          <div className="divide-y divide-slate-150">
            {data.five_level_drilldown.map((cat) => {
              const isSelected = selectedCategoryDriver === cat.name;

              // Scale the values based on filter simulation to represent live interaction
              let displaySplit = { ...cat.sentimentSplit };
              if (activePersona === CustomerPersona.VERIFIED_OWNER) {
                displaySplit.positive = Math.min(100, displaySplit.positive + 10);
                displaySplit.negative = Math.max(0, displaySplit.negative - 5);
              } else if (activePersona === CustomerPersona.COMPETITOR_OWNER) {
                displaySplit.positive = Math.max(0, displaySplit.positive - 15);
                displaySplit.negative = Math.min(100, displaySplit.negative + 12);
              }

              return (
                <div key={cat.name} className="flex flex-col">
                  {/* Category Header Row */}
                  <div
                    onClick={() => setSelectedCategoryDriver(isSelected ? null : cat.name)}
                    className="px-5 py-4 grid grid-cols-12 gap-4 items-center hover:bg-slate-50/50 cursor-pointer transition-colors"
                  >
                    <div className="col-span-3 flex items-center gap-2">
                      {isSelected ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="font-semibold text-slate-800 text-sm">{cat.name}</span>
                    </div>
                    <div className="col-span-5">
                      {renderSentimentBar(displaySplit)}
                    </div>
                    <div className="col-span-4 text-right flex flex-wrap justify-end gap-1.5">
                      {cat.attributes.map(attr => (
                        <span key={attr} className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-150">
                          {attr}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Level 2 Sub-Categories Drilldown */}
                  {isSelected && (
                    <div className="bg-slate-50/50 border-t border-b border-slate-150 p-4 pl-9 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Level 2: Sub-Categories</div>
                      {cat.subCategories.map((sub) => {
                        const isSubSelected = selectedSubCategoryDriver === sub.name;
                        return (
                          <div key={sub.name} className="bg-white border border-slate-200 rounded-lg p-3 shadow-xs space-y-3">
                            <div
                              onClick={() => setSelectedSubCategoryDriver(isSubSelected ? null : sub.name)}
                              className="flex items-center justify-between cursor-pointer hover:bg-slate-50/30 p-1 rounded"
                            >
                              <div className="flex items-center gap-2">
                                {isSubSelected ? <ChevronDown className="w-3.5 h-3.5 text-slate-500" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-500" />}
                                <span className="font-semibold text-slate-700 text-xs">{sub.name}</span>
                              </div>
                              <div className="w-64">
                                {renderSentimentBar(sub.sentimentSplit, "h-3")}
                              </div>
                            </div>

                            {/* Level 3 Components Drilldown */}
                            {isSubSelected && (
                              <div className="pl-6 border-l border-slate-200 mt-2 space-y-3">
                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Level 3: Components & Features</div>
                                {sub.components.map((comp) => {
                                  const isCompSelected = selectedComponent === comp.name;
                                  return (
                                    <div key={comp.name} className="space-y-3 bg-slate-50/30 p-2.5 rounded border border-slate-100">
                                      <div
                                        onClick={() => setSelectedComponent(isCompSelected ? null : comp.name)}
                                        className="flex items-center justify-between cursor-pointer"
                                      >
                                        <span className="font-semibold text-slate-600 text-xs">{comp.name}</span>
                                        <div className="w-48">
                                          {renderSentimentBar(comp.sentimentSplit, "h-2.5")}
                                        </div>
                                      </div>

                                      {/* Level 4 & 5 Drivers and Verbatims (PROVENANCE VERIFICATION) */}
                                      {isCompSelected && (
                                        <div className="mt-3 pl-4 border-l border-slate-300 space-y-4">
                                          {comp.drivers.map((driver, dIdx) => (
                                            <div key={dIdx} className="space-y-3">
                                              <div className="bg-white p-3 rounded border border-slate-150 shadow-2xs space-y-2">
                                                <div className="flex gap-2 text-xs">
                                                  <span className="font-bold text-rose-500">L4 Root Problem:</span>
                                                  <span className="text-slate-700 font-medium">{driver.level4}</span>
                                                </div>
                                                <div className="flex gap-2 text-xs">
                                                  <span className="font-bold text-emerald-600">L5 Impact:</span>
                                                  <span className="text-slate-600 italic">{driver.level5}</span>
                                                </div>
                                                <div className="pt-2">
                                                  {renderSentimentBar(driver.sentimentSplit, "h-2")}
                                                </div>
                                              </div>

                                              {/* Verification Box containing the exact verbatims with metadata */}
                                              <div className="space-y-2.5">
                                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                                  <FileText className="w-3 h-3 text-slate-400" /> Verifiable Customer Verbatims (Top {driver.verbatims.length})
                                                </div>

                                                <div className="grid gap-2">
                                                  {driver.verbatims.map((v) => (
                                                    <div key={v.id} className="p-3 bg-white rounded-lg border border-slate-150 flex flex-col gap-2 shadow-2xs relative">
                                                      <span className={`absolute top-3 right-3 w-1.5 h-1.5 rounded-full ${v.sentiment === "positive" ? "bg-emerald-500" : v.sentiment === "negative" ? "bg-rose-500" : "bg-slate-400"
                                                        }`} />
                                                      <p className="text-xs text-slate-700 font-normal leading-relaxed pr-6">"{v.text}"</p>

                                                      {/* Core Metadata provenance block */}
                                                      <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400 border-t border-slate-100 pt-1.5 mt-1 font-mono">
                                                        <div className="flex items-center gap-2">
                                                          <span className="font-semibold text-slate-500">Platform: {v.metadata.source_platform}</span>
                                                          <span className="text-slate-300">|</span>
                                                          <span>Posted: {v.metadata.timestamp}</span>
                                                        </div>
                                                        <div>
                                                          {v.metadata.exact_url ? (
                                                            <a
                                                              href={v.metadata.exact_url}
                                                              target="_blank"
                                                              rel="noreferrer"
                                                              className="flex items-center gap-0.5 text-indigo-500 hover:text-indigo-700 underline"
                                                            >
                                                              Verify URL <ExternalLink className="w-2.5 h-2.5" />
                                                            </a>
                                                          ) : (
                                                            <span className="italic text-slate-300">
                                                              [Exception: {v.metadata.accessibility_exception_reason || "restricted_source"}]
                                                            </span>
                                                          )}
                                                        </div>
                                                      </div>
                                                    </div>
                                                  ))}
                                                </div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Render Driver monthly progressions
  if (currentView === "category-progression") {
    const { months, drivers: driversList } = data.category_progression;

    return (
      <div id="view-category-progression" className="space-y-6 animate-fade-in">
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display mb-6">
            Category Brand Drivers Progression
          </h3>

          {driversList.length === 0 ? (
            <div className="text-xs text-slate-400 italic py-8 text-center">
              Not enough dated reviews to build a monthly trend for this selection.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {driversList.map((drv) => (
                <div
                  key={drv.name}
                  className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-semibold text-slate-800 text-xs">
                      {drv.name}
                    </span>

                    <span className="text-[10px] text-slate-400">
                      Monthly Progression
                    </span>
                  </div>

                  {/* Micro Bar Chart */}
                  <div className="h-32 flex items-end justify-between px-2 pt-2 gap-4">
                    {months.map((mon, idx) => {
                      // Percentages
                      const posHeight = drv.positive[idx] ?? 0;
                      const negHeight = drv.negative[idx] ?? 0;
                      const neutralHeight = drv.neutral[idx] ?? 0;

                      // Counts
                      const posCount = drv.positive_count[idx] ?? 0;
                      const negCount = drv.negative_count[idx] ?? 0;
                      const neutralCount = drv.neutral_count[idx] ?? 0;
                      const totalCount = drv.total_count[idx] ?? 0;

                      // Total percentage used to normalize the stacked bar
                      const sentimentTotal =
                        posHeight + negHeight + neutralHeight;

                      const posPercent =
                        sentimentTotal > 0
                          ? (posHeight / sentimentTotal) * 100
                          : 0;

                      const negPercent =
                        sentimentTotal > 0
                          ? (negHeight / sentimentTotal) * 100
                          : 0;

                      const neutralPercent =
                        sentimentTotal > 0
                          ? (neutralHeight / sentimentTotal) * 100
                          : 0;

                      return (
                        <div
                          key={`${drv.name}-${mon}`}
                          className="flex-1 flex flex-col items-center h-full justify-end group relative"
                        >
                          {/* Tooltip */}
                          <div className="hidden group-hover:block absolute bottom-12 bg-slate-900 text-white text-[9px] p-2 rounded shadow-md z-20 font-mono whitespace-nowrap">
                            <div className="font-semibold text-slate-300 mb-1">
                              {drv.name} · {mon}
                            </div>

                            <div className="text-emerald-400">
                              Pos: {posHeight}% ({posCount})
                            </div>

                            <div className="text-amber-400">
                              Neutral: {neutralHeight}% ({neutralCount})
                            </div>

                            <div className="text-rose-400">
                              Neg: {negHeight}% ({negCount})
                            </div>

                            <div className="border-t border-slate-700 mt-1.5 pt-1.5 text-slate-300">
                              Total Reviews: {totalCount}
                            </div>
                          </div>

                          {/* Stacked Bar */}
                          <div className="w-4 rounded flex flex-col overflow-hidden h-24 bg-slate-100 border border-slate-200">
                            {/* Positive - Green */}
                            <div
                              style={{
                                height: `${posPercent}%`,
                              }}
                              className="bg-emerald-500 transition-all duration-300"
                            />

                            {/* Neutral - Yellow */}
                            <div
                              style={{
                                height: `${neutralPercent}%`,
                              }}
                              className="bg-amber-400 transition-all duration-300"
                            />

                            {/* Negative - Red */}
                            <div
                              style={{
                                height: `${negPercent}%`,
                              }}
                              className="bg-rose-500 transition-all duration-300"
                            />
                          </div>

                          {/* Month */}
                          <span className="text-[9px] font-bold text-slate-500 mt-1.5 font-mono">
                            {mon}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div className="flex items-center justify-center gap-4 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                      <span className="text-[9px] text-slate-500 font-medium">
                        Positive
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-sm bg-amber-400" />
                      <span className="text-[9px] text-slate-500 font-medium">
                        Neutral
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-sm bg-rose-500" />
                      <span className="text-[9px] text-slate-500 font-medium">
                        Negative
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }


  // Render Brand Health Overview (Competitor Benchmarking)
  if (currentView === "health-overview") {
    const benchmarks = data.competitor_benchmarks || [];
    return (
      <div id="view-health-overview" className="space-y-6 animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Sentiment Splits comparison */}
          <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm md:col-span-2 space-y-6">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display">Segment Sentiment Split Comparison</h3>

            <div className="space-y-4">
              {benchmarks.map((b) => (
                <div key={b.brandName} className="grid grid-cols-12 gap-4 items-center">
                  <span className="col-span-3 font-semibold text-slate-700 text-xs">{b.brandName}</span>
                  <div className="col-span-9">
                    {renderSentimentBar(b.sentimentSplit, "h-5")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Consumer Engagement Index */}
          <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display mb-4">Consumer Engagement Index</h3>

            <div className="space-y-4">
              {benchmarks.map((b) => (
                <div key={b.brandName} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-600">{b.brandName}</span>
                    <span className="font-bold font-mono text-slate-800">{b.engagementIndex.toFixed(2)}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${b.engagementIndex * 100}%` }}
                      className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[10px] text-slate-400 italic mt-4">
              *The Consumer Engagement Index (CEI) is each model's share of the total review corpus (reviews for that model ÷ reviews across all benchmarked models), naturally scaled 0-1.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Render 2D Brand Imagery Mapping
  if (currentView === "imagery-map") {
    const points = data.brand_imagery_mapping || [];

    const brands = Array.from(
      new Set(points.map((p) => p.brandName))
    );

    // Rank drivers by total signal
    const driverWeight = new Map<string, number>();

    points.forEach((p) => {
      driverWeight.set(
        p.driverName,
        (driverWeight.get(p.driverName) || 0) +
        Math.abs(p.score)
      );
    });

    const drivers = Array.from(driverWeight.keys()).sort(
      (a, b) =>
        (driverWeight.get(b) as number) -
        (driverWeight.get(a) as number)
    );

    const PALETTE = [
      "bg-indigo-600",
      "bg-emerald-500",
      "bg-amber-500",
      "bg-red-500",
      "bg-sky-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-lime-600",
    ];

    const colorFor = (brand: string) =>
      PALETTE[
      brands.indexOf(brand) % PALETTE.length
      ];

    const badgeFor = (brand: string) =>
      brand.trim().charAt(0).toUpperCase();

    const BRAND_LOGO: [string, string][] = [
      ["tata", tataLogo],
      ["hyundai", hyundaiLogo],
      ["maruti", suzukiLogo],
      ["suzuki", suzukiLogo],
      ["toyota", toyotaLogo],
      ["honda", hondaLogo],
      ["kia", kiaLogo],
      ["mahindra", mahindraLogo],
      ["skoda", skodaLogo],
      ["volkswagen", volkswagenLogo],
      ["renault", renaultLogo],
      ["nissan", nissanLogo],
      ["ford", fordLogo],
      ["mg", mgLogo],
    ];

    const logoUrlFor = (brand: string) => {
      const key = brand.trim().toLowerCase();
      const match = BRAND_LOGO.find(([needle]) => key.includes(needle));
      return match ? match[1] : null;
    };

    const BrandMark = ({
      brand,
      className,
    }: {
      brand: string;
      className: string;
    }) => {
      const url = logoUrlFor(brand);

      if (url && !logoFailed[brand]) {
        return (
          <div
            className={`${className} rounded-full border border-white bg-white shadow-sm flex items-center justify-center overflow-hidden`}
          >
            <img
              src={url}
              alt={brand}
              className="w-[88%] h-[88%] object-contain"
              onError={() =>
                setLogoFailed((prev) => ({ ...prev, [brand]: true }))
              }
            />
          </div>
        );
      }

      return (
        <div
          className={`${className} rounded-full ${colorFor(
            brand
          )} border border-white text-white font-bold flex items-center justify-center shadow-sm`}
        >
          {badgeFor(brand)}
        </div>
      );
    };

    const getScoreForPoint = (brand: string, driver: string) => {
      const p = points.find(
        (pt) =>
          pt.brandName === brand &&
          pt.driverName === driver
      );

      return p ? p.score : 0;
    };

    /**
     * IMPORTANT:
     * Score is already on a -3 to +3 scale.
     *
     * -3 = 0%
     *  0 = 50%
     * +3 = 100%
     */
    const getLeftPercent = (score: number) => {
      const clamped = Math.max(-3, Math.min(3, score));
      return ((clamped + 3) / 6) * 100;
    };

    /**
     * Prevent visually overlapping logos.
     *
     * Brands whose scores are very close together are kept at the
     * same X coordinate but distributed vertically around the center.
     *
     * Example:
     * Tata Altroz 0.92
     * Hyundai i20 0.91
     *
     * Both remain at ~65.2% on the axis, but are vertically offset.
     */
    const getBrandOffsets = (driver: string) => {
      const threshold = 0.12;

      const sorted = brands
        .map((brand) => ({
          brand,
          score: getScoreForPoint(brand, driver),
        }))
        .sort((a, b) => a.score - b.score);

      const offsets: Record<string, number> = {};

      sorted.forEach((item, index) => {
        let groupStart = index;

        while (
          groupStart > 0 &&
          Math.abs(
            sorted[groupStart].score -
            sorted[groupStart - 1].score
          ) <= threshold
        ) {
          groupStart--;
        }

        let groupEnd = index;

        while (
          groupEnd < sorted.length - 1 &&
          Math.abs(
            sorted[groupEnd + 1].score -
            sorted[groupEnd].score
          ) <= threshold
        ) {
          groupEnd++;
        }

        const groupSize = groupEnd - groupStart + 1;

        if (groupSize > 1) {
          const positionInGroup = index - groupStart;

          // Spread vertically by 18px.
          // Example for 2 brands: -9px / +9px
          offsets[item.brand] =
            (positionInGroup - (groupSize - 1) / 2) * 18;
        } else {
          offsets[item.brand] = 0;
        }
      });

      return offsets;
    };

    if (points.length === 0) {
      return (
        <div
          id="view-imagery-map"
          className="space-y-6 animate-fade-in"
        >
          <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm text-xs text-slate-400">
            No brand imagery data available for this selection yet.
          </div>
        </div>
      );
    }

    return (
      <div
        id="view-imagery-map"
        className="space-y-6 animate-fade-in"
      >
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm overflow-x-auto">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display">
                Brand Imagery Mapping Matrix
              </h3>

              <p className="text-xs text-slate-400 mt-1">
                Positioning score from -3 (detractor) to +3 (driver)
              </p>
            </div>

            <div className="flex gap-4 flex-wrap text-[10px] font-bold uppercase tracking-wider">
              {brands.map((b) => (
                <span
                  key={b}
                  className="flex items-center gap-1.5"
                >
                  <BrandMark
                    brand={b}
                    className="w-4 h-4"
                  />
                  {b}
                </span>
              ))}
            </div>
          </div>

          <table className="w-full min-w-[850px] border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">
                <th className="py-3 px-4 text-left w-[25%]">
                  Core Attribute Space
                </th>

                {/* 
                  The scale is now inside the EXACT SAME plot column
                  used by the logos below.
                */}
                <th className="p-0 w-[75%]">
                  <div className="relative h-10 flex items-center">
                    {[-3, -2, -1, 0, 1, 2, 3].map(
                      (value) => (
                        <div
                          key={value}
                          className={`
                            absolute top-0 bottom-0
                            flex items-center justify-center
                            text-[10px] font-bold
                            ${value < 0
                              ? "text-rose-400"
                              : value > 0
                                ? "text-emerald-500"
                                : "text-slate-400"
                            }
                          `}
                          style={{
                            left: `${((value + 3) / 6) * 100}%`,
                            transform:
                              "translateX(-50%)",
                          }}
                        >
                          {value > 0 ? `+${value}` : value}
                        </div>
                      )
                    )}
                  </div>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-150">
              {drivers.map((drv) => {
                const brandOffsets =
                  getBrandOffsets(drv);

                return (
                  <tr
                    key={drv}
                    className="hover:bg-slate-50/30"
                  >
                    <td className="py-4 px-4 font-semibold text-slate-700 text-xs">
                      {drv}
                    </td>

                    <td className="p-0">
                      <div className="relative h-20 bg-gradient-to-r from-rose-50/20 via-slate-50/20 to-emerald-50/20">
                        {/* Vertical axis/grid lines */}
                        {[-3, -2, -1, 0, 1, 2, 3].map(
                          (value) => (
                            <div
                              key={value}
                              className={`
                                absolute top-0 bottom-0
                                border-l
                                ${value === 0
                                  ? "border-slate-300 border-dashed"
                                  : "border-slate-100"
                                }
                              `}
                              style={{
                                left: `${((value + 3) / 6) * 100}%`,
                              }}
                            />
                          )
                        )}

                        {/* Horizontal center line */}
                        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200 z-0" />

                        {/* Brand markers */}
                        {brands.map((b) => {
                          const score =
                            getScoreForPoint(
                              b,
                              drv
                            );

                          const left =
                            getLeftPercent(score);

                          const offset =
                            brandOffsets[b] || 0;

                          /**
                           * IMPORTANT:
                           *
                           * The tooltip is on THIS wrapper.
                           * BrandMark no longer has its own
                           * `title`, so this title will be
                           * displayed correctly.
                           */
                          const formattedScore =
                            score > 0
                              ? `+${score.toFixed(2)}`
                              : score.toFixed(2);

                          return (
                            <div
                              key={b}
                              style={{
                                left: `${left}%`,
                                top: `calc(50% + ${offset}px)`,
                              }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 cursor-pointer transition-all duration-200 hover:scale-125"
                              title={`${b}: ${formattedScore}`}
                            >
                              <BrandMark
                                brand={b}
                                className="w-7 h-7"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Render Altroz detailed Driver analysis view
  if (currentView === "altroz-drivers") {
    const focalBrand = data.mavenmagnet_dashboard_mapping?.category || "Selected Model";
    const attrPoints = data.brand_attribute_map || [];
    const auraWords = data.brand_aura || [];

    // Best-effort supporting verbatim for a driver: both brand_attribute_map
    // and brand_aura are keyed off the same detected_aspects field, so a
    // name match is a reasonable (not guaranteed) link between the two.
    const verbatimFor = (driver: string) => {
      const hit = auraWords.find(
        (w) => w.word.toLowerCase().includes(driver.toLowerCase()) || driver.toLowerCase().includes(w.word.toLowerCase())
      );
      return hit?.verbatims?.[0];
    };

    const sorted = [...attrPoints].sort((a, b) => b.sentimentIndex - a.sentimentIndex);
    const strengths = sorted.slice(0, 2);
    const usedNames = new Set(strengths.map((s) => s.driverName));
    const detractors = [...sorted].reverse().filter((p) => !usedNames.has(p.driverName)).slice(0, 2);

    const cards = [
      ...strengths.map((p, i) => ({ ...p, kind: i === 0 ? "Top Driver" : "Second Driver", tone: i === 0 ? "text-emerald-600" : "text-emerald-500" })),
      ...detractors.map((p, i) => ({ ...p, kind: i === 0 ? "Major Detractor" : "Secondary Detractor", tone: i === 0 ? "text-rose-500" : "text-rose-400" })),
    ];

    return (
      <div id="view-altroz-drivers" className="space-y-6 animate-fade-in">
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display mb-1">{focalBrand} Driver Influence Matrix</h3>
          <p className="text-xs text-slate-400 mb-4">Sentiment index = brand sentiment vs. category average on that attribute, computed across {attrPoints.length} tracked attributes.</p>

          {cards.length === 0 ? (
            <p className="text-xs text-slate-400">No driver data available for this selection yet.</p>
          ) : (
            <div className="space-y-4">
              {cards.map((c) => {
                const verbatim = verbatimFor(c.driverName);
                return (
                  <div key={`${c.kind}-${c.driverName}`} className="p-4 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-4">
                    <div>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${c.tone}`}>
                        {c.kind} ({c.sentimentIndex > 0 ? "+" : ""}{c.sentimentIndex})
                      </span>
                      <h4 className="font-semibold text-slate-800 text-sm mt-0.5">{c.driverName}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        Buzz volume index: {c.buzzVolumeIndex} · {c.engagementLevel} vs. category
                        {verbatim ? ` — "${verbatim.slice(0, 120)}${verbatim.length > 120 ? "…" : ""}"` : ""}
                      </p>
                    </div>
                    <span className={`text-lg font-bold font-mono ${c.tone}`}>{c.sentimentIndex > 0 ? "+" : ""}{c.sentimentIndex}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Render Brand Attribute Map (Bubble chart)
  if (currentView === "altroz-attribute-map") {
    const points = data.brand_attribute_map || [];
    const focalBrand =
      data.mavenmagnet_dashboard_mapping?.category || "Selected Model";

    // ============================================================
    // PLOT DIMENSIONS
    // ============================================================

    const PLOT_W = 900;
    const PLOT_H = 440;
    const PAD_X = 60;
    const PAD_Y = 50;

    // ============================================================
    // BUBBLE SIZE
    // ============================================================
    //
    // Increased minimum bubble size so text doesn't have to become
    // extremely small.
    //
    // Previous:
    //   13 + 22 * sqrt(...)
    //
    // New:
    //   21 + 24 * sqrt(...)
    //
    // This gives approximately:
    //
    // Buzz 0   → 42px diameter
    // Buzz 25  → 54px diameter
    // Buzz 50  → 63px diameter
    // Buzz 75  → 70px diameter
    // Buzz 100 → 90px diameter
    //
    // The larger minimum gives enough room for attribute + metrics.
    // ============================================================

    const radiusFor = (buzz: number) =>
      21 +
      24 *
      Math.sqrt(
        Math.max(
          0,
          Math.min(100, buzz)
        ) / 100
      );

    // ============================================================
    // SENTIMENT COLORS
    //
    // < -10      = RED
    // -10 to 10  = YELLOW
    // > +10      = GREEN
    // ============================================================

    const NEG_STRONG = [220, 38, 38];
    const NEG_LIGHT = [248, 113, 113];

    const NEUTRAL = [250, 204, 21];

    const POS_LIGHT = [74, 222, 128];
    const POS_STRONG = [22, 163, 74];

    // ============================================================
    // COLOR MIX HELPER
    // ============================================================

    const mix = (
      a: number[],
      b: number[],
      f: number
    ) =>
      a.map((v, i) =>
        Math.round(
          v + (b[i] - v) * f
        )
      );

    // ============================================================
    // BUBBLE COLOR
    // ============================================================

    const colorFor = (idx: number) => {
      const value = Math.max(
        -100,
        Math.min(100, idx)
      );

      // -----------------------------
      // NEGATIVE
      // -----------------------------

      if (value < -10) {
        const strength = Math.min(
          1,
          Math.abs(value) / 100
        );

        const rgb = mix(
          NEG_LIGHT,
          NEG_STRONG,
          strength
        );

        return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
      }

      // -----------------------------
      // NEUTRAL
      // -----------------------------

      if (value <= 10) {
        return `rgb(
          ${NEUTRAL[0]},
          ${NEUTRAL[1]},
          ${NEUTRAL[2]}
        )`;
      }

      // -----------------------------
      // POSITIVE
      // -----------------------------

      const strength = Math.min(
        1,
        value / 100
      );

      const rgb = mix(
        POS_LIGHT,
        POS_STRONG,
        strength
      );

      return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
    };

    // ============================================================
    // BORDER COLOR
    // ============================================================

    const borderColorFor = (idx: number) => {
      const value = Math.max(
        -100,
        Math.min(100, idx)
      );

      if (value < -10) {
        return "rgb(185, 28, 28)";
      }

      if (value <= 10) {
        return "rgb(202, 138, 4)";
      }

      return "rgb(21, 128, 61)";
    };

    // ============================================================
    // ATTRIBUTE FONT SIZE
    // ============================================================
    //
    // We now keep font sizes much more consistent.
    //
    // The bubble itself gets larger instead of making text tiny.
    // ============================================================

    const attributeFontSizeFor = (
      name: string,
      diameter: number
    ) => {
      const length =
        name.trim().length;

      let size = 8;

      // Keep normal bubbles around 8px.
      if (diameter < 48) {
        size = 7;
      } else if (diameter < 60) {
        size = 7.5;
      } else {
        size = 8;
      }

      // Only reduce font size for genuinely long names.
      if (length > 22) {
        size -= 0.5;
      }

      if (length > 30) {
        size -= 0.5;
      }

      // Never allow extremely tiny text.
      return Math.max(6, size);
    };

    // ============================================================
    // SENTIMENT / BUZZ FONT SIZE
    // ============================================================

    // Keep this almost constant.
    // The increased bubble size gives it enough room.

    const metricFontSizeFor = (
      diameter: number
    ) => {
      if (diameter < 48) {
        return 6;
      }

      if (diameter < 60) {
        return 6.5;
      }

      return 7;
    };

    // ============================================================
    // RAW POSITION
    // ============================================================

    const nodes = points.map((pt) => ({
      pt,

      r: radiusFor(
        pt.buzzVolumeIndex
      ),

      // X = Buzz Volume / Relative Importance
      x:
        PAD_X +
        (
          Math.max(
            0,
            Math.min(
              100,
              pt.buzzVolumeIndex
            )
          ) / 100
        ) *
        (
          PLOT_W -
          2 * PAD_X
        ),

      // Y = Sentiment Index
      //
      // +100 = top
      //   0  = center
      // -100 = bottom
      y:
        PAD_Y +
        (
          1 -
          (
            Math.max(
              -100,
              Math.min(
                100,
                pt.sentimentIndex
              )
            ) + 100
          ) /
          200
        ) *
        (
          PLOT_H -
          2 * PAD_Y
        ),
    }));

    // ============================================================
    // COLLISION AVOIDANCE
    // ============================================================

    for (
      let iter = 0;
      iter < 80;
      iter++
    ) {
      for (
        let i = 0;
        i < nodes.length;
        i++
      ) {
        for (
          let j = i + 1;
          j < nodes.length;
          j++
        ) {
          const a = nodes[i];
          const b = nodes[j];

          const dx =
            b.x - a.x;

          const dy =
            b.y - a.y;

          const dist =
            Math.sqrt(
              dx * dx +
              dy * dy
            ) || 0.01;

          // Slightly more breathing room because
          // bubbles are now larger.
          const minDist =
            a.r +
            b.r +
            8;

          if (
            dist < minDist
          ) {
            const overlap =
              (minDist - dist) /
              2;

            const ux =
              dx / dist;

            const uy =
              dy / dist;

            a.x -=
              ux * overlap;

            a.y -=
              uy * overlap;

            b.x +=
              ux * overlap;

            b.y +=
              uy * overlap;
          }
        }
      }
    }

    // ============================================================
    // KEEP BUBBLES INSIDE PLOT
    // ============================================================

    nodes.forEach((n) => {
      n.x = Math.max(
        n.r,
        Math.min(
          PLOT_W - n.r,
          n.x
        )
      );

      n.y = Math.max(
        n.r,
        Math.min(
          PLOT_H - n.r,
          n.y
        )
      );
    });

    // ============================================================
    // RENDER
    // ============================================================

    return (
      <div
        id="view-altroz-attribute-map"
        className="
          space-y-6
          animate-fade-in
        "
      >
        <div
          className="
            bg-white
            p-6
            rounded-lg
            border
            border-slate-200
            shadow-sm
          "
        >

          {/* ========================================================
              HEADER
          ======================================================== */}

          <h3
            className="
              text-xs
              font-bold
              text-slate-800
              uppercase
              tracking-widest
              font-display
              mb-2
            "
          >
            {focalBrand}
            {" "}
            Brand Attribute Positioning Map
          </h3>

          <p
            className="
              text-xs
              text-slate-400
              mb-6
            "
          >
            Chart representing Sentiment Index
            (vertical axis) vs. Buzz Volume /
            relative importance index
            (horizontal axis). Bubble size
            scales with buzz volume; color
            indicates sentiment versus the
            category average.
          </p>

          {/* ========================================================
              PLOTTING AREA
          ======================================================== */}

          <div
            className="
              overflow-x-auto
              w-full
            "
          >
            <div
              className="
                relative
                border
                border-slate-200
                rounded-lg
                bg-slate-50/50
                w-full
                min-w-[900px]
              "
              style={{
                height: PLOT_H,
              }}
            >

              {/* ====================================================
                  CENTRAL HORIZONTAL AXIS
              ==================================================== */}

              <div
                className="
                  absolute
                  inset-x-0
                  top-1/2
                  border-t
                  border-dashed
                  border-slate-300
                "
              />

              {/* ====================================================
                  CENTRAL VERTICAL AXIS
              ==================================================== */}

              <div
                className="
                  absolute
                  inset-y-0
                  left-1/2
                  border-l
                  border-dashed
                  border-slate-300
                "
              />

              {/* ====================================================
                  POSITIVE SENTIMENT LABEL
              ==================================================== */}

              <div
                className="
                  absolute
                  top-3
                  left-1/2
                  -translate-x-1/2
                  text-[10px]
                  font-bold
                  uppercase
                  text-green-600
                  bg-white
                  px-2
                  py-0.5
                  rounded
                  border
                  border-green-100
                  shadow-2xs
                  z-20
                "
              >
                Higher Positivity
                Sentiment Space
              </div>

              {/* ====================================================
                  NEGATIVE SENTIMENT LABEL
              ==================================================== */}

              <div
                className="
                  absolute
                  bottom-3
                  left-1/2
                  -translate-x-1/2
                  text-[10px]
                  font-bold
                  uppercase
                  text-red-600
                  bg-white
                  px-2
                  py-0.5
                  rounded
                  border
                  border-red-100
                  shadow-2xs
                  z-20
                "
              >
                Lower Sentiment
                Detractors
              </div>

              {/* ====================================================
                  HIGHER BUZZ LABEL
              ==================================================== */}

              <div
                className="
                  absolute
                  top-1/2
                  -translate-y-1/2
                  right-3
                  text-[10px]
                  font-bold
                  uppercase
                  text-slate-500
                  bg-white
                  px-2
                  py-0.5
                  rounded
                  border
                  border-slate-200
                  shadow-2xs
                  z-20
                "
              >
                Higher Buzz Volume
                (Relative Importance)
              </div>

              {/* ====================================================
                  BUBBLE NODES
              ==================================================== */}

              {nodes.map(
                ({
                  pt,
                  r,
                  x,
                  y,
                }) => {
                  const diameter =
                    r * 2;

                  const bubbleColor =
                    colorFor(
                      pt.sentimentIndex
                    );

                  const bubbleBorder =
                    borderColorFor(
                      pt.sentimentIndex
                    );

                  const attributeFontSize =
                    attributeFontSizeFor(
                      pt.driverName,
                      diameter
                    );

                  const metricFontSize =
                    metricFontSizeFor(
                      diameter
                    );

                  return (
                    <div
                      key={
                        pt.driverName
                      }
                      className="
                        absolute
                        group
                      "
                      style={{
                        left:
                          `${(x /
                            PLOT_W) *
                          100
                          }%`,

                        top: y,

                        width:
                          diameter,

                        height:
                          diameter,

                        marginLeft:
                          -r,

                        marginTop:
                          -r,
                      }}
                    >

                      {/* =================================================
                          BUBBLE
                      ================================================= */}

                      <div
                        className="
                          absolute
                          inset-0
                          rounded-full
                          border-2
                          select-none
                          cursor-pointer
                          transition-all
                          duration-200
                          hover:scale-110
                          hover:z-30
                          flex
                          flex-col
                          items-center
                          justify-center
                          text-center
                          overflow-hidden
                        "
                        style={{
                          backgroundColor:
                            bubbleColor,

                          borderColor:
                            bubbleBorder,

                          boxShadow: `
                            0 0 10px ${bubbleColor}66,
                            0 2px 6px rgba(15, 23, 42, 0.14)
                          `,

                          // More internal space for text.
                          padding:
                            diameter <
                              50
                              ? "4px"
                              : "6px",
                        }}
                        title={`${pt.driverName}: sentiment ${pt.sentimentIndex >
                            0
                            ? "+"
                            : ""
                          }${pt.sentimentIndex
                          } vs. category · buzz ${pt.buzzVolumeIndex
                          } · ${pt.engagementLevel
                          }`}
                      >

                        {/* ===============================================
                            ATTRIBUTE NAME
                        =============================================== */}

                        <span
                          className="
                            block
                            w-full
                            max-w-full
                            font-bold
                            text-slate-900
                            text-center
                          "
                          style={{
                            fontSize:
                              `${attributeFontSize}px`,

                            lineHeight:
                              1.05,

                            overflowWrap:
                              "anywhere",

                            wordBreak:
                              "break-word",

                            whiteSpace:
                              "normal",

                            maxWidth:
                              "100%",
                          }}
                        >
                          {pt.driverName}
                        </span>

                        {/* ===============================================
                            SENTIMENT / BUZZ
                        =============================================== */}

                        <span
                          className="
                            block
                            w-full
                            max-w-full
                            font-mono
                            font-bold
                            text-slate-800
                            text-center
                            mt-0.5
                          "
                          style={{
                            fontSize:
                              `${metricFontSize}px`,

                            lineHeight:
                              1.05,

                            overflowWrap:
                              "anywhere",

                            wordBreak:
                              "break-word",

                            whiteSpace:
                              "normal",

                            maxWidth:
                              "100%",
                          }}
                        >
                          {pt.sentimentIndex >
                            0
                            ? "+"
                            : ""}
                          {pt.sentimentIndex}
                          {" / "}
                          {pt.buzzVolumeIndex}
                        </span>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>

          {/* ========================================================
              LEGEND
          ======================================================== */}

          <div
            className="
              mt-5
              flex
              flex-col
              items-center
              gap-1.5
            "
          >

            {/* ======================================================
                COLOR LEGEND
            ====================================================== */}

            <div
              className="
                flex
                items-center
                gap-2
                text-[10px]
                font-bold
                uppercase
                tracking-wider
                text-slate-500
              "
            >

              <span
                className="
                  text-red-600
                "
              >
                Negative
              </span>

              <div
                className="
                  w-40
                  h-2.5
                  rounded-full
                  shadow-sm
                "
                style={{
                  background:
                    "linear-gradient(" +
                    "to right, " +
                    "rgb(220,38,38) 0%, " +
                    "rgb(220,38,38) 33%, " +
                    "rgb(250,204,21) 33%, " +
                    "rgb(250,204,21) 66%, " +
                    "rgb(22,163,74) 66%, " +
                    "rgb(22,163,74) 100%" +
                    ")",
                }}
              />

              <span
                className="
                  text-green-600
                "
              >
                Positive
              </span>
            </div>

            {/* ======================================================
                COLOR EXPLANATION
            ====================================================== */}

            <span
              className="
                text-[10px]
                text-slate-400
                text-center
              "
            >
              Red = negative sentiment ·
              Yellow = neutral ·
              Green = positive sentiment
            </span>

            {/* ======================================================
                BUBBLE SIZE EXPLANATION
            ====================================================== */}

            <span
              className="
                text-[10px]
                text-slate-400
                text-center
              "
            >
              Bubble size = share of this
              brand's own conversation
              devoted to that attribute
            </span>
          </div>
        </div>
      </div>
    );
  }


  // Render Tata Altroz Brand Aura (Word wheel with interactive verbatims)
  if (currentView === "altroz-aura") {
    const words = data.brand_aura || [];
    const focalBrand = data.mavenmagnet_dashboard_mapping?.category || "Selected Model";
    const brandWords = focalBrand.split(" ");
    const sourceNames = (data.source_segregated_analysis || []).map((s) => s.platform);

    // Circular layout angles calculation
    const getCoordinates = (index: number, total: number, radius = 130) => {
      const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      return { x, y };
    };

    return (
      <div id="view-altroz-aura" className="space-y-6 animate-fade-in">
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm relative min-h-[500px]">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display mb-2">{focalBrand} Brand Aura Map</h3>
          <p className="text-xs text-slate-400 mb-6 font-normal">Tata Motors visual technology highlighting high/low impact terms orbiting the core product. Click on any keyword bubble to display verified user comments.</p>

          <div className="flex flex-col md:flex-row items-center justify-center gap-12 mt-10">
            {/* The circular Orbiting Wheel container */}
            <div className="relative w-80 h-80 flex items-center justify-center z-10">
              {/* Central brand representation - reflects whichever model is selected */}
              <div className="w-24 h-24 rounded-full bg-slate-900 border-4 border-slate-800 flex flex-col items-center justify-center text-white p-3 text-center shadow-lg">
                <span className="text-[10px] font-bold tracking-wider uppercase text-slate-400">{brandWords[0]}</span>
                <span className="font-extrabold text-xs">{brandWords.slice(1).join(" ") || brandWords[0]}</span>
              </div>

              {/* Orbit guide line rings */}
              <div className="absolute w-[260px] h-[260px] rounded-full border border-dashed border-slate-200 -z-10" />
              <div className="absolute w-[180px] h-[180px] rounded-full border border-dashed border-slate-150 -z-10" />

              {/* Orbiting word tokens */}
              {words.map((w, idx) => {
                const { x, y } = getCoordinates(idx, words.length, w.impact === "high" ? 120 : 85);
                const colors = {
                  positive: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
                  negative: "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100",
                  neutral: "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100",
                  mixed: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                };
                const themeClass = colors[w.sentiment] || colors.neutral;
                const sizeClass = w.impact === "high" ? "text-xs font-bold py-1 px-2.5" : "text-[10px] font-semibold py-0.5 px-2";

                return (
                  <button
                    key={w.word}
                    id={`aura-word-${idx}`}
                    onClick={() => setHoveredAuraWord(w)}
                    style={{ transform: `translate(${x}px, ${y}px)` }}
                    className={`absolute ${sizeClass} rounded-full border shadow-2xs cursor-pointer transition-all duration-150 flex items-center gap-1 ${themeClass}`}
                  >
                    <span>{w.word}</span>
                    <span className="text-[8px] opacity-70 font-mono">({w.volume})</span>
                  </button>
                );
              })}
            </div>

            {/* Verbatim Probe Box (Displays when clicking an aura word) */}
            <div className="w-full max-w-sm shrink-0">
              {hoveredAuraWord ? (
                <div className="bg-slate-50 p-5 rounded-lg border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block font-display">Selected Keyword</span>
                      <h4 className="font-bold text-slate-800 text-sm">{hoveredAuraWord.word}</h4>
                    </div>
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${hoveredAuraWord.sentiment === "positive" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}>
                      {hoveredAuraWord.sentiment}
                    </span>
                  </div>

                  <div className="space-y-3 max-h-60 overflow-y-auto">
                    {hoveredAuraWord.verbatims.map((vStr: string, vIdx: number) => (
                      <div key={vIdx} className="bg-white p-3 rounded-lg border border-slate-150 text-xs text-slate-600 leading-relaxed font-normal shadow-3xs">
                        "{vStr}"
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-400 italic">
                    *Verbatims pulled directly from {sourceNames.length > 0 ? sourceNames.join(", ") : "the ingested source"} logs.
                  </p>
                </div>
              ) : (
                <div className="bg-slate-50 p-6 rounded-lg border border-slate-200 border-dashed text-center flex flex-col items-center justify-center h-64 text-slate-400">
                  <Info className="w-8 h-8 text-slate-300 mb-2" />
                  <p className="text-xs font-semibold">Interactive Verbatim Probe</p>
                  <p className="text-[11px] text-slate-400 max-w-xs mt-1">Click on any word on the left wheel to display structured customer remarks explaining its impact.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render Triangulation data
  if (currentView === "triangulation") {
    const list = data.triangulation || [];

    // Sentiment -> marker color, matching the palette used across the rest
    // of the dashboard (renderSentimentBar): emerald/amber/slate/rose.
    const SENTIMENT_COLOR: Record<string, string> = {
      positive: "#10b981", // emerald-500
      neutral: "#fbbf24",  // amber-400
      mixed: "#94a3b8",    // slate-400
      negative: "#f43f5e", // rose-500
    };
    const colorFor = (s: string) => SENTIMENT_COLOR[s] || SENTIMENT_COLOR.mixed;

    // Clamp so a 0 or 100 value still renders as a visible dot inside the track.
    const posFor = (v: number) => Math.min(96, Math.max(4, v));

    if (list.length === 0) {
      return (
        <div id="view-triangulation" className="space-y-6 animate-fade-in">
          <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm text-center text-slate-400 py-16">
            <p className="text-xs font-semibold">No triangulation data available for this selection.</p>
          </div>
        </div>
      );
    }

    return (
      <div id="view-triangulation" className="space-y-6 animate-fade-in">
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display">
              Triangulation: Conversation Volume by Attribute
            </h3>
          </div>

          <div className="flex">
            {/* Shared Y axis */}
            <div className="flex flex-col justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest pr-3 pb-8 shrink-0" style={{ height: 300 }}>
              <span>High</span>
              <span>Low</span>
            </div>

            {/* Scrollable plot area */}
            <div className="flex-1 overflow-x-auto">
              <div className="flex" style={{ minWidth: list.length * 92 }}>
                {list.map((pt, idx) => (
                  <div key={pt.driverName} className="flex-1 flex flex-col items-center" style={{ minWidth: 92 }}>
                    {/* Plot track */}
                    <div
                      className={`relative w-full rounded ${idx % 2 === 0 ? "bg-slate-50" : "bg-white"}`}
                      style={{ height: 300 }}
                    >
                      {/* Dashed midline for a visual mid-reference */}
                      <div className="absolute left-0 right-0 border-t border-dashed border-slate-300" style={{ top: "50%" }} />

                      {/* Conversations - circle */}
                      <div
                        className="absolute left-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow"
                        style={{
                          bottom: `${posFor(pt.conversations)}%`,
                          transform: "translate(-50%, 50%)",
                          backgroundColor: colorFor(pt.primarySentiment),
                        }}
                        title={`Conversations: ${pt.conversations} (${pt.primarySentiment})`}
                      />
                    </div>

                    {/* X axis label */}
                    <span className="text-[10px] font-semibold text-slate-600 text-center mt-2 leading-tight px-1">
                      {pt.driverName}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Legend - sentiment only, the one dimension this data actually carries */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-8 pt-4 border-t border-slate-100">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: SENTIMENT_COLOR.positive }} /> Positive
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: SENTIMENT_COLOR.neutral }} /> Neutral
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: SENTIMENT_COLOR.mixed }} /> Mixed
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: SENTIMENT_COLOR.negative }} /> Negative
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Render GenAI Narrative View
  if (currentView === "genai-narrative") {
    return (
      <div id="view-genai-narrative" className="space-y-6 animate-fade-in">
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-display mb-2 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600 animate-pulse" /> Gemini Synthesized Narrative
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed font-normal">
            The multi-source customer data demonstrates a deep structural polarization regarding the Tata Altroz premium hatchback. While the vehicle holds a virtual monopoly on segment safety sentiment due to its <strong>Global NCAP 5-star rating</strong> and heavy chassis thud, it faces steep friction elements in performance and customer-service areas.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div className="p-4 bg-emerald-50/50 rounded-lg border border-emerald-100 space-y-2">
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                <ThumbsUp className="w-3.5 h-3.5" /> Key Drivers & Motivators
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                The safety-focus stands as the primary purchase driver for both verified owners and family evaluators. The premium styling and wide, comfortable cabin also act as key sales motivators. In addition, the introduction of the New Altroz refresh (May 2025) successfully addressed legacy infotainment screen lagging complaints.
              </p>
            </div>
            <div className="p-4 bg-rose-50/50 rounded-lg border border-rose-100 space-y-2">
              <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
                <ThumbsDown className="w-3.5 h-3.5" /> Detractors & Switch Drivers
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                Significant friction stems from the 3-cylinder engine's vocal cabin noise and low-speed suspension clunking noises. The dual-clutch transmission (DCA) has conservative low-speed shifting maps that drive city-traffic jerks. These, combined with poor booking tracking transparency from dealerships, remain the top causes of cancellations and competitor conversions.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render Actionable Recommendations view (MECE structure)
  if (currentView === "recommendations") {
    const recs = data.actionable_recommendations || [];
    return (
      <div id="view-recommendations" className="space-y-6 animate-fade-in">
        <div className="bg-slate-900 text-white p-6 rounded-lg border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h3 className="text-xs font-bold flex items-center gap-2 uppercase tracking-widest font-display text-slate-100">
              <Shield className="w-5 h-5 text-emerald-400" /> Tata Motors Product Planning Directives
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 font-normal">MECE-compliant technical, process, and calibration recommendations based on customer taxonomy verbatims.</p>
          </div>
          <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] px-2.5 py-1 rounded font-bold uppercase tracking-widest shrink-0">
            Approved For R&D
          </span>
        </div>

        <div className="space-y-6">
          {recs.map((rec, rIdx) => (
            <div key={rec.id} className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
              {/* Recommendation Header */}
              <div className="bg-slate-50 px-5 py-4 border-b border-slate-200 flex flex-wrap gap-4 items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-slate-900 text-white font-mono text-xs font-bold flex items-center justify-center">
                    {rIdx + 1}
                  </span>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Action Directive</span>
                    <h4 className="font-bold text-slate-800 text-sm leading-snug">R&D Item {rec.id.toUpperCase()}</h4>
                  </div>
                </div>

                <span className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded">
                  Target: {rec.targetCompetitor}
                </span>
              </div>

              {/* Recommendation Body */}
              <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                    <Lightbulb className="w-3.5 h-3.5 text-emerald-500" /> Mechanical / Process Adjustment Action
                  </span>
                  <p className="text-sm text-slate-800 font-semibold leading-relaxed">
                    {rec.actionItem}
                  </p>
                </div>

                {/* Grounding Evidence Folder */}
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-150 space-y-3.5">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Grounding Evidence (provenance trace):
                  </div>

                  <div className="text-xs text-slate-600 flex items-center gap-2">
                    <span className="font-semibold text-slate-700">Taxonomy Node Path:</span>
                    <span className="bg-slate-200 px-2 py-0.5 rounded text-[10px] font-mono text-slate-700 font-bold border border-slate-300">
                      {rec.groundingEvidence.taxonomyL4_L5}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Triggering Customer Verbatims:</span>
                    <div className="grid gap-2">
                      {rec.groundingEvidence.sampleVerbatims.map((v, vIdx) => (
                        <div key={vIdx} className="bg-white p-3 rounded border border-slate-200 space-y-1 text-xs">
                          <p className="text-slate-600 leading-normal italic">"{v.text}"</p>
                          <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono border-t border-slate-100 pt-1 mt-1">
                            <span>Source: {v.source}</span>
                            <span>Date: {v.timestamp}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-400 flex flex-col items-center justify-center h-96">
      <HelpCircle className="w-8 h-8 text-slate-300 mb-2" />
      <p className="text-xs font-semibold">Under Development</p>
      <p className="text-[11px] text-slate-400 max-w-xs mt-1">This module is being structured and loaded. Navigate to study setup, category drivers, brand health, or planning recommendations.</p>
    </div>
  );
}

import { useState, useEffect } from 'react';
import axios from 'axios';
import BASE_URL from '../util';
import { SiTata } from "react-icons/si";
import { FaCheck, FaMinus, FaTrophy, FaInfoCircle } from "react-icons/fa";

const TATA_RIVALS: Record<string, string[]> = {
  'Punch': ['Exter', 'Kiger', 'Magnite', 'Fronx'],
  'Nexon': ['Venue', 'Brezza', 'Sonet', '3Xo'],
  'Harrier': ['Hector Plus', 'Creta', 'Seltos', 'Xuv700'],
  'Safari': ['Hector Plus', 'Alcazar', 'Xuv700'],
  'Sierra': ['Creta', 'Kushaq', 'Taigun'],
  'Altroz': ['Baleno', 'I20'],
  'Tiago': ['Celerio', 'Swift'],
  'Tigor': ['Dzire', 'Aura']
};

const DIM_COLORS: Record<string, string> = {
  Safety: '#2171c7', ADAS: '#e85d04', Comfort: '#1a8c5e',
  Technology: '#6e44d4', Infotainment: '#c0700a',
  Exterior: '#2e7d6e', Interior: '#6b4a10'
};

interface ScorecardItem {
  model: string;
  variant: string;
  oem: string;
  price_lakh: number;
  feature_count: number;
  price_per_feature?: number;
  overall: number;
  category_scores: Record<string, number>;
  buyer_tags: string[];
  is_recommended?: boolean;
}

interface FeatureTableRow {
  category: string;
  feature: string;
  values: boolean[];
  winner_index: number | null;
}

interface Recommendation {
  reason: string;
}

interface CompareResult {
  scorecard: ScorecardItem[];
  feature_table: FeatureTableRow[];
  recommendation: Recommendation;
}

interface MlInfo {
  enabled: boolean;
  scoring?: string;
  lasso_r2?: number;
  buyer_segments?: number;
}

interface PriceRangeData {
  price_range?: {
    min: number;
    max: number;
  }
}

const MarketPositioning = ({ vehicleType = "ICE" }: { vehicleType?: string }) => {
  const [oems, setOems] = useState<string[]>([]);
  const [tataModels, setTataModels] = useState<string[]>([]);
  const [mlInfo, setMlInfo] = useState<MlInfo | null>(null);
  const [showMlPanel, setShowMlPanel] = useState<boolean>(false);

  const [tataModel, setTataModel] = useState<string>("");
  const [tataVariants, setTataVariants] = useState<string[]>([]);
  const [tataVariant, setTataVariant] = useState<string>("");

  const [r1Oem, setR1Oem] = useState<string>("");
  const [r1Models, setR1Models] = useState<string[]>([]);
  const [r1Model, setR1Model] = useState<string>("");
  const [r1Variants, setR1Variants] = useState<string[]>([]);
  const [r1Variant, setR1Variant] = useState<string>("");

  const [r2Oem, setR2Oem] = useState<string>("");
  const [r2Models, setR2Models] = useState<string[]>([]);
  const [r2Model, setR2Model] = useState<string>("");
  const [r2Variants, setR2Variants] = useState<string[]>([]);
  const [r2Variant, setR2Variant] = useState<string>("");

  const [hideCommon, setHideCommon] = useState<boolean>(false);
  const [showWinner, setShowWinner] = useState<boolean>(true);
  const [showPPF, setShowPPF] = useState<boolean>(true);
  const [showScoreNote, setShowScoreNote] = useState<boolean>(false);
  const [showAdvantages, setShowAdvantages] = useState<boolean>(false);
  const [showDisadvantages, setShowDisadvantages] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [result, setResult] = useState<CompareResult | null>(null);
  const [priceData, setPriceData] = useState<(PriceRangeData | undefined)[]>([]);

  useEffect(() => {
    setTataModel("");
    setTataVariant("");
    setTataVariants([]);
    setR1Oem("");
    setR1Model("");
    setR1Variant("");
    setR2Oem("");
    setR2Model("");
    setR2Variant("");
    setResult(null);
    fetchInitialData();
  }, [vehicleType]);

  const fetchInitialData = async () => {
    try {
      const [oemRes, tataRes, mlRes] = await Promise.all([
        axios.get<string[]>(`${BASE_URL}/market/oems`, { params: { vehicle_type: vehicleType } }),
        axios.get<string[]>(`${BASE_URL}/market/models`, { params: { oem: 'TATA', vehicle_type: vehicleType } }),
        axios.get<MlInfo>(`${BASE_URL}/market/ml_info`, { params: { vehicle_type: vehicleType } }).catch(() => ({ data: { enabled: false } }))
      ]);
      setOems(oemRes.data.filter(o => o !== 'TATA'));
      setTataModels(tataRes.data);
      setMlInfo(mlRes.data);
    } catch (err: any) {
      setError("Failed to load initial data");
    }
  };

  const getModels = async (oem: string) => {
    if (!oem) return [];
    const res = await axios.get<string[]>(`${BASE_URL}/market/models?oem=${encodeURIComponent(oem)}&vehicle_type=${vehicleType}`);
    return res.data;
  };
  const getVariants = async (oem: string, model: string) => {
    if (!oem || !model) return [];
    const res = await axios.get<string[]>(`${BASE_URL}/market/variants?oem=${encodeURIComponent(oem)}&model=${encodeURIComponent(model)}&vehicle_type=${vehicleType}`);
    return res.data;
  };

  const handleTataModelChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const model = e.target.value;
    setTataModel(model);
    setTataVariant("");
    setTataVariants([]);
    if (!model) return;
    
    const variants = await getVariants('TATA', model);
    setTataVariants(variants);

    const rivals = TATA_RIVALS[model] || [];
    if (rivals.length && !r1Variant) {
      for (const oem of oems) {
        const models = await getModels(oem);
        const match = rivals.find(r => models.includes(r));
        if (match) {
          setR1Oem(oem);
          setR1Models(models);
          setR1Model(match);
          const v = await getVariants(oem, match);
          setR1Variants(v);
          setR1Variant("");
          break;
        }
      }
    }
  };

  const handleCompare = async () => {
    if (!tataModel || !tataVariant || !r1Model || !r1Variant) return;
    setLoading(true);
    setError("");
    try {
      const body: any = {
        tata_model: tataModel,
        tata_variant: tataVariant,
        rival1_model: r1Model,
        rival1_variant: r1Variant,
        hide_common: false 
      };
      if (r2Oem && r2Model && r2Variant) {
        body.rival2_model = r2Model;
        body.rival2_variant = r2Variant;
      }

      const pArr: Promise<any>[] = [
        axios.post<CompareResult>(`${BASE_URL}/market/compare?vehicle_type=${vehicleType}`, body),
        axios.get<PriceRangeData>(`${BASE_URL}/market/prices?oem=TATA&model=${encodeURIComponent(tataModel)}&vehicle_type=${vehicleType}`),
        axios.get<PriceRangeData>(`${BASE_URL}/market/prices?oem=${encodeURIComponent(r1Oem)}&model=${encodeURIComponent(r1Model)}&vehicle_type=${vehicleType}`)
      ];
      if (r2Oem && r2Model) {
        pArr.push(axios.get<PriceRangeData>(`${BASE_URL}/market/prices?oem=${encodeURIComponent(r2Oem)}&model=${encodeURIComponent(r2Model)}&vehicle_type=${vehicleType}`));
      }

      const responses = await Promise.all(pArr);
      setResult(responses[0].data);
      setPriceData([responses[1].data, responses[2].data, responses[3]?.data]);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "Comparison failed");
    } finally {
      setLoading(false);
    }
  };

  const isReady = tataModel && tataVariant && r1Model && r1Variant;

  const renderSummary = () => {
    if (!result) return null;
    const { scorecard } = result;
    return (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-8 mt-8 mb-8">
        {scorecard.map((sc, i) => {
          const pd = priceData[i]?.price_range;
          return (
            <div key={i} className={`bg-white rounded-[16px] p-[16px_20px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_12px_35px_rgba(0,0,0,0.12)] border-t-4 animate-fadeInUp ${i === 0 ? 'border-t-blue-600' : 'border-t-slate-400'}`}>
              <div className="text-[11px] font-semibold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">{sc.model.replace('TATA ', 'Tata ')} · {sc.variant}</div>
              <div className="text-[24px] font-extrabold bg-gradient-to-r from-[#1e293b] to-[#2563eb] bg-clip-text text-transparent mb-2">{sc.price_lakh ? `₹${sc.price_lakh} L` : 'N/A'}</div>
              <div className="text-[11px] text-[#6b7280]">
                {sc.feature_count} features available {pd ? `· Range ₹${pd.min}–${pd.max} L` : ''}
              </div>
              {showPPF && sc.price_per_feature && (
                <div className="text-[11px] text-[#6b7280] mt-1">PPF: {sc.price_per_feature} feats/lakh</div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderTable = () => {
    if (!result) return null;
    let { scorecard, feature_table } = result;
    
    if (hideCommon || showAdvantages || showDisadvantages) {
      feature_table = feature_table.filter(row => {
        const tataHas = !!row.values[0];
        const others = row.values.slice(1);
        const allOthersHave = others.length > 0 && others.every(v => !!v);
        const allOthersLack = others.length > 0 && others.every(v => !v);
        const allSame = row.values.every(v => !!v === !!row.values[0]);

        if (showAdvantages && showDisadvantages) return !allSame;
        if (showAdvantages) return tataHas && allOthersLack;
        if (showDisadvantages) return !tataHas && allOthersHave;
        if (hideCommon) return !allSame;

        return true;
      });
    }

    return (
      <div className="bg-white rounded-[20px] overflow-hidden shadow-[0_4px_15px_rgba(0,0,0,0.08)] transition-all duration-300 hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] animate-fadeInUp">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full border-collapse text-[13px] min-w-[600px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gradient-to-r from-[#f8fafc] to-[#f1f5f9] border-b-2 border-[#e2e8f0]">
                <th className="p-[14px_12px] font-bold text-[#1f2937] text-left text-[12px] uppercase tracking-[0.5px]">Feature</th>
                {scorecard.map((sc, i) => (
                  <th key={i} className="p-[14px_12px] font-bold text-[#1f2937] text-center text-[12px] uppercase tracking-[0.5px]">
                    <div className="flex flex-col items-center">
                      <span className={`inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 ${i === 0 ? 'bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af]' : 'bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569]'}`}>
                        {i === 0 ? 'Tata' : sc.oem}
                      </span>
                      <div className="text-sm font-bold">{sc.model.replace('TATA ', '')}</div>
                      <div className="text-[10px] opacity-70 font-normal">{sc.variant}</div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {showPPF && (
                <tr className="animate-fadeIn">
                  <td className="font-semibold p-3 border-b border-[#f1f5f9] text-[#374151]">Price-per-feature</td>
                  {scorecard.map((sc, i) => {
                    const maxP = Math.max(...scorecard.map(s => s.price_per_feature || 0), 1);
                    const pct = sc.price_per_feature ? Math.round((sc.price_per_feature / maxP) * 100) : 0;
                    return (
                      <td key={i} className="p-3 border-b border-[#f1f5f9] text-center">
                        <div className="flex flex-col items-center gap-1.5">
                          <div className="w-[60px] h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                            <div 
                              className={`h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)] ${i === 0 ? 'bg-gradient-to-r from-blue-600 to-blue-700' : 'bg-gradient-to-r from-slate-400 to-slate-600'}`} 
                              style={{ width: `${pct}%` }}
                            ></div>
                          </div>
                          <span className="text-[10px] font-semibold text-[#6b7280]">{sc.price_per_feature ? `${sc.price_per_feature} f/L` : 'N/A'}</span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              )}
              <tr className="animate-fadeIn">
                <td className="font-semibold p-3 border-b border-[#f1f5f9] text-[#374151]">
                  Overall score
                  {showWinner && (
                    <span className="ml-2 inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[10px] font-bold p-[4px_10px] rounded-[20px]">
                      {scorecard[scorecard.map(s => s.overall).indexOf(Math.max(...scorecard.map(s => s.overall)))].variant} wins
                    </span>
                  )}
                </td>
                {scorecard.map((sc, i) => (
                  <td key={i} className={`p-3 border-b border-[#f1f5f9] text-center ${showWinner && sc.overall === Math.max(...scorecard.map(s => s.overall)) ? 'bg-gradient-to-br from-[#f0fdf4] to-[#dcfce7]' : ''}`}>
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="w-[60px] h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                        <div 
                          className={`h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)] ${i === 0 ? 'bg-gradient-to-r from-blue-600 to-blue-700' : 'bg-gradient-to-r from-slate-400 to-slate-600'}`} 
                          style={{ width: `${sc.overall}%` }}
                        ></div>
                      </div>
                      <span className="text-[10px] font-semibold text-[#6b7280] font-bold">{sc.overall}/100</span>
                    </div>
                  </td>
                ))}
              </tr>
              {feature_table.reduce((acc: React.ReactNode[], row, idx, arr) => {
                const prevCat = idx > 0 ? arr[idx - 1].category : null;
                if (row.category !== prevCat) {
                  acc.push(
                    <tr key={`cat-${idx}`} className="bg-[#f1f5f9] font-bold text-[#1e293b] text-[11px] uppercase tracking-[0.5px]">
                      <td colSpan={scorecard.length + 1} className="p-2.5">{row.category}</td>
                    </tr>
                  );
                }
                acc.push(
                  <tr key={idx} className="transition-all duration-200 hover:bg-gradient-to-r hover:from-[#f0f9ff] hover:to-white animate-row">
                    <td className="p-3 border-b border-[#f1f5f9] font-semibold text-[#374151]">{row.feature}</td>
                    {row.values.map((v, i) => {
                      const isW = showWinner && row.winner_index !== null && i === row.winner_index;
                      const isL = showWinner && row.winner_index !== null && !v && row.values.filter(Boolean).length > 0;
                      return (
                        <td key={i} className={`p-3 border-b border-[#f1f5f9] text-center ${isW ? 'bg-gradient-to-br from-[#f0fdf4] to-[#dcfce7]' : isL ? 'bg-gradient-to-br from-[#fef2f2] to-[#fee2e2]' : ''}`}>
                          {v ? (
                            <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-br from-[#dcfce7] to-[#bbf7d0] text-[#16a34a] hover:scale-110 transition-all duration-200"><FaCheck size={12} /></div>
                          ) : (
                            <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] text-[#dc2626] hover:scale-110 transition-all duration-200"><FaMinus size={12} /></div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
                return acc;
              }, [])}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderScorecard = () => {
    if (!result) return null;
    const { scorecard, recommendation } = result;
    return (
      <div className="bg-white rounded-[20px] p-[24px] mb-[30px] shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300 animate-fadeInUp">
        <h3 className="text-[18px] font-bold text-[#1f2937] m-0 mb-1">Scorecard breakdown</h3>
        <p className="text-[12px] text-[#6b7280] mb-6">Scored against the union of all compared models' features · ML-weighted</p>
        
        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-5 mb-6">
          {scorecard.map((sc, i) => (
            <div key={i} className={`bg-[#f8fafc] rounded-[16px] p-[18px] border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)] ${sc.is_recommended ? 'border-2 border-blue-600 bg-gradient-to-br from-[#eff6ff] to-white' : 'border-[#e2e8f0]'}`}>
              {sc.is_recommended && <div className="inline-block bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] text-[10px] font-bold p-[4px_10px] rounded-[20px] mb-3">★ Recommended</div>}
              <div className="text-[12px] text-[#6b7280] mb-1">{sc.model.replace('TATA ', 'Tata ')} · {sc.oem}</div>
              <div className="text-[16px] font-bold text-[#1f2937] mb-3">{sc.variant}</div>
              <div className="flex items-baseline gap-1 mb-4">
                <span className="text-[36px] font-extrabold text-[#1f2937]">{sc.overall}</span>
                <span className="text-[14px] text-[#94a3b8]">/100</span>
              </div>
              
              <div className="flex flex-col gap-3 mb-4">
                {Object.entries(DIM_COLORS).map(([dim, clr]) => {
                  const val = sc.category_scores[dim] ?? 0;
                  return (
                    <div key={dim} className="flex items-center gap-2.5">
                      <span className="text-[10px] font-semibold text-[#6b7280] w-[70px]">{dim}</span>
                      <div className="flex-1 h-1.5 bg-[#e2e8f0] rounded-[999px] overflow-hidden">
                        <div 
                          className="h-full rounded-[999px] transition-all duration-600 ease-[cubic-bezier(0.4,0,0.2,1)]" 
                          style={{ width: `${val}%`, backgroundColor: clr }}
                        ></div>
                      </div>
                      <span className="text-[10px] font-semibold text-[#94a3b8] w-[30px] text-right">{val}</span>
                    </div>
                  );
                })}
              </div>
              
              <div className="flex flex-wrap gap-2 mt-3">
                {sc.buyer_tags?.map((tag, idx) => (
                  <span key={idx} className={`text-[9px] p-[4px_10px] rounded-[20px] font-semibold ${idx === 0 ? 'bg-[#e2e8f0] text-[#1f2937] border border-[#cbd5e1]' : 'bg-white text-[#6b7280] border border-[#e2e8f0]'}`}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="bg-gradient-to-br from-[#f0fdf4] to-[#dcfce7] border border-[#bbf7d0] rounded-[16px] p-[16px_20px] flex gap-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(34,197,94,0.15)]">
          <div className="w-10 h-10 bg-gradient-to-br from-[#bbf7d0] to-[#86efac] rounded-full flex items-center justify-center flex-shrink-0 animate-pulse">
            <FaTrophy className="text-[20px] text-[#16a34a]" />
          </div>
          <p className="text-[14px] text-[#166534] line-height-[1.5] m-0">
            {recommendation.reason}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1400px] mx-auto animate-fadeIn">
      <div className="bg-gradient-to-br from-white to-[#f8fafc] rounded-t-[20px] p-[20px_24px] flex items-center justify-between flex-wrap gap-4 shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300">
        <div className="flex items-center gap-4">
          <div className="w-[52px] h-[52px] bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] rounded-[16px] flex items-center justify-center animate-pulse">
            <SiTata className="text-[28px] text-blue-600" />
          </div>
          <div className="market-title-section">
            <h1 className="text-[22px] font-bold text-slate-800 m-0">Smart Model-to-Model Analyzer</h1>
            <p className="text-[12px] text-[#6b7280] m-0 mt-1">Tata anchored · Cross-OEM · Union-pool scoring · ML-powered</p>
          </div>
        </div>
        <button 
          onClick={() => setShowMlPanel(!showMlPanel)}
          className="flex items-center gap-2.5 bg-gradient-to-br from-[#faf5ff] to-[#f3e8ff] border border-[#e9d5ff] p-[8px_18px] rounded-[40px] cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(147,51,234,0.15)]"
        >
          <div className="w-2 h-2 bg-[#9333ea] rounded-full animate-pulse"></div>
          <span className="text-[12px] font-semibold text-[#6b21a5]">{mlInfo?.enabled ? 'ML powered' : 'Rule-based'}</span>
        </button>
      </div>

      {showMlPanel && mlInfo && (
        <div className="bg-gradient-to-br from-[#faf5ff] to-[#f3e8ff] border-l-4 border-[#9333ea] border-r border-b border-[#e9d5ff] rounded-b-[16px] p-[20px_24px] animate-slideDown">
          <h4 className="text-[14px] font-bold text-[#6b21a5] m-0 mb-4 tracking-[0.5px]">ML Engine details</h4>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[4px] p-[12px_16px] rounded-[12px] border border-[rgba(147,51,234,0.1)] hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_4px_12px_rgba(147,51,234,0.1)] transition-all duration-300">
              <div className="text-[10px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-1.5">Scoring</div>
              <div className="text-[14px] font-bold text-[#4c1d95]">{mlInfo.scoring || "Lasso + scarcity"}</div>
            </div>
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[4px] p-[12px_16px] rounded-[12px] border border-[rgba(147,51,234,0.1)] hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_4px_12px_rgba(147,51,234,0.1)] transition-all duration-300">
              <div className="text-[10px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-1.5">Hard-coded weights</div>
              <div className="text-[14px] font-bold text-[#4c1d95]">0 <FaCheck className="inline text-green-500 ml-1" size={10} /></div>
            </div>
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[4px] p-[12px_16px] rounded-[12px] border border-[rgba(147,51,234,0.1)] hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_4px_12px_rgba(147,51,234,0.1)] transition-all duration-300">
              <div className="text-[10px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-1.5">Lasso R²</div>
              <div className="text-[14px] font-bold text-[#4c1d95]">{mlInfo.lasso_r2}</div>
            </div>
            <div className="bg-[rgba(255,255,255,0.85)] backdrop-blur-[4px] p-[12px_16px] rounded-[12px] border border-[rgba(147,51,234,0.1)] hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_4px_12px_rgba(147,51,234,0.1)] transition-all duration-300">
              <div className="text-[10px] font-semibold text-[#7c3aed] uppercase tracking-[0.5px] mb-1.5">Buyer segments</div>
              <div className="text-[14px] font-bold text-[#4c1d95]">{mlInfo.buyer_segments}</div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-b-[20px] p-6 shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_25px_rgba(0,0,0,0.12)] transition-all duration-300 animate-fadeInUp">
        <div className="grid md:grid-cols-[1fr_auto_1fr_1fr] grid-cols-1 gap-6 items-end mb-6">
          {/* TATA */}
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[#1e40af] w-fit">Tata — fixed anchor</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Model</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={tataModel} onChange={handleTataModelChange} disabled={tataModels.length === 0 || loading}>
                  <option value="">Select Tata model</option>
                  {tataModels.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Variant</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={tataVariant} onChange={(e) => setTataVariant(e.target.value)} disabled={!tataModel || tataVariants.length === 0 || loading}>
                  <option value="">Select variant</option>
                  {tataVariants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="md:flex hidden justify-center text-[14px] font-bold text-[#94a3b8] pb-2">vs</div>

          {/* RIVAL 1 */}
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569] w-fit">Rival 1</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">OEM</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r1Oem} disabled={oems.length === 0 || loading} onChange={async (e) => {
                  setR1Oem(e.target.value); setR1Model(""); setR1Variant(""); setR1Variants([]);
                  if(e.target.value) setR1Models(await getModels(e.target.value)); else setR1Models([]);
                }}>
                  <option value="">Select</option>
                  {oems.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Model</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r1Model} disabled={!r1Oem || r1Models.length === 0 || loading} onChange={async (e) => {
                  setR1Model(e.target.value); setR1Variant("");
                  if(e.target.value) setR1Variants(await getVariants(r1Oem, e.target.value)); else setR1Variants([]);
                }}>
                  <option value="">Select</option>
                  {r1Models.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Variant</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r1Variant} disabled={!r1Model || r1Variants.length === 0 || loading} onChange={(e) => setR1Variant(e.target.value)}>
                  <option value="">Select</option>
                  {r1Variants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* RIVAL 2 */}
          <div className="flex flex-col">
            <div className="inline-block text-[10px] font-bold p-[4px_12px] rounded-[20px] mb-3 bg-gradient-to-r from-[#f1f5f9] to-[#e2e8f0] text-[#475569] w-fit">Rival 2 (optional)</div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3">
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">OEM</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r2Oem} disabled={oems.length === 0 || loading} onChange={async (e) => {
                  setR2Oem(e.target.value); setR2Model(""); setR2Variant(""); setR2Variants([]);
                  if(e.target.value) setR2Models(await getModels(e.target.value)); else setR2Models([]);
                }}>
                  <option value="">— none —</option>
                  {oems.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Model</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r2Model} disabled={!r2Oem || (r2Oem && r2Models.length === 0) || loading} onChange={async (e) => {
                  setR2Model(e.target.value); setR2Variant("");
                  if(e.target.value) setR2Variants(await getVariants(r2Oem, e.target.value)); else setR2Variants([]);
                }}>
                  <option value="">Select</option>
                  {r2Models.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="market-select-wrapper">
                <label className="block text-[10px] font-bold text-[#6b7280] uppercase tracking-[0.5px] mb-1.5">Variant</label>
                <select className="w-full p-2.5 text-[13px] border-2 border-[#e2e8f0] rounded-[12px] bg-[#f8fafc] cursor-pointer transition-all duration-300 hover:border-blue-500 focus:outline-none focus:border-blue-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:hover:border-[#e2e8f0]" value={r2Variant} disabled={!r2Model || (r2Model && r2Variants.length === 0) || loading} onChange={(e) => setR2Variant(e.target.value)}>
                  <option value="">Select</option>
                  {r2Variants.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-5 border-t border-[#e2e8f0] mt-2 md:flex-row flex-col">
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={hideCommon} onChange={(e) => setHideCommon(e.target.checked)} /> Hide common
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showWinner} onChange={(e) => setShowWinner(e.target.checked)} /> Highlight winner
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showPPF} onChange={(e) => setShowPPF(e.target.checked)} /> Show PPF
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600">
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showScoreNote} onChange={(e) => setShowScoreNote(e.target.checked)} /> How scores work
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600 ${showDisadvantages ? 'opacity-50 cursor-not-allowed' : ''}`}>
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showAdvantages} onChange={(e) => setShowAdvantages(e.target.checked)} disabled={showDisadvantages} /> Advantages
          </label>
          <label className={`flex items-center gap-2 cursor-pointer text-[13px] text-[#4b5563] transition-all duration-200 hover:text-blue-600 ${showAdvantages ? 'opacity-50 cursor-not-allowed' : ''}`}>
            <input type="checkbox" className="w-[18px] h-[18px] rounded-[6px] border-2 border-[#cbd5e1] cursor-pointer accent-blue-600 hover:scale-105" checked={showDisadvantages} onChange={(e) => setShowDisadvantages(e.target.checked)} disabled={showAdvantages} /> Disadvantages
          </label>
          
          <button 
            onClick={handleCompare}
            disabled={!isReady || loading}
            className="md:ml-auto md:w-fit w-full bg-gradient-to-br from-blue-600 to-blue-700 text-white border-none p-[10px_28px] rounded-[12px] font-semibold text-[14px] cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(37,99,235,0.3)] disabled:from-[#cbd5e1] disabled:to-[#94a3b8] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:shadow-none"
          >
            {loading ? 'Comparing...' : 'Compare →'}
          </button>
        </div>
      </div>

      {showScoreNote && (
        <div className="bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-l-4 border-blue-600 rounded-[16px] p-5 mb-6 flex gap-4 animate-slideDown">
          <FaInfoCircle className="text-[20px] text-blue-500 flex-shrink-0 animate-pulse" />
          <p className="m-0 text-[13px] text-[#475569] line-height-[1.5]">
            <strong className="text-[#1f2937]">Union-pool scoring:</strong> each variant is scored against the full set of features across <em>all</em> compared models. A feature absent from a model's listing counts as Not Available. 
            <br/><strong className="text-[#1f2937]">Feature weights</strong> come from Lasso regression on price data (features that predict higher price get higher weight), blended with <strong>scarcity</strong>. Near-duplicate feature names are de-duplicated by ML clustering.
          </p>
        </div>
      )}

      {error && (
        <div className="bg-gradient-to-br from-[#fef2f2] to-[#fee2e2] border-l-4 border-red-600 rounded-[16px] p-[14px_20px] mb-6 text-[#b91c1c] text-[14px] font-medium animate-shakeWarning">
          {error}
        </div>
      )}

      {result ? (
        <div className={loading ? 'relative opacity-60 pointer-events-none animate-[shimmer_1.5s_infinite]' : ''}>
          {renderSummary()}
          {renderScorecard()}
          {renderTable()}
        </div>
      ) : (
        <div className="text-center p-[60px_40px] bg-gradient-to-br from-[#f8fafc] to-[#f1f5f9] border-2 border-dashed border-[#cbd5e1] rounded-[20px] transition-all duration-300 hover:border-blue-600 hover:from-[#eff6ff] hover:to-[#dbeafe] group animate-fadeInUp mt-6">
          <div className="w-[80px] h-[80px] bg-gradient-to-br from-[#e2e8f0] to-[#cbd5e1] rounded-full flex items-center justify-center m-[0_auto_20px] transition-all duration-300 group-hover:from-blue-600 group-hover:to-blue-700 group-hover:scale-105">
            <SiTata className="text-[40px] text-[#64748b] transition-all duration-300 group-hover:text-white" />
          </div>
          <h3 className="text-[18px] font-bold text-[#1f2937] m-0 mb-2">Ready to compare</h3>
          <p className="text-[14px] text-[#6b7280] m-0">Select models and variants above, then click <strong className="text-[#1f2937]">Compare →</strong></p>
        </div>
      )}
    </div>
  );
};

export default MarketPositioning;

import React from 'react';
import { TrendingUp, Brain } from 'lucide-react';

interface ScenarioInputSectionProps {
  inputValue: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onRunSimulation: () => void;
  onPresetScenario: (scenarioText: string) => void;
  isLoading: boolean;
}

const ScenarioInputSection: React.FC<ScenarioInputSectionProps> = ({
  inputValue,
  onInputChange,
  onRunSimulation,
  onPresetScenario,
  isLoading
}) => {
  const presetScenarios = [
    {
      id: 'energy-crisis',
      text: 'Ukraine-Russia conflict escalates: EU imposes 25% import tariffs on Russian energy, Black Sea shipping routes partially blocked for 90 days.',
      label: 'Energy Crisis'
    },
    {
      id: 'supply-shock',
      text: 'Sudden 50% drop in raw material imports from Southeast Asia due to port strikes and container shortages lasting 4–6 weeks.',
      label: 'Supply Shock'
    },
    {
      id: 'currency-shock',
      text: '15–20% devaluation of key emerging market currencies (TRY, ZAR, BRL, ARS) within one month, significantly impacting export receivables.',
      label: 'Currency Shock'
    }
  ];

  return (
    <section
      id="SCEN_inputSection"
      className="bg-white rounded-[2rem] p-4 sm:p-6 shadow-slate-200/40  transition-all duration-500"
    >
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <TrendingUp className="text-emerald-500 w-5 h-5" />
          <label className="block text-lg font-black text-slate-400  uppercase tracking-[0.2em]">
            Scenario Simulator
          </label>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 sm:gap-0">
        <textarea
          id="SCEN_scenarioInput"
          value={inputValue}
          onChange={onInputChange}
          className="flex-1 bg-slate-50 text-gray-500  border border-slate-200 rounded-tl-xl sm:rounded-l-xl rounded-tr-xl sm:rounded-tr-none p-4 text-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all placeholder:text-slate-400 resize-none h-[10vh] min-h-[80px] custom-scrollbar"
          placeholder="Describe a tactical scenario (market disruption, geopolitical event, supply chain shock, currency crisis, etc.)..."
          rows={2}
          disabled={isLoading}
        />
        <button
          id="SCEN_runBtn"
          onClick={onRunSimulation}
          disabled={isLoading || !inputValue.trim()}
          className="bg-gradient-to-br from-emerald-600 to-green-500   h-[10vh] min-h-[80px] text-white font-bold px-6 py-4 rounded-br-xl rounded-bl-xl sm:rounded-l-none sm:rounded-r-xl flex items-center justify-center gap-2 shadow-lg shadow-teal-600/20 hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 text-base min-w-[140px] sm:min-w-[180px]"
        >
          <Brain className="w-6 h-6" />
          <span>Analyze</span>
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2.5">
        {presetScenarios.map((scenario) => (
          <button
            key={scenario.id}
            type="button"
            onClick={() => onPresetScenario(scenario.text)}
            disabled={isLoading}
            className="bg-slate-100 hover:cursor-pointer hover:border-green-400 hover:bg-green-50 hover:text-primary px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {scenario.label}
          </button>
        ))}
      </div>
    </section>
  );
};

export default ScenarioInputSection;
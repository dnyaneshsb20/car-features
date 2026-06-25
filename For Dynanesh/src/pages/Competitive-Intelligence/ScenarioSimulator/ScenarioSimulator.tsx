import React, { useState } from 'react';
import ScenarioInputSection from './ScenarioInputSection';
import ScenarioLoadingState from './ScenarioLoadingState'; 
import ScenarioResultSection from './ScenarioResultSection'; 
import ScenarioErrorMessage from './ScenarioErrorMessage'; 

// Types
export interface ScenarioData {
  summary: string;
  revenueImpact: string;
  supplyChainRisk: string;
  marketStability: string;
  strategies: string[];
  risks: string[];
}

const ScenarioSimulator: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [scenarioData, setScenarioData] = useState<ScenarioData | null>(null);
  const [inputValue, setInputValue] = useState('');

  const DEFAULT_ENDING = ` how it is impacting tata motors in India ?`;

  const SCEN_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

  // Call Gemini API
  const callGemini = async (prompt: string): Promise<ScenarioData> => {
    if (!SCEN_API_KEY) {
      throw new Error("Missing Gemini API Key");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`;

    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        response_mime_type: "application/json",
        temperature: 0.2,
        topP: 0.95
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': SCEN_API_KEY
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error?.message || `HTTP ${res.status}`);
    }

    const json = await res.json();
    let text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!text) throw new Error("No content returned");

    text = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();

    return JSON.parse(text);
  };

  // Run simulation
  const runSimulation = async () => {
    const userInput = inputValue.trim();
    if (!userInput) return;

    setIsLoading(true);
    setHasError(false);
    setScenarioData(null);

    try {
      const prompt = `You are an expert strategic intelligence analyst with deep experience in geopolitical, supply chain, and macroeconomic risk assessment.

      Analyze the following scenario and provide structured impact assessment.

      Scenario: "${userInput}"

      Return exactly this JSON structure:

      {
        "summary": "2–3 sentence concise executive summary of key implications",
        "revenueImpact": "Percentage string e.g. '-38%' or '+12%' or 'Neutral'",
        "supplyChainRisk": "One of: Low, Medium, High, Critical",
        "marketStability": "One of: Stable, Volatile, Unstable",
        "strategies": ["Short, actionable mitigation 1", "Mitigation 2", "Mitigation 3"],
        "risks": ["Most critical threat 1", "Threat 2", "Threat 3"]
      }

      ${DEFAULT_ENDING}`;

      const data = await callGemini(prompt);
      setScenarioData(data);

    } catch (err: any) {
      setHasError(true);
      setErrorMessage(
        `Analysis failed: ${err.message || 'API error'}`
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section data-screen="ScenarioSimulator" className="screen">
      <div className="   bg-white overflow-y-auto h-full">
        <main className="max-w-full mx-auto px-2 pb-12 space-y-1">

          <ScenarioInputSection
            inputValue={inputValue}
            onInputChange={(e) => setInputValue(e.target.value)}
            onRunSimulation={runSimulation}
            onPresetScenario={(text) => setInputValue(text)}
            isLoading={isLoading}
          />

          {isLoading && <ScenarioLoadingState />}

          {hasError && (
            <ScenarioErrorMessage
              message={errorMessage}
              onDismiss={() => setHasError(false)}
            />
          )}

          {scenarioData && !isLoading && !hasError && (
            <ScenarioResultSection data={scenarioData} />
          )}

        </main>
      </div>
    </section>
  );
};

export default ScenarioSimulator;

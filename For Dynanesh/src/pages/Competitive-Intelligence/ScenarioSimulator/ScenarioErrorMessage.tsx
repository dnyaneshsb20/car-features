import React from 'react';

interface ScenarioErrorMessageProps {
  message: string;
  onDismiss: () => void;
}

const ScenarioErrorMessage: React.FC<ScenarioErrorMessageProps> = ({ 
  message, 
  onDismiss 
}) => {
  return (
    <div
      id="SCEN_errorMessage"
      className="bg-rose-50  border border-rose-200  p-5 rounded-2xl text-rose-700  text-sm font-medium text-center mt-6"
    >
      {message}
      <br />
      <small className="text-rose-400/80">
        Please try again or check your API key and quota.
      </small>
      <button
        onClick={onDismiss}
        className="ml-4 text-xs bg-rose-100 hover:bg-rose-200  px-3 py-1 rounded-lg transition-colors"
      >
        Dismiss
      </button>
    </div>
  );
};

export default ScenarioErrorMessage;
import React, { useState } from 'react';
import { Bot } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';
import ChatbotModal from './ChatbotModal';

const FloatingChatButton: React.FC = () => {
  const [isChatOpen, setIsChatOpen] = useState(false);

  const handleClick = () => {
    setIsChatOpen(true);
  };

  return (
    <>
      <ChatbotModal isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
      <TooltipProvider>
        <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={handleClick}
            className="fixed bottom-6 right-6 z-[9999] group"
            aria-label="Open SPIRO AI"
          >
            {/* Pulsing rings animation with gradient colors */}
            <div className="absolute inset-0 rounded-full">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-blue-500 to-green-500 opacity-25 animate-ping" />
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-blue-500 to-green-500 opacity-20 animate-ping animation-delay-200" />
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-blue-500 to-green-500 opacity-15 animate-ping animation-delay-400" />
            </div>
            
            {/* Main button with gradient background */}
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-green-500 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110">
              <Bot className="h-6 w-6" />
              
              {/* Notification dot */}
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-500 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-orange-500"></span>
              </span>
            </div>
          </button>
        </TooltipTrigger>
        <TooltipContent side="left" className="bg-foreground text-background border-0 z-[9999]">
          <p>Need help?<br />Click to open SPIRO AI Assistant</p>
        </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </>
  );
};

export default FloatingChatButton;
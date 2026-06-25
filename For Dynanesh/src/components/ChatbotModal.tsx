import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, Loader2, PanelLeft, X } from 'lucide-react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/dialog';
import { Button } from '../components/button';
import { Input } from '../components/input';
import { ScrollArea } from '../components/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '../components/avatar';
import { Badge } from '../components/badge';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  category?: string;
}

interface QnAItem {
  question: string;
  answer: string;
}

interface ChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  context?: {
    type: 'news';
    company: string;
    category: string;
    newsTitle: string;
    newsDescription: string;
    newsSource: string;
    sentiment: string;
    impact: string;
    qna?: QnAItem[];
  };
}

const ChatbotModal: React.FC<ChatbotModalProps> = ({ isOpen, onClose, context }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  // Get user data from Redux store
  const user = useSelector((state: RootState) => state.user);

  function getInitials(givenName: string = "", surname: string = "") {
    const firstInitial = givenName[0]?.toUpperCase() || "";
    const lastInitial = surname[0]?.toUpperCase() || "";
    return `${firstInitial}${lastInitial}` || "U";
  }

  function getColorFromName(name: string) {
    const colors = ["bg-red-500", "bg-blue-500", "bg-green-500", "bg-yellow-500", "bg-purple-600"];
    const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[hash % colors.length];
  }

  // Extract user data
  const firstName = user?.givenName || "";
  const lastName = user?.surname || "";
  const photoUrl = user?.photoUrl || "";
  const initials = getInitials(firstName, lastName);
  const avatarColor = getColorFromName(`${firstName} ${lastName}`);

  const getInitialMessage = (): string => {
    if (context?.type === 'news') {
      return `I'm analyzing the news about **${context.company}**:\n\n"${context.newsTitle}"\n\nThis ${context.sentiment} news indicates a ${context.impact.toLowerCase()} impact. The company operates in the ${context.category} sector.\n\nWhat would you like to know about this situation? I can help you understand:\n• The root causes of this issue\n• Potential impact on Tata Motors\n• Mitigation strategies\n• Alternative suppliers or solutions`;
    }
    return 'Hello! I\'m your Tata Motors AI Assistant. I can synthesize information from recent news to answer your questions. How can I help?';
  };

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: getInitialMessage(),
      sender: 'bot',
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setMessages([
        {
          id: '1',
          text: getInitialMessage(),
          sender: 'bot',
          timestamp: new Date(),
        },
      ]);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, context?.company]);

  // ✅ General FAQs (shown when no specific news context)
  const generalFaqs = [
    { 
      id: '1', 
      question: 'What is SPIRO AI?', 
      answer: 'SPIRO AI is a Smart Platform for Intelligence, Risk & Opportunities that helps monitor and analyze business risks and opportunities in real-time.' 
    },
    { 
      id: '2', 
      question: 'How does risk scoring work?', 
      answer: 'Risk scoring evaluates severity, likelihood, and business impact to generate scores from 0-100, categorized as low, medium, high, or critical.' 
    },
    { 
      id: '3', 
      question: 'What sources does SPIRO monitor?', 
      answer: 'SPIRO monitors news articles, research publications, and marketplace data to provide comprehensive intelligence coverage.' 
    },
    { 
      id: '4', 
      question: 'How often is data updated?', 
      answer: 'Data is updated in real-time as new information becomes available from our monitored sources.' 
    },
    { 
      id: '5', 
      question: 'Can I filter by date range?', 
      answer: 'Yes, you can filter data by predefined periods (1d, 7d, 30d, 6m, 1y) or set a custom date range.' 
    },
  ];

  // ✅ Determine which Q&A to show (API Q&A takes priority)
  const displayQnA = context?.qna && context.qna.length > 0 
    ? context.qna.map((item, idx) => ({
        id: `qna-${idx}`,
        question: item.question,
        answer: item.answer,
      }))
    : generalFaqs;

  useEffect(() => {
    if (scrollAreaRef.current) {
      const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
  }, [messages, isTyping]);

  const handleSendMessage = async (messageText: string) => {
    if (!messageText.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: messageText,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMessage('');
    setIsTyping(true);

    try {
      const response = await fetch('https://tml-az-dev-cv-ori-be-app.azurewebsites.net/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: messageText,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`API error: ${response.status} - ${errorData.detail || 'Unknown error'}`);
      }

      const data = await response.json();

      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: data.text || "Sorry, I didn't get a valid response.",
        sender: 'bot',
        timestamp: new Date(),
        category: data.category,
      };
      setMessages((prev) => [...prev, botResponse]);
    } catch (error) {
      console.error('Failed to fetch bot response:', error);
      const errorResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: `Sorry, I am having trouble connecting to the server. ${error}`,
        sender: 'bot',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorResponse]);
    } finally {
      setIsTyping(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(inputMessage);
    }
  };

  const formatCategory = (category: string = '') => {
    return category
      .replace(/_/g, ' ')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl w-full h-[85vh] p-0 flex flex-col gap-0">
        <DialogHeader className="px-4 py-3 border-b">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="h-8 w-8 shrink-0"
              title="Toggle chat history"
            >
              <PanelLeft className="h-5 w-5" />
            </Button>

            <div className="flex items-center gap-3 flex-1 justify-center">
              <div className="text-center">
                <DialogTitle className="text-base">
                  <span className="bg-gradient-to-r from-blue-600 to-green-600 bg-clip-text text-transparent font-bold">
                    SPIRO AI Assistant
                  </span>
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  {context ? `Analyzing: ${context.company}` : 'Risk Intelligence Support'}
                </p>
              </div>
            </div>

            {/* Placeholder to balance the layout */}
            <div className="h-8 w-8 shrink-0"></div>
          </div>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden relative">
          {isSidebarOpen && (
            <>
              <div 
                className="absolute inset-0 bg-black/20 z-10 backdrop-blur-sm"
                onClick={() => setIsSidebarOpen(false)}
              />
              
              <div className="absolute left-0 top-0 bottom-0 w-80 bg-background border-r shadow-lg z-20 flex flex-col">
                <div className="flex items-center justify-between px-4 py-1 border-b">
                  <h3 className="font-semibold text-sm">Chat History</h3>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsSidebarOpen(false)}
                    className="h-8 w-8"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <ScrollArea className="flex-1 px-4">
                  <div className="space-y-2 py-4">
                    <div className="text-center text-muted-foreground py-8">
                      <p className="text-sm">No previous conversations</p>
                      <p className="text-xs mt-2">Your chat history will appear here</p>
                    </div>
                  </div>
                </ScrollArea>
              </div>
            </>
          )}

          <div className="flex-1 flex flex-col border-r">
            <ScrollArea ref={scrollAreaRef} className="flex-1 px-4">
              <div className="space-y-4 py-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex items-start gap-3 ${
                      message.sender === 'user' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <Avatar className="h-8 w-8">
                      {message.sender === 'user' ? (
                        <>
                          <AvatarImage src={photoUrl} alt="User" className="h-full w-full object-cover" />
                          <AvatarFallback className={`flex items-center justify-center text-white font-bold ${avatarColor}`}>
                            {initials}
                          </AvatarFallback>
                        </>
                      ) : (
                        <AvatarFallback className="bg-gradient-to-br from-blue-600 to-green-500">
                          <Bot className="h-4 w-4 text-white" />
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div
                      className={`flex flex-col max-w-[80%] rounded-lg px-3 py-2 ${
                        message.sender === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted'
                      }`}
                    >
                      <p 
                        className="text-sm whitespace-pre-line" 
                        dangerouslySetInnerHTML={{ 
                          __html: message.text
                            .replace(/\n/g, '<br />')
                            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                            .replace(/•/g, '&#8226;') 
                        }}
                      />
                      
                      {message.sender === 'bot' && message.category && (
                        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-black/10 dark:border-white/10">
                          <Badge variant="secondary">{formatCategory(message.category)}</Badge>
                        </div>
                      )}

                      <p className="text-xs opacity-70 mt-2 text-right">
                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}
                {isTyping && (
                  <div className="flex items-start gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-gradient-to-br from-blue-600 to-green-500">
                        <Bot className="h-4 w-4 text-white" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="bg-muted rounded-lg px-3 py-2">
                      <div className="flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span className="text-sm">Typing...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            <div className="border-t px-4 py-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage(inputMessage);
                }}
                className="flex gap-2"
              >
                <Input
                  ref={inputRef}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask me anything about risks and opportunities..."
                  className="flex-1"
                  disabled={isTyping}
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!inputMessage.trim() || isTyping}
                  className="bg-gradient-to-br from-blue-600 to-green-500 hover:from-blue-700 hover:to-green-600 text-white"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            </div>
          </div>

          {/* ✅ Q&A Panel - Shows API Q&A or General FAQs */}
          <div className="w-80 bg-muted/20 p-4">
            <div className="mb-2 pb-2 border-b-2 border-primary/30">
              <h3 className="text-lg font-bold text-foreground">
                Quick Suggestions
              </h3>
            </div>
            <ScrollArea className="h-full">
              <div className="space-y-4 pr-2">
                {displayQnA.map((item) => (
                  <div key={item.id} className="pb-4 border-b border-border/50 last:border-0">
                    <h4 className="text-sm font-medium text-foreground mb-2">
                      {item.question}
                    </h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {item.answer}
                    </p>
                  </div>
                ))}
              </div>
              
              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 mb-8 mt-4">
                <p className="text-xs text-muted-foreground mb-2">
                  <strong>Pro tip:</strong> {context?.qna && context.qna.length > 0 
                    ? 'These questions are specific to this news article. Type your own for more insights.'
                    : 'Click any suggestion above or type your own question below.'
                  }
                </p>
                <p className="text-xs text-muted-foreground">
                  I can help with risk analysis, supply chain monitoring, and strategic insights.
                </p>
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ChatbotModal;
/**
 * ⚠️ DEPRECATED - DO NOT USE
 * 
 * This file has been fully migrated to the new routing structure:
 * 
 * - Date helpers → src/utils/utils.ts
 * - Subheader (filters/tabs/scroll) → src/components/Subheader.tsx
 * - Layout (Header + Subheader + Footer) → src/components/Layout.tsx
 * - Content rendering → src/pages/RiskIntelligence.tsx
 * - Routing → src/App.tsx
 * 
 * This file can be safely deleted , as of now just commenting out the content.
 */




// import React, { useState, useEffect } from "react";
// import {Tabs,TabsContent,TabsList,TabsTrigger} from "../components/tabs";
// import {Card,CardContent,CardDescription,CardHeader,CardTitle} from "../components/card";
// import Header from "./Header";
// import EventsPanel from "./EventsPanel";
// import MetricsCards from "./MetricsCards";
// import CategoryAnalyticsCharts from "./CategoryAnalyticsCharts";
// import HeatMap from "./Heatmap";
// import FloatingChatButton from "./FloatingChatButton";
// import Footer from "./Footer";
// import { Calendar, X, ChevronDown } from "lucide-react";

// // Helper function to format dates as YYYY-MM-DD
// const formatDateForAPI = (date: Date): string => {
//   const year = date.getFullYear();
//   const month = String(date.getMonth() + 1).padStart(2, '0');
//   const day = String(date.getDate()).padStart(2, '0');
//   return `${year}-${month}-${day}`;
// };

// // Helper function to calculate date range based on days back
// const getDateRange = (daysBack: number): { start: string; end: string } => {
//   const end = new Date();
//   const start = new Date();
//   start.setDate(start.getDate() - daysBack);
  
//   return {
//     start: formatDateForAPI(start),
//     end: formatDateForAPI(end),
//   };
// };

// type TabValue = '1d' | '7d' | '30d' | '6m' | '1y' | 'custom';

// const Dashboard: React.FC = () => {
//   const [daysBack, setDaysBack] = useState<number>(7);
//   const [activeTab, setActiveTab] = useState<TabValue>('7d');

//   // Add scroll state
//   const [isScrolled, setIsScrolled] = useState(false);
//   const [isNavHovered, setIsNavHovered] = useState(false);
  
//   // Add date range state
//   const [dateFrom, setDateFrom] = useState<string>('');
//   const [dateTo, setDateTo] = useState<string>('');
//   const [isCustomDateRange, setIsCustomDateRange] = useState<boolean>(false);
//   const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  
//   // Add API date range state - Initialize with today's date
//   const initialDateRange = getDateRange(7);
//   const [apiDateFrom, setApiDateFrom] = useState<string>(initialDateRange.start);
//   const [apiDateTo, setApiDateTo] = useState<string>(initialDateRange.end);
  
//   // Add source state
//   const [activeSource, setActiveSource] = useState<'news' | 'research' | 'competitive'>('news');
  
//   // Separate filters for Risk and Opportunity
//   const [riskSeverityFilters, setRiskSeverityFilters] = useState<Array<'low' | 'medium' | 'high' | 'critical'>>(['critical', 'high', 'medium', 'low']);
//   const [opportunitySeverityFilters, setOpportunitySeverityFilters] = useState<Array<'fair' | 'good' | 'excellent' | 'outstanding'>>(['outstanding', 'excellent', 'good', 'fair']);

//   // Scroll detection with debouncing to prevent flickering
//   useEffect(() => {
//     let timeoutId: number;
    
//     const handleScroll = () => {
//       clearTimeout(timeoutId);
      
//       timeoutId = setTimeout(() => {
//         const scrollThreshold = 150;
//         const currentScrollY = window.scrollY;
        
//         if (currentScrollY > scrollThreshold && !isScrolled) {
//           setIsScrolled(true);
//         } else if (currentScrollY < scrollThreshold - 50 && isScrolled) {
//           setIsScrolled(false);
//         }
//       }, 50);
//     };

//     window.addEventListener('scroll', handleScroll, { passive: true });
//     return () => {
//       clearTimeout(timeoutId);
//       window.removeEventListener('scroll', handleScroll);
//     };
//   }, [isScrolled]);

//   // Update API dates when daysBack or custom date range changes
//   useEffect(() => {
//     if (isCustomDateRange && dateFrom && dateTo) {
//       setApiDateFrom(dateFrom);
//       setApiDateTo(dateTo);
//     } else {
//       const range = getDateRange(daysBack);
//       setApiDateFrom(range.start);
//       setApiDateTo(range.end);
//     }
//   }, [daysBack, dateFrom, dateTo, isCustomDateRange]);

//   const handleTabChange = (val: string) => {
//     const map: Record<string, number> = { '1d': 1, '7d': 7, '30d': 30, '6m': 180, '1y': 365 };
//     const nextDays = map[val] || 1;
//     setActiveTab(val as TabValue);
//     setDaysBack(nextDays);
    
//     setIsCustomDateRange(false);
//     setDateFrom('');
//     setDateTo('');
//     setShowDatePicker(false);
//   };

//   const handleDateFromChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     setDateFrom(e.target.value);
//   };

//   const handleDateToChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     setDateTo(e.target.value);
//   };

//   const handleApplyDateRange = () => {
//     if (dateFrom && dateTo) {
//       setIsCustomDateRange(true);
//       setShowDatePicker(false);
//       setActiveTab('custom');
//     }
//   };

//   const handleClearDateRange = () => {
//     setDateFrom('');
//     setDateTo('');
//     setIsCustomDateRange(false);
//     setDaysBack(7);
//     setActiveTab('7d');
//     setShowDatePicker(false);
//   };

//   // Handle source change
//   const handleSourceChange = (source: 'news' | 'research' | 'competitive') => {
//     setActiveSource(source);
//   };

//   // Handle risk severity button click
//   const handleRiskSeverityButtonClick = (severity: 'critical' | 'high' | 'medium' | 'low', isCtrlClick?: boolean) => {
//     if (isCtrlClick) {
//       setRiskSeverityFilters((prev) => {
//         if (prev.includes(severity)) {
//           const newFilters = prev.filter(s => s !== severity);
//           return newFilters.length === 0 ? ['critical', 'high', 'medium', 'low'] : newFilters;
//         } else {
//           return [...prev, severity];
//         }
//       });
//     } else {
//       setRiskSeverityFilters((prev) => {
//         if (prev.length === 1 && prev[0] === severity) {
//           return ['critical', 'high', 'medium', 'low'];
//         }
//         return [severity];
//       });
//     }
//   };

//   // Handle opportunity severity button click
//   const handleOpportunitySeverityButtonClick = (severity: 'outstanding' | 'excellent' | 'good' | 'fair', isCtrlClick?: boolean) => {
//     if (isCtrlClick) {
//       setOpportunitySeverityFilters((prev) => {
//         if (prev.includes(severity)) {
//           const newFilters = prev.filter(s => s !== severity);
//           return newFilters.length === 0 ? ['outstanding', 'excellent', 'good', 'fair'] : newFilters;
//         } else {
//           return [...prev, severity];
//         }
//       });
//     } else {
//       setOpportunitySeverityFilters((prev) => {
//         if (prev.length === 1 && prev[0] === severity) {
//           return ['outstanding', 'excellent', 'good', 'fair'];
//         }
//         return [severity];
//       });
//     }
//   };

//   const getDateRangeDisplay = (): string => {
//     if (isCustomDateRange && dateFrom && dateTo) {
//       return `${dateFrom} to ${dateTo}`;
//     }
//     return '';
//   };

//   const getCompactDateDisplay = (): string => {
//     if (isCustomDateRange && dateFrom && dateTo) {
//       const formatDate = (dateStr: string) => {
//         const date = new Date(dateStr);
//         return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
//       };
//       return `${formatDate(dateFrom)} - ${formatDate(dateTo)}`;
//     }
    
//     switch (activeTab) {
//       case '1d': return 'Today';
//       case '7d': return 'Last 7 Days';
//       case '30d': return 'Last 30 Days';
//       case '6m': return 'Last 6 Months';
//       case '1y': return 'Last Year';
//       default: return 'Custom Date';
//     }
//   };

//   const getCompactSourceDisplay = (): string => {
//     switch (activeSource) {
//       case 'news': return 'News Insights';
//       case 'research': return 'Research Desk';
//       case 'competitive': return 'Competitive Intelligence';
//       default: return 'News Insights';
//     }
//   };

//   const renderOverview = () => (
//     <>
//       <MetricsCards
//         onRiskBarClick={handleRiskSeverityButtonClick}
//         onOpportunityBarClick={handleOpportunitySeverityButtonClick}
//         activeRiskSeverities={riskSeverityFilters}
//         activeOpportunitySeverities={opportunitySeverityFilters}
//         //activeSource={activeSource}
//         dateFrom={apiDateFrom}
//         dateTo={apiDateTo}
//       />

//       <EventsPanel 
//         dateFrom={apiDateFrom}  
//         dateTo={apiDateTo}      
//         riskSeverities={riskSeverityFilters}
//         onToggleRiskSeverity={handleRiskSeverityButtonClick}
//         opportunitySeverities={opportunitySeverityFilters}
//         onToggleOpportunitySeverity={handleOpportunitySeverityButtonClick}
//       />

//       <CategoryAnalyticsCharts 
//         dateFrom={apiDateFrom}
//         dateTo={apiDateTo}
//       />

//       {/* Heat Map Cards */}
//       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
//         <Card className="h-[500px]">
//           <CardHeader className="pb-3">
//             <CardTitle>Risk Heat Map</CardTitle>
//             <CardDescription>
//               Geographical distribution of risk intensity (Zoom in to explore regions)
//             </CardDescription>
//           </CardHeader>
//           <CardContent className="h-[400px] p-0">
//             <HeatMap mode="risk" />
//           </CardContent>
//         </Card>

//         <Card className="h-[500px]">
//           <CardHeader className="pb-3">
//             <CardTitle>Opportunity Potential Map</CardTitle>
//             <CardDescription>
//               Geographical distribution of opportunity potential (Zoom in to explore regions)
//             </CardDescription>
//           </CardHeader>
//           <CardContent className="h-[400px] p-0">
//             <HeatMap mode="opportunity" />
//           </CardContent>
//         </Card>
//       </div>
//     </>
//   );

//   return (
//     <div className="min-h-screen bg-background flex flex-col">
//       <Header />
//       <FloatingChatButton />

//       <Tabs value={isCustomDateRange ? 'custom' : activeTab} onValueChange={handleTabChange}>
//         {/* Sticky TabsList Container - Compressed on Scroll */}
//         <div
//           className={`sticky z-40 bg-background border-b transition-all duration-300 ${
//             isScrolled && !isNavHovered ? 'shadow-sm' : 'shadow-md'
//           }`}
//           style={{
//             top: '64px',
//           }}
//           onMouseEnter={() => setIsNavHovered(true)}
//           onMouseLeave={() => setIsNavHovered(false)}
//         >
//           {/* Expanded View */}
//           <div
//             className={`transition-all duration-300 ${
//               isScrolled && !isNavHovered ? 'max-h-0 opacity-0' : 'max-h-32 opacity-100'
//             }`}
//           >
//             <div className="flex justify-between items-center py-3 px-8 gap-4">
//               {/* Left: Time Period Tabs with Custom Date Button */}
//               <div className="flex items-center gap-3">
//                 <TabsList className="rounded-full bg-muted p-1 shadow-sm">
//                   <TabsTrigger
//                     value="1d"
//                     className={`rounded-full px-3 py-1.5 text-sm ${
//                       !isCustomDateRange && activeTab === '1d' ? 'bg-primary text-primary-foreground' : ''
//                     }`}
//                   >
//                     Today
//                   </TabsTrigger>
//                   <TabsTrigger
//                     value="7d"
//                     className={`rounded-full px-3 py-1.5 text-sm ${
//                       !isCustomDateRange && activeTab === '7d' ? 'bg-primary text-primary-foreground' : ''
//                     }`}
//                   >
//                     7 Days
//                   </TabsTrigger>
//                   <TabsTrigger
//                     value="30d"
//                     className={`rounded-full px-3 py-1.5 text-sm ${
//                       !isCustomDateRange && activeTab === '30d' ? 'bg-primary text-primary-foreground' : ''
//                     }`}
//                   >
//                     30 Days
//                   </TabsTrigger>
//                   <TabsTrigger
//                     value="6m"
//                     className={`rounded-full px-3 py-1.5 text-sm ${
//                       !isCustomDateRange && activeTab === '6m' ? 'bg-primary text-primary-foreground' : ''
//                     }`}
//                   >
//                     6 Months
//                   </TabsTrigger>
//                   <TabsTrigger
//                     value="1y"
//                     className={`rounded-full px-3 py-1.5 text-sm ${
//                       !isCustomDateRange && activeTab === '1y' ? 'bg-primary text-primary-foreground' : ''
//                     }`}
//                   >
//                     1 Year
//                   </TabsTrigger>
//                 </TabsList>

//                 {/* Custom Date Range Button/Badge */}
//                 <div className="relative">
//                   {isCustomDateRange ? (
//                     <div className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-sm">
//                       <Calendar className="h-4 w-4" />
//                       <span className="text-sm font-medium">{getDateRangeDisplay()}</span>
//                       <button
//                         onClick={handleClearDateRange}
//                         className="ml-1 hover:bg-primary-foreground/20 rounded-full p-0.5 transition-colors"
//                       >
//                         <X className="h-3.5 w-3.5" />
//                       </button>
//                     </div>
//                   ) : (
//                     <button
//                       onClick={() => setShowDatePicker(!showDatePicker)}
//                       className="flex items-center gap-2 px-4 py-2 rounded-full border-2 border-dashed border-muted-foreground/30 hover:border-muted-foreground/50 hover:bg-muted/50 transition-all"
//                     >
//                       <Calendar className="h-4 w-4 text-muted-foreground" />
//                       <span className="text-sm font-medium text-muted-foreground">Custom Date</span>
//                     </button>
//                   )}

//                   {/* Dropdown Date Picker - Fixed positioning */}
//                   {showDatePicker && !isCustomDateRange && (
//                     <>
//                       {/* Backdrop to close when clicking outside */}
//                       <div 
//                         className="fixed inset-0 z-40"
//                         onClick={() => setShowDatePicker(false)}
//                       />
                      
//                       {/* Date Picker Popup */}
//                       <div className="absolute top-full left-0 mt-2 bg-background border rounded-xl shadow-xl p-4 z-50 min-w-[320px]">
//                         <div className="space-y-3">
//                           <div className="flex items-center gap-2 text-sm font-semibold text-foreground pb-2 border-b">
//                             <Calendar className="h-4 w-4" />
//                             Select Date Range
//                           </div>
                          
//                           <div className="space-y-2">
//                             <label className="text-xs font-medium text-muted-foreground">From Date</label>
//                             <input
//                               type="date"
//                               value={dateFrom}
//                               onChange={handleDateFromChange}
//                               className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
//                             />
//                           </div>

//                           <div className="space-y-2">
//                             <label className="text-xs font-medium text-muted-foreground">To Date</label>
//                             <input
//                               type="date"
//                               value={dateTo}
//                               onChange={handleDateToChange}
//                               className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
//                             />
//                           </div>

//                           <div className="flex gap-2 pt-2">
//                             <button
//                               onClick={handleApplyDateRange}
//                               disabled={!dateFrom || !dateTo}
//                               className="flex-1 px-4 py-2 bg-gradient-to-br from-blue-600 to-green-500 text-white rounded-lg text-sm font-medium hover:from-blue-700 hover:to-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
//                             >
//                               Apply
//                             </button>
//                             <button
//                               onClick={() => setShowDatePicker(false)}
//                               className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-secondary/80 transition-colors"
//                             >
//                               Cancel
//                             </button>
//                           </div>
//                         </div>
//                       </div>
//                     </>
//                   )}
//                 </div>
//               </div>

//               {/* Right: Source Tabs */}
//               <div className="flex gap-1 bg-gradient-to-r from-blue-600/10 to-green-500/10 p-1 rounded-full shadow-sm border border-blue-600/20">
//                 <button
//                   onClick={() => handleSourceChange('news')}
//                   className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
//                     activeSource === 'news'
//                       ? 'bg-gradient-to-br from-blue-600 to-green-500 text-white shadow-sm'
//                       : 'text-foreground/70 hover:text-foreground hover:bg-white/50'
//                   }`}
//                 >
//                   News Insights
//                 </button>
//                 <button
//                   onClick={() => handleSourceChange('research')}
//                   className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
//                     activeSource === 'research'
//                       ? 'bg-gradient-to-br from-blue-600 to-green-500 text-white shadow-sm'
//                       : 'text-foreground/70 hover:text-foreground hover:bg-white/50'
//                   }`}
//                 >
//                   Research Desk
//                 </button>
//                 <button
//                   onClick={() => handleSourceChange('competitive')}
//                   className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
//                     activeSource === 'competitive'
//                       ? 'bg-gradient-to-br from-blue-600 to-green-500 text-white shadow-sm'
//                       : 'text-foreground/70 hover:text-foreground hover:bg-white/50'
//                   }`}
//                 >
//                   Competitive Intelligence
//                 </button>
//               </div>
//             </div>
//           </div>

//           {/* Compressed View - Shows when scrolled */}
//           <div 
//             className={`transition-all duration-300 overflow-hidden ${
//               isScrolled && !isNavHovered ? 'max-h-14 opacity-100' : 'max-h-0 opacity-0'
//             }`}
//           >
//             <div className="flex justify-between items-center py-2 px-8">
//               <div className="flex items-center gap-4">
//                 <div className="flex items-center gap-2 text-sm font-medium">
//                   <Calendar className="h-4 w-4 text-muted-foreground" />
//                   <span>{getCompactDateDisplay()}</span>
//                 </div>
//                 <div className="h-4 w-px bg-border"></div>
//                 <div className="text-sm font-medium text-muted-foreground">
//                   {getCompactSourceDisplay()}
//                 </div>
//               </div>
//               <div className="flex items-center gap-2 text-xs text-muted-foreground">
//                 <span>Hover to expand</span>
//                 <ChevronDown className="h-3 w-3 animate-bounce" />
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Main Content */}
//         <div className="p-4 md:p-6 lg:p-6">
//           <TabsContent value="1d" className="space-y-4 mt-0">{renderOverview()}</TabsContent>
//           <TabsContent value="7d" className="space-y-4 mt-0">{renderOverview()}</TabsContent>
//           <TabsContent value="30d" className="space-y-4 mt-0">{renderOverview()}</TabsContent>
//           <TabsContent value="6m" className="space-y-4 mt-0">{renderOverview()}</TabsContent>
//           <TabsContent value="1y" className="space-y-4 mt-0">{renderOverview()}</TabsContent>
//           <TabsContent value="custom" className="space-y-4 mt-0">{renderOverview()}</TabsContent>
//         </div>
//       </Tabs>

//       {/* Footer */}
//       <Footer />
//     </div>
//   );
// };

// export default Dashboard;
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import type { RootState } from "../../../store/store";
import FilterComponent, { DATE_RANGE_OPTIONS } from "./FilterComponent";
import { getDateRange } from "../../../utils/utils";
import InsightCard from "./InsightCard";


interface NewsInsightsProps {
    spiroType: "risk" | "opportunity";
}

interface NewsItem {
    news_id: number;
    news_title: string;
    intel_type: string;
    news_url: string;
    published_date: string;
    category_names: string[];
    competitors: string[];
    brief: string;
    impact: string;
    is_flagged: boolean;
    platform_url: string;
}

interface NewsResponse {
    total: number;
    items: NewsItem[];
}

interface DashboardStats {
    articles_by_category: { category_name: string; count: number }[];
    ingestion_trend: { date: string; count: number }[];
    top_competitors: { competitor_name: string; count: number }[];
    total_news: number;
}

export default function NewsInsights({ spiroType }: NewsInsightsProps) {
    const username = useSelector((state: RootState) => state.user.userPrincipalName);

    const [newsData, setNewsData] = useState<NewsItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [showFlaggedOnly, setShowFlaggedOnly] = useState(false);
    const [dateRange, setDateRange] = useState("Last 7 Days");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");

    const [showAnalytics, setShowAnalytics] = useState(false);
    const [analyticsData, setAnalyticsData] = useState<DashboardStats | null>(null);
    const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);

    const fetchAnalyticsData = async () => {
        setIsLoadingAnalytics(true);
        try {
            let dateFrom: string = "";
            let dateTo: string = "";

            const selectedOption = DATE_RANGE_OPTIONS.find(opt => opt.value === dateRange);
            if (selectedOption?.daysBack) {
                const range = getDateRange(selectedOption.daysBack);
                dateFrom = range.start;
                dateTo = range.end;
            }

            const payload = {
                intel_type: spiroType,
                date_from: dateFrom,
                date_to: dateTo,
                include_all_severities: false,
            };

            const response = await axios.post<DashboardStats>(
                "https://critical-insights.onrender.com/dashboard/stats",
                payload
            );
            setAnalyticsData(response.data);
        } catch (err) {
            console.error("Error fetching analytics data:", err);
        } finally {
            setIsLoadingAnalytics(false);
        }
    };

    // Fetch analytics only when the panel is open, and refresh it if
    // spiroType or dateRange change while it's open
    useEffect(() => {
        if (showAnalytics) {
            fetchAnalyticsData();
        }
    }, [showAnalytics, spiroType, dateRange]);

    // In the fetchNewsData function:
    const fetchNewsData = async () => {
        setIsLoading(true);
        setError(null);
        setNewsData([]); // clear stale results immediately so only the loader shows

        try {
            // Get date range based on selected filter
            let dateFrom: string = "";
            let dateTo: string = "";

            const selectedOption = DATE_RANGE_OPTIONS.find(opt => opt.value === dateRange);
            if (selectedOption?.daysBack) {
                const range = getDateRange(selectedOption.daysBack);
                dateFrom = range.start;
                dateTo = range.end;
            }

            const payload = {
                username,
                intel_type: spiroType,
                category: selectedCategory === "All" ? "" : selectedCategory,
                search: searchQuery,
                date_from: dateFrom,
                date_to: dateTo,
                flagged_only: showFlaggedOnly
            };

            const response = await axios.post<NewsResponse>("https://critical-insights.onrender.com/news", payload);
            setNewsData(response.data.items);
        } catch (err) {
            console.error("Error fetching news data:", err);
            setError("Failed to fetch news data. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    // Flag or unflag a news article for the current user
    const handleFlagArticle = async (item: { id?: string | number }) => {
        const newsId = item.id;
        if (newsId === undefined || newsId === null) return;

        // Find current flagged state so we know which direction to toggle
        const currentCard = newsData.find((card) => card.news_id === newsId);
        if (!currentCard) return;

        const newFlagStatus = !currentCard.is_flagged;

        try {
            await axios.post("https://critical-insights.onrender.com/news/flag", {
                news_id: newsId,
                username,
                flag_status: newFlagStatus,
            });

            // Update the UI to reflect the new flagged state once the API call has succeeded
            setNewsData((prev) =>
                prev.map((card) =>
                    card.news_id === newsId
                        ? { ...card, is_flagged: newFlagStatus }
                        : card
                )
            );

            // If viewing "Flagged Only" and an article was just unflagged, refetch
            // so it correctly drops out of the list.
            if (showFlaggedOnly) {
                fetchNewsData();
            }
        } catch (err) {
            console.error("Error updating flag status:", err);
            setError("Failed to update flag status. Please try again.");
        }
    };

    // Fetch data when filters change
    useEffect(() => {
        fetchNewsData();
    }, [spiroType, selectedCategory, searchQuery, dateRange, showFlaggedOnly, username]);

    return (
        <div
            id="view-news-insights"
            className="space-y-2 animate-fade-in"
        >
            {/* Filters */}
            <FilterComponent
                showFlaggedOnly={showFlaggedOnly}
                setShowFlaggedOnly={setShowFlaggedOnly}
                dateRange={dateRange}
                setDateRange={setDateRange}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                showAnalytics={showAnalytics}
                setShowAnalytics={setShowAnalytics}
                analyticsData={analyticsData}
                isLoadingAnalytics={isLoadingAnalytics}
            />

            {/* Loading state */}
            {isLoading && (
                <div className="w-full space-y-3">
                    <div className="w-full p-10 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center gap-3">
                        <div className="relative w-12 h-12">
                            <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
                            <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
                        </div>
                        <p className="text-sm font-semibold text-slate-700"> Researching the automotive landscape... </p>
                        <p className="text-xs text-slate-400"> Reviewing news, industry sources, forums, and filings to surface the most relevant insights </p>
                    </div>
                </div>
            )}

            {/* Error state */}
            {error && (
                <div className="w-full p-6 bg-white rounded-lg border border-red-200 shadow-sm text-center">
                    <p className="text-sm font-medium text-red-600">{error}</p>
                </div>
            )}

            {/* Insight Cards */}
            <div className="w-full space-y-1">
                {newsData.length > 0 ? (
                    newsData.map((card, index) => (
                        <InsightCard
                            key={`${card.news_title}-${index}`}
                            data={{
                                id: card.news_id,
                                category: card.category_names[0] || "General",
                                date: new Date(card.published_date).toISOString().split('T')[0],
                                title: card.news_title,
                                description: card.brief,
                                impactLabel: "TATA IMPACT",
                                impact: card.impact,
                                oems: card.competitors,
                                articleUrl: card.news_url,
                                platform_url: card.platform_url,
                                flagged: card.is_flagged,
                                type: card.intel_type as "risk" | "opportunity"
                            }}
                            onFlag={handleFlagArticle}
                            onCopyLink={(data) => {
                                console.log("Copy link:", data);
                            }}
                            onReadArticle={(data) => {
                                console.log("Read article:", data);
                            }}
                        />
                    ))
                ) : (
                    !isLoading && !error && (
                        <div className="w-full p-6 bg-white rounded-lg border border-slate-200 shadow-sm text-center">
                            <p className="text-sm font-medium text-slate-600">
                                No articles match the filter criteria.
                            </p>
                            <p className="text-xs text-slate-400 mt-1">
                                Try adjusting your filters to see more results.
                            </p>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
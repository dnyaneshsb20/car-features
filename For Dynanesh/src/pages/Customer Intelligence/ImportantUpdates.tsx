import { useEffect, useState } from "react";
import FilterComponent, { DATE_RANGE_OPTIONS } from "./News Insights/FilterComponent";
import InsightCard from "./News Insights/InsightCard";
import { getDateRange } from "../../utils/utils";
import axios from "axios";
import type { RootState } from "../../store/store";
import { useSelector } from "react-redux";

export default function ImportantUpdates() {
    const username = useSelector((state: RootState) => state.user.userPrincipalName);
    const [newsData, setNewsData] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showFlaggedOnly, setShowFlaggedOnly] = useState(false);
    const [dateRange, setDateRange] = useState("Last 7 Days");
    const [searchQuery, setSearchQuery] = useState("");
    // no selectedCategory state needed — there's no category filter here
    const [showAnalytics, setShowAnalytics] = useState(false);

    const fetchNewsData = async () => {
        setIsLoading(true);
        setError(null);
        setNewsData([]);
        try {
            const selectedOption = DATE_RANGE_OPTIONS.find((o) => o.value === dateRange);
            const { start: dateFrom, end: dateTo } = selectedOption?.daysBack
                ? getDateRange(selectedOption.daysBack)
                : { start: "", end: "" };

            const payload = {
                username,
                search: searchQuery,
                date_from: dateFrom,
                date_to: dateTo,
                flagged_only: showFlaggedOnly,
                // whatever field distinguishes "important updates" server-side goes here
            };

            const response = await axios.post<any>(
                "https://critical-insights.onrender.com/news", // <-- adjust to your real endpoint
                payload
            );
            setNewsData(response.data.items);
        } catch (err) {
            console.error(err);
            setError("Failed to fetch updates. Please try again.");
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

    useEffect(() => {
        fetchNewsData();
    }, [searchQuery, dateRange, showFlaggedOnly, username]);

    // handleFlagArticle same as NewsInsights, just point at the right endpoint

    return (
        <div id="view-important-updates" className="space-y-2 animate-fade-in">
            <FilterComponent
                showFlaggedOnly={showFlaggedOnly}
                setShowFlaggedOnly={setShowFlaggedOnly}
                dateRange={dateRange}
                setDateRange={setDateRange}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                selectedCategory="All"
                setSelectedCategory={() => { }}
                showAnalytics={showAnalytics}
                setShowAnalytics={setShowAnalytics}
                showCategoryFilter={false}
            />

            {/* Loading state */}
            {isLoading && (
                <div className="w-full space-y-3">
                    <div className="w-full p-10 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center gap-2">
                        <div className="relative w-12 h-12">
                            <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
                            <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
                        </div>
                        <p className="text-sm font-semibold text-slate-700"> Retrieving all the latest important updates from trusted source... </p>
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

            <div className="w-full space-y-1">
                {newsData.length > 0 ? (
                    newsData.map((card, i) => (
                        <InsightCard
                            key={`${card.news_title}-${i}`}
                            data={{
                                id: card.news_id,
                                date: new Date(card.published_date).toISOString().split('T')[0],
                                title: card.news_title,
                                description: card.brief,
                                impactLabel: "TATA IMPACT",
                                impact: card.impact,
                                articleUrl: card.news_url,
                                platform_url: card.platform_url,
                                flagged: card.is_flagged,
                            }}
                            onFlag={handleFlagArticle}
                            showCategory={false}
                            showOems={false}
                            showCopyLink={false}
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
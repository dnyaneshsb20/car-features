import React, { useEffect, useRef, Suspense } from "react";
import { Outlet } from "react-router-dom";
import CompetitiveSidebar from "./Competitive-Intelligence/CompetitiveSidebar";

// ── Content-area loader — shown while a CI tab chunk is downloading ───────────
const TabLoader = () => (
  <div className="flex-1 h-full flex items-center justify-center">
    <div className="text-center space-y-4">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mx-auto" />
      <div className="space-y-1">
        <p className="text-sm font-medium text-gray-700">Loading module...</p>
        <p className="text-xs text-muted-foreground">
          Please wait while the page loads
        </p>
      </div>
    </div>
  </div>
);

const CompetitiveIntelligence: React.FC = () => {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const contentElement = contentRef.current;
    if (!contentElement) return;

    const handleScroll = () => {
      const scrollTop = contentElement.scrollTop;
      window.dispatchEvent(
        new CustomEvent("contentScroll", { detail: { scrollTop } })
      );
    };

    contentElement.addEventListener("scroll", handleScroll);
    return () => contentElement.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="flex h-[calc(100vh-140px)] overflow-hidden">
      {/* Sidebar — always visible, never replaced by Suspense fallback */}
      <div className="flex-shrink-0 w-64 h-full border-r border-gray-200 bg-white">
        <CompetitiveSidebar />
      </div>

      {/* Content Area — Suspense boundary scoped to ONLY this pane */}
      <div
        ref={contentRef}
        data-content-scroll
        className="flex-1 h-full overflow-y-auto overflow-x-hidden bg-gray-50"
      >
        <Suspense fallback={<TabLoader />}>
          <div className="w-full">
            <Outlet />
          </div>
        </Suspense>
      </div>
    </div>
  );
};

export default CompetitiveIntelligence;
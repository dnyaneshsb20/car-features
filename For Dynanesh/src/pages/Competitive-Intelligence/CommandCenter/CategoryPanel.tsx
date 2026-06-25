import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { VariableSizeList as List } from 'react-window';

interface NewsItem {
  news: string;
  source: string;
  category?: string;
  brief?: string;
  impact?: string;
}

interface CategoryPanelProps {
  title: string;
  icon: any;
  borderColor: 'red' | 'blue';
  newsData: NewsItem[];
  categories: string[];
  defaultCategory?: string;
}

interface NewsCardProps {
  item: NewsItem;
  cardBorderClass: string;
}

// ─── Reusable News Card ────────────────────────────────────────────────────────
const NewsCard: React.FC<NewsCardProps> = ({ item, cardBorderClass }) => (
  <a
    href={item.source}
    target="_blank"
    rel="noopener noreferrer"
    className="block"
  >
    <div
      className={`p-3 rounded-md border-l-2 ${cardBorderClass} bg-white shadow-sm
                  hover:shadow-md transition-all duration-300 hover:-translate-y-0.5`}
    >
      <div className="text-xs font-medium text-black/70 leading-relaxed">
        {item.brief && (
          <div className="text-xs text-black/60 font-medium leading-relaxed">
            {item.brief}
          </div>
        )}
        {item.impact && (
          <div className="text-xs mt-1 text-black/60 font-medium leading-relaxed">
            {item.impact}
          </div>
        )}
      </div>
    </div>
  </a>
);

// ─── CSS injected once at module level — hides scrollbar on ALL VariableSizeList
//     inner divs without needing inline style tags per component ────────────────
const HIDE_SCROLLBAR_STYLE = `
  .hide-scrollbar::-webkit-scrollbar { display: none; }
  .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
`;

// ─── Main CategoryPanel Component ──────────────────────────────────────────────
const CategoryPanel = ({
  title,
  icon,
  borderColor,
  newsData,
  categories,
  defaultCategory = 'All',
}: CategoryPanelProps) => {
  const [selectedCategory, setSelectedCategory] = useState(defaultCategory);
  const [open, setOpen] = useState(false);

  // ── Refs ────────────────────────────────────────────────────────────────────
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<List>(null);
  const containerRef = useRef<HTMLDivElement | null>(null); // ✅ tracks real height
  const itemSizeMap = useRef<Record<number, number>>({});

  // ── Container height state — measured from actual DOM ──────────────────────
  const [containerHeight, setContainerHeight] = useState(400);

  // ── Observe real container height using ResizeObserver ─────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const h = entry.contentRect.height;
        if (h > 0) setContainerHeight(h);
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // ── Inject scrollbar-hiding CSS once ───────────────────────────────────────
  useEffect(() => {
    const id = 'category-panel-scrollbar-style';
    if (!document.getElementById(id)) {
      const styleTag = document.createElement('style');
      styleTag.id = id;
      styleTag.textContent = HIDE_SCROLLBAR_STYLE;
      document.head.appendChild(styleTag);
    }
  }, []);

  // ── Apply hide-scrollbar class to VariableSizeList's inner scroll div ──────
  //    react-window renders an outer div + inner div — we target the outer one
  const listOuterRef = useCallback((el: HTMLElement | null) => {
    if (el) el.classList.add('hide-scrollbar');
  }, []);

  // ── Filter news based on selected category ──────────────────────────────────
  const filteredNews = useMemo(() => {
    return selectedCategory === 'All' || selectedCategory === ''
      ? newsData
      : newsData.filter((item) => item.category === selectedCategory);
  }, [selectedCategory, newsData]);

  // ── Reset size map when filtered list changes ───────────────────────────────
  useEffect(() => {
    itemSizeMap.current = {};
    if (listRef.current) {
      listRef.current.resetAfterIndex(0);
    }
  }, [filteredNews]);

  // ── Close dropdown on outside click ────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Set measured item height ────────────────────────────────────────────────
  const setItemSize = useCallback((index: number, size: number) => {
    if (itemSizeMap.current[index] !== size) {
      itemSizeMap.current[index] = size;
      if (listRef.current) {
        listRef.current.resetAfterIndex(index);
      }
    }
  }, []);

  // ── Get item height (fallback estimate while measuring) ─────────────────────
  const getItemSize = useCallback(
    (index: number) => itemSizeMap.current[index] || 100,
    []
  );

  const borderClass   = borderColor === 'red' ? 'border-red-400'  : 'border-blue-400';
  const bgColorClass  = borderColor === 'red' ? 'bg-red-600'      : 'bg-blue-600';
  const cardBorderClass = borderColor === 'red' ? 'border-red-500' : 'border-blue-500';

  // ── Row renderer ────────────────────────────────────────────────────────────
  const Row = useCallback(
    ({ index, style }: { index: number; style: React.CSSProperties }) => {
      const item = filteredNews[index];
      if (!item) return null;

      return (
        // ✅ pb-2 adds gap between cards without affecting height measurement
        <div style={style}>
          <div
            className="pb-2"  // ✅ gap between cards
            ref={(el) => {
              if (el) {
                // measure full height including pb-2
                const height = el.getBoundingClientRect().height;
                setItemSize(index, height);
              }
            }}
          >
            <NewsCard item={item} cardBorderClass={cardBorderClass} />
          </div>
        </div>
      );
    },
    [filteredNews, setItemSize, cardBorderClass]
  );

  return (
    <section
      className={`dashboard-card border-2 ${borderClass} p-4 lg:p-2 rounded-2xl flex flex-col overflow-hidden shadow-sm`}
    >
      {/* Header: Title + Dropdown */}
      <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
        <div className="flex items-center gap-2">
          {icon}
          <label className="block text-base font-semibold text-slate-400 uppercase tracking-[0.05em]">
            {title}
          </label>
        </div>

        {/* Category Dropdown */}
        <div ref={dropdownRef} className="relative w-44 text-sm">
          <button
            onClick={() => setOpen(!open)}
            className="w-full flex items-center justify-between gap-2
                       bg-white border border-slate-300 font-semibold rounded-lg
                       px-3 py-1.5 truncate
                       focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <span className="truncate">
              {selectedCategory === 'All' || selectedCategory === ''
                ? 'All Categories'
                : selectedCategory}
            </span>
            <span className="text-slate-500">▾</span>
          </button>

          {open && (
            <div className="absolute z-20 w-full font-semibold text-xs rounded-lg bg-white border shadow-md">
              <div
                onClick={() => { setSelectedCategory(defaultCategory); setOpen(false); }}
                className={`px-3 py-1.5 cursor-pointer truncate ${
                  selectedCategory === defaultCategory
                    ? `${bgColorClass} text-white rounded-sm`
                    : 'hover:bg-blue-50'
                }`}
              >
                All Categories
              </div>
              {categories.map((category) => (
                <div
                  key={category}
                  onClick={() => { setSelectedCategory(category); setOpen(false); }}
                  className={`px-3 py-1.5 cursor-pointer truncate ${
                    selectedCategory === category
                      ? `${bgColorClass} text-white rounded-md`
                      : 'hover:bg-blue-50'
                  }`}
                  title={category}
                >
                  {category}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ✅ flex-1 so this div fills ALL remaining space after the header */}
      <div ref={containerRef} className="flex-1 min-h-0">
        {filteredNews.length === 0 ? (
          <div className="text-center py-6 text-slate-500 italic text-sm">
            No news in this category.
          </div>
        ) : (
          // ✅ containerHeight is measured from actual DOM — no hardcoded 400px
          <List
            ref={listRef}
            outerRef={listOuterRef}  // ✅ hides scrollbar on react-window's own div
            height={containerHeight}
            itemCount={filteredNews.length}
            itemSize={getItemSize}
            width="100%"
            overscanCount={3}
          >
            {Row}
          </List>
        )}
      </div>
    </section>
  );
};

export default CategoryPanel;

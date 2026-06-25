import React, { useRef, useCallback, memo } from "react";
import { FixedSizeList as List } from "react-window";
import SupplyChainCard from "./SupplyChainCard";
import type { SupplyChainNewsItem } from "../../types/supplychainintelligence";

interface SupplyChainListProps {
  items: SupplyChainNewsItem[];
  onAskAI: (item: SupplyChainNewsItem) => void;
  height: number;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
}

const ITEM_HEIGHT = 180;

const SupplyChainList: React.FC<SupplyChainListProps> = memo(
  ({
    items,
    onAskAI,
    height,
    hasMore,
    isLoadingMore,
    onLoadMore,
  }) => {
    const listRef = useRef<any>(null);

    // ── Trigger load more when user scrolls near the bottom ──────────────────
    const handleItemsRendered = useCallback(
      ({ visibleStopIndex }: { visibleStopIndex: number }) => {
        if (
          hasMore &&
          !isLoadingMore &&
          onLoadMore &&
          visibleStopIndex >= items.length - 5
        ) {
          onLoadMore();
        }
      },
      [hasMore, isLoadingMore, onLoadMore, items.length]
    );

    const Row = useCallback(
      ({ index, style }: { index: number; style: React.CSSProperties }) => {
        const item = items[index];
        if (!item) return null;

        // ── Show loading spinner as the last row when fetching more ──────────
        const isLastItem = index === items.length - 1;
        return (
          <>
            <SupplyChainCard
              item={item}
              onAskAI={onAskAI}
              style={style}
            />
            {isLastItem && isLoadingMore && (
              <div className="flex justify-center items-center py-4">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500" />
                <span className="ml-2 text-xs text-muted-foreground">
                  Loading more...
                </span>
              </div>
            )}
          </>
        );
      },
      [items, onAskAI, isLoadingMore]
    );

    if (items.length === 0) return null;

    return (
      <List
        ref={listRef}
        height={height}
        itemCount={items.length}
        itemSize={ITEM_HEIGHT}
        width="100%"
        overscanCount={3}
        onItemsRendered={handleItemsRendered}
      >
        {Row}
      </List>
    );
  }
);

SupplyChainList.displayName = "SupplyChainList";
export default SupplyChainList;
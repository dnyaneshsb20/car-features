import React, { useRef, useCallback, memo } from "react";
import { FixedSizeList as List } from "react-window";
import InfiniteLoader from "react-window-infinite-loader";
import { Loader2 } from "lucide-react";
import type { RiskEvent, OpportunityEvent } from "../../../types/types";
import EventCard from "./EventCard";

interface VirtualizedEventsListProps {
  events: (RiskEvent | OpportunityEvent)[];
  isRisk: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  onFetchMore: () => void;
  onAskAI: (item: RiskEvent | OpportunityEvent) => void;
  onLike: (item: RiskEvent | OpportunityEvent) => void;
  onDislike: (item: RiskEvent | OpportunityEvent) => void;
  height: number;
}

const VirtualizedEventsList: React.FC<VirtualizedEventsListProps> = memo(({
  events,
  isRisk,
  isLoadingMore,
  hasMore,
  onFetchMore,
  onAskAI,
  onLike,
  onDislike,
  height,
}) => {
  const listRef = useRef<any>(null);

  // Calculate total item count including the loading indicator
  const itemCount = hasMore ? events.length + 1 : events.length;

  // Check if an item is loaded
  const isItemLoaded = useCallback((index: number) => !hasMore || index < events.length, [hasMore, events.length]);

  // Load more items
  const loadMoreItems = useCallback(() => {
    if (isLoadingMore) return Promise.resolve();
    onFetchMore();
    return Promise.resolve();
  }, [isLoadingMore, onFetchMore]);

  const Row = useCallback(({ index, style }: { index: number; style: React.CSSProperties }) => {
    if (!isItemLoaded(index)) {
      return (
        <div style={style}>
          <div className="flex justify-center p-4">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        </div>
      );
    }

    const item = events[index];
    if (!item) return null;

    return (
      <EventCard
        item={item}
        isRisk={isRisk}
        onAskAI={onAskAI}
        onLike={onLike}
        onDislike={onDislike}
        style={style}
      />
    );
  }, [events, isRisk, isItemLoaded, onAskAI, onLike, onDislike]);

  if (events.length === 0) {
    return null;
  }

  return (
    <InfiniteLoader
      isItemLoaded={isItemLoaded}
      itemCount={itemCount}
      loadMoreItems={loadMoreItems}
      threshold={5}
    >
      {({ onItemsRendered, ref }: { onItemsRendered: (items: any) => void; ref: (list: any) => void }) => (
        <List
          ref={(list) => {
            ref(list);
            listRef.current = list;
          }}
          height={height}
          itemCount={itemCount}
          itemSize={200}
          onItemsRendered={onItemsRendered}
          width="100%"
          overscanCount={2}
        >
          {Row}
        </List>
      )}
    </InfiniteLoader>
  );
}, (prevProps, nextProps) => {
  // Only re-render if these specific props change
  return (
    prevProps.events === nextProps.events &&
    prevProps.isLoadingMore === nextProps.isLoadingMore &&
    prevProps.hasMore === nextProps.hasMore &&
    prevProps.height === nextProps.height
  );
});

VirtualizedEventsList.displayName = 'VirtualizedEventsList';

export default VirtualizedEventsList;
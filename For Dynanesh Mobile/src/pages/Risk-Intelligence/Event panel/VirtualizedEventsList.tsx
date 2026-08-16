import React, { useCallback, memo } from "react";
import { FlatList, View, ActivityIndicator, Text } from "react-native";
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
}) => {
  const renderItem = useCallback(({ item }: { item: RiskEvent | OpportunityEvent }) => {
    return (
      <EventCard
        item={item}
        isRisk={isRisk}
        onAskAI={onAskAI}
        onLike={onLike}
        onDislike={onDislike}
      />
    );
  }, [isRisk, onAskAI, onLike, onDislike]);

  const handleEndReached = useCallback(() => {
    if (hasMore && !isLoadingMore && onFetchMore) {
      onFetchMore();
    }
  }, [hasMore, isLoadingMore, onFetchMore]);

  const renderFooter = () => {
    if (!isLoadingMore) return null;
    return (
      <View className="flex-row justify-center items-center py-4">
        <ActivityIndicator size="small" color="#3b82f6" />
        <Text className="ml-2 text-xs text-gray-500">Loading more...</Text>
      </View>
    );
  };

  if (events.length === 0) return null;

  return (
    <FlatList
      data={events}
      keyExtractor={(item) => String(item.id)}
      renderItem={renderItem}
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      ListFooterComponent={renderFooter}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 20 }}
    />
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.events === nextProps.events &&
    prevProps.isLoadingMore === nextProps.isLoadingMore &&
    prevProps.hasMore === nextProps.hasMore
  );
});

VirtualizedEventsList.displayName = 'VirtualizedEventsList';
export default VirtualizedEventsList;

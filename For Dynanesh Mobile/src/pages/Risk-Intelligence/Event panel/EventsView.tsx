import React, { useState, useMemo } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Modal, FlatList, TextInput } from "react-native";
import {
  Loader2,
  ChevronDown,
  Search,
} from "lucide-react-native";
import type { RiskEvent, OpportunityEvent } from "../../../types/types";
import {
  getSeverityColor,
  getSeverityRangeLabel,
  PREDEFINED_CATEGORIES,
  PREDEFINED_COMPETITORS,
  PREDEFINED_SUPPLIERS,
  NO_SUPPLIER_SENTINEL,
  NO_COMPETITOR_SENTINEL,
  NO_CATEGORY_SENTINEL,
} from "../../../utils/eventHelpers";
import SearchBox from "./SearchBox";
import VirtualizedEventsList from "./VirtualizedEventsList";

interface EventsViewProps {
  title: string;
  description: string;
  Icon: React.ElementType;
  iconColor: string;
  events: (RiskEvent | OpportunityEvent)[];
  severities: string[];
  severityCounts: Record<string, number>;
  onToggleSeverity: ((sev: any, isCtrlClick?: boolean) => void) | undefined;
  isRisk: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  isFiltering: boolean;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedCategories: string[];
  onToggleCategory: (category: string) => void;
  onSelectAllCategories: () => void;
  onDeselectAllCategories: () => void;
  selectedCompetitors: string[];
  onToggleCompetitor: (competitor: string) => void;
  onSelectAllCompetitors: () => void;
  onDeselectAllCompetitors: () => void;
  onFetchMore: () => void;
  onAskAI: (item: RiskEvent | OpportunityEvent) => void;
  onLike: (item: RiskEvent | OpportunityEvent) => void;
  onDislike: (item: RiskEvent | OpportunityEvent) => void;
  selectedSuppliers: string[];
  onToggleSupplier: (supplier: string) => void;
  onSelectAllSuppliers: () => void;
  onDeselectAllSuppliers: () => void;
}

const FilterModal = ({ 
  visible, onClose, title, items, selectedItems, onToggle, onSelectAll, onDeselectAll, sentinelValue, sentinelLabel
}: any) => {
  const [search, setSearch] = useState('');
  
  const visibleItems = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return items;
    return items.filter((i: string) => i.toLowerCase().includes(term));
  }, [search, items]);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View className="flex-1 bg-black/50 justify-end">
        <View className="bg-white h-3/4 rounded-t-2xl p-4">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-lg font-bold">{title}</Text>
            <TouchableOpacity onPress={onClose}><Text className="text-blue-600">Done</Text></TouchableOpacity>
          </View>

          <View className="flex-row justify-between mb-4">
            <TouchableOpacity onPress={onSelectAll}><Text className="text-blue-600">Select All</Text></TouchableOpacity>
            <TouchableOpacity onPress={onDeselectAll}><Text className="text-blue-600">Clear</Text></TouchableOpacity>
          </View>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search..."
            className="border border-gray-200 rounded-lg p-2 mb-4"
          />

          <FlatList
            data={sentinelValue ? [sentinelValue, ...visibleItems] : visibleItems}
            keyExtractor={item => item}
            renderItem={({ item }) => {
              const isSentinel = item === sentinelValue;
              const isSelected = selectedItems.includes(item);
              return (
                <TouchableOpacity 
                  onPress={() => onToggle(item)}
                  className="flex-row items-center py-3 border-b border-gray-100"
                >
                  <View className={`w-5 h-5 rounded border mr-3 items-center justify-center ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-gray-300'}`}>
                    {isSelected && <Text className="text-white text-xs">✓</Text>}
                  </View>
                  <Text className={isSentinel ? "italic text-gray-500" : "text-gray-800"}>
                    {isSentinel ? sentinelLabel : item}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
};

const EventsView: React.FC<EventsViewProps> = ({
  title,
  description,
  Icon,
  iconColor,
  events,
  severities,
  severityCounts,
  onToggleSeverity,
  isRisk,
  isLoading,
  isLoadingMore,
  hasMore,
  error,
  isFiltering,
  searchTerm,
  onSearchChange,
  selectedCategories,
  onToggleCategory,
  onSelectAllCategories,
  onDeselectAllCategories,
  selectedCompetitors,
  onToggleCompetitor,
  onSelectAllCompetitors,
  onDeselectAllCompetitors,
  onFetchMore,
  onAskAI,
  onLike,
  onDislike,
  selectedSuppliers,
  onToggleSupplier,
  onSelectAllSuppliers,
  onDeselectAllSuppliers,
}) => {
  const [modalType, setModalType] = useState<'category' | 'competitor' | 'supplier' | null>(null);

  const ALL_COMPETITOR_OPTIONS_LENGTH = PREDEFINED_COMPETITORS.length + 1;
  const ALL_SUPPLIER_OPTIONS_LENGTH = PREDEFINED_SUPPLIERS.length + 1;
  const ALL_CATEGORY_OPTIONS_LENGTH = PREDEFINED_CATEGORIES.length + 1;

  const renderContent = () => {
    if (isFiltering || isLoading) {
      return (
        <View className="items-center justify-center py-10">
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text className="mt-2 text-gray-500">
            {isFiltering ? (searchTerm ? 'Searching...' : 'Applying filters...') : 'Loading news feed...'}
          </Text>
        </View>
      );
    }
    if (error) {
      return (
        <View className="items-center justify-center py-10">
          <Text className="text-red-500">{error}</Text>
        </View>
      );
    }
    if (events.length === 0) {
      return (
        <View className="items-center justify-center py-10">
          <Text className="text-gray-500">
            {searchTerm ? `No results found for "${searchTerm}"` : (isRisk ? 'No risks found' : 'No opportunities found')}
          </Text>
          {searchTerm && (
            <TouchableOpacity onPress={() => onSearchChange('')} className="mt-2">
              <Text className="text-blue-600 underline">Clear search</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    return (
      <VirtualizedEventsList
        events={events}
        isRisk={isRisk}
        isLoadingMore={isLoadingMore}
        hasMore={hasMore}
        onFetchMore={onFetchMore}
        onAskAI={onAskAI}
        onLike={onLike}
        onDislike={onDislike}
      />
    );
  };

  return (
    <View className="bg-white rounded-lg p-4 shadow-sm flex-1 min-h-[500px]">
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center gap-2">
          <Icon color={iconColor} size={20} />
          <Text className="text-lg font-bold text-gray-900">{title}</Text>
        </View>
      </View>
      
      <Text className="text-sm text-gray-500 mb-4">{description}</Text>
      
      <View className="mb-4">
        <SearchBox
          value={searchTerm}
          onChange={onSearchChange}
          placeholder={isRisk ? "Search Risks..." : "Search Opportunity..."}
        />
      </View>

      <View className="mb-4 space-y-3">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-xs text-gray-500 mr-1">Filter:</Text>
          {Object.keys(severityCounts).map((sev) => {
            const isSelected = severities.includes(sev);
            // using the simple RN color for severity manually mapping
            const colorClass = isSelected ? 'bg-blue-100 border-blue-300' : 'bg-transparent border-gray-200';
            const textClass = isSelected ? 'text-blue-800' : 'text-gray-500';
            
            return (
              <TouchableOpacity
                key={sev}
                onPress={() => onToggleSeverity?.(sev)}
                className={`px-3 py-1 rounded-full border ${colorClass}`}
              >
                <Text className={`text-xs ${textClass}`}>{getSeverityRangeLabel(sev, isRisk)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="flex-row items-center gap-2 flex-wrap mt-2">
          <TouchableOpacity
            onPress={() => setModalType('category')}
            className="flex-row items-center px-2 py-1 border border-gray-200 rounded bg-gray-50"
          >
            <Text className="text-xs text-gray-500">Cat:</Text>
            <Text className="text-xs font-semibold mx-1 text-gray-800">
              {selectedCategories.length === ALL_CATEGORY_OPTIONS_LENGTH ? 'All' : selectedCategories.length === 0 ? 'Clear' : selectedCategories.length}
            </Text>
            <ChevronDown size={12} color="#6b7280" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setModalType('competitor')}
            className="flex-row items-center px-2 py-1 border border-gray-200 rounded bg-gray-50"
          >
            <Text className="text-xs text-gray-500">Comp:</Text>
            <Text className="text-xs font-semibold mx-1 text-gray-800">
              {selectedCompetitors.length === ALL_COMPETITOR_OPTIONS_LENGTH ? 'All' : selectedCompetitors.length === 0 ? 'Clear' : selectedCompetitors.length}
            </Text>
            <ChevronDown size={12} color="#6b7280" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setModalType('supplier')}
            className="flex-row items-center px-2 py-1 border border-gray-200 rounded bg-gray-50"
          >
            <Text className="text-xs text-gray-500">Supp:</Text>
            <Text className="text-xs font-semibold mx-1 text-gray-800">
              {selectedSuppliers.length === ALL_SUPPLIER_OPTIONS_LENGTH ? 'All' : selectedSuppliers.length === 0 ? 'Clear' : selectedSuppliers.length}
            </Text>
            <ChevronDown size={12} color="#6b7280" />
          </TouchableOpacity>
        </View>
      </View>

      <View className="flex-1 mt-2">
        {renderContent()}
      </View>

      {modalType === 'category' && (
        <FilterModal
          visible={true}
          onClose={() => setModalType(null)}
          title="Select Categories"
          items={[...PREDEFINED_CATEGORIES]}
          selectedItems={selectedCategories}
          onToggle={onToggleCategory}
          onSelectAll={onSelectAllCategories}
          onDeselectAll={onDeselectAllCategories}
          sentinelValue={NO_CATEGORY_SENTINEL}
          sentinelLabel="(No Category)"
        />
      )}
      
      {modalType === 'competitor' && (
        <FilterModal
          visible={true}
          onClose={() => setModalType(null)}
          title="Select Competitors"
          items={[...PREDEFINED_COMPETITORS]}
          selectedItems={selectedCompetitors}
          onToggle={onToggleCompetitor}
          onSelectAll={onSelectAllCompetitors}
          onDeselectAll={onDeselectAllCompetitors}
          sentinelValue={NO_COMPETITOR_SENTINEL}
          sentinelLabel="(No Competitor)"
        />
      )}

      {modalType === 'supplier' && (
        <FilterModal
          visible={true}
          onClose={() => setModalType(null)}
          title="Select Suppliers"
          items={[...PREDEFINED_SUPPLIERS]}
          selectedItems={selectedSuppliers}
          onToggle={onToggleSupplier}
          onSelectAll={onSelectAllSuppliers}
          onDeselectAll={onDeselectAllSuppliers}
          sentinelValue={NO_SUPPLIER_SENTINEL}
          sentinelLabel="(No Supplier)"
        />
      )}
    </View>
  );
};

export default EventsView;

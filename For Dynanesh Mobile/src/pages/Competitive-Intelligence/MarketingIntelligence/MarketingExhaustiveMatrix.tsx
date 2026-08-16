import React, { useMemo, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking } from 'react-native';
import type { MarketingRow } from '../../../types/marketingintelligence';

interface Props {
  data: MarketingRow[];
  selected: boolean;
}

// Column width for all columns to keep it uniform
const COL_WIDTH = 100;

export default function MarketingExhaustiveMatrix({ data, selected }: Props) {
  const leftScrollRef = useRef<ScrollView>(null);
  const rightScrollRef = useRef<ScrollView>(null);
  const isSyncingLeft = useRef(false);
  const isSyncingRight = useRef(false);

  const uniqueData = useMemo(() => {
    const map = new Map<string, MarketingRow>();
    for (const item of data ?? []) {
      const key = [
        item.oem ?? '',
        item.model ?? '',
        item.dealer ?? '',
        item.area ?? '',
        item.period ?? '',
        item.offer ?? '',
      ].join('|');
      if (!map.has(key)) map.set(key, item);
    }
    return Array.from(map.values());
  }, [data]);

  if (!selected) {
    return (
      <View style={{ padding: 24, alignItems: 'center', justifyContent: 'center', minHeight: 100 }}>
        <Text style={{ color: '#6b7280', fontSize: 13, textAlign: 'center' }}>
          Tap a row above to view detailed dealer offers
        </Text>
      </View>
    );
  }

  if (!data || data.length === 0) {
    return (
      <View style={{ padding: 24, alignItems: 'center', justifyContent: 'center', minHeight: 100 }}>
        <Text style={{ color: '#6b7280', fontSize: 13, textAlign: 'center' }}>No offers found for this comparison</Text>
      </View>
    );
  }

  const handleLeftScroll = (e: any) => {
    if (!isSyncingLeft.current) {
      isSyncingRight.current = true;
      rightScrollRef.current?.scrollTo({ y: e.nativeEvent.contentOffset.y, animated: false });
    }
    isSyncingLeft.current = false;
  };

  const handleRightScroll = (e: any) => {
    if (!isSyncingRight.current) {
      isSyncingLeft.current = true;
      leftScrollRef.current?.scrollTo({ y: e.nativeEvent.contentOffset.y, animated: false });
    }
    isSyncingRight.current = false;
  };

  return (
    <View style={{ minHeight: 120, maxHeight: 320, flexDirection: 'row' }}>
      
      {/* Frozen Left Column */}
      <View style={{ width: COL_WIDTH, borderRightWidth: 1, borderRightColor: '#e5e7eb', backgroundColor: '#f8fafc' }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: '#f1f5f9', height: 40, justifyContent: 'center' }}>
          <Text style={{ fontSize: 10, fontWeight: '700', color: '#475569' }}>OEM / MODEL</Text>
        </View>

        {/* Rows */}
        <ScrollView
          ref={leftScrollRef}
          showsVerticalScrollIndicator={false}
          onScroll={handleLeftScroll}
          scrollEventThrottle={16}
          bounces={false}
          nestedScrollEnabled
        >
          {uniqueData.map((item, idx) => {
            return (
              <View
                key={`left-${item.oem}-${item.model}-${idx}`}
                style={{
                  paddingHorizontal: 8, paddingVertical: 10, height: 64,
                  borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
                  backgroundColor: '#fff',
                  justifyContent: 'center'
                }}
              >
                <View style={{ backgroundColor: '#2563eb', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start', marginBottom: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }} numberOfLines={1}>{item.oem}</Text>
                </View>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#1f2937' }} numberOfLines={1}>
                  {item.model}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      </View>

      {/* Scrollable Right Columns */}
      <ScrollView horizontal showsHorizontalScrollIndicator={true} bounces={false} style={{ flex: 1 }}>
        <View>
          {/* Header Row */}
          <View style={{ flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: '#f1f5f9', height: 40, alignItems: 'center' }}>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>MAX DISC</Text>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>VALUE PROP</Text>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>REASON</Text>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>PERIOD</Text>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>DEALER</Text>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>AREA</Text>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>BRANDING TYPE</Text>
            <Text style={{ width: COL_WIDTH, paddingHorizontal: 8, fontSize: 9, fontWeight: '700', color: '#475569' }}>SOURCE</Text>
          </View>

          {/* Rows */}
          <ScrollView
            ref={rightScrollRef}
            showsVerticalScrollIndicator={true}
            onScroll={handleRightScroll}
            scrollEventThrottle={16}
            bounces={false}
            nestedScrollEnabled
          >
            {uniqueData.map((item, idx) => {
              return (
                <View
                  key={`right-${item.oem}-${item.model}-${idx}`}
                  style={{
                    flexDirection: 'row', alignItems: 'center', paddingVertical: 10, height: 64,
                    borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
                    backgroundColor: '#fff',
                  }}
                >
                  {/* Max Discount */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#16a34a' }}>
                      {item.offer || '—'}
                    </Text>
                  </View>

                  {/* Value Prop */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563', lineHeight: 12 }} numberOfLines={3}>
                      {item.value_proposition || '—'}
                    </Text>
                  </View>

                  {/* Reason */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563', lineHeight: 12 }} numberOfLines={3}>
                      {item.reason || '—'}
                    </Text>
                  </View>

                  {/* Period */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#475569' }}>{item.period || '—'}</Text>
                  </View>

                  {/* Dealer */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563' }} numberOfLines={2}>
                      {item.dealer || '—'}
                    </Text>
                  </View>

                  {/* Area */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563' }} numberOfLines={2}>
                      {item.area || '—'}
                    </Text>
                  </View>

                  {/* Branding Type */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563', lineHeight: 12 }} numberOfLines={3}>
                      {item.branding_type || '—'}
                    </Text>
                  </View>

                  {/* Source */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    {item.source && item.source !== '—' ? (
                      <TouchableOpacity onPress={() => Linking.openURL(item.source!)}>
                        <Text style={{ fontSize: 9, fontWeight: '600', color: '#3b82f6' }}>Source</Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={{ fontSize: 9, color: '#9ca3af' }}>—</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

import React, { useMemo, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { TrendingUp } from 'lucide-react-native';
import type { MarketingComparisonRow } from '../../../types/marketingintelligence';

interface Props {
  rows: MarketingComparisonRow[];
  selectedRow: MarketingComparisonRow | null;
  onRowClick: (row: MarketingComparisonRow) => void;
  tmlModel: string;
}

const parseValue = (raw?: unknown): number => {
  if (!raw) return 0;
  const str = String(raw).replace(/,/g, '').toUpperCase();
  const numMatch = str.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!numMatch) return 0;
  const n = Number(numMatch[1]);
  if (isNaN(n)) return 0;
  if (str.includes('K')) return n / 100;
  return n;
};

// Column width for all columns to keep it uniform
const COL_WIDTH = 100;

export default function MarketingComparativeMatrix({ rows, selectedRow, onRowClick, tmlModel }: Props) {
  const leftScrollRef = useRef<ScrollView>(null);
  const rightScrollRef = useRef<ScrollView>(null);
  const isSyncingLeft = useRef(false);
  const isSyncingRight = useRef(false);

  if (tmlModel === 'all') {
    return (
      <View style={{ padding: 24, alignItems: 'center', justifyContent: 'center', minHeight: 120 }}>
        <TrendingUp size={32} color="#93c5fd" />
        <Text style={{ color: '#6b7280', fontSize: 14, marginTop: 8, textAlign: 'center' }}>
          Select a Tata model to see comparisons
        </Text>
      </View>
    );
  }
  if (!rows || rows.length === 0) {
    return (
      <View style={{ padding: 24, alignItems: 'center', justifyContent: 'center', minHeight: 120 }}>
        <Text style={{ color: '#6b7280', fontSize: 14, textAlign: 'center' }}>No matching competitor data found</Text>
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
    <View style={{ minHeight: 120, maxHeight: 300, flexDirection: 'row' }}>
      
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
          {rows.map((row, idx) => {
            const isSelected = selectedRow?.competitorModel === row.competitorModel && selectedRow?.competitorDealerName === row.competitorDealerName;
            const isTata = row.isTataRow;

            return (
              <TouchableOpacity
                key={`left-${row.competitorModel}-${idx}`}
                onPress={() => onRowClick(row)}
                style={{
                  paddingHorizontal: 8, paddingVertical: 10, height: 64,
                  borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
                  backgroundColor: isTata ? '#eff6ff' : isSelected ? '#f0fdf4' : '#fff',
                  justifyContent: 'center'
                }}
              >
                <View style={{ backgroundColor: isTata ? '#2563eb' : '#6b7280', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start', marginBottom: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{row.competitiorOem}</Text>
                </View>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#1f2937' }} numberOfLines={1}>
                  {row.competitorModel}
                </Text>
              </TouchableOpacity>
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
            {rows.map((row, idx) => {
              const isSelected = selectedRow?.competitorModel === row.competitorModel && selectedRow?.competitorDealerName === row.competitorDealerName;
              const isTata = row.isTataRow;
              const discountVal = parseValue(row.competitorMaxOffer);

              return (
                <TouchableOpacity
                  key={`right-${row.competitorModel}-${idx}`}
                  onPress={() => onRowClick(row)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', paddingVertical: 10, height: 64,
                    borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
                    backgroundColor: isTata ? '#eff6ff' : isSelected ? '#f0fdf4' : '#fff',
                  }}
                >
                  {/* Max Discount */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: discountVal > 0 ? '#16a34a' : '#6b7280' }}>
                      {discountVal > 0 ? `${discountVal.toFixed(1)}L` : '—'}
                    </Text>
                  </View>

                  {/* Value Prop */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563', lineHeight: 12 }} numberOfLines={3}>
                      {row.competitorValueProposition || '—'}
                    </Text>
                  </View>

                  {/* Reason */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563', lineHeight: 12 }} numberOfLines={3}>
                      {row.competitorReason || '—'}
                    </Text>
                  </View>

                  {/* Period */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#475569' }}>{row.period || '—'}</Text>
                  </View>

                  {/* Dealer */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563' }} numberOfLines={2}>
                      {row.competitorDealerName || '—'}
                    </Text>
                  </View>

                  {/* Area */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563' }} numberOfLines={2}>
                      {[row.competitorArea, row.competitorCity].filter(Boolean).join(', ') || '—'}
                    </Text>
                  </View>

                  {/* Branding Type */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 9, color: '#4b5563', lineHeight: 12 }} numberOfLines={3}>
                      {row.competitorBrandingType || '—'}
                    </Text>
                  </View>

                  {/* Source */}
                  <View style={{ width: COL_WIDTH, paddingHorizontal: 8 }}>
                    {row.competitorSource ? (
                      <Text style={{ fontSize: 9, fontWeight: '600', color: '#3b82f6' }}>Source</Text>
                    ) : (
                      <Text style={{ fontSize: 9, color: '#9ca3af' }}>—</Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

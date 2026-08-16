import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Filter, ChevronDown, X } from 'lucide-react-native';

interface Props {
  region: string; setRegion: (v: string) => void; regions: string[];
  city: string; setCity: (v: string) => void; cities: string[];
  oem: string; setOem: (v: string) => void; allOems: string[];
  tmlModel: string; setTmlModel: (v: string) => void; tmlModels: string[];
  fromMonth: string; setFromMonth: (v: string) => void;
  toMonth: string; setToMonth: (v: string) => void;
  allMonths: string[];
}

function DropdownModal({
  label, value, options, onSelect,
}: { label: string; value: string; options: string[]; onSelect: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const display = value === 'all' ? `All ${label}s` : value;
  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, flex: 1 }}
      >
        <Text style={{ fontSize: 12, color: '#1f2937', fontWeight: '600', flex: 1 }} numberOfLines={1}>{display}</Text>
        <ChevronDown size={14} color="#6b7280" />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '70%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: '#1f2937' }}>Select {label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}><X size={20} color="#6b7280" /></TouchableOpacity>
            </View>
            <ScrollView>
              {options.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  onPress={() => { onSelect(opt); setOpen(false); }}
                  style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: '#f9fafb', backgroundColor: opt === value ? '#eff6ff' : '#fff' }}
                >
                  <Text style={{ fontSize: 14, color: opt === value ? '#2563eb' : '#374151', fontWeight: opt === value ? '700' : '500' }}>
                    {opt === 'all' ? `All ${label}s` : opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

export default function MarketingFiltersPanel({ 
  region, setRegion, regions, 
  city, setCity, cities, 
  oem, setOem, allOems, 
  tmlModel, setTmlModel, tmlModels,
  fromMonth, setFromMonth,
  toMonth, setToMonth,
  allMonths
}: Props) {
  return (
    <View style={{ backgroundColor: '#f9fafb', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <Filter size={16} color="#4b5563" />
        <Text style={{ fontWeight: '700', color: '#374151', marginLeft: 8, fontSize: 13 }}>Filters</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <DropdownModal label="Model" value={tmlModel} options={['all', ...tmlModels]} onSelect={setTmlModel} />
        <DropdownModal label="Region" value={region} options={regions} onSelect={setRegion} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <DropdownModal label="City" value={city} options={cities} onSelect={setCity} />
        <DropdownModal label="OEM" value={oem} options={allOems} onSelect={setOem} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 10, color: '#6b7280', marginBottom: 4, fontWeight: '600', marginLeft: 2 }}>FROM</Text>
          <DropdownModal label="From Month" value={fromMonth} options={allMonths} onSelect={setFromMonth} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 10, color: '#6b7280', marginBottom: 4, fontWeight: '600', marginLeft: 2 }}>TO</Text>
          <DropdownModal label="To Month" value={toMonth} options={allMonths} onSelect={setToMonth} />
        </View>
      </View>
    </View>
  );
}

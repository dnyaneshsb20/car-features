import React, { useState, useEffect, useRef } from 'react';
import { View, TextInput, TouchableOpacity } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useDebounce } from 'use-debounce';

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  debounceMs?: number;
}

const SearchBox: React.FC<SearchBoxProps> = ({ 
  value, 
  onChange, 
  placeholder = "Search...",
  debounceMs = 300 
}) => {
  const [localValue, setLocalValue] = useState(value);
  const [debouncedValue] = useDebounce(localValue, debounceMs);
  const isExternalReset = useRef(false);

  useEffect(() => {
    if (value !== localValue) {
      isExternalReset.current = true;
      setLocalValue(value);
    }
  }, [value]);

  useEffect(() => {
    if (isExternalReset.current) {
      isExternalReset.current = false;
      return;
    }
    if (debouncedValue !== value) {
      onChange(debouncedValue);
    }
  }, [debouncedValue]);

  return (
    <View className="flex-row items-center border border-gray-200 rounded-lg bg-white px-2 h-8 w-48">
      <Search color="#9ca3af" size={14} />
      <TextInput
        value={localValue}
        onChangeText={setLocalValue}
        placeholder={placeholder}
        className="flex-1 ml-2 text-xs text-gray-700 h-full p-0 m-0"
        placeholderTextColor="#9ca3af"
      />
      {localValue ? (
        <TouchableOpacity onPress={() => setLocalValue('')} className="p-1">
          <X color="#6b7280" size={12} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export default SearchBox;

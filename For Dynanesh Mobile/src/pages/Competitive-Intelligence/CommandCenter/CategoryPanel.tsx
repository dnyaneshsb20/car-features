import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, Linking } from 'react-native';
import { ChevronDown, X } from 'lucide-react-native';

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

  const filteredNews = useMemo(() => {
    return selectedCategory === 'All' || selectedCategory === ''
      ? newsData
      : newsData.filter((item) => item.category === selectedCategory);
  }, [selectedCategory, newsData]);

  const borderClass = borderColor === 'red' ? 'border-red-400' : 'border-blue-400';
  const cardBorderClass = borderColor === 'red' ? 'border-l-red-500' : 'border-l-blue-500';

  const handlePressNews = (url: string) => {
    if (url) {
      Linking.openURL(url).catch(err => console.error("Couldn't load page", err));
    }
  };

  return (
    <View className={`border-2 ${borderClass} p-4 rounded-2xl bg-white h-[450px]`}>
      <View className="flex-row items-center justify-between mb-4 gap-2">
        <View className="flex-row items-center gap-2 flex-1 pr-2">
          {icon}
          <Text className="text-sm font-semibold text-gray-500 uppercase tracking-widest flex-1" numberOfLines={2}>
            {title}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => setOpen(true)}
          className="flex-row items-center justify-between bg-white border border-gray-300 rounded-lg px-2 py-1.5 w-[140px]"
        >
          <Text className="text-xs font-semibold text-gray-800 flex-1 mr-1" numberOfLines={1}>
            {selectedCategory === 'All' || selectedCategory === '' ? 'All Categories' : selectedCategory}
          </Text>
          <ChevronDown size={14} color="#6b7280" />
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} nestedScrollEnabled={true}>
        {filteredNews.length === 0 ? (
          <View className="py-6 items-center">
            <Text className="text-gray-500 italic text-sm">No news in this category.</Text>
          </View>
        ) : (
          filteredNews.map((item, idx) => (
            <TouchableOpacity
              key={idx}
              onPress={() => handlePressNews(item.source)}
              className={`mb-3 p-3 rounded-r-md border-l-4 ${cardBorderClass} bg-white shadow-sm border-t border-r border-b border-gray-100`}
            >
              {item.brief && <Text className="text-xs text-gray-800 font-medium mb-1 leading-relaxed">{item.brief}</Text>}
              {item.impact && <Text className="text-xs text-gray-600 leading-relaxed mt-1">{item.impact}</Text>}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Dropdown Modal */}
      <Modal visible={open} transparent animationType="fade">
        <View className="flex-1 bg-black/50 justify-center p-4">
          <View className="bg-white rounded-xl max-h-[80%] overflow-hidden">
             <View className="p-4 border-b border-gray-200 flex-row items-center justify-between bg-gray-50">
               <Text className="font-bold text-gray-800 text-lg">Select Category</Text>
               <TouchableOpacity onPress={() => setOpen(false)}><X color="#6b7280" size={20} /></TouchableOpacity>
             </View>
             <ScrollView className="p-2">
                <TouchableOpacity
                  onPress={() => { setSelectedCategory(defaultCategory); setOpen(false); }}
                  className={`p-3 rounded-lg mb-1 ${selectedCategory === defaultCategory ? (borderColor === 'red' ? 'bg-red-600' : 'bg-blue-600') : 'bg-transparent'}`}
                >
                  <Text className={selectedCategory === defaultCategory ? 'text-white font-bold' : 'text-gray-700'}>All Categories</Text>
                </TouchableOpacity>
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category}
                    onPress={() => { setSelectedCategory(category); setOpen(false); }}
                    className={`p-3 rounded-lg mb-1 ${selectedCategory === category ? (borderColor === 'red' ? 'bg-red-600' : 'bg-blue-600') : 'bg-transparent'}`}
                  >
                    <Text className={selectedCategory === category ? 'text-white font-bold' : 'text-gray-700'}>{category}</Text>
                  </TouchableOpacity>
                ))}
             </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default CategoryPanel;

import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { X, ThumbsUp, ThumbsDown } from 'lucide-react-native';
import { Button } from '../../components/button';

interface FeedbackDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (feedback: { type: 'like' | 'dislike'; comment: string }) => void;
  feedbackType: 'like' | 'dislike';
  newsTitle?: string;
  isSubmitting?: boolean;
}

const FeedbackDialog: React.FC<FeedbackDialogProps> = ({
  isOpen,
  onClose,
  onSubmit,
  feedbackType,
  newsTitle = '',
  isSubmitting = false,
}) => {
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setComment('');
      setError('');
    }
  }, [isOpen]);

  const handleSubmit = () => {
    if (!comment.trim()) {
      setError('Please provide your feedback');
      return;
    }
    if (comment.trim().length < 5) {
      setError('Feedback must be at least 5 characters');
      return;
    }
    onSubmit({ type: feedbackType, comment: comment.trim() });
  };

  const isLike = feedbackType === 'like';
  const IconComponent = isLike ? ThumbsUp : ThumbsDown;
  const title = isLike ? 'Share Your Positive Feedback' : 'Share Your Concerns';
  const iconColor = isLike ? '#16a34a' : '#dc2626';
  const iconBgColor = isLike ? 'bg-green-50' : 'bg-red-50';

  return (
    <Modal visible={isOpen} transparent animationType="fade">
      <View className="flex-1 bg-black/50 items-center justify-center p-4">
        <View className="bg-white rounded-lg w-full max-w-md">
          <View className="flex-row items-center justify-between p-4 border-b border-gray-100">
            <View className="flex-row items-center gap-3">
              <View className={`p-2 rounded-full ${iconBgColor}`}>
                <IconComponent color={iconColor} size={20} />
              </View>
              <Text className="text-lg font-bold text-gray-900">{title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={isSubmitting}>
              <X color="#9ca3af" size={20} />
            </TouchableOpacity>
          </View>

          <View className="p-4 space-y-4">
            {newsTitle ? (
              <View className="bg-gray-50 rounded-md p-3 border border-gray-200">
                <Text className="text-xs text-gray-500 mb-1">News Article:</Text>
                <Text className="text-sm text-gray-700" numberOfLines={2}>{newsTitle}</Text>
              </View>
            ) : null}

            <View>
              <Text className="font-semibold text-sm text-gray-700 mb-2">
                Your Feedback {isLike ? '✨' : '⚠️'}
              </Text>
              <TextInput
                value={comment}
                onChangeText={(text) => { setComment(text); setError(''); }}
                editable={!isSubmitting}
                multiline
                placeholder={isLike ? 'What did you like about this news?' : 'What concerns do you have?'}
                className="w-full h-32 px-3 py-2 text-sm border border-gray-300 rounded-md bg-white text-black"
                textAlignVertical="top"
                maxLength={500}
              />
              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-xs text-gray-500">Minimum 5 chars</Text>
                <Text className={`text-xs ${comment.length > 450 ? 'text-orange-600' : 'text-gray-500'}`}>
                  {comment.length}/500
                </Text>
              </View>
              {error ? (
                <Text className="text-xs text-red-600 mt-1">⚠️ {error}</Text>
              ) : null}
            </View>
          </View>

          <View className="flex-row justify-end gap-3 p-4 border-t border-gray-100 bg-gray-50 rounded-b-lg">
            <Button onPress={onClose} disabled={isSubmitting} variant="outline" className="px-4 py-2">
              <Text>Cancel</Text>
            </Button>
            <Button
              onPress={handleSubmit}
              disabled={isSubmitting || !comment.trim()}
              className={`px-4 py-2 flex-row items-center ${isLike ? 'bg-green-600' : 'bg-red-600'}`}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <IconComponent color="#fff" size={16} />
                  <Text className="text-white ml-2">Submit</Text>
                </>
              )}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default FeedbackDialog;

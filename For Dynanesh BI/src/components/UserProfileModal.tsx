import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Image,
  Platform,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { LogOut } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootState } from '../store/store';
import { logoutUser } from '../store/userSlice';

interface UserProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ visible, onClose }) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const user = useSelector((state: RootState) => state.user);
  const [imgError, setImgError] = useState(false);

  const firstName = user?.givenName || '';
  const lastName = user?.surname || '';
  const fullName = `${firstName} ${lastName}`.trim() || user?.userPrincipalName?.split('@')[0] || 'User';
  const userEmail = user?.userPrincipalName || '';
  const photoUrl = user?.photoUrl || '';

  function getInitials(first = '', last = '') {
    const f = first[0]?.toUpperCase() || '';
    const l = last[0]?.toUpperCase() || '';
    return `${f}${l}` || 'U';
  }

  function getColorFromName(name: string) {
    const colors = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#9333ea'];
    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[hash % colors.length];
  }

  const initials = getInitials(firstName, lastName);
  const avatarColor = getColorFromName(fullName);

  const handleSignOut = () => {
    onClose();
    dispatch(logoutUser());
  };

  const topOffset = Math.max(insets.top, Platform.OS === 'ios' ? 44 : 24) + 48;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View className="flex-1 bg-black/25">
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View
              style={{
                position: 'absolute',
                top: topOffset,
                right: 16,
                width: 250,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.15,
                shadowRadius: 16,
                elevation: 10,
              }}
              className="bg-white rounded-2xl border border-slate-200/80 p-3"
            >
              {/* User Identity Header */}
              <View className="flex-row items-center px-1 py-1">
                <View
                  style={{ backgroundColor: photoUrl && !imgError ? 'transparent' : avatarColor }}
                  className="w-10 h-10 rounded-full items-center justify-center overflow-hidden mr-3 shrink-0"
                >
                  {photoUrl && !imgError ? (
                    <Image
                      source={{ uri: photoUrl }}
                      className="w-full h-full"
                      resizeMode="cover"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <Text className="text-white font-bold text-sm">{initials}</Text>
                  )}
                </View>

                <View className="flex-1 min-w-0">
                  <Text className="text-sm font-bold text-slate-900 leading-tight" numberOfLines={1}>
                    {fullName}
                  </Text>
                  <Text className="text-[11px] text-slate-500 mt-0.5 leading-tight" numberOfLines={1}>
                    {userEmail}
                  </Text>
                </View>
              </View>

              {/* Separator */}
              <View className="h-[1px] bg-slate-100 my-2" />

              {/* Log out Button */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleSignOut}
                className="flex-row items-center px-2.5 py-2 rounded-xl"
              >
                <LogOut size={16} color="#e11d48" className="mr-2.5" />
                <Text className="text-xs font-semibold text-rose-600">
                  Log out
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};


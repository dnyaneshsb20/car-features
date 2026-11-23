import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import Svg, { Defs, LinearGradient, Stop, Text as SvgText, Path, Rect } from 'react-native-svg';
import { AlertCircle, X } from 'lucide-react-native';
import { WebView } from 'react-native-webview';
import { setUser, type UserRole } from '../store/userSlice';
import { apiService } from '../services/api';

// Injected bridge script to capture authenticated session from portal
const INJECTED_SSO_BRIDGE = `
(function() {
  // Suppress intrusive browser alerts from the web portal
  try {
    window.alert = function(msg) {
      console.log('Suppressed web alert:', msg);
    };
  } catch(e) {}

  function checkAuth() {
    try {
      var raw = sessionStorage.getItem('tml_user_data');
      if (raw) {
        var data = JSON.parse(raw);
        if (data && data.userPrincipalName && data.valid_user !== 'false') {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'TML_AUTH_SUCCESS',
            payload: data
          }));
          return true;
        }
      }
    } catch(e) {}
    return false;
  }

  // Check periodically for session storage authentication
  var timer = setInterval(function() {
    if (checkAuth()) {
      clearInterval(timer);
    }
  }, 400);

  // If on login page, click Microsoft SSO button automatically
  // Protect: only auto-click on initial page load, NOT when returning with auth tokens!
  var hasReturnTokens = window.location.hash.indexOf('id_token') !== -1 || 
                        window.location.hash.indexOf('client_info') !== -1 ||
                        window.location.search.indexOf('code=') !== -1;

  if (!hasReturnTokens) {
    setTimeout(function() {
      var buttons = document.querySelectorAll('button');
      for (var i = 0; i < buttons.length; i++) {
        var text = (buttons[i].innerText || buttons[i].textContent || '').toLowerCase();
        if (text.indexOf('microsoft') !== -1) {
          buttons[i].click();
          break;
        }
      }
    }, 600);
  }
})();
true;
`;

export default function LoginScreen() {
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [ssoModalVisible, setSsoModalVisible] = useState(false);
  const [ssoProcessing, setSsoProcessing] = useState(false);

  // Parse Name from Email
  const parseNameFromEmail = (email: string) => {
    const lower = email.toLowerCase().trim();
    if (lower === 'k0000001.sat@tatamotors.com') {
      return { firstName: 'Karankumar', lastName: 'Khandelwal' };
    }
    const username = email.split('@')[0];
    const parts = username.split(/[._]/);
    if (parts.length >= 2) {
      const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
      const last = parts[parts.length - 1].charAt(0).toUpperCase() + parts[parts.length - 1].slice(1).toLowerCase();
      return { firstName: first, lastName: last };
    }
    return {
      firstName: username.charAt(0).toUpperCase() + username.slice(1),
      lastName: '',
    };
  };

  // Handle successful corporate Microsoft authentication
  const handleSuccessfulAuth = async (data: any) => {
    setSsoModalVisible(false);
    setSsoProcessing(false);

    const email = (data.userPrincipalName || '').toLowerCase().trim();
    if (!email) {
      setErrorMessage('No email address returned from Microsoft corporate session.');
      return;
    }

    setLoading(true);

    try {
      // Live Tata Motors Azure RBAC permission check
      const role: UserRole = await apiService.fetchUserRole(email);

      const fallbackName = parseNameFromEmail(email);
      const firstName = data.firstname || fallbackName.firstName;
      const lastName = data.surname || fallbackName.lastName;

      // Successfully authenticated via Microsoft and verified by Tata Motors RBAC
      dispatch(
        setUser({
          userPrincipalName: email,
          givenName: firstName,
          surname: lastName,
          photoUrl: data.photoUrl || '',
          selectedRole: role || 'sales_marketing_manager',
          isAccessDenied: false,
          isAuthenticated: true,
          department: 'Tata Motors',
        })
      );
    } catch (err: any) {
      if (err.message === 'ACCESS_DENIED') {
        setErrorMessage(
          'Access Denied: Your account is authenticated with Microsoft, but does not have an assigned role for SPIRO AI. Please contact your administrator.'
        );
      } else if (err.message === 'SERVER_TIMEOUT') {
        setErrorMessage('Authentication request timed out. Please check your internet connection.');
      } else {
        setErrorMessage('Authentication server error. Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Parse token fragment directly from WebView navigation URL
  const handleWebViewNavigation = (navState: any) => {
    const url = navState.url || '';

    // Check if redirect contains authentication tokens in fragment
    if (url.includes('#') && (url.includes('id_token=') || url.includes('client_info='))) {
      try {
        const hash = url.split('#')[1];
        const params = new URLSearchParams(hash);
        const idToken = params.get('id_token');
        const clientInfo = params.get('client_info');

        if (idToken) {
          // Decode JWT payload (middle part)
          const payloadBase64 = idToken.split('.')[1];
          const normalized = payloadBase64.replace(/-/g, '+').replace(/_/g, '/');
          const decodedJson = atob(normalized);
          const claims = JSON.parse(decodedJson);

          const email = (claims.preferred_username || claims.email || claims.upn || '').toLowerCase();
          const name = claims.name || '';
          const nameParts = name.split(' ');
          const firstName = claims.given_name || nameParts[0] || '';
          const lastName = claims.family_name || nameParts.slice(1).join(' ') || '';

          if (email) {
            handleSuccessfulAuth({
              userPrincipalName: email,
              firstname: firstName,
              surname: lastName,
            });
            return;
          }
        }

        if (clientInfo) {
          const decoded = JSON.parse(atob(clientInfo.replace(/-/g, '+').replace(/_/g, '/')));
          if (decoded && decoded.uid) {
            setSsoProcessing(true);
          }
        }
      } catch (e) {
        console.log('Error parsing token from URL fragment:', e);
      }
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          className="flex-1 px-6 py-6"
        >
          {/* Center Brand & Login Section */}
          <View className="items-center">
            {/* Dual Brand Logos: Tata Motors & Digital AI */}
            <View className="flex-row items-center justify-center gap-3 mb-4">
              <View className="w-14 h-14 bg-white rounded-2xl items-center justify-center border border-slate-200 shadow-sm">
                <Svg width={36} height={36} viewBox="0 0 24 24" fill="#2563eb">
                  <Path d="M9.774 11.568c.193-1.322.168-2.013-1.768-1.906-2.223.124-4.476.265-7.849 1.027A5.63 5.63 0 0 0 0 12c0 1.52.618 2.99 1.787 4.254 1.06 1.144 2.556 2.095 4.326 2.752a15.48 15.48 0 0 0 2.014.588c.13-.527.959-3.907 1.616-7.823l.03-.202m14.07-.88c-3.372-.762-5.624-.902-7.846-1.026-1.937-.107-1.962.584-1.768 1.906l.046.298c.65 3.848 1.458 7.16 1.598 7.72C20.595 18.508 24 15.516 24 12c0-.443-.054-.88-.157-1.311m-.491-1.324a7.163 7.163 0 0 0-1.14-1.618c-1.06-1.144-2.555-2.095-4.325-2.752-1.784-.662-3.82-1.011-5.887-1.011-2.068 0-4.103.35-5.887 1.01-1.77.658-3.266 1.61-4.326 2.753A7.17 7.17 0 0 0 .648 9.366c2.304-.557 6.245-1.293 9.904-1.37.353-.008.596.105.756.307.196.248.18 1.128.175 1.522l-.104 10.18a18.507 18.507 0 0 0 1.244 0l-.104-10.18c-.005-.394-.02-1.274.175-1.522.16-.202.403-.315.756-.308 3.658.078 7.597.813 9.902 1.37z" />
                </Svg>
              </View>
              <View className="h-14 px-3.5 bg-white rounded-2xl items-center justify-center border border-slate-200 shadow-sm">
                <Image
                  source={require('../assets/Digital-AI.png')}
                  style={{ width: 85, height: 42 }}
                  resizeMode="contain"
                />
              </View>
            </View>

            {/* SPIRO AI Gradient Banner */}
            <View style={{ width: 220, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Svg height="100%" width="100%" viewBox="0 0 200 48">
                <Defs>
                  <LinearGradient id="loginGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor="#2563eb" stopOpacity="1" />
                    <Stop offset="50%" stopColor="#3b82f6" stopOpacity="1" />
                    <Stop offset="100%" stopColor="#16a34a" stopOpacity="1" />
                  </LinearGradient>
                </Defs>
                <SvgText
                  fill="url(#loginGrad)"
                  fontSize="34"
                  fontWeight="bold"
                  x="100"
                  y="36"
                  textAnchor="middle"
                  letterSpacing="3"
                >
                  SPIRO AI
                </SvgText>
              </Svg>
            </View>

            <View className="flex-row items-center justify-center mt-1 mb-8">
              <View className="h-[1px] w-6 bg-blue-300 mr-2" />
              <Text className="text-[10px] font-bold tracking-widest uppercase">
                <Text className="text-blue-600">See Risk</Text>
                <Text className="text-gray-400"> • </Text>
                <Text className="text-green-600">Seize Opportunity</Text>
              </Text>
              <View className="h-[1px] w-6 bg-green-300 ml-2" />
            </View>

            {/* Enterprise Sign In Header */}
            <Text className="text-2xl font-black text-slate-900 text-center tracking-tight mb-6">
              Enterprise Sign In
            </Text>

            {/* Error Feedback */}
            {errorMessage ? (
              <View className="w-full flex-row items-center bg-rose-50 border border-rose-200 px-3.5 py-3 rounded-xl mb-6">
                <AlertCircle size={18} color="#e11d48" className="mr-2.5 shrink-0" />
                <Text className="text-xs text-rose-800 font-semibold flex-1 leading-snug">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Microsoft SSO Action Button */}
            <TouchableOpacity
              onPress={() => {
                setErrorMessage('');
                setSsoModalVisible(true);
              }}
              disabled={loading}
              activeOpacity={0.8}
              className={`w-full flex-row items-center justify-center bg-white border border-slate-300 py-4 px-4 rounded-2xl shadow-xs ${
                loading ? 'opacity-60' : ''
              }`}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#2563eb" className="mr-3" />
              ) : (
                /* Authentic 4-color Microsoft Logo */
                <View className="w-5 h-5 mr-3 justify-center items-center">
                  <Svg width={20} height={20} viewBox="0 0 21 21">
                    <Rect x="1" y="1" width="9" height="9" fill="#f25022" />
                    <Rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                    <Rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                    <Rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                  </Svg>
                </View>
              )}
              <Text className="text-sm font-bold text-slate-800 tracking-tight">
                {loading ? 'Verifying Tata Motors Account...' : 'Sign in with Microsoft'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Microsoft In-App Single Sign-On Modal */}
      <Modal
        visible={ssoModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSsoModalVisible(false)}
      >
        <SafeAreaView className="flex-1 bg-white">
          {/* In-App Browser Header */}
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
            <View className="flex-row items-center flex-1 mr-3">
              <View className="w-8 h-8 rounded-lg bg-white border border-slate-200 items-center justify-center mr-2.5 shadow-xs">
                <Svg width={16} height={16} viewBox="0 0 21 21">
                  <Rect x="1" y="1" width="9" height="9" fill="#f25022" />
                  <Rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                  <Rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                  <Rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                </Svg>
              </View>
              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-900" numberOfLines={1}>
                  Microsoft Sign-In
                </Text>
                <Text className="text-[10px] text-slate-500" numberOfLines={1}>
                  login.microsoftonline.com
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => {
                setSsoModalVisible(false);
                setSsoProcessing(false);
              }}
              className="p-1.5 rounded-full bg-slate-200"
            >
              <X size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          {/* Microsoft Auth Portal WebView */}
          <View className="flex-1 relative">
            <WebView
              source={{ uri: 'https://tml-az-dev-pvops-psai-fe-app.azurewebsites.net/' }}
              injectedJavaScript={INJECTED_SSO_BRIDGE}
              onMessage={(event) => {
                try {
                  const data = JSON.parse(event.nativeEvent.data);
                  if (data.type === 'TML_AUTH_SUCCESS' && data.payload) {
                    handleSuccessfulAuth(data.payload);
                  }
                } catch (e) {
                  console.log('Error parsing WebView message:', e);
                }
              }}
              onNavigationStateChange={handleWebViewNavigation}
              startInLoadingState={true}
              renderLoading={() => (
                <View className="absolute inset-0 items-center justify-center bg-white z-10">
                  <ActivityIndicator size="large" color="#2563eb" />
                  <Text className="text-xs font-bold text-slate-600 mt-3">
                    Connecting to Microsoft Authentication...
                  </Text>
                </View>
              )}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              sharedCookiesEnabled={true}
              thirdPartyCookiesEnabled={true}
            />

            {ssoProcessing && (
              <View className="absolute inset-0 bg-white/90 items-center justify-center z-20 px-6">
                <ActivityIndicator size="large" color="#2563eb" />
                <Text className="text-sm font-bold text-slate-900 mt-4 text-center">
                  Authenticating with Tata Motors Identity...
                </Text>
                <Text className="text-xs text-slate-500 mt-1 text-center">
                  Verifying single sign-on security tokens
                </Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}


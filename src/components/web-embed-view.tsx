import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import WebView, { type WebViewProps } from 'react-native-webview';
import type {
  WebViewErrorEvent,
  WebViewMessageEvent,
} from 'react-native-webview/lib/WebViewTypes';
import { useGymApp } from '../context/gym-app-context';
import { clearPendingCheckIn } from '../storage/settings';
import { radius, spacing } from '../theme';

export type EmbedTabName = 'diet' | 'budget' | 'study' | 'report' | 'settings';

interface WebViewHandle {
  reload: () => void;
}

const NativeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

interface WebEmbedViewProps {
  tab: EmbedTabName;
}

/**
 * Embedded LifeTraker web view locked to a single app tab (`?tab=...&embed=1`)
 * with native loading/error overlays and session bridge back to GymAppContext.
 */
export function WebEmbedView({ tab }: WebEmbedViewProps) {
  const {
    settings,
    theme,
    webReloadToken,
    linkSessionFromWebView,
    signOut,
  } = useGymApp();
  const webViewRef = useRef<WebViewHandle | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const targetUrl = useMemo(() => {
    const trimmed = settings.websiteUrl.trim().replace(/\/+$/, '');
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      return '';
    }
    return `${trimmed}/?tab=${tab}&embed=1`;
  }, [settings.websiteUrl, tab]);

  const handleMessage = async (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        uid?: string;
        email?: string;
        refreshToken?: string;
      };
      if (msg.type === 'LIFETRAKER_AUTH_SESSION' && msg.uid && msg.refreshToken) {
        await linkSessionFromWebView({
          uid: msg.uid,
          email: msg.email || '',
          refreshToken: msg.refreshToken,
          updatedAt: Date.now(),
        });
      } else if (msg.type === 'LIFETRAKER_AUTH_LOGOUT') {
        await signOut();
      } else if (msg.type === 'LIFETRAKER_CHECKIN_CONSUMED') {
        await clearPendingCheckIn();
      }
    } catch {
      // Ignore unrelated messages from page scripts
    }
  };

  if (!targetUrl) {
    return (
      <View style={[styles.centerBox, { backgroundColor: theme.bg }]}>
        <MaterialIcons name="link-off" size={32} color={theme.text3} />
        <Text style={[styles.errorTitle, { color: theme.text }]}>
          Website URL not configured
        </Text>
        <Text style={[styles.errorBody, { color: theme.text2 }]}>
          Set a valid https:// URL in Settings → App Server.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <NativeWebView
        key={`${targetUrl}:${webReloadToken}`}
        ref={webViewRef}
        source={{ uri: targetUrl }}
        style={[styles.webview, { backgroundColor: theme.bg }]}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        onMessage={handleMessage}
        onLoadStart={() => {
          setLoading(true);
          setLoadError(null);
        }}
        onLoadEnd={() => {
          setLoading(false);
        }}
        onError={(e: WebViewErrorEvent) => {
          setLoading(false);
          setLoadError(
            e.nativeEvent.description || 'Unable to load web module.'
          );
        }}
      />

      {loading ? (
        <View
          pointerEvents="none"
          style={[styles.loadingOverlay, { backgroundColor: `${theme.bg}dd` }]}
        >
          <ActivityIndicator size="large" color={theme.accent} />
          <Text style={[styles.loadingText, { color: theme.text2 }]}>
            Loading {tab}...
          </Text>
        </View>
      ) : null}

      {loadError ? (
        <View style={[styles.errorOverlay, { backgroundColor: theme.bg }]}>
          <MaterialIcons name="cloud-off" size={34} color={theme.red} />
          <Text style={[styles.errorTitle, { color: theme.text }]}>
            Could not connect
          </Text>
          <Text style={[styles.errorBody, { color: theme.text2 }]}>
            {loadError}
          </Text>
          <Pressable
            onPress={() => {
              setLoadError(null);
              setLoading(true);
              webViewRef.current?.reload();
            }}
            style={({ pressed }) => [
              styles.retryBtn,
              { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <MaterialIcons name="refresh" size={18} color={theme.onAccent} />
            <Text style={[styles.retryBtnText, { color: theme.onAccent }]}>Retry</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  errorOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  errorBody: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  retryBtn: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.full,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  retryBtnText: {
    color: '#09090b',
    fontSize: 14,
    fontWeight: '800',
  },
});

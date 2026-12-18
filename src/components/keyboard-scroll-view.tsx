import React, {
  type ComponentRef,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Dimensions,
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  RefreshControl,
  ScrollView,
  type ScrollViewProps,
  type StyleProp,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ScrollViewInstance = ComponentRef<typeof ScrollView>;
export type TextInputInstance = ComponentRef<typeof TextInput>;

interface KeyboardScrollContextValue {
  keyboardVisible: boolean;
  keyboardHeight: number;
  registerFocusedInput: (
    inputRef: React.RefObject<TextInputInstance | null>
  ) => void;
}

const KeyboardScrollContext = createContext<KeyboardScrollContextValue>({
  keyboardVisible: false,
  keyboardHeight: 0,
  registerFocusedInput: () => {},
});

export function useKeyboardScroll(): KeyboardScrollContextValue {
  return useContext(KeyboardScrollContext);
}

interface KeyboardScrollViewProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
  refreshTintColor?: string;
  style?: StyleProp<ViewStyle>;
  extraBottomPadding?: number;
}

/**
 * Edge-to-edge safe ScrollView for Android & iOS that prevents soft keyboards
 * from covering focused inputs or causing SwipeRefreshLayout/ScrollView jumps.
 */
export function KeyboardScrollView({
  children,
  contentContainerStyle,
  refreshing = false,
  onRefresh,
  refreshTintColor,
  style,
  extraBottomPadding = 32,
}: KeyboardScrollViewProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const scrollYRef = useRef(0);
  const activeInputRef = useRef<React.RefObject<TextInputInstance | null> | null>(
    null
  );
  const keyboardTopYRef = useRef<number>(Dimensions.get('window').height);
  const keyboardHeightRef = useRef<number>(0);

  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const ensureInputVisible = useCallback(
    (
      inputRef: React.RefObject<TextInputInstance | null> | null,
      kbTopY: number
    ) => {
      const node = inputRef?.current;
      if (!node || typeof node.measureInWindow !== 'function') return;

      node.measureInWindow(
        (_x: number, y: number, _width: number, height: number) => {
          if (!Number.isFinite(y) || !Number.isFinite(height) || height <= 0) {
            return;
          }
          const safeBottom = kbTopY - 36;
          const safeTop = insets.top + 64;

          if (y + height > safeBottom) {
            const delta = y + height - safeBottom;
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current + delta),
              animated: true,
            });
          } else if (y < safeTop) {
            const delta = safeTop - y;
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current - delta),
              animated: true,
            });
          }
        }
      );
    },
    [insets.top]
  );

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const winH = Dimensions.get('window').height;
      const kbH = event.endCoordinates?.height || 0;
      const screenY = event.endCoordinates?.screenY;
      const kbTopY =
        typeof screenY === 'number' && screenY > 0 ? screenY : winH - kbH;

      keyboardTopYRef.current = kbTopY;
      keyboardHeightRef.current = kbH;
      setKeyboardHeight(kbH);

      if (activeInputRef.current) {
        setTimeout(() => {
          ensureInputVisible(activeInputRef.current, kbTopY);
        }, 60);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
      keyboardTopYRef.current = Dimensions.get('window').height;
      activeInputRef.current = null;
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [ensureInputVisible]);

  const registerFocusedInput = useCallback(
    (inputRef: React.RefObject<TextInputInstance | null>) => {
      activeInputRef.current = inputRef;
      if (keyboardHeightRef.current > 0) {
        setTimeout(() => {
          ensureInputVisible(inputRef, keyboardTopYRef.current);
        }, 50);
      }
    },
    [ensureInputVisible]
  );

  const contextValue = useMemo(
    () => ({
      keyboardVisible: keyboardHeight > 0,
      keyboardHeight,
      registerFocusedInput,
    }),
    [keyboardHeight, registerFocusedInput]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollYRef.current = e.nativeEvent.contentOffset.y;
    },
    []
  );

  // Keep RefreshControl stably mounted on Android; unmounting it on keyboardDidShow
  // re-parents SwipeRefreshLayout and immediately blurs the focused TextInput.
  const refreshControlProp: ScrollViewProps['refreshControl'] = onRefresh ? (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      enabled={keyboardHeight === 0}
      tintColor={refreshTintColor}
      colors={refreshTintColor ? [refreshTintColor] : undefined}
    />
  ) : undefined;

  return (
    <KeyboardScrollContext.Provider value={contextValue}>
      <ScrollView
        ref={scrollRef}
        style={style}
        contentContainerStyle={[
          contentContainerStyle,
          {
            paddingBottom:
              keyboardHeight > 0 ? keyboardHeight + 64 : extraBottomPadding,
          },
        ]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        overScrollMode="never"
        removeClippedSubviews={false}
        refreshControl={refreshControlProp}
      >
        {children}
        {keyboardHeight > 0 ? <View style={{ height: 24 }} /> : null}
      </ScrollView>
    </KeyboardScrollContext.Provider>
  );
}

/**
 * Drop-in TextInput that automatically brings itself into view above the keyboard
 * when placed inside KeyboardScrollView.
 */
export function FocusableInput({ onFocus, ...rest }: TextInputProps) {
  const inputRef = useRef<TextInputInstance | null>(null);
  const { registerFocusedInput } = useKeyboardScroll();

  return (
    <TextInput
      ref={inputRef}
      disableFullscreenUI
      {...rest}
      onFocus={(e) => {
        registerFocusedInput(inputRef);
        onFocus?.(e);
      }}
    />
  );
}

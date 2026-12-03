import { useImperativeHandle, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewNavigation, type WebViewProps } from 'react-native-webview';

import { READER_HTML } from './page';
import type { ReaderHandle, ReaderMessage } from './bridge';

// The reader's page on a phone: a WebView holding foliate-js (src/reader/page.ts). It loads nothing from the network:
// the book and fonts are handed in by the app, and any link that tries to leave goes nowhere.

const ORIGIN = 'https://reader.storyheart.invalid/';

// react-native-webview's class typing intersects its props with `undefined` under this TypeScript; this is the same
// component, typed by its props.
type WebHandle = { injectJavaScript: (script: string) => void };
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebHandle> }>;

export function ReaderView({ ref, onMessage, background }: { ref: Ref<ReaderHandle>; onMessage: (m: ReaderMessage) => void; background: string }) {
  const web = useRef<WebHandle>(null);
  const [gen, setGen] = useState(0);
  useImperativeHandle(ref, () => ({
    reload: () => setGen((g) => g + 1),
    send: (cmd) => web.current?.injectJavaScript(`window.storyHeart&&window.storyHeart.receive(${JSON.stringify(JSON.stringify(cmd))});true;`),
    part: (s) => web.current?.injectJavaScript(`window.storyHeart&&window.storyHeart.part(${JSON.stringify(s)});true;`),
  }));
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]}>
      <WebView
        key={gen}
        ref={web}
        onRenderProcessGone={() => {
          onMessage({ type: 'gone' });
          setGen((g) => g + 1);
        }}
        source={{ html: READER_HTML, baseUrl: ORIGIN }}
        originWhitelist={['https://reader.storyheart.invalid', 'about:*', 'blob:*', 'data:*']}
        onShouldStartLoadWithRequest={(r: WebViewNavigation) => r.url.startsWith(ORIGIN) || r.url.startsWith('about:') || r.url.startsWith('blob:') || r.url.startsWith('data:')}
        onMessage={(e: WebViewMessageEvent) => {
          try {
            onMessage(JSON.parse(e.nativeEvent.data) as ReaderMessage);
          } catch {
            // Not ours.
          }
        }}
        style={{ backgroundColor: background }}
        containerStyle={{ backgroundColor: background }}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        setSupportMultipleWindows={false}
        // Everything stays in the app: no Share, Web search, Translate or other apps over a selection. The reader's own
        // "Keep this line" is the one thing to do with it.
        menuItems={[]}
        javaScriptCanOpenWindowsAutomatically={false}
        mediaPlaybackRequiresUserAction
        textZoom={100}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        setBuiltInZoomControls={false}
        cacheEnabled={false}
        incognito
        webviewDebuggingEnabled={__DEV__}
        androidLayerType="hardware"
      />
    </View>
  );
}

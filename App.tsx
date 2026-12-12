import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { WebView } from 'react-native-webview';
import { HTML } from './src/html';

export default function App() {
  const bg = useColorScheme() === 'dark' ? '#111312' : '#ffffff';
  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      <StatusBar style="auto" />
      <WebView
        style={[styles.root, { backgroundColor: bg }]}
        originWhitelist={['*']}
        source={{ html: HTML, baseUrl: 'https://ritim.local/' }}
        domStorageEnabled
        javaScriptEnabled
        bounces={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        allowsBackForwardNavigationGestures={false}
        setSupportMultipleWindows={false}
        allowsInlineMediaPlayback
        hideKeyboardAccessoryView
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

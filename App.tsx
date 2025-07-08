// App.tsx
import React, { useRef, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Switch, StyleSheet } from 'react-native';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import * as FileSystem from 'expo-file-system';
import { useWebSocket } from './hooks/useWebSocket'; // your reconnection hook
import WelcomeScreen from './components/WelcomeScreen';
import TalkPanel from './components/TalkPanel';
import { playBase64Audio } from './components/AudioPlayer';
import { LinearGradient } from 'expo-linear-gradient';

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const ws = useRef<WebSocket | null>(null);
  // const [connected, setConnected] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [autoStop, setAutoStop] = useState(false);

  // 歡迎頁顯示 2 秒後自動消失
  useEffect(() => {
    if (isWsReady && showWelcome) {
      const timer = setTimeout(() => setShowWelcome(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [showWelcome]);

  const getCurrentTimestamp = () => {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { hour12: false });
  };

  // WebSocket 連線
  const { connected: isWsReady, sendMessage, error } = useWebSocket({
    url: 'wss://memorykeeper.duckdns.org/ws',
    onMessage: (data) => {
      console.log(`[${getCurrentTimestamp()}] 📩 Server replied`);

      if (data.type === 'text') {
        // handle transcription display
      } else if (data.type === 'audio') {
        playBase64Audio(data.payload);
      }
    },
    onClose: () => {
      console.log('🔕 Connection closed');
    },
  });

  // 計時器
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isRecording) {
      timer = setInterval(() => setSeconds(s => s + 1), 1000);
    }
    return () => clearInterval(timer);
  }, [isRecording]);

  // 錄音開始
  const startRecording = async () => {
    try {
      setSeconds(0);
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) return;
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await rec.startAsync();
      setRecording(rec);
      setIsRecording(true);

      // 自動停止模式下，啟動靜音偵測
      // if (autoStop) {
      //   listenSilence(rec);
      // }
    } catch (e) {
      console.error('錄音失敗', e);
    }
  };

  // 錄音停止並發送
  const stopRecording = async () => {
    try {
      if (!recording) return;
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setIsRecording(false);
      setRecording(null);
      if (uri && isWsReady) {
        // 讀取檔案並轉成 base64 字串
        const base64Audio = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        // ws.current?.send(base64); // 直接傳 base64 字串
        //       console.log(`[${getCurrentTimestamp()}] Sending audio to server...`);
        sendMessage({
          type: 'audio',
          payload: base64Audio,
        });
      }
    } catch (e) {
      console.error('停止錄音失敗', e);
    }
  };

  // 靜音偵測（簡易版，僅用時長模擬）
  // const listenSilence = async (rec: Audio.Recording) => {
  //   let silenceSeconds = 0;
  //   const interval = setInterval(async () => {
  //     // 取得音量數據（expo-av 暫時無法直接取得，這裡僅用時長模擬）
  //     silenceSeconds += 1;
  //     if (!isRecording) {
  //       clearInterval(interval);
  //       return;
  //     }
  //     if (silenceSeconds >= 2) { // 偵測到2秒靜音（實際應用需用原生模組取得音量）
  //       clearInterval(interval);
  //       await stopRecording();
  //     }
  //   }, 1000);
  // };

  // 按鈕事件
  const handlePressIn = () => { if (!autoStop) startRecording(); };
  const handlePressOut = () => { if (!autoStop) stopRecording(); };
  const handlePress = () => {
    if (autoStop) {
      if (!isRecording) startRecording();
      // 停止由靜音自動觸發
    }
  };

  return (
    <LinearGradient
      colors={['#7b6cf6', '#6c47e3']}
      style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
      start={[0, 0]}
      end={[0, 1]}
    >
      {!isWsReady ? (
        <WelcomeScreen />
      ) : (
        <TalkPanel
          isRecording={isRecording}
          seconds={seconds}
          handlePressIn={handlePressIn}
          handlePressOut={handlePressOut}
          handlePress={handlePress}
          autoStop={autoStop}
          error={error}
        />
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' },
  status: { marginBottom: 20, fontSize: 18 },
  button: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center', margin: 20 },
  buttonText: { color: '#fff', fontSize: 24 },
});

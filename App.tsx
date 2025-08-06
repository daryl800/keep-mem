// App.tsx
import React, { useRef, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  Button,
} from "react-native";
import { Audio } from "expo-av";
import * as Speech from "expo-speech";
import * as FileSystem from "expo-file-system";
import { useWebSocket } from "./hooks/useWebSocket";
import WelcomeScreen from "./components/WelcomeScreen";
import TalkPanel from "./components/TalkPanel";
import { playBase64Audio } from "./components/AudioPlayer";
import { LinearGradient } from "expo-linear-gradient";
import { requestMicPermission } from "./components/Init";
import { Alert } from "react-native";
import { MemoryItem } from "./types/memory";
import { ReminderItem } from "./types/reminder";
import ReminderList from "./components/ReminderList";

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const ws = useRef<WebSocket | null>(null);
  // const [connected, setConnected] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [autoStop, setAutoStop] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [responseText, setResponseText] = useState("");
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [displayedText, setDisplayedText] = useState("");
  const isDimmed = responseText.startsWith("👋");

  const getCurrentTimestamp = () => {
    const now = new Date();
    return now.toLocaleTimeString("en-US", { hour12: false });
  };

  useEffect(() => {
    if (!responseText) return;

    let i = 0;

    // 👋 → clear
    if (responseText.startsWith("👋")) {
      setDisplayedText("");
    } else {
      // Otherwise, start from a new line
      setDisplayedText((prev) => prev + "\n");
    }

    const interval = setInterval(() => {
      setDisplayedText((prev) => {
        const nextText = prev + responseText.charAt(i);
        i++;

        if (i >= responseText.length) {
          clearInterval(interval);
        }

        return nextText;
      });
    }, 80);

    return () => clearInterval(interval);
  }, [responseText]);

  // Load reminders on mount
  useEffect(() => {
    const loadReminders = async () => {
      try {
        const saved = await AsyncStorage.getItem("reminders");
        const parsed: ReminderItem[] = saved ? JSON.parse(saved) : [];
        setReminders(parsed);
      } catch (err) {
        console.error("Failed to load reminders:", err);
        setReminders([]); // fallback to empty array
      }
    };
    loadReminders();
  }, []);

  const clearReminders = () => {
    AsyncStorage.clear();
  };

  const saveReminder = async (newReminder: ReminderItem) => {
    try {
      const existing = await AsyncStorage.getItem("reminders");
      const parsed: ReminderItem[] = existing ? JSON.parse(existing) : [];

      // Prepend newReminder to parsed array (new at the front)
      const updated = [newReminder, ...parsed];

      // Save updated array to AsyncStorage
      await AsyncStorage.setItem("reminders", JSON.stringify(updated));

      // Update React state
      setReminders(updated);
    } catch (e) {
      console.error("Failed to save reminder", e);
    }
  };

  const handleExtractionObject = async (obj: MemoryItem) => {
    if (!obj) return;

    console.log("isReminder: ", obj.isReminder);
    console.log("reminderDatetime: ", obj.reminderDatetime);
    console.log("mainEvent: ", obj.mainEvent);

    if (obj.isReminder && obj.reminderDatetime && obj.mainEvent) {
      const newReminder: ReminderItem = {
        categoryIcon: "🆕", // optionally derive this from `obj.category`
        datetime: obj.reminderDatetime,
        description: obj.mainEvent,
        isDone: false,
      };
      saveReminder(newReminder);
      console.log("Saved new reminder: ", newReminder);
    }

    if (obj.transcription) {
      setResponseText(obj.reflection);
    }
  };

  // WebSocket 連線
  const {
    connected: isWsReady,
    sendMessage,
    error,
  } = useWebSocket({
    url: "wss://memorykeeper.duckdns.org/ws",
    onMessage: (data) => {
      console.log(
        `[${getCurrentTimestamp()}] 📩 Server replied, msg type: ${data.type}`
      );

      if (data.type === "obj") {
        handleExtractionObject(data.payload);
      } else if (data.type === "text") {
        setResponseText(data.payload);
        console.log(
          `[${getCurrentTimestamp()}] 📩 Server replied, msg payload: ${
            data.payload
          }`
        );
      } else if (data.type === "audio") {
        playBase64Audio(data.payload);
      } else if (data.type === "error") {
        console.log(
          `[${getCurrentTimestamp()}] 📩 Server replied, msg type: ${
            data.payload
          }`
        );
      }
    },
    onClose: () => {
      console.log("🔕 Connection closed");
    },
  });

  // 歡迎頁顯示 2 秒後自動消失
  useEffect(() => {
    if (isWsReady && showWelcome) {
      const timer = setTimeout(() => setShowWelcome(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isWsReady, showWelcome]);

  // 歡迎頁消失後再請求麥克風權限
  useEffect(() => {
    if (!showWelcome && isWsReady && micReady === false) {
      (async () => {
        setMicReady(await requestMicPermission());
      })();
    }
  }, [showWelcome, isWsReady, micReady]);

  // 計時器
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isRecording) {
      timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    }
    return () => clearInterval(timer);
  }, [isRecording]);

  // 錄音開始
  const startRecording = async () => {
    if (micReady) {
      try {
        setSeconds(0);
        const { granted } = await Audio.requestPermissionsAsync();
        if (!granted) return;
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });
        const rec = new Audio.Recording();
        await rec.prepareToRecordAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );
        await rec.startAsync();
        setRecording(rec);
        setIsRecording(true);

        // 自動停止模式下，啟動靜音偵測
        // if (autoStop) {
        //   listenSilence(rec);
        // }
      } catch (e) {
        console.error("錄音失敗", e);
      }
    } else {
      Alert.alert(
        "需要麥克風權限",
        "請到系統設定 > 應用程式 > 選擇本 App > 權限，開啟麥克風權限，否則無法錄音。",
        [{ text: "知道了" }]
      );
    }
  };

  // 錄音停止並發送
  // const stopRecording = async () => {
  //   try {
  //     if (!recording) return;
  //     await recording.stopAndUnloadAsync();
  //     const uri = recording.getURI();
  //     setIsRecording(false);
  //     setRecording(null);
  //     if (uri && isWsReady) {
  //       // 讀取檔案並轉成 base64 字串
  //       const base64Audio = await FileSystem.readAsStringAsync(uri, {
  //         encoding: FileSystem.EncodingType.Base64,
  //       });
  //       // ws.current?.send(base64); // 直接傳 base64 字串
  //       //       console.log(`[${getCurrentTimestamp()}] Sending audio to server...`);
  //       sendMessage({
  //         type: "audio",
  //         payload: base64Audio,
  //       });
  //     }
  //   } catch (e) {
  //     console.error("停止錄音失敗", e);
  //   }
  // };

  const stopRecording = async () => {
    try {
      if (!recording) return;

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setIsRecording(false);
      setRecording(null);

      if (!uri || !isWsReady) return;

      // 🔍 Check if file is too small (likely silence or empty)
      const fileInfo = await FileSystem.getInfoAsync(uri);
      if (!fileInfo.exists || fileInfo.size < 1024) {
        console.log("🛑 Recording too short or empty, not sending.");
        return;
      }

      const base64Audio = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      console.log(`[${getCurrentTimestamp()}] 📤 Sending audio to server...`);
      sendMessage({
        type: "audio",
        payload: base64Audio,
      });
    } catch (e) {
      console.error("停止錄音失敗", e);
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
  const handlePressIn = () => {
    if (!autoStop) startRecording();
  };
  const handlePressOut = () => {
    if (!autoStop) stopRecording();
  };
  const handlePress = () => {
    if (autoStop) {
      if (!isRecording) startRecording();
      // 停止由靜音自動觸發
    }
  };

  const sendTestMsg = () => {
    sendMessage({
      type: "text",
      payload: "Hello, this is only a test message ... ",
    });
  };

  return (
    <LinearGradient
      colors={["#7b6cf6", "#6c47e3"]}
      style={{ flex: 1 }}
      start={[0, 0]}
      end={[0, 1]}
    >
      {!isWsReady ? (
        <WelcomeScreen />
      ) : (
        <SafeAreaView style={{ flex: 1 }}>
          <View
            style={{
              flex: 1,
              paddingHorizontal: 16,
              paddingTop: 50,
              paddingBottom: 50,
            }}
          >
            {/* Reminder list (scrollable) */}
            <View style={{ flex: 1, paddingBottom: 16 }}>
              <ScrollView>
                <ReminderList
                  reminders={reminders}
                  setReminders={setReminders}
                />
              </ScrollView>
            </View>

            {/* Response Text View (not scrollable) */}
            <View
              style={{
                flex: 1,
                maxHeight: 200, // approx. 3 lines
                backgroundColor: "#f0f0f0",
                padding: 12,
                borderRadius: 12,
                marginBottom: 16,
              }}
            >
              <ScrollView
                style={{
                  backgroundColor: "#f9f9f9", // soft light grey
                  borderRadius: 8, // smooth corners
                  padding: 12,
                  margin: 8,

                  // Soft shadow/glow effect
                  shadowColor: "#999",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.2,
                  shadowRadius: 4,
                  elevation: 3, // Android shadow
                }}
              >
                <Text>
                  {displayedText.startsWith("👋") ? (
                    <>
                      <Text style={styles.dimmedText}>
                        {displayedText.split("\n")[0] + "\n"}
                      </Text>
                      <Text style={styles.normalText}>
                        {displayedText.split("\n").slice(1).join("\n")}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.normalText}>{displayedText}</Text>
                  )}
                </Text>
              </ScrollView>
            </View>

            {/* Talk button panel */}
            <View
              style={{
                flex: 1,
                justifyContent: "flex-end",
                alignItems: "center",
                paddingBottom: 16,
              }}
            >
              <TouchableOpacity
                onPress={sendTestMsg}
                style={{
                  marginTop: 10,
                  padding: 10,
                  backgroundColor: "#007AFF",
                  borderRadius: 5,
                }}
              >
                <Text style={{ color: "white" }}>Send Test Msg</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={clearReminders}
                style={{
                  marginTop: 10,
                  padding: 10,
                  backgroundColor: "#007AFF",
                  borderRadius: 5,
                }}
              >
                <Text style={{ color: "white" }}>clear Reminders</Text>
              </TouchableOpacity>
              <TalkPanel
                isRecording={isRecording}
                seconds={seconds}
                handlePressIn={handlePressIn}
                handlePressOut={handlePressOut}
                handlePress={handlePress}
                autoStop={autoStop}
                error={error}
              />
            </View>
          </View>
        </SafeAreaView>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  normalText: {
    color: "#000", // default black
  },
  dimmedText: {
    color: "#aaa", // light grey / dimmed
  },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  status: { marginBottom: 20, fontSize: 18 },
  button: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    margin: 20,
  },
  buttonText: { color: "#fff", fontSize: 24 },
});

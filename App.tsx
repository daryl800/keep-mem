// App.tsx
import React, { useRef, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Animated,
} from "react-native";
import { Audio } from "expo-av";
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
import { MaterialCommunityIcons } from "@expo/vector-icons";

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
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

  // 🔹 新增：控制閃爍透明度
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const [secondPartArrived, setSecondPartArrived] = useState(false);

  const startsWithEmoji = (text: string): boolean => {
    // Covers most emoji ranges (single code point)
    return /^\p{Extended_Pictographic}/u.test(text.trim());
  };

  const getCurrentTimestamp = () => {
    const now = new Date();
    return now.toLocaleTimeString("en-US", { hour12: false });
  };

  useEffect(() => {
    if (!responseText) return;

    let i = 0;
    if (startsWithEmoji(responseText)) {
      setDisplayedText("");
    } else {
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

  // 🔹 監測 displayedText 來判斷是否有第二行
  useEffect(() => {
    if (displayedText.startsWith("👋") || startsWithEmoji(displayedText)) {
      const lines = displayedText.split("\n");
      if (lines.length > 1) {
        setSecondPartArrived(true);
      } else {
        setSecondPartArrived(false);
      }
    } else {
      setSecondPartArrived(true); // 非 emoji 開頭不需要閃爍
    }
  }, [displayedText]);

  // 🔹 控制動畫啟停
  useEffect(() => {
    let loopAnim: Animated.CompositeAnimation | null = null;
    if (
      !secondPartArrived &&
      (displayedText.startsWith("👋") || startsWithEmoji(displayedText))
    ) {
      loopAnim = Animated.loop(
        Animated.sequence([
          Animated.timing(fadeAnim, {
            toValue: 0.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      loopAnim.start();
    } else {
      fadeAnim.setValue(1); // 回復不透明
    }

    return () => {
      if (loopAnim) loopAnim.stop();
    };
  }, [secondPartArrived, displayedText, fadeAnim]);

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
    setReminders([]);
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
    console.log("categoryIcon: ", obj.categoryIcon);
    console.log("reminderDatetime: ", obj.reminderDatetime);
    console.log("mainEvent: ", obj.mainEvent);

    if (
      obj.isReminder &&
      obj.categoryIcon &&
      obj.reminderDatetime &&
      obj.mainEvent
    ) {
      const newReminder: ReminderItem = {
        categoryIcon: obj.categoryIcon,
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
      payload: "Hello, 請提醒我今晚8點要食藥 ",
    });
  };

  return (
    <LinearGradient
      colors={["#D1C4E9", "#1f1c22ff"]}
      style={{ flex: 1 }}
      start={[0, 0]}
      end={[0, 1]}
    >
      {!isWsReady ? (
        <WelcomeScreen />
      ) : (
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flex: 1, paddingHorizontal: 20, paddingVertical: 40 }}>
            {/* Reminder list (scrollable with card style items) */}
            <View style={{ flex: 1.5, marginBottom: 10 }}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <ReminderList
                  reminders={reminders}
                  setReminders={setReminders}
                  // style={{ paddingBottom: 12 }}
                />
              </ScrollView>
            </View>

            {/* Response Text View */}
            <View
              style={{
                flex: 1,
                maxHeight: 350,
                backgroundColor: "#fff",
                padding: 16,
                borderRadius: 16,
                shadowColor: "#673AB7",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.15,
                shadowRadius: 6,
                elevation: 4,
                marginBottom: 20,
              }}
            >
              <ScrollView>
                {displayedText.startsWith("👋") ||
                startsWithEmoji(displayedText) ? (
                  <>
                    <Animated.Text
                      style={{
                        color: "#999",
                        opacity: fadeAnim,
                        fontSize: 16,
                        lineHeight: 28,
                      }}
                    >
                      {displayedText.split("\n")[0]}
                    </Animated.Text>
                    {displayedText.split("\n").length > 1 && (
                      <Text
                        style={{ fontSize: 16, lineHeight: 28, color: "#333" }}
                      >
                        {displayedText.split("\n").slice(1).join("\n")}
                      </Text>
                    )}
                  </>
                ) : (
                  <Text style={{ fontSize: 16, lineHeight: 28, color: "#333" }}>
                    {displayedText}
                  </Text>
                )}
              </ScrollView>
            </View>

            {/* Action buttons and talk panel */}
            <View style={{ justifyContent: "flex-end", alignItems: "center" }}>
              <TouchableOpacity
                onPress={sendTestMsg}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#7E57C2",
                  paddingVertical: 8,
                  paddingHorizontal: 32,
                  borderRadius: 30,
                  marginBottom: 8,
                  shadowColor: "#9575CD",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.25,
                  shadowRadius: 5,
                  elevation: 6,
                }}
                accessibilityLabel="Send a test message for diagnostics"
              >
                <MaterialCommunityIcons
                  name="message-text-outline"
                  size={24}
                  color="#fff"
                />
                <Text style={{ color: "white", fontSize: 12, marginLeft: 12 }}>
                  Send Test Message
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={clearReminders}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#BA68C8",
                  paddingVertical: 8,
                  paddingHorizontal: 32,
                  borderRadius: 30,
                  marginBottom: 12,
                  shadowColor: "#CE93D8",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.25,
                  shadowRadius: 5,
                  elevation: 6,
                }}
                accessibilityLabel="Clear all reminders"
              >
                <MaterialCommunityIcons
                  name="delete-outline"
                  size={24}
                  color="#fff"
                />
                <Text style={{ color: "white", fontSize: 12, marginLeft: 12 }}>
                  Clear Reminders
                </Text>
              </TouchableOpacity>

              <TalkPanel
                isRecording={isRecording}
                seconds={seconds}
                handlePressIn={handlePressIn}
                handlePressOut={handlePressOut}
                handlePress={handlePress}
                autoStop={autoStop}
                error={error}
                // style={{ width: "100%", paddingHorizontal: 16 }}
              />
            </View>
          </View>
        </SafeAreaView>
      )}
    </LinearGradient>
  );
}

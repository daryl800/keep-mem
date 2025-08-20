import React, { useRef, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Animated,
  Alert,
  StyleSheet,
  ToastAndroid,
  Platform,
} from "react-native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { useWebSocket } from "./hooks/useWebSocket";
import WelcomeScreen from "./components/WelcomeScreen";
import TalkPanel from "./components/TalkPanel";
import { playBase64Audio } from "./components/AudioPlayer";
import { LinearGradient } from "expo-linear-gradient";
import { requestMicPermission } from "./components/Init";
import { MemoryItem } from "./types/memory";
import { ReminderItem } from "./types/reminder";
import ReminderList from "./components/ReminderList";
import { MaterialIcons } from "@expo/vector-icons";

// Android output formats and encoders
// ---- constants for expo-av recording ----
const ANDROID_OUTPUT_FORMAT_MPEG_4 = 2;
const ANDROID_AUDIO_ENCODER_AAC = 3;
const IOS_AUDIO_QUALITY_HIGH = 127;

const Index = () => {
  const [showWelcome, setShowWelcome] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [micReady, setMicReady] = useState(false);
  const [responseText, setResponseText] = useState("");
  const [displayedText, setDisplayedText] = useState("");
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const audioRecorder = useRef<Audio.Recording | null>(null);

  const startsWithEmoji = (text: string) =>
    /^\p{Extended_Pictographic}/u.test(text.trim());

  const getCurrentTimestamp = () =>
    new Date().toLocaleTimeString("en-US", { hour12: false });

  // Load reminders from AsyncStorage
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem("reminders");
        const parsed: ReminderItem[] = saved ? JSON.parse(saved) : [];
        setReminders(parsed);
      } catch (err) {
        console.error("Failed to load reminders:", err);
      }
    })();
  }, []);

  const saveReminder = async (newReminder: ReminderItem) => {
    try {
      const existing = await AsyncStorage.getItem("reminders");
      const parsed: ReminderItem[] = existing ? JSON.parse(existing) : [];
      const updated = [newReminder, ...parsed];
      await AsyncStorage.setItem("reminders", JSON.stringify(updated));
      setReminders(updated);
      Alert.alert("Reminder added", newReminder.description);
    } catch (e) {
      console.error("Failed to save reminder", e);
      Alert.alert("Error", "Failed to save reminder");
    }
  };

  const handleExtractionObject = (obj: MemoryItem) => {
    if (!obj) return;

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
    }

    if (obj.transcription) {
      setResponseText(obj.reflection || "");
    }
  };

  // WebSocket connection
  const {
    connected: isWsReady,
    sendMessage,
    error,
  } = useWebSocket({
    url: "wss://memorykeeper.duckdns.org/ws",
    onMessage: (data) => {
      console.log(`[${getCurrentTimestamp()}] Server replied:`, data.type);
      if (data.type === "obj") handleExtractionObject(data.payload);
      else if (data.type === "text") setResponseText(data.payload);
      else if (data.type === "audio") playBase64Audio(data.payload);
      else if (data.type === "error") Alert.alert("Server Error", data.payload);
    },
    onClose: () => console.log("WS Closed"),
  });

  // Auto-hide welcome screen
  useEffect(() => {
    if (isWsReady && showWelcome) {
      const timer = setTimeout(() => setShowWelcome(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isWsReady, showWelcome]);

  // Request mic permission
  useEffect(() => {
    if (!showWelcome && isWsReady && !micReady) {
      (async () => {
        const granted = await requestMicPermission();
        setMicReady(granted);
        if (!granted)
          Alert.alert("Microphone Required", "Please allow microphone access.");
      })();
    }
  }, [showWelcome, isWsReady, micReady]);

  // Typewriter effect
  useEffect(() => {
    if (!responseText) return;
    let i = 0;
    setDisplayedText(startsWithEmoji(responseText) ? "" : "\n");

    const interval = setInterval(() => {
      setDisplayedText((prev) => {
        const nextText = prev + responseText.charAt(i);
        i++;
        if (i >= responseText.length) clearInterval(interval);
        return nextText;
      });
    }, 80);
    return () => clearInterval(interval);
  }, [responseText]);

  // Recording timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isRecording) timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const startRecording = async () => {
    if (!micReady) return;
    try {
      audioRecorder.current = new Audio.Recording();

      // Prepare recording with explicit options
      await audioRecorder.current.prepareToRecordAsync({
        android: {
          extension: ".m4a",
          outputFormat: ANDROID_OUTPUT_FORMAT_MPEG_4,
          audioEncoder: ANDROID_AUDIO_ENCODER_AAC,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: ".caf",
          audioQuality: IOS_AUDIO_QUALITY_HIGH,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: "audio/webm",
        },
      });

      await audioRecorder.current.startAsync();
      setIsRecording(true);
      setSeconds(0);
    } catch (e) {
      console.error("Recording failed", e);
    }
  };

  const stopRecording = async () => {
    try {
      if (!audioRecorder.current) return;
      await audioRecorder.current.stopAndUnloadAsync();
      setIsRecording(false);
      const uri = audioRecorder.current.getURI();
      if (uri && isWsReady) {
        const base64Audio = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        sendMessage({ type: "audio", payload: base64Audio });
      }
    } catch (e) {
      console.error("Stop recording failed", e);
    }
  };

  if (!isWsReady || showWelcome) return <WelcomeScreen />;

  const sendTestMsg = () => {
    sendMessage({
      type: "text",
      payload: "Hello, 請提醒我今晚8點要食藥 ",
    });
  };

  const showToast = (msg: string) => {
    if (Platform.OS === "android") {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const clearReminders = async () => {
    await AsyncStorage.clear();
    setReminders([]);
    showToast("All reminders have been removed");
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <LinearGradient
        colors={["#a8edea", "#fed6e3"]}
        style={{ flex: 1, padding: 40 }}
      >
        <Text style={styles.title}>Memory Keeper</Text>
        <Text style={styles.subtitle}>Your AI-powered reminder assistant</Text>

        <ScrollView style={{ flex: 1, marginVertical: 8 }}>
          <ReminderList reminders={reminders} setReminders={setReminders} />
        </ScrollView>

        <View style={styles.responseCard}>
          <ScrollView>
            <Text>
              {displayedText || "Start recording and see responses here"}
            </Text>
          </ScrollView>
        </View>
        {/* Action buttons */}
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.button, styles.secondary]}
            onPress={sendTestMsg}
          >
            <MaterialIcons name="message" size={20} color="#fff" />
            <Text style={styles.buttonText}>Test Message</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.outline]}
            onPress={clearReminders}
          >
            <MaterialIcons name="delete-outline" size={20} color="#333" />
            <Text style={[styles.buttonText, { color: "#333" }]}>
              Clear Reminders
            </Text>
          </TouchableOpacity>
        </View>
        <TalkPanel
          isRecording={isRecording}
          seconds={seconds}
          handlePressIn={startRecording}
          handlePressOut={stopRecording}
        />
      </LinearGradient>
    </SafeAreaView>
  );
};

export default Index;

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: "bold", textAlign: "center" },
  subtitle: { textAlign: "center", marginBottom: 12 },
  responseCard: {
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  row: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    marginBottom: 20,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  secondary: {
    backgroundColor: "#6c63ff",
  },
  outline: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#999",
  },
  buttonText: {
    color: "#fff",
    marginLeft: 6,
    fontSize: 14,
  },
});

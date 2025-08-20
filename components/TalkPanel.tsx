import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import TalkingBar from "./TalkingBar";

export default function TalkPanel({
  isRecording,
  seconds,
  handlePressIn,
  handlePressOut,
  handlePress = () => {},
  autoStop = false,
  error = null,
}: {
  isRecording: boolean;
  seconds: number;
  handlePressIn: () => void;
  handlePressOut: () => void;
  handlePress?: () => void;
  autoStop?: boolean;
  error?: string | null;
}) {
  return (
    <View style={styles.panel}>
      {/* 第一行：左右 TalkingBar + 麥克風按鈕 */}
      <View style={styles.row}>
        {isRecording ? <TalkingBar /> : <View style={{ width: 50 }} />}

        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: isRecording ? "#f44336" : "#4CAF50" },
          ]}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={handlePress}
          activeOpacity={0.7}
        >
          <Text style={styles.buttonText}>🎤</Text>
        </TouchableOpacity>

        {isRecording ? <TalkingBar /> : <View style={{ width: 50 }} />}
      </View>

      {/* 第二行：提示文字 */}
      <View style={{ marginTop: 12, alignItems: "center" }}>
        <Text style={{ color: "#fff", fontSize: 16, textAlign: "center" }}>
          {autoStop
            ? "點一下開始錄音，靜音2秒自動停止"
            : "長按錄音，放開停止並發送"}
        </Text>
        {error && <Text style={{ color: "red" }}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexDirection: "column", // 垂直排列
    alignItems: "center",
  },
  row: {
    flexDirection: "row", // 上面那行橫向排列
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 20,
  },
  buttonText: { color: "#fff", fontSize: 24 },
});

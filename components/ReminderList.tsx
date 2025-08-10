import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { ReminderItem } from "../types/reminder";

export default function ReminderList({
  reminders,
  setReminders,
}: {
  reminders: ReminderItem[];
  setReminders: React.Dispatch<React.SetStateAction<ReminderItem[]>>;
}) {
  const toggleReminderDone = (index: number) => {
    setReminders((prev) =>
      prev.map((r, i) => (i === index ? { ...r, isDone: !r.isDone } : r))
    );
  };

  // 格式化日期時間，保留日期 + 時間，去掉 T
  const formatDateTime = (datetime: string) => {
    return datetime.replace("T", " "); // 例：2025-08-10T14:45 → 2025-08-10 14:45
  };

  return (
    <ScrollView style={{ padding: 16 }}>
      {/* 標題 */}
      <Text style={styles.title}>提醒事項</Text>
      {/* 資料列 */}
      {reminders.length > 0 ? (
        reminders.map((reminder, idx) => (
          <TouchableOpacity key={idx} onPress={() => toggleReminderDone(idx)}>
            <View style={styles.row}>
              <Text style={styles.iconCell}>{reminder.categoryIcon}</Text>
              <Text style={styles.dateCell}>
                {reminder.datetime ? formatDateTime(reminder.datetime) : ""}
              </Text>
              <Text style={styles.descriptionCell}>{reminder.description}</Text>
              <Text style={styles.statusCell}>
                {reminder.isDone ? "✅" : "⬜️"}
              </Text>
            </View>
          </TouchableOpacity>
        ))
      ) : (
        <View>
          <Text style={styles.itemPlaceHolder}>(暫時未有提醒項目)</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 12,
    color: "#4A148C",
    fontFamily: Platform.OS === "ios" ? "PingFang TC" : "Noto Sans CJK TC",
  },
  itemPlaceHolder: {
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 12,
    color: "grey",
    fontFamily: Platform.OS === "ios" ? "PingFang TC" : "Noto Sans CJK TC",
  },
  row: {
    flexDirection: "row",
    marginRight: 5,
    marginBottom: 2,
    alignItems: "flex-start", // 上對齊
    paddingVertical: 0,
  },
  iconCell: {
    flex: 0.3,
    fontSize: 18,
    marginRight: 10,
    textAlignVertical: "top",
  },
  dateCell: {
    flex: 1.2,
    fontSize: 16,
    color: "#4A148C",
    marginRight: 10,
    textAlignVertical: "top",
  },
  descriptionCell: {
    flex: 2.5,
    fontSize: 16,
    color: "#4A148C",
    textAlignVertical: "top",
  },
  statusCell: {
    flex: 0.3,
    fontSize: 16,
    textAlignVertical: "top",
  },
});

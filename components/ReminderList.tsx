import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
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

  // ✅ This is what's missing in your version:
  return (
    <ScrollView style={{ padding: 16 }}>
      {/* Data rows */}
      {reminders.map((reminder, idx) => (
        <TouchableOpacity key={idx} onPress={() => toggleReminderDone(idx)}>
          <View style={styles.row}>
            <Text style={styles.iconCell}>{reminder.categoryIcon}</Text>
            <Text style={styles.dateCell}>{reminder.datetime}</Text>
            <Text style={styles.descriptionCell}>{reminder.description}</Text>
            <Text style={styles.statusCell}>
              {reminder.isDone ? "✅" : "⬜️"}
            </Text>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    marginRight: 5,
    marginBottom: 5,
    alignItems: "center",
  },
  iconCell: {
    flex: 0.3, // small icon column
    fontSize: 16,
  },
  dateCell: {
    flex: 1.2, // date
    fontSize: 16,
    color: "white",
  },
  descriptionCell: {
    flex: 2.5, // make description wide
    fontSize: 16,
    color: "white",
  },
  statusCell: {
    flex: 0.3, // for ✅/⬜️
    fontSize: 16,
  },
});

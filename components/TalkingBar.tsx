import React, { useEffect, useRef } from "react";
import { Animated, View, StyleSheet } from "react-native";

const BarCount = 5;

export default function TalkingBars() {
  const animations = useRef<Animated.CompositeAnimation[]>([]);
  const values = useRef<Animated.Value[]>([]);

  // initialize animated values
  useEffect(() => {
    values.current = Array.from(
      { length: BarCount },
      () => new Animated.Value(10)
    );

    animations.current = values.current.map((val, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 40 + Math.random() * 30,
            duration: 200 + Math.random() * 300,
            useNativeDriver: false,
          }),
          Animated.timing(val, {
            toValue: 10,
            duration: 200 + Math.random() * 300,
            useNativeDriver: false,
          }),
        ])
      )
    );

    animations.current.forEach((anim) => anim.start());

    return () => {
      animations.current.forEach((anim) => anim.stop()); // <== now this works
    };
  }, []);

  return (
    <View style={styles.container}>
      {values.current.map((val, index) => (
        <Animated.View key={index} style={[styles.bar, { height: val }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 30,
    justifyContent: "center",
    marginTop: 20,
  },
  bar: {
    width: 12,
    backgroundColor: "#4CAF50",
    marginHorizontal: 4,
    borderRadius: 3,
  },
});

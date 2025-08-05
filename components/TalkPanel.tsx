import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function TalkPanel({
    isRecording,
    seconds,
    handlePressIn,
    handlePressOut,
    handlePress,
    autoStop,
    error
}: {
    isRecording: boolean;
    seconds: number;
    handlePressIn: () => void;
    handlePressOut: () => void;
    handlePress: () => void;
    autoStop: boolean;
    error: string | null;
}) {
    return (
        <View style={styles.panel}>
            {isRecording && (
                <>
                    <Text style={styles.statusText}>Recording ...</Text>
                    <Text style={styles.timer}>{seconds}s</Text>
                </>
            )}
            <TouchableOpacity
                style={[
                    styles.button,
                    { backgroundColor: isRecording ? '#f44336' : '#4CAF50' }
                ]}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                onPress={handlePress}
                activeOpacity={0.7}
            >
                <Text style={styles.buttonText}>🎤</Text>
            </TouchableOpacity>
            <Text style={{ color: '#fff', marginTop: 10 }}>
                {autoStop
                    ? '點一下開始錄音，靜音2秒自動停止'
                    : '長按錄音，放開停止並發送'}
            </Text>
            {error && <Text style={{ color: 'red' }}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    panel: { alignItems: 'center' },
    statusText: { fontSize: 20, fontWeight: 'bold', color: '#f44336', marginBottom: 8 },
    timer: { fontSize: 32, fontWeight: 'bold', color: '#f44336', marginBottom: 8 },
    blinkDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#f44336', marginBottom: 8 },
    button: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center', margin: 20 },
    buttonText: { color: '#fff', fontSize: 24 },
});

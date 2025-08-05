import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';

export default function WelcomeScreen() {
    return (
        <View style={styles.bg}>
            <View style={styles.card}>
                <Text style={styles.logo}>🧠</Text>
                <Text style={styles.appName}>記憶助理</Text>
                <Text style={styles.connecting}>正在連線到伺服器…</Text>
                <ActivityIndicator size="large" color="#4CAF50" style={{ marginVertical: 20 }} />
                <Text style={styles.slogan}>幫助你記憶</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    bg: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'linear-gradient(180deg, #f5f5f5 0%, #e0f7fa 100%)', // 可用 expo-linear-gradient 更美
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 18,
        paddingVertical: 48,
        paddingHorizontal: 36,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 18,
        elevation: 8,
    },
    logo: { fontSize: 64, marginBottom: 18 },
    appName: { fontSize: 32, fontWeight: 'bold', marginBottom: 8, color: '#222' },
    connecting: { fontSize: 18, color: '#888', marginBottom: 16 },
    slogan: { fontSize: 16, color: '#4CAF50', marginTop: 24, fontWeight: '500' },
});

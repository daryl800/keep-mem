import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

let audioQueue: string[] = [];
let isPlaying = false;

export async function playBase64Audio(base64Audio: string) {
    audioQueue.push(base64Audio);
    if (!isPlaying) {
        await playNextAudioInQueue();
    }
}

async function playNextAudioInQueue() {
    if (audioQueue.length === 0) {
        isPlaying = false;
        return;
    }
    isPlaying = true;
    const base64Audio = audioQueue.shift();
    const fileUri = FileSystem.cacheDirectory + `audio_${Date.now()}.wav`;
    await FileSystem.writeAsStringAsync(fileUri, base64Audio!, { encoding: FileSystem.EncodingType.Base64 });
    const { sound } = await Audio.Sound.createAsync({ uri: fileUri });
    sound.setOnPlaybackStatusUpdate(async (status) => {
        if (status.isLoaded && status.didJustFinish) {
            await sound.unloadAsync();
            await FileSystem.deleteAsync(fileUri, { idempotent: true });
            await playNextAudioInQueue();
        }
    });
    await sound.playAsync();
}

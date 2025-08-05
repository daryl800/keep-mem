import { PermissionsAndroid } from 'react-native';

export async function requestMicPermission(): Promise<boolean> {
    try {
        const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
            {
                title: "需要麥克風權限",
                message: "本應用需要存取麥克風來錄音",
                buttonNeutral: "稍後再問",
                buttonNegative: "拒絕",
                buttonPositive: "允許",
            }
        );
        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
            console.log("麥克風權限已獲得");
            return true;
        } else {
            console.log("麥克風權限被拒絕");
            return false;
        }
    } catch (err) {
        console.warn(err);
        return false;
    }
}

import { useEffect, useRef, useState } from "react";

interface UseWebSocketOptions {
    url: string;
    onMessage?: (data: any) => void;
    onOpen?: () => void;
    onClose?: () => void;
    maxRetries?: number;
}

export function useWebSocket({
    url,
    onMessage,
    onOpen,
    onClose,
    maxRetries = 10,
}: UseWebSocketOptions) {
    const ws = useRef<WebSocket | null>(null);
    const [connected, setConnected] = useState(false);
    const [error, setError] = useState<string | null>(null); // 新增錯誤狀態
    const retryCount = useRef(0);
    const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const connect = () => {
        ws.current = new WebSocket(url);

        ws.current.onopen = () => {
            setConnected(true);
            setError(null); // 連線成功時清除錯誤
            retryCount.current = 0;
            onOpen?.();
        };

        ws.current.onmessage = (event) => {
            onMessage?.(JSON.parse(event.data));
        };

        ws.current.onclose = () => {
            setConnected(false);
            setError('WebSocket 連線中斷，正在嘗試重新連線...'); // 顯示錯誤
            onClose?.();

            if (retryCount.current < maxRetries) {
                const delay = Math.min(10000, 1000 * 2 ** retryCount.current);
                reconnectTimeout.current = setTimeout(connect, delay);
                retryCount.current++;
            } else {
                setError('WebSocket 連線失敗，請檢查網路或稍後再試。');
            }
        };

        ws.current.onerror = (err) => {
            setError('WebSocket 發生錯誤，正在重新連線...'); // 顯示錯誤
            ws.current?.close();
        };
    };

    const sendMessage = (data: any) => {
        if (ws.current?.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify(data));
        } else {
            console.warn("⚠️ WebSocket not connected. Cannot send message.");
        }
    };

    // useEffect(() => {
    //     connect();

    //     return () => {
    //         ws.current?.close();
    //         if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
    //     };
    //     // eslint-disable-next-line react-hooks/exhaustive-deps
    // }, [url]);

    const hasConnected = useRef(false);

    useEffect(() => {
        if (hasConnected.current) return; // ⛔ Already connected, skip

        hasConnected.current = true;
        connect();

        return () => {
            ws.current?.close();
            if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
            hasConnected.current = false; // ✅ Reset for unmount
        };
    }, [URL]);


    // return { connected, sendMessage };
    return { connected, sendMessage, error, setError };
}

import { useEffect, useState } from 'react';
import { socketService } from '../services/socketService';

export function useSocketConnected(): boolean {
  const [connected, setConnected] = useState(socketService.connected);

  useEffect(() => {
    setConnected(socketService.connected);
    socketService.onConnectionChange = setConnected;
    return () => {
      socketService.onConnectionChange = null;
    };
  }, []);

  return connected;
}

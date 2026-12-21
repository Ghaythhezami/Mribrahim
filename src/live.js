import { createRealtimeClient } from '@neon/realtime/client';

// Live teacher feed over Neon Realtime (WebSocket). The server seals the query; this only subscribes.
window.startLive = ({ url, sealed, seal, onRows, onState }) => {
  const client = createRealtimeClient({ url });
  const sub = client.subscribe(sealed, { sealer: { seal: () => seal() } });
  sub.onChange((snap) => {
    if (snap.data) onRows([...snap.data]);
    if (onState) onState(snap.status);
  });
  if (sub.autoRenew) sub.autoRenew();
  return () => {
    try { sub.unsubscribe(); } catch (e) {}
    try { client.close(); } catch (e) {}
  };
};

// 真實在線人數：公開 MQTT 頻道心跳，隨機代號、不蒐集個資、不假造數字。
export type PresenceArea = 'home' | 'play';
export type PresenceCounts = { home: number; play: number; total: number; connected: boolean };

const TOPIC = 'kw9f3a/presence/v1';

// 人數多位數縮寫（軒羽 2027-01-02 防擠版面）：顯示寬度有上限，精確人數放 title。
// 一萬以下照實顯示；以上用萬／億／兆（英文 K/M/B/T），小於 100 帶一位小數、100 以上整數，
// 所以最寬只到「9999萬」這種長度，不會隨人數一直往右長。
export function formatPresenceCount(n: number, lang: 'zh' | 'en'): string {
  const v = Math.max(0, Math.floor(n));
  const units = lang === 'zh'
    ? [{ at: 1e12, div: 1e12, label: '兆' }, { at: 1e8, div: 1e8, label: '億' }, { at: 1e4, div: 1e4, label: '萬' }]
    : [{ at: 1e12, div: 1e12, label: 'T' }, { at: 1e9, div: 1e9, label: 'B' }, { at: 1e6, div: 1e6, label: 'M' }, { at: 1e3, div: 1e3, label: 'K' }];
  for (const u of units) {
    if (v >= u.at) {
      const x = v / u.div;
      const shown = x < 100 ? String(Math.floor(x * 10) / 10) : String(Math.floor(x));
      return shown + u.label;
    }
  }
  return String(v);
}
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

function encLen(n: number): number[] { const out: number[] = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 0x80; out.push(b); } while (n > 0); return out; }
function encStr(s: string): number[] { const b = Array.from(new TextEncoder().encode(s)); return [Math.floor(b.length / 256), b.length % 256, ...b]; }
function packet(type: number, body: number[]): Uint8Array { return new Uint8Array([type, ...encLen(body.length), ...body]); }

export function startPresence(getArea: () => PresenceArea, onUpdate: (c: PresenceCounts) => void): () => void {
  const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const peers = new Map<string, { area: PresenceArea; last: number }>();
  let ws: WebSocket | null = null;
  let stopped = false;
  let brokerIdx = 0;
  let timers: ReturnType<typeof setInterval>[] = [];
  let reconnect: ReturnType<typeof setTimeout> | null = null;

  const emit = () => {
    const now = Date.now();
    for (const [k, v] of peers) if (now - v.last > 11000) peers.delete(k);
    let home = 0; let play = 0;
    for (const v of peers.values()) { if (v.area === 'play') play += 1; else home += 1; }
    onUpdate({ home, play, total: home + play, connected: !!ws && ws.readyState === WebSocket.OPEN });
  };
  const publish = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    peers.set(id, { area: getArea(), last: Date.now() });
    const payload = Array.from(new TextEncoder().encode(JSON.stringify({ id, area: getArea() })));
    ws.send(packet(0x30, [...encStr(TOPIC), ...payload]));
    emit();
  };
  const connect = () => {
    if (stopped) return;
    try { ws = new WebSocket(BROKERS[brokerIdx % BROKERS.length], 'mqtt'); } catch { schedule(); return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      if (!ws) return;
      ws.send(packet(0x10, [...encStr('MQTT'), 4, 0x02, 0, 30, ...encStr('kw-' + id)]));
      ws.send(packet(0x82, [0, 1, ...encStr(TOPIC), 0]));
      publish();
      timers.push(setInterval(publish, 4000));
      timers.push(setInterval(() => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(new Uint8Array([0xc0, 0])); emit(); }, 15000));
    };
    ws.onmessage = (ev) => {
      const data = new Uint8Array(ev.data as ArrayBuffer);
      let i = 0;
      while (i < data.length) {
        const type = data[i] >> 4; i += 1;
        let len = 0; let mult = 1;
        while (i < data.length) { const b = data[i]; i += 1; len += (b & 0x7f) * mult; mult *= 128; if (!(b & 0x80)) break; }
        const body = data.slice(i, i + len); i += len;
        if (type !== 3 || body.length < 2) continue;
        const tlen = body[0] * 256 + body[1];
        try {
          const msg = JSON.parse(new TextDecoder().decode(body.slice(2 + tlen)));
          if (msg && typeof msg.id === 'string') { peers.set(msg.id, { area: msg.area === 'play' ? 'play' : 'home', last: Date.now() }); emit(); }
        } catch { /* ignore */ }
      }
    };
    ws.onclose = () => { timers.forEach(clearInterval); timers = []; emit(); schedule(); };
    ws.onerror = () => { try { ws?.close(); } catch { /* ignore */ } };
  };
  const schedule = () => { if (!stopped && !reconnect) { brokerIdx += 1; reconnect = setTimeout(() => { reconnect = null; connect(); }, 4000); } };
  connect();
  const prune = setInterval(emit, 3000);
  return () => { stopped = true; clearInterval(prune); timers.forEach(clearInterval); if (reconnect) clearTimeout(reconnect); try { ws?.close(); } catch { /* ignore */ } };
}

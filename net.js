// Meddelanden mellan spelledaren och lagens mobiler.
//
// Går via öppna MQTT-tjänster, så att sidan klarar sig utan egen server. Vi
// kopplar upp mot alla samtidigt och skickar allt på alla: då räcker det att en
// fungerar. Mottagaren måste därför tåla att samma meddelande kommer två gånger.
import mqtt from './vendor/mqtt.js';

const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const topic = (code, to) => `bandle-controller/v1/${code}/${to}`;

/** role är 'host' eller 'team'. Ger { send, online, close }. */
export function connect(code, role, { onMessage, onStatus }) {
  const inbox = topic(code, role);
  const outbox = topic(code, role === 'host' ? 'team' : 'host');
  let clients = [];
  let lastHeard = 0;

  const online = () => clients.some(c => c.connected);

  function open() {
    clients = BROKERS.map(url => {
      const client = mqtt.connect(url, {
        clientId: 'bc_' + Math.random().toString(36).slice(2, 14),
        keepalive: 20,
        connectTimeout: 8000,
        reconnectPeriod: 2000,
        resubscribe: false,
        queueQoSZero: false, // gamla tryck får inte skickas i efterhand
      });
      client.on('connect', () => client.subscribe(inbox, err => { if (!err) onStatus(online()); }));
      client.on('close', () => onStatus(online()));
      client.on('error', () => {}); // mqtt försöker själv igen
      client.on('message', (_topic, bytes) => {
        lastHeard = Date.now();
        let message;
        try { message = JSON.parse(bytes.toString()); } catch { return; }
        if (message && typeof message === 'object') onMessage(message);
      });
      return client;
    });
  }

  function shut() {
    const old = clients;
    clients = [];
    old.forEach(c => c.end(true));
  }

  // En mobil som legat i viloläge kan ha en död anslutning som ser levande ut.
  function onVisible() {
    if (document.visibilityState === 'visible' && Date.now() - lastHeard > 6000) {
      shut();
      open();
    }
  }

  open();
  document.addEventListener('visibilitychange', onVisible);

  return {
    online,
    send(message) {
      const text = JSON.stringify(message);
      clients.filter(c => c.connected).forEach(c => c.publish(outbox, text));
    },
    close() {
      document.removeEventListener('visibilitychange', onVisible);
      shut();
    },
  };
}

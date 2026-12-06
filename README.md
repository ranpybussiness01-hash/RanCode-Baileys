# RanCode

RanCode adalah wrapper Node.js bergaya Baileys WhiskeySockets. Semua file inti berada di satu folder (tanpa subfolder). API socket Baileys tetap tersedia melalui `client.sock`, sementara beberapa metode umum diteruskan langsung oleh instance RanCode.

## Persyaratan

- Node.js 20+
- WhatsApp pada perangkat Anda untuk menautkan perangkat pendamping

## Instalasi

```bash
npm install
```

## Menjalankan contoh

```bash
npm start
```

Scan QR dari WhatsApp: **Setelan → Perangkat tertaut → Tautkan perangkat**. Untuk Pairing Code, isi `phoneNumber` dengan format internasional tanpa tanda `+` (contoh `62812xxxxxxx`). Folder `session/` menyimpan kredensial login; jangan dibagikan atau diunggah ke repositori publik.

## Penggunaan

```js
const { RanCode } = require('./index');

const client = new RanCode({
  auth: './session',
  printQR: true,
  // phoneNumber: '62812XXXXXXXX' // Aktifkan untuk Pairing Code
});

client.on('ready', () => {
  console.log('RanCode connected');
});
client.on('pairing.code', (code) => {
  console.log('Pairing Code:', code);
});

client.on('messages.upsert', ({ messages }) => {
  console.log(messages);
});

await client.start();
```

## Relay message

`client.sock` adalah socket Baileys yang relayMessage-nya diberi kompatibilitas flag RanCode, jadi contoh berikut didukung:

```js
const sock = client.sock;

await sock.relayMessage(jid, message, {
  messageId: message.key.id,
  Alanself: true
});
```

Atau gunakan wrapper:

```js
await client.relayMessage(jid, message, {
  messageId: message.key.id,
  Alanself: true
});
```

### Tentang `Alanself`

`Alanself` adalah flag lokal khusus RanCode, bukan opsi resmi Baileys. RanCode menghapus flag ini sebelum meneruskan opsi ke Baileys dan memancarkan event `alanself`. Flag ini **tidak** mengubah identitas pengirim, tidak membuat pesan berasal dari akun lain, dan tidak melewati aturan WhatsApp. Baik `client.sock.relayMessage()` maupun `client.relayMessage()` memproses flag tersebut sebelum meneruskan opsi native ke Baileys.

## API yang tersedia

- `await client.start()`
- `await client.requestPairingCode(phoneNumber)`
- `client.getSocket()`
- `await client.sendMessage(jid, content, options)`
- `await client.relayMessage(jid, message, options)`
- `await client.sendPresenceUpdate(type, jid)`
- `await client.groupMetadata(jid)`
- `await client.onWhatsApp(...jids)`
- `await client.profilePictureUrl(jid, type, timeoutMs)`
- `await client.logout()`
- `await client.end(error)`

Event utama: `ready`, `qr`, `close`, `connection.update`, `error`, `messages.upsert`, `messages.update`, `groups.update`, `group-participants.update`, `contacts.update`, `presence.update`, dan `alanself`.

## Catatan

- Gunakan hanya untuk komunikasi yang pengguna harapkan dan sesuai ketentuan WhatsApp.
- Hindari pesan massal yang tidak diminta, spam, atau otomatisasi yang mengganggu.
- Baileys adalah proyek pihak ketiga dan bukan produk resmi WhatsApp.
- API Baileys dapat berubah. Periksa dokumentasi dan versi paket sebelum deployment.


## Startup banner

Saat koneksi WhatsApp berhasil terbuka (`connection: open`), RanCode otomatis menampilkan banner terminal berwarna cyan dan status `ONLINE`. Untuk mematikan banner:

```js
const client = new RanCode({
  auth: './session',
  banner: false
});
```


## Struktur project (flat)

```text
RanCode-Baileys/
├── index.js
├── RanCode.js
├── package.json
├── example.js
├── relay-message.js
└── README.md
```

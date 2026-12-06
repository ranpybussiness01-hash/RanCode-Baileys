'use strict';

const { RanCode } = require('./index');

async function main() {
  const client = new RanCode({
    auth: './session',
    printQR: true,
    // phoneNumber: '62812XXXXXXXX', // Isi untuk Pairing Code; hapus komentar jika dipakai.
    logger: 'silent'
  });

  client.on('ready', () => console.log('[RanCode] Connected.'));
  client.on('pairing.code', (code) => console.log('[RanCode] Masukkan kode:', code));
  client.on('connection.update', (update) => {
    if (update.connection === 'connecting') console.log('[RanCode] Connecting...');
  });
  client.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      console.log('Pesan masuk dari:', msg.key.remoteJid);
    }
  });
  client.on('error', (err) => console.error('[RanCode]', err.message));

  await client.start();
}

main().catch(console.error);

// Contoh pemanggilan API bergaya Baileys.
// Ganti jid dan message dengan data pesan yang valid dari aplikasi Anda.
async function relayExample(sock, jid, message) {
  await sock.relayMessage(jid, message, {
    messageId: message.key.id,
    Alanself: true
  });
}

module.exports = { relayExample };

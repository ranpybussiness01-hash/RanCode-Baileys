'use strict';

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const EventEmitter = require('events');

class RanCode extends EventEmitter {
  constructor(options = {}) {
    super();
    this.options = {
      auth: options.auth || './session',
      printQR: options.printQR !== false,
      logger: options.logger || 'silent',
      browser: options.browser || ['RanCode', 'Chrome', '1.0.0'],
      ...options
    };
    this.sock = null;
    this._starting = false;
    this._stopped = false;
    this._bannerShown = false;
  }

  async start() {
    if (this._starting) return this.sock;
    this._starting = true;
    this._stopped = false;

    try {
      const { state, saveCreds } = await useMultiFileAuthState(this.options.auth);
      let version;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
      } catch {
        // Let Baileys select its default version if version lookup is unavailable.
      }

      const logger = pino({ level: this.options.logger });
      const sock = makeWASocket({
        auth: state,
        logger,
        browser: this.options.browser,
        ...(version ? { version } : {}),
        printQRInTerminal: false,
        generateHighQualityLinkPreview: true,
        syncFullHistory: false,
        markOnlineOnConnect: false
      });

      // Extend the socket's relayMessage method so the requested RanCode-only
      // Alanself flag works with the familiar `sock.relayMessage(...)` syntax.
      const nativeRelayMessage = sock.relayMessage.bind(sock);
      sock.relayMessage = (jid, message, relayOptions = {}) => {
        const { Alanself = false, ...baileysOptions } = relayOptions;
        if (Alanself) {
          this.emit('alanself', {
            jid,
            messageId: baileysOptions.messageId || null
          });
        }
        return nativeRelayMessage(jid, message, baileysOptions);
      };

      this.sock = sock;
      this.authState = state;
      sock.ev.on('creds.update', saveCreds);
      sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr && this.options.printQR && !this.options.phoneNumber) {
          this.emit('qr', qr);
          qrcode.generate(qr, { small: true });
        }
        if (connection) this.emit('connection.update', update);
        if (connection === 'open') {
          this._starting = false;
          if (this.options.banner !== false) this.printBanner();
          this.emit('ready', sock);
        }
        if (connection === 'close') {
          this._starting = false;
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          this.emit('close', { statusCode, update });
          if (!this._stopped && statusCode !== DisconnectReason.loggedOut) {
            const delay = Number(this.options.reconnectDelay ?? 3000);
            setTimeout(() => this.start().catch(err => this.emit('error', err)), delay);
          }
        }
      });

      // Forward common Baileys events without changing their payloads.
      for (const eventName of [
        'messages.upsert',
        'messages.update',
        'message-receipt.update',
        'groups.upsert',
        'groups.update',
        'group-participants.update',
        'contacts.upsert',
        'contacts.update',
        'presence.update'
      ]) {
        sock.ev.on(eventName, (payload) => this.emit(eventName, payload));
      }

      if (this.options.phoneNumber && !state.creds.registered) {
        setTimeout(() => {
          this.requestPairingCode(this.options.phoneNumber)
            .catch(err => this.emit('error', err));
        }, 1500);
      }

      return sock;
    } catch (error) {
      this._starting = false;
      this.emit('error', error);
      throw error;
    }
  }


  printBanner() {
    const cyan = '\\x1b[96m';
    const dim = '\\x1b[90m';
    const reset = '\\x1b[0m';
    const banner = [
      '██████╗  █████╗ ███╗   ██╗',
      '██╔══██╗██╔══██╗████╗  ██║',
      '██████╔╝███████║██╔██╗ ██║',
      '██╔══██╗██╔══██║██║╚██╗██║',
      '██║  ██║██║  ██║██║ ╚████║',
      '╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝'
    ].join('\\n');

    console.log('');
    console.log(cyan + banner + reset);
    console.log(cyan + 'RanCode — a Baileys-based WhatsApp Web library' + reset);
    console.log('');
    console.log(dim + 'WhatsApp connection established.' + reset);
    console.log(cyan + 'Status: ONLINE' + reset);
    console.log('');
  }

  async requestPairingCode(phoneNumber) {
    const sock = this.getSocket();
    const number = String(phoneNumber || '').replace(/\\D/g, '');
    if (!number) throw new Error('Masukkan nomor WhatsApp dengan kode negara, contoh 62812xxxxxxx.');
    if (this.authState?.creds?.registered) {
      throw new Error('Sesi ini sudah terdaftar. Hapus sesi lama hanya jika memang ingin menautkan ulang.');
    }
    const code = await sock.requestPairingCode(number);
    this.emit('pairing.code', code);
    console.log('[RanCode] Pairing Code:', code);
    return code;
  }

  getSocket() {
    if (!this.sock) throw new Error('RanCode belum dijalankan. Panggil await client.start() terlebih dahulu.');
    return this.sock;
  }

  // Baileys-compatible relay. Alanself is a RanCode-only local flag;
  // it is removed before calling Baileys and does not spoof the sender.
  async relayMessage(jid, message, options = {}) {
    return this.getSocket().relayMessage(jid, message, options);
  }

  async sendMessage(jid, content, options = {}) {
    return this.getSocket().sendMessage(jid, content, options);
  }

  async sendPresenceUpdate(type, jid) {
    return this.getSocket().sendPresenceUpdate(type, jid);
  }

  async groupMetadata(jid) {
    return this.getSocket().groupMetadata(jid);
  }

  async onWhatsApp(...jids) {
    return this.getSocket().onWhatsApp(...jids);
  }

  async profilePictureUrl(jid, type = 'image', timeoutMs) {
    return this.getSocket().profilePictureUrl(jid, type, timeoutMs);
  }

  async logout() {
    this._stopped = true;
    if (this.sock) await this.sock.logout();
    this.sock = null;
  }

  async end(error) {
    this._stopped = true;
    if (this.sock) this.sock.end(error);
    this.sock = null;
  }
}

module.exports = RanCode;

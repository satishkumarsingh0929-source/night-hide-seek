(() => {
  'use strict';

  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  class NetMultiplayer {
    constructor() {
      this.ws = null;
      this.clientId = null;
      this.connected = false;
      this.serverUrl = '';
      this.reconnectTimer = null;
      this.handlers = {};

      // Live WebRTC Peer-to-Peer Voice Mesh (Strictly Channel-Isolated!)
      this.peers = new Map();       // peerId -> RTCPeerConnection
      this.remoteAudios = new Map();// peerId -> HTMLAudioElement
      this.localStream = null;
      this.speakerOn = true;
    }

    on(event, fn) {
      this.handlers[event] = fn;
    }

    emit(event, data) {
      if (typeof this.handlers[event] === 'function') {
        this.handlers[event](data);
      }
    }

    resolveServerUrl(customUrl = '') {
      const qs = new URLSearchParams(window.location.search).get('server');
      const raw = (qs || customUrl || '').trim();
      if (raw) {
        if (raw.startsWith('http://')) return raw.replace('http://', 'ws://');
        if (raw.startsWith('https://')) return raw.replace('https://', 'wss://');
        if (raw.startsWith('ws://') || raw.startsWith('wss://')) return raw;
        return `wss://${raw}`;
      }
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${proto}//${window.location.host}`;
      }
      return '';
    }

    connect(customUrl = '') {
      this.disconnect(false);
      const url = this.resolveServerUrl(customUrl);
      this.serverUrl = url;
      if (!url) {
        this.connected = false;
        this.emit('status', { connected: false, label: 'SOLO / BOTS' });
        return;
      }

      this.emit('status', { connected: false, label: 'CONNECTING...' });
      try {
        const ws = new WebSocket(url);
        this.ws = ws;

        ws.onopen = () => {
          if (this.ws !== ws) return;
          this.connected = true;
          this.emit('status', { connected: true, label: 'ONLINE' });
        };

        ws.onmessage = (ev) => {
          let msg;
          try { msg = JSON.parse(ev.data); } catch { return; }
          if (!msg || !msg.type) return;
          if (msg.type === 'welcome') {
            this.clientId = msg.id;
            this.emit('welcome', msg);
            return;
          }
          if (msg.type === 'rtc_signal') {
            this.handleRtcSignal(msg.from, msg.signal);
            return;
          }
          this.emit(msg.type, msg);
        };

        ws.onclose = () => {
          if (this.ws !== ws) return;
          const wasConnected = this.connected;
          this.connected = false;
          this.ws = null;
          this.closeAllVoicePeers();
          this.emit('status', { connected: false, label: 'SOLO / BOTS' });
          if (wasConnected) {
            this.emit('disconnected', {});
            this.reconnectTimer = setTimeout(() => this.connect(customUrl), 4000);
          }
        };

        ws.onerror = () => {
          // Handled cleanly in onclose
        };
      } catch {
        this.connected = false;
        this.emit('status', { connected: false, label: 'SOLO / BOTS' });
      }
    }

    disconnect(clearReconnect = true) {
      if (clearReconnect && this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.closeAllVoicePeers();
      if (this.ws) {
        const old = this.ws;
        this.ws = null;
        try { old.close(); } catch {}
      }
      this.connected = false;
    }

    send(payload) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(payload));
        return true;
      }
      return false;
    }

    /* =========================================================
       Live WebRTC Voice Mesh (Strictly Enforced Per-Channel!)
       ========================================================= */
    setSpeakerOn(on) {
      this.speakerOn = !!on;
      for (const audio of this.remoteAudios.values()) {
        audio.muted = !this.speakerOn;
      }
    }

    setLocalVoiceStream(stream) {
      this.localStream = stream || null;
      for (const pc of this.peers.values()) {
        const senders = pc.getSenders();
        const audioTrack = this.localStream ? this.localStream.getAudioTracks()[0] : null;
        const audioSender = senders.find((s) => s.track && s.track.kind === 'audio');
        if (audioSender) {
          audioSender.replaceTrack(audioTrack || null).catch(() => {});
        } else if (audioTrack) {
          try { pc.addTrack(audioTrack, this.localStream); } catch {}
        }
      }
    }

    syncVoicePeers(allowedPeerIds) {
      if (!this.connected || !this.clientId || typeof RTCPeerConnection === 'undefined') {
        this.closeAllVoicePeers();
        return;
      }
      const allowedSet = new Set(allowedPeerIds.filter((id) => id && id !== this.clientId));

      // 1) Immediately tear down any voice peer no longer in our channel (e.g. Hider got found!)
      for (const pid of Array.from(this.peers.keys())) {
        if (!allowedSet.has(pid)) {
          this.closeVoicePeer(pid);
        }
      }

      // 2) Connect to new peers in our exact channel (deterministic initiator: smaller ID creates offer)
      for (const pid of allowedSet) {
        if (!this.peers.has(pid) && this.clientId < pid) {
          this.createVoicePeer(pid, true);
        }
      }
    }

    createVoicePeer(peerId, isInitiator) {
      if (this.peers.has(peerId)) return this.peers.get(peerId);
      const pc = new RTCPeerConnection(ICE_CONFIG);
      this.peers.set(peerId, pc);

      if (this.localStream) {
        for (const track of this.localStream.getAudioTracks()) {
          pc.addTrack(track, this.localStream);
        }
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this.send({ type: 'rtc_signal', to: peerId, signal: { candidate: ev.candidate } });
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams && ev.streams[0];
        if (!stream) return;
        let audio = this.remoteAudios.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.playsInline = true;
          this.remoteAudios.set(peerId, audio);
        }
        audio.srcObject = stream;
        audio.muted = !this.speakerOn;
        audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          this.closeVoicePeer(peerId);
        }
      };

      if (isInitiator) {
        pc.createOffer({ offerToReceiveAudio: true })
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            this.send({ type: 'rtc_signal', to: peerId, signal: { sdp: offer } });
          })
          .catch(() => {});
      }

      return pc;
    }

    async handleRtcSignal(fromId, signal) {
      if (!signal || typeof RTCPeerConnection === 'undefined') return;
      try {
        const pc = this.peers.get(fromId) || this.createVoicePeer(fromId, false);
        if (signal.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          if (signal.sdp.type === 'offer') {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            this.send({ type: 'rtc_signal', to: fromId, signal: { sdp: answer } });
          }
        } else if (signal.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        }
      } catch {}
    }

    closeVoicePeer(peerId) {
      const pc = this.peers.get(peerId);
      if (pc) {
        try { pc.close(); } catch {}
        this.peers.delete(peerId);
      }
      const audio = this.remoteAudios.get(peerId);
      if (audio) {
        try { audio.pause(); audio.srcObject = null; } catch {}
        this.remoteAudios.delete(peerId);
      }
    }

    closeAllVoicePeers() {
      for (const pid of Array.from(this.peers.keys())) {
        this.closeVoicePeer(pid);
      }
    }
  }

  window.NetClient = new NetMultiplayer();
})();

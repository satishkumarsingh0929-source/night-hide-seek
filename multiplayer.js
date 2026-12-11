(() => {
  'use strict';

  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
  };

  // Fast 8-bit companded voice codec (mu-law style, 10kHz mono = ~10 KB/s)
  // Used automatically as live WebSocket voice relay fallback whenever P2P WebRTC is blocked by 4G/5G NAT!
  const LOG256 = Math.log(256);
  const ULAW_DECODE = new Float32Array(256);
  for (let b = 0; b < 256; b++) {
    const sign = (b & 0x80) ? -1 : 1;
    const comp = (b & 0x7f) / 127;
    ULAW_DECODE[b] = sign * ((Math.pow(256, comp) - 1) / 255);
  }

  function encodeMuLawSample(x) {
    const sign = x < 0 ? 0x80 : 0;
    const mag = Math.min(1, Math.abs(x));
    const comp = Math.log(1 + 255 * mag) / LOG256;
    return sign | Math.min(127, Math.round(comp * 127));
  }

  function bytesToBase64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  class NetMultiplayer {
    constructor() {
      this.ws = null;
      this.clientId = null;
      this.connected = false;
      this.serverUrl = '';
      this.reconnectTimer = null;
      this.handlers = {};

      // Live WebRTC Peer-to-Peer Voice Mesh + Automatic WS Voice Relay Fallback (Strictly Channel-Isolated!)
      this.peers = new Map();        // peerId -> { pc, sender, pendingCandidates, connected }
      this.remoteAudios = new Map(); // peerId -> HTMLAudioElement
      this.allowedVoicePeers = new Set();
      this.localStream = null;
      this.speakerOn = true;

      // Web Audio Relay Capture & Playback (works on 100% of phones / iOS Safari / 4G/5G CGNAT!)
      this.audioCtx = null;
      this.wsCaptureSrc = null;
      this.wsCaptureProc = null;
      this.wsCaptureMute = null;
      this.wsOutBuf = [];
      this.wsSampleAccum = 0;
      this.wsPeakRms = 0;
      this.wsPeerPlayTime = new Map(); // peerId -> next scheduled AudioContext time
      this.audioHostEl = null;
    }

    ensureAudioHost() {
      if (this.audioHostEl) return this.audioHostEl;
      if (typeof document === 'undefined' || !document.body) return null;
      const el = document.createElement('div');
      el.id = 'rtc-audio-host';
      el.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;opacity:0;';
      document.body.appendChild(el);
      this.audioHostEl = el;
      return el;
    }

    setAudioContext(ctx) {
      if (ctx) this.audioCtx = ctx;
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
          if (msg.type === 'voice_chunk') {
            this.handleWsVoiceChunk(msg);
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
      this.stopWsVoiceCapture();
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
       Live WebRTC Voice Mesh + WS Relay Fallback
       (Strictly Enforced Per-Channel!)
       ========================================================= */
    setSpeakerOn(on) {
      this.speakerOn = !!on;
      for (const audio of this.remoteAudios.values()) {
        audio.muted = !this.speakerOn;
        if (this.speakerOn) audio.play().catch(() => {});
      }
    }

    unlockRemoteAudio() {
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      for (const audio of this.remoteAudios.values()) {
        audio.muted = !this.speakerOn;
        if (this.speakerOn) audio.play().catch(() => {});
      }
    }

    isPeerRtcAudioConnected(peerId) {
      const entry = this.peers.get(peerId);
      if (!entry || !entry.pc) return false;
      const st = entry.pc.connectionState || entry.pc.iceConnectionState;
      return (st === 'connected' || st === 'completed') && this.remoteAudios.has(peerId);
    }

    needsWsVoiceRelay() {
      if (!this.connected || this.allowedVoicePeers.size === 0) return false;
      for (const pid of this.allowedVoicePeers) {
        if (!this.isPeerRtcAudioConnected(pid)) return true;
      }
      return false;
    }

    setLocalVoiceStream(stream, audioCtx = null) {
      if (audioCtx) this.audioCtx = audioCtx;
      this.localStream = stream || null;
      const audioTrack = this.localStream ? this.localStream.getAudioTracks()[0] || null : null;

      // Replace track cleanly on every pre-allocated sendrecv transceiver (zero SDP renegotiation needed!)
      for (const entry of this.peers.values()) {
        if (entry.sender) {
          entry.sender.replaceTrack(audioTrack).catch(() => {});
        } else if (entry.pc) {
          const sender = entry.pc.getSenders().find((s) => (s.track && s.track.kind === 'audio') || !s.track);
          if (sender) {
            entry.sender = sender;
            sender.replaceTrack(audioTrack).catch(() => {});
          }
        }
      }

      // Start or stop the live WebSocket audio fallback streamer
      if (audioTrack && this.localStream) {
        this.startWsVoiceCapture(this.localStream);
      } else {
        this.stopWsVoiceCapture();
      }
    }

    startWsVoiceCapture(stream) {
      this.stopWsVoiceCapture();
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx && AC) {
        try { this.audioCtx = new AC(); } catch {}
      }
      const ctx = this.audioCtx;
      if (!ctx || typeof ctx.createScriptProcessor !== 'function') return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      try {
        const src = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(2048, 1, 1);
        const mute = ctx.createGain();
        mute.gain.value = 0;

        const targetSr = 10000;
        const step = ctx.sampleRate / targetSr;
        const chunkSamples = 1800; // 180ms packets (~1.8 KB raw)

        this.wsOutBuf = [];
        this.wsSampleAccum = 0;
        this.wsPeakRms = 0;

        proc.onaudioprocess = (ev) => {
          if (!this.localStream || !this.connected) return;
          if (!this.needsWsVoiceRelay()) {
            this.wsOutBuf.length = 0;
            return;
          }
          const input = ev.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < input.length; i++) sumSq += input[i] * input[i];
          const rms = Math.sqrt(sumSq / input.length);
          if (rms > this.wsPeakRms) this.wsPeakRms = rms;

          let idx = this.wsSampleAccum;
          while (idx < input.length) {
            const sample = input[Math.floor(idx)];
            this.wsOutBuf.push(encodeMuLawSample(sample));
            idx += step;
          }
          this.wsSampleAccum = idx - input.length;

          if (this.wsOutBuf.length >= chunkSamples) {
            const slice = this.wsOutBuf.splice(0, chunkSamples);
            const peak = this.wsPeakRms;
            this.wsPeakRms = 0;
            // Noise gate: skip silent chunks to save bandwidth!
            if (peak > 0.012) {
              const bytes = new Uint8Array(slice);
              this.send({
                type: 'voice_chunk',
                sr: targetSr,
                pcm: bytesToBase64(bytes),
              });
            }
          }
        };

        src.connect(proc);
        proc.connect(mute);
        mute.connect(ctx.destination);

        this.wsCaptureSrc = src;
        this.wsCaptureProc = proc;
        this.wsCaptureMute = mute;
      } catch {}
    }

    stopWsVoiceCapture() {
      try { if (this.wsCaptureSrc) this.wsCaptureSrc.disconnect(); } catch {}
      try { if (this.wsCaptureProc) this.wsCaptureProc.disconnect(); } catch {}
      try { if (this.wsCaptureMute) this.wsCaptureMute.disconnect(); } catch {}
      this.wsCaptureSrc = null;
      this.wsCaptureProc = null;
      this.wsCaptureMute = null;
      this.wsOutBuf = [];
      this.wsPeakRms = 0;
    }

    handleWsVoiceChunk(msg) {
      if (!this.speakerOn || !msg || !msg.pcm || !msg.from) return;
      // Only accept audio from peers currently allowed in our channel!
      if (this.allowedVoicePeers.size > 0 && !this.allowedVoicePeers.has(msg.from)) return;
      // Avoid double audio if direct WebRTC P2P is already connected & playing for this peer!
      if (this.isPeerRtcAudioConnected(msg.from)) return;

      this.emit('voice_speaking', { channel: msg.channel, sender: msg.sender || 'Teammate' });

      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx && AC) {
        try { this.audioCtx = new AC(); } catch {}
      }
      const ctx = this.audioCtx;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      try {
        const bytes = base64ToBytes(msg.pcm);
        if (!bytes.length) return;
        const sr = Math.max(8000, Math.min(24000, Number(msg.sr) || 10000));
        const buf = ctx.createBuffer(1, bytes.length, sr);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < bytes.length; i++) {
          ch[i] = ULAW_DECODE[bytes[i]];
        }

        const src = ctx.createBufferSource();
        src.buffer = buf;
        const gain = ctx.createGain();
        gain.gain.value = 1.25; // Crisp, clear voice boost
        src.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;
        let startAt = this.wsPeerPlayTime.get(msg.from) || 0;
        if (startAt < now + 0.015 || startAt > now + 0.5) {
          startAt = now + 0.03;
        }
        src.start(startAt);
        this.wsPeerPlayTime.set(msg.from, startAt + buf.duration);
      } catch {}
    }

    syncVoicePeers(allowedPeerIds) {
      if (!this.connected || !this.clientId) {
        this.allowedVoicePeers.clear();
        this.closeAllVoicePeers();
        return;
      }
      const allowedSet = new Set(allowedPeerIds.filter((id) => id && id !== this.clientId));
      this.allowedVoicePeers = allowedSet;

      if (typeof RTCPeerConnection === 'undefined') return;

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
      const entry = { pc, sender: null, pendingCandidates: [] };
      this.peers.set(peerId, entry);

      const localTrack = this.localStream ? this.localStream.getAudioTracks()[0] || null : null;

      // Pre-allocate a permanent sendrecv audio transceiver on initiator so turning mic ON later
      // works instantly via sender.replaceTrack() without needing SDP renegotiation!
      if (isInitiator) {
        if (typeof pc.addTransceiver === 'function') {
          const trans = pc.addTransceiver('audio', { direction: 'sendrecv' });
          entry.sender = trans.sender;
          if (localTrack) trans.sender.replaceTrack(localTrack).catch(() => {});
        } else if (localTrack && this.localStream) {
          entry.sender = pc.addTrack(localTrack, this.localStream);
        }
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this.send({ type: 'rtc_signal', to: peerId, signal: { candidate: ev.candidate } });
        }
      };

      pc.ontrack = (ev) => {
        const stream = (ev.streams && ev.streams[0]) || new MediaStream([ev.track]);
        let audio = this.remoteAudios.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.playsInline = true;
          audio.setAttribute('playsinline', '');
          const host = this.ensureAudioHost();
          if (host) host.appendChild(audio);
          this.remoteAudios.set(peerId, audio);
        }
        audio.srcObject = stream;
        audio.muted = !this.speakerOn;
        if (this.speakerOn) audio.play().catch(() => {});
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

      return entry;
    }

    async handleRtcSignal(fromId, signal) {
      if (!signal || typeof RTCPeerConnection === 'undefined') return;
      try {
        const entry = this.peers.get(fromId) || this.createVoicePeer(fromId, false);
        const pc = entry.pc;

        if (signal.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

          if (signal.sdp.type === 'offer') {
            // Ensure responder transceiver is sendrecv & bound to entry.sender BEFORE answering!
            const localTrack = this.localStream ? this.localStream.getAudioTracks()[0] || null : null;
            if (typeof pc.getTransceivers === 'function') {
              const trans = pc.getTransceivers().find((t) =>
                (t.receiver && t.receiver.track && t.receiver.track.kind === 'audio') ||
                (t.sender && t.sender.track && t.sender.track.kind === 'audio')
              ) || pc.getTransceivers()[0];
              if (trans) {
                try { trans.direction = 'sendrecv'; } catch {}
                entry.sender = trans.sender;
                if (localTrack) await trans.sender.replaceTrack(localTrack).catch(() => {});
              } else if (typeof pc.addTransceiver === 'function') {
                const nt = pc.addTransceiver('audio', { direction: 'sendrecv' });
                entry.sender = nt.sender;
                if (localTrack) await nt.sender.replaceTrack(localTrack).catch(() => {});
              }
            } else if (localTrack && this.localStream) {
              entry.sender = pc.addTrack(localTrack, this.localStream);
            }

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            this.send({ type: 'rtc_signal', to: fromId, signal: { sdp: answer } });
          }

          // Flush queued ICE candidates that arrived before remoteDescription was ready
          if (entry.pendingCandidates.length > 0) {
            const queued = entry.pendingCandidates.splice(0);
            for (const cand of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
          }
        } else if (signal.candidate) {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } else {
            entry.pendingCandidates.push(signal.candidate);
          }
        }
      } catch {}
    }

    closeVoicePeer(peerId) {
      const entry = this.peers.get(peerId);
      if (entry && entry.pc) {
        try { entry.pc.close(); } catch {}
      }
      this.peers.delete(peerId);
      this.wsPeerPlayTime.delete(peerId);

      const audio = this.remoteAudios.get(peerId);
      if (audio) {
        try {
          audio.pause();
          audio.srcObject = null;
          audio.remove();
        } catch {}
        this.remoteAudios.delete(peerId);
      }
    }

    closeAllVoicePeers() {
      for (const pid of Array.from(this.peers.keys())) {
        this.closeVoicePeer(pid);
      }
      this.wsPeerPlayTime.clear();
    }
  }

  window.NetClient = new NetMultiplayer();
})();

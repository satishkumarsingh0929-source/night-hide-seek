(() => {
  'use strict';

  /* =========================================================
     Multi-Tier Device Detection (Small Mobile / Mobile / Big Device) + Haptics
     ========================================================= */
  const IS_IOS = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const IS_MOBILE = IS_IOS || /Android|Mobile|Silk|Tablet/i.test(navigator.userAgent) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  function detectDeviceProfile() {
    const longEdge = Math.max(window.screen.width || window.innerWidth, window.screen.height || window.innerHeight);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;

    if (IS_MOBILE && (longEdge <= 760 || cores <= 4 || mem <= 3)) {
      return {
        tier: 'small',
        label: 'SMALL MOBILE',
        defaultGfx: 'medium',
        outerRays: 26,
        innerRays: 14,
        grassCount: 52,
        dustCount: 90,
        shadowSize: 512,
      };
    }
    if (IS_MOBILE) {
      return {
        tier: 'mobile',
        label: 'MOBILE / TABLET',
        defaultGfx: 'medium',
        outerRays: 36,
        innerRays: 18,
        grassCount: 78,
        dustCount: 140,
        shadowSize: 768,
      };
    }
    return {
      tier: 'desktop',
      label: 'BIG DEVICE HD',
      defaultGfx: 'high',
      outerRays: 48,
      innerRays: 22,
      grassCount: 110,
      dustCount: 220,
      shadowSize: 1024,
    };
  }

  const DEVICE = detectDeviceProfile();

  function haptic(pattern = 12) {
    if (IS_MOBILE && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch {}
    }
  }

  /* =========================================================
     Core Configuration
     ========================================================= */
  const MAPS = {
    mansion: { id: 'mansion', name: 'Night Mansion',   w: 50, d: 50, h: 8.6,  indoor: true },
    forest:  { id: 'forest',  name: 'Darkwood Forest', w: 60, d: 60, h: 28.0, indoor: false },
  };

  const CONFIG = {
    ROOM_W: 50,
    ROOM_D: 50,
    WALL_H: 8.6,
    MAX_PLAYERS: 10,
    LOBBY_COUNTDOWN: 15,     // 15s settling phase before Host / Player starts manually
    HIDE_LIGHT_DURATION: 30, // 30s Lights ON to hide
    FIND_DARK_DURATION: 60,  // 60s Lights OFF (dark) for Police to find with torch
    TOTAL_ROUNDS: 3,         // Default rounds (editable in staging room)
    PLAYER_RADIUS: 0.48,
    PLAYER_HEIGHT: 1.58,
    CROUCH_HEIGHT: 0.94,
    SPEED_HIDER: 6.9,
    SPEED_POLICE: 7.4,
    SPEED_CROUCH: 3.8,
    GRAVITY: 24.0,
    JUMP_FORCE: 9.8,
    CATCH_RANGE: 2.3,
    // Two-Zone Real-Optics Police Flashlight:
    // Outer softly blended fading spill light (slightly tighter radius, smooth fade-out)
    OUTER_FLASH_RANGE: 15.5,
    OUTER_FLASH_HALF_ANGLE: 0.60, // ~34.4 deg half-angle (soft blended peripheral glow)
    // Inner precision MAIN flash (brighter & sharp — automatically catches Hiders!)
    MAIN_FLASH_RANGE: 7.8,
    MAIN_FLASH_HALF_ANGLE: 0.125, // ~7.1 deg half-angle (tight precision core!)
    FLASH_LOCK_TIME: 0.40,        // 0.40s main-flash hold triggers FOUND!
  };

  /* =========================================================
     Extensible Cosmetics & Shop Catalog
     price: 0 = unlocked by default; >0 = buyable in Item Shop
     ========================================================= */
  const COSMETICS = {
    skins: [
      { id: 'coral',     name: 'Coral Bean',   hex: 0xff5c77, css: '#ff5c77', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'sky',       name: 'Sky Bean',     hex: 0x38bdf8, css: '#38bdf8', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'mint',      name: 'Mint Bean',    hex: 0x2dd4bf, css: '#2dd4bf', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'sunny',     name: 'Sunny Bean',   hex: 0xfacc15, css: '#facc15', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'grape',     name: 'Grape Bean',   hex: 0xa855f7, css: '#a855f7', rarity: 'rare',      price: 150, cur: 'coins' },
      { id: 'tangerine', name: 'Tangerine',    hex: 0xfb923c, css: '#fb923c', rarity: 'rare',      price: 150, cur: 'coins' },
      { id: 'pink',      name: 'Bubblegum',    hex: 0xf472b6, css: '#f472b6', rarity: 'rare',      price: 200, cur: 'coins' },
      { id: 'frost',     name: 'Arctic Frost', hex: 0xe2e8f0, css: '#e2e8f0', rarity: 'epic',      price: 350, cur: 'coins' },
      { id: 'obsidian',  name: 'Shadow Onyx',  hex: 0x1e293b, css: '#1e293b', rarity: 'epic',      price: 400, cur: 'coins' },
      { id: 'gold',      name: '24K Golden',   hex: 0xf59e0b, css: '#f59e0b', rarity: 'legendary', price: 20,  cur: 'gems', metal: 0.72 },
    ],
    outfits: [
      { id: 'casual',    name: 'Classic Tee',  shirt: 0x3b82f6, pants: 0x1e293b, accent: 0xffffff, icon: '👕', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'hoodie',    name: 'Cozy Hoodie',  shirt: 0x8b5cf6, pants: 0x334155, accent: 0xfde047, icon: '🧥', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'tracksuit', name: 'Pro Track',    shirt: 0x10b981, pants: 0x065f46, accent: 0xfef08a, icon: '🏃', rarity: 'rare',      price: 220, cur: 'coins' },
      { id: 'ninja',     name: 'Shadow Ninja', shirt: 0x18181b, pants: 0x09090b, accent: 0xef4444, icon: '🥷', rarity: 'epic',      price: 380, cur: 'coins' },
      { id: 'tuxedo',    name: 'VIP Tuxedo',   shirt: 0x111827, pants: 0x0f172a, accent: 0xe11d48, icon: '🤵', rarity: 'epic',      price: 420, cur: 'coins' },
      { id: 'astronaut', name: 'Star Ranger',  shirt: 0xf8fafc, pants: 0xcbd5e1, accent: 0x0284c7, icon: '👩‍🚀', rarity: 'legendary', price: 18,  cur: 'gems' },
    ],
    hats: [
      { id: 'none',    name: 'No Hat',      icon: '🚫', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'cap',     name: 'Street Cap',  icon: '🧢', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'beanie',  name: 'Snow Beanie', icon: '🧶', rarity: 'rare',      price: 160, cur: 'coins' },
      { id: 'catears', name: 'Neon Ears',   icon: '🐱', rarity: 'rare',      price: 240, cur: 'coins' },
      { id: 'tophat',  name: 'Top Hat',     icon: '🎩', rarity: 'epic',      price: 340, cur: 'coins' },
      { id: 'viking',  name: 'Viking Helm', icon: '⚔️', rarity: 'epic',      price: 390, cur: 'coins' },
      { id: 'crown',   name: 'Royal Crown', icon: '👑', rarity: 'legendary', price: 15,  cur: 'gems' },
      { id: 'halo',    name: 'Angel Halo',  icon: '😇', rarity: 'legendary', price: 22,  cur: 'gems' },
    ],
    faces: [
      { id: 'none',    name: 'Natural',     icon: '😊', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'glasses', name: 'Nerd Frames', icon: '🤓', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'shades',  name: 'Cool Shades', icon: '😎', rarity: 'rare',      price: 180, cur: 'coins' },
      { id: 'bandana', name: 'Stealth Mask',icon: '😷', rarity: 'epic',      price: 300, cur: 'coins' },
      { id: 'visor',   name: 'Cyber Visor', icon: '🤖', rarity: 'legendary', price: 12,  cur: 'gems' },
    ],
    backs: [
      { id: 'none',     name: 'Empty',       icon: '🚫', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'backpack', name: 'Pack Bag',    icon: '🎒', rarity: 'common',    price: 0,   cur: 'coins' },
      { id: 'cape',     name: 'Hero Cape',   icon: '🦸', rarity: 'rare',      price: 260, cur: 'coins' },
      { id: 'katana',   name: 'Twin Blade',  icon: '🗡️', rarity: 'epic',      price: 420, cur: 'coins' },
      { id: 'wings',    name: 'Neon Wings',  icon: '🪽', rarity: 'legendary', price: 20,  cur: 'gems' },
    ],
  };

  const BOT_NAMES = [
    'Bouncy', 'Mochi', 'Wobble', 'Nugget', 'Zesty',
    'Pickle', 'Pudding', 'Jelly', 'Bloop', 'Taco', 'Kiko', 'Lumi'
  ];

  /* =========================================================
     Default Settings & HUD Button Placement Presets
     ========================================================= */
  const HUD_PRESETS = {
    right: {
      joystick: { x: 14, y: 80 },
      jump:     { x: 88, y: 84 },
      special:  { x: 75, y: 84 },
      torch:    { x: 88, y: 66 },
    },
    left: {
      joystick: { x: 86, y: 80 },
      jump:     { x: 12, y: 84 },
      special:  { x: 25, y: 84 },
      torch:    { x: 12, y: 66 },
    },
    compact: {
      joystick: { x: 12, y: 84 },
      jump:     { x: 90, y: 86 },
      special:  { x: 80, y: 86 },
      torch:    { x: 90, y: 72 },
    },
  };

  function defaultSettings() {
    return {
      sensitivity: IS_MOBILE ? 1.1 : 1.0,
      invertY: false,
      joystickSize: DEVICE.tier === 'small' ? 88 : IS_MOBILE ? 96 : 100,
      buttonScale: DEVICE.tier === 'small' ? 88 : IS_MOBILE ? 96 : 100,
      graphics: DEVICE.defaultGfx,
      sound: true,
      serverUrl: '',
      hudLayout: JSON.parse(JSON.stringify(HUD_PRESETS.right)),
    };
  }

  function defaultProfile() {
    const unlocked = {};
    Object.keys(COSMETICS).forEach((cat) => {
      unlocked[cat] = COSMETICS[cat].filter((i) => i.price === 0).map((i) => i.id);
    });
    return {
      name: 'Player',
      coins: 500,
      gems: 25,
      wins: 0,
      games: 0,
      caughtTotal: 0,
      dailyClaimedDate: '',
      equipped: { skin: 'coral', outfit: 'hoodie', hat: 'cap', face: 'none', back: 'backpack' },
      unlocked,
    };
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback();
      return Object.assign(fallback(), JSON.parse(raw));
    } catch {
      return fallback();
    }
  }

  const profile = loadJSON('nightstumble_profile_v2', defaultProfile);
  // Ensure unlocked arrays exist for every category
  Object.keys(COSMETICS).forEach((cat) => {
    if (!profile.unlocked[cat]) {
      profile.unlocked[cat] = COSMETICS[cat].filter((i) => i.price === 0).map((i) => i.id);
    }
  });

  const settings = loadJSON('nightstumble_settings_v2', defaultSettings);
  if (!settings.hudLayout || !settings.hudLayout.joystick) {
    settings.hudLayout = JSON.parse(JSON.stringify(HUD_PRESETS.right));
  }

  function saveProfile() {
    try { localStorage.setItem('nightstumble_profile_v2', JSON.stringify(profile)); } catch {}
  }

  function saveSettings() {
    try { localStorage.setItem('nightstumble_settings_v2', JSON.stringify(settings)); } catch {}
  }

  function randomBotCosmetics(seedIdx) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    return {
      skin: COSMETICS.skins[seedIdx % COSMETICS.skins.length].id,
      outfit: pick(COSMETICS.outfits),
      hat: Math.random() < 0.78 ? pick(COSMETICS.hats.slice(1)) : 'none',
      face: Math.random() < 0.55 ? pick(COSMETICS.faces.slice(1)) : 'none',
      back: Math.random() < 0.55 ? pick(COSMETICS.backs.slice(1)) : 'none',
    };
  }

  /* =========================================================
     Private Room Storage (Cross-Tab Verified Code + Password!)
     ========================================================= */
  const ROOMS_STORAGE_KEY = 'nightstumble_private_rooms_v1';

  function loadRoomsMap() {
    const base = {
      'NS-2026': { code: 'NS-2026', password: '1234', host: 'DemoHost', maxPlayers: 10, fillBots: true },
    };
    try {
      const saved = JSON.parse(localStorage.getItem(ROOMS_STORAGE_KEY) || '{}');
      return Object.assign(base, saved);
    } catch {
      return base;
    }
  }

  function saveRoomRecord(room) {
    const all = loadRoomsMap();
    all[room.code] = room;
    try { localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(all)); } catch {}
  }

  function generateRoomCode() {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `NS-${num}`;
  }

  /* =========================================================
     Professional Web Audio Foley & Synth Sound Engine
     (Master Compressor + Noise Buffers + Layered Effects)
     ========================================================= */
  class SoundManager {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
    }

    unlockIOS() {
      const ctx = this.init();
      if (!ctx) return;
      try {
        // Silent 1-sample buffer unlocks iOS Safari Web Audio reliably on first touch
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {}
    }

    init() {
      if (!settings.sound) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createDynamicsCompressor();
        this.master.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.master.ratio.setValueAtTime(4, this.ctx.currentTime);
        this.master.connect(this.ctx.destination);

        // Pre-bake 1.2s white noise buffer for footsteps, breaker clunks, clicks
        const len = Math.floor(this.ctx.sampleRate * 1.2);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }

    tone(type, f1, f2, dur, vol = 0.09, delay = 0) {
      const ctx = this.init();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, t);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    noiseBurst(filterType, freq, q, dur, vol = 0.08, delay = 0) {
      const ctx = this.init();
      if (!ctx || !this.noiseBuf) return;
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, t);
      filter.Q.setValueAtTime(q, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    playClick() {
      this.tone('sine', 620, 920, 0.045, 0.065);
      this.noiseBurst('highpass', 2400, 1.2, 0.025, 0.03);
    }

    playChat() {
      this.tone('sine', 740, 980, 0.06, 0.05);
      this.tone('triangle', 1080, 1280, 0.07, 0.04, 0.04);
    }

    playRadioSquelch(isPoliceChan = false) {
      // Subtle realistic walkie-talkie / voice comms chirp when a teammate speaks
      this.noiseBurst('bandpass', isPoliceChan ? 1900 : 1450, 3.2, 0.04, 0.045, 0);
      this.tone('sine', isPoliceChan ? 820 : 640, isPoliceChan ? 980 : 760, 0.045, 0.035, 0.015);
    }

    playBuy() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone('triangle', f, f * 1.01, 0.16, 0.09, i * 0.055);
      });
    }

    playTick(urgent) {
      this.tone('sine', urgent ? 960 : 540, urgent ? 920 : 520, 0.05, urgent ? 0.07 : 0.045);
    }

    playFootstep(crouching = false) {
      const pitch = crouching ? 120 : 165 + Math.random() * 45;
      const vol = crouching ? 0.025 : 0.055;
      this.noiseBurst('bandpass', pitch, 2.2, 0.048, vol);
      this.tone('sine', pitch * 0.65, 55, 0.045, vol * 0.7);
    }

    playTorchClick(on) {
      // Realistic crisp tactile flashlight switch click-clack
      this.noiseBurst('bandpass', on ? 2600 : 1900, 3.0, 0.022, 0.12, 0);
      this.noiseBurst('highpass', on ? 3600 : 2500, 1.5, 0.018, 0.08, 0.024);
      this.tone('triangle', on ? 1200 : 800, on ? 1500 : 480, 0.03, 0.045, 0.01);
    }

    playJump() {
      this.tone('sine', 190, 480, 0.14, 0.095);
      this.noiseBurst('bandpass', 600, 1.0, 0.09, 0.045);
    }

    playLand() {
      this.tone('sine', 130, 48, 0.09, 0.09);
      this.noiseBurst('lowpass', 320, 1.2, 0.07, 0.075);
    }

    playBlackout() {
      // Heavy electrical breaker CLUNK + power-down transformer drop
      this.noiseBurst('bandpass', 420, 1.8, 0.14, 0.18, 0);
      this.tone('sawtooth', 165, 34, 0.78, 0.12, 0.04);
      this.tone('sine', 95, 28, 0.85, 0.14, 0.05);
    }

    playLightsOn() {
      // Relay click + warm power surge swell
      this.noiseBurst('bandpass', 1400, 2.5, 0.045, 0.11, 0);
      this.tone('triangle', 120, 440, 0.36, 0.09, 0.03);
      this.tone('sine', 240, 660, 0.34, 0.06, 0.06);
    }

    playFlashPing(progress = 0.5) {
      const f = 520 + progress * 680;
      this.tone('sawtooth', f, f * 1.12, 0.055, 0.065);
    }

    playHeartbeat() {
      this.tone('sine', 64, 38, 0.11, 0.14, 0);
      this.tone('sine', 58, 34, 0.13, 0.1, 0.17);
    }

    playCatch() {
      // Dramatic spotlight-caught sting + police chirp
      this.noiseBurst('highpass', 1800, 1.2, 0.08, 0.09, 0);
      [587.3, 880, 1174.6].forEach((f, i) => {
        this.tone('triangle', f, f * 1.03, 0.22, 0.12, i * 0.055);
      });
    }

    playWin() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.tone('triangle', f, f, 0.34, 0.11, i * 0.085);
      });
    }
  }

  const sfx = new SoundManager();

  /* =========================================================
     DOM References
     ========================================================= */
  const dom = {
    appViewport: document.getElementById('app-viewport'),
    container: document.getElementById('game-container'),
    screenFx: document.getElementById('screen-fx'),
    globalToast: document.getElementById('global-toast'),

    // Home Lobby
    homeScreen: document.getElementById('home-screen'),
    btnEditProfile: document.getElementById('btn-edit-profile'),
    profileAvatar: document.getElementById('profile-avatar'),
    homePlayerName: document.getElementById('home-player-name'),
    homeLevel: document.getElementById('home-level'),
    homeWinsTxt: document.getElementById('home-wins-txt'),
    homeCoins: document.getElementById('home-coins'),
    homeGems: document.getElementById('home-gems'),
    netStatusPill: document.getElementById('net-status-pill'),
    netStatusTxt: document.getElementById('net-status-txt'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    btnOpenSettings: document.getElementById('btn-open-settings'),
    btnOpenCustomize: document.getElementById('btn-open-customize'),
    btnOpenShop: document.getElementById('btn-open-shop'),
    btnOpenRewards: document.getElementById('btn-open-rewards'),
    btnOpenControlsQuick: document.getElementById('btn-open-controls-quick'),
    rewardBadge: document.getElementById('reward-badge'),
    lobbySpinZone: document.getElementById('lobby-spin-zone'),
    homeMapPicker: document.getElementById('home-map-picker'),
    createMapRow: document.getElementById('create-map-row'),
    stagingMapRow: document.getElementById('staging-map-row'),
    btnHomeJoin: document.getElementById('btn-home-join'),
    btnHomePlay: document.getElementById('btn-home-play'),

    // Drawers
    drawerCustomize: document.getElementById('drawer-customize'),
    wardrobeCats: document.getElementById('wardrobe-cats'),
    wardrobeGrid: document.getElementById('wardrobe-grid'),
    btnRandomOwned: document.getElementById('btn-random-owned'),

    drawerShop: document.getElementById('drawer-shop'),
    shopCoins: document.getElementById('shop-coins'),
    shopGems: document.getElementById('shop-gems'),
    btnShopGift: document.getElementById('btn-shop-gift'),
    shopCats: document.getElementById('shop-cats'),
    shopGrid: document.getElementById('shop-grid'),

    // Party Modal
    modalParty: document.getElementById('modal-party'),
    partyTabs: document.getElementById('party-tabs'),
    panelCreateRoom: document.getElementById('panel-create-room'),
    panelJoinRoom: document.getElementById('panel-join-room'),
    createRoomCode: document.getElementById('create-room-code'),
    btnRegenCode: document.getElementById('btn-regen-code'),
    btnCopyCode: document.getElementById('btn-copy-code'),
    createRoomPass: document.getElementById('create-room-pass'),
    createMaxPlayers: document.getElementById('create-max-players'),
    createMaxVal: document.getElementById('create-max-val'),
    createFillBots: document.getElementById('create-fill-bots'),
    btnCreateRoomGo: document.getElementById('btn-create-room-go'),
    joinRoomCode: document.getElementById('join-room-code'),
    joinRoomPass: document.getElementById('join-room-pass'),
    joinError: document.getElementById('join-error'),
    btnJoinRoomGo: document.getElementById('btn-join-room-go'),

    // Settings Modal
    modalSettings: document.getElementById('modal-settings'),
    setSens: document.getElementById('set-sens'),
    setSensVal: document.getElementById('set-sens-val'),
    setInvertY: document.getElementById('set-invert-y'),
    setJoySize: document.getElementById('set-joy-size'),
    setJoyVal: document.getElementById('set-joy-val'),
    setBtnScale: document.getElementById('set-btn-scale'),
    setBtnVal: document.getElementById('set-btn-val'),
    btnOpenHudEditor: document.getElementById('btn-open-hud-editor'),
    gfxQualityRow: document.getElementById('gfx-quality-row'),
    deviceTierBadge: document.getElementById('device-tier-badge'),
    setSound: document.getElementById('set-sound'),
    setServerUrl: document.getElementById('set-server-url'),
    btnReconnectServer: document.getElementById('btn-reconnect-server'),
    btnResetSettings: document.getElementById('btn-reset-settings'),
    btnSaveSettings: document.getElementById('btn-save-settings'),

    // HUD Editor
    hudEditor: document.getElementById('hud-editor'),
    btnHudReset: document.getElementById('btn-hud-reset'),
    btnHudSave: document.getElementById('btn-hud-save'),

    // Rewards & Profile Modal
    modalRewards: document.getElementById('modal-rewards'),
    profileNameInput: document.getElementById('profile-name-input'),
    careerStatsGrid: document.getElementById('career-stats-grid'),
    dailyStatusTxt: document.getElementById('daily-status-txt'),
    btnClaimDaily: document.getElementById('btn-claim-daily'),

    // Staging Room
    stagingScreen: document.getElementById('staging-screen'),
    stagingRoomBadge: document.getElementById('staging-room-badge'),
    stagingHostBadge: document.getElementById('staging-host-badge'),
    stagingTitle: document.getElementById('staging-title'),
    stagingPassInfo: document.getElementById('staging-pass-info'),
    stagingSettingsBar: document.getElementById('staging-settings-bar'),
    stMaxPlayers: document.getElementById('st-max-players'),
    stMaxVal: document.getElementById('st-max-val'),
    stRounds: document.getElementById('st-rounds'),
    stRoundsVal: document.getElementById('st-rounds-val'),
    btnStagingSettings: document.getElementById('btn-staging-settings'),
    lobbyCountdownBox: document.getElementById('lobby-countdown-box'),
    lobbyTimerLabel: document.getElementById('lobby-timer-label'),
    lobbyTimerVal: document.getElementById('lobby-timer-val'),
    rolePills: document.querySelectorAll('.role-pill'),
    lotteryInfo: document.getElementById('lottery-info'),
    rosterCount: document.getElementById('roster-count'),
    rosterList: document.getElementById('roster-list'),
    btnLeaveStaging: document.getElementById('btn-leave-staging'),
    btnStartNow: document.getElementById('btn-start-now'),
    btnStartLabel: document.getElementById('btn-start-label'),
    btnStartIco: document.getElementById('btn-start-ico'),

    // Flash Lock & Compact Role-Isolated Comms (Minimized Chat + Mic + Speaker)
    flashLockBar: document.getElementById('flash-lock-bar'),
    flashLockTxt: document.getElementById('flash-lock-txt'),
    flashLockFill: document.getElementById('flash-lock-fill'),
    chatWidget: document.getElementById('chat-widget'),
    btnToggleChat: document.getElementById('btn-toggle-chat'),
    btnCloseChat: document.getElementById('btn-close-chat'),
    btnMicToggle: document.getElementById('btn-mic-toggle'),
    btnSpeakerToggle: document.getElementById('btn-speaker-toggle'),
    speakerIco: document.getElementById('speaker-ico'),
    chatChannelPill: document.getElementById('chat-channel-pill'),
    chatPopupTitle: document.getElementById('chat-popup-title'),
    chatUnreadDot: document.getElementById('chat-unread-dot'),
    voiceSpeakingPill: document.getElementById('voice-speaking-pill'),
    chatEphemeralFeed: document.getElementById('chat-ephemeral-feed'),
    chatFeed: document.getElementById('chat-feed'),
    chatComposer: document.getElementById('chat-composer'),
    chatRuleNote: document.getElementById('chat-rule-note'),
    quickChatRow: document.getElementById('quick-chat-row'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    btnChatSend: document.getElementById('btn-chat-send'),

    // Role Banner
    roleBanner: document.getElementById('role-banner'),
    roleBannerCard: document.querySelector('.role-banner-card'),
    bannerLottery: document.getElementById('banner-lottery'),
    bannerIcon: document.getElementById('banner-icon'),
    bannerLabel: document.getElementById('banner-label'),
    bannerDesc: document.getElementById('banner-desc'),

    // In-Game HUD
    hud: document.getElementById('hud'),
    hudRoleChip: document.getElementById('hud-role-chip'),
    hudHiddenChip: document.getElementById('hud-hidden-chip'),
    phasePill: document.getElementById('phase-pill'),
    phaseName: document.getElementById('phase-name'),
    roundTag: document.getElementById('round-tag'),
    phaseTimer: document.getElementById('phase-timer'),
    aliveCount: document.getElementById('alive-count'),
    btnIngameFs: document.getElementById('btn-ingame-fs'),
    btnIngameSettings: document.getElementById('btn-ingame-settings'),
    btnExit: document.getElementById('btn-exit'),
    landscapeKbd: document.getElementById('landscape-kbd'),
    lkbdLabel: document.getElementById('lkbd-label'),
    lkbdPreview: document.getElementById('lkbd-preview'),
    lkbdKeys: document.getElementById('lkbd-keys'),
    lkbdDone: document.getElementById('lkbd-done'),
    eventToast: document.getElementById('event-toast'),
    mouseLockHint: document.getElementById('mouse-lock-hint'),
    spectatorBar: document.getElementById('spectator-bar'),
    spectateTarget: document.getElementById('spectate-target'),

    controlsLayer: document.getElementById('controls-layer'),
    aimZone: document.getElementById('aim-zone'),
    joystickZone: document.getElementById('joystick-zone'),
    joystickBase: document.getElementById('joystick-base'),
    joystickKnob: document.getElementById('joystick-knob'),
    btnTorch: document.getElementById('btn-torch'),
    torchStateLbl: document.getElementById('torch-state-lbl'),
    btnSpecial: document.getElementById('btn-special'),
    specialIco: document.getElementById('special-ico'),
    specialLbl: document.getElementById('special-lbl'),
    btnJump: document.getElementById('btn-jump'),
    desktopSpecialKey: document.getElementById('desktop-special-key'),
    desktopTorchKey: document.getElementById('desktop-torch-key'),

    // Results
    resultScreen: document.getElementById('result-screen'),
    resultIcon: document.getElementById('result-icon'),
    resultTitle: document.getElementById('result-title'),
    resultSub: document.getElementById('result-sub'),
    resultRewards: document.getElementById('result-rewards'),
    resultStats: document.getElementById('result-stats'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnBackHome: document.getElementById('btn-back-home'),
  };

  let gToastTimer = null;
  function showGlobalToast(msg, ms = 2200) {
    dom.globalToast.textContent = msg;
    dom.globalToast.classList.remove('hidden');
    if (gToastTimer) clearTimeout(gToastTimer);
    gToastTimer = setTimeout(() => dom.globalToast.classList.add('hidden'), ms);
  }

  /* =========================================================
     Studio-Quality Procedural PBR Textures
     ========================================================= */
  function createWoodFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#251e34';
    ctx.fillRect(0, 0, 512, 512);

    const plankH = 64;
    for (let y = 0; y < 512; y += plankH) {
      const alt = (y / plankH) % 2;
      const grad = ctx.createLinearGradient(0, y, 0, y + plankH);
      grad.addColorStop(0, alt ? '#3c3152' : '#332847');
      grad.addColorStop(0.5, alt ? '#45385e' : '#3a2e50');
      grad.addColorStop(1, alt ? '#2e2440' : '#281f38');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y + 2, 512, plankH - 3);

      // subtle wood grain streaks
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(0, y + 8 + g * 9, 512, 2);
      }

      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(0, y, 512, 3);
      const off = alt * 128;
      for (let x = off; x < 512; x += 256) ctx.fillRect(x, y, 3, plankH);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 9);
    return tex;
  }

  function createForestGroundTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1b2b1a';
    ctx.fillRect(0, 0, 512, 512);

    // Organic mossy grass & dark forest soil patches
    for (let i = 0; i < 420; i++) {
      const x = (i * 97) % 512;
      const y = (i * 173) % 512;
      const r = 10 + (i % 28);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(38, 66, 33, 0.35)' : i % 3 === 1 ? 'rgba(42, 33, 24, 0.32)' : 'rgba(24, 46, 26, 0.4)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine grass blades & fallen leaf specks
    for (let i = 0; i < 900; i++) {
      const x = (i * 131 + 19) % 512;
      const y = (i * 223 + 7) % 512;
      ctx.fillStyle = i % 7 === 0 ? 'rgba(120, 88, 45, 0.35)' : 'rgba(54, 96, 46, 0.45)';
      ctx.fillRect(x, y, 2, 5);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    return tex;
  }

  function createRustMetalTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#474f45';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      const x = (i * 59) % 256;
      const y = (i * 97) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 64, 28, 0.42)' : 'rgba(52, 42, 36, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, 8 + (i % 18), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20, 24, 22, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 244);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCrateTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b47530';
    ctx.fillRect(0, 0, 256, 256);

    // Wood slats
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#a46624' : '#be7d36';
      ctx.fillRect(16, y + 2, 224, 28);
    }
    // Outer frame & diagonal brace
    ctx.strokeStyle = '#754414';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, 234, 234);
    ctx.beginPath();
    ctx.moveTo(20, 20);
    ctx.lineTo(236, 236);
    ctx.stroke();

    // Metal corner brackets
    ctx.fillStyle = '#334155';
    [[0, 0], [224, 0], [0, 224], [224, 224]].forEach(([bx, by]) => ctx.fillRect(bx, by, 32, 32));

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createNightWindowTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#071029');
    g.addColorStop(0.65, '#132757');
    g.addColorStop(1, '#1e3a78');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Glowing moon
    const mg = ctx.createRadialGradient(185, 68, 8, 185, 68, 52);
    mg.addColorStop(0, 'rgba(255,252,225,1)');
    mg.addColorStop(0.4, 'rgba(186,216,255,0.5)');
    mg.addColorStop(1, 'rgba(186,216,255,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(120, 10, 125, 125);

    // Stars
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 36; i++) {
      const sx = (i * 73) % 240 + 8;
      const sy = (i * 41) % 180 + 8;
      ctx.globalAlpha = 0.4 + (i % 5) * 0.14;
      ctx.fillRect(sx, sy, 2 + (i % 2), 2 + (i % 2));
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createGlowTexture(colorStr = 'rgba(255,220,140,1)') {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, colorStr);
    g.addColorStop(0.35, colorStr.replace(',1)', ',0.35)'));
    g.addColorStop(1, colorStr.replace(',1)', ',0)'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function createShadowDiscTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.58)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function createNameSprite(name, isPolice) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');

    ctx.fillStyle = isPolice ? 'rgba(37, 99, 235, 0.9)' : 'rgba(12, 18, 40, 0.82)';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(14, 10, 228, 44, 22);
      ctx.fill();
    } else {
      ctx.fillRect(14, 10, 228, 44);
    }
    ctx.strokeStyle = isPolice ? '#93c5fd' : 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = 'bold 25px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPolice ? `👮 ${name}` : name, 128, 33);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.15, 0.54, 1);
    return sprite;
  }

  let shadowDiscTex = null;
  let warmGlowTex = null;

  /* =========================================================
     Modular Stumble Guys 3D Character Builder
     ========================================================= */
  function buildStumbleRig(cosmetics, isPolice = false, withSpotLight = false) {
    const skinObj = COSMETICS.skins.find((s) => s.id === cosmetics.skin) || COSMETICS.skins[0];
    const outfitObj = COSMETICS.outfits.find((o) => o.id === cosmetics.outfit) || COSMETICS.outfits[0];

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Crisp Stumble-Guys ground shadow disc under feet
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({ map: shadowDiscTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    root.add(shadowDisc);

    const shirtHex = isPolice ? 0x1d4ed8 : outfitObj.shirt;
    const pantsHex = isPolice ? 0x0f172a : outfitObj.pants;
    const accentHex = isPolice ? 0xfacc15 : outfitObj.accent;

    const skinMat = new THREE.MeshStandardMaterial({
      color: skinObj.hex,
      roughness: skinObj.metal ? 0.22 : 0.3,
      metalness: skinObj.metal || 0.06,
    });
    const faceMat = new THREE.MeshStandardMaterial({ color: 0xffe0c4, roughness: 0.45, metalness: 0.02 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.38, metalness: 0.08 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.48, metalness: 0.06 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.32, metalness: 0.2 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: isPolice ? 0x0b1120 : 0xffffff, roughness: 0.4 });
    const shoeTrimMat = new THREE.MeshStandardMaterial({ color: isPolice ? 0x1e293b : skinObj.hex, roughness: 0.36 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: isPolice ? 0x0f172a : 0xffe0c4, roughness: 0.42 });

    // Legs + Sneakers
    const makeLeg = (xOff) => {
      const hip = new THREE.Group();
      hip.position.set(xOff, 0.42, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.128, 0.32, 14), pantsMat);
      thigh.position.y = -0.16;
      thigh.castShadow = true;
      hip.add(thigh);

      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.152, 12, 10), shoeTrimMat);
      shoe.scale.set(0.95, 0.68, 1.4);
      shoe.position.set(0, -0.34, 0.05);
      shoe.castShadow = true;
      hip.add(shoe);

      const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.158, 0.06, 12), shoeMat);
      sole.scale.set(0.95, 1, 1.38);
      sole.position.set(0, -0.39, 0.05);
      hip.add(sole);

      bodyPivot.add(hip);
      return hip;
    };

    const leftLeg = makeLeg(-0.18);
    const rightLeg = makeLeg(0.18);

    // Torso
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 12), pantsMat);
    pelvis.scale.set(1.02, 0.72, 0.94);
    pelvis.position.y = 0.46;
    pelvis.castShadow = true;
    bodyPivot.add(pelvis);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.44, 18), shirtMat);
    chest.position.y = 0.72;
    chest.castShadow = true;
    bodyPivot.add(chest);

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12), shirtMat);
    shoulders.scale.set(1.06, 0.56, 0.96);
    shoulders.position.y = 0.92;
    shoulders.castShadow = true;
    bodyPivot.add(shoulders);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.386, 0.39, 0.09, 18), accentMat);
    belt.position.y = 0.52;
    bodyPivot.add(belt);

    if (isPolice) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.04), pantsMat);
      tie.position.set(0, 0.76, 0.36);
      bodyPivot.add(tie);
      const badge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.078, 0.04, 6),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.18 })
      );
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.16, 0.82, 0.35);
      bodyPivot.add(badge);
    } else if (cosmetics.outfit === 'tuxedo') {
      const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.04), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      shirtV.position.set(0, 0.76, 0.355);
      bodyPivot.add(shirtV);
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.06), accentMat);
      bow.position.set(0, 0.9, 0.37);
      bodyPivot.add(bow);
    } else if (cosmetics.outfit === 'hoodie') {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), accentMat);
      pocket.position.set(0, 0.62, 0.36);
      bodyPivot.add(pocket);
    } else if (cosmetics.outfit === 'astronaut') {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.06), accentMat);
      panel.position.set(0, 0.76, 0.36);
      bodyPivot.add(panel);
    } else if (cosmetics.outfit === 'tracksuit') {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.4, 0.05), accentMat);
      stripe.position.set(0, 0.74, 0.36);
      bodyPivot.add(stripe);
    }

    // Expressive Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.24, 0);
    bodyPivot.add(headGroup);

    const headMain = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 16), skinMat);
    headMain.scale.set(1.04, 0.96, 1.0);
    headMain.castShadow = true;
    headGroup.add(headMain);

    const faceOval = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14), faceMat);
    faceOval.scale.set(0.95, 0.8, 0.52);
    faceOval.position.set(0, -0.02, 0.22);
    headGroup.add(faceOval);

    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const browMat = new THREE.MeshBasicMaterial({ color: 0x3b2314 });
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff8da1, transparent: true, opacity: 0.55 });

    [-0.125, 0.125].forEach((ex) => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), whiteMat);
      sclera.scale.set(0.92, 1.12, 0.6);
      sclera.position.set(ex, 0.03, 0.355);
      headGroup.add(sclera);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), pupilMat);
      pupil.scale.set(0.9, 1.05, 0.6);
      pupil.position.set(ex, 0.03, 0.382);
      headGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), whiteMat);
      glint.position.set(ex + 0.018, 0.055, 0.402);
      headGroup.add(glint);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.02), browMat);
      brow.position.set(ex, 0.125, 0.355);
      brow.rotation.z = ex < 0 ? 0.14 : -0.14;
      headGroup.add(brow);

      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), cheekMat);
      cheek.scale.set(1.2, 0.7, 0.3);
      cheek.position.set(ex * 1.48, -0.055, 0.33);
      headGroup.add(cheek);
    });

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 12, Math.PI), browMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.065, 0.365);
    headGroup.add(smile);

    // Left Arm
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.41, 0.88, 0);
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.32, 12), shirtMat);
    lSleeve.position.set(-0.04, -0.14, 0);
    lSleeve.rotation.z = 0.2;
    lSleeve.castShadow = true;
    leftArm.add(lSleeve);
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), gloveMat);
    lHand.position.set(-0.08, -0.32, 0.03);
    leftArm.add(lHand);
    bodyPivot.add(leftArm);

    // Right Arm (Police holds 3D Torch; Hiders have free arm!)
    const rightArm = new THREE.Group();
    rightArm.position.set(0.41, 0.88, 0);
    bodyPivot.add(rightArm);

    let outerBeamMesh = null;
    let outerBeamMat = null;
    let innerBeamMesh = null;
    let innerBeamMat = null;
    let spillLight = null;
    let torchLensMat = null;
    let spotLight = null;

    if (isPolice) {
      const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.32, 12), shirtMat);
      rSleeve.rotation.x = Math.PI / 2;
      rSleeve.position.set(0.03, -0.04, 0.14);
      rightArm.add(rSleeve);

      const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), gloveMat);
      rHand.position.set(0.04, -0.04, 0.31);
      rightArm.add(rHand);

      const torchPivot = new THREE.Group();
      torchPivot.position.set(0.05, -0.04, 0.34);
      rightArm.add(torchPivot);

      const torchBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.058, 0.48, 12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.72, roughness: 0.25 })
      );
      torchBody.rotation.x = Math.PI / 2;
      torchBody.position.set(0, 0, 0.18);
      torchPivot.add(torchBody);

      const torchRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.094, 0.072, 0.1, 12),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.22 })
      );
      torchRim.rotation.x = Math.PI / 2;
      torchRim.position.set(0, 0, 0.42);
      torchPivot.add(torchRim);

      torchLensMat = new THREE.MeshBasicMaterial({ color: 0xfff8c5 });
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.082, 12), torchLensMat);
      lens.position.set(0, 0, 0.475);
      torchPivot.add(lens);

      // Real-Life Optics Beams are raycasted dynamically in world space (cannot pass through walls/objects!)
      // Keep torchLens & focused real shadow-casting SpotLight + wide soft spill light on the torch
      if (withSpotLight) {
        // Soft blended nearby spill light
        spillLight = new THREE.PointLight(0x93c5fd, 1.0, 12.5, 1.75);
        spillLight.position.set(0, 0.5, 2.0);
        torchPivot.add(spillLight);

        // Brighter precision MAIN detection spotlight with adaptive shadow resolution per device tier!
        spotLight = new THREE.SpotLight(0xfff9d6, 8.8, 17, CONFIG.MAIN_FLASH_HALF_ANGLE + 0.035, 0.2, 1.05);
        spotLight.position.set(0, 0.08, 0.44);
        spotLight.castShadow = settings.graphics !== 'low';
        const sMap = settings.graphics === 'high' ? DEVICE.shadowSize : 512;
        spotLight.shadow.mapSize.width = sMap;
        spotLight.shadow.mapSize.height = sMap;
        spotLight.shadow.bias = -0.0012;
        spotLight.shadow.camera.near = 0.4;
        spotLight.shadow.camera.far = 18;

        const spotTarget = new THREE.Object3D();
        spotTarget.position.set(0, -0.4, 8.5);
        torchPivot.add(spotTarget);
        spotLight.target = spotTarget;
        torchPivot.add(spotLight);
      }
    } else {
      const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.32, 12), shirtMat);
      rSleeve.position.set(0.04, -0.14, 0);
      rSleeve.rotation.z = -0.2;
      rSleeve.castShadow = true;
      rightArm.add(rSleeve);
      const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), gloveMat);
      rHand.position.set(0.08, -0.32, 0.03);
      rightArm.add(rHand);
    }

    // Hat / Police Cap
    let sirenMat = null;
    if (isPolice) {
      const capCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.38, 0.24, 18),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.38 })
      );
      capCrown.position.y = 0.34;
      headGroup.add(capCrown);

      const capBrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.055, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28 })
      );
      capBrim.position.set(0, 0.25, 0.3);
      headGroup.add(capBrim);

      const capBadge = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 })
      );
      capBadge.position.set(0, 0.37, 0.39);
      headGroup.add(capBadge);

      sirenMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const siren = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), sirenMat);
      siren.position.set(0, 0.51, 0);
      headGroup.add(siren);
    } else {
      attachCustomHat(headGroup, cosmetics.hat);
    }

    attachCustomFace(headGroup, cosmetics.face);
    if (!isPolice) attachCustomBack(bodyPivot, cosmetics.back, accentHex);

    return {
      root,
      bodyPivot,
      headGroup,
      shadowDisc,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      outerBeamMesh,
      outerBeamMat,
      innerBeamMesh,
      innerBeamMat,
      spillLight,
      torchLensMat,
      spotLight,
      sirenMat,
    };
  }

  function attachCustomHat(headGroup, hatId) {
    if (!hatId || hatId === 'none') return;
    if (hatId === 'cap') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42 })
      );
      dome.position.y = 0.08;
      headGroup.add(dome);
      const brim = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.05, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 })
      );
      brim.position.set(0, 0.18, 0.32);
      headGroup.add(brim);
    } else if (hatId === 'crown') {
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.18 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.16, 12), goldMat);
      base.position.y = 0.4;
      headGroup.add(base);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.17, 6), goldMat);
        spike.position.set(Math.cos(a) * 0.22, 0.54, Math.sin(a) * 0.22);
        headGroup.add(spike);
      }
    } else if (hatId === 'beanie') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.41, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.85 })
      );
      dome.position.y = 0.1;
      headGroup.add(dome);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      pom.position.y = 0.54;
      headGroup.add(pom);
    } else if (hatId === 'tophat') {
      const blk = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 18), blk);
      brim.position.y = 0.33;
      headGroup.add(brim);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.42, 16), blk);
      cyl.position.y = 0.55;
      headGroup.add(cyl);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.27, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0xe11d48 }));
      band.position.y = 0.4;
      headGroup.add(band);
    } else if (hatId === 'catears') {
      const earMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.45 });
      const innerMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
      [-0.22, 0.22].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.27, 4), earMat);
        ear.position.set(ex, 0.42, 0.02);
        ear.rotation.z = ex < 0 ? 0.28 : -0.28;
        headGroup.add(ear);
        const inn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 4), innerMat);
        inn.position.set(ex, 0.4, 0.06);
        inn.rotation.z = ex < 0 ? 0.28 : -0.28;
        headGroup.add(inn);
      });
    } else if (hatId === 'viking') {
      const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.28 });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.48 });
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.41, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), steel);
      helm.position.y = 0.09;
      headGroup.add(helm);
      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 8), hornMat);
        horn.position.set(side * 0.42, 0.36, 0);
        horn.rotation.z = -side * 0.85;
        headGroup.add(horn);
      });
    } else if (hatId === 'halo') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 10, 24), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.56;
      headGroup.add(halo);
    }
  }

  function attachCustomFace(headGroup, faceId) {
    if (!faceId || faceId === 'none') return;
    if (faceId === 'shades') {
      const dark = new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.7, roughness: 0.12 });
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.04), dark);
      l.position.set(-0.125, 0.03, 0.4);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.04), dark);
      r.position.set(0.125, 0.03, 0.4);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.04), dark);
      bridge.position.set(0, 0.05, 0.4);
      headGroup.add(l, r, bridge);
    } else if (faceId === 'glasses') {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 });
      [-0.125, 0.125].forEach((ex) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 8, 16), frameMat);
        ring.position.set(ex, 0.03, 0.4);
        headGroup.add(ring);
      });
    } else if (faceId === 'bandana') {
      const mask = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.33, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 })
      );
      mask.position.set(0, -0.1, 0.06);
      headGroup.add(mask);
    } else if (faceId === 'visor') {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.13, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 })
      );
      visor.position.set(0, 0.04, 0.36);
      headGroup.add(visor);
    }
  }

  function attachCustomBack(bodyPivot, backId, accentHex) {
    if (!backId || backId === 'none') return;
    if (backId === 'backpack') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.46, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })
      );
      pack.position.set(0, 0.75, -0.38);
      pack.castShadow = true;
      bodyPivot.add(pack);
      const pocket = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 })
      );
      pocket.position.set(0, 0.65, -0.5);
      bodyPivot.add(pocket);
    } else if (backId === 'wings') {
      const wMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.55, roughness: 0.2 });
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.06), wMat);
        wing.position.set(side * 0.38, 0.86, -0.35);
        wing.rotation.y = side * 0.42;
        wing.rotation.z = side * 0.25;
        bodyPivot.add(wing);
      });
    } else if (backId === 'cape') {
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.74, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.6 })
      );
      cape.position.set(0, 0.62, -0.38);
      cape.rotation.x = 0.16;
      bodyPivot.add(cape);
    } else if (backId === 'katana') {
      [-1, 1].forEach((side) => {
        const blade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.35 })
        );
        blade.position.set(side * 0.04, 0.82, -0.38);
        blade.rotation.z = side * -0.58;
        bodyPivot.add(blade);
        const hilt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 0.22, 8),
          new THREE.MeshStandardMaterial({ color: accentHex })
        );
        hilt.position.set(side * 0.34, 1.24, -0.38);
        hilt.rotation.z = side * -0.58;
        bodyPivot.add(hilt);
      });
    }
  }

  /* =========================================================
     3D Engine: Standing Podium Lobby Stage + Night Mansion Room
     ========================================================= */
  let scene, camera, renderer;
  let lobbyGroup, roomGroup;
  let lobbyAvatar = null;
  let lobbySpinYaw = 0.28;
  let lobbyCheerTimer = 0;
  let lobbyRingOuter = null;
  let lobbyDust = null;

  let hemiLight, moonLight, sunLight;
  let sunGroup = null, moonGroup = null, starField = null;
  let currentMapId = 'mansion';
  const ceilingLights = [];
  const lampBulbMeshes = [];
  const lampGlowSprites = [];
  let policeZoneRing = null;
  let roomDust = null;

  const colliders = [];
  const hidingSpots = [];

  function initThree() {
    shadowDiscTex = createShadowDiscTexture();
    warmGlowTex = createGlowTexture('rgba(255,215,130,1)');

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060918);
    scene.fog = new THREE.FogExp2(0x060918, 0.022);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 180);

    renderer = new THREE.WebGLRenderer({
      antialias: !IS_MOBILE || window.devicePixelRatio < 2,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = IS_MOBILE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.setSize(window.innerWidth, window.innerHeight);
    dom.container.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    lobbyGroup = new THREE.Group();
    roomGroup = new THREE.Group();
    scene.add(lobbyGroup);
    scene.add(roomGroup);

    buildStandingLobbyStage();
    loadEnvironment('mansion');
    applyGraphicsSettings();
    syncAutoLandscape();

    window.addEventListener('resize', syncAutoLandscape);
    window.addEventListener('orientationchange', () => setTimeout(syncAutoLandscape, 120));
  }

  let autoRotatedLandscape = false;
  let lockedStageW = Math.max(window.innerWidth, window.innerHeight);
  let lockedStageH = Math.min(window.innerWidth, window.innerHeight);

  function getStageSize() {
    if (autoRotatedLandscape) {
      return { w: lockedStageW, h: lockedStageH };
    }
    return { w: window.innerWidth, h: window.innerHeight };
  }

  // Maps raw screen touch/mouse coordinates into the logical landscape stage!
  function toStageCoords(sx, sy) {
    if (autoRotatedLandscape) {
      return { x: sy, y: lockedStageH - sx };
    }
    return { x: sx, y: sy };
  }

  function syncAutoLandscape() {
    const activeEl = document.activeElement;
    const isTypingNative = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');

    // Keep locked full-screen dimensions stable if an OS soft keyboard temporarily shrinks viewport height!
    if (!isTypingNative) {
      lockedStageW = Math.max(window.innerWidth, window.innerHeight);
      lockedStageH = Math.min(window.innerWidth, window.innerHeight);
    }

    const needsAutoRotate = (IS_MOBILE || window.innerWidth <= 680) && window.innerHeight > window.innerWidth;
    autoRotatedLandscape = needsAutoRotate;

    if (dom.appViewport) {
      dom.appViewport.classList.toggle('auto-landscape', autoRotatedLandscape);
      if (autoRotatedLandscape) {
        dom.appViewport.style.setProperty('--stage-w', `${lockedStageW}px`);
        dom.appViewport.style.setProperty('--stage-h', `${lockedStageH}px`);
      } else {
        dom.appViewport.style.removeProperty('--stage-w');
        dom.appViewport.style.removeProperty('--stage-h');
      }
    }

    const { w, h } = getStageSize();
    if (camera && renderer) {
      camera.aspect = w / Math.max(1, h);
      updateResponsiveCameraFOV();
      renderer.setSize(w, h);
    }
    applyHUDLayoutToControls();
  }

  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function requestAppFullscreen() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!req || isFullscreenActive()) {
      if (IS_MOBILE && screen.orientation && typeof screen.orientation.lock === 'function') {
        screen.orientation.lock('landscape').catch(() => {});
      }
      return;
    }
    try {
      const p = req.call(el);
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (IS_MOBILE && screen.orientation && typeof screen.orientation.lock === 'function') {
            screen.orientation.lock('landscape').catch(() => {});
          }
          setTimeout(syncAutoLandscape, 100);
        }).catch(() => {});
      }
    } catch {}
  }

  function toggleAppFullscreen() {
    if (isFullscreenActive()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try { exit.call(document); } catch {}
      }
    } else {
      requestAppFullscreen();
    }
  }

  function tryLockLandscape() {
    requestAppFullscreen();
  }

  function updateResponsiveCameraFOV() {
    if (!camera) return;
    camera.fov = app.mode === 'home' ? 46 : 58;
    camera.updateProjectionMatrix();
  }

  function disposeObject3D(rootObj) {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    rootObj.traverse((node) => {
      if (node.geometry && !disposedGeos.has(node.geometry)) {
        node.geometry.dispose();
        disposedGeos.add(node.geometry);
      }
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          if (m && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        });
      }
    });
  }

  function buildStandingLobbyStage() {
    // Rich studio lighting for the Standing Character Lobby
    const lHemi = new THREE.HemisphereLight(0xa5b4fc, 0x1e1b4b, 0.9);
    lobbyGroup.add(lHemi);

    const keyLight = new THREE.SpotLight(0xfff4d6, 2.8, 22, Math.PI / 4, 0.55);
    keyLight.position.set(2.5, 6.2, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 512;
    keyLight.shadow.mapSize.height = 512;
    lobbyGroup.add(keyLight);

    const rimCyan = new THREE.PointLight(0x38bdf8, 2.2, 12);
    rimCyan.position.set(-3.4, 2.6, -2.5);
    lobbyGroup.add(rimCyan);

    const rimPink = new THREE.PointLight(0xc084fc, 1.9, 12);
    rimPink.position.set(3.4, 2.4, -2.8);
    lobbyGroup.add(rimPink);

    // Polished Lobby Floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x0d1329, roughness: 0.35, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    lobbyGroup.add(floor);

    // Multi-Tier Neon Podium
    const base1 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.8, 0.24, 36),
      new THREE.MeshStandardMaterial({ color: 0x1e294d, roughness: 0.28, metalness: 0.55 })
    );
    base1.position.y = 0.12;
    base1.receiveShadow = true;
    lobbyGroup.add(base1);

    const base2 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.32, 0.12, 36),
      new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.22, metalness: 0.65 })
    );
    base2.position.y = 0.3;
    base2.receiveShadow = true;
    lobbyGroup.add(base2);

    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(1.24, 1.44, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.255;
    lobbyGroup.add(glowRing);

    lobbyRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.035, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.5 })
    );
    lobbyRingOuter.rotation.x = Math.PI / 2;
    lobbyRingOuter.position.y = 0.06;
    lobbyGroup.add(lobbyRingOuter);

    // Volumetric Overhead Spotlight Cone
    const coneGeo = new THREE.ConeGeometry(2.3, 6.2, 24, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.075,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = 3.3;
    lobbyGroup.add(cone);

    // Stylized Night Lounge Background Pillars & Windows
    [-5.5, -2.8, 2.8, 5.5].forEach((px, i) => {
      const pil = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 7.5, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x161f3d, roughness: 0.55 })
      );
      pil.position.set(px, 3.75, -5.8 - (i === 0 || i === 3 ? -1.4 : 0));
      lobbyGroup.add(pil);
    });

    const bgWin = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 3.8),
      new THREE.MeshBasicMaterial({ map: createNightWindowTexture() })
    );
    bgWin.position.set(0, 3.2, -6.2);
    lobbyGroup.add(bgWin);

    // Floating Magic Particles
    lobbyDust = createFloatingParticles(70, 10, 5, 10, 0x93c5fd);
    lobbyGroup.add(lobbyDust);

    rebuildStandingLobbyCharacter(false);
  }

  function rebuildStandingLobbyCharacter(cheer = false) {
    if (!lobbyGroup) return;
    if (lobbyAvatar) lobbyGroup.remove(lobbyAvatar.root);
    lobbyAvatar = buildStumbleRig(profile.equipped, false, false);
    lobbyAvatar.root.position.set(0, 0.36, 0);
    lobbyAvatar.root.rotation.y = lobbySpinYaw;
    lobbyGroup.add(lobbyAvatar.root);
    if (cheer) lobbyCheerTimer = 0.7;
  }

  function createFloatingParticles(count, spreadX, spreadY, spreadZ, colorHex) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spreadX;
      pos[i * 3 + 1] = 0.5 + Math.random() * spreadY;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: colorHex,
      size: 0.14,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  function addRoomBox(w, h, d, x, y, z, color, opts = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      color,
      map: opts.map || null,
      roughness: opts.roughness ?? 0.68,
      metalness: opts.metalness ?? 0.08,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    roomGroup.add(mesh);

    if (opts.collide !== false) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        blocksLOS: opts.blocksLOS !== false,
      });
    }
    return mesh;
  }

  function buildTable(cx, cz, w, d, topY, color) {
    addRoomBox(w, 0.2, d, cx, topY, cz, color, { blocksLOS: false, roughness: 0.45 });
    const legH = topY - 0.1;
    const lx = w / 2 - 0.22;
    const lz = d / 2 - 0.22;
    addRoomBox(0.22, legH, 0.22, cx - lx, legH / 2, cz - lz, 0x4b2e19, { blocksLOS: false });
    addRoomBox(0.22, legH, 0.22, cx + lx, legH / 2, cz - lz, 0x4b2e19, { blocksLOS: false });
    addRoomBox(0.22, legH, 0.22, cx - lx, legH / 2, cz + lz, 0x4b2e19, { blocksLOS: false });
    addRoomBox(0.22, legH, 0.22, cx + lx, legH / 2, cz + lz, 0x4b2e19, { blocksLOS: false });
  }

  function buildWardrobe(cx, cz, openDir, color) {
    const h = 3.5, t = 0.3, w = 2.6, d = 2.8;
    addRoomBox(w, t, d, cx, h, cz, color);
    addRoomBox(w, h, t, cx, h / 2, cz - d / 2 + t / 2, color);
    addRoomBox(w, h, t, cx, h / 2, cz + d / 2 - t / 2, color);
    const backX = openDir === 'east' ? cx - w / 2 + t / 2 : cx + w / 2 - t / 2;
    addRoomBox(t, h, d, backX, h / 2, cz, color);
    const frontX = openDir === 'east' ? cx + w / 2 - 0.12 : cx - w / 2 + 0.12;
    addRoomBox(0.2, h, 0.55, frontX, h / 2, cz - d / 2 + 0.4, 0x3b2314);
    addRoomBox(0.2, h, 0.55, frontX, h / 2, cz + d / 2 - 0.4, 0x3b2314);
  }

  // Real-Life Optics Dynamic Raycasted Volumetric Beam Fan (Adaptive Ray Count per Device Tier!)
  let opticsOuterMesh = null, opticsOuterMat = null;
  let opticsInnerMesh = null, opticsInnerMat = null;
  const OPTICS_RAYS_OUTER = DEVICE.outerRays;
  const OPTICS_RAYS_INNER = DEVICE.innerRays;

  function createOpticsFanMesh(rayCount, opacity) {
    // Smoothly blended radial + edge-feathered 2-ring fan per layer (floor + mid-air)
    // Layout per layer: 1 apex + (rayCount + 1) mid-ring verts + (rayCount + 1) far-ring verts
    const ringLen = rayCount + 1;
    const perLayer = 1 + ringLen * 2;
    const vertCount = perLayer * 2;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices = [];

    for (let layer = 0; layer < 2; layer++) {
      const base = layer * perLayer;
      const midStart = base + 1;
      const farStart = base + 1 + ringLen;
      for (let i = 0; i < rayCount; i++) {
        // Inner wedge: apex -> mid[i] -> mid[i+1]
        indices.push(base, midStart + i, midStart + i + 1);
        // Outer blended quad: mid[i] -> far[i] -> far[i+1] & mid[i] -> far[i+1] -> mid[i+1]
        indices.push(midStart + i, farStart + i, farStart + i + 1);
        indices.push(midStart + i, farStart + i + 1, midStart + i + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    roomGroup.add(mesh);
    return { mesh, mat };
  }

  function buildExpandedNightRoom() {
    colliders.length = 0;
    hidingSpots.length = 0;

    const W = CONFIG.ROOM_W; // 50
    const D = CONFIG.ROOM_D; // 50
    const H = CONFIG.WALL_H; // 8.6
    const crateTex = createCrateTexture();
    const winTex = createNightWindowTexture();

    hemiLight = new THREE.HemisphereLight(0x9ab4ff, 0x201836, 0.72);
    roomGroup.add(hemiLight);

    moonLight = new THREE.DirectionalLight(0x88b2ff, 0.34);
    moonLight.position.set(-14, 18, -22);
    roomGroup.add(moonLight);

    // Floor & Ceiling
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ map: createWoodFloorTexture(), roughness: 0.72, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ color: 0x0e1326, roughness: 0.92 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    roomGroup.add(ceiling);

    // Outer Walls + Trim
    const wallCol = 0x222949;
    const trimCol = 0x151a33;
    const wt = 0.9;
    addRoomBox(W + wt * 2, H, wt, 0, H / 2, -D / 2 - wt / 2, wallCol, { castShadow: false });
    addRoomBox(W + wt * 2, H, wt, 0, H / 2, D / 2 + wt / 2, wallCol, { castShadow: false });
    addRoomBox(wt, H, D, -W / 2 - wt / 2, H / 2, 0, wallCol, { castShadow: false });
    addRoomBox(wt, H, D, W / 2 + wt / 2, H / 2, 0, wallCol, { castShadow: false });

    addRoomBox(W, 0.55, 0.14, 0, 0.275, -D / 2 + 0.07, trimCol, { collide: false });
    addRoomBox(W, 0.55, 0.14, 0, 0.275, D / 2 - 0.07, trimCol, { collide: false });
    addRoomBox(0.14, 0.55, D, -W / 2 + 0.07, 0.275, 0, trimCol, { collide: false });
    addRoomBox(0.14, 0.55, D, W / 2 - 0.07, 0.275, 0, trimCol, { collide: false });

    // 6 Starry Moonlit Windows along North Wall
    [-19, -11.5, -4, 4, 11.5, 19].forEach((wx) => {
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 3.2),
        new THREE.MeshBasicMaterial({ map: winTex })
      );
      pane.position.set(wx, 5.0, -D / 2 + 0.09);
      roomGroup.add(pane);
      addRoomBox(4.0, 0.16, 0.2, wx, 5.0, -D / 2 + 0.12, 0x14182e, { collide: false });
      addRoomBox(0.16, 3.35, 0.2, wx, 5.0, -D / 2 + 0.12, 0x14182e, { collide: false });
    });

    // 9 Ceiling Pendant Lamps (3x3 Grid across 50x50 Mansion!)
    [-15, 0, 15].forEach((lx) => {
      [-15, 0, 15].forEach((lz) => {
        addRoomBox(0.08, 1.4, 0.08, lx, H - 0.7, lz, 0x111827, { collide: false, castShadow: false });
        const shade = new THREE.Mesh(
          new THREE.ConeGeometry(0.75, 0.48, 14),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, side: THREE.DoubleSide })
        );
        shade.position.set(lx, H - 1.45, lz);
        roomGroup.add(shade);

        const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4cc, emissive: 0xffd278, emissiveIntensity: 1.8 });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), bulbMat);
        bulb.position.set(lx, H - 1.64, lz);
        roomGroup.add(bulb);
        lampBulbMeshes.push(bulbMat);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: warmGlowTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        halo.scale.set(3.1, 3.1, 1);
        halo.position.set(lx, H - 1.75, lz);
        roomGroup.add(halo);
        lampGlowSprites.push(halo);

        const pLight = new THREE.PointLight(0xffe0a8, 0.72, 26, 1.35);
        pLight.position.set(lx, H - 1.95, lz);
        roomGroup.add(pLight);
        ceilingLights.push(pLight);
      });
    });

    // Center Rug & Holding Ring
    const centerRug = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 0.04, 36),
      new THREE.MeshStandardMaterial({ color: 0x3b2d5e, roughness: 0.9 })
    );
    centerRug.position.set(0, 0.02, 0);
    centerRug.receiveShadow = true;
    roomGroup.add(centerRug);

    policeZoneRing = new THREE.Mesh(
      new THREE.RingGeometry(2.95, 3.25, 36),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    policeZoneRing.rotation.x = -Math.PI / 2;
    policeZoneRing.position.set(0, 0.05, 0);
    roomGroup.add(policeZoneRing);

    /* ==============================================================
       50x50 MANSION ZONES — MOST OBJECTS TALLER THAN CHARACTER (2.2m–3.6m)
       TO BLOCK FLASHLIGHT OPTICS & CREATE 35+ HIDING PLACES!
       ============================================================== */

    /* === ZONE 1 (NW): Grand Dining Hall + Tall Screens & Buffet === */
    buildTable(-15.0, -15.5, 7.6, 3.2, 1.28, 0x8b5a2b);
    hidingSpots.push({ x: -17.0, z: -15.5, radius: 1.4, needsCrouch: true });
    hidingSpots.push({ x: -13.0, z: -15.5, radius: 1.4, needsCrouch: true });
    // Tall 2.7m privacy room dividers shielding the dining corner
    addRoomBox(6.8, 2.7, 0.6, -15.0, 1.35, -10.0, 0x334155);
    addRoomBox(0.6, 2.7, 6.2, -9.2, 1.35, -16.5, 0x334155);
    // Tall 2.5m Buffet Cabinet & Corner Crates
    addRoomBox(4.4, 2.5, 1.4, -20.5, 1.25, -22.2, 0x5c3a21);
    addRoomBox(2.4, 2.5, 2.4, -22.5, 1.25, -16.0, 0xffffff, { map: crateTex });
    addRoomBox(2.2, 2.2, 2.2, -22.5, 1.1, -12.0, 0xffffff, { map: crateTex });
    hidingSpots.push({ x: -23.0, z: -19.5, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: -15.0, z: -12.0, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: -11.0, z: -19.5, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: -22.5, z: -9.6,  radius: 1.4, needsCrouch: false });

    /* === ZONE 2 (NE): Tall Crate Warehouse Maze (2.2m–3.2m stacks!) === */
    addRoomBox(2.6, 2.4, 2.6, 15.5, 1.2, -16.5, 0xffffff, { map: crateTex });
    addRoomBox(2.6, 3.0, 2.6, 19.2, 1.5, -16.5, 0xffffff, { map: crateTex });
    addRoomBox(2.6, 2.6, 2.6, 22.5, 1.3, -19.8, 0xffffff, { map: crateTex });
    addRoomBox(2.4, 2.4, 2.4, 15.0, 1.2, -21.2, 0xffffff, { map: crateTex });
    addRoomBox(2.6, 2.8, 2.6, 22.2, 1.4, -12.5, 0xffffff, { map: crateTex });
    addRoomBox(2.2, 1.0, 2.2, 11.8, 0.5, -14.0, 0xffffff, { map: crateTex }); // jumpable step crate
    // Tall 3.0m warehouse walls forming dark corridors
    addRoomBox(7.2, 3.0, 0.65, 15.5, 1.5, -10.2, 0x334155);
    addRoomBox(0.65, 3.0, 7.6, 9.6, 1.5, -18.5, 0x334155);
    hidingSpots.push({ x: 18.8, z: -21.5, radius: 1.5, needsCrouch: false });
    hidingSpots.push({ x: 22.5, z: -16.0, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 15.5, z: -12.8, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 12.2, z: -21.0, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 22.4, z: -9.5,  radius: 1.4, needsCrouch: false });

    /* === ZONE 3 (SW): Luxury Living Lounge + High-Back Walls === */
    const loungeRug = new THREE.Mesh(
      new THREE.BoxGeometry(12.0, 0.05, 10.5),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.95 })
    );
    loungeRug.position.set(-15.8, 0.025, 15.8);
    loungeRug.receiveShadow = true;
    roomGroup.add(loungeRug);

    // Tall 2.2m high-back booth/sofa surround (taller than character!)
    addRoomBox(8.2, 2.2, 0.65, -15.5, 1.1, 20.0, 0x4f46e5);
    addRoomBox(8.2, 0.72, 1.5, -15.5, 0.36, 19.0, 0x6366f1);
    addRoomBox(0.65, 2.2, 6.2, -19.3, 1.1, 17.2, 0x4f46e5);
    addRoomBox(1.5, 0.72, 5.6, -18.3, 0.36, 17.0, 0x6366f1);
    addRoomBox(0.65, 2.2, 4.4, -11.7, 1.1, 18.0, 0x4f46e5);
    // Tall 2.5m TV Entertainment Wall + Side Cabinet
    addRoomBox(6.8, 2.5, 0.9, -15.2, 1.25, 11.2, 0x262e42);
    addRoomBox(2.4, 2.4, 2.4, -22.2, 1.2, 12.8, 0x4a3525);
    addRoomBox(3.0, 0.56, 1.5, -15.2, 0.28, 15.4, 0x9a6b3e, { blocksLOS: false });
    hidingSpots.push({ x: -15.5, z: 22.6, radius: 1.5, needsCrouch: false });
    hidingSpots.push({ x: -22.2, z: 18.0, radius: 1.5, needsCrouch: false });
    hidingSpots.push({ x: -22.5, z: 22.4, radius: 1.5, needsCrouch: false });
    hidingSpots.push({ x: -15.2, z: 9.2,  radius: 1.4, needsCrouch: false });

    /* === ZONE 4 (SE): Grand Library Maze (5 Tall 3.5m Bookshelves!) === */
    buildTable(18.5, 18.2, 5.0, 2.6, 1.28, 0x6d4c41);
    [
      { x: 9.5,  z: 13.0, len: 6.2 },
      { x: 13.8, z: 18.8, len: 6.6 },
      { x: 18.2, z: 12.2, len: 6.2 },
      { x: 22.0, z: 14.5, len: 5.4 },
      { x: 10.5, z: 21.2, len: 4.8 },
    ].forEach((s, idx) => {
      addRoomBox(0.8, 3.5, s.len, s.x, 1.75, s.z, 0x4a3525);
      [0.9, 1.8, 2.7].forEach((by, cIdx) => {
        addRoomBox(0.86, 0.38, s.len - 0.5, s.x, by, s.z, [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b][(idx + cIdx) % 4], { collide: false, castShadow: false });
      });
    });
    hidingSpots.push({ x: 18.5, z: 18.2, radius: 1.4, needsCrouch: true });
    hidingSpots.push({ x: 22.5, z: 22.2, radius: 1.5, needsCrouch: false });
    hidingSpots.push({ x: 11.8, z: 15.8, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 16.0, z: 14.8, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 7.5,  z: 19.5, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 20.2, z: 12.2, radius: 1.4, needsCrouch: false });

    /* === ZONE 5 (West & East Walls): 6 Walk-In Tall 3.5m Hollow Wardrobes! === */
    [-7.0, 0.0, 7.0].forEach((wz, i) => {
      buildWardrobe(-23.2, wz, 'east', [0x5c3a21, 0x4a2f3d, 0x3f3c5c][i]);
      hidingSpots.push({ x: -22.9, z: wz, radius: 1.3, needsCrouch: false });

      buildWardrobe(23.2, wz, 'west', [0x4c3549, 0x5c3a21, 0x2e4057][i]);
      hidingSpots.push({ x: 22.9, z: wz, radius: 1.3, needsCrouch: false });
    });

    /* === ZONE 6 (North Canopy Bedroom & Tall Screens) === */
    addRoomBox(4.8, 0.8, 3.4, 0.0, 0.4, -20.5, 0x991b1b);
    addRoomBox(5.2, 2.5, 0.45, 0.0, 1.25, -22.4, 0x5c3a21); // tall headboard
    // Tall 3.0m Curtained Alcove Side Walls around the bed!
    addRoomBox(0.55, 3.0, 5.2, -4.6, 1.5, -20.2, 0x3b2c54);
    addRoomBox(0.55, 3.0, 5.2, 4.6, 1.5, -20.2, 0x3b2c54);
    // Tall 2.9m Privacy Divider in front of North Suite
    addRoomBox(8.6, 2.9, 0.65, 0.0, 1.45, -12.6, 0x334155);
    hidingSpots.push({ x: -3.2, z: -21.2, radius: 1.35, needsCrouch: false });
    hidingSpots.push({ x: 3.2,  z: -21.2, radius: 1.35, needsCrouch: false });
    hidingSpots.push({ x: 0.0,  z: -14.8, radius: 1.5,  needsCrouch: false });

    /* === ZONE 7 (South Kitchen / Pantry & Tall Bar Divider) === */
    addRoomBox(7.8, 2.3, 1.1, 0.0, 1.15, 13.8, 0x3f4c6b); // tall bar wall (2.3m!)
    addRoomBox(1.1, 2.3, 5.4, -3.6, 1.15, 17.5, 0x3f4c6b);
    addRoomBox(1.1, 2.3, 5.4, 3.6, 1.15, 17.5, 0x3f4c6b);
    // Tall 2.8m Pantry Fridge & Cabinets against South Wall
    addRoomBox(2.6, 2.8, 1.8, -1.8, 1.4, 23.2, 0x64748b);
    addRoomBox(2.6, 2.8, 1.8, 2.2, 1.4, 23.2, 0x475569);
    hidingSpots.push({ x: 0.0,  z: 17.5, radius: 1.5, needsCrouch: false });
    hidingSpots.push({ x: -5.6, z: 18.2, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 5.6,  z: 18.2, radius: 1.4, needsCrouch: false });
    hidingSpots.push({ x: 0.2,  z: 21.4, radius: 1.4, needsCrouch: false });

    /* === ZONE 8 (Center Hall): 8 Full-Height Pillars + 4 Tall L-Shields === */
    [
      [-9.5, -5.5], [9.5, -5.5], [-9.5, 5.5], [9.5, 5.5],
      [-16.5, -1.0], [16.5, -1.0], [0.0, -7.2], [0.0, 7.6],
    ].forEach(([px, pz]) => {
      addRoomBox(1.8, H, 1.8, px, H / 2, pz, 0x2c3554);
      hidingSpots.push({ x: px + (px < 0 ? -1.6 : 1.6), z: pz, radius: 1.25, needsCrouch: false });
    });

    // 4 Tall 2.5m Decorative Shield Walls around Mid-Room (great for ducking flash beams!)
    addRoomBox(4.2, 2.5, 0.55, -14.0, 1.25, -5.2, 0x334155);
    addRoomBox(4.2, 2.5, 0.55, 14.0, 1.25, -5.2, 0x334155);
    addRoomBox(4.2, 2.5, 0.55, -14.0, 1.25, 4.8, 0x334155);
    addRoomBox(4.2, 2.5, 0.55, 14.0, 1.25, 4.8, 0x334155);
    hidingSpots.push({ x: -14.0, z: -6.8, radius: 1.3, needsCrouch: false });
    hidingSpots.push({ x: 14.0,  z: -6.8, radius: 1.3, needsCrouch: false });
    hidingSpots.push({ x: -14.0, z: 6.4,  radius: 1.3, needsCrouch: false });
    hidingSpots.push({ x: 14.0,  z: 6.4,  radius: 1.3, needsCrouch: false });

    // Create Real-Life Optics Smooth-Blended Raycasted Volumetric Beam Meshes!
    const outerOpt = createOpticsFanMesh(OPTICS_RAYS_OUTER, 0.22);
    opticsOuterMesh = outerOpt.mesh;
    opticsOuterMat = outerOpt.mat;

    const innerOpt = createOpticsFanMesh(OPTICS_RAYS_INNER, 0.44);
    opticsInnerMesh = innerOpt.mesh;
    opticsInnerMat = innerOpt.mat;

    roomDust = createFloatingParticles(DEVICE.dustCount, W - 2, H - 1.5, D - 2, 0xe2e8f0);
    roomGroup.add(roomDust);
  }

  function loadEnvironment(mapId) {
    const mapDef = MAPS[mapId] || MAPS.mansion;
    currentMapId = mapDef.id;
    CONFIG.ROOM_W = mapDef.w;
    CONFIG.ROOM_D = mapDef.d;
    CONFIG.WALL_H = mapDef.h;

    const wasVisible = roomGroup.visible;
    disposeObject3D(roomGroup);
    while (roomGroup.children.length > 0) {
      roomGroup.remove(roomGroup.children[0]);
    }
    colliders.length = 0;
    hidingSpots.length = 0;
    ceilingLights.length = 0;
    lampBulbMeshes.length = 0;
    lampGlowSprites.length = 0;
    sunLight = null;
    sunGroup = null;
    moonGroup = null;
    starField = null;
    policeZoneRing = null;
    roomDust = null;

    if (mapDef.id === 'forest') {
      buildDarkForestEnvironment();
    } else {
      buildExpandedNightRoom();
    }

    roomGroup.visible = wasVisible;
  }

  /* =========================================================
     ENVIRONMENT 2: 60x60 DENSE DARKWOOD FOREST
     - Long, big towering trees, woods, grass, bushes, boulders
     - One BIG Scrapped Vehicle (walk-in rusted wreck!)
     - Abandoned Ranger Cabin, Fallen Logs, Central Campfire Ring
     - Moving Sun (10s Day = Hide) & Ultra-Dim Moon (60s Night = Find)
     ========================================================= */
  function buildForestTree(x, z, trunkW, height, style = 'pine', sharedMats = null) {
    const barkMat = sharedMats ? sharedMats.bark : new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.92 });
    const trunkH = height * 0.56;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(trunkW * 0.42, trunkW * 0.56, trunkH, 8), barkMat);
    trunk.position.set(x, trunkH / 2, z);
    trunk.castShadow = !IS_MOBILE;
    trunk.receiveShadow = true;
    roomGroup.add(trunk);

    colliders.push({
      minX: x - trunkW * 0.52,
      maxX: x + trunkW * 0.52,
      minY: 0,
      maxY: Math.max(4.5, trunkH),
      minZ: z - trunkW * 0.52,
      maxZ: z + trunkW * 0.52,
      blocksLOS: true,
    });

    if (style === 'pine') {
      const fMats = sharedMats
        ? sharedMats.pines
        : [0x15361d, 0x1a4224, 0x1f4f2b].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 }));
      for (let tier = 0; tier < 3; tier++) {
        const rad = trunkW * (2.5 - tier * 0.55);
        const coneH = height * (0.36 - tier * 0.04);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, coneH, 7), fMats[tier]);
        cone.position.set(x, trunkH * 0.72 + tier * (coneH * 0.58), z);
        cone.castShadow = !IS_MOBILE && tier === 0;
        roomGroup.add(cone);
      }
    } else {
      const leafMat = sharedMats ? sharedMats.oak : new THREE.MeshStandardMaterial({ color: 0x1c3d21, roughness: 0.9 });
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(trunkW * 2.1, 0), leafMat);
      crown.scale.set(1.15, 0.85, 1.15);
      crown.position.set(x, trunkH + trunkW * 0.9, z);
      crown.castShadow = !IS_MOBILE;
      roomGroup.add(crown);
    }
  }

  function buildScrappedVehicle(cx, cz, rustTex) {
    // One BIG Abandoned Rusted Bus / Military Truck Wreck (11m long x 3.8m wide x 3.2m tall)
    // Walk-in hollow cargo bed + tall rusted side walls + front armored cab + massive wheels!
    const rustMat = { map: rustTex, roughness: 0.88, metalness: 0.28 };

    // Front Armored Engine Block & Hood (x: cx - 5.2 .. cx - 2.4)
    addRoomBox(2.9, 1.85, 3.2, cx - 3.9, 0.925, cz, 0xffffff, rustMat);
    // Cab Pillar Frame & Roof (x: cx - 2.4 .. cx - 0.3)
    addRoomBox(2.2, 0.3, 3.4, cx - 1.35, 3.05, cz, 0xffffff, rustMat);
    addRoomBox(0.32, 2.9, 0.32, cx - 2.3, 1.45, cz - 1.5, 0x3b2a22);
    addRoomBox(0.32, 2.9, 0.32, cx - 2.3, 1.45, cz + 1.5, 0x3b2a22);
    // Solid Cab Back Bulkhead (separates cab from cargo, blocks flashlight!)
    addRoomBox(0.35, 2.9, 3.3, cx - 0.35, 1.45, cz, 0xffffff, rustMat);

    // Walk-in Hollow Rear Cargo Hull (x: cx - 0.2 .. cx + 5.3, open rear tailgate at +X!)
    addRoomBox(5.6, 0.25, 3.6, cx + 2.55, 0.125, cz, 0x2c2927, { blocksLOS: false }); // rusted floor plate
    addRoomBox(5.6, 2.75, 0.32, cx + 2.55, 1.45, cz - 1.65, 0xffffff, rustMat);      // North tall side wall
    addRoomBox(5.6, 2.75, 0.32, cx + 2.55, 1.45, cz + 1.65, 0xffffff, rustMat);      // South tall side wall
    addRoomBox(4.2, 0.28, 3.6, cx + 1.85, 2.95, cz, 0xffffff, rustMat);              // Broken partial roof

    // 4 Giant Scrapped Rubber Tires
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.92 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, metalness: 0.4, roughness: 0.7 });
    [
      [cx - 3.6, cz - 1.78], [cx - 3.6, cz + 1.78],
      [cx + 3.4, cz - 1.78], [cx + 3.4, cz + 1.78],
    ].forEach(([tx, tz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.52, 16), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(tx, 0.82, tz);
      wheel.castShadow = true;
      roomGroup.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.56, 10), hubMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(tx, 0.82, tz);
      roomGroup.add(hub);
    });

    // Hiding spots inside & around the big scrapped vehicle!
    hidingSpots.push({ x: cx + 2.2, z: cz, radius: 1.6, needsCrouch: false });        // Inside hollow cargo hull
    hidingSpots.push({ x: cx - 1.3, z: cz, radius: 1.3, needsCrouch: true });         // Inside front cab
    hidingSpots.push({ x: cx - 6.3, z: cz, radius: 1.4, needsCrouch: false });        // Behind rusted engine hood
    hidingSpots.push({ x: cx + 2.2, z: cz - 2.9, radius: 1.4, needsCrouch: false });  // North side of wreck
    hidingSpots.push({ x: cx + 2.2, z: cz + 2.9, radius: 1.4, needsCrouch: false });  // South side of wreck
  }

  function buildDarkForestEnvironment() {
    const W = CONFIG.ROOM_W; // 60
    const D = CONFIG.ROOM_D; // 60
    const crateTex = createCrateTexture();
    const rustTex = createRustMetalTexture();

    // Outdoor Lighting (Hemisphere + Moving Sun + Ultra-Dim Moon)
    hemiLight = new THREE.HemisphereLight(0x6b8cae, 0x162116, 0.45);
    roomGroup.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xffcf88, 0.72);
    sunLight.position.set(35, 22, -16);
    roomGroup.add(sunLight);

    // Extremely low brightness Moon light for intense dark forest hunting!
    moonLight = new THREE.DirectionalLight(0x6e85b8, 0.08);
    moonLight.position.set(-22, 26, -24);
    roomGroup.add(moonLight);

    // 3D Moving Sun (arcs across the sky during 10s Day phase!)
    sunGroup = new THREE.Group();
    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe49e })
    );
    sunGroup.add(sunOrb);
    const sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255,205,115,1)'),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sunHalo.scale.set(16, 16, 1);
    sunGroup.add(sunHalo);
    roomGroup.add(sunGroup);

    // 3D Dim Moon (extremely low ghostly silver glow during 60s Night phase!)
    moonGroup = new THREE.Group();
    const moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.0, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x9aaec9 })
    );
    moonGroup.add(moonOrb);
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(140,170,220,1)'),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    moonHalo.scale.set(9.5, 9.5, 1);
    moonGroup.add(moonHalo);
    roomGroup.add(moonGroup);

    // High Overhead Starfield (visible at Night!)
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 18 + Math.random() * 48;
      starPos[i * 3] = Math.cos(a) * r;
      starPos[i * 3 + 1] = 20 + Math.random() * 24;
      starPos[i * 3 + 2] = Math.sin(a) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.28, transparent: true, opacity: 0.7 })
    );
    roomGroup.add(starField);

    // 60x60 Lush Mossy Forest Ground
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 30, D + 30),
      new THREE.MeshStandardMaterial({ map: createForestGroundTexture(), roughness: 0.95, metalness: 0.02 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    // Solid Timber Boundary Fence + Outer Dense Border Woods around 60x60 playable arena
    const halfW = W / 2, halfD = D / 2;
    addRoomBox(W + 2, 2.4, 0.8, 0, 1.2, -halfD - 0.4, 0x3b2618);
    addRoomBox(W + 2, 2.4, 0.8, 0, 1.2, halfD + 0.4, 0x3b2618);
    addRoomBox(0.8, 2.4, D, -halfW - 0.4, 1.2, 0, 0x3b2618);
    addRoomBox(0.8, 2.4, D, halfW + 0.4, 1.2, 0, 0x3b2618);

    // Shared tree materials for ultra-fast mobile/iOS WebGL performance!
    const treeMats = {
      bark: new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.92 }),
      pines: [0x15361d, 0x1a4224, 0x1f4f2b].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })),
      oak: new THREE.MeshStandardMaterial({ color: 0x1c3d21, roughness: 0.9 }),
    };

    // Decorative giant outer-ring pines outside the fence so it feels like an endless deep forest!
    for (let i = -28; i <= 28; i += 7) {
      buildForestTree(i, -halfD - 4.2, 1.6, 12.5 + (Math.abs(i) % 4), 'pine', treeMats);
      buildForestTree(i, halfD + 4.2, 1.6, 12.0 + (Math.abs(i) % 3), 'pine', treeMats);
      buildForestTree(-halfW - 4.2, i, 1.6, 13.0 + (Math.abs(i) % 3), 'pine', treeMats);
      buildForestTree(halfW + 4.2, i, 1.6, 12.2 + (Math.abs(i) % 4), 'pine', treeMats);
    }

    // Center Stone Campfire Ring (Police spawn & holding circle!)
    const clearing = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 32),
      new THREE.MeshStandardMaterial({ color: 0x352c22, roughness: 0.95 })
    );
    clearing.rotation.x = -Math.PI / 2;
    clearing.position.y = 0.02;
    clearing.receiveShadow = true;
    roomGroup.add(clearing);

    policeZoneRing = new THREE.Mesh(
      new THREE.RingGeometry(3.0, 3.35, 36),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    policeZoneRing.rotation.x = -Math.PI / 2;
    policeZoneRing.position.set(0, 0.05, 0);
    roomGroup.add(policeZoneRing);

    /* === 1) ONE BIG SCRAPPED VEHICLE (Abandoned Military Truck / Bus Wreck!) === */
    buildScrappedVehicle(-12.5, -11.5, rustTex);

    /* === 2) 28 BIG, LONG TOWERING TREES (Thick trunks block flashlight!) === */
    const treeSpecs = [
      [-23, -22, 1.8, 13.5, 'pine'], [-16, -24, 1.6, 12.0, 'oak'],  [-6, -23, 1.7, 13.0, 'pine'],
      [6, -23, 1.8, 14.0, 'pine'],   [15, -22, 1.7, 12.5, 'oak'],   [23, -22, 1.9, 14.0, 'pine'],
      [-24, -12, 1.7, 12.5, 'pine'], [-22, -2, 1.8, 13.0, 'oak'],   [-23, 9, 1.6, 11.8, 'pine'],
      [-23, 21, 1.9, 13.8, 'pine'],  [-13, 23, 1.7, 12.5, 'oak'],   [-3, 22, 1.6, 12.0, 'pine'],
      [7, 23, 1.8, 13.5, 'pine'],    [23, 21, 1.7, 12.8, 'oak'],    [24, 8, 1.8, 13.5, 'pine'],
      [23, -4, 1.7, 12.5, 'pine'],   [22, -14, 1.8, 13.2, 'oak'],
      // Interior dense grove trees (perfect sightline breakers!)
      [-11, -1, 1.6, 12.5, 'pine'],  [-14, 11, 1.8, 13.0, 'oak'],   [-4, 12, 1.6, 12.2, 'pine'],
      [10, -11, 1.8, 13.8, 'pine'],  [14, -1, 1.7, 12.5, 'oak'],    [8, 9, 1.6, 12.0, 'pine'],
      [-1, -13, 1.7, 13.2, 'pine'],  [17, -18, 1.6, 11.8, 'pine'],  [-18, 16, 1.7, 12.4, 'pine'],
      [4, -17, 1.5, 11.5, 'oak'],    [16, 5, 1.7, 12.8, 'pine'],
    ];
    treeSpecs.forEach(([tx, tz, tw, th, style]) => {
      buildForestTree(tx, tz, tw, th, style, treeMats);
      hidingSpots.push({ x: tx + (tx > 0 ? 1.8 : -1.8), z: tz, radius: 1.35, needsCrouch: false });
    });

    /* === 3) ABANDONED RANGER CABIN / WOODEN SHACK (SE Woods — Walk-in!) === */
    const cabX = 16.5, cabZ = 16.5;
    addRoomBox(6.2, 0.3, 5.4, cabX, 3.65, cabZ, 0x3b2618);              // Cabin roof
    addRoomBox(6.0, 3.5, 0.35, cabX, 1.75, cabZ - 2.55, 0x4d321f);      // Back wall
    addRoomBox(0.35, 3.5, 5.2, cabX - 2.85, 1.75, cabZ, 0x4d321f);      // West wall
    addRoomBox(0.35, 3.5, 5.2, cabX + 2.85, 1.75, cabZ, 0x4d321f);      // East wall
    addRoomBox(1.9, 3.5, 0.35, cabX - 2.0, 1.75, cabZ + 2.55, 0x4d321f);// Front left of doorway
    addRoomBox(1.9, 3.5, 0.35, cabX + 2.0, 1.75, cabZ + 2.55, 0x4d321f);// Front right of doorway
    hidingSpots.push({ x: cabX, z: cabZ, radius: 1.7, needsCrouch: false });
    hidingSpots.push({ x: cabX + 4.4, z: cabZ, radius: 1.4, needsCrouch: false });

    /* === 4) TALL MOSSY BOULDERS & ROCK OUTCROPS (2.2m–3.4m tall!) === */
    const rocks = [
      [-6.5, 18.5, 3.8, 2.8, 3.0], [18.5, -8.5, 4.0, 3.2, 3.4], [-20.5, 4.5, 3.4, 2.6, 3.6],
      [2.5, -24.0, 4.4, 2.9, 2.8], [12.0, 23.5, 3.8, 2.7, 3.2], [-8.0, -21.0, 3.6, 2.5, 3.2],
      [23.5, 13.0, 3.4, 3.0, 3.4], [-17.0, -4.5, 3.2, 2.4, 2.8],
    ];
    rocks.forEach(([rx, rz, rw, rh, rd]) => {
      addRoomBox(rw, rh, rd, rx, rh / 2, rz, 0x47525e, { roughness: 0.94 });
      hidingSpots.push({ x: rx, z: rz + (rz > 0 ? 2.4 : -2.4), radius: 1.4, needsCrouch: false });
    });

    /* === 5) FALLEN GIANT LOGS & STACKED FIREWOOD PILES (2.0m–2.3m tall!) === */
    const logs = [
      [11.0, -17.5, 6.2, 2.0, 1.7], [-17.5, 14.5, 1.8, 2.1, 6.0],
      [1.5, 15.5, 5.8, 2.0, 1.6],   [-6.0, -5.5, 5.2, 1.9, 1.5],
      [19.5, 2.5, 1.7, 2.2, 5.4],
    ];
    logs.forEach(([lx, lz, lw, lh, ld]) => {
      addRoomBox(lw, lh, ld, lx, lh / 2, lz, 0x523521, { roughness: 0.92 });
      hidingSpots.push({ x: lx + (lw < ld ? 1.8 : 0), z: lz + (lw >= ld ? 1.8 : 0), radius: 1.35, needsCrouch: false });
    });

    // Abandoned supply crates near the scrapped vehicle & ranger cabin
    addRoomBox(2.2, 2.2, 2.2, -5.5, 1.1, -13.5, 0xffffff, { map: crateTex });
    addRoomBox(2.2, 2.2, 2.2, 11.2, 1.1, 15.0, 0xffffff, { map: crateTex });

    /* === 6) DENSE TALL BUSH HEDGES (2.0m tall solid thickets) + LUSH GRASS TUFTS === */
    const hedges = [
      [-9.5, 6.5, 4.2, 2.1, 1.8],  [6.5, -5.5, 4.4, 2.1, 1.8],
      [-19.5, -18.0, 4.0, 2.2, 2.0], [20.5, -20.5, 4.2, 2.2, 2.0],
      [-2.5, 24.0, 5.2, 2.2, 2.0], [14.5, 9.5, 3.8, 2.0, 1.9],
      [-12.0, 19.5, 4.2, 2.1, 1.8], [5.5, 3.5, 3.6, 2.0, 1.8],
      [-23.5, -6.5, 2.0, 2.1, 4.2], [24.0, -10.5, 2.0, 2.1, 4.2],
    ];
    hedges.forEach(([bx, bz, bw, bh, bd]) => {
      addRoomBox(bw, bh, bd, bx, bh / 2, bz, 0x1a4021, { roughness: 0.96 });
      hidingSpots.push({ x: bx, z: bz + 1.9, radius: 1.35, needsCrouch: false });
    });

    // Adaptive lush 3D Grass Tufts & Wild Ferns across the 60x60 forest floor!
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x26542b, roughness: 0.9, side: THREE.DoubleSide });
    const grassGeo = new THREE.ConeGeometry(0.42, 0.85, 5);
    for (let i = 0; i < DEVICE.grassCount; i++) {
      const gx = ((i * 37.3) % 54) - 27;
      const gz = ((i * 53.7) % 54) - 27;
      if (Math.hypot(gx, gz) < 4.5) continue;
      const tuft = new THREE.Mesh(grassGeo, grassMat);
      tuft.position.set(gx, 0.42, gz);
      tuft.scale.set(0.8 + (i % 4) * 0.25, 0.7 + (i % 3) * 0.35, 0.8 + (i % 4) * 0.25);
      tuft.rotation.y = i * 1.1;
      roomGroup.add(tuft);
    }

    // Real-Life Optics Raycasted Volumetric Beams
    const outerOpt = createOpticsFanMesh(OPTICS_RAYS_OUTER, 0.22);
    opticsOuterMesh = outerOpt.mesh;
    opticsOuterMat = outerOpt.mat;

    const innerOpt = createOpticsFanMesh(OPTICS_RAYS_INNER, 0.44);
    opticsInnerMesh = innerOpt.mesh;
    opticsInnerMat = innerOpt.mat;

    // Adaptive Glowing Forest Fireflies!
    roomDust = createFloatingParticles(DEVICE.dustCount, W - 4, 7.5, D - 4, 0xd9f99d);
    roomGroup.add(roomDust);
  }

  function applyGraphicsSettings() {
    if (!renderer) return;
    const rawDpr = window.devicePixelRatio || 1;
    // Adaptive DPR scaling for Small Mobile, Modern Mobile/Tablet, and Big Desktop displays!
    let maxDpr = 1.5;
    if (settings.graphics === 'low') {
      maxDpr = DEVICE.tier === 'small' ? 0.85 : 1.0;
    } else if (settings.graphics === 'medium') {
      maxDpr = DEVICE.tier === 'small' ? 1.15 : DEVICE.tier === 'mobile' ? 1.4 : 1.6;
    } else {
      maxDpr = DEVICE.tier === 'small' ? 1.35 : DEVICE.tier === 'mobile' ? 1.7 : 2.0;
    }
    renderer.setPixelRatio(Math.min(rawDpr, maxDpr));
    renderer.shadowMap.enabled = settings.graphics !== 'low';
    if (lobbyDust) lobbyDust.visible = settings.graphics !== 'low';
    if (roomDust) roomDust.visible = settings.graphics === 'high' || (DEVICE.tier !== 'small' && settings.graphics === 'medium');
    if (dom.deviceTierBadge) dom.deviceTierBadge.textContent = DEVICE.label;
  }

  /* =========================================================
     Player Entity (In-Game)
     ========================================================= */
  class PlayerEntity {
    constructor({ id, name, cosmetics, isHuman, isRemote = false, isBot = false, isPolice, spawnPos }) {
      this.id = id;
      this.name = name;
      this.cosmetics = cosmetics;
      this.isHuman = isHuman;   // true ONLY for the local player on this device
      this.isRemote = isRemote; // true for real online friends on other phones/PCs
      this.isBot = isBot;       // true for AI bots
      this.isPolice = isPolice;

      this.pos = new THREE.Vector3(spawnPos.x, spawnPos.y, spawnPos.z);
      this.netPos = new THREE.Vector3(spawnPos.x, spawnPos.y, spawnPos.z);
      this.netYaw = 0;
      this.netMoving = false;
      this.vel = new THREE.Vector3(0, 0, 0);
      this.yaw = 0;
      this.onGround = true;
      this.crouching = false;
      this.caught = false;
      this.isHidden = false;
      this.hasTorch = isPolice;
      this.torchOn = isPolice;

      this.walkPhase = Math.random() * Math.PI * 2;
      this.animSeed = Math.random() * Math.PI * 2;
      this.lastStepSign = 1;
      this.squash = 1.0;
      this.crouchBlend = 0.0; // Smooth 0..1 transition into proper knee-bent stealth crouch!
      this.catchCooldown = 0;
      this.flashLock = 0; // 0..FLASH_LOCK_TIME when hit by Police inner main flash!

      this.aiTarget = null;
      this.aiTimer = 0;
      this.aiHidingSpot = null;
      this.aiPanicTimer = 0;
      this.aiStuckTimer = 0;
      this.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
      this.prevPos = new THREE.Vector3(spawnPos.x, spawnPos.y, spawnPos.z);

      this.rig = buildStumbleRig(cosmetics, isPolice, isPolice);
      this.root = this.rig.root;
      this.nameSprite = createNameSprite(name, isPolice);
      this.nameSprite.position.set(0, isPolice ? 2.25 : 2.05, 0);
      this.root.add(this.nameSprite);

      this.root.position.copy(this.pos);
      roomGroup.add(this.root);
      if (this.hasTorch) this.setTorch(true, true);
    }

    setTorch(on, silent = false) {
      if (!this.hasTorch) return;
      this.torchOn = !!on;
      const show = this.torchOn && !this.caught;
      if (this.rig.outerBeamMesh) this.rig.outerBeamMesh.visible = show;
      if (this.rig.innerBeamMesh) this.rig.innerBeamMesh.visible = show;
      if (this.rig.spillLight) this.rig.spillLight.visible = show;
      if (this.rig.spotLight) this.rig.spotLight.visible = show;
      if (this.rig.torchLensMat) this.rig.torchLensMat.color.setHex(this.torchOn ? 0xfff8c5 : 0x334155);
      if (!silent && this.isHuman) {
        sfx.playTorchClick(this.torchOn);
        haptic(14);
        syncTorchUI();
      }
    }

    currentHeight() {
      return this.crouching ? CONFIG.CROUCH_HEIGHT : CONFIG.PLAYER_HEIGHT;
    }

    jump() {
      if (this.caught || !this.onGround) return;
      this.crouching = false;
      this.vel.y = CONFIG.JUMP_FORCE;
      this.onGround = false;
      this.squash = 1.28;
      if (this.isHuman) {
        sfx.playJump();
        haptic(10);
        syncSpecialUI();
      }
    }

    setCaught() {
      this.caught = true;
      if (this.hasTorch) this.setTorch(false, true);
      this.root.visible = false;
    }

    dispose() {
      roomGroup.remove(this.root);
    }
  }

  /* =========================================================
     Physics, Collisions & Sightlines
     ========================================================= */
  function resolveHorizontalCollisions(entity, nextX, nextZ) {
    const r = CONFIG.PLAYER_RADIUS;
    const halfW = CONFIG.ROOM_W / 2 - r - 0.1;
    const halfD = CONFIG.ROOM_D / 2 - r - 0.1;
    let x = Math.max(-halfW, Math.min(halfW, nextX));
    let z = Math.max(-halfD, Math.min(halfD, nextZ));

    const footY = entity.pos.y + 0.08;
    const headY = entity.pos.y + entity.currentHeight();

    for (const box of colliders) {
      if (headY <= box.minY || footY >= box.maxY) continue;
      const cx = Math.max(box.minX, Math.min(x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        const d = Math.sqrt(d2);
        if (d > 0.0001) {
          x += (dx / d) * (r - d);
          z += (dz / d) * (r - d);
        } else {
          const penL = Math.abs(x - box.minX), penR = Math.abs(box.maxX - x);
          const penT = Math.abs(z - box.minZ), penB = Math.abs(box.maxZ - z);
          const m = Math.min(penL, penR, penT, penB);
          if (m === penL) x = box.minX - r;
          else if (m === penR) x = box.maxX + r;
          else if (m === penT) z = box.minZ - r;
          else z = box.maxZ + r;
        }
      }
    }
    return { x, z };
  }

  function resolveVerticalPhysics(entity, dt) {
    const prevY = entity.pos.y;
    entity.vel.y -= CONFIG.GRAVITY * dt;
    let nextY = prevY + entity.vel.y * dt;

    const r = CONFIG.PLAYER_RADIUS * 0.82;
    const h = entity.currentHeight();
    let groundY = 0;

    for (const box of colliders) {
      if (entity.pos.x + r > box.minX && entity.pos.x - r < box.maxX &&
          entity.pos.z + r > box.minZ && entity.pos.z - r < box.maxZ) {
        if (entity.vel.y <= 0 && prevY >= box.maxY - 0.12 && nextY <= box.maxY) {
          if (box.maxY > groundY) groundY = box.maxY;
        }
        if (entity.vel.y > 0 && prevY + h <= box.minY + 0.08 && nextY + h >= box.minY) {
          nextY = box.minY - h;
          entity.vel.y = 0;
        }
      }
    }

    if (nextY <= groundY) {
      if (!entity.onGround && entity.vel.y < -4) {
        entity.squash = 0.78;
        if (entity.isHuman) sfx.playLand();
      }
      nextY = groundY;
      entity.vel.y = 0;
      entity.onGround = true;
    } else {
      entity.onGround = false;
    }
    entity.pos.y = nextY;
  }

  function canStandUp(entity) {
    const r = CONFIG.PLAYER_RADIUS * 0.8;
    const footY = entity.pos.y + 0.1;
    const standTop = entity.pos.y + CONFIG.PLAYER_HEIGHT;
    for (const box of colliders) {
      if (entity.pos.x + r > box.minX && entity.pos.x - r < box.maxX &&
          entity.pos.z + r > box.minZ && entity.pos.z - r < box.maxZ &&
          standTop > box.minY && footY < box.maxY) {
        return false;
      }
    }
    return true;
  }

  /* =========================================================
     Exact Real-Life Optics Ray-AABB Intersection (Zero Light Bleed!)
     ========================================================= */
  function raycastOptics2D(ox, oz, dirX, dirZ, maxDist, minCoverHeight = 0.85) {
    let bestT = maxDist;
    const invX = Math.abs(dirX) > 1e-6 ? 1 / dirX : 1e12;
    const invZ = Math.abs(dirZ) > 1e-6 ? 1 / dirZ : 1e12;

    for (const box of colliders) {
      if (!box.blocksLOS) continue;
      if (box.maxY < minCoverHeight || box.minY > 1.35) continue;

      const tx1 = (box.minX - ox) * invX;
      const tx2 = (box.maxX - ox) * invX;
      const tminX = Math.min(tx1, tx2);
      const tmaxX = Math.max(tx1, tx2);

      const tz1 = (box.minZ - oz) * invZ;
      const tz2 = (box.maxZ - oz) * invZ;
      const tminZ = Math.min(tz1, tz2);
      const tmaxZ = Math.max(tz1, tz2);

      const tEnter = Math.max(tminX, tminZ);
      const tExit = Math.min(tmaxX, tmaxZ);

      if (tExit >= 0 && tEnter <= tExit) {
        if (tEnter <= 0) return 0; // Ray origin is inside obstacle — block all light!
        if (tEnter < bestT) bestT = tEnter;
      }
    }
    return bestT;
  }

  function hasLineOfSight(ax, az, bx, bz, targetCrouching = false) {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return true;
    // Strict cover height: any waist/chest-tall or taller object blocks direct sight & flash!
    const minCover = targetCrouching ? 0.68 : 1.05;
    const hitDist = raycastOptics2D(ax, az, dx / dist, dz / dist, dist, minCover);
    return hitDist >= dist - 0.04;
  }

  function updateOpticsFanGeometry(mesh, rayCount, originX, originY, originZ, centerYaw, halfAngle, maxRange, rgb, edgeFeather = 1.0, farKeep = 0.0) {
    const pos = mesh.geometry.attributes.position.array;
    const col = mesh.geometry.attributes.color.array;
    const ringLen = rayCount + 1;
    const perLayer = 1 + ringLen * 2;
    const ys = [0.06, Math.max(0.72, originY)];
    const layerMult = [1.0, 0.65];

    const setV = (idx, x, y, z, intensity) => {
      const p = idx * 3;
      pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
      col[p] = rgb[0] * intensity;
      col[p + 1] = rgb[1] * intensity;
      col[p + 2] = rgb[2] * intensity;
    };

    for (let layer = 0; layer < 2; layer++) {
      const base = layer * perLayer;
      const y = ys[layer];
      const lm = layerMult[layer];
      setV(base, originX, y, originZ, 1.0 * lm);

      const midStart = base + 1;
      const farStart = base + 1 + ringLen;

      for (let i = 0; i <= rayCount; i++) {
        const frac = i / rayCount; // 0..1 across angle
        const normFromCenter = Math.abs(frac * 2 - 1); // 0 at center, 1 at outer edges
        // Soft angular feathering (smooth cosine falloff toward left/right edges!)
        const edgeFade = edgeFeather > 0 ? Math.pow(Math.max(0, Math.cos(normFromCenter * Math.PI * 0.5)), edgeFeather) : 1.0;

        const angle = centerYaw - halfAngle + frac * (halfAngle * 2);
        const dx = Math.sin(angle);
        const dz = Math.cos(angle);
        const hitDist = raycastOptics2D(originX, originZ, dx, dz, maxRange, 1.0);

        const midDist = hitDist * 0.48;
        const midRatio = midDist / maxRange;
        const farRatio = hitDist / maxRange;

        // Smooth radial brightness blend: bright near lens -> smooth fade to farKeep (0.0 for outer glow!)
        const midBright = Math.max(farKeep, 1 - midRatio * (1 - farKeep)) * 0.72 * edgeFade * lm;
        const farBright = Math.max(farKeep, (1 - farRatio) * 0.85 + farKeep) * edgeFade * lm;

        setV(midStart + i, originX + dx * midDist, y, originZ + dz * midDist, midBright);
        setV(farStart + i, originX + dx * hitDist, y, originZ + dz * hitDist, farBright);
      }
    }

    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.attributes.color.needsUpdate = true;
  }

  function updatePoliceOpticsBeams(anyLocked) {
    const police = game.police;
    if (!opticsOuterMesh || !opticsInnerMesh) return;
    if (!police || police.caught || !police.torchOn || app.mode !== 'playing') {
      opticsOuterMesh.visible = false;
      opticsInnerMesh.visible = false;
      return;
    }

    const sinY = Math.sin(police.yaw);
    const cosY = Math.cos(police.yaw);
    const forwardClear = raycastOptics2D(police.pos.x, police.pos.z, sinY, cosY, 0.52, 1.0);
    const lead = Math.max(0, forwardClear - 0.08);
    const ox = police.pos.x + sinY * lead;
    const oy = police.pos.y + (police.crouching ? 0.62 : 0.92);
    const oz = police.pos.z + cosY * lead;

    opticsOuterMesh.visible = true;
    opticsInnerMesh.visible = true;

    // 1) Outer Fading Spill Light: soft cool-blue blended smoothly to 0 at edges & far tip!
    updateOpticsFanGeometry(
      opticsOuterMesh,
      OPTICS_RAYS_OUTER,
      ox, oy, oz,
      police.yaw,
      CONFIG.OUTER_FLASH_HALF_ANGLE,
      CONFIG.OUTER_FLASH_RANGE,
      [0.45, 0.72, 1.0],
      1.35,
      0.0
    );

    // 2) Inner Precision Main Flash: brighter crisp warm-gold (turns vivid red on lock!)
    const mainRGB = anyLocked ? [1.0, 0.22, 0.22] : [1.0, 0.96, 0.68];
    updateOpticsFanGeometry(
      opticsInnerMesh,
      OPTICS_RAYS_INNER,
      ox, oy, oz,
      police.yaw,
      CONFIG.MAIN_FLASH_HALF_ANGLE,
      CONFIG.MAIN_FLASH_RANGE,
      mainRGB,
      0.45,
      0.22
    );

    if (police.rig && police.rig.spotLight) {
      police.rig.spotLight.color.setHex(anyLocked ? 0xff6b6b : 0xfff9d6);
    }
  }

  function checkPlayerInHidingSpot(entity) {
    for (const spot of hidingSpots) {
      const dx = entity.pos.x - spot.x;
      const dz = entity.pos.z - spot.z;
      if (dx * dx + dz * dz <= spot.radius * spot.radius) {
        if (!spot.needsCrouch || entity.crouching) return spot;
      }
    }
    return null;
  }

  /* =========================================================
     App State, Staging Room & Fair Multi-Police Election
     ========================================================= */
  const app = {
    mode: 'home', // 'home' | 'staging' | 'playing' | 'ended'
    drawerOpen: false,
    wardrobeCat: 'skins',
    shopCat: 'all',
    selectedMap: 'mansion',
    createRoomMap: 'mansion',
    currentRoom: { type: 'public', map: 'mansion', code: 'NS-409', password: '', host: 'Player', isHost: true, maxPlayers: 10, rounds: 3, fillBots: true },
  };

  const staging = {
    countdown: CONFIG.LOBBY_COUNTDOWN,
    lastWholeSec: CONFIG.LOBBY_COUNTDOWN,
    settled: false,
    preferredRole: 'random',
    policePriority: new Map(),
    members: [],
    joinProgress: 1,
  };

  const game = {
    phase: 'hide_light',
    phaseTimer: CONFIG.HIDE_LIGHT_DURATION,
    round: 1,
    totalRounds: 3,
    players: [],
    human: null,
    police: null,
    spectateIdx: 0,
    cameraYaw: 0,
    cameraPitch: 0.48,
    camArmDist: 8.4,
    lightFactor: 1,
    elapsedMatch: 0,
    caughtCount: 0,
    totalHiders: 9,
    pointerLocked: false,
    heartbeatTimer: 0,
    flashPingTimer: 0,
    // Role-Isolated Chat State ('hiders' vs 'police_found')
    chatOpen: false,
    chatChannels: { hiders: [], police_found: [] },
    aiChatTimer: 6,
  };

  /* =========================================================
     Home UI, Wardrobe & Shop Logic
     ========================================================= */
  function syncHomeUI() {
    dom.homePlayerName.textContent = profile.name;
    if (document.activeElement !== dom.profileNameInput && lkbd.targetInput !== dom.profileNameInput) {
      dom.profileNameInput.value = profile.name;
    }
    const lvl = 1 + Math.floor((profile.wins * 2 + profile.games) / 3);
    dom.homeLevel.textContent = `LV ${lvl}`;
    dom.homeWinsTxt.textContent = `${profile.wins} Wins`;
    dom.homeCoins.textContent = String(profile.coins);
    dom.homeGems.textContent = String(profile.gems);
    dom.shopCoins.textContent = String(profile.coins);
    dom.shopGems.textContent = String(profile.gems);

    const skinObj = COSMETICS.skins.find((s) => s.id === profile.equipped.skin) || COSMETICS.skins[0];
    dom.profileAvatar.style.background = `radial-gradient(circle at 35% 30%, #ffffff55, ${skinObj.css})`;

    const today = new Date().toISOString().slice(0, 10);
    const dailyAvail = profile.dailyClaimedDate !== today;
    dom.rewardBadge.classList.toggle('hidden', !dailyAvail);
    dom.btnClaimDaily.disabled = !dailyAvail;
    dom.btnClaimDaily.textContent = dailyAvail ? 'CLAIM' : 'CLAIMED ✓';
    dom.dailyStatusTxt.textContent = dailyAvail ? 'Claim +200 Coins & +10 Gems!' : 'Come back tomorrow for more!';

    dom.careerStatsGrid.innerHTML = `
      <div class="stat-tile"><small>Victories</small><strong>${profile.wins}</strong></div>
      <div class="stat-tile"><small>Matches</small><strong>${profile.games}</strong></div>
      <div class="stat-tile"><small>Hiders Caught</small><strong>${profile.caughtTotal}</strong></div>
      <div class="stat-tile"><small>Items Owned</small><strong>${countOwnedItems()}</strong></div>
    `;
  }

  function countOwnedItems() {
    return Object.values(profile.unlocked).reduce((sum, arr) => sum + arr.length, 0);
  }

  function isItemOwned(cat, id) {
    return (profile.unlocked[cat] || []).includes(id);
  }

  function equipKeyForCat(cat) {
    return { skins: 'skin', outfits: 'outfit', hats: 'hat', faces: 'face', backs: 'back' }[cat];
  }

  function renderWardrobe() {
    const cat = app.wardrobeCat;
    const eqKey = equipKeyForCat(cat);
    const items = COSMETICS[cat];

    dom.wardrobeGrid.innerHTML = '';
    items.forEach((item) => {
      const owned = isItemOwned(cat, item.id);
      const equipped = profile.equipped[eqKey] === item.id;
      const card = document.createElement('div');
      card.className = `item-card ${equipped ? 'equipped' : ''} ${!owned ? 'locked' : ''}`;

      const visual = cat === 'skins'
        ? `<div class="item-swatch" style="background:${item.css};"></div>`
        : `<div class="item-swatch">${item.icon || '✨'}</div>`;

      const actionHtml = equipped
        ? `<div class="item-action">EQUIPPED ✓</div>`
        : owned
        ? `<div class="item-action">EQUIP</div>`
        : `<div class="item-action ${item.cur === 'gems' ? 'price-gems' : 'price-coins'}">🔒 ${item.cur === 'gems' ? '💎' : '🪙'} ${item.price}</div>`;

      card.innerHTML = `
        <div class="rarity-bar rarity-${item.rarity}"></div>
        ${visual}
        <div class="item-name">${item.name}</div>
        <div class="item-meta">${item.rarity}</div>
        ${actionHtml}
      `;

      card.addEventListener('click', () => {
        if (owned) {
          profile.equipped[eqKey] = item.id;
          saveProfile();
          sfx.playClick();
          syncHomeUI();
          rebuildStandingLobbyCharacter(true);
          renderWardrobe();
        } else {
          // Direct buy right from wardrobe if affordable, or open shop!
          purchaseItem(cat, item);
          renderWardrobe();
        }
      });

      dom.wardrobeGrid.appendChild(card);
    });
  }

  function renderShop() {
    const cats = app.shopCat === 'all' ? Object.keys(COSMETICS) : [app.shopCat];
    const entries = [];
    cats.forEach((cat) => {
      COSMETICS[cat].forEach((item) => {
        if (item.price > 0) entries.push({ cat, item });
      });
    });

    dom.shopGrid.innerHTML = '';
    entries.forEach(({ cat, item }) => {
      const owned = isItemOwned(cat, item.id);
      const eqKey = equipKeyForCat(cat);
      const equipped = profile.equipped[eqKey] === item.id;

      const card = document.createElement('div');
      card.className = `item-card ${equipped ? 'equipped' : ''}`;

      const visual = cat === 'skins'
        ? `<div class="item-swatch" style="background:${item.css};"></div>`
        : `<div class="item-swatch">${item.icon || '✨'}</div>`;

      const actionHtml = owned
        ? `<div class="item-action">${equipped ? 'EQUIPPED ✓' : 'OWNED • EQUIP'}</div>`
        : `<div class="item-action ${item.cur === 'gems' ? 'price-gems' : 'price-coins'}">${item.cur === 'gems' ? '💎' : '🪙'} ${item.price}</div>`;

      card.innerHTML = `
        <div class="rarity-bar rarity-${item.rarity}"></div>
        ${visual}
        <div class="item-name">${item.name}</div>
        <div class="item-meta">${item.rarity} • ${cat.slice(0, -1)}</div>
        ${actionHtml}
      `;

      card.addEventListener('click', () => {
        if (owned) {
          profile.equipped[eqKey] = item.id;
          saveProfile();
          sfx.playClick();
          rebuildStandingLobbyCharacter(true);
          syncHomeUI();
          renderShop();
        } else {
          purchaseItem(cat, item);
          renderShop();
        }
      });

      dom.shopGrid.appendChild(card);
    });
  }

  function purchaseItem(cat, item) {
    const isGems = item.cur === 'gems';
    const balance = isGems ? profile.gems : profile.coins;
    if (balance < item.price) {
      showGlobalToast(`Not enough ${isGems ? 'Gems 💎' : 'Coins 🪙'}! Play matches or claim free gifts!`);
      return false;
    }
    if (isGems) profile.gems -= item.price;
    else profile.coins -= item.price;

    if (!profile.unlocked[cat].includes(item.id)) profile.unlocked[cat].push(item.id);
    profile.equipped[equipKeyForCat(cat)] = item.id;
    saveProfile();
    sfx.playBuy();
    syncHomeUI();
    rebuildStandingLobbyCharacter(true);
    showGlobalToast(`🎉 Unlocked & Equipped ${item.name}!`);
    return true;
  }

  function closeAllDrawers() {
    dom.drawerCustomize.classList.add('hidden');
    dom.drawerShop.classList.add('hidden');
    app.drawerOpen = false;
  }

  function openDrawer(drawerEl) {
    closeAllDrawers();
    drawerEl.classList.remove('hidden');
    app.drawerOpen = true;
    sfx.playClick();
  }

  /* =========================================================
     Settings & Interactive HUD Button Layout Editor
     ========================================================= */
  function syncSettingsUI() {
    dom.setSens.value = String(settings.sensitivity);
    dom.setSensVal.textContent = `${Number(settings.sensitivity).toFixed(1)}×`;
    dom.setInvertY.checked = !!settings.invertY;
    dom.setJoySize.value = String(settings.joystickSize);
    dom.setJoyVal.textContent = `${settings.joystickSize}%`;
    dom.setBtnScale.value = String(settings.buttonScale);
    dom.setBtnVal.textContent = `${settings.buttonScale}%`;
    dom.setSound.checked = !!settings.sound;
    if (dom.setServerUrl) dom.setServerUrl.value = settings.serverUrl || '';

    dom.gfxQualityRow.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.gfx === settings.graphics);
    });
  }

  function applyHUDLayoutToControls() {
    const lay = settings.hudLayout;
    const { w, h } = getStageSize();
    const minDim = Math.min(w, h);
    // Automatically scale controls gracefully on compact phones (e.g. iPhone SE / landscape)
    const screenFactor = minDim < 420 ? 0.86 : minDim < 560 ? 0.94 : 1.0;
    const joyScale = (settings.joystickSize / 100) * screenFactor;
    const btnScale = (settings.buttonScale / 100) * screenFactor;

    const clampX = (v) => Math.max(10, Math.min(90, v));
    const clampY = (v) => Math.max(20, Math.min(88, v));

    dom.joystickZone.style.left = `${clampX(lay.joystick.x)}%`;
    dom.joystickZone.style.top = `${clampY(lay.joystick.y)}%`;
    dom.joystickBase.style.width = `${Math.round(120 * joyScale)}px`;
    dom.joystickBase.style.height = `${Math.round(120 * joyScale)}px`;
    dom.joystickKnob.style.width = `${Math.round(50 * joyScale)}px`;
    dom.joystickKnob.style.height = `${Math.round(50 * joyScale)}px`;

    const applyBtn = (el, coords) => {
      el.style.left = `${clampX(coords.x)}%`;
      el.style.top = `${clampY(coords.y)}%`;
      el.style.width = `${Math.round(76 * btnScale)}px`;
      el.style.height = `${Math.round(76 * btnScale)}px`;
    };
    applyBtn(dom.btnTorch, lay.torch);
    applyBtn(dom.btnSpecial, lay.special);
    applyBtn(dom.btnJump, lay.jump);
  }

  let tempHudLayout = null;
  function openHudEditor() {
    tempHudLayout = JSON.parse(JSON.stringify(settings.hudLayout));
    dom.modalSettings.classList.add('hidden');
    dom.hudEditor.classList.remove('hidden');
    syncHudEditorProxies();
  }

  function syncHudEditorProxies() {
    const joyScale = settings.joystickSize / 100;
    const btnScale = settings.buttonScale / 100;
    dom.hudEditor.querySelectorAll('.drag-proxy').forEach((el) => {
      const key = el.dataset.hudItem;
      const pos = tempHudLayout[key];
      el.style.left = `${pos.x}%`;
      el.style.top = `${pos.y}%`;
      const jb = el.querySelector('.joystick-base');
      if (jb) {
        jb.style.width = `${Math.round(120 * joyScale)}px`;
        jb.style.height = `${Math.round(120 * joyScale)}px`;
      }
      const ab = el.querySelector('.act-btn');
      if (ab) {
        ab.style.width = `${Math.round(76 * btnScale)}px`;
        ab.style.height = `${Math.round(76 * btnScale)}px`;
      }
    });
  }

  function initHudEditorDragging() {
    let activeProxy = null;
    const moveTo = (cx, cy) => {
      if (!activeProxy || !tempHudLayout) return;
      const key = activeProxy.dataset.hudItem;
      const pt = toStageCoords(cx, cy);
      const { w, h } = getStageSize();
      const xPct = Math.max(8, Math.min(92, (pt.x / Math.max(1, w)) * 100));
      const yPct = Math.max(16, Math.min(92, (pt.y / Math.max(1, h)) * 100));
      tempHudLayout[key] = { x: Math.round(xPct), y: Math.round(yPct) };
      activeProxy.style.left = `${tempHudLayout[key].x}%`;
      activeProxy.style.top = `${tempHudLayout[key].y}%`;
    };

    dom.hudEditor.querySelectorAll('.drag-proxy').forEach((proxy) => {
      proxy.addEventListener('mousedown', (e) => { activeProxy = proxy; e.preventDefault(); });
      proxy.addEventListener('touchstart', () => { activeProxy = proxy; }, { passive: true });
    });

    window.addEventListener('mousemove', (e) => { if (activeProxy) moveTo(e.clientX, e.clientY); });
    window.addEventListener('mouseup', () => { activeProxy = null; });
    window.addEventListener('touchmove', (e) => {
      if (activeProxy && e.touches[0]) moveTo(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchend', () => { activeProxy = null; }, { passive: true });
  }

  /* =========================================================
     Staging Room (Manual / Host Start Authority) & Multi-Police Election
     ========================================================= */
  function enterStagingRoom(roomConfig) {
    closeAllDrawers();
    dom.modalParty.classList.add('hidden');
    dom.resultScreen.classList.add('hidden');
    dom.homeScreen.classList.add('hidden');
    dom.stagingScreen.classList.remove('hidden');

    app.mode = 'staging';
    app.currentRoom = Object.assign({ map: app.selectedMap || 'mansion', rounds: CONFIG.TOTAL_ROUNDS, isHost: true, host: profile.name }, roomConfig);
    loadEnvironment(app.currentRoom.map);
    lobbyGroup.visible = false;
    roomGroup.visible = true;

    const isHost = !!app.currentRoom.isHost;
    const mapInfo = MAPS[app.currentRoom.map] || MAPS.mansion;
    dom.stagingRoomBadge.textContent = app.currentRoom.type === 'private' ? `🔒 PRIVATE • ${mapInfo.name.toUpperCase()}` : `🌐 PUBLIC • ${mapInfo.name.toUpperCase()}`;
    dom.stagingHostBadge.textContent = isHost ? '👑 YOU ARE HOST' : `👑 HOST: ${app.currentRoom.host || 'Friend'}`;
    dom.stagingTitle.textContent = `ROOM #${app.currentRoom.code}`;
    dom.stagingPassInfo.textContent =
      app.currentRoom.type === 'private'
        ? `Code: ${app.currentRoom.code} • Pass: ${app.currentRoom.password || '(None)'} • ${isHost ? 'You control when to start!' : 'Only the Host can start the match'}`
        : 'Choose environment, settings & role, then click START MATCH whenever ready!';

    // Staging settings authority
    dom.stMaxPlayers.value = String(app.currentRoom.maxPlayers || 10);
    dom.stMaxVal.textContent = dom.stMaxPlayers.value;
    dom.stRounds.value = String(app.currentRoom.rounds || 3);
    dom.stRoundsVal.textContent = dom.stRounds.value;
    dom.stMaxPlayers.disabled = !isHost;
    dom.stRounds.disabled = !isHost;

    dom.stagingMapRow.querySelectorAll('[data-st-map]').forEach((b) => {
      b.classList.toggle('active', b.dataset.stMap === app.currentRoom.map);
      b.disabled = !isHost;
    });

    // Start button authority
    if (isHost) {
      dom.btnStartNow.disabled = false;
      dom.btnStartNow.classList.remove('waiting-host');
      dom.btnStartLabel.textContent = 'START MATCH';
      dom.btnStartIco.textContent = '▶';
      dom.lobbyTimerLabel.textContent = 'SETTLING';
    } else {
      dom.btnStartNow.disabled = true;
      dom.btnStartNow.classList.add('waiting-host');
      dom.btnStartLabel.textContent = `WAITING FOR ${app.currentRoom.host || 'HOST'}...`;
      dom.btnStartIco.textContent = '⏳';
      dom.lobbyTimerLabel.textContent = 'HOST STARTS';
    }

    staging.countdown = CONFIG.LOBBY_COUNTDOWN;
    staging.lastWholeSec = CONFIG.LOBBY_COUNTDOWN;
    staging.settled = false;
    staging.joinProgress = 1;
    buildStagingMembers();
    renderStagingRoster();
    updateStagingTimerUI();
  }

  function buildStagingMembers() {
    const count = app.currentRoom.maxPlayers || 10;
    const shuffled = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
    const list = [
      {
        id: 'human',
        name: profile.name,
        isHuman: true,
        isRoomHost: !!app.currentRoom.isHost,
        cosmetics: profile.equipped,
        rolePref: staging.preferredRole,
      },
    ];
    for (let i = 1; i < count; i++) {
      const roll = Math.random();
      const pref = roll < 0.25 ? 'police' : roll < 0.62 ? 'hider' : 'random';
      const isBotHost = !app.currentRoom.isHost && i === 1;
      const bName = isBotHost ? (app.currentRoom.host || 'Host') : shuffled[(i - 1) % shuffled.length];
      list.push({
        id: `bot_${bName}_${i}`,
        name: bName,
        isHuman: false,
        isRoomHost: isBotHost,
        cosmetics: randomBotCosmetics(i),
        rolePref: pref,
      });
    }
    staging.members = list;
  }

  function renderStagingRoster() {
    const maxP = app.currentRoom.maxPlayers || 10;
    const joined = staging.members.slice(0, staging.joinProgress);
    const policeRequesters = joined.filter((m) => m.rolePref === 'police');
    const myPrio = staging.policePriority.get('human') || 0;

    dom.rosterCount.textContent =
      staging.joinProgress < maxP
        ? `${staging.joinProgress} / ${maxP} Joining...`
        : `${maxP} / ${maxP} Ready`;

    if (policeRequesters.length >= 2) {
      dom.lotteryInfo.innerHTML =
        `⚖️ <strong>${policeRequesters.length} players</strong> picked Police — <strong>Weighted Fair Lottery</strong> selects 1` +
        (myPrio > 0 ? ` (Your boost: +${myPrio})` : '');
    } else if (policeRequesters.length === 1) {
      dom.lotteryInfo.innerHTML = `👮 <strong>${policeRequesters[0].name}</strong> is sole Police pick`;
    } else {
      dom.lotteryInfo.innerHTML = `🎲 0 Police picks — 1 Police will be drawn from <strong>Random</strong>`;
    }

    let html = '';
    for (let i = 0; i < maxP; i++) {
      if (i < staging.joinProgress && staging.members[i]) {
        const m = staging.members[i];
        const skinObj = COSMETICS.skins.find((s) => s.id === m.cosmetics.skin) || COSMETICS.skins[0];
        const roleTag = m.rolePref === 'police' ? '👮 Police' : m.rolePref === 'hider' ? '🥷 Hider' : '🎲 Rand';
        const crown = m.isRoomHost ? '👑 ' : '';
        html += `
          <div class="roster-slot ${m.isHuman ? 'you' : ''}">
            <div class="slot-left">
              <span class="bean-dot" style="background:${skinObj.css}"></span>
              <span class="slot-name">${crown}${m.name}${m.isHuman ? ' (You)' : ''}</span>
            </div>
            <span class="slot-role ${m.rolePref === 'police' ? 'police' : ''}">${roleTag}</span>
          </div>`;
      } else {
        html += `
          <div class="roster-slot waiting">
            <div class="slot-left"><span class="bean-dot" style="background:#334155"></span><span class="slot-name">Waiting...</span></div>
            <span class="slot-role">...</span>
          </div>`;
      }
    }
    dom.rosterList.innerHTML = html;
  }

  function updateStagingTimerUI() {
    if (staging.settled && app.currentRoom.isHost) {
      dom.lobbyTimerLabel.textContent = 'STATUS';
      dom.lobbyTimerVal.textContent = 'READY';
      dom.lobbyCountdownBox.classList.remove('urgent');
      return;
    }
    const sec = Math.max(0, Math.ceil(staging.countdown));
    dom.lobbyTimerVal.textContent = `${sec}s`;
    dom.lobbyCountdownBox.classList.toggle('urgent', !app.currentRoom.isHost && sec <= 5);
  }

  function electPolice(roster) {
    const policeQueue = roster.filter((m) => m.rolePref === 'police');
    const randomQueue = roster.filter((m) => m.rolePref === 'random');

    let winner = null;
    let summary = '';

    if (policeQueue.length === 1) {
      winner = policeQueue[0];
      staging.policePriority.set(winner.id, 0);
      summary = `👮 ${winner.name} was the only Police pick!`;
    } else if (policeQueue.length >= 2) {
      const weights = policeQueue.map((m) => 1 + (staging.policePriority.get(m.id) || 0) * 1.5);
      const totalW = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * totalW;
      winner = policeQueue[policeQueue.length - 1];
      for (let i = 0; i < policeQueue.length; i++) {
        r -= weights[i];
        if (r <= 0) { winner = policeQueue[i]; break; }
      }
      staging.policePriority.set(winner.id, 0);
      for (const m of policeQueue) {
        if (m.id !== winner.id) staging.policePriority.set(m.id, (staging.policePriority.get(m.id) || 0) + 1);
      }
      const humanLost = !winner.isHuman && roster[0].rolePref === 'police';
      summary = winner.isHuman
        ? `⚖️ Won ${policeQueue.length}-way Police Lottery!`
        : humanLost
        ? `⚖️ ${policeQueue.length} picked Police → ${winner.name} won (+1 priority boost for you next match!)`
        : `⚖️ ${policeQueue.length} picked Police → Lottery picked ${winner.name}`;
    } else if (randomQueue.length > 0) {
      winner = randomQueue[Math.floor(Math.random() * randomQueue.length)];
      summary = `🎲 No Police picks → ${winner.name} drawn from Random!`;
    } else {
      winner = roster[Math.floor(Math.random() * roster.length)];
      summary = `🎲 All chose Hider → ${winner.name} drafted as Police!`;
    }
    return { winnerId: winner.id, summary };
  }

  /* =========================================================
     Role-Isolated Comms Engine:
     1) Minimized Chat Button -> 5s Auto-Fading Messages + Click Popup Box
     2) Mic & Speaker Voice Channels:
        - Safe (Unfound) Hiders talk & hear ONLY each other (Police cannot hear!)
        - Once a Hider is FOUND -> auto-moved to Police & Found group talks
          (can talk with Police & Found, can NO LONGER talk to Safe Hiders!)
     ========================================================= */
  const QUICK_CHATS = {
    hiders: ['Shhh! 🤫', 'Police near me! 🚨', 'Hide behind cover!', 'Darkness coming! 🌑'],
    police_found: ['Main flash got me! 🔦', 'Nice catch! 👮', 'Check the woods/wardrobes 👀', 'GG! 😂'],
  };

  const AI_HIDER_LINES = [
    'Shhh stay quiet behind cover!',
    'Police flash just swept right past me!',
    'Hide inside the scrapped truck or cabin!',
    'Wait for the 30s lights/day to relocate!',
    'Don\'t move while the beam is close 🤫',
    'Watch out for the bright inner flash!',
  ];

  const AI_FOUND_LINES = [
    'Haha that precision flash got me!',
    'Good catch Police! 👮',
    'Try sweeping behind the big trees/wardrobes 👀',
    'I thought I was safe behind cover 😂',
    'Glad to join the Police chat now!',
  ];

  // Cross-tab BroadcastChannel so friends in two browser tabs share real isolated chat/voice signaling!
  const roomCommsBus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nightstumble_comms_v1') : null;
  if (roomCommsBus) {
    roomCommsBus.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || app.mode !== 'playing' || msg.roomCode !== app.currentRoom.code) return;
      if (msg.kind === 'chat') {
        postChatMessage(msg.channel, msg.sender, msg.text, false, true);
      } else if (msg.kind === 'voice_speak') {
        if (voice.speakerOn && getHumanChatChannel() === msg.channel) {
          showVoiceSpeakingIndicator(msg.sender, msg.channel, 1.4);
          sfx.playRadioSquelch(msg.channel === 'police_found');
        }
      }
    };
  }

  const voice = {
    micOn: false,
    speakerOn: true,
    stream: null,
    analyser: null,
    freqData: null,
    isLocalSpeaking: false,
    lastBroadcastSpeak: 0,
    remoteSpeakTimer: 0,
    remoteSpeakerName: '',
    remoteSpeakerChan: 'hiders',
    aiVoiceTimer: 7,
  };

  function getHumanChatChannel() {
    if (!game.human) return 'hiders';
    return (game.human.isPolice || game.human.caught) ? 'police_found' : 'hiders';
  }

  const net = window.NetClient || null;

  function isOnlineRoom() {
    return Boolean(net && net.connected && app.currentRoom && app.currentRoom.online);
  }

  function syncOnlineVoiceChannel() {
    if (!isOnlineRoom() || app.mode !== 'playing' || !game.human) {
      if (net) net.closeAllVoicePeers();
      return;
    }
    const myChan = getHumanChatChannel();
    const allowedPeerIds = game.players
      .filter((p) => p.isRemote && ((p.isPolice || p.caught) ? 'police_found' : 'hiders') === myChan)
      .map((p) => p.id);
    net.syncVoicePeers(allowedPeerIds);
  }

  function syncVoiceButtonsUI() {
    dom.btnMicToggle.classList.toggle('mic-on', voice.micOn);
    dom.btnMicToggle.classList.toggle('mic-off', !voice.micOn);
    dom.btnMicToggle.setAttribute('aria-pressed', String(voice.micOn));

    dom.btnSpeakerToggle.classList.toggle('speaker-on', voice.speakerOn);
    dom.btnSpeakerToggle.classList.toggle('speaker-off', !voice.speakerOn);
    dom.btnSpeakerToggle.setAttribute('aria-pressed', String(voice.speakerOn));
    dom.speakerIco.textContent = voice.speakerOn ? '🔊' : '🔇';
    if (net) net.setSpeakerOn(voice.speakerOn);

    if (!voice.speakerOn) {
      voice.remoteSpeakTimer = 0;
      if (!voice.isLocalSpeaking) dom.voiceSpeakingPill.classList.add('hidden');
    }
  }

  async function toggleMic() {
    const ctx = sfx.init();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (net) {
      net.setAudioContext(ctx);
      net.unlockRemoteAudio();
    }

    if (voice.micOn) {
      stopMicrophone();
      sfx.playClick();
      showEventToast('🎤 Mic OFF', 1300);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      sfx.playClick();
      showEventToast('⚠️ Mic requires HTTPS & browser support', 2400);
      return;
    }

    voice.micOn = true;
    syncVoiceButtonsUI();
    sfx.playClick();

    // Request real browser microphone with echo cancellation & noise suppression for mobile clarity!
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!voice.micOn || app.mode !== 'playing') {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      voice.stream = stream;
      const activeCtx = sfx.init();
      if (activeCtx && activeCtx.state === 'suspended') activeCtx.resume().catch(() => {});
      if (net) net.setLocalVoiceStream(stream, activeCtx);

      if (activeCtx) {
        const src = activeCtx.createMediaStreamSource(stream);
        const analyser = activeCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        voice.analyser = analyser;
        voice.freqData = new Uint8Array(analyser.frequencyBinCount);
      }
      const chLabel = getHumanChatChannel() === 'hiders' ? 'Hiders Only (Police cannot hear)' : 'Police & Found Group';
      showEventToast(`🎤 Mic LIVE — Talking to ${chLabel}`, 2200);
    } catch {
      voice.micOn = false;
      voice.stream = null;
      voice.analyser = null;
      voice.freqData = null;
      syncVoiceButtonsUI();
      showEventToast('⚠️ Allow Microphone permission in browser settings to talk!', 2800);
    }
  }

  function stopMicrophone() {
    voice.micOn = false;
    voice.isLocalSpeaking = false;
    dom.btnMicToggle.classList.remove('speaking');
    if (voice.stream) {
      voice.stream.getTracks().forEach((t) => t.stop());
      voice.stream = null;
    }
    if (net) net.setLocalVoiceStream(null);
    voice.analyser = null;
    voice.freqData = null;
    syncVoiceButtonsUI();
    if (voice.remoteSpeakTimer <= 0) dom.voiceSpeakingPill.classList.add('hidden');
  }

  function toggleSpeaker() {
    const ctx = sfx.init();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    voice.speakerOn = !voice.speakerOn;
    sfx.playClick();
    syncVoiceButtonsUI();
    if (net) {
      net.setAudioContext(ctx);
      if (voice.speakerOn) net.unlockRemoteAudio();
    }
    showEventToast(voice.speakerOn ? '🔊 Voice Speaker ON' : '🔇 Voice Speaker MUTED', 1500);
  }

  function showVoiceSpeakingIndicator(speakerName, channel, durationSec = 2.0) {
    if (getHumanChatChannel() !== channel) return;
    voice.remoteSpeakerName = speakerName;
    voice.remoteSpeakerChan = channel;
    voice.remoteSpeakTimer = durationSec;
    dom.voiceSpeakingPill.textContent = `🔊 ${speakerName} speaking...`;
    dom.voiceSpeakingPill.className = `voice-speaking-pill ${channel === 'police_found' ? 'police-chan' : ''}`;
  }

  function updateVoiceComms(dt, tSec) {
    const ch = getHumanChatChannel();

    // 1) Real Microphone Voice Activity Detection (lights up speaking ring & broadcasts to your channel!)
    if (voice.micOn && game.human) {
      let speaking = false;
      if (voice.analyser && voice.freqData) {
        voice.analyser.getByteTimeDomainData(voice.freqData);
        let sumSq = 0;
        for (let i = 0; i < voice.freqData.length; i++) {
          const v = (voice.freqData[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / voice.freqData.length);
        speaking = rms > 0.035;
      }

      voice.isLocalSpeaking = speaking;
      dom.btnMicToggle.classList.toggle('speaking', speaking);

      if (speaking) {
        const tag = game.human.isPolice ? `👮 ${game.human.name}` : game.human.caught ? `👻 ${game.human.name}` : game.human.name;
        dom.voiceSpeakingPill.textContent = `🎤 ${tag} speaking (${ch === 'hiders' ? 'Hiders' : 'Police & Found'})`;
        dom.voiceSpeakingPill.className = `voice-speaking-pill ${ch === 'police_found' ? 'police-chan' : ''}`;

        if (tSec - voice.lastBroadcastSpeak > 0.7) {
          voice.lastBroadcastSpeak = tSec;
          if (isOnlineRoom()) {
            net.send({ type: 'voice_speaking', speaking: true });
          } else if (roomCommsBus) {
            roomCommsBus.postMessage({
              kind: 'voice_speak',
              roomCode: app.currentRoom.code,
              channel: ch,
              sender: tag,
            });
          }
        }
      }
    }

    // 2) Remote / Teammate Speaking Indicator Decay (Strict Channel Isolation!)
    if (voice.remoteSpeakTimer > 0) {
      voice.remoteSpeakTimer -= dt;
      if (voice.remoteSpeakerChan !== ch || !voice.speakerOn || voice.remoteSpeakTimer <= 0) {
        voice.remoteSpeakTimer = 0;
        if (!voice.isLocalSpeaking) dom.voiceSpeakingPill.classList.add('hidden');
      }
    } else if (!voice.isLocalSpeaking) {
      dom.voiceSpeakingPill.classList.add('hidden');
    }

    // 3) Simulated Teammate Voice Activity in Solo/Offline mode only (never clutter real online voice!)
    if (!isOnlineRoom()) {
      voice.aiVoiceTimer -= dt;
      if (voice.aiVoiceTimer <= 0) {
        voice.aiVoiceTimer = 9 + Math.random() * 9;
        if (voice.speakerOn) {
          const pool =
            ch === 'hiders'
              ? game.players.filter((p) => !p.isHuman && !p.isPolice && !p.caught)
              : game.players.filter((p) => !p.isHuman && (p.isPolice || p.caught));
          if (pool.length > 0) {
            const speaker = pool[Math.floor(Math.random() * pool.length)];
            const tag = speaker.isPolice ? `👮 ${speaker.name}` : speaker.caught ? `👻 ${speaker.name}` : speaker.name;
            showVoiceSpeakingIndicator(tag, ch, 2.2);
            sfx.playRadioSquelch(ch === 'police_found');
          }
        }
      }
    }
  }

  function resetMatchChat() {
    game.chatOpen = false;
    game.chatChannels = { hiders: [], police_found: [] };
    game.aiChatTimer = 6.0;
    voice.remoteSpeakTimer = 0;
    voice.aiVoiceTimer = 8.0;
    dom.chatComposer.classList.add('hidden');
    dom.chatUnreadDot.classList.add('hidden');
    dom.chatEphemeralFeed.innerHTML = '';
    dom.voiceSpeakingPill.classList.add('hidden');
    syncVoiceButtonsUI();
    syncChatChannelUI();
    postChatMessage('hiders', null, 'Safe Hiders channel — Police cannot hear or read this!', true);
    postChatMessage('police_found', null, 'Police & Found channel — Safe Hiders cannot hear or read this.', true);
  }

  function syncChatChannelUI() {
    const ch = getHumanChatChannel();
    const isHiderCh = ch === 'hiders';
    dom.chatChannelPill.textContent = isHiderCh ? '🥷 HIDERS' : '🚨 POLICE & FOUND';
    dom.chatChannelPill.className = `chat-channel-pill ${isHiderCh ? 'hiders' : 'police'}`;
    dom.chatPopupTitle.textContent = isHiderCh ? '🥷 HIDERS CHAT' : '🚨 POLICE & FOUND CHAT';
    dom.chatRuleNote.textContent = isHiderCh
      ? 'Safe Hiders only — Police cannot see or hear you'
      : 'Police & Found group — Safe Hiders cannot see or hear you';

    // Clear stale ephemeral bubbles from previous channel on role switch!
    dom.chatEphemeralFeed.innerHTML = '';
    voice.remoteSpeakTimer = 0;
    if (!voice.isLocalSpeaking) dom.voiceSpeakingPill.classList.add('hidden');

    dom.quickChatRow.innerHTML = '';
    QUICK_CHATS[ch].forEach((phrase) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'qchat-chip';
      btn.textContent = phrase;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        sendHumanChat(phrase);
        toggleChatComposer(false);
      });
      dom.quickChatRow.appendChild(btn);
    });
    renderChatHistory();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Show floating message popup for EXACTLY 5 seconds when minimized!
  function showEphemeralMessage(channel, senderName, text, isSystem) {
    const bubble = document.createElement('div');
    bubble.className = `chat-msg ${channel === 'police_found' ? 'police-chan' : ''} ${isSystem ? 'sys' : ''}`;
    const safeText = escapeHtml(text);
    const safeSender = escapeHtml(senderName);
    bubble.innerHTML = isSystem ? safeText : `<strong>${safeSender}:</strong>${safeText}`;
    dom.chatEphemeralFeed.appendChild(bubble);

    // Keep at most 3 simultaneous floating popups so HUD stays ultra clean
    while (dom.chatEphemeralFeed.children.length > 3) {
      dom.chatEphemeralFeed.removeChild(dom.chatEphemeralFeed.firstChild);
    }

    // Fade & remove cleanly after 5 seconds (5000ms)
    setTimeout(() => {
      bubble.classList.add('fading');
      setTimeout(() => bubble.remove(), 400);
    }, 5000);
  }

  function postChatMessage(channel, senderName, text, isSystem = false, fromRemoteBus = false) {
    const list = game.chatChannels[channel];
    if (!list) return;
    list.push({ sender: senderName, text, isSystem });
    if (list.length > 24) list.shift();

    if (app.mode === 'playing' && getHumanChatChannel() === channel) {
      renderChatHistory();
      if (!game.chatOpen) {
        showEphemeralMessage(channel, senderName, text, isSystem);
        if (!isSystem) dom.chatUnreadDot.classList.remove('hidden');
      }
      if (!isSystem) sfx.playChat();
    }

    if (!fromRemoteBus && !isSystem && roomCommsBus && senderName) {
      roomCommsBus.postMessage({
        kind: 'chat',
        roomCode: app.currentRoom.code,
        channel,
        sender: senderName,
        text,
      });
    }
  }

  function renderChatHistory() {
    const ch = getHumanChatChannel();
    const msgs = game.chatChannels[ch] || [];
    dom.chatFeed.innerHTML = msgs
      .slice(-14)
      .map((m) => {
        const cls = `chat-msg ${ch === 'police_found' ? 'police-chan' : ''} ${m.isSystem ? 'sys' : ''}`;
        const safeText = escapeHtml(m.text);
        const safeSender = escapeHtml(m.sender);
        return m.isSystem
          ? `<div class="${cls}">${safeText}</div>`
          : `<div class="${cls}"><strong>${safeSender}:</strong>${safeText}</div>`;
      })
      .join('');
    dom.chatFeed.scrollTop = dom.chatFeed.scrollHeight;
  }

  function sendHumanChat(rawText) {
    const text = String(rawText || '').trim().slice(0, 80);
    if (!text || !game.human) return;
    dom.chatInput.value = '';
    toggleChatComposer(false);
    const ch = getHumanChatChannel();
    const tag = game.human.isPolice ? `👮 ${game.human.name}` : game.human.caught ? `👻 ${game.human.name}` : game.human.name;
    if (isOnlineRoom()) {
      // Show instantaneously locally & let server relay strictly to same-channel teammates!
      postChatMessage(ch, tag, text, false, true);
      net.send({ type: 'chat', text });
      return;
    }
    postChatMessage(ch, tag, text, false);
  }

  function toggleChatComposer(forceState = null) {
    game.chatOpen = forceState !== null ? forceState : !game.chatOpen;
    dom.chatComposer.classList.toggle('hidden', !game.chatOpen);
    if (game.chatOpen) {
      dom.chatUnreadDot.classList.add('hidden');
      dom.chatEphemeralFeed.innerHTML = '';
      renderChatHistory();
      if (document.pointerLockElement) document.exitPointerLock();
      if (autoRotatedLandscape) {
        openLandscapeKeyboard(dom.chatInput, 'TEAM CHAT');
      } else {
        // Focus synchronously inside user gesture so iOS Safari & Android Chrome open the keyboard!
        try { dom.chatInput.focus(); } catch {}
      }
    } else {
      dom.chatInput.blur();
      closeLandscapeKeyboard();
    }
  }

  /* =========================================================
     Tilted In-Game Landscape Keyboard (Matches Game POV!)
     Used automatically when phone is in CSS Auto-Landscape so
     the keyboard is NEVER sideways!
     ========================================================= */
  const lkbd = {
    targetInput: null,
    upper: false,
    symbols: false,
  };

  function renderLandscapeKeyboard() {
    if (!dom.lkbdKeys) return;
    const rows = lkbd.symbols
      ? [
          ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
          ['-', '_', ':', '/', '.', '@', '#', '!', '?', '*'],
          ['ABC', '+', '=', '(', ')', '⌫'],
          ['SPACE', 'SEND'],
        ]
      : [
          ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
          ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
          ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
          ['⇧', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '⌫'],
          ['123', 'SPACE', 'SEND'],
        ];

    dom.lkbdKeys.innerHTML = '';
    rows.forEach((row) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'lkbd-row';
      row.forEach((rawKey) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isLetter = rawKey.length === 1 && /[a-z]/.test(rawKey);
        const label = isLetter && lkbd.upper ? rawKey.toUpperCase() : rawKey;
        btn.textContent = rawKey === 'SEND' ? (lkbd.targetInput === dom.chatInput ? 'SEND ▶' : 'OK ✓') : label;

        let cls = 'lkbd-key';
        if (rawKey === 'SPACE') cls += ' space';
        else if (rawKey === 'SEND') cls += ' wide action';
        else if (['⇧', '⌫', '123', 'ABC'].includes(rawKey)) cls += ' wide';
        btn.className = cls;

        const press = (e) => {
          e.preventDefault();
          e.stopPropagation();
          handleLandscapeKey(rawKey, label);
        };
        btn.addEventListener('pointerdown', press);
        rowEl.appendChild(btn);
      });
      dom.lkbdKeys.appendChild(rowEl);
    });
  }

  function syncLandscapeKbdPreview() {
    if (!lkbd.targetInput || !dom.lkbdPreview) return;
    const val = lkbd.targetInput.value;
    const isPass = lkbd.targetInput.type === 'password';
    dom.lkbdPreview.textContent = isPass ? '•'.repeat(val.length) : (val || lkbd.targetInput.placeholder || '');
  }

  function openLandscapeKeyboard(inputEl, labelText = 'TYPE') {
    if (!inputEl || !dom.landscapeKbd) return;
    lkbd.targetInput = inputEl;
    lkbd.upper = inputEl.id === 'join-room-code';
    lkbd.symbols = false;
    inputEl.blur();
    dom.lkbdLabel.textContent = labelText;
    syncLandscapeKbdPreview();
    renderLandscapeKeyboard();
    dom.landscapeKbd.classList.remove('hidden');
  }

  function commitProfileName(finalize = false) {
    if (!dom.profileNameInput) return;
    const raw = dom.profileNameInput.value.slice(0, 14);
    const cleaned = raw.trim();
    if (finalize) {
      profile.name = cleaned || 'Player';
      dom.profileNameInput.value = profile.name;
      dom.homePlayerName.textContent = profile.name;
      saveProfile();
      if (isOnlineRoom()) {
        net.send({ type: 'update_prefs', name: profile.name });
      }
    } else if (cleaned) {
      profile.name = cleaned;
      dom.homePlayerName.textContent = profile.name;
      saveProfile();
    }
  }

  function closeLandscapeKeyboard() {
    const prevTarget = lkbd.targetInput;
    lkbd.targetInput = null;
    if (dom.landscapeKbd) dom.landscapeKbd.classList.add('hidden');
    if (prevTarget === dom.profileNameInput) {
      commitProfileName(true);
    }
  }

  function handleLandscapeKey(rawKey, charVal) {
    const inp = lkbd.targetInput;
    if (!inp) return;
    sfx.playClick();

    if (rawKey === '⇧') {
      lkbd.upper = !lkbd.upper;
      renderLandscapeKeyboard();
      return;
    }
    if (rawKey === '123' || rawKey === 'ABC') {
      lkbd.symbols = rawKey === '123';
      renderLandscapeKeyboard();
      return;
    }
    if (rawKey === 'SEND') {
      if (inp === dom.chatInput) {
        sendHumanChat(inp.value);
        inp.value = '';
      }
      closeLandscapeKeyboard();
      return;
    }
    if (rawKey === '⌫') {
      inp.value = inp.value.slice(0, -1);
    } else {
      const ch = rawKey === 'SPACE' ? ' ' : charVal;
      const maxLen = Number(inp.getAttribute('maxlength')) || 64;
      if (inp.value.length < maxLen) {
        inp.value += inp.id === 'join-room-code' ? ch.toUpperCase() : ch;
      }
    }
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    syncLandscapeKbdPreview();
  }

  function initLandscapeKeyboard() {
    if (!dom.landscapeKbd) return;
    dom.lkbdDone.addEventListener('click', (e) => {
      e.stopPropagation();
      if (lkbd.targetInput === dom.chatInput && dom.chatInput.value.trim()) {
        sendHumanChat(dom.chatInput.value);
        dom.chatInput.value = '';
      }
      closeLandscapeKeyboard();
    });

    // Intercept text/password inputs ONLY when CSS Auto-Landscape is active so OS portrait keyboard stays hidden!
    const textInputs = [
      [dom.profileNameInput, 'NICKNAME'],
      [dom.createRoomPass, 'ROOM PASSWORD'],
      [dom.joinRoomCode, 'ROOM CODE'],
      [dom.joinRoomPass, 'ROOM PASSWORD'],
      [dom.setServerUrl, 'SERVER URL'],
      [dom.chatInput, 'TEAM CHAT'],
    ];

    textInputs.forEach(([el, label]) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        if (!autoRotatedLandscape) return;
        e.preventDefault();
        e.stopPropagation();
        openLandscapeKeyboard(el, label);
      });
      el.addEventListener('focus', () => {
        if (autoRotatedLandscape) {
          el.blur();
          openLandscapeKeyboard(el, label);
        }
      });
    });
  }

  function runAmbientAIChat(dt) {
    game.aiChatTimer -= dt;
    if (game.aiChatTimer > 0) return;
    game.aiChatTimer = 10 + Math.random() * 9;

    const activeBots = game.players.filter((p) => !p.isHuman && !p.isPolice && !p.caught);
    const foundBots = game.players.filter((p) => !p.isHuman && !p.isPolice && p.caught);

    if (activeBots.length > 0 && Math.random() < 0.65) {
      const b = activeBots[Math.floor(Math.random() * activeBots.length)];
      const line = AI_HIDER_LINES[Math.floor(Math.random() * AI_HIDER_LINES.length)];
      postChatMessage('hiders', b.name, line, false, true);
    }
    if (foundBots.length > 0 && Math.random() < 0.65) {
      const b = foundBots[Math.floor(Math.random() * foundBots.length)];
      const line = AI_FOUND_LINES[Math.floor(Math.random() * AI_FOUND_LINES.length)];
      postChatMessage('police_found', `👻 ${b.name}`, line, false, true);
    }
  }

  /* =========================================================
     Real Online Multiplayer Bridge (WebSocket + Live WebRTC)
     ========================================================= */
  function initMultiplayerBridge() {
    if (!net) return;

    net.on('status', ({ connected, label }) => {
      if (dom.netStatusPill) dom.netStatusPill.classList.toggle('online', connected);
      if (dom.netStatusTxt) dom.netStatusTxt.textContent = label;
    });

    net.on('join_error', ({ message }) => {
      dom.joinError.textContent = message || 'Could not join room.';
      dom.joinError.classList.remove('hidden');
      showGlobalToast(`⚠️ ${message}`);
    });

    net.on('room_update', ({ room }) => {
      applyOnlineRoomUpdate(room);
    });

    net.on('match_started', (msg) => {
      startOnlineMatch(msg);
    });

    net.on('peer_state', (st) => {
      if (app.mode !== 'playing') return;
      const p = game.players.find((pl) => pl.id === st.id);
      if (!p || p.isHuman || p.caught) return;
      p.netPos.set(st.x, st.y, st.z);
      p.netYaw = st.yaw;
      p.crouching = !!st.crouching;
      p.netMoving = !!st.moving;
      p.onGround = st.onGround !== false;
      if (p.hasTorch && p.torchOn !== !!st.torchOn) {
        p.setTorch(!!st.torchOn, true);
      }
    });

    net.on('bot_states', ({ bots }) => {
      if (app.mode !== 'playing' || !Array.isArray(bots) || app.currentRoom.isHost) return;
      for (const b of bots) {
        const p = game.players.find((pl) => pl.id === b.id);
        if (!p || p.caught) continue;
        p.netPos.set(b.x, b.y, b.z);
        p.netYaw = b.yaw;
        p.crouching = !!b.crouching;
        p.netMoving = !!b.moving;
        p.onGround = b.onGround !== false;
        if (p.hasTorch && p.torchOn !== !!b.torchOn) p.setTorch(!!b.torchOn, true);
      }
    });

    net.on('phase_sync', ({ phase, phaseTimer, round }) => {
      if (app.mode !== 'playing' || app.currentRoom.isHost) return;
      game.round = round;
      game.phaseTimer = phaseTimer;
      if (phase !== game.phase) {
        if (phase === 'find_dark') enterFindDarkPhase();
        else enterHideLightPhase(false);
        game.phaseTimer = phaseTimer;
      }
    });

    net.on('player_found', ({ targetId, policeId, viaMainFlash }) => {
      if (app.mode !== 'playing') return;
      const target = game.players.find((p) => p.id === targetId);
      const police = game.players.find((p) => p.id === policeId) || game.police;
      if (target && !target.caught) {
        markHiderFound(police, target, viaMainFlash, true);
      }
    });

    net.on('match_ended', ({ policeWon, reason }) => {
      if (app.mode !== 'playing') return;
      if (reason) showGlobalToast(reason);
      endMatch(!!policeWon);
    });

    net.on('chat', ({ channel, sender, text }) => {
      if (app.mode !== 'playing') return;
      postChatMessage(channel, sender, text, false, true);
    });

    net.on('voice_speaking', ({ channel, sender }) => {
      if (app.mode !== 'playing' || !voice.speakerOn) return;
      if (getHumanChatChannel() === channel) {
        showVoiceSpeakingIndicator(sender, channel, 1.5);
      }
    });

    net.on('peer_left', ({ id }) => {
      if (net) net.closeVoicePeer(id);
      if (app.mode === 'playing') {
        const p = game.players.find((pl) => pl.id === id);
        if (p && !p.caught) {
          p.setCaught();
          updateAliveHUD();
          showEventToast(`${p.name} left the match`, 1800);
        }
      }
    });

    net.on('disconnected', () => {
      if (app.mode === 'staging' || app.mode === 'playing') {
        showGlobalToast('⚠️ Disconnected from Online Server — returning to lobby');
        goToStandingHome();
      }
    });

    net.connect(settings.serverUrl || '');
  }

  function applyOnlineRoomUpdate(room) {
    if (app.mode === 'playing') return;
    closeAllDrawers();
    dom.modalParty.classList.add('hidden');
    dom.resultScreen.classList.add('hidden');
    dom.homeScreen.classList.add('hidden');
    dom.stagingScreen.classList.remove('hidden');

    const isHost = room.hostId === net.clientId;
    app.mode = 'staging';
    app.currentRoom = {
      online: true,
      type: room.type,
      code: room.code,
      password: room.password || '',
      host: room.hostName,
      hostId: room.hostId,
      isHost,
      map: room.map,
      maxPlayers: room.maxPlayers,
      rounds: room.rounds,
      fillBots: room.fillBots,
    };

    if (currentMapId !== room.map) loadEnvironment(room.map);
    lobbyGroup.visible = false;
    roomGroup.visible = true;

    const mapInfo = MAPS[room.map] || MAPS.mansion;
    dom.stagingRoomBadge.textContent =
      room.type === 'private' ? `🟢 ONLINE PRIVATE • ${mapInfo.name.toUpperCase()}` : `🟢 ONLINE PUBLIC • ${mapInfo.name.toUpperCase()}`;
    dom.stagingHostBadge.textContent = isHost ? '👑 YOU ARE HOST' : `👑 HOST: ${room.hostName}`;
    dom.stagingTitle.textContent = `ROOM #${room.code}`;
    dom.stagingPassInfo.textContent =
      room.type === 'private'
        ? `Share Code: ${room.code} • Pass: ${room.password || '(None)'} • ${isHost ? 'Start whenever friends have joined!' : 'Waiting for Host to start'}`
        : isHost
        ? 'Live Online Room! Wait for players or click START MATCH whenever ready!'
        : `Joined ${room.hostName}'s Online Room — waiting for Host to start!`;

    dom.stMaxPlayers.value = String(room.maxPlayers);
    dom.stMaxVal.textContent = String(room.maxPlayers);
    dom.stRounds.value = String(room.rounds);
    dom.stRoundsVal.textContent = String(room.rounds);
    dom.stMaxPlayers.disabled = !isHost;
    dom.stRounds.disabled = !isHost;

    dom.stagingMapRow.querySelectorAll('[data-st-map]').forEach((b) => {
      b.classList.toggle('active', b.dataset.stMap === room.map);
      b.disabled = !isHost;
    });

    if (isHost) {
      dom.btnStartNow.disabled = false;
      dom.btnStartNow.classList.remove('waiting-host');
      dom.btnStartLabel.textContent = 'START MATCH';
      dom.btnStartIco.textContent = '▶';
      dom.lobbyTimerLabel.textContent = 'ONLINE';
      dom.lobbyTimerVal.textContent = `${room.members.length}/${room.maxPlayers}`;
    } else {
      dom.btnStartNow.disabled = true;
      dom.btnStartNow.classList.add('waiting-host');
      dom.btnStartLabel.textContent = `WAITING FOR ${room.hostName}...`;
      dom.btnStartIco.textContent = '⏳';
      dom.lobbyTimerLabel.textContent = 'ONLINE';
      dom.lobbyTimerVal.textContent = `${room.members.length}/${room.maxPlayers}`;
    }

    staging.members = room.members.map((m) => ({
      id: m.id,
      name: m.name,
      isHuman: m.id === net.clientId,
      isRoomHost: m.isRoomHost,
      cosmetics: m.cosmetics,
      rolePref: m.rolePref,
    }));
    staging.joinProgress = staging.members.length;
    staging.settled = true;
    renderStagingRoster();
  }

  function startOnlineMatch(msg) {
    const ctx = sfx.init();
    if (net) {
      net.setAudioContext(ctx);
      net.unlockRemoteAudio();
    }
    clearPlayers();

    app.mode = 'playing';
    app.currentRoom.online = true;
    app.currentRoom.map = msg.map;
    app.currentRoom.rounds = msg.rounds;
    app.currentRoom.isHost = msg.hostId === net.clientId;

    if (currentMapId !== msg.map) loadEnvironment(msg.map);
    lobbyGroup.visible = false;
    roomGroup.visible = true;
    updateResponsiveCameraFOV();

    game.round = 1;
    game.totalRounds = msg.rounds || CONFIG.TOTAL_ROUNDS;
    game.elapsedMatch = 0;
    game.caughtCount = 0;
    game.cameraYaw = 0;
    game.cameraPitch = 0.48;
    game.camArmDist = 8.4;
    game.totalHiders = msg.players.filter((p) => !p.isPolice).length;
    game.heartbeatTimer = 0;
    game.flashPingTimer = 0;

    msg.players.forEach((m) => {
      const isLocalHuman = m.id === net.clientId;
      const isBot = !!m.isBot;
      const isRemote = !isLocalHuman && !isBot;

      const entity = new PlayerEntity({
        id: m.id,
        name: m.name,
        cosmetics: m.cosmetics,
        isHuman: isLocalHuman,
        isRemote,
        isBot,
        isPolice: !!m.isPolice,
        spawnPos: m.spawnPos,
      });
      game.players.push(entity);
      if (isLocalHuman) game.human = entity;
      if (m.isPolice) game.police = entity;
    });

    dom.stagingScreen.classList.add('hidden');
    dom.homeScreen.classList.add('hidden');
    dom.resultScreen.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    dom.spectatorBar.classList.add('hidden');
    dom.controlsLayer.classList.remove('hidden');

    dom.hudRoleChip.textContent = game.human.isPolice ? '👮 POLICE' : '🥷 HIDER';
    dom.hudRoleChip.className = `role-chip ${game.human.isPolice ? 'police' : 'hider'}`;
    dom.hudHiddenChip.classList.add('hidden');
    dom.flashLockBar.classList.add('hidden');

    applyHUDLayoutToControls();
    syncTorchUI();
    syncSpecialUI();
    updateAliveHUD();
    updateMouseLockHint();
    resetMatchChat();
    syncOnlineVoiceChannel();
    showRoleBanner(game.human.isPolice, msg.summary);
    enterHideLightPhase(true);
  }

  /* =========================================================
     Match Lifecycle: 10s LIGHTS ON (Hide) -> 60s LIGHTS OFF (Find)
     ========================================================= */
  let toastHandle = null;
  function showEventToast(msg, duration = 2600) {
    dom.eventToast.textContent = msg;
    dom.eventToast.classList.remove('hidden');
    if (toastHandle) clearTimeout(toastHandle);
    toastHandle = setTimeout(() => dom.eventToast.classList.add('hidden'), duration);
  }

  let bannerHandle = null;
  function showRoleBanner(isPolice, summary) {
    dom.roleBannerCard.classList.toggle('police', isPolice);
    dom.bannerLottery.textContent = summary || '';
    dom.bannerIcon.textContent = isPolice ? '👮' : '🥷';
    dom.bannerLabel.textContent = isPolice ? 'YOU ARE THE POLICE!' : 'YOU ARE A HIDER!';
    dom.bannerDesc.textContent = isPolice
      ? '30s Lights ON while Hiders scatter — then 60s BLACKOUT! Use your Torch to catch everyone!'
      : '30s Lights ON! Run & hide before the 60s blackout! Only Police has a Torch!';
    dom.roleBanner.classList.remove('hidden');
    if (bannerHandle) clearTimeout(bannerHandle);
    bannerHandle = setTimeout(() => dom.roleBanner.classList.add('hidden'), 3600);
  }

  function syncTorchUI() {
    if (!game.human) return;
    const isPol = game.human.isPolice;
    dom.btnTorch.classList.toggle('hidden', !isPol);
    dom.desktopTorchKey.classList.toggle('hidden', !isPol);
    if (isPol) {
      dom.btnTorch.classList.toggle('on', game.human.torchOn);
      dom.torchStateLbl.textContent = game.human.torchOn ? 'ON' : 'OFF';
    }
  }

  function syncSpecialUI() {
    if (!game.human) return;
    if (game.human.isPolice) {
      // Police has NO catch button — the Main Flash automatically catches Hiders!
      dom.btnSpecial.classList.add('hidden');
      dom.desktopSpecialKey.parentElement.classList.add('hidden');
    } else {
      dom.btnSpecial.classList.remove('hidden', 'police-catch');
      dom.desktopSpecialKey.parentElement.classList.remove('hidden');
      dom.btnSpecial.classList.toggle('active', game.human.crouching);
      dom.specialIco.textContent = game.human.crouching ? '⬇️' : '🫣';
      dom.specialLbl.textContent = game.human.crouching ? 'STAND' : 'HIDE';
      dom.desktopSpecialKey.textContent = 'Hide / Crouch';
    }
  }

  function updateAliveHUD() {
    const alive = game.players.filter((p) => !p.isPolice && !p.caught).length;
    dom.aliveCount.textContent = `${alive} / ${game.totalHiders}`;
    return alive;
  }

  function isDesktopFinePointer() {
    return window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  }

  function updateMouseLockHint() {
    const show = app.mode === 'playing' && isDesktopFinePointer() && !game.pointerLocked;
    dom.mouseLockHint.classList.toggle('hidden', !show);
  }

  function startMatch() {
    sfx.init();
    clearPlayers();

    const maxP = app.currentRoom.maxPlayers || 10;
    staging.joinProgress = maxP;
    const roster = staging.members.slice(0, maxP);
    roster[0].name = profile.name;
    roster[0].cosmetics = profile.equipped;
    roster[0].rolePref = staging.preferredRole;

    const { winnerId, summary } = electPolice(roster);

    app.mode = 'playing';
    if (currentMapId !== app.currentRoom.map) loadEnvironment(app.currentRoom.map);
    lobbyGroup.visible = false;
    roomGroup.visible = true;
    updateResponsiveCameraFOV();

    game.round = 1;
    game.totalRounds = app.currentRoom.rounds || CONFIG.TOTAL_ROUNDS;
    game.elapsedMatch = 0;
    game.caughtCount = 0;
    game.cameraYaw = 0;
    game.cameraPitch = 0.48;
    game.camArmDist = 8.4;
    game.totalHiders = roster.length - 1;
    game.heartbeatTimer = 0;
    game.flashPingTimer = 0;

    let hIdx = 0;
    roster.forEach((m, idx) => {
      const isPolice = m.id === winnerId;
      let spawnPos;
      if (isPolice) {
        spawnPos = { x: 0, y: 0, z: 0 };
      } else {
        const ang = (hIdx / game.totalHiders) * Math.PI * 2;
        const rad = 4.2 + (hIdx % 2) * 1.4;
        spawnPos = { x: Math.cos(ang) * rad, y: 0, z: Math.sin(ang) * rad };
        hIdx++;
      }

      const entity = new PlayerEntity({
        id: idx,
        name: m.name,
        cosmetics: m.cosmetics,
        isHuman: m.isHuman,
        isRemote: false,
        isBot: !m.isHuman,
        isPolice,
        spawnPos,
      });
      game.players.push(entity);
      if (m.isHuman) game.human = entity;
      if (isPolice) game.police = entity;
    });

    dom.stagingScreen.classList.add('hidden');
    dom.homeScreen.classList.add('hidden');
    dom.resultScreen.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    dom.spectatorBar.classList.add('hidden');
    dom.controlsLayer.classList.remove('hidden');

    dom.hudRoleChip.textContent = game.human.isPolice ? '👮 POLICE' : '🥷 HIDER';
    dom.hudRoleChip.className = `role-chip ${game.human.isPolice ? 'police' : 'hider'}`;
    dom.hudHiddenChip.classList.add('hidden');
    dom.flashLockBar.classList.add('hidden');

    applyHUDLayoutToControls();
    syncTorchUI();
    syncSpecialUI();
    updateAliveHUD();
    updateMouseLockHint();
    resetMatchChat();
    showRoleBanner(game.human.isPolice, summary);
    enterHideLightPhase(true);
  }

  function enterHideLightPhase(isFirst = false) {
    game.phase = 'hide_light';
    game.phaseTimer = CONFIG.HIDE_LIGHT_DURATION;

    const isForest = currentMapId === 'forest';
    dom.phasePill.classList.remove('blackout');
    dom.phaseName.textContent = isForest ? '☀️ DAYLIGHT • HIDE' : '💡 LIGHTS ON • HIDE';
    dom.roundTag.textContent = `R${game.round}/${game.totalRounds}`;
    dom.flashLockBar.classList.add('hidden');
    dom.screenFx.classList.remove('blackout', 'flicker', 'danger');
    void dom.screenFx.offsetWidth;
    if (!isForest) dom.screenFx.classList.add('flicker');

    for (const p of game.players) p.flashLock = 0;

    sfx.playLightsOn();
    showEventToast(
      isForest
        ? (isFirst ? '☀️ DAYTIME! Sun is setting in 30s — Hide in the forest!' : `☀️ ROUND ${game.round} DAYLIGHT! 30s before sunset!`)
        : (isFirst ? '💡 LIGHTS ON! 30 seconds to hide before blackout!' : `💡 ROUND ${game.round} LIGHTS ON! 30s to relocate!`),
      2800
    );
    assignAIHidingSpots(isFirst);
  }

  function enterFindDarkPhase() {
    game.phase = 'find_dark';
    game.phaseTimer = CONFIG.FIND_DARK_DURATION;

    const isForest = currentMapId === 'forest';
    dom.phasePill.classList.add('blackout');
    dom.phaseName.textContent = isForest ? '🌙 NIGHTFALL • FIND' : '🌑 LIGHTS OFF • FIND';
    dom.roundTag.textContent = `R${game.round}/${game.totalRounds}`;
    dom.screenFx.classList.remove('flicker');
    void dom.screenFx.offsetWidth;
    if (!isForest) dom.screenFx.classList.add('flicker');
    dom.screenFx.classList.add('blackout');

    if (game.police && !game.police.isHuman) game.police.setTorch(true, true);
    sfx.playBlackout();
    showEventToast(
      isForest
        ? '🌙 NIGHT HAS FALLEN! 60s Hunt — Watch out for the Police Torch!'
        : '🌑 LIGHTS CUT OFF! Aim the bright MAIN FLASH to catch Hiders!',
      3200
    );
  }

  function assignAIHidingSpots(allRelocate) {
    const spots = hidingSpots.slice().sort(() => Math.random() - 0.5);
    let idx = 0;
    for (const p of game.players) {
      if (p.isHuman || p.isPolice || p.caught) continue;
      if (allRelocate || !p.aiHidingSpot || Math.random() < 0.72) {
        p.aiHidingSpot = spots[idx % spots.length];
        if (canStandUp(p)) p.crouching = false;
        idx++;
      }
    }
  }

  function endMatch(policeWon) {
    app.mode = 'ended';
    stopMicrophone();
    if (net) net.closeAllVoicePeers();
    if (document.pointerLockElement) document.exitPointerLock();
    sfx.playWin();
    dom.hud.classList.add('hidden');
    dom.roleBanner.classList.add('hidden');
    dom.mouseLockHint.classList.add('hidden');
    dom.screenFx.classList.remove('blackout', 'danger');

    const survivors = game.players.filter((p) => !p.isPolice && !p.caught).length;
    const humanWon =
      (policeWon && game.human.isPolice) || (!policeWon && !game.human.isPolice && !game.human.caught);

    // Award Coins & Gems for Shop progression!
    const earnedCoins = humanWon ? 120 : 55;
    const earnedGems = humanWon ? 5 : 1;
    profile.coins += earnedCoins;
    profile.gems += earnedGems;
    profile.games += 1;
    if (humanWon) profile.wins += 1;
    if (game.human.isPolice) profile.caughtTotal += game.caughtCount;
    saveProfile();
    syncHomeUI();

    dom.resultIcon.textContent = policeWon ? '👮‍♂️' : '🏆';
    dom.resultTitle.textContent = policeWon ? 'POLICE WINS!' : 'HIDERS WIN!';
    dom.resultSub.textContent = policeWon
      ? `All ${game.totalHiders} hiders were found in the dark!`
      : `${survivors} of ${game.totalHiders} hiders survived all ${game.totalRounds} blackouts!`;

    dom.resultRewards.innerHTML = `
      <span class="reward-pill">+${earnedCoins} 🪙 Coins</span>
      <span class="reward-pill gems">+${earnedGems} 💎 Gems</span>
    `;

    const mins = Math.floor(game.elapsedMatch / 60);
    const secs = Math.floor(game.elapsedMatch % 60);
    dom.resultStats.innerHTML = `
      <div class="res-stat"><small>Your Result</small><strong>${humanWon ? 'VICTORY' : 'BUSTED'}</strong></div>
      <div class="res-stat"><small>Caught</small><strong>${game.caughtCount} / ${game.totalHiders}</strong></div>
      <div class="res-stat"><small>Survived</small><strong>${survivors} Hiders</strong></div>
      <div class="res-stat"><small>Match Time</small><strong>${mins}:${String(secs).padStart(2, '0')}</strong></div>
    `;
    dom.resultScreen.classList.remove('hidden');
  }

  function clearPlayers() {
    for (const p of game.players) p.dispose();
    game.players = [];
    game.human = null;
    game.police = null;
    if (opticsOuterMesh) opticsOuterMesh.visible = false;
    if (opticsInnerMesh) opticsInnerMesh.visible = false;
  }

  function goToStandingHome() {
    stopMicrophone();
    if (isOnlineRoom()) {
      net.send({ type: 'leave_room' });
      app.currentRoom.online = false;
    }
    if (net) net.closeAllVoicePeers();
    if (document.pointerLockElement) document.exitPointerLock();
    clearPlayers();
    app.mode = 'home';
    lobbyGroup.visible = true;
    roomGroup.visible = false;
    updateResponsiveCameraFOV();

    dom.hud.classList.add('hidden');
    dom.stagingScreen.classList.add('hidden');
    dom.resultScreen.classList.add('hidden');
    dom.roleBanner.classList.add('hidden');
    dom.mouseLockHint.classList.add('hidden');
    dom.screenFx.classList.remove('blackout', 'danger');
    dom.homeScreen.classList.remove('hidden');
    rebuildStandingLobbyCharacter(false);
    syncHomeUI();
  }

  /* =========================================================
     Police Two-Zone Flash Detection (STRICT Direct Unobstructed Optics!)
     ========================================================= */
  function isTargetInFlashZone(police, target, maxRange, maxHalfAngle) {
    if (!police || !police.torchOn || police.caught || target.caught) return false;
    const dx = target.pos.x - police.pos.x;
    const dz = target.pos.z - police.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxRange) return false;

    const angToTarget = Math.atan2(dx, dz);
    let diff = Math.abs(angToTarget - police.yaw);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > maxHalfAngle) return false;

    // 1) Direct center-to-center unobstructed optical check (zero pass-through behind any object!)
    if (!hasLineOfSight(police.pos.x, police.pos.z, target.pos.x, target.pos.z, target.crouching)) {
      return false;
    }

    // 2) Direct torch-lens-to-target unobstructed optical check
    const sinY = Math.sin(police.yaw);
    const cosY = Math.cos(police.yaw);
    const fwdClear = raycastOptics2D(police.pos.x, police.pos.z, sinY, cosY, 0.52, 0.85);
    const lead = Math.max(0, fwdClear - 0.08);
    const ox = police.pos.x + sinY * lead;
    const oz = police.pos.z + cosY * lead;
    return hasLineOfSight(ox, oz, target.pos.x, target.pos.z, target.crouching);
  }

  function markHiderFound(policeEntity, hiderEntity, viaMainFlash = false, fromServer = false) {
    if (!hiderEntity || hiderEntity.caught || hiderEntity.isPolice) return;

    // In Online mode, send catch to server so every phone syncs authoritatively!
    if (isOnlineRoom() && !fromServer) {
      net.send({
        type: 'player_found',
        targetId: hiderEntity.id,
        policeId: policeEntity ? policeEntity.id : '',
        viaMainFlash: !!viaMainFlash,
      });
      return;
    }

    hiderEntity.setCaught();
    hiderEntity.flashLock = 0;
    game.caughtCount++;
    sfx.playCatch();
    if (hiderEntity.isHuman || (policeEntity && policeEntity.isHuman)) haptic([35, 25, 55]);

    const reason = viaMainFlash ? 'spotted in MAIN FLASH 🔦' : 'caught 🚨';
    showEventToast(`🚨 ${hiderEntity.name} was ${reason} by ${policeEntity ? policeEntity.name : 'Police'}!`, 2400);

    postChatMessage('police_found', null, `👻 ${hiderEntity.name} was found and joined Police & Found chat!`, true);

    const remaining = updateAliveHUD();
    if (hiderEntity.isHuman && remaining > 0) {
      dom.controlsLayer.classList.add('hidden');
      dom.spectatorBar.classList.remove('hidden');
      dom.flashLockBar.classList.add('hidden');
      syncChatChannelUI();
      postChatMessage('police_found', null, '🔒 You were FOUND! Your Chat & Voice switched to Police & Found (Safe Hiders can no longer hear you).', true);
      cycleSpectator();
    }
    // Re-sync live WebRTC voice peers immediately so found player drops Safe Hiders & joins Police!
    if (isOnlineRoom()) syncOnlineVoiceChannel();

    if (!isOnlineRoom() && remaining <= 0) endMatch(true);
  }

  function attemptCatch(policeEntity) {
    if (policeEntity.catchCooldown > 0 || game.phase === 'hide_light') return false;
    let closest = null;
    let bestDist = CONFIG.CATCH_RANGE;

    for (const p of game.players) {
      if (p.isPolice || p.caught) continue;
      const dist = policeEntity.pos.distanceTo(p.pos);
      if (dist < bestDist && hasLineOfSight(policeEntity.pos.x, policeEntity.pos.z, p.pos.x, p.pos.z, false)) {
        bestDist = dist;
        closest = p;
      }
    }
    if (!closest) return false;
    policeEntity.catchCooldown = 0.65;
    markHiderFound(policeEntity, closest, false);
    return true;
  }

  function updateTwoZoneFlashDetection(dt) {
    const police = game.police;
    if (!police || app.mode !== 'playing') return;

    let anyLocked = false;
    let strongestTarget = null;
    let maxLockRatio = 0;

    for (const p of game.players) {
      if (p.isPolice || p.caught) continue;

      const hitByMainFlash =
        game.phase === 'find_dark' &&
        isTargetInFlashZone(police, p, CONFIG.MAIN_FLASH_RANGE, CONFIG.MAIN_FLASH_HALF_ANGLE);

      if (hitByMainFlash) {
        p.flashLock += dt;
        anyLocked = true;
        const ratio = Math.min(1, p.flashLock / CONFIG.FLASH_LOCK_TIME);
        if (ratio > maxLockRatio) {
          maxLockRatio = ratio;
          strongestTarget = p;
        }
        if (p.flashLock >= CONFIG.FLASH_LOCK_TIME) {
          const canReportCatch = !isOnlineRoom() || police.isHuman || (police.isBot && app.currentRoom.isHost);
          if (canReportCatch) {
            markHiderFound(police, p, true);
            if (app.mode !== 'playing') return;
          }
        }
      } else {
        p.flashLock = Math.max(0, p.flashLock - dt * 2.4);
      }
    }

    // Update Real-Life Optics Raycasted Beams (blocked cleanly by all walls & furniture!)
    updatePoliceOpticsBeams(anyLocked);

    // Show unmistakable HUD Lock Bar + Sonar Audio for Police & targeted Hider!
    const humanRelevant =
      strongestTarget &&
      game.human &&
      (game.human.isPolice || strongestTarget.isHuman);

    if (humanRelevant) {
      dom.flashLockBar.classList.remove('hidden');
      dom.flashLockTxt.textContent = game.human.isPolice
        ? `🔴 MAIN FLASH ON ${strongestTarget.name.toUpperCase()}!`
        : '🔴 HIT BY POLICE MAIN FLASH — MOVE!';
      dom.flashLockFill.style.width = `${Math.round(maxLockRatio * 100)}%`;

      game.flashPingTimer -= dt;
      if (game.flashPingTimer <= 0) {
        sfx.playFlashPing(maxLockRatio);
        game.flashPingTimer = 0.14;
      }
    } else {
      dom.flashLockBar.classList.add('hidden');
    }
  }

  function cycleSpectator() {
    // Found Hiders ONLY spectate the Police (never safe Hiders, preventing info leaks!)
    const target = game.police;
    if (!target) return;
    dom.spectateTarget.textContent = `👮 ${target.name}`;
    game.cameraYaw = target.yaw + Math.PI;
    game.cameraPitch = 0.42;
  }

  /* =========================================================
     Input System (Sensitivity-Scaled Mouse Look + Touch Controls)
     ========================================================= */
  const input = {
    keys: new Set(),
    joyX: 0,
    joyY: 0,
    joyTouchId: null,
    joyOriginX: 0,
    joyOriginY: 0,
    aimTouchId: null,
    aimLastX: 0,
    aimLastY: 0,
    mouseDragging: false,
    mouseLastX: 0,
    mouseLastY: 0,
    lobbySpinning: false,
    lobbyLastX: 0,
  };

  function isHumanGivingMoveInput() {
    if (Math.hypot(input.joyX, input.joyY) > 0.08) return true;
    return (
      input.keys.has('w') || input.keys.has('arrowup') ||
      input.keys.has('s') || input.keys.has('arrowdown') ||
      input.keys.has('a') || input.keys.has('arrowleft') ||
      input.keys.has('d') || input.keys.has('arrowright')
    );
  }

  function rotateCamera(dx, dy, baseSens = 0.004) {
    // While spectating, camera stays locked smoothly behind the spectated character's back!
    if (game.human && game.human.caught) return;
    const sens = baseSens * settings.sensitivity;
    const ySign = settings.invertY ? -1 : 1;
    game.cameraYaw -= dx * sens;
    // Allow tilting camera higher / looking up into the sky, trees, Sun & Moon!
    game.cameraPitch = Math.max(-0.26, Math.min(1.32, game.cameraPitch + dy * sens * 0.72 * ySign));
    // When Police is standing still, rotating the camera aims the torch smoothly 360°.
    // When moving with Joystick / WASD, the character faces the 360° movement direction instead!
    if (game.human && !game.human.caught && game.human.isPolice && !isHumanGivingMoveInput()) {
      game.human.yaw = game.cameraYaw + Math.PI;
    }
  }

  // Lobby Standing Character Spin (supports both native landscape & auto-rotated landscape!)
  dom.lobbySpinZone.addEventListener('mousedown', (e) => {
    input.lobbySpinning = true;
    input.lobbyLastX = toStageCoords(e.clientX, e.clientY).x;
  });
  dom.lobbySpinZone.addEventListener('touchstart', (e) => {
    input.lobbySpinning = true;
    input.lobbyLastX = toStageCoords(e.touches[0].clientX, e.touches[0].clientY).x;
  }, { passive: true });
  window.addEventListener('mousemove', (e) => {
    if (app.mode === 'home' && input.lobbySpinning) {
      const sx = toStageCoords(e.clientX, e.clientY).x;
      lobbySpinYaw += (sx - input.lobbyLastX) * 0.012;
      input.lobbyLastX = sx;
      return;
    }
    if (app.mode !== 'playing') return;
    if (game.pointerLocked) {
      rotateCamera(e.movementX || 0, e.movementY || 0, 0.0032);
    } else if (input.mouseDragging) {
      const pt = toStageCoords(e.clientX, e.clientY);
      const dx = pt.x - input.mouseLastX;
      const dy = pt.y - input.mouseLastY;
      input.mouseLastX = pt.x;
      input.mouseLastY = pt.y;
      rotateCamera(dx, dy, 0.006);
    }
  });
  window.addEventListener('touchmove', (e) => {
    if (app.mode === 'home' && input.lobbySpinning && e.touches[0]) {
      const sx = toStageCoords(e.touches[0].clientX, e.touches[0].clientY).x;
      lobbySpinYaw += (sx - input.lobbyLastX) * 0.014;
      input.lobbyLastX = sx;
    }
  }, { passive: true });
  window.addEventListener('mouseup', () => { input.lobbySpinning = false; input.mouseDragging = false; });
  window.addEventListener('touchend', () => { input.lobbySpinning = false; }, { passive: true });

  // Pointer Lock during Match
  document.addEventListener('click', (e) => {
    if (app.mode !== 'playing') return;
    if (game.chatOpen || !dom.modalSettings.classList.contains('hidden') || !dom.hudEditor.classList.contains('hidden')) return;
    if (e.target.closest('button, input, .modal-backdrop, .hud-editor, .comms-widget, .landscape-kbd')) return;
    if (document.pointerLockElement !== renderer.domElement && renderer.domElement.requestPointerLock) {
      try {
        const p = renderer.domElement.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    }
  });

  window.addEventListener('contextmenu', (e) => {
    if (app.mode === 'playing') e.preventDefault();
  });

  document.addEventListener('pointerlockchange', () => {
    game.pointerLocked = document.pointerLockElement === renderer.domElement;
    updateMouseLockHint();
  });

  window.addEventListener('mousedown', (e) => {
    if (app.mode !== 'playing' || game.pointerLocked) return;
    if (e.target.closest('button, input, .modal-backdrop, .hud-editor')) return;
    const pt = toStageCoords(e.clientX, e.clientY);
    input.mouseDragging = true;
    input.mouseLastX = pt.x;
    input.mouseLastY = pt.y;
  });

  // Mobile Joystick Touch (mapped cleanly into logical landscape stage!)
  dom.joystickZone.addEventListener('touchstart', (e) => {
    if (input.joyTouchId !== null) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    input.joyTouchId = t.identifier;
    const rect = dom.joystickBase.getBoundingClientRect();
    const orig = toStageCoords(rect.left + rect.width / 2, rect.top + rect.height / 2);
    input.joyOriginX = orig.x;
    input.joyOriginY = orig.y;
    updateJoystick(t.clientX, t.clientY);
  }, { passive: false });

  dom.joystickZone.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === input.joyTouchId) {
        e.preventDefault();
        updateJoystick(t.clientX, t.clientY);
      }
    }
  }, { passive: false });

  function resetJoystick(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === input.joyTouchId) {
        input.joyTouchId = null;
        input.joyX = 0;
        input.joyY = 0;
        dom.joystickKnob.style.transform = 'translate3d(0, 0, 0)';
      }
    }
  }
  dom.joystickZone.addEventListener('touchend', resetJoystick, { passive: true });
  dom.joystickZone.addEventListener('touchcancel', resetJoystick, { passive: true });

  function updateJoystick(cx, cy) {
    const pt = toStageCoords(cx, cy);
    const { w, h } = getStageSize();
    const minDim = Math.min(w, h);
    const screenFactor = minDim < 420 ? 0.86 : minDim < 560 ? 0.94 : 1.0;
    const maxR = 42 * (settings.joystickSize / 100) * screenFactor;
    let dx = pt.x - input.joyOriginX;
    let dy = pt.y - input.joyOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    input.joyX = dx / maxR;
    input.joyY = dy / maxR;
    dom.joystickKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }

  // Mobile Aim Touch (mapped into logical landscape stage!)
  dom.aimZone.addEventListener('touchstart', (e) => {
    if (input.aimTouchId !== null) return;
    if (e.target.closest('button, input, .hud-draggable, .comms-widget')) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    const pt = toStageCoords(t.clientX, t.clientY);
    input.aimTouchId = t.identifier;
    input.aimLastX = pt.x;
    input.aimLastY = pt.y;
  }, { passive: false });

  dom.aimZone.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === input.aimTouchId) {
        e.preventDefault();
        const pt = toStageCoords(t.clientX, t.clientY);
        const dx = pt.x - input.aimLastX;
        const dy = pt.y - input.aimLastY;
        input.aimLastX = pt.x;
        input.aimLastY = pt.y;
        rotateCamera(dx, dy, 0.0078);
      }
    }
  }, { passive: false });

  // iOS Safari: unlock Web Audio on first touch, attempt landscape lock, & unlock remote voice audio!
  const unlockOnce = () => {
    sfx.unlockIOS();
    if (net) {
      net.setAudioContext(sfx.init());
      net.unlockRemoteAudio();
    }
    tryLockLandscape();
    window.removeEventListener('touchstart', unlockOnce);
    window.removeEventListener('pointerdown', unlockOnce);
  };
  window.addEventListener('touchstart', unlockOnce, { passive: true });
  window.addEventListener('pointerdown', unlockOnce, { passive: true });

  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) lastTime = performance.now();
  });

  function resetAim(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === input.aimTouchId) input.aimTouchId = null;
    }
  }
  dom.aimZone.addEventListener('touchend', resetAim, { passive: true });
  dom.aimZone.addEventListener('touchcancel', resetAim, { passive: true });

  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (app.mode !== 'playing') return;
    if (!dom.modalSettings.classList.contains('hidden')) return;

    // While typing in chat box, let user type freely without moving!
    if (document.activeElement === dom.chatInput) {
      if (e.key === 'Escape') toggleChatComposer(false);
      return;
    }

    const k = e.key.toLowerCase();
    if (k === 't') {
      e.preventDefault();
      toggleChatComposer(true);
      return;
    } else if (k === 'm') {
      e.preventDefault();
      toggleMic();
      return;
    }

    input.keys.add(k);

    if (e.code === 'Space') {
      e.preventDefault();
      if (game.human && !game.human.caught) game.human.jump();
    } else if (k === 'f') {
      if (game.human && !game.human.caught && game.human.hasTorch) game.human.setTorch(!game.human.torchOn);
    } else if (k === 'e' || k === 'c' || e.key === 'Shift') {
      handleSpecialAction();
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));

  function handleSpecialAction() {
    if (!game.human || game.human.caught || game.human.isPolice) return;
    if (game.human.crouching) {
      if (canStandUp(game.human)) game.human.crouching = false;
      else showEventToast('Too tight to stand up here!', 1200);
    } else {
      game.human.crouching = true;
    }
    syncSpecialUI();
  }

  /* =========================================================
     UI Event Bindings
     ========================================================= */
  function bindUIEvents() {
    // Home Navigation & Fullscreen Toggles
    if (dom.btnFullscreen) {
      dom.btnFullscreen.addEventListener('click', () => { sfx.playClick(); toggleAppFullscreen(); });
    }
    if (dom.btnIngameFs) {
      dom.btnIngameFs.addEventListener('click', (e) => { e.stopPropagation(); sfx.playClick(); toggleAppFullscreen(); });
    }
    dom.btnOpenCustomize.addEventListener('click', () => { renderWardrobe(); openDrawer(dom.drawerCustomize); });
    dom.btnOpenShop.addEventListener('click', () => { renderShop(); openDrawer(dom.drawerShop); });
    dom.btnOpenSettings.addEventListener('click', () => { syncSettingsUI(); dom.modalSettings.classList.remove('hidden'); sfx.playClick(); });
    dom.btnOpenControlsQuick.addEventListener('click', () => { syncSettingsUI(); openHudEditor(); sfx.playClick(); });
    dom.btnOpenRewards.addEventListener('click', () => { syncHomeUI(); dom.modalRewards.classList.remove('hidden'); sfx.playClick(); });
    dom.btnEditProfile.addEventListener('click', () => { syncHomeUI(); dom.modalRewards.classList.remove('hidden'); sfx.playClick(); });

    // Close drawers & modals
    document.querySelectorAll('[data-close-drawer]').forEach((b) => {
      b.addEventListener('click', () => closeAllDrawers());
    });
    document.querySelectorAll('[data-close-modal]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.closeModal === 'modal-rewards') commitProfileName(true);
        document.getElementById(b.dataset.closeModal).classList.add('hidden');
      });
    });

    // Wardrobe & Shop Tabs
    dom.wardrobeCats.querySelectorAll('.dtab').forEach((tab) => {
      tab.addEventListener('click', () => {
        dom.wardrobeCats.querySelectorAll('.dtab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        app.wardrobeCat = tab.dataset.cat;
        renderWardrobe();
      });
    });

    dom.shopCats.querySelectorAll('.dtab').forEach((tab) => {
      tab.addEventListener('click', () => {
        dom.shopCats.querySelectorAll('.dtab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        app.shopCat = tab.dataset.cat;
        renderShop();
      });
    });

    dom.btnRandomOwned.addEventListener('click', () => {
      Object.keys(COSMETICS).forEach((cat) => {
        const owned = profile.unlocked[cat];
        if (owned && owned.length) {
          profile.equipped[equipKeyForCat(cat)] = owned[Math.floor(Math.random() * owned.length)];
        }
      });
      saveProfile();
      sfx.playClick();
      syncHomeUI();
      rebuildStandingLobbyCharacter(true);
      renderWardrobe();
    });

    dom.btnShopGift.addEventListener('click', () => {
      profile.coins += 250;
      saveProfile();
      sfx.playBuy();
      syncHomeUI();
      showGlobalToast('🎁 Claimed +250 Bonus Coins!');
    });

    // Profile Name & Daily Reward
    dom.profileNameInput.addEventListener('input', () => commitProfileName(false));
    dom.profileNameInput.addEventListener('change', () => commitProfileName(true));
    dom.profileNameInput.addEventListener('blur', () => commitProfileName(true));
    dom.profileNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitProfileName(true);
        dom.profileNameInput.blur();
      }
    });

    dom.btnClaimDaily.addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      if (profile.dailyClaimedDate === today) return;
      profile.dailyClaimedDate = today;
      profile.coins += 200;
      profile.gems += 10;
      saveProfile();
      sfx.playBuy();
      syncHomeUI();
      showGlobalToast('🎁 Daily Drop Claimed: +200 Coins & +10 Gems!');
    });

    // Environment / Map Selector Bindings (Home, Create Room, Staging)
    dom.homeMapPicker.querySelectorAll('[data-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        app.selectedMap = btn.dataset.map;
        dom.homeMapPicker.querySelectorAll('[data-map]').forEach((b) => b.classList.toggle('active', b === btn));
        sfx.playClick();
      });
    });

    dom.createMapRow.querySelectorAll('[data-create-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        app.createRoomMap = btn.dataset.createMap;
        dom.createMapRow.querySelectorAll('[data-create-map]').forEach((b) => b.classList.toggle('active', b === btn));
        sfx.playClick();
      });
    });

    dom.stagingMapRow.querySelectorAll('[data-st-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!app.currentRoom.isHost) return;
        const mapId = btn.dataset.stMap;
        app.currentRoom.map = mapId;
        app.selectedMap = mapId;
        dom.stagingMapRow.querySelectorAll('[data-st-map]').forEach((b) => b.classList.toggle('active', b === btn));
        dom.homeMapPicker.querySelectorAll('[data-map]').forEach((b) => b.classList.toggle('active', b.dataset.map === mapId));
        if (isOnlineRoom()) {
          net.send({ type: 'update_room_settings', map: mapId });
        } else {
          const mapInfo = MAPS[mapId] || MAPS.mansion;
          dom.stagingRoomBadge.textContent = app.currentRoom.type === 'private' ? `🔒 PRIVATE • ${mapInfo.name.toUpperCase()}` : `🌐 PUBLIC • ${mapInfo.name.toUpperCase()}`;
          loadEnvironment(mapId);
        }
        sfx.playClick();
      });
    });

    // PLAY (Online Quick Match if connected to Server, else Local Solo Bots!)
    dom.btnHomePlay.addEventListener('click', () => {
      sfx.playClick();
      requestAppFullscreen();
      if (net && net.connected) {
        net.send({
          type: 'quick_play',
          name: profile.name,
          cosmetics: profile.equipped,
          rolePref: staging.preferredRole,
          map: app.selectedMap,
        });
        return;
      }
      enterStagingRoom({
        online: false,
        type: 'public',
        map: app.selectedMap,
        code: generateRoomCode(),
        password: '',
        host: profile.name,
        isHost: true,
        maxPlayers: 10,
        rounds: 3,
        fillBots: true,
      });
    });

    dom.btnHomeJoin.addEventListener('click', () => {
      sfx.playClick();
      closeAllDrawers();
      app.createRoomMap = app.selectedMap;
      dom.createMapRow.querySelectorAll('[data-create-map]').forEach((b) => b.classList.toggle('active', b.dataset.createMap === app.createRoomMap));
      dom.createRoomCode.textContent = generateRoomCode();
      dom.joinError.classList.add('hidden');
      dom.modalParty.classList.remove('hidden');
    });

    dom.partyTabs.querySelectorAll('.seg-tab').forEach((t) => {
      t.addEventListener('click', () => {
        dom.partyTabs.querySelectorAll('.seg-tab').forEach((x) => x.classList.remove('active'));
        t.classList.add('active');
        const isCreate = t.dataset.ptab === 'create';
        dom.panelCreateRoom.classList.toggle('hidden', !isCreate);
        dom.panelJoinRoom.classList.toggle('hidden', isCreate);
      });
    });

    dom.btnRegenCode.addEventListener('click', () => {
      dom.createRoomCode.textContent = generateRoomCode();
      sfx.playClick();
    });

    dom.btnCopyCode.addEventListener('click', () => {
      const code = dom.createRoomCode.textContent;
      const pass = dom.createRoomPass.value.trim();
      const text = `Join my Night Stumble room! Code: ${code} | Password: ${pass}`;
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
      showGlobalToast(`📋 Copied Room Code ${code}!`);
    });

    dom.createMaxPlayers.addEventListener('input', () => {
      dom.createMaxVal.textContent = dom.createMaxPlayers.value;
    });

    dom.btnCreateRoomGo.addEventListener('click', () => {
      const code = dom.createRoomCode.textContent.trim().toUpperCase();
      const password = dom.createRoomPass.value.trim();
      const maxPlayers = Number(dom.createMaxPlayers.value);
      const fillBots = dom.createFillBots.checked;
      sfx.playBuy();

      if (net && net.connected) {
        net.send({
          type: 'create_room',
          code,
          password,
          map: app.createRoomMap,
          maxPlayers,
          rounds: 3,
          fillBots,
          name: profile.name,
          cosmetics: profile.equipped,
          rolePref: staging.preferredRole,
        });
        return;
      }

      const room = { online: false, code, password, map: app.createRoomMap, host: profile.name, isHost: true, maxPlayers, rounds: 3, fillBots, type: 'private' };
      saveRoomRecord(room);
      enterStagingRoom(room);
    });

    dom.btnJoinRoomGo.addEventListener('click', () => {
      const code = dom.joinRoomCode.value.trim().toUpperCase();
      const pass = dom.joinRoomPass.value.trim();

      if (net && net.connected) {
        dom.joinError.classList.add('hidden');
        net.send({
          type: 'join_room',
          code,
          password: pass,
          name: profile.name,
          cosmetics: profile.equipped,
          rolePref: staging.preferredRole,
        });
        return;
      }

      const rooms = loadRoomsMap();
      const found = rooms[code];
      if (!found) {
        dom.joinError.textContent = `Room "${code || '(empty)'}" not found. Check the code or try NS-2026!`;
        dom.joinError.classList.remove('hidden');
        return;
      }
      if (found.password && found.password !== pass) {
        dom.joinError.textContent = 'Incorrect room password!';
        dom.joinError.classList.remove('hidden');
        return;
      }
      dom.joinError.classList.add('hidden');
      sfx.playBuy();
      enterStagingRoom(Object.assign({}, found, { online: false, type: 'private', isHost: false }));
    });

    // Settings Controls
    dom.setSens.addEventListener('input', () => {
      settings.sensitivity = Number(dom.setSens.value);
      dom.setSensVal.textContent = `${settings.sensitivity.toFixed(1)}×`;
      saveSettings();
    });
    dom.setInvertY.addEventListener('change', () => { settings.invertY = dom.setInvertY.checked; saveSettings(); });
    dom.setJoySize.addEventListener('input', () => {
      settings.joystickSize = Number(dom.setJoySize.value);
      dom.setJoyVal.textContent = `${settings.joystickSize}%`;
      applyHUDLayoutToControls();
      saveSettings();
    });
    dom.setBtnScale.addEventListener('input', () => {
      settings.buttonScale = Number(dom.setBtnScale.value);
      dom.setBtnVal.textContent = `${settings.buttonScale}%`;
      applyHUDLayoutToControls();
      saveSettings();
    });
    dom.setSound.addEventListener('change', () => { settings.sound = dom.setSound.checked; saveSettings(); });

    if (dom.btnReconnectServer && dom.setServerUrl) {
      dom.btnReconnectServer.addEventListener('click', () => {
        settings.serverUrl = dom.setServerUrl.value.trim();
        saveSettings();
        if (net) {
          net.connect(settings.serverUrl);
          showGlobalToast(settings.serverUrl ? `Connecting to ${settings.serverUrl}...` : 'Auto-detecting Online Server...');
        }
      });
    }

    dom.gfxQualityRow.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.graphics = btn.dataset.gfx;
        saveSettings();
        applyGraphicsSettings();
        syncSettingsUI();
      });
    });

    document.querySelectorAll('[data-hud-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.hudLayout = JSON.parse(JSON.stringify(HUD_PRESETS[btn.dataset.hudPreset]));
        saveSettings();
        applyHUDLayoutToControls();
        showGlobalToast(`Applied ${btn.textContent} layout!`);
      });
    });

    dom.btnOpenHudEditor.addEventListener('click', openHudEditor);
    dom.btnHudReset.addEventListener('click', () => {
      tempHudLayout = JSON.parse(JSON.stringify(HUD_PRESETS.right));
      syncHudEditorProxies();
    });
    dom.btnHudSave.addEventListener('click', () => {
      settings.hudLayout = tempHudLayout;
      saveSettings();
      applyHUDLayoutToControls();
      dom.hudEditor.classList.add('hidden');
      showGlobalToast('✓ Button layout saved!');
    });

    dom.btnResetSettings.addEventListener('click', () => {
      Object.assign(settings, defaultSettings());
      saveSettings();
      syncSettingsUI();
      applyGraphicsSettings();
      applyHUDLayoutToControls();
      showGlobalToast('Settings reset to default');
    });
    dom.btnSaveSettings.addEventListener('click', () => dom.modalSettings.classList.add('hidden'));

    // Staging & In-Game Controls
    dom.rolePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        dom.rolePills.forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        staging.preferredRole = pill.dataset.role;
        if (isOnlineRoom()) {
          net.send({ type: 'update_prefs', rolePref: staging.preferredRole });
        } else {
          if (staging.members[0]) staging.members[0].rolePref = staging.preferredRole;
          renderStagingRoster();
        }
      });
    });

    // Staging Settings & Host Start Authority
    dom.stMaxPlayers.addEventListener('input', () => {
      if (!app.currentRoom.isHost) return;
      app.currentRoom.maxPlayers = Number(dom.stMaxPlayers.value);
      dom.stMaxVal.textContent = String(app.currentRoom.maxPlayers);
      if (isOnlineRoom()) {
        net.send({ type: 'update_room_settings', maxPlayers: app.currentRoom.maxPlayers });
      } else {
        buildStagingMembers();
        staging.joinProgress = Math.min(staging.joinProgress, app.currentRoom.maxPlayers);
        renderStagingRoster();
      }
    });

    dom.stRounds.addEventListener('input', () => {
      if (!app.currentRoom.isHost) return;
      app.currentRoom.rounds = Number(dom.stRounds.value);
      dom.stRoundsVal.textContent = String(app.currentRoom.rounds);
      if (isOnlineRoom()) {
        net.send({ type: 'update_room_settings', rounds: app.currentRoom.rounds });
      }
    });

    dom.btnStagingSettings.addEventListener('click', () => {
      syncSettingsUI();
      dom.modalSettings.classList.remove('hidden');
      sfx.playClick();
    });

    dom.btnLeaveStaging.addEventListener('click', goToStandingHome);
    dom.btnStartNow.addEventListener('click', () => {
      if (!app.currentRoom.isHost) {
        showGlobalToast(`⏳ Only the Host (${app.currentRoom.host}) can start the match!`);
        return;
      }
      if (isOnlineRoom()) {
        net.send({ type: 'start_match' });
      } else {
        startMatch();
      }
    });

    // In-Game Role-Isolated Comms Controls (Multi-touch friendly on Mobile + Desktop!)
    let lastCommsTouchAt = 0;
    function bindCommsTap(btn, handler) {
      if (!btn) return;
      btn.addEventListener('touchstart', (e) => {
        e.stopPropagation();
      }, { passive: true });
      btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        e.stopPropagation();
        lastCommsTouchAt = performance.now();
        handler();
      }, { passive: false });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (performance.now() - lastCommsTouchAt < 450) return;
        handler();
      });
    }

    bindCommsTap(dom.btnToggleChat, () => toggleChatComposer());
    bindCommsTap(dom.btnCloseChat, () => toggleChatComposer(false));
    bindCommsTap(dom.btnMicToggle, () => toggleMic());
    bindCommsTap(dom.btnSpeakerToggle, () => toggleSpeaker());

    // Mobile-safe Chat Send: pointerdown with preventDefault prevents keyboard blur from swallowing the tap!
    if (dom.btnChatSend) {
      dom.btnChatSend.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        sendHumanChat(dom.chatInput.value);
      });
    }
    dom.chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        sendHumanChat(dom.chatInput.value);
      }
    });
    dom.chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendHumanChat(dom.chatInput.value);
    });

    // Multi-touch safe action buttons: fires immediately on touchstart even while dragging the joystick!
    let lastTouchActionAt = 0;
    function bindHudAction(btn, handler) {
      if (!btn) return;
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        lastTouchActionAt = performance.now();
        btn.classList.add('pressed');
        handler();
      }, { passive: false });
      const clearPressed = () => btn.classList.remove('pressed');
      btn.addEventListener('touchend', clearPressed, { passive: true });
      btn.addEventListener('touchcancel', clearPressed, { passive: true });
      btn.addEventListener('mousedown', (e) => {
        if (performance.now() - lastTouchActionAt < 500) return;
        e.stopPropagation();
        handler();
      });
    }

    bindHudAction(dom.btnTorch, () => {
      if (game.human && !game.human.caught && game.human.hasTorch) game.human.setTorch(!game.human.torchOn);
    });
    bindHudAction(dom.btnJump, () => {
      if (game.human && !game.human.caught) game.human.jump();
    });
    bindHudAction(dom.btnSpecial, () => {
      handleSpecialAction();
    });
    dom.btnIngameSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      if (document.pointerLockElement) document.exitPointerLock();
      syncSettingsUI();
      dom.modalSettings.classList.remove('hidden');
    });
    dom.btnExit.addEventListener('click', goToStandingHome);

    dom.btnPlayAgain.addEventListener('click', () => {
      if (isOnlineRoom()) {
        dom.resultScreen.classList.add('hidden');
        dom.stagingScreen.classList.remove('hidden');
        app.mode = 'staging';
        net.send({ type: 'update_prefs', rolePref: staging.preferredRole });
      } else {
        enterStagingRoom(app.currentRoom);
      }
    });
    dom.btnBackHome.addEventListener('click', goToStandingHome);
  }

  /* =========================================================
     AI Controllers
     ========================================================= */
  function updateAIHider(bot, dt) {
    const police = game.police;
    const distToPolice = police ? bot.pos.distanceTo(police.pos) : 99;
    const policeSeesMe =
      game.phase === 'find_dark' &&
      police &&
      distToPolice < 6.4 &&
      hasLineOfSight(police.pos.x, police.pos.z, bot.pos.x, bot.pos.z, bot.crouching);

    let moveX = 0, moveZ = 0;

    if ((policeSeesMe && distToPolice < 5.0) || bot.aiPanicTimer > 0) {
      if (policeSeesMe) bot.aiPanicTimer = 2.0;
      else bot.aiPanicTimer -= dt;
      if (canStandUp(bot)) bot.crouching = false;
      const fx = bot.pos.x - police.pos.x, fz = bot.pos.z - police.pos.z;
      const len = Math.hypot(fx, fz) || 1;
      moveX = fx / len + Math.sin(bot.animSeed * 3 + game.elapsedMatch * 2) * 0.45;
      moveZ = fz / len + Math.cos(bot.animSeed * 3 + game.elapsedMatch * 2) * 0.45;
      if (bot.onGround && Math.random() < dt * 0.85) bot.jump();
    } else if (bot.aiHidingSpot) {
      const dx = bot.aiHidingSpot.x - bot.pos.x;
      const dz = bot.aiHidingSpot.z - bot.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.78) {
        moveX = dx / dist;
        moveZ = dz / dist;
        if (bot.aiHidingSpot.needsCrouch && dist < 3.4) bot.crouching = true;
        else if (canStandUp(bot)) bot.crouching = false;
      } else {
        bot.crouching = bot.aiHidingSpot.needsCrouch || bot.crouching;
      }
    }

    if (Math.hypot(moveX, moveZ) > 0.1) {
      if (bot.pos.distanceTo(bot.prevPos) < dt * 0.6) {
        bot.aiStuckTimer += dt;
        if (bot.aiStuckTimer > 0.35) {
          const sx = -moveZ * bot.aiStrafeDir, sz = moveX * bot.aiStrafeDir;
          moveX = moveX * 0.25 + sx * 0.95;
          moveZ = moveZ * 0.25 + sz * 0.95;
          if (bot.aiStuckTimer > 1.3) { bot.aiStrafeDir *= -1; bot.aiStuckTimer = 0; }
        }
      } else {
        bot.aiStuckTimer = Math.max(0, bot.aiStuckTimer - dt * 2);
      }
    }
    bot.prevPos.copy(bot.pos);
    return { moveX, moveZ };
  }

  function updateAIPolice(bot, dt) {
    if (game.phase === 'hide_light') {
      bot.yaw += dt * 1.3;
      return { moveX: 0, moveZ: 0 };
    }
    if (!bot.torchOn) bot.setTorch(true, true);

    let targetHider = null, bestScore = Infinity;
    for (const p of game.players) {
      if (p.isPolice || p.caught) continue;
      const dist = bot.pos.distanceTo(p.pos);
      const dx = p.pos.x - bot.pos.x, dz = p.pos.z - bot.pos.z;
      let angDiff = Math.abs(Math.atan2(dx, dz) - bot.yaw);
      if (angDiff > Math.PI) angDiff = Math.PI * 2 - angDiff;
      const inCone = bot.torchOn && angDiff < 0.56;
      const maxSight = inCone ? (p.isHidden ? 8.5 : 14.5) : (p.isHidden ? 3.2 : 5.5);

      if (dist < maxSight && hasLineOfSight(bot.pos.x, bot.pos.z, p.pos.x, p.pos.z, p.crouching)) {
        if (dist < bestScore) { bestScore = dist; targetHider = p; }
      }
    }

    let moveX = 0, moveZ = 0;
    if (targetHider) {
      const dx = targetHider.pos.x - bot.pos.x, dz = targetHider.pos.z - bot.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      moveX = dx / len; moveZ = dz / len;
    } else {
      bot.aiTimer -= dt;
      if (!bot.aiTarget || bot.aiTimer <= 0 || Math.hypot(bot.aiTarget.x - bot.pos.x, bot.aiTarget.z - bot.pos.z) < 1.5) {
        const spot = hidingSpots[Math.floor(Math.random() * hidingSpots.length)];
        bot.aiTarget = { x: spot.x, z: spot.z };
        bot.aiTimer = 4.8;
      }
      const dx = bot.aiTarget.x - bot.pos.x, dz = bot.aiTarget.z - bot.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      moveX = dx / len; moveZ = dz / len;
    }

    if (Math.hypot(moveX, moveZ) > 0.1) {
      if (bot.pos.distanceTo(bot.prevPos) < dt * 0.6) {
        bot.aiStuckTimer += dt;
        if (bot.aiStuckTimer > 0.3) {
          const sx = -moveZ * bot.aiStrafeDir, sz = moveX * bot.aiStrafeDir;
          moveX = moveX * 0.25 + sx * 0.95; moveZ = moveZ * 0.25 + sz * 0.95;
          if (bot.aiStuckTimer > 1.2) { bot.aiStrafeDir *= -1; bot.aiTarget = null; bot.aiStuckTimer = 0; }
        }
      } else {
        bot.aiStuckTimer = Math.max(0, bot.aiStuckTimer - dt * 2);
      }
    }
    bot.prevPos.copy(bot.pos);
    return { moveX, moveZ };
  }

  /* =========================================================
     Main Animation & Simulation Loop
     ========================================================= */
  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const tSec = now * 0.001;

    if (app.mode === 'home') {
      updateStandingLobby(dt, tSec);
    } else if (app.mode === 'staging') {
      updateStaging(dt, tSec);
    } else if (app.mode === 'playing') {
      updateMatch(dt, tSec);
    } else {
      camera.position.set(Math.cos(tSec * 0.24) * 18, 10.2, Math.sin(tSec * 0.24) * 15);
      camera.lookAt(0, 1.2, 0);
      updateRoomLighting(dt, 0.85);
    }

    renderer.render(scene, camera);
  }

  function updateStandingLobby(dt, tSec) {
    scene.background.setHex(0x060918);
    scene.fog.color.setHex(0x060918);
    scene.fog.density = 0.032;
    // Shift camera smoothly right when a drawer opens so character stays centered in visible area!
    const targetCamX = app.drawerOpen && getStageSize().w > 640 ? 1.15 : 0;
    camera.position.lerp(new THREE.Vector3(targetCamX, 1.72, 4.45), Math.min(1, dt * 7));
    camera.lookAt(targetCamX * 0.65, 1.22, 0);

    if (lobbyRingOuter) lobbyRingOuter.rotation.z = tSec * 0.45;
    if (lobbyDust) lobbyDust.rotation.y = tSec * 0.06;

    if (lobbyAvatar) {
      if (!input.lobbySpinning) lobbySpinYaw += dt * 0.22;
      lobbyAvatar.root.rotation.y = lobbySpinYaw;

      // Cute breathing + celebration hop when equipping/buying items!
      let hopY = 0;
      if (lobbyCheerTimer > 0) {
        lobbyCheerTimer = Math.max(0, lobbyCheerTimer - dt);
        hopY = Math.sin((lobbyCheerTimer / 0.7) * Math.PI) * 0.48;
        lobbyAvatar.leftArm.rotation.z = 0.2 + Math.sin(tSec * 16) * 0.5;
        lobbyAvatar.rightArm.rotation.z = -0.2 - Math.sin(tSec * 16) * 0.5;
      } else {
        lobbyAvatar.leftArm.rotation.z = 0.2 + Math.sin(tSec * 2.2) * 0.05;
        lobbyAvatar.rightArm.rotation.z = -0.2 - Math.sin(tSec * 2.2) * 0.05;
      }
      lobbyAvatar.bodyPivot.position.y = hopY + Math.sin(tSec * 2.6) * 0.035;
      lobbyAvatar.headGroup.rotation.y = Math.sin(tSec * 1.1) * 0.14;
    }
  }

  function updateStaging(dt, tSec) {
    camera.position.set(Math.cos(tSec * 0.22) * 18, 10.5, Math.sin(tSec * 0.22) * 15);
    camera.lookAt(0, 1.2, 0);
    updateRoomLighting(dt, 0.92);

    // Online rooms receive live joins & host start directly from server.js!
    if (isOnlineRoom()) return;

    const maxP = app.currentRoom.maxPlayers || 10;
    const elapsed = CONFIG.LOBBY_COUNTDOWN - staging.countdown;
    const expected = Math.min(maxP, 1 + Math.floor((elapsed / 6.0) * (maxP - 1)));
    if (expected > staging.joinProgress) {
      staging.joinProgress = expected;
      renderStagingRoster();
    }

    if (!staging.settled) {
      staging.countdown -= dt;
      const whole = Math.max(0, Math.ceil(staging.countdown));
      if (whole !== staging.lastWholeSec) {
        staging.lastWholeSec = whole;
        updateStagingTimerUI();
        if (!app.currentRoom.isHost && whole <= 5 && whole > 0) sfx.playTick(whole <= 3);
      }
      if (staging.countdown <= 0) {
        staging.settled = true;
        staging.joinProgress = maxP;
        renderStagingRoster();
        if (app.currentRoom.isHost) {
          // Manual Start Authority: wait for Host / Player to finish settings and click START MATCH!
          updateStagingTimerUI();
        } else {
          // In Join mode, Host initiates match after players settle!
          showGlobalToast(`👑 Host (${app.currentRoom.host}) started the match!`);
          startMatch();
        }
      }
    }
  }

  function updateRoomLighting(dt, targetFactor) {
    game.lightFactor += (targetFactor - game.lightFactor) * Math.min(1, dt * 6.5);
    const lf = game.lightFactor;

    if (currentMapId === 'forest') {
      // FOREST DAY / NIGHT SOLAR & LUNAR CYCLE (Low-brightness Sun & ultra-dim Moon!)
      const isDay = app.mode !== 'playing' || game.phase === 'hide_light';
      const dayProgress =
        app.mode === 'playing' && game.phase === 'hide_light'
          ? Math.max(0, Math.min(1, 1 - game.phaseTimer / CONFIG.HIDE_LIGHT_DURATION))
          : 0.32;
      const nightProgress =
        app.mode === 'playing' && game.phase === 'find_dark'
          ? Math.max(0, Math.min(1, 1 - game.phaseTimer / CONFIG.FIND_DARK_DURATION))
          : 0.4;

      // Moving Sun arcs East -> High -> Setting West over the 10 seconds to visually show day time reducing!
      const sunAngle = 0.22 + dayProgress * (Math.PI - 0.34);
      const sunX = Math.cos(sunAngle) * 46;
      const sunY = Math.sin(sunAngle) * 30 - 1.5;
      const sunZ = -26;
      const sunElev = Math.max(0, Math.sin(sunAngle));

      if (sunGroup) {
        sunGroup.visible = lf > 0.04;
        sunGroup.position.set(sunX, Math.max(-4, sunY), sunZ);
      }
      if (sunLight) {
        sunLight.position.set(sunX, Math.max(2, sunY), sunZ);
        // Extremely controlled low-brightness daylight that dims smoothly as Sun sets!
        sunLight.intensity = lf * (0.28 + sunElev * 0.44);
      }

      // Ultra-dim Moon rises slowly across the starry sky during 60s Night!
      const moonAngle = 0.35 + nightProgress * (Math.PI - 0.7);
      const moonX = Math.cos(moonAngle) * 44;
      const moonY = Math.sin(moonAngle) * 28 + 2;
      const moonZ = -24;
      if (moonGroup) {
        moonGroup.visible = lf < 0.85;
        moonGroup.position.set(moonX, moonY, moonZ);
      }
      if (moonLight) {
        moonLight.position.set(moonX, moonY, moonZ);
        moonLight.intensity = 0.075 * (1 - lf * 0.6); // Extremely low moonlight brightness!
      }
      if (starField) {
        starField.material.opacity = Math.max(0.05, (1 - lf) * 0.85);
      }

      // Sky & Fog color transitions smoothly: Soft Dim Daylight -> Sunset Amber -> Deep Pitch Midnight!
      const sunsetFactor = isDay ? Math.pow(dayProgress, 2.2) : 0;
      const skyDay = new THREE.Color(0x283f59).lerp(new THREE.Color(0x4c2924), sunsetFactor);
      const skyNight = new THREE.Color(0x02050d);
      const skyCol = skyNight.clone().lerp(skyDay, lf);
      scene.background.copy(skyCol);
      scene.fog.color.copy(skyCol);
      scene.fog.density = 0.056 - lf * 0.036;

      // Very dim ambient at night (0.035), gentle soft ambient during day (0.42)
      hemiLight.intensity = 0.035 + lf * (0.22 + sunElev * 0.22);
    } else {
      // INDOOR NIGHT MANSION (Lights ON / Lights OFF)
      scene.background.setHex(0x060918);
      scene.fog.color.setHex(0x060918);
      hemiLight.intensity = 0.045 + lf * 0.72;
      moonLight.intensity = 0.03 + lf * 0.32;
      scene.fog.density = 0.068 - lf * 0.048;

      ceilingLights.forEach((l) => { l.intensity = lf * 0.88; });
      lampBulbMeshes.forEach((m) => { m.emissiveIntensity = lf * 1.8; });
      lampGlowSprites.forEach((s) => { s.material.opacity = lf * 0.55; });
    }

    // Smooth blended Outer Fading Spill Light + Brighter Precision Main Flash!
    if (opticsOuterMat) opticsOuterMat.opacity = 0.08 + (1 - lf) * 0.16;
    if (opticsInnerMat) opticsInnerMat.opacity = 0.22 + (1 - lf) * 0.34;
    if (game.police && game.police.rig) {
      if (game.police.rig.spillLight) game.police.rig.spillLight.intensity = 0.25 + (1 - lf) * 0.85;
      if (game.police.rig.spotLight) game.police.rig.spotLight.intensity = 3.2 + (1 - lf) * 6.0;
    }
  }

  /* =========================================================
     Exact Analytical 3D Multi-Ray Camera Collision
     Camera ALWAYS keeps player in view & NEVER clips through walls or objects!
     ========================================================= */
  function raycastBox3D(ox, oy, oz, dx, dy, dz, box, pad) {
    const minX = box.minX - pad, maxX = box.maxX + pad;
    const minY = box.minY - pad, maxY = box.maxY + pad;
    const minZ = box.minZ - pad, maxZ = box.maxZ + pad;

    const invX = Math.abs(dx) > 1e-6 ? 1 / dx : 1e12;
    const invY = Math.abs(dy) > 1e-6 ? 1 / dy : 1e12;
    const invZ = Math.abs(dz) > 1e-6 ? 1 / dz : 1e12;

    const tx1 = (minX - ox) * invX, tx2 = (maxX - ox) * invX;
    const ty1 = (minY - oy) * invY, ty2 = (maxY - oy) * invY;
    const tz1 = (minZ - oz) * invZ, tz2 = (maxZ - oz) * invZ;

    const tEnter = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2), Math.min(tz1, tz2));
    const tExit = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2), Math.max(tz1, tz2));

    if (tExit >= 0 && tEnter <= tExit && tEnter >= 0) return tEnter;
    return Infinity;
  }

  function computeSafeCameraArm(pivotX, pivotY, pivotZ, dirX, dirY, dirZ, maxDist) {
    let minHit = maxDist;
    const pad = 0.34;
    const halfW = CONFIG.ROOM_W / 2 - 0.55;
    const halfD = CONFIG.ROOM_D / 2 - 0.55;
    const maxH = CONFIG.WALL_H - 0.5;
    const minH = 0.50;

    // 1) Exact intersection with outer room bounds
    if (dirX > 1e-5) minHit = Math.min(minHit, (halfW - pivotX) / dirX);
    if (dirX < -1e-5) minHit = Math.min(minHit, (-halfW - pivotX) / dirX);
    if (dirZ > 1e-5) minHit = Math.min(minHit, (halfD - pivotZ) / dirZ);
    if (dirZ < -1e-5) minHit = Math.min(minHit, (-halfD - pivotZ) / dirZ);
    if (dirY > 1e-5) minHit = Math.min(minHit, (maxH - pivotY) / dirY);
    if (dirY < -1e-5) minHit = Math.min(minHit, (minH - pivotY) / dirY);

    // 2) Exact 5-ray frustum sweep against ALL solid objects/furniture (walls, wardrobes, shelves, pillars, crates!)
    const rightX = Math.cos(game.cameraYaw);
    const rightZ = -Math.sin(game.cameraYaw);
    const offsets = [
      [0, 0, 0],
      [rightX * 0.24, 0, rightZ * 0.24],
      [-rightX * 0.24, 0, -rightZ * 0.24],
      [0, 0.2, 0],
      [0, -0.18, 0],
    ];

    for (const box of colliders) {
      // Skip tiny floor-level obstacles below knee height; collide camera with all real objects!
      if (box.maxY < 0.7) continue;
      for (const [ox, oy, oz] of offsets) {
        const hit = raycastBox3D(pivotX + ox, pivotY + oy, pivotZ + oz, dirX, dirY, dirZ, box, pad);
        if (hit < minHit) minHit = hit;
      }
    }

    return Math.max(1.35, minHit - 0.22);
  }

  let netStateTimer = 0;
  let netBotTimer = 0;
  let netPhaseTimer = 0;

  function updateMatch(dt, tSec) {
    game.elapsedMatch += dt;
    if (roomDust) roomDust.rotation.y = tSec * 0.02;

    const online = isOnlineRoom();
    const isAuthority = !online || app.currentRoom.isHost;

    game.phaseTimer -= dt;
    if (game.phaseTimer <= 0 && isAuthority) {
      if (game.phase === 'hide_light') {
        enterFindDarkPhase();
      } else {
        if (game.round >= game.totalRounds) {
          if (online) net.send({ type: 'match_ended', policeWon: false });
          else endMatch(false);
          return;
        }
        game.round++;
        enterHideLightPhase(false);
      }
      if (online) {
        net.send({ type: 'phase_sync', phase: game.phase, phaseTimer: game.phaseTimer, round: game.round });
      }
    }

    if (online && isAuthority) {
      netPhaseTimer -= dt;
      if (netPhaseTimer <= 0) {
        netPhaseTimer = 1.0;
        net.send({ type: 'phase_sync', phase: game.phase, phaseTimer: game.phaseTimer, round: game.round });
      }
    }

    const secLeft = Math.max(0, Math.ceil(game.phaseTimer));
    dom.phaseTimer.textContent = `${String(Math.floor(secLeft / 60)).padStart(2, '0')}:${String(secLeft % 60).padStart(2, '0')}`;
    updateRoomLighting(dt, game.phase === 'hide_light' ? 1 : 0);

    if (policeZoneRing) {
      const hold = game.phase === 'hide_light';
      policeZoneRing.material.color.setHex(hold ? 0xfbbf24 : 0x60a5fa);
      policeZoneRing.material.opacity = hold ? 0.55 + Math.sin(tSec * 8) * 0.3 : 0.22;
    }

    let localMoving = false;
    const botBatch = [];

    for (const p of game.players) {
      if (p.caught) continue;
      if (p.catchCooldown > 0) p.catchCooldown -= dt;

      // Remote online friends (or bots on non-Host guest clients) smoothly interpolate from network packets!
      const isNetworkDriven = p.isRemote || (online && !isAuthority && p.isBot);
      let moveLen = 0;

      if (isNetworkDriven) {
        p.pos.lerp(p.netPos, Math.min(1, dt * 15));
        let diff = p.netYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 16);
        moveLen = p.netMoving ? 1.0 : 0.0;
      } else {
        let moveX = 0, moveZ = 0;
        if (p.isHuman && document.activeElement !== dom.chatInput) {
          let rawX = input.joyX, rawY = input.joyY;
          if (input.keys.has('w') || input.keys.has('arrowup')) rawY -= 1;
          if (input.keys.has('s') || input.keys.has('arrowdown')) rawY += 1;
          if (input.keys.has('a') || input.keys.has('arrowleft')) rawX -= 1;
          if (input.keys.has('d') || input.keys.has('arrowright')) rawX += 1;

          const mag = Math.hypot(rawX, rawY);
          if (mag > 0.08) {
            const clamp = Math.min(1, mag);
            const nx = (rawX / mag) * clamp, ny = (rawY / mag) * clamp;
            const sinY = Math.sin(game.cameraYaw), cosY = Math.cos(game.cameraYaw);
            moveX = nx * cosY + ny * sinY;
            moveZ = -nx * sinY + ny * cosY;
          }
        } else if (!p.isHuman && p.isPolice) {
          ({ moveX, moveZ } = updateAIPolice(p, dt));
        } else if (!p.isHuman) {
          ({ moveX, moveZ } = updateAIHider(p, dt));
        }

        if (p.isPolice && game.phase === 'hide_light') { moveX = 0; moveZ = 0; }

        const speed = p.crouching ? CONFIG.SPEED_CROUCH : p.isPolice ? CONFIG.SPEED_POLICE : CONFIG.SPEED_HIDER;
        moveLen = Math.hypot(moveX, moveZ);

        if (moveLen > 0.01) {
          const normX = moveLen > 1 ? moveX / moveLen : moveX;
          const normZ = moveLen > 1 ? moveZ / moveLen : moveZ;
          const res = resolveHorizontalCollisions(p, p.pos.x + normX * speed * dt, p.pos.z + normZ * speed * dt);
          p.pos.x = res.x;
          p.pos.z = res.z;

          const targetYaw = Math.atan2(normX, normZ);
          let diff = targetYaw - p.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.yaw += diff * Math.min(1, dt * 18);
        }

        resolveVerticalPhysics(p, dt);

        if (p.isHuman) localMoving = moveLen > 0.08;
        if (online && isAuthority && p.isBot) {
          botBatch.push({
            id: p.id,
            x: Number(p.pos.x.toFixed(2)),
            y: Number(p.pos.y.toFixed(2)),
            z: Number(p.pos.z.toFixed(2)),
            yaw: Number(p.yaw.toFixed(3)),
            crouching: p.crouching,
            torchOn: p.torchOn,
            moving: moveLen > 0.08,
            onGround: p.onGround,
          });
        }
      }

      p.isHidden = !p.isPolice && (Boolean(checkPlayerInHidingSpot(p)) || p.crouching);

      // Cute Stumble Guys Animation: Proper Knee-Bent Stealth Crouch + Bouncy Walk Cycle!
      p.squash += (1.0 - p.squash) * Math.min(1, dt * 11);
      const targetCrouch = p.crouching ? 1.0 : 0.0;
      p.crouchBlend += (targetCrouch - p.crouchBlend) * Math.min(1, dt * 13);
      const cb = p.crouchBlend;

      // Keep natural character proportions (no pancake squash — only jump/land bounce!)
      const curSY = THREE.MathUtils.lerp(p.rig.bodyPivot.scale.y, p.squash, Math.min(1, dt * 14));
      const curSXZ = 1 / Math.sqrt(Math.max(0.65, curSY));
      p.rig.bodyPivot.scale.set(curSXZ, curSY, curSXZ);

      // Proper crouched posture offsets: hips drop low, legs tuck into squat, torso hunches forward, head peeks up!
      const crouchHipDrop = -0.34 * cb;
      const crouchLegLift = 0.17 * cb;
      p.rig.leftLeg.position.y = 0.42 + crouchLegLift;
      p.rig.rightLeg.position.y = 0.42 + crouchLegLift;
      p.rig.leftLeg.rotation.z = 0.24 * cb;
      p.rig.rightLeg.rotation.z = -0.24 * cb;
      p.rig.headGroup.position.y = 1.24 - 0.08 * cb;
      p.rig.headGroup.position.z = 0.08 * cb;
      p.rig.headGroup.rotation.x = -0.34 * cb; // Look forward while hunched!

      if (moveLen > 0.08 && p.onGround) {
        const pace = p.crouching ? 10.5 : 16.5;
        p.walkPhase += dt * pace;
        const sw = Math.sin(p.walkPhase);
        const bounce = Math.abs(Math.sin(p.walkPhase)) * (p.crouching ? 0.045 : 0.13);

        const stepSign = sw >= 0 ? 1 : -1;
        if (stepSign !== p.lastStepSign) {
          p.lastStepSign = stepSign;
          if (p.isHuman) sfx.playFootstep(p.crouching);
        }

        const legSwing = p.crouching ? 0.48 : 0.98;
        const armSwing = p.crouching ? 0.36 : 0.92;
        const legCrouchPitch = -0.52 * cb;
        const armCrouchPitch = -0.62 * cb;

        p.rig.leftLeg.rotation.x = legCrouchPitch + sw * legSwing;
        p.rig.rightLeg.rotation.x = legCrouchPitch - sw * legSwing;
        p.rig.leftArm.rotation.x = armCrouchPitch - sw * armSwing;
        p.rig.leftArm.rotation.z = 0.25 + 0.12 * cb + Math.abs(sw) * 0.15;
        if (!p.isPolice) {
          p.rig.rightArm.rotation.x = armCrouchPitch + sw * armSwing;
          p.rig.rightArm.rotation.z = -0.25 - 0.12 * cb - Math.abs(sw) * 0.15;
        } else {
          p.rig.rightArm.rotation.x = sw * 0.08;
        }
        p.rig.bodyPivot.position.y = crouchHipDrop + bounce;
        p.rig.bodyPivot.rotation.z = sw * (p.crouching ? 0.07 : 0.125);
        p.rig.bodyPivot.rotation.x = 0.12 + 0.34 * cb;
        p.rig.headGroup.rotation.z = -sw * (p.crouching ? 0.05 : 0.09);
      } else {
        // Standing idle breathing OR Sneaky Crouched Idle Pose!
        const idleBreath = Math.sin(tSec * 2.8 + p.animSeed);
        const legBase = -0.52 * cb;
        const armBase = -0.62 * cb;

        p.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(p.rig.leftLeg.rotation.x, legBase, Math.min(1, dt * 12));
        p.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(p.rig.rightLeg.rotation.x, legBase, Math.min(1, dt * 12));
        p.rig.leftArm.rotation.x = THREE.MathUtils.lerp(p.rig.leftArm.rotation.x, armBase, Math.min(1, dt * 12));
        p.rig.leftArm.rotation.z = 0.2 + 0.14 * cb + idleBreath * 0.04;
        if (!p.isPolice) {
          p.rig.rightArm.rotation.x = THREE.MathUtils.lerp(p.rig.rightArm.rotation.x, armBase, Math.min(1, dt * 12));
          p.rig.rightArm.rotation.z = -0.2 - 0.14 * cb - idleBreath * 0.04;
        } else {
          p.rig.rightArm.rotation.x *= 0.78;
        }
        p.rig.bodyPivot.position.y = crouchHipDrop + idleBreath * 0.02 * (1 - cb * 0.5);
        p.rig.bodyPivot.rotation.z *= 0.78;
        p.rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(p.rig.bodyPivot.rotation.x, 0.42 * cb, Math.min(1, dt * 12));
        p.rig.headGroup.rotation.z *= 0.78;
      }

      if (p.isPolice && p.rig.sirenMat) {
        p.rig.sirenMat.color.setHex(Math.floor(tSec * 6) % 2 === 0 ? 0xef4444 : 0x3b82f6);
      }

      const shadowScale = Math.max(0.45, 1 - p.pos.y * 0.2);
      p.rig.shadowDisc.scale.set(shadowScale, shadowScale, 1);

      p.root.position.copy(p.pos);
      p.root.rotation.y = p.yaw;

      /* STRICT NAMEPLATE VISIBILITY RULES:
         1) Hiders CANNOT see each other's names before being found!
         2) Police can see Hider names ONLY when illuminated inside Police's flash! */
      if (p.isHuman) {
        p.nameSprite.visible = false;
      } else if (game.human) {
        if (game.human.isPolice) {
          p.nameSprite.visible = isTargetInFlashZone(
            game.human,
            p,
            CONFIG.OUTER_FLASH_RANGE,
            CONFIG.OUTER_FLASH_HALF_ANGLE
          );
        } else if (!game.human.caught) {
          if (p.isPolice) {
            const dPol = p.pos.distanceTo(game.human.pos);
            p.nameSprite.visible =
              dPol < 18 && hasLineOfSight(game.human.pos.x, game.human.pos.z, p.pos.x, p.pos.z, false);
          } else {
            p.nameSprite.visible = false;
          }
        } else {
          // Found Hider spectating Police sees Hider names ONLY when Police's flash hits them!
          p.nameSprite.visible = p.isPolice
            ? false
            : isTargetInFlashZone(game.police, p, CONFIG.OUTER_FLASH_RANGE, CONFIG.OUTER_FLASH_HALF_ANGLE);
        }
      }
    }

    // Send Local Player State (20Hz) & Host AI Bot States (14Hz) when Online!
    if (online && game.human && !game.human.caught) {
      netStateTimer -= dt;
      if (netStateTimer <= 0) {
        netStateTimer = 0.05;
        net.send({
          type: 'state',
          x: Number(game.human.pos.x.toFixed(2)),
          y: Number(game.human.pos.y.toFixed(2)),
          z: Number(game.human.pos.z.toFixed(2)),
          yaw: Number(game.human.yaw.toFixed(3)),
          crouching: game.human.crouching,
          torchOn: game.human.torchOn,
          moving: localMoving,
          onGround: game.human.onGround,
        });
      }
    }
    if (online && isAuthority && botBatch.length > 0) {
      netBotTimer -= dt;
      if (netBotTimer <= 0) {
        netBotTimer = 0.07;
        net.send({ type: 'bot_states', bots: botBatch });
      }
    }

    // Two-Zone Inner Main Flash Detection & Role-Isolated Comms (Chat + Voice)
    updateTwoZoneFlashDetection(dt);
    if (app.mode !== 'playing') return;
    if (!online) runAmbientAIChat(dt);
    updateVoiceComms(dt, tSec);

    if (game.human && !game.human.caught) {
      if (!game.human.isPolice) {
        dom.hudHiddenChip.classList.toggle('hidden', !game.human.isHidden);
        const dPol = game.police ? game.human.pos.distanceTo(game.police.pos) : 99;
        const danger = dPol < 6.5 && game.phase === 'find_dark';
        dom.screenFx.classList.toggle('danger', danger);
        if (danger) {
          game.heartbeatTimer -= dt;
          if (game.heartbeatTimer <= 0) {
            sfx.playHeartbeat();
            game.heartbeatTimer = Math.max(0.45, (dPol / 6.5) * 0.95);
          }
        }
      }
    }

    // Smooth 3D Spring-Arm Follow Camera (Found Hiders ONLY spectate Police from behind!)
    const isSpectating = !game.human || game.human.caught;
    const camFocus = isSpectating ? game.police : game.human;

    if (camFocus) {
      // Always spectate cleanly from behind the character's back!
      if (isSpectating) {
        const backYaw = camFocus.yaw + Math.PI;
        let diff = backYaw - game.cameraYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        game.cameraYaw += diff * Math.min(1, dt * 8.5);
        game.cameraPitch += (0.42 - game.cameraPitch) * Math.min(1, dt * 6);
      }

      const pivotX = camFocus.pos.x;
      const pivotY = camFocus.pos.y + (camFocus.crouching ? 1.02 : 1.38);
      const pivotZ = camFocus.pos.z;

      const maxArm = 8.4;
      const dirX = Math.sin(game.cameraYaw) * Math.cos(game.cameraPitch);
      const dirY = Math.sin(game.cameraPitch);
      const dirZ = Math.cos(game.cameraYaw) * Math.cos(game.cameraPitch);

      const safeDist = computeSafeCameraArm(pivotX, pivotY, pivotZ, dirX, dirY, dirZ, maxArm);
      // Instant zero-clip pull-in when near objects/walls; smooth ease-out when leaving cover!
      if (safeDist < game.camArmDist) {
        game.camArmDist = safeDist;
      } else {
        game.camArmDist += (safeDist - game.camArmDist) * Math.min(1, dt * 7.5);
      }

      const targetX = pivotX + dirX * game.camArmDist;
      const targetY = Math.max(0.50, pivotY + dirY * game.camArmDist);
      const targetZ = pivotZ + dirZ * game.camArmDist;

      // When camera tilts down behind player (negative pitch), lift look target smoothly so player sees high into sky/trees/Sun/Moon!
      const lookLift = game.cameraPitch < 0 ? -game.cameraPitch * 6.5 : 0;
      camera.position.set(targetX, targetY, targetZ);
      camera.lookAt(pivotX, pivotY + lookLift, pivotZ);
    }
  }

  /* =========================================================
     Boot
     ========================================================= */
  if (typeof THREE === 'undefined') {
    alert('Three.js failed to load. Please check your internet connection and reload.');
    return;
  }

  initThree();
  initHudEditorDragging();
  initLandscapeKeyboard();
  bindUIEvents();
  syncSettingsUI();
  applyHUDLayoutToControls();
  initMultiplayerBridge();
  goToStandingHome();
  requestAnimationFrame(animate);
})();

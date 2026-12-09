document.addEventListener("DOMContentLoaded", () => {
  const BEST_KEY = "subway3d_metro_rush_best_v1";
  const LANES = [-3.2, 0, 3.2];
  const SPAWN_Z = -135;
  const DESPAWN_Z = 18;

  const viewport = document.getElementById("gameViewport");
  const speedLines = document.getElementById("speedLines");
  const speedReadout = document.getElementById("speedReadout");
  const scoreDisplay = document.getElementById("scoreDisplay");
  const coinsDisplay = document.getElementById("coinsDisplay");
  const bestDisplay = document.getElementById("bestDisplay");
  const boardCountEl = document.getElementById("boardCount");
  const hoverboardBtn = document.getElementById("hoverboardBtn");
  const soundBtn = document.getElementById("soundBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const activePowerupBanner = document.getElementById("activePowerupBanner");
  const powerupLabel = document.getElementById("powerupLabel");
  const powerupBarFill = document.getElementById("powerupBarFill");

  const overlayScreen = document.getElementById("overlayScreen");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const playBtn = document.getElementById("playBtn");

  // Web Audio API ovoz effektlari
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    play(freq, dur = 0.09, type = "sine", vol = 0.08) {
      const ctx = this.ensure();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    }
    coin() {
      this.play(880, 0.07, "sine", 0.08);
      setTimeout(() => this.play(1175, 0.09, "sine", 0.08), 55);
    }
    jump() {
      this.play(260, 0.12, "triangle", 0.08);
      setTimeout(() => this.play(420, 0.1, "triangle", 0.07), 50);
    }
    slide() {
      this.play(190, 0.11, "sawtooth", 0.05);
    }
    powerup() {
      this.play(520, 0.1, "triangle", 0.09);
      setTimeout(() => this.play(780, 0.1, "triangle", 0.09), 75);
      setTimeout(() => this.play(1040, 0.16, "triangle", 0.1), 150);
    }
    boardDeploy() {
      this.play(340, 0.12, "square", 0.06);
      setTimeout(() => this.play(620, 0.14, "square", 0.06), 70);
    }
    hit() {
      this.play(125, 0.24, "sawtooth", 0.11);
    }
  }
  const sfx = new SoundFX();

  if (typeof THREE === "undefined") {
    overlayTitle.textContent = "Three.js yuklanmadi";
    overlayText.textContent = "Internet ulanishini tekshiring va sahifani qayta yuklang.";
    return;
  }

  // Three.js sahna va kamera
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x091326);
  scene.fog = new THREE.FogExp2(0x091326, 0.011);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 6.2, 8.8);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  viewport.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e1b4b, 1.0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
  dirLight.position.set(16, 28, 14);
  dirLight.castShadow = true;
  scene.add(dirLight);

  // Temir yo'l, shpallar, devor va arkalar
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 200),
    new THREE.MeshStandardMaterial({ color: 0x111c33, roughness: 0.85 })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, 0, -60);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.3 });
  LANES.forEach((lx) => {
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 200), railMat);
    r1.position.set(lx - 0.85, 0.08, -60);
    const r2 = r1.clone();
    r2.position.set(lx + 0.85, 0.08, -60);
    scene.add(r1, r2);
  });

  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const sleepers = [];
  for (let z = 12; z >= -140; z -= 4.2) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 0.65), sleeperMat);
    sp.position.set(0, 0.04, z);
    scene.add(sp);
    sleepers.push(sp);
  }

  // Yon devorlar (graffiti uslubidagi rangli panellar)
  const wallColors = [0x1e293b, 0x172554, 0x311042, 0x0f3b3a];
  const wallPanels = [];
  for (let z = 12; z >= -140; z -= 18) {
    const col = wallColors[Math.abs(Math.round(z)) % wallColors.length];
    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 9, 17.6),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
    );
    leftWall.position.set(-6.4, 4.5, z);
    const rightWall = leftWall.clone();
    rightWall.position.x = 6.4;
    scene.add(leftWall, rightWall);
    wallPanels.push(leftWall, rightWall);
  }

  // Bo'g'imli yuguruvchi model yaratuvchi funksiya
  function createArticulatedRunner(shirtHex, pantsHex, skinHex = 0xfde68a) {
    const root = new THREE.Group();
    const hip = new THREE.Group();
    hip.position.y = 1.05;
    root.add(hip);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.95, 0.46),
      new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.5 })
    );
    torso.position.y = 0.48;
    torso.castShadow = true;
    hip.add(torso);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.56, 0.56),
      new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.45 })
    );
    head.position.set(0, 1.26, 0.04);
    head.castShadow = true;
    hip.add(head);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.18, 0.68),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b })
    );
    cap.position.set(0, 1.56, 0.1);
    hip.add(cap);

    const legGeo = new THREE.BoxGeometry(0.3, 0.92, 0.32);
    const legMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.6 });

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.2, 0.02, 0);
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.y = -0.45;
    leftLeg.castShadow = true;
    leftLegPivot.add(leftLeg);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.2, 0.02, 0);
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.y = -0.45;
    rightLeg.castShadow = true;
    rightLegPivot.add(rightLeg);

    hip.add(leftLegPivot, rightLegPivot);

    const armGeo = new THREE.BoxGeometry(0.24, 0.78, 0.24);
    const armMat = new THREE.MeshStandardMaterial({ color: shirtHex });

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.54, 0.84, 0);
    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.y = -0.34;
    leftArmPivot.add(leftArm);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.54, 0.84, 0);
    const rightArm = new THREE.Mesh(armGeo, armMat);
    rightArm.position.y = -0.34;
    rightArmPivot.add(rightArm);

    hip.add(leftArmPivot, rightArmPivot);

    return { root, hip, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot };
  }

  // Asosiy yuguruvchi + Hoverboard + Jetpack
  const playerRig = createArticulatedRunner(0x22d3ee, 0x1d4ed8);
  scene.add(playerRig.root);

  const hoverboardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.16, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0x9d174d, roughness: 0.25 })
  );
  hoverboardMesh.position.y = 0.1;
  hoverboardMesh.visible = false;
  playerRig.root.add(hoverboardMesh);

  const jetpackMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.85, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.3 })
  );
  jetpackMesh.position.set(0, 1.5, -0.36);
  jetpackMesh.visible = false;
  playerRig.root.add(jetpackMesh);

  // Inspektor va qo'riqchi kuchuk
  const inspectorRig = createArticulatedRunner(0x334155, 0x0f172a, 0xfcd34d);
  scene.add(inspectorRig.root);

  const dogGroup = new THREE.Group();
  const dogBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.45, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xb45309 })
  );
  dogBody.position.y = 0.45;
  const dogHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.36, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  dogHead.position.set(0, 0.72, -0.52);
  dogGroup.add(dogBody, dogHead);
  scene.add(dogGroup);

  // Dinamik obyektlar ro'yxati
  const obstacles = []; // { type: "train"|"ramp"|"high"|"low", mesh, lane, z, length, height, width }
  const coins = [];     // { mesh, lane, z, y, collected }
  const powerups = [];  // { type: "jetpack"|"magnet"|"sneakers"|"multiplier", mesh, lane, z, y }

  function spawnTrain(lane, z, length = 16, hasRamp = false) {
    const group = new THREE.Group();
    const trainHeight = 3.5;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, trainHeight, length),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.4, roughness: 0.35 })
    );
    body.position.y = trainHeight / 2;
    body.castShadow = true;

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.46, 0.55, length),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    stripe.position.y = trainHeight - 0.55;

    group.add(body, stripe);

    if (hasRamp) {
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.45, 5.2),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
      );
      ramp.position.set(0, 1.75, length / 2 + 1.8);
      ramp.rotation.x = 0.62;
      group.add(ramp);
    }

    group.position.set(LANES[lane], 0, z);
    scene.add(group);
    obstacles.push({
      type: hasRamp ? "ramp" : "train",
      mesh: group,
      lane,
      z,
      length,
      height: trainHeight,
      width: 2.4
    });
  }

  function spawnBarrier(lane, z, isHigh = false) {
    const h = isHigh ? 2.2 : 1.05;
    const y = isHigh ? 1.45 : h / 2;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, h, 0.7),
      new THREE.MeshStandardMaterial({ color: isHigh ? 0x38bdf8 : 0xf97316, roughness: 0.4 })
    );
    bar.position.set(LANES[lane], y, z);
    bar.castShadow = true;
    scene.add(bar);
    obstacles.push({
      type: isHigh ? "high" : "low",
      mesh: bar,
      lane,
      z,
      length: 0.7,
      height: isHigh ? 3.65 : h,
      width: 2.3
    });
  }

  function spawnCoin(lane, z, y = 1.1) {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, metalness: 0.7, roughness: 0.2 })
    );
    coin.rotation.z = Math.PI / 2;
    coin.position.set(LANES[lane], y, z);
    scene.add(coin);
    coins.push({ mesh: coin, lane, z, y, collected: false });
  }

  function spawnPowerup(type, lane, z) {
    const colorMap = {
      jetpack: 0xf97316,
      magnet: 0xef4444,
      sneakers: 0x22d3ee,
      multiplier: 0xa855f7
    };
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshStandardMaterial({
        color: colorMap[type] || 0xfbbf24,
        emissive: colorMap[type] || 0xfbbf24,
        emissiveIntensity: 0.35
      })
    );
    mesh.position.set(LANES[lane], 1.35, z);
    scene.add(mesh);
    powerups.push({ type, mesh, lane, z, y: 1.35 });
  }

  function clearEntities() {
    obstacles.forEach((o) => scene.remove(o.mesh));
    obstacles.length = 0;
    coins.forEach((c) => scene.remove(c.mesh));
    coins.length = 0;
    powerups.forEach((p) => scene.remove(p.mesh));
    powerups.length = 0;
  }

  // O'yin holati
  let bestScore = 0;
  try {
    const saved = Number(localStorage.getItem(BEST_KEY));
    if (!Number.isNaN(saved) && saved > 0) bestScore = saved;
  } catch (e) {
    // ignore
  }

  const state = {
    running: false,
    paused: false,
    gameOver: false,
    score: 0,
    coins: 0,
    speed: 22,
    laneIndex: 1,
    x: 0,
    y: 0,
    vy: 0,
    groundY: 0,
    slideTimer: 0,
    animPhase: 0,
    spawnCursor: -35,
    boardCount: 3,
    boardActiveTimer: 0,
    powerupType: null,
    powerupTimer: 0,
    powerupDuration: 10,
    chaserIntensity: 0.45,
    stumbleTimer: 0
  };

  function populateInitialPattern() {
    for (let z = -28; z >= -135; z -= 22) {
      const lane = Math.floor(Math.random() * 3);
      spawnTrain(lane, z, 15, Math.random() < 0.4);
      for (let k = 0; k < 4; k++) {
        spawnCoin(lane, z - 4 - k * 2.5, 1.1);
      }
    }
  }

  function resetGame() {
    clearEntities();
    state.running = true;
    state.paused = false;
    state.gameOver = false;
    state.score = 0;
    state.coins = 0;
    state.speed = 22;
    state.laneIndex = 1;
    state.x = 0;
    state.y = 0;
    state.vy = 0;
    state.groundY = 0;
    state.slideTimer = 0;
    state.spawnCursor = -32;
    state.boardCount = 3;
    state.boardActiveTimer = 0;
    state.powerupType = null;
    state.powerupTimer = 0;
    state.chaserIntensity = 0.45;
    state.stumbleTimer = 0;

    hoverboardMesh.visible = false;
    jetpackMesh.visible = false;
    hoverboardBtn.classList.remove("active");
    activePowerupBanner.classList.add("hidden");

    populateInitialPattern();
    overlayScreen.classList.add("hidden");
    updateHud();
  }

  function moveLane(delta) {
    if (!state.running || state.paused || state.gameOver) return;
    const next = Math.max(0, Math.min(2, state.laneIndex + delta));
    if (next !== state.laneIndex) {
      state.laneIndex = next;
      sfx.slide();
    }
  }

  function triggerJump() {
    if (!state.running || state.paused || state.gameOver) return;
    if (state.powerupType === "jetpack") return;
    const onGround = state.y <= state.groundY + 0.05;
    if (onGround) {
      const jumpPower = state.powerupType === "sneakers" ? 15.8 : 11.8;
      state.vy = jumpPower;
      state.slideTimer = 0;
      sfx.jump();
    }
  }

  function triggerSlide() {
    if (!state.running || state.paused || state.gameOver) return;
    if (state.powerupType === "jetpack") return;
    if (state.y > state.groundY + 0.15) {
      state.vy = -22;
    } else {
      state.slideTimer = 0.65;
      sfx.slide();
    }
  }

  function activateHoverboard() {
    if (!state.running || state.paused || state.gameOver) return;
    if (state.boardActiveTimer > 0 || state.boardCount <= 0) return;
    state.boardCount -= 1;
    state.boardActiveTimer = 12;
    hoverboardMesh.visible = true;
    hoverboardBtn.classList.add("active");
    sfx.boardDeploy();
    updateHud();
  }

  function activatePowerup(type) {
    state.powerupType = type;
    state.powerupDuration = type === "jetpack" ? 8.5 : 11;
    state.powerupTimer = state.powerupDuration;
    jetpackMesh.visible = type === "jetpack";
    if (type === "jetpack") {
      state.y = Math.max(state.y, 7.2);
      state.vy = 0;
    }
    const names = {
      jetpack: "🚀 JETPACK UCHISH",
      magnet: "🧲 TANGA MAGNITI",
      sneakers: "👟 SUPER KROSSOVKA",
      multiplier: "✨ 2X BALL KOEFFITSIYENTI"
    };
    powerupLabel.textContent = names[type] || type.toUpperCase();
    activePowerupBanner.classList.remove("hidden");
    sfx.powerup();
  }

  function handleCrash(fatal = false) {
    sfx.hit();
    if (state.boardActiveTimer > 0 && !fatal) {
      state.boardActiveTimer = 0;
      hoverboardMesh.visible = false;
      hoverboardBtn.classList.remove("active");
      state.stumbleTimer = 1.2;
      state.vy = 6.5;
      return;
    }

    if (!fatal && state.chaserIntensity < 0.92) {
      state.chaserIntensity = 1.0;
      state.stumbleTimer = 1.0;
      return;
    }

    state.running = false;
    state.gameOver = true;
    activePowerupBanner.classList.add("hidden");
    if (state.score > bestScore) {
      bestScore = Math.floor(state.score);
      try {
        localStorage.setItem(BEST_KEY, String(bestScore));
      } catch (e) {
        // ignore
      }
    }
    overlayTitle.textContent = "TOʻQNASHUV!";
    overlayText.textContent = `Ball: ${Math.floor(state.score).toLocaleString("en-US")} · Tangalar: ${state.coins}`;
    playBtn.textContent = "Qayta yugurish";
    overlayScreen.classList.remove("hidden");
    updateHud();
  }

  function spawnWave() {
    while (state.spawnCursor > SPAWN_Z) {
      const z = state.spawnCursor;
      const pattern = Math.floor(Math.random() * 4);
      const laneA = Math.floor(Math.random() * 3);
      const laneB = (laneA + 1 + Math.floor(Math.random() * 2)) % 3;

      if (pattern === 0) {
        spawnTrain(laneA, z, 16, true);
        spawnBarrier(laneB, z + 4, false);
        for (let i = 0; i < 4; i++) spawnCoin(laneA, z - 3 - i * 2.5, 4.2);
      } else if (pattern === 1) {
        spawnBarrier(laneA, z, false);
        spawnBarrier(laneB, z, true);
        const freeLane = 3 - laneA - laneB;
        for (let i = 0; i < 4; i++) spawnCoin(freeLane, z - i * 2.6, 1.1);
      } else if (pattern === 2) {
        spawnTrain(laneA, z, 18, false);
        spawnTrain(laneB, z - 6, 14, true);
        for (let i = 0; i < 3; i++) spawnCoin(laneB, z - 2 - i * 2.8, 4.2);
      } else {
        for (let i = 0; i < 5; i++) spawnCoin(laneA, z - i * 2.4, 1.1);
      }

      if (Math.random() < 0.28) {
        const types = ["jetpack", "magnet", "sneakers", "multiplier"];
        const pType = types[Math.floor(Math.random() * types.length)];
        spawnPowerup(pType, Math.floor(Math.random() * 3), z - 9);
      }

      state.spawnCursor -= 24;
    }
  }

  function updateHud() {
    const intScore = Math.floor(state.score);
    if (intScore > bestScore) bestScore = intScore;
    scoreDisplay.textContent = intScore.toLocaleString("en-US");
    coinsDisplay.textContent = String(state.coins);
    bestDisplay.textContent = bestScore.toLocaleString("en-US");
    boardCountEl.textContent = String(state.boardCount);
    const mult = (state.powerupType === "multiplier" ? 2 : 1) * (state.boardActiveTimer > 0 ? 2 : 1);
    speedReadout.textContent = `Tezlik: ${(state.speed / 22).toFixed(1)}x · ${mult}x`;
  }

  function update(dt) {
    if (!state.running || state.paused || state.gameOver) return;

    state.speed = Math.min(44, state.speed + 0.35 * dt);
    const mult = (state.powerupType === "multiplier" ? 2 : 1) * (state.boardActiveTimer > 0 ? 2 : 1);
    state.score += state.speed * 1.4 * mult * dt;

    // Yer va devor animatsiyasi
    sleepers.forEach((sp) => {
      sp.position.z += state.speed * dt;
      if (sp.position.z > 16) sp.position.z -= 152;
    });
    wallPanels.forEach((wp) => {
      wp.position.z += state.speed * dt;
      if (wp.position.z > 18) wp.position.z -= 162;
    });
    state.spawnCursor += state.speed * dt;
    spawnWave();

    // Hoverboard va power-up taymerlari
    if (state.boardActiveTimer > 0) {
      state.boardActiveTimer -= dt;
      if (state.boardActiveTimer <= 0) {
        state.boardActiveTimer = 0;
        hoverboardMesh.visible = false;
        hoverboardBtn.classList.remove("active");
      }
    }

    if (state.powerupTimer > 0) {
      state.powerupTimer -= dt;
      const pct = Math.max(0, (state.powerupTimer / state.powerupDuration) * 100);
      powerupBarFill.style.width = `${pct}%`;
      if (state.powerupTimer <= 0) {
        state.powerupType = null;
        jetpackMesh.visible = false;
        activePowerupBanner.classList.add("hidden");
        if (state.y > 4) state.vy = -4;
      }
    }

    if (state.stumbleTimer > 0) {
      state.stumbleTimer -= dt;
    } else {
      state.chaserIntensity = Math.max(0.45, state.chaserIntensity - 0.05 * dt);
    }

    // Yo'lak bo'yicha silliq siljish
    const targetX = LANES[state.laneIndex];
    const prevX = state.x;
    state.x += (targetX - state.x) * Math.min(1, dt * 15);
    const leanZ = (state.x - prevX) * -1.4;

    // Vertikal fizika (poyezd tomi / rampa / sakrash / jetpack)
    let supportY = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const halfLen = ob.length / 2 + 0.6;
      const withinZ = Math.abs(ob.z) <= halfLen;
      const withinX = Math.abs(state.x - LANES[ob.lane]) < 1.25;
      if (withinZ && withinX && (ob.type === "train" || ob.type === "ramp")) {
        if (ob.type === "ramp") {
          const relZ = (ob.z + halfLen) / (ob.length + 1.2);
          const rampH = Math.max(0, Math.min(ob.height, (1 - relZ) * ob.height));
          if (state.y >= rampH - 0.9) {
            supportY = Math.max(supportY, rampH);
          }
        } else if (state.y >= ob.height - 0.85) {
          supportY = Math.max(supportY, ob.height);
        }
      }
    }
    state.groundY = supportY;

    if (state.powerupType === "jetpack") {
      state.y += (7.4 - state.y) * Math.min(1, dt * 7);
      state.vy = 0;
    } else {
      if (state.y > state.groundY || state.vy > 0) {
        state.y += state.vy * dt;
        state.vy -= 30 * dt;
        if (state.y <= state.groundY) {
          state.y = state.groundY;
          state.vy = 0;
        }
      } else {
        state.y = state.groundY;
      }
    }

    if (state.slideTimer > 0) {
      state.slideTimer -= dt;
    }

    // To'siqlar harakati va to'qnashuv
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.z += state.speed * dt;
      ob.mesh.position.z = ob.z;

      if (ob.z > DESPAWN_Z) {
        scene.remove(ob.mesh);
        obstacles.splice(i, 1);
        continue;
      }

      if (state.powerupType === "jetpack") continue;

      const withinZ = Math.abs(ob.z) < ob.length / 2 + 0.45;
      const withinX = Math.abs(state.x - LANES[ob.lane]) < 1.05;

      if (withinZ && withinX) {
        if (ob.type === "low") {
          const slidingLow = state.slideTimer > 0;
          if (state.y < 0.95 && !slidingLow) {
            scene.remove(ob.mesh);
            obstacles.splice(i, 1);
            handleCrash(false);
            if (state.gameOver) return;
          }
        } else if (ob.type === "high") {
          const crouchingUnder = state.slideTimer > 0 || state.y < 0.4;
          if (state.y + 1.7 > 1.45 && !crouchingUnder) {
            scene.remove(ob.mesh);
            obstacles.splice(i, 1);
            handleCrash(false);
            if (state.gameOver) return;
          }
        } else if (ob.type === "train") {
          if (state.y < ob.height - 0.85) {
            handleCrash(true);
            return;
          }
        }
      }
    }

    // Tangalar harakati va yig'ish
    const magnetActive = state.powerupType === "magnet";
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.z += state.speed * dt;
      c.mesh.rotation.y += dt * 4.5;

      if (magnetActive && c.z < 10 && c.z > -38) {
        const cx = LANES[c.lane];
        const nextLaneX = cx + (state.x - cx) * Math.min(1, dt * 8);
        c.mesh.position.set(nextLaneX, c.y + (state.y - c.y) * Math.min(1, dt * 6), c.z);
      } else {
        c.mesh.position.set(LANES[c.lane], c.y, c.z);
      }

      if (c.z > DESPAWN_Z) {
        scene.remove(c.mesh);
        coins.splice(i, 1);
        continue;
      }

      const dx = Math.abs(c.mesh.position.x - state.x);
      const dy = Math.abs(c.mesh.position.y - (state.y + 1.0));
      const dz = Math.abs(c.z);
      if (dx < 1.35 && dy < 1.6 && dz < 1.35) {
        state.coins += 1;
        state.score += 25 * mult;
        sfx.coin();
        scene.remove(c.mesh);
        coins.splice(i, 1);
      }
    }

    // Power-up lar
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.z += state.speed * dt;
      p.mesh.position.z = p.z;
      p.mesh.rotation.y += dt * 2.5;

      if (p.z > DESPAWN_Z) {
        scene.remove(p.mesh);
        powerups.splice(i, 1);
        continue;
      }

      if (Math.abs(p.z) < 1.4 && Math.abs(LANES[p.lane] - state.x) < 1.35 && Math.abs(p.y - (state.y + 1.0)) < 1.7) {
        activatePowerup(p.type);
        scene.remove(p.mesh);
        powerups.splice(i, 1);
      }
    }

    // Yuguruvchi 3D animatsiyasi
    state.animPhase += dt * (state.speed * 0.52);
    const swing = Math.sin(state.animPhase) * 0.85;
    playerRig.root.position.set(state.x, state.y, 0);
    playerRig.root.rotation.z = leanZ;

    if (state.slideTimer > 0) {
      playerRig.hip.position.y = 0.48;
      playerRig.hip.rotation.x = 1.15;
      playerRig.leftLegPivot.rotation.x = -0.6;
      playerRig.rightLegPivot.rotation.x = 0.4;
    } else if (state.powerupType === "jetpack") {
      playerRig.hip.position.y = 0.7;
      playerRig.hip.rotation.x = 1.25;
      playerRig.leftLegPivot.rotation.x = 0.25 + Math.sin(state.animPhase * 2) * 0.12;
      playerRig.rightLegPivot.rotation.x = -0.25 - Math.sin(state.animPhase * 2) * 0.12;
    } else {
      playerRig.hip.position.y = 1.05 + Math.abs(Math.cos(state.animPhase)) * 0.12;
      playerRig.hip.rotation.x = 0.14;
      playerRig.leftLegPivot.rotation.x = swing;
      playerRig.rightLegPivot.rotation.x = -swing;
      playerRig.leftArmPivot.rotation.x = -swing * 0.8;
      playerRig.rightArmPivot.rotation.x = swing * 0.8;
    }

    // Inspektor va kuchuk animatsiyasi
    const chaseZ = 2.4 + (1 - state.chaserIntensity) * 5.5;
    const chaseX = state.x + (LANES[state.laneIndex] - state.x) * 0.4;
    inspectorRig.root.position.set(chaseX, 0, chaseZ);
    inspectorRig.leftLegPivot.rotation.x = Math.sin(state.animPhase * 1.15) * 0.9;
    inspectorRig.rightLegPivot.rotation.x = -Math.sin(state.animPhase * 1.15) * 0.9;

    dogGroup.position.set(chaseX + 1.15, Math.abs(Math.sin(state.animPhase * 1.6)) * 0.22, chaseZ - 0.6);

    // Kamera va tezlik chiziqlari
    camera.position.x += (state.x * 0.68 - camera.position.x) * Math.min(1, dt * 8);
    camera.position.y += (6.2 + state.y * 0.45 - camera.position.y) * Math.min(1, dt * 7);
    camera.lookAt(state.x * 0.55, state.y + 2.2, -14);

    speedLines.style.opacity = state.speed > 28 || state.powerupType === "jetpack" ? "0.9" : "0.2";
    updateHud();
  }

  // Klaviatura boshqaruvi
  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") moveLane(-1);
    else if (e.code === "ArrowRight" || e.code === "KeyD") moveLane(1);
    else if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
      e.preventDefault();
      triggerJump();
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      e.preventDefault();
      triggerSlide();
    } else if (e.code === "KeyH" || e.code === "Enter") {
      if (state.running && !state.paused) activateHoverboard();
    } else if ((e.code === "KeyP" || e.code === "Escape") && state.running && !state.gameOver) {
      state.paused = !state.paused;
      if (state.paused) {
        overlayTitle.textContent = "PAUZA";
        overlayText.textContent = "Oʻyin toʻxtatildi.";
        playBtn.textContent = "Davom etish";
        overlayScreen.classList.remove("hidden");
      } else {
        overlayScreen.classList.add("hidden");
      }
    }
  });

  // Sensorli swipe + ikki marta bosish
  let touchStartX = 0;
  let touchStartY = 0;
  let lastTapTime = 0;

  viewport.addEventListener("touchstart", (e) => {
    if (!e.touches || e.touches.length === 0) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;

    const now = Date.now();
    if (now - lastTapTime < 280) {
      activateHoverboard();
    }
    lastTapTime = now;
  }, { passive: true });

  viewport.addEventListener("touchend", (e) => {
    if (!e.changedTouches || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) > 26) {
      if (absX > absY) {
        moveLane(dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        triggerJump();
      } else {
        triggerSlide();
      }
    }
  }, { passive: true });

  playBtn.addEventListener("click", () => {
    sfx.ensure();
    if (state.paused && !state.gameOver) {
      state.paused = false;
      overlayScreen.classList.add("hidden");
      return;
    }
    resetGame();
  });

  hoverboardBtn.addEventListener("click", activateHoverboard);

  soundBtn.addEventListener("click", () => {
    sfx.muted = !sfx.muted;
    soundBtn.textContent = sfx.muted ? "🔇" : "🔊";
  });

  pauseBtn.addEventListener("click", () => {
    if (!state.running || state.gameOver) return;
    state.paused = !state.paused;
    if (state.paused) {
      overlayTitle.textContent = "PAUZA";
      overlayText.textContent = "Oʻyin toʻxtatildi.";
      playBtn.textContent = "Davom etish";
      overlayScreen.classList.remove("hidden");
    } else {
      overlayScreen.classList.add("hidden");
    }
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  bestDisplay.textContent = bestScore.toLocaleString("en-US");
  populateInitialPattern();

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});

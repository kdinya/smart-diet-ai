// Smart Diet AI - EcoBot Assistant & Visual Interaction Module
// Spine-driven mascot, expressions, procedural animations, comic speech bubbles,
// confetti celebrations, popped action menu, FAQ modal, and gesture interactions.

let botMotion = "idle",
  botTimer = null,
  botInterval = null,
  botFabTimer = null,
  botOverlayTimer = null,
  botMotionQueue = [],
  lastRandomBotMotion = "",
  botEntranceArrived = false,
  botWelcomeShown = false,
  botWelcomeScheduled = false,
  botWelcomeTimer = null,
  botMotionStartedAt = 0;
let botSpinePromise = null,
  botSpineRig = null;
function loadBotSpineRuntime() {
  if (window.spine?.AssetManager) return Promise.resolve();
  if (!botSpinePromise)
    botSpinePromise = new Promise((resolve, reject) => {
      let script = document.createElement("script");
      script.src = "./vendor/spine-canvas-4.2.114.min.js";
      script.dataset.spineRuntime = "true";
      script.onload = () =>
        window.spine?.AssetManager
          ? resolve()
          : reject(new Error("Spine runtime unavailable"));
      script.onerror = () => reject(new Error("Spine runtime failed to load"));
      document.head.appendChild(script);
    });
  return botSpinePromise;
}
function applyBotProceduralMotion(rig, time) {
  let bones = rig.bones,
    mood = rig.host.dataset.spineMood || "idle",
    thinking = mood === "thinking",
    celebrating = mood === "celebration" || mood === "success",
    waving = mood === "wave",
    sad = mood === "sad",
    sleepy = mood === "sleepy",
    surprised = mood === "surprise",
    scratching = mood === "scratch",
    oops = mood === "oops",
    sleeping = mood === "sleeping",
    elapsed = Math.max(0, time - botMotionStartedAt),
    phase = time * 2.1,
    wearsSleepwear = rig.host.classList.contains("bot-wears-sleepwear"),
    armAsleep = sleeping || sleepy || wearsSleepwear;
  const rotate = (name, degrees) => {
    let bone = bones[name];
    if (bone) bone.rotation += degrees;
  };
  const translate = (name, x, y) => {
    let bone = bones[name];
    if (bone) {
      bone.x += x;
      bone.y += y;
    }
  };
  let breath = Math.sin(phase),
    scratchPulse = Math.sin(elapsed * 25);
  translate(
    "torso",
    0,
    breath * (thinking ? 0.12 : 0.42) -
      (sad ? 0.9 : 0) +
      (surprised ? Math.max(0, 1 - elapsed / 0.32) * 5 : 0),
  );
  rotate(
    "torso",
    breath * (thinking ? 0.25 : celebrating ? 1.05 : 0.62) +
      (sad ? 1.4 : 0) +
      (surprised ? Math.max(0, 1 - elapsed / 0.35) * 1.8 : 0) +
      (oops ? Math.sin(elapsed * 16) * 1.2 : 0),
  );
  rotate(
    "neck",
    Math.sin(time * 0.83 + 0.5) * (thinking ? 0.45 : sleepy ? 1.4 : 0.9) +
      (sad ? 3.2 : 0),
  );
  rotate(
    "head",
    Math.sin(time * 0.71 + 1.2) *
      (thinking ? 1.1 : celebrating ? 1.6 : sleepy ? 2.1 : 1.35) +
      (sad ? 7.5 : 0) +
      (surprised ? Math.sin(Math.min(1, elapsed / 0.4) * Math.PI) * -5 : 0) +
      (mood === "nod" ? Math.sin(elapsed * 10) * 5 : 0) +
      (mood === "curious" ? -4 : 0) +
      (scratching ? 4 : 0) +
      (oops ? Math.sin(elapsed * 22) * 3.2 - 2 : 0) +
      (sleeping ? 11 : 0),
  );
  rotate("sprout", Math.sin(time * 1.8) * 1.2 + (sad ? 5 : 0));
  rotate("leaf_l", Math.sin(time * 1.55 + 0.4) * 2.8 + (sad ? 5 : 0));
  rotate("leaf_r", Math.sin(time * 1.55 + 2.2) * 2.8 + (sad ? 5 : 0));
  rotate("hand_r", Math.sin(time * 1.9 + 1) * (waving ? 1.1 : 2.4));
  if (!waving) rotate("arm_r", Math.sin(time * 1.25) * 1.1);
  if (scratching) {
    rotate("upper_arm_l", -28 + Math.sin(elapsed * 7) * 3);
    rotate("forearm_l", -54 + Math.sin(elapsed * 25) * 5);
    rotate("hand_l", 16 + scratchPulse * 9);
  } else if (oops) {
    rotate("upper_arm_l", -34 + Math.sin(elapsed * 14) * 2);
    rotate("forearm_l", -58 + Math.sin(elapsed * 14) * 2);
    rotate("hand_l", 18);
    rotate("arm_r", -38 + Math.sin(elapsed * 14) * 2);
  } else if (armAsleep) {
    if (bones.upper_arm_l) bones.upper_arm_l.scaleY = -1;
    rotate("upper_arm_l", 70);
    let armSlots = [
        "upper_arm_l",
        "pj_upper_arm_l",
        "forearm_l",
        "pj_forearm_l",
        "hand_l",
      ],
      back = [],
      front = [];
    for (let i = 0; i < rig.skeleton.drawOrder.length; i++) {
      let slot = rig.skeleton.drawOrder[i];
      if (armSlots.includes(slot.data.name)) back.push(slot);
      else front.push(slot);
    }
    rig.skeleton.drawOrder = back.concat(front);
  }
  let pointerGazeActive =
    window.botGaze &&
    time - (window.botGaze.t || 0) < 2.5 &&
    !sleeping &&
    !oops;
  let gaze = pointerGazeActive
      ? window.botGaze.x
      : Math.sin(time * 0.48) * 0.42,
    lookY = sleeping
      ? -1.8
      : oops
        ? -0.4
        : pointerGazeActive
          ? window.botGaze.y
          : sleepy
            ? -1.3
            : sad
              ? -0.6
              : Math.sin(time * 0.67) * 0.14;
  if (surprised) lookY += Math.max(0, 1 - elapsed / 0.3) * 1.4;
  translate("eye_l", gaze, lookY);
  translate("eye_r", gaze, lookY);
  let eyeScale = sleeping
    ? 0.08
    : oops
      ? 0.12
      : sleepy
        ? 0.6
        : surprised
          ? 1.1
          : sad
            ? 0.94
            : 1;
  [bones.eye_l, bones.eye_r].forEach((eye) => {
    if (eye) eye.scaleY *= eyeScale;
  });
  if (bones.mouth) {
    bones.mouth.scaleX *= celebrating
      ? 1.08
      : surprised
        ? 1.14
        : oops
          ? 1.22
          : sad || sleepy
            ? 0.88
            : 1;
    bones.mouth.scaleY *= surprised
      ? 1.22
      : oops
        ? 1.3
        : sad || sleepy
          ? 0.92
          : 1;
    if (sleeping) bones.mouth.scaleY *= 0.75;
    rotate("mouth", sad || sleepy ? -3.5 : oops ? -2 : celebrating ? 0.8 : 0);
  }
  rig.host.dataset.spineMotionLayer = "breathing,gaze,head,face,leaves,arms";
}
const BOT_PAJAMA_PIECES = [
  { name: "pj_cap", bone: "head", on: 0, off: 0.5 },
  { name: "pj_shirt", bone: "torso", on: 0.25, off: 0.2 },
  { name: "pj_upper_arm_l", bone: "upper_arm_l", on: 0.45, off: 0.1 },
  { name: "pj_forearm_l", bone: "forearm_l", on: 0.55, off: 0 },
];
const BOT_PAJAMA_PIECE_TIME = 0.55;
const BOT_PAJAMA_COLORS = [
  "#fde68a",
  "#a7f3d0",
  "#ffffff",
  "#fbbf24",
  "#6ee7b7",
];
function botPajamaFxActive(rig) {
  return (
    Boolean(rig?.pajamaFx) && performance.now() / 1000 < rig.pajamaFx.slotsEnd
  );
}
function botPajamaPieceAlpha(fx, piece, t) {
  let delay = fx.dir === "on" ? piece.on : piece.off,
    p = Math.min(1, Math.max(0, (t - delay) / BOT_PAJAMA_PIECE_TIME)),
    e = 1 - Math.pow(1 - p, 3);
  return fx.dir === "on" ? e : 1 - e;
}
function setBotSleepwearClass(host, wear) {
  let had = host.classList.contains("bot-wears-sleepwear");
  host.classList.toggle("bot-wears-sleepwear", wear);
  if (had !== wear) startBotPajamaFx(wear);
}
function startBotPajamaFx(on) {
  let rig = botSpineRig;
  if (
    !rig ||
    !rig.host.isConnected ||
    rig.host.classList.contains("hidden") ||
    rig.host.classList.contains("bot-overlay-hidden") ||
    document.hidden ||
    (window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  )
    return;
  let start = performance.now() / 1000,
    slotsEnd =
      start +
      Math.max(
        ...BOT_PAJAMA_PIECES.map((piece) => (on ? piece.on : piece.off)),
      ) +
      BOT_PAJAMA_PIECE_TIME;
  rig.pajamaFx = {
    dir: on ? "on" : "off",
    start,
    slotsEnd,
    end: slotsEnd + 1.2,
    burst: false,
    pieces: BOT_PAJAMA_PIECES.map(() => false),
    particles: [],
    rings: [{ age: 0, life: 0.9 }],
  };
}
function spawnBotPajamaBurst(fx, x, y, count, size, speed) {
  for (let i = 0; i < count; i++) {
    let a = Math.random() * Math.PI * 2,
      v = speed * (0.5 + Math.random() * 0.7);
    fx.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v + speed * 0.25,
      life: 0.55 + Math.random() * 0.5,
      age: 0,
      size: size * (0.6 + Math.random() * 0.8),
      color:
        BOT_PAJAMA_COLORS[Math.floor(Math.random() * BOT_PAJAMA_COLORS.length)],
    });
  }
}
function updateBotPajamaFx(rig) {
  let fx = rig.pajamaFx;
  if (!fx) return;
  let now = performance.now() / 1000;
  if (now >= fx.end) {
    rig.pajamaFx = null;
    return;
  }
  let b = rig.bounds,
    u = b.width,
    dt = Math.min(0.05, Math.max(0, now - (fx.last ?? now))),
    t = now - fx.start;
  fx.last = now;
  if (!fx.burst) {
    fx.burst = true;
    let torso = rig.skeleton.findBone("torso");
    if (torso)
      spawnBotPajamaBurst(
        fx,
        torso.worldX,
        torso.worldY,
        14,
        u * 0.012,
        u * 0.45,
      );
  }
  BOT_PAJAMA_PIECES.forEach((piece, i) => {
    if (fx.pieces[i]) return;
    let delay = fx.dir === "on" ? piece.on : piece.off;
    if (t >= delay) {
      fx.pieces[i] = true;
      let bone = rig.skeleton.findBone(piece.bone);
      if (bone)
        spawnBotPajamaBurst(
          fx,
          bone.worldX,
          bone.worldY,
          8,
          u * 0.012,
          u * 0.5,
        );
    }
  });
  fx.rings.forEach((r) => (r.age += dt));
  fx.rings = fx.rings.filter((r) => r.age < r.life);
  fx.particles.forEach((p) => {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= u * 0.2 * dt;
  });
  fx.particles = fx.particles.filter((p) => p.age < p.life);
}
function drawBotPajamaFx(rig) {
  let fx = rig.pajamaFx;
  if (!fx) return;
  let ctx = rig.ctx,
    b = rig.bounds,
    u = b.width,
    cx = b.x + b.width / 2,
    cy = b.y + b.height / 2;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  let total = Math.max(0.01, fx.slotsEnd - fx.start),
    glow = Math.sin(
      Math.PI *
        Math.min(1, Math.max(0, (performance.now() / 1000 - fx.start) / total)),
    );
  if (glow > 0) {
    let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 0.5);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(167,243,208,.6)");
    g.addColorStop(1, "rgba(167,243,208,0)");
    ctx.globalAlpha = 0.4 * glow;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  fx.rings.forEach((r) => {
    let k = r.age / r.life;
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = "#a7f3d0";
    ctx.lineWidth = u * 0.012 * (1 - k) + u * 0.002;
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.55 * (1 - Math.pow(1 - k, 3)), 0, Math.PI * 2);
    ctx.stroke();
  });
  fx.particles.forEach((p) => {
    let k = p.age / p.life;
    ctx.globalAlpha = (1 - k) * (1 - k * 0.5);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 - k * 0.6), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}
function botPajamaWobble(rig) {
  let fx = rig.pajamaFx;
  if (!fx) return 1;
  let now = performance.now() / 1000,
    total = Math.max(0.01, fx.slotsEnd - fx.start),
    p = Math.min(1, Math.max(0, (now - fx.start) / total)),
    amp = fx.dir === "on" ? 0.08 : 0.05;
  return 1 + amp * Math.sin(p * Math.PI * 3) * (1 - p);
}
function applyBotSleepwearSlots(rig) {
  let active = botPajamaFxActive(rig),
    wears = rig.host.classList.contains("bot-wears-sleepwear");
  BOT_PAJAMA_PIECES.forEach((piece) => {
    let slot = rig.skeleton.findSlot(piece.name);
    if (!slot) return;
    if (active) {
      slot.color.a = botPajamaPieceAlpha(
        rig.pajamaFx,
        piece,
        performance.now() / 1000 - rig.pajamaFx.start,
      );
      return;
    }
    if (!wears) slot.setAttachment(null);
  });
}
function startBotSpineLoop() {
  let rig = botSpineRig;
  if (
    !rig ||
    rig.raf ||
    !rig.host.isConnected ||
    rig.host.classList.contains("hidden") ||
    rig.host.classList.contains("bot-overlay-hidden") ||
    document.hidden
  )
    return;
  rig.lastFrame = performance.now();
  let render = (now) => {
    rig.raf = 0;
    if (
      botSpineRig !== rig ||
      !rig.host.isConnected ||
      rig.host.classList.contains("hidden") ||
      rig.host.classList.contains("bot-overlay-hidden") ||
      document.hidden
    )
      return;
    let dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1)),
      width = rig.canvas.clientWidth,
      height = rig.canvas.clientHeight;
    if (width && height) {
      let pixelWidth = Math.round(width * dpr),
        pixelHeight = Math.round(height * dpr);
      if (
        rig.canvas.width !== pixelWidth ||
        rig.canvas.height !== pixelHeight
      ) {
        rig.canvas.width = pixelWidth;
        rig.canvas.height = pixelHeight;
      }
      let dt = Math.min(0.05, Math.max(0, (now - rig.lastFrame) / 1000));
      rig.lastFrame = now;
      rig.animationState.update(dt);
      rig.skeleton.setToSetupPose();
      rig.animationState.apply(rig.skeleton);
      applyBotProceduralMotion(rig, now / 1000);
      applyBotSleepwearSlots(rig);
      rig.skeleton.updateWorldTransform(
        spine.Physics ? spine.Physics.update : undefined,
      );
      updateBotPajamaFx(rig);
      rig.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rig.ctx.clearRect(0, 0, width, height);
      let b = rig.bounds,
        scale = Math.min(width / b.width, height / b.height) * 0.94;
      rig.ctx.translate(
        width / 2 - (b.x + b.width / 2) * scale,
        height / 2 + (b.y + b.height / 2) * scale,
      );
      rig.ctx.scale(scale, -scale);
      let wobble = botPajamaWobble(rig);
      if (wobble !== 1) {
        let cx = b.x + b.width / 2,
          cy = b.y + b.height / 2;
        rig.ctx.translate(cx, cy);
        rig.ctx.scale(wobble, wobble);
        rig.ctx.translate(-cx, -cy);
      }
      rig.renderer.draw(rig.skeleton);
      drawBotPajamaFx(rig);
    }
    rig.raf = requestAnimationFrame(render);
  };
  rig.raf = requestAnimationFrame(render);
}
let botBlinkTimer = null;
function playBotBlink() {
  let rig = botSpineRig;
  if (
    !rig ||
    botMotion === "sleeping" ||
    rig.host.classList.contains("hidden") ||
    rig.host.classList.contains("bot-overlay-hidden") ||
    document.hidden
  )
    return;
  rig.animationState.setAnimation(2, "blink", false);
  rig.animationState.addEmptyAnimation(2, 0.08, 0);
  rig.host.dataset.spineBlinkCount = String(
    (Number(rig.host.dataset.spineBlinkCount) || 0) + 1,
  );
  if (Math.random() < 0.16 && botMotion === "idle") setBotMotion("wink", 1200);
}
function scheduleBotBlink() {
  if (botBlinkTimer) clearTimeout(botBlinkTimer);
  if (!botSpineRig) return;
  botBlinkTimer = setTimeout(
    () => {
      botBlinkTimer = null;
      playBotBlink();
      scheduleBotBlink();
    },
    3200 + Math.random() * 2600,
  );
}
async function initBotSpine() {
  let host = document.getElementById("bot-peeker"),
    canvas = host?.querySelector(".bot-spine-canvas");
  if (!host || !canvas) return;
  if (host.dataset.spineReady === "true") {
    startBotSpineLoop();
    return;
  }
  if (host.dataset.spineLoading === "true") return;
  host.dataset.spineLoading = "true";
  try {
    await loadBotSpineRuntime();
    let assets = new spine.AssetManager("./assets/ecobot-spine/");
    assets.loadText("ecobot.json");
    assets.loadTextureAtlas("ecobot.atlas");
    await assets.loadAll();
    let atlas = assets.require("ecobot.atlas"),
      json = assets.require("ecobot.json"),
      data = new spine.SkeletonJson(
        new spine.AtlasAttachmentLoader(atlas),
      ).readSkeletonData(json),
      skeleton = new spine.Skeleton(data);
    skeleton.setToSetupPose();
    let stateData = new spine.AnimationStateData(data);
    stateData.defaultMix = 0.2;
    let animationState = new spine.AnimationState(stateData),
      ctx = canvas.getContext("2d", { alpha: true }),
      renderer = new spine.SkeletonRenderer(ctx);
    renderer.triangleRendering = false;
    animationState.setAnimation(0, "idle", true);
    botSpineRig = {
      host,
      canvas,
      ctx,
      renderer,
      skeleton,
      animationState,
      bones: Object.fromEntries(
        [
          "torso",
          "neck",
          "head",
          "sprout",
          "leaf_l",
          "leaf_r",
          "eye_l",
          "eye_r",
          "mouth",
          "arm_r",
          "hand_r",
          "upper_arm_l",
          "forearm_l",
          "hand_l",
        ].map((name) => [name, skeleton.findBone(name)]),
      ),
      bounds: {
        x: data.x - 96,
        y: data.y,
        width: data.width + 192,
        height: data.height,
      },
      lastFrame: performance.now(),
      raf: 0,
    };
    host.dataset.spineAnimations = data.animations
      .map((animation) => animation.name)
      .join(",");
    host.dataset.spineReady = "true";
    host.dataset.spineLoading = "false";
    scheduleBotBlink();
    if (botMotion !== "idle") playBotSpineMotion(botMotion);
    startBotSpineLoop();
  } catch (error) {
    host.dataset.spineLoading = "false";
    host.dataset.spineError = "true";
    host.dataset.spineErrorMessage = String(error?.message || error);
  }
}
function playBotSpineMotion(motion) {
  let rig = botSpineRig;
  if (!rig) return;
  let names = {
      idle: "idle",
      wave: "wave",
      thinking: "thinking",
      success: "celebrate",
      celebration: "celebrate",
      play: "wave",
      wink: "blink",
      like: "celebrate",
    },
    name = names[motion] || "idle",
    procedural = [
      "sad",
      "surprise",
      "nod",
      "sleepy",
      "scratch",
      "curious",
      "oops",
      "sleeping",
    ];
  if (procedural.includes(motion)) {
    rig.animationState.setAnimation(0, "idle", true);
    rig.animationState.setEmptyAnimation(1, 0.18);
    rig.animationState.setEmptyAnimation(2, 0.08);
  } else if (name === "idle") {
    rig.animationState.setAnimation(0, "idle", true);
    rig.animationState.setEmptyAnimation(1, 0.2);
    rig.animationState.setEmptyAnimation(2, 0.08);
  } else if (name === "blink") {
    rig.animationState.setAnimation(2, "blink", false);
    rig.animationState.addEmptyAnimation(2, 0.08, 0);
  } else {
    rig.animationState.setAnimation(1, name, false);
    if (motion === "celebration")
      rig.animationState.addAnimation(1, "wave", false, 0);
    rig.animationState.addEmptyAnimation(1, 0.2, 0);
  }
  rig.host.dataset.spineAction = procedural.includes(motion) ? "idle" : name;
  rig.host.dataset.spineMood = motion;
  rig.host.dataset.spineSequence =
    motion === "celebration" ? "celebrate,wave" : name;
}
window.addEventListener("resize", () => {
  if (botSpineRig) botSpineRig.lastFrame = performance.now();
});
document.addEventListener("visibilitychange", () => {
  if (botSpineRig) {
    botSpineRig.lastFrame = performance.now();
    if (!document.hidden) startBotSpineLoop();
  }
});
let botServiceOverride = null;
function botTimePeriod(date = new Date()) {
  if (botServiceOverride?.period) return botServiceOverride.period;
  let h = date.getHours();
  return h < 5 ? "night" : h < 9 ? "morning" : h < 21 ? "day" : "evening";
}
function botTimeBaseline(period = botTimePeriod()) {
  return period === "night" ? "sleeping" : period === "day" ? "idle" : "sleepy";
}
function botWearsSleepwear(period = botTimePeriod()) {
  let p = botServiceOverride?.pajamas;
  return period !== "day" || p === true;
}
const botServiceStates = {
  asleep: { period: "night", pajamas: true },
  dozing: { period: "morning", pajamas: true },
  awake: { period: "day", pajamas: false },
  pajamasOn: { pajamas: true },
  pajamasOff: { pajamas: false },
};
function setBotServiceState(patch) {
  botServiceOverride = { ...(botServiceOverride || {}), ...patch };
  if (botNightWakeTimer) {
    clearTimeout(botNightWakeTimer);
    botNightWakeTimer = null;
  }
  applyBotTimeBaseline();
}
function clearBotServiceState() {
  botServiceOverride = null;
  if (botNightWakeTimer) {
    clearTimeout(botNightWakeTimer);
    botNightWakeTimer = null;
  }
  hideBotComic(true);
  applyBotTimeBaseline();
}
function openBotServiceMenu() {
  resetBotComicControls();
  $("#bot-service-modal").classList.add("open");
  updateScrollLock();
}
function closeBotServiceMenu() {
  $("#bot-service-modal").classList.remove("open");
  $("#bot-comic-preview-toggle").setAttribute("aria-checked", "false");
  $("#bot-comic-controls").hidden = true;
  botComicPreview = false;
  hideBotComic(true);
  resetBotComicControls();
  updateScrollLock();
  clearBotServiceState();
}
(function () {
  let taps = 0,
    lastTap = 0;
  $("#bot-appearance-title").addEventListener("click", () => {
    let now = Date.now();
    taps = now - lastTap > 1200 ? 1 : taps + 1;
    lastTap = now;
    if (taps >= 5) {
      taps = 0;
      openBotServiceMenu();
    }
  });
  let modal = $("#bot-service-modal");
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("#bot-service-close")) {
      closeBotServiceMenu();
      return;
    }
    let b = e.target.closest("[data-bot-service]");
    if (b) setBotServiceState(botServiceStates[b.dataset.botService]);
  });
})();
let botComicPreview = false,
  botComicTimer = null,
  botComicTouched = false,
  botComicSequence = 0,
  botComicActionResolve = null;
function toComicRgba(hex, alpha) {
  let v = parseInt(String(hex).replace("#", ""), 16);
  return (
    "rgba(" +
    ((v >> 16) & 255) +
    "," +
    ((v >> 8) & 255) +
    "," +
    (v & 255) +
    "," +
    alpha +
    ")"
  );
}
const botComicDefaults = {
  text: t("botComicWelcome"),
  font: 14,
  width: 340,
  padding: 20,
  alpha: 90,
  radius: 18,
  border: 2,
  outline: "#1b3835",
  background: "#ffffff",
  color: "#12302d",
  duration: 5,
  weight: 700,
  gap: 10,
  offsetX: 0,
  offsetY: 0,
  placement: "top",
  motion: "pop",
  dismiss: "fade",
};
function comicControl(id) {
  return document.getElementById("bot-comic-" + id);
}
function resetBotComicControls() {
  let mobile = matchMedia("(max-width: 680px)").matches,
    defaults = {
      text: t("botComicWelcome"),
      font: mobile ? 17 : 14,
      duration: 5,
      width: 340,
      padding: 20,
      alpha: mobile ? 95 : 90,
      radius: mobile ? 30 : 18,
      border: 2,
      outline: "#28754f",
      bg: "#ffffff",
      color: "#12302d",
      weight: 700,
      placement: mobile ? "auto" : "top",
      gap: 10,
      "offset-x": 0,
      "offset-y": mobile ? 35 : 0,
      motion: "pop",
      dismiss: "fade",
    };
  for (let [id, value] of Object.entries(defaults)) {
    let input = comicControl(id);
    if (input) input.value = String(value);
    let output = $("#bot-comic-" + id + "-value");
    if (output)
      output.textContent =
        value + (id === "alpha" ? "%" : id === "duration" ? " s" : " px");
  }
}
function comicConfig() {
  let read = (id, fallback) => comicControl(id)?.value ?? fallback;
  return {
    text: read("text", botComicDefaults.text) || botComicDefaults.text,
    font: +read("font", 14),
    duration: +read("duration", botComicDefaults.duration),
    width: +read("width", 340),
    padding: +read("padding", 20),
    alpha: +read("alpha", 90),
    radius: +read("radius", 18),
    border: +read("border", 2),
    outline: read("outline", "#28754f"),
    background: read("bg", "#ffffff"),
    color: read("color", "#12302d"),
    weight: +read("weight", 700),
    gap: +read("gap", 10),
    offsetX: +read("offset-x", 0),
    offsetY: +read("offset-y", 0),
    placement: read("placement", "top"),
    motion: read("motion", "pop"),
    dismiss: read("dismiss", "fade"),
  };
}
function botComicCloudPath(
  width,
  height,
  roundness = 18,
  tailX = 0.75,
  showTail = false,
) {
  let f = (n) => +n.toFixed(1),
    P = (u, v) => [u * width, v * height],
    curve = 0.75 + ((Math.max(8, Math.min(32, roundness)) - 8) / 24) * 0.6;
  const upper = [
      [0.02, 0.75],
      [0.02, 0.45, 0.2],
      [0.02, 0.18, 0.22],
      [0.18, 0.02, 0.32],
      [0.44, 0.02, 0.18],
      [0.68, 0.02, 0.18],
      [0.98, 0.18, 0.32],
      [0.98, 0.45, 0.2],
      [0.98, 0.75, 0.22],
    ],
    lower = [
      [0.82, 0.98, 0.32],
      [0.56, 0.98, 0.18],
      [0.28, 0.98, 0.18],
      [0.02, 0.75, 0.32],
    ];
  let [px, py] = P(...upper[0]),
    d = `M${f(px)} ${f(py)}`;
  const arc = ([u, v, k]) => {
    let [x, y] = P(u, v),
      c = Math.hypot(x - px, y - py),
      s = k * curve * c,
      R = ((c * c) / 4 + s * s) / (2 * s);
    d += `A${f(R)} ${f(R)} 0 0 1 ${f(x)} ${f(y)}`;
    px = x;
    py = y;
  };
  upper.slice(1).forEach(arc);
  lower.forEach(arc);
  return d + "Z";
}
function fitBotComicCloud(
  bubble,
  roundness = 18,
  tailX = 0.5,
  innerPadding = 20,
) {
  let shape = bubble.querySelector(".bot-comic-shape"),
    path = shape?.querySelector("path"),
    art = bubble.querySelector(".bot-comic-art"),
    text = bubble.querySelector(".bot-comic-text"),
    actions = bubble.querySelector(".bot-comic-actions");
  if (!shape || !path || !text) return;
  let horizontal = Math.max(24, innerPadding + 12),
    vertical = Math.max(28, innerPadding + 16),
    tailSpace = 24;
  let vw = innerWidth,
    vh = innerHeight,
    mobile = vw <= 680,
    landscape = vh < 480;
  if (art) {
    let flipX = bubble.dataset.side === "left",
      flipY = bubble.dataset.placement === "bottom";
    art.style.transform = [flipX ? "scaleX(-1)" : "", flipY ? "scaleY(-1)" : ""]
      .filter(Boolean)
      .join(" ");
  }
  if (mobile) {
    horizontal = Math.max(12, Math.min(40, innerPadding + 6));
    vertical = landscape
      ? Math.max(8, innerPadding)
      : Math.max(10, innerPadding + 2);
    tailSpace = 18;
  }
  bubble.style.padding = `${vertical}px ${horizontal}px ${vertical + tailSpace}px`;
  let width = shape.clientWidth,
    height = shape.clientHeight;
  bubble.dataset.fit = "ok";
  if (!width || !height) return;
  shape.setAttribute("viewBox", `0 0 ${width} ${height}`);
  path.setAttribute("d", botComicCloudPath(width, height, roundness));
  path.removeAttribute("transform");
  let angleDegrees =
    (bubble.dataset.side === "left" ? 1 : -1) *
    (bubble.dataset.placement === "bottom" ? -1 : 1) *
    10;
  text.style.setProperty("--comic-text-angle", "0deg");
  if (!path.isPointInFill || !text.offsetWidth || !text.offsetHeight) return;
  let angle = 0,
    cos = 1,
    sin = 0,
    hw = text.offsetWidth * 0.24,
    hh = text.offsetHeight * 0.22,
    cx = text.offsetLeft + text.offsetWidth / 2,
    cy = text.offsetTop + text.offsetHeight / 2,
    points = [];
  for (let a = -1; a <= 1; a += 0.5)
    for (let b = -1; b <= 1; b += 0.5)
      if (Math.abs(a) === 1 || Math.abs(b) === 1) {
        let x = a * hw,
          y = b * hh;
        points.push([cx + x * cos - y * sin, cy + x * sin + y * cos]);
      }
  if (actions && !actions.hidden) {
    let ax = actions.offsetLeft,
      ay = actions.offsetTop,
      aw = actions.offsetWidth,
      ah = actions.offsetHeight;
    points.push(
      [ax, ay],
      [ax + aw, ay],
      [ax, ay + ah],
      [ax + aw, ay + ah],
      [ax + aw / 2, ay],
      [ax + aw / 2, ay + ah],
    );
  }
  const contains = (x, y) => {
    if (bubble.dataset.side === "left") x = width - x;
    if (bubble.dataset.placement === "bottom") y = height - y;
    return path.isPointInFill(new DOMPoint(x, y));
  };
  bubble.dataset.fit = points.some(([x, y]) => !contains(x, y))
    ? "overflow"
    : "ok";
}
function positionBotComic() {
  let bubble = $("#bot-comic"),
    host = $("#bot-peeker");
  if (!bubble || !host) return;
  let cfg = comicConfig(),
    r = host.getBoundingClientRect(),
    vw = innerWidth,
    vh = innerHeight,
    mobile = vw <= 680,
    placement = cfg.placement;
  if (placement === "auto") {
    let above = r.top,
      below = vh - r.bottom;
    placement = above > below || below < 180 ? "top" : "bottom";
    if (mobile) placement = r.top + r.height / 2 > vh / 2 ? "top" : "bottom";
  }
  bubble.dataset.placement = placement;
  let side = host.classList.contains("bot-side-left") ? "left" : "right";
  bubble.dataset.side = side;
  bubble.style.maxWidth = Math.max(1, Math.min(cfg.width, vw - 48)) + "px";
  bubble.style.maxHeight = Math.max(1, vh - 48) + "px";
  let text = bubble.querySelector(".bot-comic-text"),
    actions = bubble.querySelector(".bot-comic-actions"),
    actionLimit =
      actions && !actions.hidden ? Math.min(120, Math.max(40, vh - 190)) : 0;
  if (text) text.style.maxHeight = Math.max(40, vh - 200 - actionLimit) + "px";
  if (actions) {
    actions.style.maxHeight = actionLimit + "px";
    actions.style.overflowY = actionLimit ? "auto" : "";
  }
  let margin = 24;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  bubble.style.position = "fixed";
  fitBotComicCloud(
    bubble,
    cfg.radius,
    side === "left" ? 0.25 : 0.75,
    cfg.padding,
  );
  let width = bubble.offsetWidth,
    height = bubble.offsetHeight,
    x,
    y;
  if (mobile || placement === "top" || placement === "bottom") {
    x = (vw - width) / 2;
    y = placement === "bottom" ? r.bottom + cfg.gap : r.top - height - cfg.gap;
  } else if (placement === "left") {
    x = r.left - width - cfg.gap;
    y = r.top + (r.height - height) / 2;
  } else {
    x = r.right + cfg.gap;
    y = r.top + (r.height - height) / 2;
  }
  x += cfg.offsetX;
  y += placement === "top" ? cfg.offsetY : -cfg.offsetY;
  y += 8;
  bubble.style.left =
    clamp(x, margin, Math.max(margin, vw - width - margin)) + "px";
  bubble.style.top =
    clamp(y, margin, Math.max(margin, vh - height - margin)) + "px";
}
function renderBotComic() {
  let bubble = $("#bot-comic");
  if (!bubble) return;
  if (suppressBotComicsIfDisabled()) return;
  document.body.appendChild(bubble);
  bubble.style.position = "fixed";
  let cfg = comicConfig(),
    actions = bubble.querySelector(".bot-comic-actions");
  actions.replaceChildren();
  actions.hidden = true;
  bubble.dataset.requiresAction = "false";
  bubble.querySelector(".bot-comic-text").textContent = cfg.text || "✨";
  bubble.dataset.motion = cfg.motion;
  bubble.dataset.dismiss = cfg.dismiss;
  bubble.style.setProperty("--comic-font", cfg.font + "px");
  bubble.style.setProperty("--comic-pad", cfg.padding + "px");
  bubble.style.setProperty("--comic-alpha", String(cfg.alpha / 100));
  bubble.style.setProperty("--comic-radius", cfg.radius + "px");
  bubble.style.setProperty("--comic-border", cfg.border + "px");
  bubble.style.setProperty("--comic-outline", cfg.outline);
  bubble.style.setProperty("--comic-bg", cfg.background);
  bubble.style.setProperty("--comic-color", cfg.color);
  bubble.style.fontWeight = cfg.weight;
  bubble.style.backgroundColor = "transparent";
  bubble.style.maxWidth = "min(" + cfg.width + "px, calc(100vw - 20px))";
  bubble.style.setProperty(
    "--comic-fill",
    toComicRgba(cfg.background, cfg.alpha / 100),
  );
  fitBotComicCloud(bubble, cfg.radius, 0.5, cfg.padding);
  bubble.classList.add("bot-comic-preview", "is-visible");
  bubble.classList.remove("is-hiding");
  requestAnimationFrame(positionBotComic);
}
function personalizeBotWelcome(message, force = false) {
  const prefs = state?.prefs || {},
    locale = lang(),
    sex = ["female", "male"].includes(prefs.sex) ? prefs.sex : "other";
  let text = String(message || "");
  if (locale === "uk" && sex === "female")
    text = text.replace("ти вже зробив/-ла крок", "ти вже зробила крок");
  else if (locale === "uk" && sex === "male")
    text = text.replace("ти вже зробив/-ла крок", "ти вже зробив крок");
  const name = String(prefs.name || "").trim();
  if (!name || (!force && Math.random() >= 0.35)) return text;
  const body = text
      .replace(
        /^[^\p{L}\p{N}]*(?:привіт|вітаю|вітаємо|hey there|hey|hi there|hi|hello|welcome back|welcome)[!,.…—-]?\s*/iu,
        "",
      )
      .trim(),
    intro = I[locale].botWelcomeNameIntro.replace("{name}", name),
    gender = sex === "female" ? "Female" : sex === "male" ? "Male" : "Neutral",
    options = I[locale][`botWelcomeAffection${gender}Polite`] || [],
    term =
      options.length && (force || Math.random() < 0.2)
        ? options[force ? 0 : Math.floor(Math.random() * options.length)]
        : "";
  return `${intro}${term ? ` ${term}!` : ""} ${body}`.trim();
}
let botMealGreetingNow = false;
const BOT_MEAL_GREETING_KEY = "smartdiet-bot-meal-greeting";
function botNeedsUser(actions) {
  return actions.some((a) => a && a.value !== "close");
}
function botQuietBlocks(options) {
  if (state.prefs.botQuiet !== true || botMealGreetingNow) return false;
  let actions = Array.isArray(options?.actions)
    ? options.actions
    : Array.isArray(options)
      ? options
      : [];
  return !botNeedsUser(actions);
}
function botMealGreetingDue() {
  if (botTimePeriod() === "night") return null;
  let meal = autoMeal(),
    today = iso(),
    seen = [];
  try {
    let raw = JSON.parse(localStorage.getItem(BOT_MEAL_GREETING_KEY) || "null");
    if (raw && raw.date === today && Array.isArray(raw.meals)) seen = raw.meals;
  } catch (_) {}
  return seen.includes(meal) ? null : { meal, today, seen };
}
function markBotMealGreeting(due) {
  try {
    localStorage.setItem(
      BOT_MEAL_GREETING_KEY,
      JSON.stringify({ date: due.today, meals: [...due.seen, due.meal] }),
    );
  } catch (_) {}
}
function scheduleBotWelcome(delay = 1000) {
  if (
    state.prefs.botMode === "button" ||
    botWelcomeShown ||
    botWelcomeScheduled
  )
    return;
  botWelcomeScheduled = true;
  botWelcomeTimer = setTimeout(() => {
    botWelcomeScheduled = false;
    botWelcomeTimer = null;
    if (
      state.prefs.botMode === "button" ||
      botComicTouched ||
      botComicPreview ||
      document.querySelector(".modal-back.open,.chat-panel.open")
    )
      return;
    let due = null;
    if (state.prefs.botQuiet === true) {
      due = botMealGreetingDue();
      if (!due) {
        botWelcomeShown = true;
        return;
      }
    }
    if (botTimePeriod() === "night" && botMotion === "sleeping")
      setBotMotion("sleepy", undefined, true);
    let locale = lang(),
      pool = I[locale].botWelcomePolite;
    if (!Array.isArray(pool) || !pool.length) return;
    let message = pool[Math.floor(Math.random() * pool.length)];
    botMealGreetingNow = due !== null;
    try {
      showBotComic(
        locale === "uk" ? message : personalizeBotWelcome(message),
        true,
      );
    } finally {
      botMealGreetingNow = false;
    }
    if (due) markBotMealGreeting(due);
    botWelcomeShown = true;
  }, delay);
}
function syncBotComicDim() {
  let dim = $("#bot-comic-dim"),
    bubble = $("#bot-comic"),
    visible =
      botAssistantEnabled() &&
      !botComicPreview &&
      Boolean(bubble?.classList.contains("is-visible")),
    blocking = visible && bubble?.dataset.requiresAction === "true";
  dim?.classList.toggle("is-visible", visible);
  dim?.classList.toggle("is-action-blocking", Boolean(blocking));
  document.body.classList.toggle(
    "bot-comic-action-blocking",
    Boolean(blocking),
  );
}
function showBotComic(message, options = {}) {
  if (suppressBotComicsIfDisabled() || botQuietBlocks(options)) return;
  botComicActionResolve?.(null);
  botComicActionResolve = null;
  let startup = options === true,
    actions = Array.isArray(options?.actions)
      ? options.actions
      : Array.isArray(options)
        ? options
        : [],
    requireChoice = actions.length > 0;
  if (botComicPreview || (startup && botComicTouched)) return;
  if (startup && document.querySelector(".modal-back.open,.chat-panel.open"))
    return;
  let bubble = $("#bot-comic");
  if (!bubble || (state.prefs.botMode === "button" && !options?.force)) return;
  clearTimeout(botComicTimer);
  botComicTimer = null;
  let sequence = ++botComicSequence,
    cfg = comicConfig(),
    actionBox = bubble.querySelector(".bot-comic-actions");
  actionBox.replaceChildren();
  let resolveAction = null,
    promise = requireChoice
      ? new Promise((resolve) => {
          resolveAction = resolve;
          botComicActionResolve = resolve;
        })
      : undefined;
  actions.forEach((item) => {
    let choice =
        typeof item === "string" ? { label: item, value: item } : item || {},
      button = document.createElement("button");
    button.type = "button";
    if (choice.action) button.dataset.action = choice.action;
    if (choice.id) button.id = choice.id;
    button.textContent = String(choice.label ?? choice.value ?? "");
    button.addEventListener("click", () => {
      let value = choice.value ?? choice.label;
      try {
        choice.onSelect?.(value);
      } finally {
        resolveAction?.(value);
        botComicActionResolve = null;
        hideBotComic();
      }
    });
    actionBox.appendChild(button);
  });
  actionBox.hidden = !requireChoice;
  bubble.dataset.requiresAction = String(requireChoice);
  bubble.dataset.allowDismiss = String(Boolean(options?.dismissible));
  bubble.dataset.startupWelcome = String(startup);
  bubble.querySelector(".bot-comic-text").textContent =
    message || t("botComicWelcome");
  bubble.dataset.motion = cfg.motion;
  bubble.dataset.dismiss = cfg.dismiss;
  bubble.style.setProperty("--comic-font", cfg.font + "px");
  bubble.style.setProperty("--comic-pad", cfg.padding + "px");
  bubble.style.setProperty("--comic-alpha", String(cfg.alpha / 100));
  bubble.style.setProperty("--comic-radius", cfg.radius + "px");
  bubble.style.setProperty("--comic-border", cfg.border + "px");
  bubble.style.setProperty("--comic-outline", cfg.outline);
  bubble.style.setProperty("--comic-bg", cfg.background);
  bubble.style.setProperty("--comic-color", cfg.color);
  bubble.style.fontWeight = cfg.weight;
  bubble.style.backgroundColor = "transparent";
  bubble.style.maxWidth = "min(" + cfg.width + "px, calc(100vw - 20px))";
  bubble.style.setProperty(
    "--comic-fill",
    toComicRgba(cfg.background, cfg.alpha / 100),
  );
  bubble.classList.remove("bot-comic-preview", "is-hiding", "is-visible");
  bubble.dataset.placement = cfg.placement;
  requestAnimationFrame(() => {
    if (sequence !== botComicSequence) return;
    positionBotComic();
    bubble.classList.add("is-visible");
    syncBotComicDim();
  });
  if (!requireChoice && !startup)
    botComicTimer = setTimeout(
      () => {
        if (sequence === botComicSequence) hideBotComic();
      },
      Math.max(1, +options?.duration || cfg.duration) * 1000,
    );
  return promise;
}
function restoreBotComicPreview() {
  let bubble = $("#bot-comic");
  if (!bubble) return;
  document.body.appendChild(bubble);
  bubble.style.position = "fixed";
}
function hideBotComic(immediate = false) {
  let bubble = $("#bot-comic");
  if (!bubble) return;
  let closingStartupWelcome = bubble.dataset.startupWelcome === "true",
    closingChatChoice = bubble.dataset.chatChoice === "true";
  bubble.dataset.startupWelcome = "false";
  bubble.dataset.chatChoice = "false";
  if (
    (closingStartupWelcome || closingChatChoice) &&
    botTimePeriod() === "night" &&
    !document.querySelector(".chat-panel.open")
  )
    scheduleBotSleepReturn(1000);
  botComicActionResolve?.(null);
  botComicActionResolve = null;
  ++botComicSequence;
  clearTimeout(botComicTimer);
  botComicTimer = null;
  if (immediate) {
    bubble.classList.remove("is-visible", "is-hiding", "bot-comic-preview");
    syncBotComicDim();
    restoreBotComicPreview();
    return;
  }
  bubble.classList.add("is-hiding");
  bubble.classList.remove("is-visible");
  syncBotComicDim();
  setTimeout(() => {
    if (bubble.classList.contains("is-hiding")) {
      bubble.classList.remove("is-hiding", "bot-comic-preview");
      restoreBotComicPreview();
    }
  }, 350);
}
(function () {
  let toggle = $("#bot-comic-preview-toggle"),
    controls = $("#bot-comic-controls");
  toggle.addEventListener("click", () => {
    botComicPreview = toggle.getAttribute("aria-checked") !== "true";
    toggle.setAttribute("aria-checked", String(botComicPreview));
    controls.hidden = !botComicPreview;
    if (botComicPreview) renderBotComic();
    else hideBotComic(true);
  });
  $("#bot-comic-dismiss-test").addEventListener("click", () => {
    if (!botComicPreview) return;
    hideBotComic();
    setTimeout(() => {
      if (botComicPreview) renderBotComic();
    }, 370);
  });
  controls.addEventListener("input", (e) => {
    if (e.target.matches('input[type="range"]')) {
      let output = $("#" + e.target.id + "-value");
      if (output)
        output.textContent =
          e.target.value +
          (e.target.id === "bot-comic-alpha"
            ? "%"
            : e.target.id === "bot-comic-duration"
              ? " s"
              : " px");
    }
    if (botComicPreview) renderBotComic();
  });
  controls.addEventListener("change", () => {
    if (botComicPreview) renderBotComic();
  });
  let bubble = $("#bot-comic");
  document.addEventListener(
    "pointerdown",
    (e) => {
      botComicTouched = true;
      if (botComicPreview || !bubble.classList.contains("is-visible")) return;
      if (
        bubble.dataset.requiresAction === "true" &&
        bubble.dataset.allowDismiss !== "true"
      )
        return;
      if (bubble.dataset.requiresAction === "true" && bubble.contains(e.target))
        return;
      hideBotComic();
    },
    true,
  );
  let comicResizeObserver =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(() =>
          requestAnimationFrame(() => {
            if (bubble.classList.contains("is-visible") || botComicPreview)
              positionBotComic();
          }),
        )
      : null;
  comicResizeObserver?.observe(bubble.querySelector(".bot-comic-text"));
  comicResizeObserver?.observe(bubble.querySelector(".bot-comic-actions"));
  document.fonts?.ready?.then(() => {
    if (bubble.classList.contains("is-visible") || botComicPreview)
      positionBotComic();
  });
  window.addEventListener("resize", () => {
    if (bubble.classList.contains("is-visible") || botComicPreview)
      positionBotComic();
  });
  window.addEventListener(
    "scroll",
    () => {
      if (bubble.classList.contains("is-visible") || botComicPreview)
        positionBotComic();
    },
    true,
  );
})();
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && botSleepPromptActive) {
    botSleepPromptActive = false;
    hideBotComic();
    scheduleBotSleepReturn(1000);
  }
  if (
    e.key === "Escape" &&
    $("#bot-comic")?.classList.contains("is-visible") &&
    $("#bot-comic")?.dataset.allowDismiss === "true"
  ) {
    hideBotComic();
    if (botTimePeriod() === "night") scheduleBotSleepReturn(1000);
  }
  if (e.key === "Escape" && $("#bot-service-modal").classList.contains("open"))
    closeBotServiceMenu();
});
let botNightWakeTimer = null;
function setBotMotion(m, dur, hold = false) {
  let period = botTimePeriod();
  if (period === "night" && m !== "sleeping" && !(m === "sleepy" && hold))
    return;
  if (m === "idle" || (m === "sleeping" && period !== "night"))
    m = botTimeBaseline(period);
  if (period !== "day" && m !== "sleeping") {
    m = "sleepy";
    dur = undefined;
    hold = true;
  } else if (
    botWearsSleepwear(period) &&
    [
      "wave",
      "celebration",
      "success",
      "play",
      "wink",
      "like",
      "nod",
      "curious",
    ].includes(m)
  ) {
    m = "sleepy";
    dur = undefined;
  }
  let allowed = [
    "idle",
    "wave",
    "thinking",
    "success",
    "celebration",
    "play",
    "wink",
    "like",
    "sad",
    "surprise",
    "nod",
    "sleepy",
    "scratch",
    "curious",
    "oops",
    "sleeping",
  ];
  if (!allowed.includes(m)) return;
  let host = document.getElementById("bot-peeker"),
    zzz = document.getElementById("bot-zzz");
  if (host) {
    host.dataset.timePeriod = period;
    setBotSleepwearClass(host, botWearsSleepwear(period));
  }
  zzz?.classList.toggle("is-sleeping", m === "sleeping");
  botMotion = m;
  botMotionStartedAt = performance.now() / 1000;
  playBotSpineMotion(m);
  if (botTimer) clearTimeout(botTimer);
  if (m !== "idle" && m !== "sleeping" && !hold && (m !== "thinking" || dur)) {
    botTimer = setTimeout(
      () => applyBotTimeBaseline(),
      dur ||
        (m === "celebration"
          ? 5200
          : m === "scratch"
            ? 2600
            : m === "oops"
              ? 2800
              : m === "sleepy"
                ? 4200
                : m === "wink"
                  ? 1500
                  : m === "sad"
                    ? 2800
                    : m === "surprise"
                      ? 1500
                      : 2400),
    );
  }
}
function applyBotTimeBaseline() {
  let period = botTimePeriod(),
    host = document.getElementById("bot-peeker");
  if (host) {
    host.dataset.timePeriod = period;
    setBotSleepwearClass(host, botWearsSleepwear(period));
  }
  setBotMotion(botTimeBaseline(period), undefined, true);
}
function syncBotTimePeriod() {
  let host = document.getElementById("bot-peeker");
  if (!host) return;
  let period = botTimePeriod();
  if (host.dataset.timePeriod !== period) {
    if (botTimer) clearTimeout(botTimer);
    if (botNightWakeTimer) clearTimeout(botNightWakeTimer);
    botNightWakeTimer = null;
    applyBotTimeBaseline();
  }
}
function wakeBotAtNight() {
  if (botNightWakeTimer) clearTimeout(botNightWakeTimer);
  botNightWakeTimer = null;
  setBotMotion("sleepy", undefined, true);
}
function nextRandomBotMotion() {
  if (!botMotionQueue.length) {
    botMotionQueue = [
      "wave",
      "thinking",
      "celebration",
      "wink",
      "nod",
      "surprise",
    ].sort(() => Math.random() - 0.5);
    if (botMotionQueue[0] === lastRandomBotMotion)
      botMotionQueue.push(botMotionQueue.shift());
  }
  return (lastRandomBotMotion = botMotionQueue.shift());
}
function configureBotAnimations(frequency) {
  if (botInterval) clearInterval(botInterval);
  botInterval = null;
  if (
    !frequency ||
    (window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  )
    return;
  botInterval = setInterval(() => {
    if (botMotion === "idle" && botTimePeriod() === "day" && !document.hidden) {
      let motion = nextRandomBotMotion();
      setBotMotion(motion, motion === "thinking" ? 3600 : undefined);
      if (botSpineRig)
        botSpineRig.host.dataset.spineAutoMotionCount = String(
          (Number(botSpineRig.host.dataset.spineAutoMotionCount) || 0) + 1,
        );
    }
  }, frequency);
}
window.nutritionBot = {
  idle: () => setBotMotion("idle"),
  wave: () => setBotMotion("wave"),
  thinking: () => setBotMotion("thinking"),
  success: () => setBotMotion("success"),
  celebration: () => setBotMotion("celebration"),
  play: (m, d) => setBotMotion(m, d),
  wink: () => setBotMotion("wink"),
  like: () => setBotMotion("like"),
  sad: () => setBotMotion("sad"),
  surprise: () => setBotMotion("surprise"),
  nod: () => setBotMotion("nod"),
  sleepy: () => setBotMotion("sleepy"),
  scratch: () => setBotMotion("scratch"),
  curious: () => setBotMotion("curious"),
  oops: () => setBotMotion("oops"),
  sleeping: () => setBotMotion("sleeping"),
  say: (text, options) => showBotComic(text, options || {}),
  tip: (text, options) => showBotComic(text, options || {}),
  ask: (text, actions) =>
    showBotComic(text, { actions: Array.isArray(actions) ? actions : [] }),
  hideMessage: () => hideBotComic(),
};
function triggerEcoConfetti(origin) {
  if (
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  let canvas = document.getElementById("confetti-canvas");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "confetti-canvas";
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999";
    document.body.appendChild(canvas);
  }
  let ctx = canvas.getContext("2d"),
    dpr = window.devicePixelRatio || 1,
    w = window.innerWidth,
    h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  let host = document.getElementById("bot-peeker"),
    rect = host?.getBoundingClientRect(),
    ox =
      origin?.x ??
      (rect && !host.classList.contains("hidden")
        ? rect.left + rect.width / 2
        : w / 2),
    oy =
      origin?.y ??
      (rect && !host.classList.contains("hidden")
        ? rect.top + rect.height / 2
        : h * 0.4),
    colors = ["#28754f", "#34d399", "#10b981", "#f59e0b", "#fbbf24", "#3b82f6"],
    parts = [];
  for (let i = 0; i < 42; i++) {
    let a = (2 * Math.PI * i) / 42 + (Math.random() - 0.5) * 0.5,
      v = 4 + Math.random() * 7;
    parts.push({
      x: ox,
      y: oy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 3,
      size: 5 + Math.random() * 7,
      c: colors[i % colors.length],
      life: 1,
      rot: Math.random() * 6,
      leaf: i % 3 === 0,
      star: i % 3 === 1,
    });
  }
  function frame() {
    ctx.clearRect(0, 0, w, h);
    let alive = 0;
    for (let p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.2;
      p.life -= 0.016;
      p.rot += 0.08;
      if (p.life <= 0) continue;
      alive++;
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      if (p.leaf) {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.45, p.size, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.star) {
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          let r = k % 2 ? p.size * 0.35 : p.size;
          ctx.lineTo(
            Math.cos((k * Math.PI) / 4) * r,
            Math.sin((k * Math.PI) / 4) * r,
          );
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (alive) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, w, h);
  }
  requestAnimationFrame(frame);
}
function resetBotInactivity() {
  if (botTimePeriod() === "night") return;
  if (botMotion === "sleeping") applyBotTimeBaseline();
}
["pointerdown", "pointermove", "keydown", "scroll"].forEach((type) =>
  window.addEventListener(type, resetBotInactivity, {
    passive: true,
    capture: true,
  }),
);
applyBotTimeBaseline();
setInterval(syncBotTimePeriod, 15000);
document.addEventListener("visibilitychange", syncBotTimePeriod);
window.addEventListener(
  "pointermove",
  (e) => {
    let host = document.getElementById("bot-peeker");
    if (
      !host ||
      host.classList.contains("hidden") ||
      host.classList.contains("bot-overlay-hidden")
    )
      return;
    let r = host.getBoundingClientRect(),
      left = host.classList.contains("bot-side-left");
    window.botGaze = {
      x: Math.max(
        -1.5,
        Math.min(
          1.5,
          ((e.clientX - (r.left + r.width / 2)) / 220) * (left ? -1 : 1),
        ),
      ),
      y: Math.max(
        -1.3,
        Math.min(1.3, (e.clientY - (r.top + r.height * 0.35)) / 250),
      ),
      t: performance.now() / 1000,
    };
  },
  { passive: true },
);
function clearBotFabTimer() {
  if (botFabTimer) clearTimeout(botFabTimer);
  botFabTimer = null;
}
let botActionCloseTimer = null,
  activeBotPeeker = null,
  botSleepPromptActive = false;
function scheduleBotSleepReturn(delay = 1000) {
  clearTimeout(botNightWakeTimer);
  botNightWakeTimer = setTimeout(() => {
    botNightWakeTimer = null;
    if (botTimePeriod() === "night") setBotMotion("sleeping", undefined, true);
    else applyBotTimeBaseline();
  }, delay);
}
function showBotSleepWakePrompt(mascot) {
  botSleepPromptActive = true;
  wakeBotAtNight();
  showBotComic(t("botSleepWakeQuestion"), {
    force: true,
    actions: [
      {
        label: t("botSleepWakeYes"),
        value: "yes",
        onSelect: () => {
          setTimeout(() => {
            botSleepPromptActive = false;
            toggleBotPoppedFab(true, mascot, true);
          }, 360);
        },
      },
      {
        label: t("botSleepWakeNo"),
        value: "no",
        onSelect: () => {
          botSleepPromptActive = false;
          scheduleBotSleepReturn(1000);
        },
      },
    ],
  });
}
function positionPoppedFab(
  mascot = activeBotPeeker || document.getElementById("bot-peeker"),
) {
  positionPoppedFabCore(mascot);
  positionFaqFab(mascot);
}
function positionFaqFab(mascot) {
  let faq = document.getElementById("bot-faq-action-fab"),
    chat = document.getElementById("bot-chat-action-fab"),
    settings = document.getElementById("bot-settings-fab");
  if (
    !faq ||
    !chat ||
    !settings ||
    !mascot ||
    mascot.classList.contains("hidden")
  )
    return;
  let size = faq.offsetWidth || 58,
    mr = mascot.getBoundingClientRect(),
    rcx = mr.left + mr.width / 2,
    rcy = mr.top + mr.height / 2,
    sx = parseFloat(settings.style.left) + (settings.offsetWidth || 56) / 2,
    sy = parseFloat(settings.style.top) + (settings.offsetHeight || 56) / 2,
    cx = parseFloat(chat.style.left) + (chat.offsetWidth || 56) / 2,
    cy = parseFloat(chat.style.top) + (chat.offsetHeight || 56) / 2,
    r = (Math.hypot(sx - rcx, sy - rcy) + Math.hypot(cx - rcx, cy - rcy)) / 2,
    a1 = Math.atan2(sy - rcy, sx - rcx),
    a2 = Math.atan2(cy - rcy, cx - rcx),
    d = a2 - a1;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  let a = a1 + d / 2,
    fx = rcx + r * Math.cos(a),
    fy = rcy + r * Math.sin(a),
    left = Math.max(
      8,
      Math.min(window.innerWidth - size - 8, Math.round(fx - size / 2)),
    ),
    top = Math.max(
      8,
      Math.min(window.innerHeight - size - 8, Math.round(fy - size / 2)),
    );
  faq.style.left = `${left}px`;
  faq.style.top = `${top}px`;
  faq.style.bottom = "auto";
  faq.style.right = "auto";
  faq.style.setProperty(
    "--bot-menu-from-x",
    `${Math.round(rcx - (left + size / 2))}px`,
  );
  faq.style.setProperty(
    "--bot-menu-from-y",
    `${Math.round(rcy - (top + size / 2))}px`,
  );
}
let faqOpenIndex = -1;
function renderFaqItem(q, a, i) {
  return `<div class="faq-item"><button type="button" class="faq-question" data-faq-index="${i}" aria-expanded="false" aria-controls="faq-answer-${i}"><span>${esc(q)}</span><svg class="faq-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="faq-answer" id="faq-answer-${i}" role="region" aria-hidden="true"><div class="faq-answer-inner">${esc(a)}</div></div></div>`;
}
function renderFaq() {
  let list = $("#faq-list");
  if (!list) return;
  let items = I[lang()].faqItems || [],
    cats = I[lang()].faqCategories || [];
  let catMap = new Map();
  cats.forEach((c) => catMap.set(c.id, { title: c.title, items: [] }));
  let uncategorized = [];
  items.forEach((item, i) => {
    let enriched = { ...item, index: i };
    if (item.cat && catMap.has(item.cat))
      catMap.get(item.cat).items.push(enriched);
    else uncategorized.push(enriched);
  });
  let html = "";
  for (let [catId, catObj] of catMap.entries()) {
    if (!catObj.items.length) continue;
    html += `<div class="faq-category" data-category="${esc(catId)}"><div class="faq-category-header"><span class="faq-category-title">${esc(catObj.title)}</span><span class="faq-category-count">${catObj.items.length}</span></div><div class="faq-category-items">${catObj.items.map((it) => renderFaqItem(it.q, it.a, it.index)).join("")}</div></div>`;
  }
  if (uncategorized.length) {
    html += `<div class="faq-category"><div class="faq-category-items">${uncategorized.map((it) => renderFaqItem(it.q, it.a, it.index)).join("")}</div></div>`;
  }
  list.innerHTML = html;
  faqOpenIndex = -1;
}
let faqCenterTimer = null;
function setFaqOpen(index) {
  let list = $("#faq-list");
  if (!list) return;
  faqOpenIndex = index;
  let rows = list.querySelectorAll(".faq-item");
  rows.forEach((row, i) => {
    let open = i === index;
    row.classList.toggle("is-open", open);
    row
      .querySelector(".faq-question")
      .setAttribute("aria-expanded", String(open));
    row.querySelector(".faq-answer").setAttribute("aria-hidden", String(!open));
  });
  if (index >= 0 && rows[index]) {
    let row = rows[index];
    clearTimeout(faqCenterTimer);
    faqCenterTimer = setTimeout(
      () => row.scrollIntoView({ behavior: "smooth", block: "center" }),
      320,
    );
  }
}
function openFaq() {
  let m = $("#faq-modal");
  if (!m) return;
  renderFaq();
  closeOtherWindows(m);
  m.classList.add("open");
  updateScrollLock();
}
function closeFaq() {
  let m = $("#faq-modal");
  if (m) m.classList.remove("open");
  updateScrollLock();
}
$("#faq-list").addEventListener("click", (e) => {
  let b = e.target.closest("[data-faq-index]");
  if (!b) return;
  let i = +b.dataset.faqIndex;
  setFaqOpen(faqOpenIndex === i ? -1 : i);
});
$("#faq-close").onclick = closeFaq;
$("#faq-modal").onclick = (e) => {
  if (e.target === $("#faq-modal")) closeFaq();
};
function toggleBotPoppedFab(force, anchor, confirmedWake = false) {
  if (botSleepPromptActive) return;
  let fab = document.getElementById("bot-chat-action-fab"),
    settings = document.getElementById("bot-settings-fab"),
    faqFab = document.getElementById("bot-faq-action-fab"),
    mascot = anchor || activeBotPeeker || document.getElementById("bot-peeker");
  if (!fab || !mascot || mascot.classList.contains("hidden")) return;
  let isPopped = document.body.classList.contains("bot-actions-open"),
    open = typeof force === "boolean" ? force : !isPopped;
  if (
    open &&
    botTimePeriod() === "night" &&
    botMotion === "sleeping" &&
    !confirmedWake
  ) {
    showBotSleepWakePrompt(mascot);
    return;
  }
  clearBotFabTimer();
  if (botActionCloseTimer) {
    clearTimeout(botActionCloseTimer);
    botActionCloseTimer = null;
  }
  if (open) {
    activeBotPeeker = mascot;
    positionPoppedFab(mascot);
    if (botTimePeriod() === "night") setBotMotion("sleepy", undefined, true);
    else setBotMotion("wave");
    fab.classList.remove("bot-action-closing");
    fab.setAttribute("aria-hidden", "false");
    fab.setAttribute("tabindex", "0");
    if (settings) {
      settings.classList.remove("bot-action-closing");
      settings.setAttribute("aria-hidden", "false");
      settings.setAttribute("tabindex", "0");
    }
    if (faqFab) {
      faqFab.classList.remove("bot-action-closing");
      faqFab.setAttribute("aria-hidden", "false");
      faqFab.setAttribute("tabindex", "0");
    }
    document.body.classList.remove("bot-actions-closing");
    document.body.classList.add("bot-actions-open");
    if (mascot) mascot.setAttribute("aria-expanded", "true");
    botFabTimer = setTimeout(() => toggleBotPoppedFab(false), 5000);
  } else {
    document.body.classList.remove("bot-actions-open");
    document.body.classList.add("bot-actions-closing");
    if (mascot) mascot.setAttribute("aria-expanded", "false");
    activeBotPeeker = null;
    fab.classList.add("bot-action-closing");
    fab.setAttribute("tabindex", "-1");
    if (settings) {
      settings.classList.add("bot-action-closing");
      settings.setAttribute("aria-hidden", "true");
      settings.setAttribute("tabindex", "-1");
    }
    if (faqFab) {
      faqFab.classList.add("bot-action-closing");
      faqFab.setAttribute("aria-hidden", "true");
      faqFab.setAttribute("tabindex", "-1");
    }
    botActionCloseTimer = setTimeout(() => {
      fab.classList.remove("bot-action-closing");
      fab.setAttribute("aria-hidden", "true");
      settings?.classList.remove("bot-action-closing");
      faqFab?.classList.remove("bot-action-closing");
      document.body.classList.remove("bot-actions-closing");
      botActionCloseTimer = null;
      if (botTimePeriod() === "night") scheduleBotSleepReturn(1000);
    }, 380);
  }
}
let peeker = document.getElementById("bot-peeker"),
  scratchGesture = null;
function endBotScratch(e) {
  if (!scratchGesture || e.pointerId !== scratchGesture.pointerId) return;
  let gesture = scratchGesture;
  scratchGesture = null;
  window.removeEventListener("pointermove", moveBotScratch);
  window.removeEventListener("pointerup", endBotScratch);
  window.removeEventListener("pointercancel", endBotScratch);
  clearTimeout(gesture.timer);
  if (gesture.distance >= 34 && gesture.reversals >= 2) {
    gesture.host.dataset.spineScratchCount = String(
      (Number(gesture.host.dataset.spineScratchCount) || 0) + 1,
    );
    gesture.host.dataset.spineScratchClickUntil = String(Date.now() + 450);
    setBotMotion("scratch", 2600);
  }
}
function moveBotScratch(e) {
  let g = scratchGesture;
  if (!g || e.pointerId !== g.pointerId) return;
  let dx = e.clientX - g.x,
    dy = e.clientY - g.y,
    step = Math.hypot(dx, dy);
  if (step < 1) return;
  let direction = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : Math.sign(dy);
  if (g.direction && direction && direction !== g.direction) g.reversals++;
  g.direction = direction;
  g.distance += step;
  g.x = e.clientX;
  g.y = e.clientY;
}
if (peeker) {
  peeker.addEventListener("pointerdown", (e) => {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      e.target.closest("button,a,input,select")
    )
      return;
    if (scratchGesture) endBotScratch({ pointerId: scratchGesture.pointerId });
    scratchGesture = {
      host: peeker,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      distance: 0,
      reversals: 0,
      timer: setTimeout(() => endBotScratch({ pointerId: e.pointerId }), 1800),
    };
    window.addEventListener("pointermove", moveBotScratch);
    window.addEventListener("pointerup", endBotScratch);
    window.addEventListener("pointercancel", endBotScratch);
  });
  peeker.addEventListener("click", (e) => {
    if (Number(peeker.dataset.spineScratchClickUntil) > Date.now()) {
      delete peeker.dataset.spineScratchClickUntil;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    toggleBotPoppedFab();
  });
  peeker.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleBotPoppedFab();
    }
  });
}
/* Assistant swipe: drag across the screen, fling past the opposite edge, turn and glide back */
(function () {
  let host = document.getElementById("bot-peeker");
  if (!host) return;
  let swipe = null,
    busy = false;
  const sideOf = () =>
    host.classList.contains("bot-side-left") ? "left" : "right";
  const flipOf = (side) => (side === "left" ? -1 : 1);
  const restOf = (side) => {
    let prevT = host.style.transform,
      prevTr = host.style.transition,
      cur = sideOf();
    host.style.transition = "none";
    host.style.transform = "translateX(0px)";
    host.classList.toggle("bot-side-left", side === "left");
    let r = host.getBoundingClientRect();
    host.classList.toggle("bot-side-left", cur === "left");
    host.style.transform = prevT;
    host.style.transition = prevTr;
    return { left: r.left, width: r.width };
  };
  const play = (frames, opts) =>
    host.animate(frames, Object.assign({ fill: "forwards" }, opts)).finished;
  const finish = (side, moved) => {
    host.getAnimations().forEach((a) => a.cancel());
    host.classList.toggle("bot-side-left", side === "left");
    host.style.transform = "";
    host.style.transition = "";
    busy = false;
    if (moved) {
      state.prefs.botSide = side;
      save();
      let sel = $("#pref-bot-side");
      if (sel) sel.value = side;
      positionPoppedFab();
      if (typeof window.updateScrollTopSide === "function") {
        window.updateScrollTopSide(side);
      }
    }
  };
  async function settle(side, dx, vx) {
    let from = sideOf(),
      sA = flipOf(from);
    if (side === from) {
      await play(
        [
          { transform: `translateX(${dx}px) scaleX(${sA})` },
          { transform: `translateX(0px) scaleX(${sA})` },
        ],
        { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
      finish(from, false);
    } else {
      await fling(side, dx, vx);
    }
  }
  async function fling(side, dx, vx) {
    if (typeof window.updateScrollTopSide === "function") {
      window.updateScrollTopSide(side);
    }
    let from = sideOf(),
      sA = flipOf(from),
      sB = flipOf(side),
      A = restOf(from),
      B = restOf(side),
      W = window.innerWidth;
    let outLeft = side === "left" ? -A.width * 1.8 : W + A.width * 0.8;
    let dxOut = outLeft - A.left,
      dxRest = B.left - A.left;
    let distOut = Math.max(1, Math.abs(dxOut - dx));
    let speed = Math.max(1.1, Math.abs(vx || 0));
    let durOut = Math.round(Math.max(80, Math.min(240, distOut / speed)));
    await play(
      [
        { transform: `translateX(${dx}px) scaleX(${sA})` },
        { transform: `translateX(${dxOut}px) scaleX(${sA})` },
      ],
      { duration: durOut, easing: "linear" },
    );
    await play(
      [
        { transform: `translateX(${dxOut}px) scaleX(${sA})` },
        { transform: `translateX(${dxOut}px) scaleX(0)`, offset: 0.5 },
        { transform: `translateX(${dxOut}px) scaleX(${sB})` },
      ],
      { duration: 180, easing: "ease-in-out" },
    );
    await play(
      [
        { transform: `translateX(${dxOut}px) scaleX(${sB})` },
        { transform: `translateX(${dxRest}px) scaleX(${sB})` },
      ],
      { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
    finish(side, true);
  }
  function onMove(e) {
    let s = swipe;
    if (!s || e.pointerId !== s.id) return;
    let dx = e.clientX - s.x0,
      dy = e.clientY - s.y0;
    if (!s.active) {
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy)) return;
      s.active = true;
      if (document.body.classList.contains("bot-actions-open"))
        toggleBotPoppedFab(false);
      host.style.transition = "none";
    }
    let now = performance.now();
    s.samples = s.samples.filter((p) => now - p.t <= 120);
    s.samples.push({ x: e.clientX, t: now });
    s.dx = dx;
    host.style.transform = `translateX(${dx}px) scaleX(${flipOf(s.side)})`;
  }
  function onEnd(e) {
    let s = swipe;
    if (!s || (e && e.pointerId !== s.id)) return;
    swipe = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onEnd);
    window.removeEventListener("pointercancel", onEnd);
    if (!s.active) return;
    host.dataset.spineScratchClickUntil = String(Date.now() + 450);
    busy = true;
    let now = performance.now(),
      recent = s.samples.filter((p) => now - p.t <= 120);
    let vx =
      recent.length > 1
        ? (recent[recent.length - 1].x - recent[0].x) /
          Math.max(1, recent[recent.length - 1].t - recent[0].t)
        : 0;
    let toward = s.side === "right" ? -1 : 1,
      target = s.side === "right" ? "left" : "right";
    let towardOpposite = Math.sign(s.dx) === toward;
    if (
      towardOpposite &&
      ((Math.abs(s.dx) >= 48 &&
        Math.abs(vx) >= 0.5 &&
        Math.sign(vx) === toward) ||
        Math.abs(s.dx) >= window.innerWidth / 3)
    )
      fling(target, s.dx, vx);
    else settle(s.side, s.dx, vx);
  }
  host.addEventListener("pointerdown", (e) => {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      busy ||
      swipe ||
      e.target.closest("button,a,input,select")
    )
      return;
    if (
      host.classList.contains("hidden") ||
      host.classList.contains("bot-overlay-hidden")
    )
      return;
    swipe = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      side: sideOf(),
      active: false,
      dx: 0,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  });
})();
let botSettingsAction = document.getElementById("bot-settings-fab");
if (botSettingsAction)
  botSettingsAction.addEventListener("click", () => {
    closeOtherWindows(null);
    toggleBotPoppedFab(false);
    showView("settings", "bot-appearance-card");
    if (botTimePeriod() === "night") scheduleBotSleepReturn(1000);
  });
function showBotChatChoice() {
  window.nutritionBot?.thinking?.();
  let bubble = $("#bot-comic");
  if (bubble) bubble.dataset.chatChoice = "true";
  showBotComic(t("botChatChoicePrompt"), {
    force: true,
    dismissible: true,
    actions: [
      {
        label: t("botChatChoiceChat"),
        action: "open-ask",
        value: "chat",
        onSelect: () => {
          openAsk();
        },
      },
      {
        label: t("botChatChoiceCalc"),
        action: "open-calc",
        value: "calc",
        onSelect: () => {
          openDietitianCalc();
        },
      },
    ],
  });
}
let botChatAction = document.getElementById("bot-chat-action-fab");
if (botChatAction)
  botChatAction.addEventListener("click", () => {
    toggleBotPoppedFab(false);
    showBotChatChoice();
  });
let botFaqAction = document.getElementById("bot-faq-action-fab");
if (botFaqAction)
  botFaqAction.addEventListener("click", () => {
    closeOtherWindows(null);
    toggleBotPoppedFab(false);
    openFaq();
  });
document.addEventListener("click", (e) => {
  let fab = document.getElementById("bot-chat-action-fab"),
    peeker = document.getElementById("bot-peeker"),
    settings = document.getElementById("bot-settings-fab");
  if (!fab || !document.body.classList.contains("bot-actions-open")) return;
  if (
    peeker?.contains(e.target) ||
    fab.contains(e.target) ||
    settings?.contains(e.target) ||
    document.getElementById("bot-faq-action-fab")?.contains(e.target)
  )
    return;
  toggleBotPoppedFab(false);
});
["pointerdown", "pointermove", "wheel", "touchmove", "scroll"].forEach((type) =>
  document.addEventListener(
    type,
    (e) => {
      if (!document.body.classList.contains("bot-actions-open")) return;
      if (type === "pointermove" && e.buttons === 0) return;
      let peeker = document.getElementById("bot-peeker"),
        fab = document.getElementById("bot-chat-action-fab"),
        settings = document.getElementById("bot-settings-fab");
      if (
        type !== "scroll" &&
        e.target &&
        (peeker?.contains(e.target) ||
          fab?.contains(e.target) ||
          settings?.contains(e.target) ||
          document.getElementById("bot-faq-action-fab")?.contains(e.target))
      )
        return;
      toggleBotPoppedFab(false);
    },
    { capture: true, passive: true },
  ),
);
function syncBotOverlay() {
  let peeker = document.getElementById("bot-peeker"),
    chat = document.getElementById("chat-panel"),
    ask = document.getElementById("ask-panel"),
    blocked = Boolean(
      (chat && chat.classList.contains("open")) ||
      (ask && ask.classList.contains("open")),
    );
  if (!peeker) return;
  if (blocked && document.body.classList.contains("bot-actions-open"))
    toggleBotPoppedFab(false);
  if (botOverlayTimer) {
    clearTimeout(botOverlayTimer);
    botOverlayTimer = null;
  }
  if (blocked) {
    peeker.classList.add("bot-overlay-hidden");
    return;
  }
  if (peeker.classList.contains("bot-overlay-hidden"))
    botOverlayTimer = setTimeout(() => {
      if (!document.querySelector("#chat-panel.open,#ask-panel.open")) {
        peeker.classList.remove("bot-overlay-hidden");
        startBotSpineLoop();
        botOverlayTimer = null;
      }
    }, 1000);
}
let botOverlayObserver = new MutationObserver(syncBotOverlay);
document
  .querySelectorAll(".modal-back")
  .forEach((modal) =>
    botOverlayObserver.observe(modal, {
      attributes: true,
      attributeFilter: ["class"],
    }),
  );
let chatPanelEl = document.getElementById("chat-panel");
if (chatPanelEl)
  botOverlayObserver.observe(chatPanelEl, {
    attributes: true,
    attributeFilter: ["class"],
  });
let askPanelEl = document.getElementById("ask-panel");
if (askPanelEl)
  botOverlayObserver.observe(askPanelEl, {
    attributes: true,
    attributeFilter: ["class"],
  });
syncBotOverlay();
setTimeout(() => {
  let peeker = document.getElementById("bot-peeker");
  botEntranceArrived = true;
  botComicTouched = false;
  if (peeker && state.prefs.botMode !== "button") {
    peeker.classList.add("is-arrived");
    scheduleBotWelcome(700);
  }
  if (peeker)
    setTimeout(() => {
      if (botMotion === "idle" && !document.hidden) setBotMotion("wave");
    }, 650);
}, 1500);
applyBotPreferences();

// Global browser / Node.js export compatibility
if (typeof window !== "undefined") {
  window.botMotion = typeof botMotion !== "undefined" ? botMotion : "idle";
  window.setBotMotion =
    typeof setBotMotion !== "undefined" ? setBotMotion : null;
  window.showBotComic =
    typeof showBotComic !== "undefined" ? showBotComic : null;
  window.hideBotComic =
    typeof hideBotComic !== "undefined" ? hideBotComic : null;
  window.toggleBotPoppedFab =
    typeof toggleBotPoppedFab !== "undefined" ? toggleBotPoppedFab : null;
  window.positionPoppedFab =
    typeof positionPoppedFab !== "undefined" ? positionPoppedFab : null;
  window.triggerEcoConfetti =
    typeof triggerEcoConfetti !== "undefined" ? triggerEcoConfetti : null;
  window.configureBotAnimations =
    typeof configureBotAnimations !== "undefined"
      ? configureBotAnimations
      : null;
  window.initBotSpine =
    typeof initBotSpine !== "undefined" ? initBotSpine : null;
  window.scheduleBotWelcome =
    typeof scheduleBotWelcome !== "undefined" ? scheduleBotWelcome : null;
  window.scheduleBotSleepReturn =
    typeof scheduleBotSleepReturn !== "undefined"
      ? scheduleBotSleepReturn
      : null;
  window.botTimePeriod =
    typeof botTimePeriod !== "undefined" ? botTimePeriod : null;
  window.botTimeBaseline =
    typeof botTimeBaseline !== "undefined" ? botTimeBaseline : null;
  window.botWearsSleepwear =
    typeof botWearsSleepwear !== "undefined" ? botWearsSleepwear : null;
  window.clearBotFabTimer =
    typeof clearBotFabTimer !== "undefined" ? clearBotFabTimer : null;
  window.toComicRgba = typeof toComicRgba !== "undefined" ? toComicRgba : null;
  window.botComicCloudPath =
    typeof botComicCloudPath !== "undefined" ? botComicCloudPath : null;
  window.renderFaqItem =
    typeof renderFaqItem !== "undefined" ? renderFaqItem : null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    toComicRgba,
    botTimePeriod,
    botTimeBaseline,
    botWearsSleepwear,
    botComicCloudPath,
    renderFaqItem,
  };
}

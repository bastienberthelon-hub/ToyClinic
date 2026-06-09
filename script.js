"use strict";

// Configuration Intro : logo sur fond blanc -> Circular Reveal -> livre 3D
const loadingDuration = 2300;
const transitionDuration = 1200;
const dropDelay = 780;
const finalScale = 0.78;
const dropStartY = 8.2;
const restY = -1.61;

// Elements HTML
const canvas = document.getElementById("bookCanvas");
const nextScene = document.querySelector(".story-scene__next-scene");
const entryReveal = document.querySelector(".story-scene__entry-reveal");
const pageTurnLayer = document.querySelector(".story-scene__page-turn");
const storyPrevButton = document.querySelector(
  ".story-scene__page-button--left",
);
const storyNextButton = document.querySelector(
  ".story-scene__page-button--right",
);
const toyResetButton = document.querySelector(".toy-reset");

// Scene Three.js
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  35,
  innerWidth / innerHeight,
  0.1,
  100,
);
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
});
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Camera
const cameraOrbit = {
  target: new THREE.Vector3(0, -1.1, 0),
  distance: 11,
  yaw: 0,
  pitch: 39,
};
const zoom = {
  minDistance: 6.5,
  maxDistance: 15,
  targetDistance: cameraOrbit.distance,
  keyStep: 0.8,
  wheelSpeed: 0.006,
  pointers: new Map(),
  pinchDistance: 0,
  pinchStartZoom: cameraOrbit.distance,
};
const cameraDrag = {
  active: false,
  holdTimer: 0,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  startYaw: cameraOrbit.yaw,
  startPitch: cameraOrbit.pitch,
  holdDelay: 100,
  moveCancelDistance: 10,
  yawSpeed: 0.16,
  pitchSpeed: 0.12,
  minPitch: 15,
  maxPitch: 72,
};
const bookHover = {
  hovered: false,
  pressed: false,
};
const toyHover = {
  current: null,
  pressed: null,
};

const storyTiming = {
  cover: 1.58,
  pagesStart: 1.38,
  pageStagger: 0.14,
  pageDuration: 0.72,
};
// Camera rentre dans le livre
const storyEntry = {
  active: false,
  timer: 0,
  duration: 3.2,
  revealStart: 0.5,
  revealDuration: 1.55,
  startDistance: cameraOrbit.distance,
  endDistance: 3.1,
  startYaw: cameraOrbit.yaw,
  endYaw: 0,
  startPitch: cameraOrbit.pitch,
  endPitch: 79,
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(0, -1.22, 0),
};
// Retour vers le livre
const storyExit = {
  active: false,
  timer: 0,
  duration: 3.45,
  revealDelay: 0,
  revealDuration: 1.85,
  closeStart: 1.45,
  closeStarted: false,
  startDistance: cameraOrbit.distance,
  endDistance: 7.2,
  startYaw: cameraOrbit.yaw,
  endYaw: 0,
  startPitch: cameraOrbit.pitch,
  endPitch: 48,
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(0, -1.16, 0),
};
// Zones de clic G/D
const storyReader = {
  ready: false,
  turning: false,
  turnTimeout: 0,
  turnDuration: 1150,
  controlsTimer: 0,
  controlsDelay: 650,
  clickZoneRatio: 0.14,
  minClickZone: 72,
  maxClickZone: 170,
  page: 1,
  minPage: 1,
  maxPage: 12,
  colors: [
    ["#fff7ed", "rgba(255, 226, 166, 0.22)"],
    ["#eaf8ff", "rgba(118, 190, 221, 0.2)"],
    ["#f5efff", "rgba(180, 139, 235, 0.2)"],
    ["#edfff6", "rgba(92, 190, 143, 0.18)"],
    ["#fff1f4", "rgba(255, 139, 164, 0.18)"],
  ],
};

const storyDrag = {
  active: false,
  moved: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  minDistance: 70,
  cancelVerticalRatio: 1.35,
};

const bookPages = {
  total: 12,
  turning: 11,
};

const childBook = {
  coverSize: 3.08,
  coverHalf: 1.54,
  coverThickness: 0.0275,
  coverRadius: 0.28,
  coverZ: 0.035,
  bottomZ: -0.0325,
  pageSize: 3,
  pageHalf: 1.5,
  pageLeft: 0,
  pageThickness: 0.004,
  pageRadius: 0.22,
  pageGap: 0.0035,
};
childBook.pageLeft = -childBook.coverHalf;

// Animation couv
const bookCover = {
  pivot: null,
  angle: 0,
  startAngle: 0,
  targetAngle: 0,
  hoverAngle: -0.1,
  hoverOpenSpeed: 7.5,
  hoverCloseSpeed: 5.2,
  openAngle: -Math.PI,
  timer: 0,
  duration: storyTiming.cover,
  active: false,
  isOpen: false,
};

const bookCentering = {
  active: false,
  timer: 0,
  duration: storyTiming.cover,
  startPosition: new THREE.Vector3(),
  targetPosition: new THREE.Vector3(0, restY, 0),
  startRotation: new THREE.Vector3(),
};

function updateCameraOrbit() {
  const yaw = THREE.MathUtils.degToRad(cameraOrbit.yaw);
  const pitch = THREE.MathUtils.degToRad(cameraOrbit.pitch);
  const horizontal = Math.cos(pitch) * cameraOrbit.distance;

  camera.position.set(
    cameraOrbit.target.x + Math.sin(yaw) * horizontal,
    cameraOrbit.target.y + Math.sin(pitch) * cameraOrbit.distance,
    cameraOrbit.target.z + Math.cos(yaw) * horizontal,
  );
  camera.lookAt(cameraOrbit.target);
}

updateCameraOrbit();

function setZoom(distance) {
  zoom.targetDistance = THREE.MathUtils.clamp(
    distance,
    zoom.minDistance,
    zoom.maxDistance,
  );
}

function updateZoom(delta) {
  const ease = 1 - Math.pow(0.001, delta);

  cameraOrbit.distance += (zoom.targetDistance - cameraOrbit.distance) * ease;
  updateCameraOrbit();
}

function revealEase(progress) {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  return p * p * p * (p * (p * 6 - 15) + 10);
}

function timedEase(time, start, duration) {
  return revealEase((time - start) / duration);
}

function getOpenBookCameraTarget() {
  const openedCoverOffset = childBook.coverHalf * finalScale;

  return new THREE.Vector3(
    bookCentering.targetPosition.x - openedCoverOffset * 0.12,
    restY + 0.39,
    bookCentering.targetPosition.z,
  );
}

function setEntryReveal(progress, opacity) {
  const radius = THREE.MathUtils.lerp(0, 155, revealEase(progress));
  const clip = `circle(${radius}vmax at 50% 50%)`;

  if (nextScene) {
    nextScene.style.clipPath = clip;
  }

  if (!entryReveal) return;

  entryReveal.style.clipPath = clip;
  entryReveal.style.opacity = `${THREE.MathUtils.clamp(opacity, 0, 1)}`;
}

function setStoryPageColor(pageIndex = storyReader.page) {
  if (!nextScene) return;

  const [color, glow] =
    storyReader.colors[(pageIndex - 1) % storyReader.colors.length];
  const page = normalizeStoryPage(pageIndex);

  nextScene.style.setProperty("--page-color", color);
  nextScene.style.setProperty("--page-glow", glow);
  nextScene.dataset.page = `${page}`;
}

function normalizeStoryPage(pageIndex) {
  return THREE.MathUtils.clamp(
    pageIndex,
    storyReader.minPage,
    storyReader.maxPage,
  );
}

function setStoryPage(pageIndex) {
  storyReader.page = normalizeStoryPage(pageIndex);
  setStoryPageColor();
  updateStoryButtons();
}

function hideStoryControls() {
  window.clearTimeout(storyReader.controlsTimer);
  storyReader.controlsTimer = 0;
  document.body.classList.remove("is-story-controls-ready");
}

function showStoryControlsLater() {
  hideStoryControls();

  storyReader.controlsTimer = window.setTimeout(() => {
    if (!storyReader.ready || storyExit.active) return;

    storyReader.controlsTimer = 0;
    document.body.classList.add("is-story-controls-ready");
  }, storyReader.controlsDelay);
}

function enterStoryReader() {
  storyReader.ready = true;
  setStoryPage(storyReader.minPage);
  document.body.classList.add("is-reading");
  showStoryControlsLater();
  updateStoryButtons();
}

function updateStoryButtons() {
  if (storyPrevButton) {
    storyPrevButton.disabled =
      !storyReader.ready || !canTurnStoryPage(-1) || storyReader.turning;
  }

  if (storyNextButton) {
    storyNextButton.disabled = !storyReader.ready || storyReader.turning;
  }
}

function canTurnStoryPage(direction) {
  const nextPage = storyReader.page + direction;

  return nextPage >= storyReader.minPage && nextPage <= storyReader.maxPage;
}

function canExitStory(direction) {
  return direction > 0 && storyReader.page >= storyReader.maxPage;
}

function playStoryPageTurn(fromPage, direction) {
  if (!pageTurnLayer) return;

  pageTurnLayer.style.backgroundImage = `url("img/P${fromPage}.png")`;
  pageTurnLayer.classList.remove("is-turning-next", "is-turning-prev");
  void pageTurnLayer.offsetWidth;
  pageTurnLayer.classList.add(
    direction > 0 ? "is-turning-prev" : "is-turning-next",
  );

  window.clearTimeout(storyReader.turnTimeout);
  storyReader.turning = true;
  storyReader.turnTimeout = window.setTimeout(() => {
    storyReader.turning = false;
    pageTurnLayer.classList.remove("is-turning-next", "is-turning-prev");
    pageTurnLayer.style.backgroundImage = "none";
    updateStoryButtons();
  }, storyReader.turnDuration);
  updateStoryButtons();
}

function turnStoryPage(direction = 1) {
  if (!storyReader.ready || storyReader.turning) return;

  if (!canTurnStoryPage(direction) && canExitStory(direction)) {
    startStoryExit();
    return;
  }

  const toPage = THREE.MathUtils.clamp(
    storyReader.page + direction,
    storyReader.minPage,
    storyReader.maxPage,
  );

  if (toPage === storyReader.page || !canTurnStoryPage(direction)) return;

  const fromPage = storyReader.page;
  playStoryPageTurn(fromPage, direction);

  requestAnimationFrame(() => {
    if (!storyExit.active) {
      setStoryPage(toPage);
    }
  });
}

function getStoryEdgeDirection(event, ratio, minWidth, maxWidth) {
  const zoneWidth = THREE.MathUtils.clamp(
    innerWidth * ratio,
    minWidth,
    maxWidth,
  );

  if (event.clientX <= zoneWidth) return -1;
  if (event.clientX >= innerWidth - zoneWidth) return 1;

  return 0;
}

function getStoryClickDirection(event) {
  return getStoryEdgeDirection(
    event,
    storyReader.clickZoneRatio,
    storyReader.minClickZone,
    storyReader.maxClickZone,
  );
}

function startStoryDrag(event) {
  storyDrag.active = true;
  storyDrag.moved = false;
  storyDrag.pointerId = event.pointerId;
  storyDrag.startX = event.clientX;
  storyDrag.startY = event.clientY;
  storyDrag.lastX = event.clientX;
}

function updateStoryDrag(event) {
  if (!storyDrag.active || storyDrag.pointerId !== event.pointerId) return;

  storyDrag.lastX = event.clientX;
  const dx = event.clientX - storyDrag.startX;
  const dy = event.clientY - storyDrag.startY;

  if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
    storyDrag.moved = true;
  }
}

function endStoryDrag(event) {
  if (!storyDrag.active || storyDrag.pointerId !== event.pointerId) return 0;

  const dx = event.clientX - storyDrag.startX;
  const dy = event.clientY - storyDrag.startY;
  const dragIsHorizontal =
    Math.abs(dx) >= storyDrag.minDistance &&
    Math.abs(dx) > Math.abs(dy) * storyDrag.cancelVerticalRatio;

  storyDrag.active = false;
  storyDrag.pointerId = null;

  if (!dragIsHorizontal) return 0;
  return dx < 0 ? 1 : -1;
}

function startStoryEntry() {
  storyEntry.active = true;
  storyEntry.timer = 0;
  storyReader.ready = false;
  setStoryPage(storyReader.minPage);
  hideStoryControls();
  document.body.classList.remove("is-reading");
  document.body.classList.add("is-entering-story");
  storyEntry.startDistance = cameraOrbit.distance;
  storyEntry.startYaw = cameraOrbit.yaw;
  storyEntry.startPitch = cameraOrbit.pitch;
  storyEntry.startTarget.copy(cameraOrbit.target);
  storyEntry.endYaw = THREE.MathUtils.radToDeg(finalRotation.z);
  storyEntry.endTarget.copy(getOpenBookCameraTarget());

  setEntryReveal(0, 0);
}

function updateStoryEntry(delta) {
  if (!storyEntry.active) return;

  storyEntry.timer += delta;

  const move = timedEase(storyEntry.timer, 0, storyEntry.duration);
  const revealStartTime = storyEntry.duration * storyEntry.revealStart;
  const reveal = timedEase(
    storyEntry.timer,
    revealStartTime,
    storyEntry.revealDuration,
  );
  cameraOrbit.distance = THREE.MathUtils.lerp(
    storyEntry.startDistance,
    storyEntry.endDistance,
    move,
  );
  cameraOrbit.yaw = THREE.MathUtils.lerp(
    storyEntry.startYaw,
    storyEntry.endYaw,
    move,
  );
  cameraOrbit.pitch = THREE.MathUtils.lerp(
    storyEntry.startPitch,
    storyEntry.endPitch,
    move,
  );
  cameraOrbit.target.lerpVectors(
    storyEntry.startTarget,
    storyEntry.endTarget,
    move,
  );
  zoom.targetDistance = cameraOrbit.distance;
  updateCameraOrbit();

  setEntryReveal(reveal, 0);

  if (storyEntry.timer >= storyEntry.duration) {
    storyEntry.active = false;
    setEntryReveal(1, 0);
    document.body.classList.remove("is-entering-story");
    enterStoryReader();
  }
}

function startStoryExit() {
  if (storyExit.active) return;

  cancelStoryDrag();

  storyExit.active = true;
  storyExit.timer = 0;
  storyExit.closeStarted = false;
  storyReader.ready = false;
  hideStoryControls();
  updateStoryButtons();
  storyExit.startDistance = cameraOrbit.distance;
  storyExit.startYaw = cameraOrbit.yaw;
  storyExit.startPitch = cameraOrbit.pitch;
  storyExit.startTarget.copy(cameraOrbit.target);
  setEntryReveal(1, 0);
}

function updateStoryExit(delta) {
  if (!storyExit.active) return;
  storyExit.timer += delta;
  const move = timedEase(storyExit.timer, 0, storyExit.duration);
  const reveal = timedEase(
    storyExit.timer,
    storyExit.revealDelay,
    storyExit.revealDuration,
  );

  cameraOrbit.distance = THREE.MathUtils.lerp(
    storyExit.startDistance,
    storyExit.endDistance,
    move,
  );
  cameraOrbit.yaw = THREE.MathUtils.lerp(
    storyExit.startYaw,
    storyExit.endYaw,
    move,
  );
  cameraOrbit.pitch = THREE.MathUtils.lerp(
    storyExit.startPitch,
    storyExit.endPitch,
    move,
  );
  cameraOrbit.target.lerpVectors(
    storyExit.startTarget,
    storyExit.endTarget,
    move,
  );
  zoom.targetDistance = cameraOrbit.distance;
  updateCameraOrbit();

  setEntryReveal(1 - reveal, 0);

  if (!storyExit.closeStarted && storyExit.timer >= storyExit.closeStart) {
    storyExit.closeStarted = true;
    resetTurningPages();
    closeBookCover();
  }

  if (storyExit.timer >= storyExit.duration) {
    storyExit.active = false;
    storyReader.turning = false;
    window.clearTimeout(storyReader.turnTimeout);
    pageTurnLayer?.classList.remove("is-turning-next", "is-turning-prev");
    if (pageTurnLayer) pageTurnLayer.style.backgroundImage = "none";
    setEntryReveal(0, 0);
    hideStoryControls();
    document.body.classList.remove("is-reading");
  }
}

function updateBookCover(delta) {
  if (!bookCover.pivot) return;
  if (bookCover.active) {
    bookCover.timer += delta;
    const progress = revealEase(bookCover.timer / bookCover.duration);

    bookCover.angle = THREE.MathUtils.lerp(
      bookCover.startAngle,
      bookCover.targetAngle,
      progress,
    );

    if (bookCover.timer >= bookCover.duration) {
      bookCover.active = false;
      bookCover.angle = bookCover.targetAngle;
    }
  } else if (!bookCover.isOpen) {
    const targetAngle = bookHover.hovered ? bookCover.hoverAngle : 0;
    const speed = bookHover.hovered
      ? bookCover.hoverOpenSpeed
      : bookCover.hoverCloseSpeed;
    const ease = 1 - Math.exp(-speed * delta);

    bookCover.angle += (targetAngle - bookCover.angle) * ease;

    if (Math.abs(targetAngle - bookCover.angle) < 0.001) {
      bookCover.angle = targetAngle;
    }
  }

  bookCover.pivot.rotation.y = bookCover.angle;
}

// Interactions jouets et livre
function clearBookHover() {
  bookHover.hovered = false;
  bookHover.pressed = false;
  document.body.classList.remove("is-book-hovered");
}

function updateBookHover(event) {
  if (
    !book.visible ||
    drop.active ||
    bookCover.isOpen ||
    storySequence.active
  ) {
    clearBookHover();
    return;
  }

  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  bookHover.hovered = raycaster.intersectObject(book, true).length > 0;
  document.body.classList.toggle("is-book-hovered", bookHover.hovered);
}

function canUseToyInteractions() {
  return (
    book.visible && !drop.active && !storyReader.ready && !storyExit.active
  );
}

function setRayFromEvent(event) {
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
}

function getToyTargets() {
  return [
    { object: toyCar, action: boostToyCar },
    { object: toyRobot, action: spinToyRobotHead },
    { object: jackBox, action: toggleJackBox },
    { object: toyDrum, action: hitToyDrum },
    { object: toyPlane, action: playToyPlane },
    { object: toyTrain, action: scootToyTrain },
    { object: toyBall, action: bounceToyBall },
    {
      object: toyBlocks,
      action: knockToyBlocks,
      disabled: toyBlocksState.clicked,
    },
  ].filter(({ object }) => object);
}

function clearToyHover() {
  toyHover.current = null;
  toyHover.pressed = null;
  document.body.classList.remove("is-toy-hovered");
}

function getToyHit(event) {
  if (!canUseToyInteractions()) return null;

  // Raycaster
  setRayFromEvent(event);

  return getToyTargets().reduce((closest, target) => {
    if (target.disabled) return closest;

    const [hit] = raycaster.intersectObject(target.object, true);

    if (!hit) return closest;
    if (closest && closest.distance <= hit.distance) return closest;

    return { ...target, distance: hit.distance };
  }, null);
}

function updateToyHover(event) {
  if (!canUseToyInteractions() || cameraDrag.active || zoom.pointers.size) {
    clearToyHover();
    return;
  }

  const hit = getToyHit(event);

  toyHover.current = hit ? hit.object : null;
  document.body.classList.toggle("is-toy-hovered", Boolean(hit));
}

function getToyHover(object) {
  return object?.userData.hoverAmount || 0;
}

function updateToyHoverMotion(delta) {
  const ease = 1 - Math.exp(-10 * delta);

  getToyTargets().forEach(({ object }) => {
    const target = object === toyHover.current ? 1 : 0;

    if (object.userData.hoverAmount === undefined) {
      object.userData.hoverAmount = 0;
    }

    object.userData.hoverAmount +=
      (target - object.userData.hoverAmount) * ease;
  });
}

function resetTurningPages() {
  pageTurn.pivots.forEach((pivot) => {
    pivot.visible = false;
    pivot.rotation.set(0, 0, 0);
    pivot.position.y = 0;
    pivot.position.z = pivot.userData.baseZ || pivot.position.z;
  });
}

function startStorySequence() {
  storySequence.active = true;
  storySequence.timer = 0;

  stopCameraDrag();
  zoom.pointers.clear();
  clearBookHover();
  clearToyHover();

  pageTurn.pivots.forEach((pivot) => {
    pivot.visible = true;
    pivot.rotation.set(0, 0, 0);
    pivot.position.y = 0;
  });
}

function updateStorySequence(delta) {
  if (!storySequence.active) return;

  // Animation pages blanches
  storySequence.timer += delta;
  const t = storySequence.timer;

  pageTurn.pivots.forEach((pivot, index) => {
    const pageProgress = timedEase(
      t,
      storyTiming.pagesStart + index * storyTiming.pageStagger,
      storyTiming.pageDuration,
    );

    const lift = Math.sin(pageProgress * Math.PI);

    pivot.rotation.y = bookCover.openAngle * pageProgress;
    pivot.rotation.x = -lift * 0.38;
    pivot.position.y = 0;
    pivot.position.z = pivot.userData.baseZ + lift * 0.24;
  });

  const lastPageEnd =
    storyTiming.pagesStart +
    (pageTurn.pivots.length - 1) * storyTiming.pageStagger +
    storyTiming.pageDuration;

  if (t > lastPageEnd + 0.1) {
    storySequence.active = false;
  }
}

function startBookCentering(targetX = childBook.coverHalf * finalScale) {
  bookCentering.active = true;
  bookCentering.timer = 0;
  bookCentering.startPosition.copy(book.position);
  bookCentering.targetPosition.set(targetX, restY, 0);
  bookCentering.startRotation.set(
    book.rotation.x,
    book.rotation.y,
    book.rotation.z,
  );
}

function updateBookCentering(delta) {
  if (!bookCentering.active) return;

  bookCentering.timer += delta;
  const progress = revealEase(bookCentering.timer / bookCentering.duration);

  book.position.lerpVectors(
    bookCentering.startPosition,
    bookCentering.targetPosition,
    progress,
  );
  book.rotation.x = THREE.MathUtils.lerp(
    bookCentering.startRotation.x,
    finalRotation.x,
    progress,
  );
  book.rotation.y = THREE.MathUtils.lerp(
    bookCentering.startRotation.y,
    finalRotation.y,
    progress,
  );
  book.rotation.z = THREE.MathUtils.lerp(
    bookCentering.startRotation.z,
    finalRotation.z,
    progress,
  );

  if (bookCentering.timer >= bookCentering.duration) {
    bookCentering.active = false;
    book.position.copy(bookCentering.targetPosition);
    book.rotation.set(finalRotation.x, finalRotation.y, finalRotation.z);
  }
}

function openBookCover() {
  if (bookCover.isOpen) return;

  bookCover.isOpen = true;
  bookCover.startAngle = bookCover.angle;
  bookCover.targetAngle = bookCover.openAngle;
  bookCover.timer = 0;
  bookCover.active = true;
  clearBookHover();
  startBookCentering();
  startStoryEntry();
  startStorySequence();
}

function closeBookCover() {
  bookCover.isOpen = false;
  bookCover.startAngle = bookCover.angle;
  bookCover.targetAngle = 0;
  bookCover.timer = 0;
  bookCover.active = true;
  clearBookHover();
  startBookCentering(0);
}

function stopCameraDrag() {
  window.clearTimeout(cameraDrag.holdTimer);
  cameraDrag.holdTimer = 0;
  cameraDrag.active = false;
  cameraDrag.pointerId = null;
  document.body.classList.remove("is-camera-dragging");
}

function cancelStoryDrag() {
  storyDrag.active = false;
  storyDrag.moved = false;
  storyDrag.pointerId = null;
}

function startCameraHold(event) {
  // Rotation de camera.
  if (!document.body.classList.contains("is-scene-visible")) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;

  window.clearTimeout(cameraDrag.holdTimer);
  cameraDrag.pointerId = event.pointerId;
  cameraDrag.startX = event.clientX;
  cameraDrag.startY = event.clientY;
  cameraDrag.lastX = event.clientX;
  cameraDrag.lastY = event.clientY;
  cameraDrag.startYaw = cameraOrbit.yaw;
  cameraDrag.startPitch = cameraOrbit.pitch;

  cameraDrag.holdTimer = window.setTimeout(() => {
    if (cameraDrag.pointerId !== event.pointerId || zoom.pointers.size !== 1) {
      return;
    }

    cameraDrag.active = true;
    cameraDrag.startX = cameraDrag.lastX;
    cameraDrag.startY = cameraDrag.lastY;
    cameraDrag.startYaw = cameraOrbit.yaw;
    cameraDrag.startPitch = cameraOrbit.pitch;
    document.body.classList.add("is-camera-dragging");
  }, cameraDrag.holdDelay);
}

function updateCameraDrag(event) {
  if (cameraDrag.pointerId !== event.pointerId) return;

  cameraDrag.lastX = event.clientX;
  cameraDrag.lastY = event.clientY;

  if (!cameraDrag.active) {
    const dx = event.clientX - cameraDrag.startX;
    const dy = event.clientY - cameraDrag.startY;
    const distance = Math.hypot(dx, dy);

    if (distance > cameraDrag.moveCancelDistance) {
      stopCameraDrag();
    }

    return;
  }

  const dx = event.clientX - cameraDrag.startX;
  const dy = event.clientY - cameraDrag.startY;

  cameraOrbit.yaw = cameraDrag.startYaw - dx * cameraDrag.yawSpeed;
  cameraOrbit.pitch = THREE.MathUtils.clamp(
    cameraDrag.startPitch - dy * cameraDrag.pitchSpeed,
    cameraDrag.minPitch,
    cameraDrag.maxPitch,
  );
  updateCameraOrbit();
}

function getPointerDistance() {
  const points = [...zoom.pointers.values()];
  const dx = points[0].x - points[1].x;
  const dy = points[0].y - points[1].y;

  return Math.hypot(dx, dy);
}

// Objets 3D
const book = new THREE.Group();
book.visible = false;
scene.add(book);

const groundDecor = new THREE.Group();
scene.add(groundDecor);

let softShadow;
let toyCar;
let toyRobot;
let toyBlocks;
let jackBox;
let toyDrum;
let toyBall;
let toyPlane;
let toyTrain;
let smokeGeometry;
const toyCarWheels = [];
const smokeParticles = [];
const toyRobotParts = {};
const toyBlockPieces = [];
const toyBlocksState = {
  clicked: false,
};
const jackBoxMotion = {
  x: 3.35,
  z: 1.35,
  groundY: -1.665,
  progress: 0,
  target: 0,
  spring: 0,
  springVelocity: 0,
  lid: null,
  clown: null,
};
const toyDrumMotion = {
  x: 1.98,
  z: 2.68,
  groundY: -1.665,
  hit: 0,
  leftStick: null,
  rightStick: null,
};
const toyBallMotion = {
  x: -2.72,
  z: 2.42,
  groundY: -1.665,
  radius: 0.18,
  y: 0,
  velocity: 0,
  gravity: -5.6,
  bounce: 0.48,
};
const toyPlaneMotion = {
  x: -4.05,
  z: -1.35,
  groundY: -1.665,
  lift: 0,
  propellerSpin: 0,
  propeller: null,
};
const toyTrainMotion = {
  x: -2.25,
  z: -3.25,
  groundY: -1.665,
  baseYaw: 0.18,
  scoot: 0,
};
const toyCarMotion = {
  angle: -0.5,
  radius: 2.58,
  speed: 0.42,
  centerZ: 0,
  groundY: -1.665,
  wheelRadius: 0.075,
};
const toyCarBoost = {
  timer: 0,
  duration: 0.5,
  multiplier: 2.6,
  smokeDelay: 0,
};
const toyRobotMotion = {
  x: 2.82,
  z: -1.32,
  groundY: -1.665,
  baseYaw: 0,
};
const toyRobotSpin = {
  active: false,
  timer: 0,
  duration: 0.85,
  startY: 0,
};
const toyBlocksMotion = {
  x: -3.48,
  z: 1.72,
  groundY: -1.665,
  size: 0.3,
  gravity: -8.8,
  bounce: 0.42,
  drag: 0.992,
};

const pageTurn = {
  pivots: [],
};
const storySequence = {
  active: false,
  timer: 0,
};
const drop = {
  active: false,
  hasTouchedGround: false,
  squash: 0,
  spin: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
};
const physics = {
  gravity: -13.5,
  airDrag: 0.988,
  bounce: 0.34,
  spinDrag: 0.91,
  settleSpeed: 0.55,
};
const finalRotation = {
  x: -Math.PI / 2,
  y: 0,
  z: 0.4,
};

// Textures et materiaux
function mat(color, roughness = 0.9, metalness = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
  });
}

function canvasTexture(draw, width = 512, height = 512) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function imageTexture(path) {
  const texture = new THREE.Texture();
  const image = new Image();

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.center.set(0.5, 0.5);
  texture.repeat.set(1, 1);
  texture.offset.set(0, 0);

  image.onload = () => {
    texture.image = image;
    texture.needsUpdate = true;
  };

  image.src = path;
  return texture;
}

const coverTexture = imageTexture("img/cover.png");
coverTexture.minFilter = THREE.LinearMipmapLinearFilter;
coverTexture.magFilter = THREE.LinearFilter;

function shadowTexture() {
  return canvasTexture((ctx, width, height) => {
    const gradient = ctx.createRadialGradient(
      width / 2,
      height / 2,
      18,
      width / 2,
      height / 2,
      width / 2,
    );
    gradient.addColorStop(0, "rgba(70, 43, 31, 0.34)");
    gradient.addColorStop(0.46, "rgba(70, 43, 31, 0.16)");
    gradient.addColorStop(1, "rgba(70, 43, 31, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  });
}

const materials = {
  // Livre enfant
  childCover: mat(0xf09eb0, 0.9),
  childCoverArt: new THREE.MeshBasicMaterial({
    map: coverTexture,
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  }),
  flipPage: mat(0xfffbf1, 0.96),
  pageLight: mat(0xfff6d9, 0.98),
  shadow: new THREE.MeshBasicMaterial({
    map: shadowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }),
  rug: new THREE.MeshBasicMaterial({
    color: 0xf3a7a4,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  }),
  rugEdge: new THREE.MeshBasicMaterial({
    color: 0xd87476,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  }),

  // Jouets
  toyCarBody: mat(0xf26f68, 0.44),
  toyCarTop: mat(0xffc9a8, 0.48),
  toyCarWindow: mat(0x9bd7e2, 0.28),
  toyWheel: mat(0x3d3030, 0.58),
  toyWheelHub: mat(0xffdf8e, 0.38, 0.04),
  robotBody: mat(0x7bc7d1, 0.62),
  robotHead: mat(0xf7c7a3, 0.66),
  robotAccent: mat(0xf06f69, 0.58),
  robotEye: mat(0x2d3540, 0.34),
  robotMetal: mat(0xd8bd80, 0.42, 0.06),
  blockRed: mat(0xec6f63, 0.7),
  blockBlue: mat(0x74b6d8, 0.7),
  blockYellow: mat(0xf3c95f, 0.66),
  blockFace: mat(0xffefd1, 0.82),
  jackBox: mat(0xf2c45f, 0.62),
  jackLid: mat(0xe87363, 0.58),
  clownBody: mat(0x7bc7d1, 0.6),
  clownHead: mat(0xffd2aa, 0.68),
  clownHair: mat(0xf06f69, 0.62),
  clownNose: mat(0xe94b55, 0.46),
  drumBody: mat(0x83c7d3, 0.56),
  drumSkin: mat(0xffefd1, 0.76),
  drumStick: mat(0xb9864f, 0.5),
  ball: mat(0xa8d96f, 0.5),
  ballStripe: mat(0xf7efd0, 0.62),
  planeBody: mat(0xffc85d, 0.58),
  planeWing: mat(0x83c7d3, 0.58),
  planeNose: mat(0xe97667, 0.5),
  planeWindow: mat(0x9fe5ee, 0.34),
  planePropeller: mat(0x3d3030, 0.45),
  trainBody: mat(0x7abbd0, 0.58),
  trainCabin: mat(0xe97667, 0.58),
  trainWheel: mat(0x3d3030, 0.52),
  trainWheelHub: mat(0xffd27a, 0.46),
  smoke: new THREE.MeshBasicMaterial({
    color: 0xffefe1,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  }),
  hitArea: new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }),
};

function roundedBoxGeometry(width, height, depth, radius = 0.12) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();

  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);

  const bevel = Math.min(0.025, depth * 0.35, radius * 0.35);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 16,
  });

  geometry.center();
  return geometry;
}

function rightRoundedBoxGeometry(width, height, depth, radius = 0.12) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();

  shape.moveTo(x, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x, y + height);
  shape.lineTo(x, y);

  const bevel = Math.min(0.025, depth * 0.35, radius * 0.35);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 16,
  });

  geometry.center();
  return geometry;
}

function rightRoundedPlaneGeometry(width, height, radius = 0.12) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();

  shape.moveTo(x, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x, y + height);
  shape.lineTo(x, y);

  const geometry = new THREE.ShapeGeometry(shape, 16);
  const position = geometry.attributes.position;
  const uvs = [];

  for (let i = 0; i < position.count; i++) {
    uvs.push(
      (position.getX(i) + width / 2) / width,
      (position.getY(i) + height / 2) / height,
    );
  }

  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

function addBox(parent, size, position, material, radius = 0) {
  // Helper le plus utilise : cree un bloc 3D, lui donne ombres et position.
  const geometry = radius
    ? roundedBoxGeometry(size[0], size[1], size[2], radius)
    : new THREE.BoxGeometry(...size);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function addHitBox(parent, size, position) {
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    materials.hitArea,
  );

  hitBox.name = "HitArea";
  hitBox.position.set(...position);
  parent.add(hitBox);
  return hitBox;
}

function addRightRoundedBox(parent, size, position, material, radius = 0.12) {
  const mesh = new THREE.Mesh(
    rightRoundedBoxGeometry(size[0], size[1], size[2], radius),
    material,
  );

  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function addCover(parent, position, material = materials.childCover) {
  return addRightRoundedBox(
    parent,
    [childBook.coverSize, childBook.coverSize, childBook.coverThickness],
    position,
    material,
    childBook.coverRadius,
  );
}

function addCoverArtwork(parent) {
  const mesh = new THREE.Mesh(
    rightRoundedPlaneGeometry(
      childBook.coverSize,
      childBook.coverSize,
      childBook.coverRadius,
    ),
    materials.childCoverArt,
  );

  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  mesh.position.set(
    0,
    0,
    childBook.coverZ + childBook.coverThickness / 2 + 0.02,
  );
  parent.add(mesh);
  return mesh;
}

function addGroup(parent, name) {
  const group = new THREE.Group();
  group.name = name;
  parent.add(group);
  return group;
}

function addToyWheel(parent, x, z) {
  const wheel = addGroup(parent, "ToyWheel");
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(
      toyCarMotion.wheelRadius,
      toyCarMotion.wheelRadius,
      0.07,
      24,
    ),
    materials.toyWheel,
  );
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.075, 20),
    materials.toyWheelHub,
  );

  tire.rotation.x = Math.PI / 2;
  hub.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  hub.castShadow = true;
  hub.receiveShadow = true;
  wheel.position.set(x, toyCarMotion.groundY + toyCarMotion.wheelRadius, z);
  wheel.add(tire, hub);
  toyCarWheels.push(wheel);
  return wheel;
}

// Construction jouets 3D
function buildToyCar() {
  toyCar = addGroup(groundDecor, "ToyCar");

  addBox(
    toyCar,
    [0.52, 0.14, 0.32],
    [0, toyCarMotion.groundY + 0.17, 0],
    materials.toyCarBody,
    0.045,
  );
  addBox(
    toyCar,
    [0.28, 0.13, 0.24],
    [-0.02, toyCarMotion.groundY + 0.29, 0],
    materials.toyCarTop,
    0.05,
  );
  addBox(
    toyCar,
    [0.16, 0.07, 0.255],
    [0.08, toyCarMotion.groundY + 0.32, 0],
    materials.toyCarWindow,
    0.025,
  );

  addToyWheel(toyCar, -0.17, -0.18);
  addToyWheel(toyCar, 0.17, -0.18);
  addToyWheel(toyCar, -0.17, 0.18);
  addToyWheel(toyCar, 0.17, 0.18);
  addHitBox(toyCar, [0.78, 0.5, 0.62], [0, toyCarMotion.groundY + 0.24, 0]);
}

function buildToyBall() {
  toyBall = addGroup(groundDecor, "ToyBall");
  toyBall.position.set(toyBallMotion.x, toyBallMotion.groundY, toyBallMotion.z);

  const ball = addSphere(
    toyBall,
    toyBallMotion.radius,
    [0, toyBallMotion.radius, 0],
    materials.ball,
  );
  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(toyBallMotion.radius * 0.72, 0.018, 10, 36),
    materials.ballStripe,
  );

  stripe.position.y = toyBallMotion.radius;
  stripe.rotation.x = Math.PI / 2;
  stripe.castShadow = true;
  stripe.receiveShadow = true;
  toyBall.add(stripe);
  ball.rotation.z = 0.4;
  addHitBox(toyBall, [0.58, 0.58, 0.58], [0, 0.22, 0]);
}

function buildJackBox() {
  jackBox = addGroup(groundDecor, "JackBox");
  jackBox.position.set(jackBoxMotion.x, jackBoxMotion.groundY, jackBoxMotion.z);

  addBox(jackBox, [0.58, 0.36, 0.58], [0, 0.18, 0], materials.jackBox, 0.045);
  addBox(jackBox, [0.48, 0.04, 0.04], [0, 0.38, 0.31], materials.jackLid, 0.01);
  addBox(
    jackBox,
    [0.05, 0.05, 0.05],
    [0.25, 0.2, 0.31],
    materials.clownNose,
    0.012,
  );

  const lid = addGroup(jackBox, "JackBoxLid");
  lid.position.set(0, 0.38, -0.29);
  addBox(lid, [0.62, 0.045, 0.62], [0, 0, 0.29], materials.jackLid, 0.04);
  jackBoxMotion.lid = lid;

  const clown = addGroup(jackBox, "JackClown");
  clown.position.set(0, 0.28, 0);
  clown.scale.setScalar(0.05);
  addBox(clown, [0.18, 0.28, 0.16], [0, 0.12, 0], materials.clownBody, 0.04);
  addSphere(clown, 0.13, [0, 0.34, 0], materials.clownHead);
  addSphere(clown, 0.035, [0, 0.35, 0.12], materials.clownNose);
  addSphere(clown, 0.055, [-0.12, 0.4, 0], materials.clownHair);
  addSphere(clown, 0.055, [0.12, 0.4, 0], materials.clownHair);
  addBox(
    clown,
    [0.035, 0.34, 0.035],
    [0, -0.16, 0],
    materials.robotMetal,
    0.01,
  );
  jackBoxMotion.clown = clown;
  addHitBox(jackBox, [0.78, 1.08, 0.78], [0, 0.44, 0]);
}

function buildToyDrum() {
  toyDrum = addGroup(groundDecor, "ToyDrum");
  toyDrum.position.set(toyDrumMotion.x, toyDrumMotion.groundY, toyDrumMotion.z);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.32, 32),
    materials.drumBody,
  );
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.025, 32),
    materials.drumSkin,
  );
  const bottom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.025, 32),
    materials.drumSkin,
  );

  body.position.y = 0.2;
  top.position.y = 0.37;
  bottom.position.y = 0.03;
  [body, top, bottom].forEach((mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    toyDrum.add(mesh);
  });

  toyDrumMotion.leftStick = addBox(
    toyDrum,
    [0.035, 0.42, 0.035],
    [-0.08, 0.48, 0.05],
    materials.drumStick,
    0.012,
  );
  toyDrumMotion.rightStick = addBox(
    toyDrum,
    [0.035, 0.42, 0.035],
    [0.08, 0.48, 0.05],
    materials.drumStick,
    0.012,
  );
  toyDrumMotion.leftStick.rotation.z = Math.PI / 2.25;
  toyDrumMotion.leftStick.rotation.y = -0.32;
  toyDrumMotion.rightStick.rotation.z = -Math.PI / 2.25;
  toyDrumMotion.rightStick.rotation.y = 0.32;
  addHitBox(toyDrum, [0.78, 0.76, 0.78], [0, 0.3, 0.04]);
}

function buildToyPlane() {
  toyPlane = addGroup(groundDecor, "ToyPlane");
  toyPlane.position.set(
    toyPlaneMotion.x,
    toyPlaneMotion.groundY,
    toyPlaneMotion.z,
  );
  toyPlane.rotation.y = 0.38;

  const fuselage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.82, 32),
    materials.planeBody,
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.24, 32),
    materials.planeNose,
  );

  fuselage.rotation.z = Math.PI / 2;
  nose.rotation.z = -Math.PI / 2;
  fuselage.position.set(0, 0.35, 0);
  nose.position.set(0.53, 0.35, 0);
  [fuselage, nose].forEach((mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    toyPlane.add(mesh);
  });

  const cockpit = addSphere(
    toyPlane,
    0.12,
    [-0.06, 0.51, 0],
    materials.planeWindow,
  );
  cockpit.scale.set(1, 0.55, 0.86);

  addBox(
    toyPlane,
    [0.3, 0.05, 1.18],
    [-0.02, 0.34, 0],
    materials.planeWing,
    0.04,
  );
  addBox(
    toyPlane,
    [0.24, 0.16, 0.07],
    [-0.43, 0.48, 0],
    materials.planeWing,
    0.025,
  );
  addBox(
    toyPlane,
    [0.1, 0.04, 0.52],
    [-0.46, 0.42, 0],
    materials.planeNose,
    0.025,
  );

  const propeller = addGroup(toyPlane, "ToyPlanePropeller");
  propeller.position.set(0.66, 0.35, 0);
  addBox(
    propeller,
    [0.025, 0.42, 0.04],
    [0, 0, 0],
    materials.planePropeller,
    0.012,
  );
  addBox(
    propeller,
    [0.025, 0.04, 0.42],
    [0, 0, 0],
    materials.planePropeller,
    0.012,
  );
  addSphere(propeller, 0.035, [0.02, 0, 0], materials.planeNose);
  toyPlaneMotion.propeller = propeller;

  [-0.2, 0.2].forEach((z) => {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.035, 18),
      materials.trainWheel,
    );
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.04, 14),
      materials.trainWheelHub,
    );

    wheel.rotation.x = Math.PI / 2;
    hub.rotation.x = Math.PI / 2;
    wheel.position.set(0.08, 0.13, z);
    hub.position.copy(wheel.position);
    wheel.castShadow = true;
    wheel.receiveShadow = true;
    hub.castShadow = true;
    hub.receiveShadow = true;
    toyPlane.add(wheel, hub);
  });
  addHitBox(toyPlane, [1, 0.64, 1.36], [0, 0.32, 0]);
}

function buildToyTrain() {
  toyTrain = addGroup(groundDecor, "ToyTrain");
  toyTrain.position.set(
    toyTrainMotion.x,
    toyTrainMotion.groundY,
    toyTrainMotion.z,
  );
  toyTrain.rotation.y = toyTrainMotion.baseYaw;

  addBox(toyTrain, [0.58, 0.18, 0.28], [0, 0.2, 0], materials.trainBody, 0.04);
  addBox(
    toyTrain,
    [0.23, 0.26, 0.24],
    [0.14, 0.4, 0],
    materials.trainCabin,
    0.04,
  );
  addBox(
    toyTrain,
    [0.14, 0.18, 0.18],
    [-0.23, 0.32, 0],
    materials.jackBox,
    0.035,
  );

  [-0.22, 0, 0.22].forEach((x) => {
    [-0.16, 0.16].forEach((z) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.035, 20),
        materials.trainWheel,
      );
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.04, 16),
        materials.trainWheelHub,
      );

      wheel.rotation.x = Math.PI / 2;
      hub.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.095, z);
      hub.position.copy(wheel.position);
      wheel.castShadow = true;
      wheel.receiveShadow = true;
      hub.castShadow = true;
      hub.receiveShadow = true;
      toyTrain.add(wheel, hub);
    });
  });
  addHitBox(toyTrain, [0.88, 0.72, 0.58], [0, 0.28, 0]);
}

function addRobotAntenna(parent) {
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.22, 12),
    materials.robotMetal,
  );
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 14, 10),
    materials.robotAccent,
  );

  rod.castShadow = true;
  rod.receiveShadow = true;
  tip.castShadow = true;
  tip.receiveShadow = true;
  rod.position.set(0.04, 0.28, 0);
  rod.rotation.z = -0.18;
  tip.position.set(0.06, 0.4, 0);
  parent.add(rod, tip);
}

function getCameraFacingYaw(object) {
  const objectPosition = new THREE.Vector3();

  object.getWorldPosition(objectPosition);

  const direction = camera.position.clone().sub(objectPosition);
  direction.y = 0;

  if (direction.lengthSq() < 0.0001) return object.rotation.y;

  return Math.atan2(direction.x, direction.z);
}

function buildToyBlocks() {
  const size = toyBlocksMotion.size;
  const spacing = size * 0.58;
  const blocks = [
    [-spacing, size / 2, 0, materials.blockBlue],
    [spacing, size / 2, 0, materials.blockYellow],
    [0, size * 1.5, 0, materials.blockRed],
  ];

  toyBlocks = addGroup(groundDecor, "ToyBlocks");
  toyBlocks.position.set(
    toyBlocksMotion.x,
    toyBlocksMotion.groundY,
    toyBlocksMotion.z,
  );

  blocks.forEach(([x, y, z, material], index) => {
    const block = addGroup(toyBlocks, `ToyBlock${index + 1}`);

    block.position.set(x, y, z);
    block.userData.velocity = new THREE.Vector3();
    block.userData.spin = new THREE.Vector3();
    block.userData.active = false;
    addBox(block, [size, size, size], [0, 0, 0], material, 0.045);
    addBox(
      block,
      [size * 0.52, size * 0.08, 0.018],
      [0, 0, size / 2 + 0.012],
      materials.blockFace,
      0.006,
    );
    toyBlockPieces.push(block);
  });
  addHitBox(toyBlocks, [0.9, 0.86, 0.58], [0, 0.34, 0]);
}

function buildToyRobot() {
  toyRobot = addGroup(groundDecor, "ToyRobot");
  toyRobot.position.set(
    toyRobotMotion.x,
    toyRobotMotion.groundY,
    toyRobotMotion.z,
  );
  toyRobotMotion.baseYaw = getCameraFacingYaw(toyRobot);
  toyRobot.rotation.y = toyRobotMotion.baseYaw;

  addBox(
    toyRobot,
    [0.18, 0.06, 0.17],
    [-0.12, 0.03, 0],
    materials.robotMetal,
    0.02,
  );
  addBox(
    toyRobot,
    [0.18, 0.06, 0.17],
    [0.12, 0.03, 0],
    materials.robotMetal,
    0.02,
  );
  addBox(
    toyRobot,
    [0.07, 0.22, 0.07],
    [-0.12, 0.16, 0],
    materials.robotMetal,
    0.018,
  );
  addBox(
    toyRobot,
    [0.07, 0.22, 0.07],
    [0.12, 0.16, 0],
    materials.robotMetal,
    0.018,
  );
  addBox(
    toyRobot,
    [0.43, 0.42, 0.25],
    [0, 0.43, 0],
    materials.robotBody,
    0.055,
  );
  addBox(
    toyRobot,
    [0.24, 0.07, 0.025],
    [0, 0.43, 0.14],
    materials.robotAccent,
    0.02,
  );

  const head = addGroup(toyRobot, "RobotHead");
  head.position.set(0, 0.82, 0);
  toyRobotParts.head = head;
  addBox(head, [0.48, 0.34, 0.27], [0, 0, 0], materials.robotHead, 0.06);
  addSphere(head, 0.035, [-0.1, 0.05, 0.145], materials.robotEye);
  addSphere(head, 0.035, [0.1, 0.05, 0.145], materials.robotEye);
  addBox(
    head,
    [0.16, 0.025, 0.018],
    [0, -0.07, 0.147],
    materials.robotEye,
    0.006,
  );
  addRobotAntenna(head);

  const leftArm = addGroup(toyRobot, "RobotLeftArm");
  const rightArm = addGroup(toyRobot, "RobotRightArm");
  leftArm.position.set(-0.29, 0.58, 0);
  rightArm.position.set(0.29, 0.58, 0);
  addBox(
    leftArm,
    [0.07, 0.31, 0.08],
    [-0.05, -0.14, 0],
    materials.robotMetal,
    0.02,
  ).rotation.z = -0.18;
  addBox(
    rightArm,
    [0.07, 0.31, 0.08],
    [0.05, -0.14, 0],
    materials.robotMetal,
    0.02,
  ).rotation.z = 0.18;
  addSphere(leftArm, 0.055, [-0.08, -0.32, 0], materials.robotAccent);
  addSphere(rightArm, 0.055, [0.08, -0.32, 0], materials.robotAccent);
  toyRobotParts.rightArm = rightArm;
  addHitBox(toyRobot, [0.86, 1.34, 0.62], [0, 0.55, 0]);
}

function spawnToySmoke(count = 4) {
  if (!toyCar) return;
  if (!smokeGeometry) {
    smokeGeometry = new THREE.SphereGeometry(0.08, 12, 8);
  }

  const forward = new THREE.Vector3(
    Math.cos(toyCar.rotation.y),
    0,
    -Math.sin(toyCar.rotation.y),
  );
  const rear = toyCar.position.clone().addScaledVector(forward, -0.34);
  const perp = new THREE.Vector3(-forward.z, 0, forward.x);

  for (let i = 0; i < count; i++) {
    const smoke = new THREE.Mesh(smokeGeometry, materials.smoke.clone());
    const side = (Math.random() - 0.5) * 0.22;
    const base = rear.clone().addScaledVector(perp, side);
    const drift = forward
      .clone()
      .multiplyScalar(-0.22 - Math.random() * 0.16)
      .add(perp.clone().multiplyScalar(side));

    smoke.position.set(
      base.x,
      toyCarMotion.groundY + 0.22 + Math.random() * 0.08,
      base.z + (Math.random() - 0.5) * 0.08,
    );
    smoke.scale.setScalar(0.35 + Math.random() * 0.28);
    smoke.userData = {
      age: 0,
      life: 0.55 + Math.random() * 0.18,
      startScale: smoke.scale.x,
      drift,
    };
    groundDecor.add(smoke);
    smokeParticles.push(smoke);
  }
}

function addSphere(parent, radius, position, material) {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 24),
    material,
  );

  sphere.castShadow = true;
  sphere.receiveShadow = true;
  sphere.position.set(...position);
  parent.add(sphere);
  return sphere;
}

// Construction livre,tapis
function addTurningPage(parent, index) {
  const pivot = addGroup(parent, `TurningPage${index + 1}`);
  const stackIndex = bookPages.turning - index - 1;
  const z = 0.009 + stackIndex * childBook.pageGap;

  pivot.visible = false;
  pivot.userData.baseZ = z;
  pivot.position.set(childBook.pageLeft, 0, z);
  addRightRoundedBox(
    pivot,
    [childBook.pageSize, childBook.pageSize, childBook.pageThickness],
    [childBook.pageHalf, 0, 0],
    materials.flipPage,
    childBook.pageRadius,
  );
  addBox(
    pivot,
    [0.03, childBook.pageSize - 0.18, 0.007],
    [childBook.pageSize - 0.035, 0, 0.003],
    materials.pageLight,
    0.006,
  );

  pageTurn.pivots.push(pivot);
  return pivot;
}

function addStaticPage(parent, index) {
  const z = -0.018 + index * 0.006;

  addRightRoundedBox(
    parent,
    [childBook.pageSize, childBook.pageSize, childBook.pageThickness],
    [childBook.pageLeft + childBook.pageHalf, 0, z],
    materials.flipPage,
    childBook.pageRadius,
  );
  addBox(
    parent,
    [0.03, childBook.pageSize - 0.18, 0.007],
    [childBook.pageLeft + childBook.pageSize - 0.035, 0, z + 0.003],
    materials.pageLight,
    0.006,
  );
}

function buildGroundShadow() {
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.12, 96), materials.rug);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, -1.665, 0);
  groundDecor.add(rug);

  const rugEdge = new THREE.Mesh(
    new THREE.RingGeometry(1.96, 2.12, 96),
    materials.rugEdge,
  );
  rugEdge.rotation.x = -Math.PI / 2;
  rugEdge.position.set(0, -1.662, 0);
  groundDecor.add(rugEdge);

  softShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 1.8),
    materials.shadow,
  );
  softShadow.rotation.x = -Math.PI / 2;
  softShadow.position.set(-0.08, -1.62, -0.26);
  groundDecor.add(softShadow);
}

function buildBook() {
  pageTurn.pivots = [];

  const coverBottom = addGroup(book, "CoverBottom");
  const innerBlock = addGroup(book, "InnerBlock");
  const coverTopPivot = addGroup(book, "CoverTopPivot");
  const coverTop = addGroup(coverTopPivot, "CoverTop");

  bookCover.pivot = coverTopPivot;
  coverTopPivot.position.x = -childBook.coverHalf;
  coverTop.position.x = childBook.coverHalf;

  addCover(coverBottom, [0, 0, childBook.bottomZ]);

  for (let i = 0; i < bookPages.total - bookPages.turning; i++) {
    addStaticPage(innerBlock, i);
  }

  for (let i = 0; i < bookPages.turning; i++) {
    addTurningPage(book, i);
  }

  resetTurningPages();

  addCover(coverTop, [0, 0, childBook.coverZ]);
  addCoverArtwork(coverTop);

  book.scale.setScalar(finalScale);
  book.rotation.set(finalRotation.x, finalRotation.y, finalRotation.z);
  book.position.set(0, dropStartY, 0);
}

function setupLights() {
  scene.add(new THREE.AmbientLight(0xfff5e7, 1.05));
  scene.add(new THREE.HemisphereLight(0xffefcf, 0xb58a78, 1.7));

  const keyLight = new THREE.DirectionalLight(0xffd99c, 4.6);
  keyLight.position.set(2.7, 6.4, 4.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  scene.add(keyLight);

  const softLight = new THREE.PointLight(0xffb45d, 3.6, 10, 2);
  softLight.position.set(-0.4, 2.8, 4.2);
  scene.add(softLight);

  const glowLight = new THREE.PointLight(0xffefad, 3.8, 3.6, 2);
  glowLight.position.set(0.18, 0.18, 1.12);
  book.add(glowLight);

  const rimLight = new THREE.DirectionalLight(0xfffbdf, 2.2);
  rimLight.position.set(-3.6, 3.2, -2.8);
  scene.add(rimLight);

  const magicLight = new THREE.PointLight(0xffb23f, 0.95, 4, 2);
  magicLight.position.set(0.08, 0.05, 1.35);
  book.add(magicLight);
}

function updateShadow() {
  if (!softShadow) return;

  if (!book.visible) {
    softShadow.material.opacity = 0;
    return;
  }

  const distance = (book.position.y - restY) / (dropStartY - restY);
  const closeness = 1 - THREE.MathUtils.clamp(distance, 0, 1);
  softShadow.material.opacity = THREE.MathUtils.lerp(0.1, 0.56, closeness);
  softShadow.scale.setScalar(THREE.MathUtils.lerp(1.68, 1.08, closeness));
}

function startDrop() {
  book.visible = true;
  groundDecor.visible = true;
  book.position.set(0, dropStartY, 0);
  book.rotation.set(-0.85, -0.5, -1.15);
  book.scale.setScalar(finalScale);
  drop.velocity.set(0.05, -0.8, 0);
  drop.spin.set(-1.35, 0.72, 2.25);
  drop.squash = 0;
  drop.hasTouchedGround = false;
  drop.active = true;
}

function settleRotation(delta) {
  const landing =
    1 - THREE.MathUtils.clamp((book.position.y - restY) / 2.4, 0, 1);
  const strength = THREE.MathUtils.lerp(1.5, 8.5, landing) * delta;

  book.rotation.x += (finalRotation.x - book.rotation.x) * strength;
  book.rotation.y += (finalRotation.y - book.rotation.y) * strength;
  book.rotation.z += (finalRotation.z - book.rotation.z) * strength;
}

function updateBookSquash(delta) {
  drop.squash *= Math.pow(0.82, delta * 60);
  book.scale.set(
    finalScale * (1 + drop.squash * 0.18),
    finalScale * (1 - drop.squash * 0.12),
    finalScale * (1 + drop.squash * 0.18),
  );
}

// Actions, reset et animations des jouets
function boostToyCar() {
  toyCarBoost.timer = toyCarBoost.duration;
  toyCarBoost.smokeDelay = 0;
  spawnToySmoke(6);
}

function spinToyRobotHead() {
  if (!toyRobotParts.head) return;

  toyRobotSpin.active = true;
  toyRobotSpin.timer = 0;
  toyRobotSpin.startY = toyRobotParts.head.rotation.y;
}

function toggleJackBox() {
  jackBoxMotion.target = 1;
  jackBoxMotion.springVelocity = 1.8;
}

function hitToyDrum() {
  toyDrumMotion.hit = 1;
}

function bounceToyBall() {
  toyBallMotion.velocity = Math.max(toyBallMotion.velocity, 2.9);
}

function playToyPlane() {
  toyPlaneMotion.lift = 1;
  toyPlaneMotion.propellerSpin = Math.max(toyPlaneMotion.propellerSpin, 26);
}

function scootToyTrain() {
  toyTrainMotion.scoot = 1;
}

function knockToyBlocks() {
  if (toyBlocksState.clicked) return;

  const impulses = [
    [-0.95, 2.15, 0.32],
    [1.02, 1.95, -0.34],
    [0.14, 2.65, 0.58],
  ];

  toyBlocksState.clicked = true;
  clearToyHover();
  toyBlockPieces.forEach((block, index) => {
    const impulse = impulses[index];

    block.userData.active = true;
    block.userData.velocity.set(...impulse);
    block.userData.spin.set(
      (Math.random() - 0.5) * 6.4,
      (Math.random() - 0.5) * 7.2,
      (index - 1) * 5.4,
    );
  });
}

function clearToySmoke() {
  while (smokeParticles.length) {
    const smoke = smokeParticles.pop();
    groundDecor.remove(smoke);
    smoke.material.dispose();
  }
}

// Reset
function resetToyBlocks() {
  const size = toyBlocksMotion.size;
  const spacing = size * 0.58;
  const positions = [
    [-spacing, size / 2, 0],
    [spacing, size / 2, 0],
    [0, size * 1.5, 0],
  ];

  toyBlocksState.clicked = false;
  toyBlocks?.position.set(
    toyBlocksMotion.x,
    toyBlocksMotion.groundY,
    toyBlocksMotion.z,
  );
  toyBlockPieces.forEach((block, index) => {
    block.position.set(...positions[index]);
    block.rotation.set(0, 0, 0);
    block.userData.active = false;
    block.userData.velocity.set(0, 0, 0);
    block.userData.spin.set(0, 0, 0);
  });
}

function resetToys() {
  clearToyHover();
  clearToySmoke();

  toyCarMotion.angle = -0.5;
  toyCarBoost.timer = 0;
  toyCarBoost.smokeDelay = 0;

  jackBoxMotion.progress = 0;
  jackBoxMotion.target = 0;
  jackBoxMotion.spring = 0;
  jackBoxMotion.springVelocity = 0;

  toyDrumMotion.hit = 0;
  toyBallMotion.y = 0;
  toyBallMotion.velocity = 0;
  toyPlaneMotion.lift = 0;
  toyPlaneMotion.propellerSpin = 0;
  toyTrainMotion.scoot = 0;

  toyRobotSpin.active = false;
  toyRobotSpin.timer = 0;
  toyRobot?.rotation.set(0, toyRobotMotion.baseYaw, 0);
  toyRobotParts.head?.rotation.set(0, 0, 0);
  jackBoxMotion.lid?.rotation.set(0, 0, 0);
  jackBoxMotion.clown?.position.set(0, 0.28, 0);
  jackBoxMotion.clown?.scale.setScalar(0.05);
  toyDrumMotion.leftStick?.position.set(-0.08, 0.48, 0.05);
  toyDrumMotion.leftStick?.rotation.set(0, -0.32, Math.PI / 2.25);
  toyDrumMotion.rightStick?.position.set(0.08, 0.48, 0.05);
  toyDrumMotion.rightStick?.rotation.set(0, 0.32, -Math.PI / 2.25);
  toyBall?.position.set(
    toyBallMotion.x,
    toyBallMotion.groundY,
    toyBallMotion.z,
  );
  toyBall?.scale.setScalar(1);
  toyPlane?.position.set(
    toyPlaneMotion.x,
    toyPlaneMotion.groundY,
    toyPlaneMotion.z,
  );
  toyPlane?.rotation.set(0, 0.38, 0);
  toyPlaneMotion.propeller?.rotation.set(0, 0, 0);
  toyTrain?.position.set(
    toyTrainMotion.x,
    toyTrainMotion.groundY,
    toyTrainMotion.z,
  );
  toyTrain?.rotation.set(0, toyTrainMotion.baseYaw, 0);
  resetToyBlocks();
}

function getToyCarSpeed(delta) {
  if (toyCarBoost.timer <= 0) return toyCarMotion.speed;

  toyCarBoost.timer = Math.max(0, toyCarBoost.timer - delta);
  const boost = revealEase(toyCarBoost.timer / toyCarBoost.duration);

  return toyCarMotion.speed * (1 + (toyCarBoost.multiplier - 1) * boost);
}

function updateToyCar(delta) {
  if (!toyCar || storyReader.ready) return;

  const speed = getToyCarSpeed(delta);
  const hover = getToyHover(toyCar);

  toyCarMotion.angle += speed * delta;

  const angle = toyCarMotion.angle;
  const x = Math.cos(angle) * toyCarMotion.radius;
  const z = toyCarMotion.centerZ + Math.sin(angle) * toyCarMotion.radius;
  const tangentYaw = Math.atan2(-Math.cos(angle), -Math.sin(angle));
  const wheelSpin =
    (speed * toyCarMotion.radius * delta) / toyCarMotion.wheelRadius;

  toyCar.position.set(x, hover * 0.055, z);
  toyCar.rotation.y = tangentYaw;
  toyCar.rotation.z = hover * 0.035;

  toyCarWheels.forEach((wheel) => {
    wheel.rotation.z -= wheelSpin;
  });

  if (toyCarBoost.timer <= 0) return;

  toyCarBoost.smokeDelay -= delta;
  if (toyCarBoost.smokeDelay <= 0) {
    toyCarBoost.smokeDelay = 0.045;
    spawnToySmoke(2);
  }
}

function updateToySmoke(delta) {
  for (let i = smokeParticles.length - 1; i >= 0; i--) {
    const smoke = smokeParticles[i];
    const progress = THREE.MathUtils.clamp(
      smoke.userData.age / smoke.userData.life,
      0,
      1,
    );

    smoke.userData.age += delta;
    smoke.position.addScaledVector(smoke.userData.drift, delta);
    smoke.position.y += delta * 0.16;
    smoke.scale.setScalar(smoke.userData.startScale + progress * 1.25);
    smoke.material.opacity = (1 - progress) * 0.34;

    if (progress < 1) continue;

    groundDecor.remove(smoke);
    smoke.material.dispose();
    smokeParticles.splice(i, 1);
  }
}

function updateJackBox(delta) {
  if (!jackBox || storyReader.ready) return;

  const ease = 1 - Math.exp(-8 * delta);
  const hover = getToyHover(jackBox);

  jackBox.position.y = jackBoxMotion.groundY + hover * 0.055;
  jackBoxMotion.progress +=
    (jackBoxMotion.target - jackBoxMotion.progress) * ease;
  jackBoxMotion.springVelocity += -jackBoxMotion.spring * 22 * delta;
  jackBoxMotion.springVelocity *= Math.pow(0.22, delta);
  jackBoxMotion.spring += jackBoxMotion.springVelocity * delta;

  if (jackBoxMotion.lid) {
    jackBoxMotion.lid.rotation.x = -2.05 * jackBoxMotion.progress;
  }

  if (jackBoxMotion.clown) {
    const pop = revealEase(jackBoxMotion.progress);
    const spring = jackBoxMotion.spring * pop;

    jackBoxMotion.clown.position.y = 0.28 + pop * 0.43;
    jackBoxMotion.clown.position.z = spring;
    jackBoxMotion.clown.scale.setScalar(0.05 + pop * 0.95);
    jackBoxMotion.clown.rotation.x = spring * 0.55;
    jackBoxMotion.clown.rotation.y = 0;
  }
}

function updateToyDrum(delta) {
  if (!toyDrum || storyReader.ready) return;

  toyDrumMotion.hit *= Math.pow(0.0008, delta);
  const hover = getToyHover(toyDrum);
  const hit = toyDrumMotion.hit;
  const pulse = Math.sin(hit * Math.PI);

  toyDrum.position.y = toyDrumMotion.groundY + pulse * 0.045 + hover * 0.05;
  toyDrum.scale.set(1 + pulse * 0.035, 1 - pulse * 0.045, 1 + pulse * 0.035);

  if (toyDrumMotion.leftStick && toyDrumMotion.rightStick) {
    toyDrumMotion.leftStick.rotation.z = Math.PI / 2.25 - pulse * 0.28;
    toyDrumMotion.rightStick.rotation.z = -Math.PI / 2.25 + pulse * 0.28;
    toyDrumMotion.leftStick.position.y = 0.48 + pulse * 0.2;
    toyDrumMotion.rightStick.position.y = 0.48 + pulse * 0.2;
  }
}

function updateToyBall(delta) {
  if (!toyBall || storyReader.ready) return;

  const hover = getToyHover(toyBall);

  toyBallMotion.velocity += toyBallMotion.gravity * delta;
  toyBallMotion.y += toyBallMotion.velocity * delta;

  if (toyBallMotion.y <= 0) {
    toyBallMotion.y = 0;

    if (Math.abs(toyBallMotion.velocity) > 0.28) {
      toyBallMotion.velocity =
        Math.abs(toyBallMotion.velocity) * toyBallMotion.bounce;
    } else {
      toyBallMotion.velocity = 0;
    }
  }

  toyBall.position.y = toyBallMotion.groundY + toyBallMotion.y + hover * 0.05;
  const squash = toyBallMotion.y === 0 && toyBallMotion.velocity > 0 ? 0.12 : 0;
  toyBall.scale.set(
    1 + squash + hover * 0.08,
    1 - squash + hover * 0.04,
    1 + squash + hover * 0.08,
  );
  toyBall.rotation.z -= toyBallMotion.velocity * delta * 1.4;
}

function updateToyPlane(delta) {
  if (!toyPlane || storyReader.ready) return;

  const hover = getToyHover(toyPlane);

  toyPlaneMotion.lift *= Math.pow(0.08, delta);
  toyPlaneMotion.propellerSpin *= Math.pow(0.86, delta * 60);

  const lift = Math.sin(toyPlaneMotion.lift * Math.PI);

  toyPlane.position.y = toyPlaneMotion.groundY + lift * 0.14 + hover * 0.055;
  toyPlane.rotation.z = lift * 0.16 + hover * 0.055;

  if (toyPlaneMotion.propeller) {
    toyPlaneMotion.propeller.rotation.x += toyPlaneMotion.propellerSpin * delta;
  }
}

function updateToyTrain(delta) {
  if (!toyTrain || storyReader.ready) return;

  const hover = getToyHover(toyTrain);

  toyTrainMotion.scoot *= Math.pow(0.08, delta);

  const scoot = Math.sin(toyTrainMotion.scoot * Math.PI);

  toyTrain.position.x = toyTrainMotion.x + scoot * 0.36;
  toyTrain.position.y = toyTrainMotion.groundY + scoot * 0.045 + hover * 0.05;
  toyTrain.rotation.y = toyTrainMotion.baseYaw + scoot * 0.16;
  toyTrain.rotation.z = scoot * 0.08;
}

function updateToyRobot(delta, elapsed) {
  if (!toyRobot || storyReader.ready) return;

  const hover = getToyHover(toyRobot);

  toyRobot.position.y =
    toyRobotMotion.groundY + Math.sin(elapsed * 2.1) * 0.018 + hover * 0.055;
  toyRobot.rotation.y = toyRobotMotion.baseYaw;
  toyRobot.rotation.z = Math.sin(elapsed * 1.55) * 0.025;

  if (toyRobotParts.head) {
    if (toyRobotSpin.active) {
      toyRobotSpin.timer += delta;

      const progress = revealEase(toyRobotSpin.timer / toyRobotSpin.duration);
      toyRobotParts.head.rotation.y =
        toyRobotSpin.startY + Math.PI * 2 * progress;

      if (toyRobotSpin.timer >= toyRobotSpin.duration) {
        toyRobotSpin.active = false;
        toyRobotParts.head.rotation.y = 0;
      }
    } else {
      toyRobotParts.head.rotation.y = Math.sin(elapsed * 1.8) * 0.06;
    }
  }

  if (toyRobotParts.rightArm) {
    toyRobotParts.rightArm.rotation.z = Math.sin(elapsed * 2.6) * 0.18;
  }
}

function updateToyBlocks(delta) {
  if (storyReader.ready) return;

  const hover = getToyHover(toyBlocks);
  const ground = toyBlocksMotion.size / 2;
  const drag = Math.pow(toyBlocksMotion.drag, delta * 60);

  if (toyBlocks) {
    toyBlocks.position.y = toyBlocksMotion.groundY + hover * 0.05;
  }

  toyBlockPieces.forEach((block) => {
    if (!block.userData.active) return;

    block.userData.velocity.y += toyBlocksMotion.gravity * delta;
    block.userData.velocity.multiplyScalar(drag);
    block.position.addScaledVector(block.userData.velocity, delta);
    block.rotation.x += block.userData.spin.x * delta;
    block.rotation.y += block.userData.spin.y * delta;
    block.rotation.z += block.userData.spin.z * delta;
    block.userData.spin.multiplyScalar(Math.pow(0.96, delta * 60));

    if (block.position.y > ground) return;

    block.position.y = ground;

    if (Math.abs(block.userData.velocity.y) > 0.22) {
      block.userData.velocity.y =
        Math.abs(block.userData.velocity.y) * toyBlocksMotion.bounce;
      block.userData.velocity.x *= 0.78;
      block.userData.velocity.z *= 0.78;
      return;
    }

    block.userData.velocity.y = 0;
    block.userData.velocity.x *= 0.86;
    block.userData.velocity.z *= 0.86;
    block.userData.spin.multiplyScalar(0.68);

    if (
      block.userData.spin.length() < 0.08 &&
      Math.hypot(block.userData.velocity.x, block.userData.velocity.z) < 0.025
    ) {
      block.userData.active = false;
      block.userData.velocity.set(0, 0, 0);
      block.userData.spin.set(0, 0, 0);
    }
  });
}

function updateDrop(delta) {
  if (!drop.active) return;

  const drag = Math.pow(physics.airDrag, delta * 60);
  drop.velocity.y += physics.gravity * delta;
  drop.velocity.multiplyScalar(drag);
  book.position.addScaledVector(drop.velocity, delta);

  book.rotation.x += drop.spin.x * delta;
  book.rotation.y += drop.spin.y * delta;
  book.rotation.z += drop.spin.z * delta;
  drop.spin.multiplyScalar(Math.pow(physics.spinDrag, delta * 60));

  if (book.position.y <= restY) {
    const impactSpeed = Math.abs(drop.velocity.y);

    if (!drop.hasTouchedGround) {
      drop.hasTouchedGround = true;
    }

    book.position.y = restY;
    drop.squash = Math.min(0.28, impactSpeed * 0.025);
    drop.spin.multiplyScalar(0.52);

    if (impactSpeed < physics.settleSpeed) {
      drop.active = false;
      drop.velocity.set(0, 0, 0);
      drop.spin.set(0, 0, 0);
      book.position.y = restY;
      book.rotation.set(finalRotation.x, finalRotation.y, finalRotation.z);
      book.scale.setScalar(finalScale);
      return;
    }

    drop.velocity.y = impactSpeed * physics.bounce;
    drop.velocity.x *= 0.55;
  }

  settleRotation(delta);
  updateBookSquash(delta);
}

// Boucle principale
function animate() {
  const delta = Math.min(clock.getDelta(), 0.033);
  const elapsed = clock.elapsedTime;

  updateZoom(delta);
  updateDrop(delta);
  updateBookCentering(delta);
  updateBookCover(delta);
  updateStorySequence(delta);
  updateStoryEntry(delta);
  updateStoryExit(delta);
  updateToyHoverMotion(delta);
  updateToyCar(delta);
  updateToySmoke(delta);
  updateJackBox(delta);
  updateToyDrum(delta);
  updateToyBall(delta);
  updateToyPlane(delta);
  updateToyTrain(delta);
  updateToyRobot(delta, elapsed);
  updateToyBlocks(delta);
  updateShadow();
  if (
    book.visible &&
    !drop.active &&
    !storySequence.active &&
    !bookCover.isOpen
  ) {
    book.rotation.y = finalRotation.y + Math.sin(elapsed * 1.4) * 0.012;
    book.rotation.z = finalRotation.z + Math.sin(elapsed * 1.1) * 0.006;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  updateCameraOrbit();
}

function handleWheel(event) {
  event.preventDefault();

  if (storyExit.active) return;

  if (storyReader.ready) {
    turnStoryPage(event.deltaY >= 0 ? 1 : -1);
    return;
  }

  setZoom(zoom.targetDistance + event.deltaY * zoom.wheelSpeed);
}

function handleKeydown(event) {
  if (event.key === "+" || event.key === "=") {
    setZoom(zoom.targetDistance - zoom.keyStep);
  }

  if (event.key === "-" || event.key === "_") {
    setZoom(zoom.targetDistance + zoom.keyStep);
  }

  if (event.key === "0") {
    setZoom(11);
  }
}

function handlePointerDown(event) {
  if (storyExit.active) return;

  if (storyReader.ready) {
    startStoryDrag(event);
    return;
  }
  if (storySequence.active) return;

  const toyHit = getToyHit(event);

  if (toyHit) {
    clearBookHover();
    stopCameraDrag();
    toyHover.current = toyHit.object;
    toyHover.pressed = toyHit.object;
    document.body.classList.add("is-toy-hovered");
    toyHit.action();
    return;
  }

  clearToyHover();
  updateBookHover(event);
  bookHover.pressed = bookHover.hovered;

  zoom.pointers.set(event.pointerId, {
    x: event.clientX,
    y: event.clientY,
  });

  if (zoom.pointers.size === 1 && !bookHover.hovered) {
    startCameraHold(event);
  }

  if (zoom.pointers.size === 2) {
    stopCameraDrag();
    zoom.pinchDistance = getPointerDistance();
    zoom.pinchStartZoom = zoom.targetDistance;
  }
}

function handlePointerMove(event) {
  if (storyExit.active) return;

  if (storyReader.ready) {
    updateStoryDrag(event);
    return;
  }
  if (storySequence.active) return;

  updateToyHover(event);

  if (toyHover.current) {
    clearBookHover();
    return;
  }

  updateBookHover(event);

  if (!zoom.pointers.has(event.pointerId)) return;

  zoom.pointers.set(event.pointerId, {
    x: event.clientX,
    y: event.clientY,
  });

  if (zoom.pointers.size === 1) {
    updateCameraDrag(event);
    return;
  }

  if (zoom.pointers.size !== 2) return;

  const distance = getPointerDistance();
  const ratio = zoom.pinchDistance / distance;
  setZoom(zoom.pinchStartZoom * ratio);
}

function handlePointerEnd(event) {
  if (storyExit.active) return;

  if (storyReader.ready) {
    const wasDragging =
      storyDrag.active &&
      storyDrag.pointerId === event.pointerId &&
      storyDrag.moved;
    const dragDirection = endStoryDrag(event);
    const direction =
      dragDirection || (!wasDragging ? getStoryClickDirection(event) : 0);

    if (direction) {
      turnStoryPage(direction);
    }

    return;
  }

  if (storySequence.active) return;

  updateBookHover(event);
  toyHover.pressed = null;

  if (bookHover.pressed && bookHover.hovered) {
    openBookCover();
  }

  bookHover.pressed = false;
  zoom.pointers.delete(event.pointerId);

  if (cameraDrag.pointerId === event.pointerId) {
    stopCameraDrag();
  }
}

// Demarrage site
window.addEventListener("load", () => {
  window.setTimeout(() => {
    document.body.classList.add("is-transitioning");
    window.setTimeout(startDrop, dropDelay);

    window.setTimeout(() => {
      document.body.classList.add("is-scene-visible");
    }, transitionDuration);
  }, loadingDuration);
});

addEventListener("resize", resize);
addEventListener("wheel", handleWheel, { passive: false });
addEventListener("keydown", handleKeydown);
addEventListener("pointerdown", handlePointerDown);
addEventListener("pointermove", handlePointerMove);
addEventListener("pointerup", handlePointerEnd);
addEventListener("pointercancel", handlePointerEnd);
addEventListener("pointerleave", () => {
  clearBookHover();
  clearToyHover();
  cancelStoryDrag();
});

function handleStoryButton(event, direction) {
  event.preventDefault();
  event.stopPropagation();
  turnStoryPage(direction);
}

storyPrevButton?.addEventListener("pointerdown", (event) => {
  event.stopPropagation();
});
storyPrevButton?.addEventListener("pointerup", (event) => {
  event.stopPropagation();
});
storyPrevButton?.addEventListener("click", (event) => {
  handleStoryButton(event, -1);
});
storyNextButton?.addEventListener("pointerdown", (event) => {
  event.stopPropagation();
});
storyNextButton?.addEventListener("pointerup", (event) => {
  event.stopPropagation();
});
storyNextButton?.addEventListener("click", (event) => {
  handleStoryButton(event, 1);
});

toyResetButton?.addEventListener("pointerdown", (event) => {
  event.stopPropagation();
});
toyResetButton?.addEventListener("pointerup", (event) => {
  event.stopPropagation();
});
toyResetButton?.addEventListener("click", (event) => {
  event.stopPropagation();
  toyResetButton.classList.remove("is-resetting");
  void toyResetButton.offsetWidth;
  toyResetButton.classList.add("is-resetting");
  resetToys();
});

setupLights();
buildGroundShadow();
buildToyCar();
buildJackBox();
buildToyDrum();
buildToyBall();
buildToyPlane();
buildToyTrain();
buildToyRobot();
buildToyBlocks();
buildBook();
animate();

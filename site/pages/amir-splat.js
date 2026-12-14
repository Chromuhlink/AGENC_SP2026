// PlayCanvas 2.24.1 full-color rotating Gaussian Splat viewer for the Amir feature.
import {
  AppBase, AppOptions, Asset, CameraComponentSystem, CameraFrame, Color, Entity,
  GSplatComponentSystem, GSplatHandler, PIXELFORMAT_RGBA16F, PIXELFORMAT_RGBA32F,
  RenderComponentSystem, TextureHandler, TONEMAP_NEUTRAL, Vec3, createGraphicsDevice
} from '../vendor/cover-engine.js';

function loadScan(app, name, url) {
  const asset = new Asset(name, 'gsplat', {url});
  return new Promise((resolve, reject) => {
    app.assets.add(asset);
    asset.once('load', () => resolve(asset));
    asset.once('error', reject);
    app.assets.load(asset);
  });
}

export async function createSplatViewer(canvas, config, reducedMotion) {
  if (!canvas.id) canvas.id = 'splat-' + config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const options = new AppOptions();
  options.graphicsDevice = await createGraphicsDevice(canvas, {
    deviceTypes: ['webgl2'], alpha: true, antialias: false
  });
  options.componentSystems = [
    RenderComponentSystem,
    CameraComponentSystem,
    GSplatComponentSystem
  ];
  options.resourceHandlers = [TextureHandler, GSplatHandler];

  const app = new AppBase(canvas);
  app.init(options);

  let asset;
  try {
    asset = await loadScan(app, config.name, config.url);
  } catch (error) {
    app.destroy();
    throw error;
  }

  const scan = new Entity(config.name, app);
  scan.addComponent('gsplat', {asset});
  const [rx, ry, rz] = config.euler ?? [180, 0, 0];
  scan.setLocalEulerAngles(rx, ry, rz);
  const scale = config.scale ?? 0.5;
  scan.setLocalScale(scale, scale, scale);
  app.root.addChild(scan);

  const bounds = asset.resource.aabb.clone();
  bounds.setFromTransformedAabb(asset.resource.aabb, scan.getWorldTransform());

  const focus = bounds.center.clone();
  if (config.focus) {
    focus.set(config.focus[0], config.focus[1], config.focus[2]);
  } else if (config.focusOffset) {
    focus.x += config.focusOffset[0];
    focus.y += config.focusOffset[1];
    focus.z += config.focusOffset[2];
  }

  const camera = new Entity(config.name + ' camera', app);
  camera.addComponent('camera', {
    fov: config.fov ?? 44,
    nearClip: 0.01,
    farClip: 25,
    clearColor: new Color(0, 0, 0, 0)
  });
  app.root.addChild(camera);

  const frame = new CameraFrame(app, camera.camera);
  frame.rendering.renderFormats = [PIXELFORMAT_RGBA16F, PIXELFORMAT_RGBA32F];
  frame.rendering.toneMapping = TONEMAP_NEUTRAL;
  frame.bloom.intensity = 0;
  frame.update();

  const defaultYaw = config.yaw ?? 0.4;
  const defaultPitch = config.pitch ?? 0.14;
  let yaw = defaultYaw;
  let pitch = defaultPitch;
  const radius = config.radius ?? (bounds.halfExtents.y * (config.radiusMultiplier ?? 3.1));
  const spinSpeed = config.spinSpeed ?? 0.24;
  const minPitch = config.minPitch ?? -0.35;
  const maxPitch = config.maxPitch ?? 0.65;
  let drag = null;
  let resumeAfter = 0;
  let active = false;

  const calloutAnchors = (config.callouts || []).map(item => ({
    id: item.id,
    facingYaw: item.facingYaw ?? defaultYaw,
    fadeStart: item.fadeStart ?? 0.46,
    fadeEnd: item.fadeEnd ?? 0.78,
    world: new Vec3(
      focus.x + item.anchor[0],
      focus.y + item.anchor[1],
      focus.z + item.anchor[2]
    )
  }));
  const screenTmp = new Vec3();

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function angleDiff(a, b) {
    return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  }

  function projectCallouts() {
    if (!config.onProject || calloutAnchors.length === 0) return;
    const cw = canvas.clientWidth || canvas.width || 1;
    const ch = canvas.clientHeight || canvas.height || 1;
    const pitchDelta = Math.abs(pitch - defaultPitch);
    const pitchAlpha = 1 - smoothstep(0.32, 0.56, pitchDelta);
    const projected = calloutAnchors.map(a => {
      camera.camera.worldToScreen(a.world, screenTmp);
      const yawDelta = angleDiff(yaw, a.facingYaw);
      const coneAlpha = 1 - smoothstep(a.fadeStart, a.fadeEnd, yawDelta);
      const alpha = screenTmp.z > 0 ? coneAlpha * pitchAlpha : 0;
      return {
        id: a.id,
        nx: screenTmp.x / cw,
        ny: screenTmp.y / ch,
        alpha,
        visible: alpha > 0.01
      };
    });
    config.onProject(projected);
  }

  function positionCamera() {
    const horizontal = radius * Math.cos(pitch);
    camera.setPosition(
      focus.x + Math.sin(yaw) * horizontal,
      focus.y + Math.sin(pitch) * radius,
      focus.z + Math.cos(yaw) * horizontal
    );
    camera.lookAt(focus);
  }

  // Orbit on horizontal/vertical drag without hijacking page scroll wheel.
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {x: event.clientX, y: event.clientY, yaw, pitch};
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    const width = Math.max(120, canvas.clientWidth);
    const sensitivity = 4.6 / width;
    yaw = drag.yaw - (event.clientX - drag.x) * sensitivity;
    pitch = Math.max(minPitch, Math.min(maxPitch, drag.pitch + (event.clientY - drag.y) * sensitivity * 0.55));
    positionCamera();
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    resumeAfter = performance.now() + 1400;
  });

  app.on('update', dt => {
    if (!reducedMotion.matches && !drag && performance.now() > resumeAfter) {
      yaw += dt * spinSpeed;
      positionCamera();
    }
  });

  function reveal() {
    if (app.stats.frame.gsplats > 0) {
      canvas.parentElement.classList.add('live');
      app.off('frameend', reveal);
    }
  }
  app.on('frameend', reveal);
  app.on('frameend', projectCallouts);

  positionCamera();
  app.start();
  // Park PlayCanvas RAF until the page and viewport activate this viewer.
  cancelAnimationFrame(app.frameRequestId);

  return {
    setActive(value) {
      if (active === value) return;
      active = value;
      if (active) {
        positionCamera();
        app.requestAnimationFrame();
      } else {
        cancelAnimationFrame(app.frameRequestId);
        drag = null;
      }
    },
    setYaw(nextYaw) {
      yaw = nextYaw;
      resumeAfter = performance.now() + 2000;
      positionCamera();
    },
    getState() {
      return {
        active,
        yaw,
        pitch,
        radius,
        focus: [focus.x, focus.y, focus.z],
        halfExtents: [bounds.halfExtents.x, bounds.halfExtents.y, bounds.halfExtents.z],
        gsplats: app.stats?.frame?.gsplats ?? 0
      };
    }
  };
}

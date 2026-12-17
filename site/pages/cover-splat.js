// PlayCanvas 2.24.1 and its GSplatGlyphRainShaderEffect, bundled from glyph-rain.
import {
  AppBase, AppOptions, Asset, CameraComponentSystem, CameraFrame, Color, Entity,
  GSplatComponentSystem, GSplatGlyphRainShaderEffect, GSplatHandler, PIXELFORMAT_RGBA16F,
  PIXELFORMAT_RGBA32F, RenderComponentSystem, ScriptComponentSystem, TextureHandler,
  TONEMAP_NEUTRAL, createGraphicsDevice
} from '../vendor/cover-engine.js';

function loadScan(app) {
  const asset = new Asset('antithesis', 'gsplat', {url: '../art/cover/antithesis.sog'});
  return new Promise((resolve, reject) => {
    app.assets.add(asset);
    asset.once('load', () => resolve(asset));
    asset.once('error', reject);
    app.assets.load(asset);
  });
}

// Antithesis — Green Rain 01. Switch only the uniforms that differ from the raw scan.
function greenRain(entity) {
  entity.addComponent('script');
  const rain = entity.script.create(GSplatGlyphRainShaderEffect);
  Object.assign(rain, {
    glyphSize: .003, snapToGrid: true, swapRate: 1.6, glyphBrightness: 1.6,
    restingGlow: .15, sceneShading: .6, rainSpeed: 33.3, trailLength: 39.9,
    dropSpacing: 40, headIntensity: .98, fallDistance: .13, fallSpeed: .27
  });
  rain.glyphColor.set(0, 250 / 255, 50 / 255);
  rain.headColor.set(.85, 1, 1);
  return rain;
}

function changeEffect(rain, frame, on) {
  rain.animate = on;
  rain.glyphFraction = on ? .04 : 0;
  rain.otherDensity = on ? .5 : 1;
  rain.otherMaxSize = on ? .003 : 1;
  rain.otherOpacity = on ? .6 : 1;
  rain.otherBrightness = on ? .25 : 1;
  rain.otherTint = on ? 1 : 0;
  rain.otherRainResponse = on ? .5 : 0;
  frame.bloom.intensity = on ? .21 : 0;
  frame.update();
}

export async function createScan(canvas, motion) {
  const options = new AppOptions();
  options.graphicsDevice = await createGraphicsDevice(canvas, {
    deviceTypes: ['webgl2'], alpha: true, antialias: false
  });
  options.componentSystems = [RenderComponentSystem, CameraComponentSystem,
    ScriptComponentSystem, GSplatComponentSystem];
  options.resourceHandlers = [TextureHandler, GSplatHandler];
  const app = new AppBase(canvas);
  app.init(options);
  let asset;
  try {
    asset = await loadScan(app);
  } catch (error) {
    app.destroy();
    throw error;
  }

  const scan = new Entity('Antithesis');
  scan.addComponent('gsplat', {asset});
  scan.setLocalEulerAngles(180, 0, 0);
  scan.setLocalScale(.5, .5, .5);
  app.root.addChild(scan);
  const rain = greenRain(scan);
  const bounds = asset.resource.aabb.clone();
  bounds.setFromTransformedAabb(asset.resource.aabb, scan.getWorldTransform());
  // Orbit the torso. The floor splats pull the scan's bounding box to one side.
  const focus = bounds.center.clone().set(.03, -.255, -.13);

  const camera = new Entity('Cover camera');
  camera.addComponent('camera', {fov: 48, nearClip: .01, farClip: 10, clearColor: new Color(0, 0, 0, 0)});
  app.root.addChild(camera);
  const frame = new CameraFrame(app, camera.camera);
  frame.rendering.renderFormats = [PIXELFORMAT_RGBA16F, PIXELFORMAT_RGBA32F];
  frame.rendering.toneMapping = TONEMAP_NEUTRAL;
  frame.bloom.blurLevel = 4;
  changeEffect(rain, frame, true);

  let yaw = .86;
  let pitch = .54;
  let zoom = 1;
  let drag = null;
  let resumeAfter = 0;
  let elapsed = 0;
  let raining = true;
  let active = false;

  function positionCamera() {
    const radius = bounds.halfExtents.y * 3.1 / zoom;
    const horizontal = radius * Math.cos(pitch);
    camera.setPosition(focus.x + Math.sin(yaw) * horizontal,
      focus.y + Math.sin(pitch) * radius, focus.z + Math.cos(yaw) * horizontal);
    camera.lookAt(focus);
  }

  const pointers = new Map();
  let pinch = null;

  function pointerDistance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    if (pointers.size === 1) {
      pinch = null;
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch};
    } else if (pointers.size === 2) {
      drag = null;
      pinch = {distance: Math.max(1, pointerDistance()), zoom};
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    if (pinch && pointers.size === 2) {
      const ratio = pointerDistance() / pinch.distance;
      zoom = Math.max(.82, Math.min(1.65, pinch.zoom * ratio));
      positionCamera();
      return;
    }
    if (!drag || drag.id !== event.pointerId) return;
    const sensitivity = 5 / canvas.clientWidth;
    yaw = drag.yaw - (event.clientX - drag.x) * sensitivity;
    pitch = Math.max(-.35, Math.min(.85, drag.pitch + (event.clientY - drag.y) * sensitivity * .65));
    positionCamera();
  });
  function releasePointer(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 1) {
      const [id, pt] = pointers.entries().next().value;
      drag = {id, x: pt.x, y: pt.y, yaw, pitch};
    } else if (pointers.size === 0) {
      drag = null;
      resumeAfter = performance.now() + 1400;
    }
  }
  canvas.addEventListener('lostpointercapture', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoom = Math.max(.82, Math.min(1.65, zoom * Math.exp(-event.deltaY * .001)));
    positionCamera();
  }, {passive: false});

  app.on('update', dt => {
    if (!motion.matches) {
      elapsed += dt;
      if (!drag && performance.now() > resumeAfter) {
        yaw += dt * .14;
        positionCamera();
      }
    }
    const phase = elapsed % 10;
    const nextRain = motion.matches || phase < 4.6 || (phase > 5.9 && phase < 7.4) || phase > 9.2;
    if (raining !== nextRain) {
      raining = nextRain;
      changeEffect(rain, frame, raining);
    }
    rain.animate = raining && !motion.matches;
  });
  function reveal() {
    if (app.stats.frame.gsplats > 0) {
      canvas.parentElement.classList.add('live');
      app.off('frameend', reveal);
    }
  }
  app.on('frameend', reveal);
  positionCamera();
  app.start();
  // AppBase schedules its own RAF. Park it while the deck shows the still.
  cancelAnimationFrame(app.frameRequestId);
  return {
    setActive(value) {
      if (active === value) return;
      active = value;
      if (active) app.requestAnimationFrame();
      else {
        cancelAnimationFrame(app.frameRequestId);
        drag = null;
        pinch = null;
        pointers.clear();
      }
    }
  };
}

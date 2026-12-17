import './styles.css';
import * as THREE from 'three';
import { $, reduceMotion } from './util.js';
import { camera, controls, renderer, resize, scene } from './core.js';
import { boats, spinners } from './world.js';
import { applyLight } from './lighting.js';
import { rain, state, stepSimulation } from './simulation.js';
import {
  ease, flyTo, goHome, marker, renderList, route, select, selectCounty,
  setBird, setMode, setRain, setTimePreset, tickFacts, toggleList, tween, updateLabels,
} from './ui.js';

const CAPTURE = new URLSearchParams(location.search).has('capture');
const clock = new THREE.Clock();
let t = 0;

function advanceFrame(dt) {
  const run = !state.paused;
  if (run) t += dt;

  applyLight(1 - Math.exp(-dt * 2.5));

  if (run) {
    stepSimulation(t, dt);
    if (rain.visible) rain.userData.update(dt);
    spinners.forEach(s => { s.rotation.z += dt * 1.4; });
    boats.forEach(o => {
      o.ang += o.spd * dt;
      o.b.position.set(
        Math.cos(o.ang) * o.a,
        Math.sin(t * 1.6 + o.a) * .14,
        Math.sin(o.ang) * o.c
      );
      o.b.rotation.y = -o.ang + (o.spd > 0 ? 0 : Math.PI);
    });
    tickFacts(t);
  }

  if (state.sel?.g) {
    state.sel.g.getWorldPosition(marker.position);
    marker.position.y += .28;
    marker.scale.setScalar(1 + Math.sin(t * 4.2) * .1);
    marker.visible = true;
  } else {
    marker.visible = false;
  }

  if (tween.active) {
    tween.t += dt / tween.dur;
    const k = ease(Math.min(1, tween.t));
    camera.position.lerpVectors(tween.p0, tween.p1, k);
    controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) tween.active = false;
  }

  controls.update();
  renderer.render(scene, camera);
  updateLabels();
}

function tick() {
  advanceFrame(Math.min(clock.getDelta(), .05));
  requestAnimationFrame(tick);
}

renderList();
resize();

if (CAPTURE) {
  advanceFrame(1 / 30);
  const offset = new THREE.Vector3();
  window.__capture = {
    step(dt = 1 / 30) { advanceFrame(dt); },
    select,
    selectCounty,
    goHome,
    setBird,
    flyTo,
    setTime: setTimePreset,
    setRain,
    setMode,
    camera,
    controls,
    orbit(dAngle) {
      offset.copy(camera.position).sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dAngle);
      camera.position.copy(controls.target).add(offset);
    },
  };
} else {
  tick();
}

const deep = decodeURIComponent(location.hash.slice(1));
if (matchMedia('(max-width: 900px)').matches) {
  toggleList(false);
  setMode('log', false);
}
if (deep) route(deep);
if (reduceMotion) {
  setMode('traffic', false);
  setMode('pigs', false);
}
window.__booted = true;
requestAnimationFrame(() => $('#loading').classList.add('done'));

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $ } from './util.js';
import { Q } from './quality.js';

const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: Q.antialias });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.dpr));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#bfe3ee', 420, 980);

const camera = new THREE.PerspectiveCamera(30, 1, 1, 2500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = .08;
controls.minDistance = 24;
controls.maxDistance = 540;
controls.maxPolarAngle = 1.32;
controls.screenSpacePanning = false;

const HOME = { pos: new THREE.Vector3(-135, 195, 230), target: new THREE.Vector3(-8, 0, 14) };
const BIRD = { pos: new THREE.Vector3(-8, 375, 22), target: new THREE.Vector3(-8, 0, 12) };
camera.position.copy(HOME.pos);
controls.target.copy(HOME.target);

const hemi = new THREE.HemisphereLight('#ffffff', '#6d8a6a', 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e6', 3);
sun.castShadow = true;
sun.shadow.mapSize.set(Q.shadow, Q.shadow);
Object.assign(sun.shadow.camera, { left: -165, right: 165, top: 165, bottom: -165, near: 10, far: 650 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.3;
scene.add(sun, sun.target);

renderer.domElement.addEventListener('webglcontextlost', ev => {
  ev.preventDefault();
  const el = $('#loading');
  el.classList.remove('done');
  el.innerHTML = '<div class="fail"><b>3D 畫面暫停了</b><p>顯示卡資源被系統收回（可能開了太多分頁）。重新整理就能恢復。</p><button onclick="location.reload()">重新整理</button></div>';
});

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? Math.min(58, 30 / Math.max(camera.aspect, .5) ** .9) : 30;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);

export { stage, renderer, scene, camera, controls, HOME, BIRD, hemi, sun, resize };

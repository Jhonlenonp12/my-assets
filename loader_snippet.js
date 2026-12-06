// loader_snippet.js — ready-to-paste three.js code for character.glb
// Needs: three (r150+) and three/addons GLTFLoader. No Draco decoder required.
//
// Example import map (put in <head>):
// <script type="importmap">
// { "imports": {
//   "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
//   "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
// } }
// </script>

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Sets up key / fill / hemisphere lighting with shadows on the renderer and scene.
 * Character is ~1.75 m tall, feet at y = 0, facing +Z.
 */
export function setupLighting(renderer, scene) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x3a3026, 0.9); // sky, ground
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2e0, 2.6);           // warm key, front-left, high
  key.position.set(-2.0, 4.0, 3.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 12;
  key.shadow.camera.left = -1.5; key.shadow.camera.right = 1.5;
  key.shadow.camera.top = 2.5;   key.shadow.camera.bottom = -0.5;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.target.position.set(0, 0.9, 0);
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.8);          // cool soft fill, front-right, no shadow
  fill.position.set(2.5, 1.8, 2.0);
  fill.target.position.set(0, 0.9, 0);
  scene.add(fill, fill.target);

  return { hemi, key, fill };
}

/**
 * Loads the character. `url` can be 'character.glb' or a 'data:model/gltf-binary;base64,...' URI.
 * Returns { root, mixer, actions, play(name, fade) }. Call mixer.update(delta) every frame.
 * Clip names in the file: 'idle' (4.0 s loop), 'wave' (2.0 s loop).
 */
export function loadCharacter(scene, url = 'character.glb', { onProgress } = {}) {
  // Fallback stand-in shown until (or instead of, on error) the real model
  const placeholder = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.25, 1.2, 4, 12),
    new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.8 })
  );
  placeholder.position.y = 0.85;
  placeholder.castShadow = true;
  scene.add(placeholder);

  return new Promise((resolve) => {
    new GLTFLoader().load(
      url,
      (gltf) => {
        scene.remove(placeholder);
        const root = gltf.scene;
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.frustumCulled = false; // skinned meshes: avoid popping when animated
          }
        });
        scene.add(root);

        const mixer = new THREE.AnimationMixer(root);
        const actions = {};
        for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);

        let current = null;
        function play(name, fade = 0.3) {
          const next = actions[name];
          if (!next || next === current) return;
          next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
          if (current) current.fadeOut(fade);
          current = next;
        }
        play('idle', 0);
        resolve({ root, mixer, actions, play, clips: gltf.animations.map((c) => c.name) });
      },
      (xhr) => onProgress && xhr.total && onProgress(xhr.loaded / xhr.total),
      (err) => {
        console.error('character.glb failed to load, keeping placeholder:', err);
        resolve({ root: placeholder, mixer: null, actions: {}, play: () => {}, clips: [] });
      }
    );
  });
}

// ---- Minimal usage ----------------------------------------------------------
// const renderer = new THREE.WebGLRenderer({ antialias: true });
// const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1d2026);
// const camera = new THREE.PerspectiveCamera(35, 9 / 16, 0.1, 50);
// camera.position.set(0, 1.1, 4.2); camera.lookAt(0, 0.95, 0);
// setupLighting(renderer, scene);
// const ground = new THREE.Mesh(new THREE.CircleGeometry(3, 48),
//   new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 1 }));
// ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
// const clock = new THREE.Clock();
// const character = await loadCharacter(scene, 'character.glb');
// renderer.setAnimationLoop(() => {
//   character.mixer?.update(clock.getDelta());
//   renderer.render(scene, camera);
// });
// // Switch clips: character.play('wave'); character.play('idle');

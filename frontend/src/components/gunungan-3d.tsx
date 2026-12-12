"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

/**
 * Gunungan Wayang — ornament Javanese 3D.
 *
 * Animasi cinematic:
 *   IDLE → MOUNTING → LOOPING → UNMOUNTING
 *
 * Transform gunungan dikendalikan secara procedural dari `timer.getElapsed()`
 * dengan sine-based functions agar gerakan selalu halus dan tanpa loncatan.
 * Kamera, lighting, dan lingkungan scene tidak disentuh.
 */

type Phase = "IDLE" | "MOUNTING" | "LOOPING" | "UNMOUNTING";

interface Gunungan3DProps {
  /**
   * Saat `true`, komponen menjalankan animasi exit (UNMOUNTING) dan memanggil
   * `onUnmount` tepat saat fase selesai.
   */
  unmounting: boolean;
  /** Dipanggil sekali saat animasi exit selesai. */
  onUnmount?: () => void;
  /** Dipanggil saat mount selesai (LOOPING). */
  onMountDone?: () => void;
}

// ---- Easing (custom, tanpa dependensi GSAP) ---------------------------

/**
 * Ease-in-out cubic — lamban di awal, cepat di tengah, lamban lagi di akhir.
 * Cocok untuk transisi "ceremonial" yang mulus tanpa overshoot.
 */
function mountEase(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Ease-in quart untuk exit — mulai pelan, mempercepat ke akhir.
 */
function unmountEase(t: number): number {
  return Math.pow(t, 4);
}

export default function Gunungan3D({
  unmounting,
  onUnmount,
  onMountDone,
}: Gunungan3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const onUnmountRef = useRef(onUnmount);
  onUnmountRef.current = onUnmount;
  const onMountDoneRef = useRef(onMountDone);
  onMountDoneRef.current = onMountDone;
  const unmountingRef = useRef(unmounting);

  // Refactor: update ref setiap render agar animate() bisa baca tanpa
  // memaksa re-mount effect.
  useEffect(() => {
    unmountingRef.current = unmounting;
  }, [unmounting]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth || 1;
    const height = mount.clientHeight || 1;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x100d0a);
    scene.fog = new THREE.Fog(0x100d0a, 11, 24);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.6, 10.8);

    // Geser gunungan ke tengah panel (sedikit ke kiri dari tengah viewport
    // agar tidak menempel form). Offset kamera -0.6 unit ke kanan = gunungan
    // terlihat 0.6 unit ke kiri.
    const gunOffsetX = -0.7;
    camera.position.x = gunOffsetX;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.minDistance = 6;
    controls.maxDistance = 16;
    controls.target.set(0, 0.6, 0);
    controls.maxPolarAngle = Math.PI * 0.83;

    const wood = new THREE.MeshStandardMaterial({ color: 0x3a1c12, roughness: 0.62, metalness: 0.08 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc69a4b, roughness: 0.32, metalness: 0.72 });
    const goldBright = new THREE.MeshStandardMaterial({ color: 0xf0cf82, roughness: 0.25, metalness: 0.68 });

    const artifact = new THREE.Group();
    scene.add(artifact);

    // ===== Geometri gunungan (tidak diubah) =====
    const outline = new THREE.Shape();
    outline.moveTo(0, 3.65);
    outline.bezierCurveTo(-0.18, 3.15, -0.62, 2.82, -0.78, 2.35);
    outline.bezierCurveTo(-1.05, 1.8, -1.72, 1.42, -1.82, 0.65);
    outline.bezierCurveTo(-1.96, -0.25, -1.55, -1.35, -1.28, -1.85);
    outline.lineTo(1.28, -1.85);
    outline.bezierCurveTo(1.55, -1.35, 1.96, -0.25, 1.82, 0.65);
    outline.bezierCurveTo(1.72, 1.42, 1.05, 1.8, 0.78, 2.35);
    outline.bezierCurveTo(0.62, 2.82, 0.18, 3.15, 0, 3.65);

    const bodyGeo = new THREE.ExtrudeGeometry(outline, {
      depth: 0.34, bevelEnabled: true, bevelSegments: 3, steps: 1,
      bevelSize: 0.09, bevelThickness: 0.08, curveSegments: 18,
    });
    bodyGeo.translate(0, 0, -0.17);
    const body = new THREE.Mesh(bodyGeo, wood);
    body.castShadow = true;
    body.receiveShadow = true;
    artifact.add(body);

    const edgePoints = outline.getPoints(100).map((p) => new THREE.Vector3(p.x, p.y, 0.25));
    const edge = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePoints, true), 180, 0.035, 8, true),
      gold,
    );
    artifact.add(edge);

    const innerShape = new THREE.Shape();
    const k = 0.91;
    innerShape.moveTo(0 * k, 3.65 * k);
    innerShape.bezierCurveTo(-0.18*k, 3.15*k, -0.62*k, 2.82*k, -0.78*k, 2.35*k);
    innerShape.bezierCurveTo(-1.05*k, 1.8*k, -1.72*k, 1.42*k, -1.82*k, 0.65*k);
    innerShape.bezierCurveTo(-1.96*k, -0.25*k, -1.55*k, -1.35*k, -1.28*k, -1.85*k);
    innerShape.lineTo(1.28 * k, -1.85 * k);
    innerShape.bezierCurveTo(1.55*k, -1.35*k, 1.96*k, -0.25*k, 1.82*k, 0.65*k);
    innerShape.bezierCurveTo(1.72*k, 1.42*k, 1.05*k, 1.8*k, 0.78*k, 2.35*k);
    innerShape.bezierCurveTo(0.62*k, 2.82*k, 0.18*k, 3.15*k, 0*k, 3.65*k);
    const innerPts = innerShape.getPoints(100).map((p) => new THREE.Vector3(p.x, p.y, 0.205));
    artifact.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts, true), 180, 0.018, 6, true),
        goldBright,
      ),
    );

    function tube(points: number[][], radius: number, material: THREE.Material) {
      const curve = new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(p[0], p[1], p[2] ?? 0.31)),
      );
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, radius, 8, false), material);
      mesh.castShadow = true;
      artifact.add(mesh);
      return mesh;
    }

    tube([[0,-1.45],[0,-0.75],[0,0.0],[0,0.75],[0,1.35],[0,2.25],[0,2.95]], 0.075, gold);
    for (const s of [-1, 1]) {
      tube([[0,1.45],[s*.28,1.65],[s*.58,1.62],[s*.72,1.86],[s*.62,2.06]], 0.045, goldBright);
      tube([[0,0.72],[s*.32,0.94],[s*.72,0.91],[s*1.03,1.18],[s*1.1,1.48]], 0.052, gold);
      tube([[s*.12,-0.05],[s*.42,0.15],[s*.78,0.12],[s*1.13,0.42],[s*1.27,0.72]], 0.045, goldBright);
      tube([[s*.08,-0.72],[s*.42,-0.55],[s*.83,-0.57],[s*1.18,-0.28]], 0.04, gold);
      for (const [x,y,a] of [[.45,1.8,.5],[.82,1.13,.7],[1.05,.48,.6],[.72,-.48,.5]]) {
        const leaf = new THREE.Group();
        const leafShape = new THREE.Shape();
        leafShape.moveTo(0,0);
        leafShape.quadraticCurveTo(.28,.2,.34,.48);
        leafShape.quadraticCurveTo(.05,.42,0,0);
        const leafMesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(leafShape, { depth: .045, bevelEnabled: true, bevelSize: .025, bevelThickness: .02, bevelSegments: 2 }),
          gold,
        );
        leafMesh.position.set(s*x, y, .32);
        leafMesh.rotation.z = s*a;
        leaf.add(leafMesh);
        artifact.add(leaf);
      }
    }

    function rosette(x: number, y: number, scale = 1) {
      const g = new THREE.Group();
      g.position.set(x, y, 0.37);
      g.scale.setScalar(scale);
      artifact.add(g);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 32), goldBright));
      for (let i = 0; i < 8; i++) {
        const petal = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), gold);
        const a = i * Math.PI / 4;
        petal.position.set(Math.cos(a) * .12, Math.sin(a) * .12, 0);
        petal.scale.set(1, 1.5, .55);
        petal.rotation.z = a;
        g.add(petal);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(.055, 16, 12), goldBright);
      center.position.z = .025;
      g.add(center);
    }
    rosette(0, 2.55, .8); rosette(-.92, .1, .78); rosette(.92, .1, .78);
    rosette(-.62, -1.15, .7); rosette(.62, -1.15, .7);

    for (const [r, t] of [[.43, .025], [.31, .018], [.18, .018]]) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 64), goldBright);
      m.position.set(0, -.85, .38);
      artifact.add(m);
    }
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(.13, 1), gold);
    jewel.position.set(0, -.85, .42);
    artifact.add(jewel);

    for (const y of [-1.48,-1.25,-.58,-.34,.42,.64,1.22,1.42,2.0]) {
      const half = y > 1.8 ? .18 : y > 1.1 ? .45 : y > .3 ? .95 : 1.15;
      for (const s of [-1, 1]) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), goldBright);
        dot.position.set(s * half, y, .36);
        artifact.add(dot);
      }
    }

    const crown = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), goldBright);
    crown.position.set(0, 3.55, .3);
    artifact.add(crown);

    // ---- Lighting (tidak disentuh oleh animasi) ----
    scene.add(new THREE.HemisphereLight(0xffdfb0, 0x21140e, 1.25));
    const key = new THREE.SpotLight(0xffd69a, 125, 22, Math.PI / 5, .45, 1.5);
    key.position.set(4, 6, 7);
    key.target.position.set(0, .3, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    scene.add(key, key.target);
    const fill = new THREE.PointLight(0x9b5931, 22, 14);
    fill.position.set(-4, 1, 4);
    scene.add(fill);
    const rim = new THREE.PointLight(0xf0c477, 35, 12);
    rim.position.set(1, 3, -3);
    scene.add(rim);

    // ---- State machine animasi (procedural, bukan keyframe) ----
    // Semua transform dihitung dari `elapsed` per-frame sehingga mulus dan
    // tanpa loncatan antar fase.
    type State = {
      phase: Phase;
      phaseStart: number; // elapsed (s) saat fase dimulai
    };
    let state: State = { phase: "IDLE", phaseStart: 0 };
    let idleOffset = 0; // waktu "virtual" saat LOOPING dimulai (s)

    const MOUNT_DUR = 2.4; // s
    const UNMOUNT_DUR = 2.0; // s

    // Frekuensi organik (1/perioda, rad/s) — beda-beda agar tidak mechanical.
    const F_BREATHE = (2 * Math.PI) / 5.5; // ~5.5s per napas
    const F_FLOAT = (2 * Math.PI) / 8.5; // ~8.5s per float
    const F_SWAY_Y = (2 * Math.PI) / 11.0; // ~11s
    const F_SWAY_Z = (2 * Math.PI) / 14.5; // ~14.5s

    // Amplitudo (dipilih dari range spek: 0.3–0.5% scale, 0.015–0.025 unit,
    // 0.5–1 derajat rotasi).
    const A_BREATHE = 0.004; // 0.4% scale Y
    const A_FLOAT = 0.02; // unit Y
    const A_SWAY_Y = (0.008 * Math.PI) / 180; // 0.46° rad
    const A_SWAY_Z = (0.006 * Math.PI) / 180; // 0.34° rad

    // Transform awal (di bawah, lebih kecil, sedikit miring).
    const INIT_Y = -3.2;
    const INIT_SCALE = 0.72;
    const INIT_TILT_Z = 0.04; // rad ≈ 2.3°
    const INIT_TILT_X = -0.02; // rad

    // Material: buat semua mesh jadi semi-transparan agar opacity bisa
    // di-animasi tanpa mengubah warna base (base opacity=1).
    artifact.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const m = obj.material;
        if (Array.isArray(m)) m.forEach((mm) => { mm.transparent = true; mm.opacity = 1; });
        else { m.transparent = true; m.opacity = 1; }
      }
    });

    const timer = new THREE.Timer();
    timer.connect(document);

    // Helper: set opacity pada material (tangani kasus material array).
    const setOpacity = (mesh: THREE.Mesh, o: number) => {
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach((mm) => (mm.opacity = o));
      else m.opacity = o;
    };
    const setAllOpacity = (o: number) => {
      artifact.traverse((obj) => {
        if (obj instanceof THREE.Mesh) setOpacity(obj, o);
      });
    };

    // Set pose awal di fase IDLE.
    function poseForIdle() {
      artifact.position.y = INIT_Y;
      artifact.scale.setScalar(INIT_SCALE);
      artifact.rotation.set(INIT_TILT_X, 0, INIT_TILT_Z);
      setAllOpacity(0);
    }
    poseForIdle();
    state.phase = "IDLE";
    state.phaseStart = 0;

    // Transition ke MOUNTING.
    function startMount() {
      state.phase = "MOUNTING";
      state.phaseStart = timer.getElapsed();
    }

    // Transition ke LOOPING.
    function startLooping() {
      idleOffset = timer.getElapsed();
      state.phase = "LOOPING";
      state.phaseStart = idleOffset;
    }

    // Transition ke UNMOUNTING.
    function startUnmount() {
      state.phase = "UNMOUNTING";
      state.phaseStart = timer.getElapsed();
    }

    // Tulis transform per fase.
    function applyPose() {
      const elapsed = timer.getElapsed();

      switch (state.phase) {
        case "IDLE":
          // Pose diam di bawah, tersembunyi. Menunggu startMount().
          poseForIdle();
          break;

        case "MOUNTING": {
          const t = Math.min((elapsed - state.phaseStart) / MOUNT_DUR, 1);
          const e = mountEase(t);

          // Interpolasi posisi & skala & rotasi dari INIT ke rest-pose (0, 1, 0).
          const y = INIT_Y + (0 - INIT_Y) * e;
          const sc = INIT_SCALE + (1 - INIT_SCALE) * e;
          const rz = INIT_TILT_Z + (0 - INIT_TILT_Z) * e;
          const rx = INIT_TILT_X + (0 - INIT_TILT_X) * e;
          const ry = 0;

          artifact.position.y = y;
          artifact.scale.setScalar(sc);
          artifact.rotation.set(rx, ry, rz);

          // Fade opacity 0 → 1 di 60% awal.
          const oT = Math.min(t / 0.6, 1);
          const opacity = oT * oT * (3 - 2 * oT); // smoothstep
          setAllOpacity(opacity);

          if (t >= 1) {
            startLooping();
            onMountDoneRef.current?.();
          }
          break;
        }

        case "LOOPING": {
          // Waktu lokal di LOOPING: sejak idleOffset.
          const lt = elapsed - idleOffset;

          // Breathing (skala Y).
          const breathe = 1 + A_BREATHE * Math.sin(F_BREATHE * lt);
          // Floating (posisi Y).
          const floatY = A_FLOAT * Math.sin(F_FLOAT * lt);
          // Organic sway (rotasi Y & Z dengan frekuensi berbeda).
          const swayY = A_SWAY_Y * Math.sin(F_SWAY_Y * lt);
          const swayZ = A_SWAY_Z * Math.sin(F_SWAY_Z * lt + Math.PI / 3);

          artifact.position.y = floatY;
          artifact.scale.setScalar(1);
          artifact.scale.y = breathe; // per-axis: hanya Y yang bernapas
          artifact.rotation.set(0, swayY, swayZ);

          // Opacity tetap 1.
          setAllOpacity(1);

          // Jika unmounting diminta, alihkan ke UNMOUNTING dengan cross-fade
          // dari pose LOOPING saat ini (tanpa loncatan).
          if (unmountingRef.current) {
            startUnmount();
            state.phaseStart = elapsed; // reset agar t=0 = pose LOOPING terakhir
          }
          break;
        }

        case "UNMOUNTING": {
          const t = Math.min((elapsed - state.phaseStart) / UNMOUNT_DUR, 1);
          const e = unmountEase(t);

          // Dari rest-pose (1, 0) turun ke posisi exit (0.88, -2.6, tilt).
          const sc = 1 + (INIT_SCALE - 1) * e;
          const y = 0 + (INIT_Y - 0) * e;
          const rz = 0 + INIT_TILT_Z * e;
          const rx = 0 + INIT_TILT_X * e;

          artifact.position.y = y;
          artifact.scale.setScalar(sc);
          artifact.rotation.set(rx, 0, rz);

          // Fade opacity di 80% akhir.
          const oT = Math.max((t - 0.2) / 0.8, 0);
          const opacity = 1 - (oT * oT * (3 - 2 * oT));
          setAllOpacity(opacity);

          if (t >= 1) {
            // Selesai: kembalikan ke IDLE (pose tersembunyi) dan notifikasi.
            state.phase = "IDLE";
            poseForIdle();
            onUnmountRef.current?.();
          }
          break;
        }
      }
    }

    function animate() {
      timer.update();
      controls.update();
      applyPose();
      renderer.render(scene, camera);
    }
    renderer.setAnimationLoop(animate);

    // Mulainya: start mount setelah frame pertama (IDLE→MOUNTING).
    // Dipanggil sekali.
    startMount();

    renderer.domElement.addEventListener("dblclick", () => {
      camera.position.set(0, 0.6, 10.8);
      controls.target.set(0, 0.6, 0);
      controls.update();
    });

    const onResize = () => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      renderer.setAnimationLoop(null);
      controls.dispose();
      renderer.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div ref={mountRef} className="h-full w-full" role="img" aria-label="Gunungan wayang 3D" />
  );
}


import * as THREE from "three";
import { gsap } from "gsap";

let scene;
let camera;
let renderer;
let objects = [];
let animationId;

export function createScene() {
  const container = document.getElementById("scene-container");

  if (!container) return;

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );

  camera.position.set(0, 0, 12);

  renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  container.appendChild(renderer.domElement);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 2);
  scene.add(ambientLight);

  const purpleLight = new THREE.PointLight(0x895cff, 45);
  purpleLight.position.set(4, 3, 5);
  scene.add(purpleLight);

  const blueLight = new THREE.PointLight(0x258aff, 35);
  blueLight.position.set(-4, -2, 4);
  scene.add(blueLight);

  // Create three objects
  createRock();
  createPaper();
  createScissors();

  // Add floating particles
  createParticles();

  window.addEventListener("resize", handleResize);

  animate();
}

function createRock() {
  const geometry = new THREE.IcosahedronGeometry(1.15, 2);

  const material = new THREE.MeshStandardMaterial({
    color: 0x777c96,
    metalness: 0.7,
    roughness: 0.35,
    flatShading: true
  });

  const rock = new THREE.Mesh(geometry, material);

  rock.position.set(3.1, 0.7, 0);
  rock.rotation.set(0.5, 0.3, 0.2);

  rock.scale.set(0.9, 1.05, 0.85);

  scene.add(rock);
  objects.push(rock);

  gsap.to(rock.position, {
    y: 1.05,
    duration: 2.2,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut"
  });
}

function createPaper() {
  const geometry = new THREE.BoxGeometry(1.65, 2.1, 0.12);

  const material = new THREE.MeshStandardMaterial({
    color: 0xf1eaff,
    metalness: 0.15,
    roughness: 0.3,
    emissive: 0x251344,
    emissiveIntensity: 0.4
  });

  const paper = new THREE.Mesh(geometry, material);

  paper.position.set(1.1, -1.65, 0.4);
  paper.rotation.set(0.2, -0.3, -0.18);

  scene.add(paper);
  objects.push(paper);

  gsap.to(paper.position, {
    y: -1.3,
    duration: 2.5,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut"
  });
}

function createScissors() {
  const group = new THREE.Group();

  const bladeMaterial = new THREE.MeshStandardMaterial({
    color: 0x9e83ff,
    metalness: 0.85,
    roughness: 0.2
  });

  const handleMaterial = new THREE.MeshStandardMaterial({
    color: 0x318bff,
    metalness: 0.7,
    roughness: 0.25
  });

  // Two blades
  const bladeGeometry = new THREE.BoxGeometry(0.22, 1.75, 0.13);

  const blade1 = new THREE.Mesh(bladeGeometry, bladeMaterial);
  blade1.position.set(-0.12, 0.65, 0);
  blade1.rotation.z = -0.3;

  const blade2 = new THREE.Mesh(bladeGeometry, bladeMaterial);
  blade2.position.set(0.12, 0.65, 0);
  blade2.rotation.z = 0.3;

  // Two circular handles
  const ringGeometry = new THREE.TorusGeometry(0.38, 0.09, 12, 32);

  const ring1 = new THREE.Mesh(ringGeometry, handleMaterial);
  ring1.position.set(-0.35, -0.75, 0);
  ring1.rotation.z = -0.3;

  const ring2 = new THREE.Mesh(ringGeometry, handleMaterial);
  ring2.position.set(0.35, -0.75, 0);
  ring2.rotation.z = 0.3;

  group.add(blade1, blade2, ring1, ring2);

  group.position.set(-3.1, 0.3, 0);
  group.rotation.z = -0.25;

  scene.add(group);
  objects.push(group);

  gsap.to(group.position, {
    y: 0.65,
    duration: 2.1,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut"
  });
}

function createParticles() {
  const particleCount = 180;
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 18;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.BufferAttribute(positions, 3)
  );

  const material = new THREE.PointsMaterial({
    color: 0x9c83ff,
    size: 0.035,
    transparent: true,
    opacity: 0.7
  });

  const particles = new THREE.Points(geometry, material);
  scene.add(particles);

  gsap.to(particles.rotation, {
    y: Math.PI * 2,
    duration: 100,
    repeat: -1,
    ease: "none"
  });
}

function handleResize() {
  if (!camera || !renderer) return;

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  animationId = requestAnimationFrame(animate);

  objects.forEach((object, index) => {
    object.rotation.y += index === 1 ? 0.002 : 0.004;
  });

  renderer.render(scene, camera);
}

export function destroyScene() {
  cancelAnimationFrame(animationId);
  window.removeEventListener("resize", handleResize);

  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
  }

  objects = [];
}

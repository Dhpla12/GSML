import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ReferenceFrameConfig, SimulationResult } from "../physics/types";
import { magnitude, sub, type Vec3 } from "../physics/vector";
import { currentFrameDescriptor, transformToFrame } from "../physics/frames";

interface ThreeSceneProps {
  result: SimulationResult;
  frame: ReferenceFrameConfig;
}

const toVector3 = (value: Vec3, scaleFactor: number, center: Vec3): THREE.Vector3 =>
  new THREE.Vector3((value[0] - center[0]) * scaleFactor, (value[1] - center[1]) * scaleFactor, (value[2] - center[2]) * scaleFactor);

export function ThreeScene({ result, frame }: ThreeSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const renderModel = useMemo(() => {
    const center: Vec3 = [0, 0, 0];
    const allPoints = [
      ...result.samples.map((sample) => transformToFrame(result, sample.position, sample.velocity, sample.time, frame).position),
      ...result.bodyTrails.flatMap((trail) =>
        trail.samples.map((sample, index) => transformToFrame(result, sample, [0, 0, 0], trail.times[index] ?? 0, frame).position)
      )
    ];
    const maxDistance = Math.max(1, ...allPoints.map((point) => magnitude(point)));
    const scaleFactor = 180 / maxDistance;
    return { center, scaleFactor, maxDistance };
  }, [frame, result]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x05070a, 1);
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, container.clientWidth / Math.max(container.clientHeight, 1), 0.01, 5_000);
    camera.position.set(0, -260, 145);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(-120, -160, 220);
    scene.add(key);
    const grid = new THREE.GridHelper(380, 32, 0x263241, 0x151b24);
    grid.rotation.x = Math.PI / 2;
    scene.add(grid);

    rendererRef.current = renderer;
    sceneRef.current = scene;
    cameraRef.current = camera;

    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;
      rendererRef.current.setSize(width, height);
      cameraRef.current.aspect = width / Math.max(height, 1);
      cameraRef.current.updateProjectionMatrix();
    };
    window.addEventListener("resize", handleResize);

    let frame = 0;
    let animation = 0;
    const animate = () => {
      animation = requestAnimationFrame(animate);
      frame += 1;
      scene.rotation.z += 0.0007;
      for (const child of scene.children) {
        if (child.userData.spin) child.rotation.y += child.userData.spin as number;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      container.replaceChildren();
      if (frame < 0) console.info(frame);
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const existing = scene.getObjectByName("mission-layer");
    if (existing) scene.remove(existing);
    const group = new THREE.Group();
    group.name = "mission-layer";

    for (const trail of result.bodyTrails) {
      const body = result.scenario.bodies.find((candidate) => candidate.id === trail.id);
      const latest = trail.samples.at(-1) ?? body?.position;
      if (!latest || !body) continue;
      const visualRadius = Math.max(1.2, Math.min(16, Math.log10(body.radius) * 2.2));
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(visualRadius, 32, 16),
        new THREE.MeshStandardMaterial({ color: body.color, roughness: 0.72, metalness: 0.05 })
      );
      const time = trail.times.at(-1) ?? 0;
      const framedLatest = transformToFrame(result, latest, [0, 0, 0], time, frame).position;
      mesh.position.copy(toVector3(framedLatest, renderModel.scaleFactor, renderModel.center));
      mesh.userData.spin = body.kind === "star" ? 0.001 : 0.004;
      group.add(mesh);

      if (trail.samples.length > 1) {
        const points = trail.samples.map((sample, index) =>
          toVector3(transformToFrame(result, sample, [0, 0, 0], trail.times[index] ?? 0, frame).position, renderModel.scaleFactor, renderModel.center)
        );
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(points),
          new THREE.LineBasicMaterial({ color: body.color, transparent: true, opacity: 0.32 })
        );
        group.add(line);
      }
    }

    const spacecraftPoints = result.samples.map((sample) =>
      toVector3(transformToFrame(result, sample.position, sample.velocity, sample.time, frame).position, renderModel.scaleFactor, renderModel.center)
    );
    const trajectory = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(spacecraftPoints),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    );
    group.add(trajectory);

    const current = result.samples.at(-1);
    if (current) {
      const craft = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0xf8fbff, emissive: 0x15293a, roughness: 0.38 })
      );
      const currentFrame = transformToFrame(result, current.position, current.velocity, current.time, frame);
      craft.position.copy(toVector3(currentFrame.position, renderModel.scaleFactor, renderModel.center));
      const direction = new THREE.Vector3(currentFrame.velocity[0], currentFrame.velocity[1], currentFrame.velocity[2]).normalize();
      craft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
      group.add(craft);

      const velocityArrow = new THREE.ArrowHelper(direction, craft.position, 24, 0x4ea3ff, 5, 2.4);
      group.add(velocityArrow);
      const accelerationDirection = new THREE.Vector3(current.acceleration[0], current.acceleration[1], current.acceleration[2]).normalize();
      if (accelerationDirection.lengthSq() > 0) {
        group.add(new THREE.ArrowHelper(accelerationDirection, craft.position, 18, 0xffc857, 4, 2));
      }
    }

    for (const burn of result.scenario.spacecraft.burns) {
      const sample = result.samples.find((candidate) => candidate.time >= burn.startTime);
      if (!sample) continue;
      const marker = new THREE.Mesh(
        new THREE.TorusGeometry(4.5, 0.8, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xff6b6b })
      );
      const burnFrame = transformToFrame(result, sample.position, sample.velocity, sample.time, frame);
      marker.position.copy(toVector3(burnFrame.position, renderModel.scaleFactor, renderModel.center));
      group.add(marker);
    }

    scene.add(group);
  }, [frame, renderModel.center, renderModel.scaleFactor, result]);

  const descriptor = currentFrameDescriptor(result, frame);
  return (
    <div className="scene-shell">
      <div className="scene-toolbar">
        <span>{result.scenario.name}</span>
        <span>{descriptor.label}</span>
        <strong>{(renderModel.maxDistance / 1_000_000).toFixed(1)} Mm span</strong>
      </div>
      <div ref={containerRef} className="three-scene" data-testid="three-scene" />
    </div>
  );
}

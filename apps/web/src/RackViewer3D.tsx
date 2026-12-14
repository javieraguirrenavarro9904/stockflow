import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

type RackLocation = {
  id: string;
  code: string;
  display_name: string | null;
  level_number: number;
  slot_position: number;
  depth_position: number;
  width_units: number;
  depth_units: number;
  quantity: string | number;
  in_use: boolean;
  products: { productId: string; sku: string; name: string; quantity: string | number; lot: string | null }[];
};

type Rack = {
  name: string;
  code: string;
  map_width: string | number;
  map_height: string | number;
  level_count: number;
  bins_per_level: number;
  depth_slots: number;
  level_heights: (string | number)[];
  is_floor_storage?: boolean;
};

type Props = {
  rack: Rack;
  locations: RackLocation[];
  selectedId: string | null;
  onSelectProduct: (products: RackLocation['products'], location: RackLocation) => void;
  productId?: string;
  selectableLocationIds?: string[];
  showAllLocations?: boolean;
  showLocationLabels?: boolean;
};

const number = (value: string | number) => Number(value) || 0;

function BinLabel({ text, position, width, height, inUse }: {
  text: string; position: [number, number, number]; width: number; height: number; inUse: boolean
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No se pudo crear la etiqueta de la caja');
    context.fillStyle = inUse ? '#fff1d2' : '#fffdf2';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = inUse ? '#e6c58e' : '#d8c99a';
    context.lineWidth = 6;
    context.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
    context.fillStyle = inUse ? '#79551f' : '#25362c';
    context.font = 'bold 34px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 36);
    const labelTexture = new THREE.CanvasTexture(canvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    return labelTexture;
  }, [inUse, text]);
  useEffect(() => () => texture.dispose(), [texture]);

  return <mesh position={position} renderOrder={1}>
    <planeGeometry args={[width, height]} />
    <meshBasicMaterial map={texture} toneMapped={false} />
  </mesh>;
}

function ResizeCamera() {
  const { camera, size } = useThree();

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || !size.height) return;
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}

function RackScene({ rack, locations, selectedId, onSelectProduct, productId, selectableLocationIds, showAllLocations, showLocationLabels = false }: Props) {
  const isFloorStorage = rack.is_floor_storage ?? false;
  const width = Math.max(1.6, number(rack.map_width) / 100);
  const depth = Math.max(1, number(rack.map_height) / 100);
  const uprightWidth = Math.min(0.12, Math.max(0.05, width * 0.025));
  const uprightDepth = Math.min(0.12, Math.max(0.05, depth * 0.1));
  const beamHeight = Math.min(0.08, Math.max(0.04, width * 0.01));
  const selectableIds = useMemo(() => new Set(selectableLocationIds ?? locations.map((location) => location.id)), [locations, selectableLocationIds]);
  const levelPositions = useMemo(() => {
    let height = 0.12;
    return Array.from({ length: rack.level_count }, (_, index) => {
      height += Math.max(1, number(rack.level_heights[index] ?? 240)) / 100;
      return height;
    });
  }, [rack.level_count, rack.level_heights]);
  const finalLevelSpacing = Math.max(0.01, number(rack.level_heights.at(-1) ?? 240) / 100);
  const finalBoxHeight = Math.min(0.62, Math.max(0.12, finalLevelSpacing * 0.65));
  const floorGap = Math.max(0.1, (levelPositions[0] ?? 0.42) - beamHeight / 2 - 0.04);
  const floorBoxHeight = Math.min(0.55, floorGap * 0.75);
  const rackHeight = isFloorStorage ? floorBoxHeight + 0.15 : (levelPositions.at(-1) ?? 0.12) + finalBoxHeight + 0.1;
  const gridSize = Math.max(12, Math.ceil(Math.max(width, depth) * 1.5 / 2) * 2);
  const gridDivisions = Math.max(24, Math.round(gridSize * 2));
  const usableWidth = width - uprightWidth * 2;
  const slotPitch = usableWidth / Math.max(1, rack.bins_per_level);
  const boxGap = Math.min(0.06, slotPitch * 0.15);
  const depthSlots = Math.max(1, rack.depth_slots || 1);
  const usableDepth = depth * 0.72;
  const depthPitch = usableDepth / depthSlots;
  const depthGap = Math.min(0.06, depthPitch * 0.1);

  return (
    <>
      <color attach="background" args={['#f5f8f6']} />
      <ambientLight intensity={1.6} />
      <directionalLight position={[5, 8, 6]} intensity={2.2} />
      <directionalLight position={[-5, 4, -4]} intensity={1} />
      <gridHelper args={[gridSize, gridDivisions, '#cdd8d0', '#e4eae6']} position={[0, 0.01, 0]} />

      {!isFloorStorage && [-1, 1].flatMap((xSide) => [-1, 1].map((zSide) => (
        <mesh key={`upright-${xSide}-${zSide}`} position={[xSide * (width / 2 - uprightWidth / 2), rackHeight / 2, zSide * (depth / 2 - uprightDepth / 2)]} castShadow>
          <boxGeometry args={[uprightWidth, rackHeight, uprightDepth]} />
          <meshStandardMaterial color="#1769aa" metalness={0.72} roughness={0.3} />
        </mesh>
      )))}

      {!isFloorStorage && levelPositions.map((y, index) => (
        <group key={`level-${index}`} position={[0, y, 0]}>
          {[-1, 1].map((zSide) => (
            <mesh key={zSide} position={[0, 0, zSide * (depth / 2 - uprightDepth / 2)]} castShadow>
              <boxGeometry args={[width - uprightWidth, beamHeight, uprightDepth]} />
              <meshStandardMaterial color="#f28a24" metalness={0.55} roughness={0.38} />
            </mesh>
          ))}
          <mesh position={[0, -beamHeight / 2, 0]} receiveShadow>
            <boxGeometry args={[width - uprightWidth, 0.035, depth - uprightDepth]} />
            <meshStandardMaterial color="#aeb8b2" metalness={0.55} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {locations.filter((location) => showAllLocations || number(location.quantity) > 0 || location.in_use).map((location, index) => {
        const isFloor = location.level_number === 0;
        const levelIndex = Math.max(0, Math.min(rack.level_count - 1, location.level_number - 1));
        const levelY = levelPositions[levelIndex] ?? 1;
        const x = -width / 2 + uprightWidth + slotPitch * (location.slot_position - 1 + location.width_units / 2);
        const depthIndex = Math.max(0, Math.min(depthSlots - 1, location.depth_position - 1));
        const depthUnits = Math.max(1, Math.min(depthSlots - depthIndex, location.depth_units || 1));
        const z = usableDepth / 2 - depthPitch * (depthIndex + depthUnits / 2);
        const boxDepth = Math.max(0.05, depthPitch * depthUnits - depthGap);
        const slotWidth = slotPitch * location.width_units - boxGap;
        const levelSpacing = Math.max(0.01, number(rack.level_heights[levelIndex] ?? 240) / 100);
        const boxHeight = isFloor ? floorBoxHeight : Math.min(0.62, Math.max(0.12, levelSpacing * 0.65));
        const boxY = isFloor ? boxHeight / 2 + 0.02 : levelY + boxHeight / 2 + beamHeight / 2;
        const isSelected = location.id === selectedId;
        const hasProduct = productId
          ? location.products.some((product) => product.productId === productId && number(product.quantity) > 0)
          : true;
        const isSelectable = selectableIds.has(location.id);
        const isHighlighted = Boolean(productId && hasProduct && isSelectable);
        const isEmptyDestination = showAllLocations && number(location.quantity) <= 0 && !location.in_use && isSelectable;
        return (
          <group key={location.id}>
            <mesh
              position={[x, boxY, z]}
              castShadow
              onClick={isSelectable ? (event) => {
                event.stopPropagation();
                onSelectProduct(location.products, location);
              } : undefined}
            >
              <boxGeometry args={[Math.max(0.03, slotWidth), boxHeight, boxDepth]} />
              <meshStandardMaterial
                color={isSelected ? '#f4a340' : isHighlighted ? (index % 2 ? '#51a879' : '#78c495') : location.in_use ? '#b88440' : isEmptyDestination ? '#77a9bd' : productId ? '#aeb8b2' : index % 2 ? '#c78d54' : '#d6a56c'}
                roughness={0.68}
                emissive={isSelected ? '#a84c08' : isHighlighted ? '#164d2c' : '#000000'}
                emissiveIntensity={isSelected ? 0.25 : isHighlighted ? 0.12 : 0}
              />
            </mesh>
            {showLocationLabels && <BinLabel
              text={`${location.in_use ? 'EN USO · ' : ''}${location.display_name || location.code}`}
              position={[x, boxY, z + boxDepth / 2 + 0.002]}
              width={Math.max(0.06, slotWidth * 0.82)}
              height={Math.max(0.035, Math.min(boxHeight * 0.28, slotWidth * 0.38))}
              inUse={location.in_use}
            />}
          </group>
        );
      })}

      <OrbitControls makeDefault enableDamping minDistance={2} maxDistance={100} target={[0, rackHeight / 2, 0]} />
    </>
  );
}

export default function RackViewer3D(props: Props) {
  const camera = useMemo(() => {
    const levelHeights = props.rack.level_heights.map((level) => number(level) / 100);
    const finalLevelSpacing = Math.max(0.01, levelHeights.at(-1) ?? 2.4);
    const height = 0.22 + levelHeights.reduce((sum, level) => sum + level, 0) +
      Math.min(0.62, Math.max(0.12, finalLevelSpacing * 0.65));
    const width = Math.max(1.6, number(props.rack.map_width) / 100);
    const depth = Math.max(1, number(props.rack.map_height) / 100);
    const distance = Math.max(height, width, depth) * 1.65;
    const result = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
    result.position.set(distance * 0.55, height / 2 + distance * 0.35, distance * 0.8);
    return result;
  }, [props.rack.level_heights, props.rack.map_height, props.rack.map_width]);

  return (
    <div className="rack-webgl-canvas" role="application" aria-label={`Visor 3D ${props.rack.is_floor_storage ? 'de la ubicación de suelo' : 'de la estantería'} ${props.rack.name}`}>
      <Canvas key={props.rack.code} camera={camera} shadows>
        <ResizeCamera />
        <RackScene {...props} />
      </Canvas>
      <span className="rack-webgl-hint">Arrastra para rotar · rueda para zoom · clic en una caja para seleccionarla</span>
    </div>
  );
}

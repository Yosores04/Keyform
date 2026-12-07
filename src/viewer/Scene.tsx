import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { ACESFilmicToneMapping, DirectionalLight, Mesh, OrthographicCamera, SRGBColorSpace } from 'three'
import { disposeModel } from './dispose'
import { makeKeyboardModel } from './keyboardModel'
import { createRuntime } from './runtime'

type Props = { reduced: boolean; host: RefObject<HTMLDivElement | null>; ready: () => void; lost: () => void }

function Studio({ reduced, host, ready, lost }: Props) {
  const { camera, gl, invalidate, scene, size } = useThree()
  const keys = useMemo(makeKeyboardModel, [])
  const light = useRef<DirectionalLight>(null)
  const floor = useRef<Mesh>(null)
  const runtime = useRef<ReturnType<typeof createRuntime> | null>(null)

  useEffect(() => {
    if (!(camera instanceof OrthographicCamera) || !light.current || !floor.current) return
    const controller = createRuntime({ camera, render: gl, scene, light: light.current, floor: floor.current,
      keys, stage: host.current, invalidate, ready, lost })
    runtime.current = controller
    return () => { controller.dispose(); runtime.current = null }
  }, [camera, gl, host, invalidate, keys, lost, ready, scene])

  useEffect(() => () => disposeModel(keys.model), [keys])
  useEffect(() => { runtime.current?.wake() }, [reduced, size.width, size.height])
  useFrame(() => runtime.current?.frame(performance.now(), size.width, size.height, reduced))

  return <>
    <hemisphereLight args={['#fff0f0', '#a69d9d', 1.08]} />
    <directionalLight ref={light} position={[-150, 265, 150]} color="#fff5f2" intensity={2.05} castShadow
      shadow-camera-near={1} shadow-camera-far={650} shadow-bias={-0.00019} />
    <directionalLight position={[115, 105, -180]} color="#eff8ff" intensity={1.08} />
    <Environment frames={1} resolution={96} environmentIntensity={0.62}>
      <Lightformer form="rect" intensity={3.6} position={[-6, 7, 5]} scale={[11, 6, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.85} position={[5, 4, -5]} scale={[7, 4, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={0.68} position={[0, 0.5, 7]} scale={[10, 4, 1]} target={[0, 0, 0]} />
    </Environment>
    <mesh ref={floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.91, 0]} receiveShadow>
      <planeGeometry args={[1600, 1600]} />
      <shadowMaterial color="#452c39" opacity={0.18} />
    </mesh>
    <primitive object={keys.model} />
  </>
}

export default function Scene(props: Props) {
  return <Canvas orthographic shadows="percentage" dpr={1} frameloop="demand"
    gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', outputColorSpace: SRGBColorSpace, toneMapping: ACESFilmicToneMapping }}
    camera={{ near: 0.1, far: 1450, position: [218, 318, 426] }}>
    <Studio {...props} />
  </Canvas>
}


import { Suspense, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  OrbitControls,
  Environment,
  useGLTF,
  Center,
  Bounds
} from '@react-three/drei'

import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'

const MODELOS = {
  uno: 'models/uno_mille_smart_2001_-_rigged_model.glb',
  saveiro: 'models/2022_volkswagen_saveiro_1.6_robust.glb'
}

function identificarEixo(geometria) {
  geometria.computeBoundingBox()
  const d = geometria.boundingBox.getSize(new THREE.Vector3())

  if (d.x <= d.y && d.x <= d.z) return 'x'
  if (d.y <= d.x && d.y <= d.z) return 'y'
  return 'z'
}

function aumentarAro(obj, tamanhoAro) {
  if (tamanhoAro === 1) return

  obj.geometry = obj.geometry.clone()

  const g = obj.geometry
  const p = g.attributes.position
  const eixo = identificarEixo(g)

  g.computeBoundingBox()
  const centro = g.boundingBox.getCenter(new THREE.Vector3())

  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    let y = p.getY(i)
    let z = p.getZ(i)

    if (eixo !== 'x') x = centro.x + (x - centro.x) * tamanhoAro
    if (eixo !== 'y') y = centro.y + (y - centro.y) * tamanhoAro
    if (eixo !== 'z') z = centro.z + (z - centro.z) * tamanhoAro

    p.setXYZ(i, x, y, z)
  }

  p.needsUpdate = true
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
}

function afinarPneu(obj, tamanhoAro, perfilPneu) {
  if (tamanhoAro === 1 && perfilPneu === 1) return

  obj.geometry = obj.geometry.clone()

  const g = obj.geometry
  const p = g.attributes.position
  const eixo = identificarEixo(g)

  g.computeBoundingBox()
  const centro = g.boundingBox.getCenter(new THREE.Vector3())

  function raio(x, y, z) {
    if (eixo === 'x') {
      return Math.hypot(y - centro.y, z - centro.z)
    }

    if (eixo === 'y') {
      return Math.hypot(x - centro.x, z - centro.z)
    }

    return Math.hypot(x - centro.x, y - centro.y)
  }

  let minimo = Infinity
  let maximo = 0

  for (let i = 0; i < p.count; i++) {
    const r = raio(p.getX(i), p.getY(i), p.getZ(i))
    minimo = Math.min(minimo, r)
    maximo = Math.max(maximo, r)
  }

  const intervalo = maximo - minimo
  if (intervalo <= 0) return

  const raioInterno = minimo * tamanhoAro
  const raioExterno = maximo + (perfilPneu - 1) * intervalo

  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    let y = p.getY(i)
    let z = p.getZ(i)

    const r = raio(x, y, z)
    const proporcao = (r - minimo) / intervalo
    const novoRaio =
      raioInterno + proporcao * (raioExterno - raioInterno)

    const escala = r === 0 ? 1 : novoRaio / r

    if (eixo !== 'x') x = centro.x + (x - centro.x) * escala
    if (eixo !== 'y') y = centro.y + (y - centro.y) * escala
    if (eixo !== 'z') z = centro.z + (z - centro.z) * escala

    p.setXYZ(i, x, y, z)
  }

  p.needsUpdate = true
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
}

function rebaixarCarroceria(modelo, rebaixamento) {
  if (rebaixamento <= 0) return

  modelo.updateMatrixWorld(true)

  modelo.traverse(obj => {
    if (!obj.isMesh || !obj.parent) return

    const nome = obj.name.toUpperCase()

    const ehEstepe =
      nome.includes('ESTEPE') ||
      nome.includes('PNEU004') ||
      nome.includes('SPARE')

    const ehRoda =
      !ehEstepe &&
      (
        nome.includes('RODA') ||
        nome.includes('PNEU') ||
        nome.includes('WHEEL') ||
        nome.includes('TIRE')
      )

    if (ehRoda) return

    const deslocamento = new THREE.Vector3(0, -rebaixamento, 0)
    const inversa = obj.parent.matrixWorld.clone().invert()

    const origem = new THREE.Vector3(0, 0, 0).applyMatrix4(inversa)
    const destino = deslocamento.clone().applyMatrix4(inversa)

    obj.position.add(destino.sub(origem))
  })

  modelo.updateMatrixWorld(true)
}

function ehMaterialDePintura(nome) {
  const n = nome.toUpperCase()

  return (
    n.includes('LATARIA') ||
    n.includes('CARROCERIA') ||
    n.includes('BODY') ||
    n.includes('PAINT') ||
    n.includes('PINTURA') ||
    n.includes('EXTERIOR')
  )
}

function Veiculo({
  modeloId,
  color,
  acabamento,
  tamanhoAro,
  perfilPneu,
  rebaixamento
}) {
  const caminho = `${import.meta.env.BASE_URL}${MODELOS[modeloId]}`
  const { scene } = useGLTF(caminho)

  const carro = useMemo(() => {
    const modelo = clone(scene)

    modelo.traverse(obj => {
      if (!obj.isMesh) return

      if (obj.material) {
        const materiais = Array.isArray(obj.material)
          ? obj.material
          : [obj.material]

        const novos = materiais.map(material => {
          const novo = material.clone()

          if (ehMaterialDePintura(novo.name)) {
            novo.color.set(color)

            if (acabamento === 'fosco') {
              novo.roughness = 0.9
              novo.metalness = 0
            } else if (acabamento === 'metalico') {
              novo.roughness = 0.22
              novo.metalness = 0.75
            } else {
              novo.roughness = 0.3
              novo.metalness = 0.15
            }

            novo.needsUpdate = true
          }

          return novo
        })

        obj.material = Array.isArray(obj.material) ? novos : novos[0]
      }

      const nome = obj.name.toUpperCase()

      const ehAro =
        (
          nome.includes('RODA') ||
          nome.includes('RIM') ||
          nome.includes('CALOTA')
        ) &&
        !nome.includes('PARAFUSO') &&
        !nome.includes('BOLT')

      const ehPneu =
        (
          nome.includes('PNEU') ||
          nome.includes('TIRE')
        ) &&
        !nome.includes('ESTEPE') &&
        !nome.includes('SPARE')

      if (ehAro) aumentarAro(obj, tamanhoAro)
      if (ehPneu) afinarPneu(obj, tamanhoAro, perfilPneu)
    })

    rebaixarCarroceria(modelo, rebaixamento)

    return modelo
  }, [
    scene,
    color,
    acabamento,
    tamanhoAro,
    perfilPneu,
    rebaixamento
  ])

  return (
    <Center>
      <primitive object={carro} />
    </Center>
  )
}

export default function Car3D({
  modeloId = 'uno',
  color = '#d71920',
  acabamento = 'brilhante',
  tamanhoAro = 1,
  perfilPneu = 1,
  rebaixamento = 0
}) {
  return (
    <Canvas camera={{ position: [5, 3, 6], fov: 40 }} shadows>
      <color attach="background" args={['#171c23']} />

      <ambientLight intensity={1.5} />

      <directionalLight
        position={[5, 8, 5]}
        intensity={2}
        castShadow
      />

      <Environment preset="city" />

      <Suspense fallback={null}>
        <Bounds fit clip observe margin={1.3}>
          <Veiculo
            modeloId={modeloId}
            color={color}
            acabamento={acabamento}
            tamanhoAro={tamanhoAro}
            perfilPneu={perfilPneu}
            rebaixamento={rebaixamento}
          />
        </Bounds>
      </Suspense>

      <OrbitControls
        makeDefault
        enablePan={false}
        maxPolarAngle={Math.PI / 2}
      />
    </Canvas>
  )
}

useGLTF.preload(
  `${import.meta.env.BASE_URL}${MODELOS.uno}`
)
useGLTF.preload(
  `${import.meta.env.BASE_URL}${MODELOS.saveiro}`
)

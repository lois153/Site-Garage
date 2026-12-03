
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

function identificarEixo(geometria) {
  geometria.computeBoundingBox()

  const dimensoes = geometria.boundingBox.getSize(
    new THREE.Vector3()
  )

  if (dimensoes.x <= dimensoes.y && dimensoes.x <= dimensoes.z) {
    return 'x'
  }

  if (dimensoes.y <= dimensoes.x && dimensoes.y <= dimensoes.z) {
    return 'y'
  }

  return 'z'
}

function aumentarAro(obj, tamanhoAro) {
  obj.geometry = obj.geometry.clone()

  const geometria = obj.geometry
  const posicoes = geometria.attributes.position
  const eixo = identificarEixo(geometria)

  geometria.computeBoundingBox()

  const centro = geometria.boundingBox.getCenter(
    new THREE.Vector3()
  )

  for (let i = 0; i < posicoes.count; i++) {
    let x = posicoes.getX(i)
    let y = posicoes.getY(i)
    let z = posicoes.getZ(i)

    if (eixo !== 'x') {
      x = centro.x + (x - centro.x) * tamanhoAro
    }

    if (eixo !== 'y') {
      y = centro.y + (y - centro.y) * tamanhoAro
    }

    if (eixo !== 'z') {
      z = centro.z + (z - centro.z) * tamanhoAro
    }

    posicoes.setXYZ(i, x, y, z)
  }

  posicoes.needsUpdate = true
  geometria.computeVertexNormals()
  geometria.computeBoundingBox()
  geometria.computeBoundingSphere()
}

function afinarPneu(obj, tamanhoAro, perfilPneu) {
  obj.geometry = obj.geometry.clone()

  const geometria = obj.geometry
  const posicoes = geometria.attributes.position
  const eixo = identificarEixo(geometria)

  geometria.computeBoundingBox()

  const centro = geometria.boundingBox.getCenter(
    new THREE.Vector3()
  )

  function calcularRaio(x, y, z) {
    if (eixo === 'x') {
      return Math.sqrt(
        (y - centro.y) ** 2 +
        (z - centro.z) ** 2
      )
    }

    if (eixo === 'y') {
      return Math.sqrt(
        (x - centro.x) ** 2 +
        (z - centro.z) ** 2
      )
    }

    return Math.sqrt(
      (x - centro.x) ** 2 +
      (y - centro.y) ** 2
    )
  }

  let raioMinimo = Infinity
  let raioMaximo = 0

  for (let i = 0; i < posicoes.count; i++) {
    const raio = calcularRaio(
      posicoes.getX(i),
      posicoes.getY(i),
      posicoes.getZ(i)
    )

    raioMinimo = Math.min(raioMinimo, raio)
    raioMaximo = Math.max(raioMaximo, raio)
  }

  const raioInterno = raioMinimo * tamanhoAro
  const raioExterno = raioMaximo +
    (perfilPneu - 1) * (raioMaximo - raioMinimo)

  const intervalo = raioMaximo - raioMinimo

  if (intervalo <= 0) return

  for (let i = 0; i < posicoes.count; i++) {
    let x = posicoes.getX(i)
    let y = posicoes.getY(i)
    let z = posicoes.getZ(i)

    const raio = calcularRaio(x, y, z)
    const proporcao = (raio - raioMinimo) / intervalo
    const novoRaio =
      raioInterno + proporcao * (raioExterno - raioInterno)

    const escala = raio === 0 ? 1 : novoRaio / raio

    if (eixo !== 'x') {
      x = centro.x + (x - centro.x) * escala
    }

    if (eixo !== 'y') {
      y = centro.y + (y - centro.y) * escala
    }

    if (eixo !== 'z') {
      z = centro.z + (z - centro.z) * escala
    }

    posicoes.setXYZ(i, x, y, z)
  }

  posicoes.needsUpdate = true
  geometria.computeVertexNormals()
  geometria.computeBoundingBox()
  geometria.computeBoundingSphere()
}

// Abaixa a carroceria sem mover as rodas.

function rebaixarCarroceria(modelo, rebaixamento) {
  if (rebaixamento <= 0) return

  modelo.updateMatrixWorld(true)

  modelo.traverse((obj) => {
    if (!obj.isMesh || !obj.parent) return

    const nome = obj.name.toUpperCase()

    // O estepe acompanha a carroceria.
    const ehEstepe =
      nome.includes('ESTEPE') ||
      nome.includes('PNEU004')

    // Somente as quatro rodas que ficam no chão permanecem paradas.
    const ehRodaNoChao =
      !ehEstepe &&
      (
        nome.includes('RODA') ||
        nome.includes('PNEU')
      )

    if (ehRodaNoChao) return

    const deslocamento = new THREE.Vector3(
      0,
      -rebaixamento,
      0
    )

    const inversa = obj.parent.matrixWorld.clone().invert()

    const origem = new THREE.Vector3(0, 0, 0)
      .applyMatrix4(inversa)

    const destino = deslocamento.clone()
      .applyMatrix4(inversa)

    obj.position.add(destino.sub(origem))
  })

  modelo.updateMatrixWorld(true)
}


function Uno({
  color,
  acabamento,
  tamanhoAro,
  perfilPneu,
  rebaixamento
}) {
  const { scene } = useGLTF(
      `${import.meta.env.BASE_URL}models/uno_mille_smart_2001_-_rigged_model.glb`
  )

  const carro = useMemo(() => {
    const modelo = clone(scene)

    modelo.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return

      const materiais = Array.isArray(obj.material)
        ? obj.material
        : [obj.material]

      const novosMateriais = materiais.map((material) => {
        const novo = material.clone()

        if (novo.name.trim().toUpperCase() === 'LATARIA') {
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

      obj.material = Array.isArray(obj.material)
        ? novosMateriais
        : novosMateriais[0]

      const nome = obj.name.toUpperCase()

      const ehAro =
        nome.includes('RODA_') &&
        nome.includes('CALOTAS') &&
        !nome.includes('ESTEPE')

      const ehPneu =
        nome.includes('PNEU') &&
        !nome.includes('PNEU004')

      if (ehAro) {
        aumentarAro(obj, tamanhoAro)
      }

      if (ehPneu) {
        afinarPneu(obj, tamanhoAro, perfilPneu)
      }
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
          <Uno
            color={color}
            acabamento={acabamento}
            tamanhoAro={tamanhoAro}
            perfilPneu={perfilPneu}
            rebaixamento={rebaixamento}
          />

          <OrbitControls
            makeDefault
            enablePan={false}
            maxPolarAngle={Math.PI / 2}
          />
        </Bounds>
      </Suspense>
    </Canvas>
  )
}

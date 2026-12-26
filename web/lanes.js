// Nearby traffic has kinematic colliders. Beyond the range only the lane simulation runs.
export function solidTraffic(traffic, physics, { radius = 65 } = {}) {
  const live = new Map(),
    { R, world } = physics
  function release(i) {
    const { body, collider } = live.get(i)
    physics.forget(collider)
    world.removeRigidBody(body)
    live.delete(i)
  }
  return {
    step(eye) {
      traffic.cars.forEach((c, i) => {
        const d = (eye.x - c.x) ** 2 + (eye.z - c.z) ** 2
        if (d > radius ** 2) {
          if (live.has(i) && d > (radius + 6) ** 2) release(i)
          return
        }
        const p = { x: c.x, y: c.y + 0.7, z: c.z },
          q = { x: 0, y: Math.sin(c.angle / 2), z: 0, w: Math.cos(c.angle / 2) }
        if (!live.has(i)) {
          const body = world.createRigidBody(
            R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z).setRotation(q)
          )
          const collider = physics.describe(world.createCollider(R.ColliderDesc.cuboid(0.89, 0.64, 2.1), body), {
            surface: 'Metal',
          })
          live.set(i, { body, collider })
        } else {
          const { body } = live.get(i)
          body.setNextKinematicTranslation(p)
          body.setNextKinematicRotation(q)
        }
      })
    },
    dispose() {
      for (const i of live.keys()) release(i)
    },
  }
}

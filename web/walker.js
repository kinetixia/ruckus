// A person from kimpact as the player. The town works with an Object3D that stands at the feet, and this keeps the two together.
// kimpact moves the body. The town only hides it in a car, takes it along, and puts it somewhere else.
export function walker(THREE, body, physics) {
  const o = new THREE.Object3D(), put = ({ x, y, z }) => { body.walker.setTranslation({ x, y: y + body.height / 2 + 0.02, z }, true); body.walker.setLinvel({ x: 0, y: 0, z: 0 }, true); body.last = body.next = body.shown = null }
  return Object.assign(o, {
    body,
    /** Where the person is now, also while they lie on the ground. */
    read() {
      if (body.seat) return
      const p = body.down ? body.down.parts.LowerTorso.body.translation() : physics.where?.(body).position ?? body.walker.translation()
      o.position.set(p.x, body.down ? p.y : p.y - body.height / 2, p.z); o.rotation.y = body.angle
    },
    /** After the town changed `position`. In a car the switched-off body comes along, so that `play.follow` and the range of the physics stay right. */
    write() { if (body.down) physics.rise(body); put(o.position) },
    sit(car) {
      if (!car === !body.seat) return
      if (body.down) physics.rise(body)
      body.seat = car ?? null; body.away = !!car; body.walker.setEnabled(!car); body.want = { x: 0, y: 0, z: 0 }; if (body.view) body.view.group.visible = !car
    },
    fly(v) { body.walker.setLinvel(v, true); if (Math.hypot(v.x, v.z) > 4) physics.fall(body, { velocity: v }) }
  })
}

// Direct presence between two players. No third-party signalling service or ICE server.
export function pair() {
  let connection,
    channel,
    last = 0,
    remote = null,
    localChannel = null,
    transport = null
  function receive(data, source) {
    if (typeof data !== 'string' || data.length > 180) return
    try {
      const values = JSON.parse(data)
      if (
        !Array.isArray(values) ||
        values.length !== 5 ||
        !values.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6)
      )
        return
      const [x, z, angle, speed, phase] = values
      remote = { x, z, angle, speed, phase }
      last = performance.now()
      transport = source
    } catch {}
  }
  function bind(c) {
    channel = c
    c.onmessage = ({ data }) => receive(data, 'webrtc')
  }
  function connect() {
    if (!connection) {
      connection = new RTCPeerConnection({ iceServers: [] })
      connection.ondatachannel = (e) => bind(e.channel)
    }
    return connection
  }
  function sameBrowser(id) {
    if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) throw Error('Invalid local room')
    localChannel?.close()
    localChannel = new BroadcastChannel('ruckus-' + id)
    localChannel.onmessage = ({ data }) => receive(data, 'tabs')
  }
  async function local(desc) {
    await connection.setLocalDescription(desc)
    if (connection.iceGatheringState !== 'complete')
      await new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer)
          connection.onicegatheringstatechange = null
          resolve()
        }
        const timer = setTimeout(done, 4000)
        connection.onicegatheringstatechange = () => {
          if (connection.iceGatheringState === 'complete') done()
        }
      })
    return JSON.stringify(connection.localDescription)
  }
  return {
    tabs() {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
      sameBrowser(id)
      return JSON.stringify({ type: 'tabs', id })
    },
    async offer() {
      bind(connect().createDataChannel('street', { ordered: false, maxRetransmits: 0 }))
      return local(await connection.createOffer())
    },
    async accept(text) {
      const d = JSON.parse(text)
      if (d.type === 'tabs') {
        sameBrowser(d.id)
        return ''
      }
      if (!['offer', 'answer'].includes(d.type) || typeof d.sdp !== 'string' || d.sdp.length > 20000)
        throw Error('Invalid invitation')
      await connect().setRemoteDescription({ type: d.type, sdp: d.sdp })
      return d.type === 'offer' ? local(await connection.createAnswer()) : ''
    },
    send(p) {
      const data = JSON.stringify([p.x, p.z, p.a, p.speed, p.phase])
      if (localChannel) localChannel.postMessage(data)
      else if (channel?.readyState === 'open' && channel.bufferedAmount < 2048) channel.send(data)
    },
    guests() {
      return remote && performance.now() - last < 2000 ? [remote] : []
    },
    get transport() {
      return remote && performance.now() - last < 2000 ? transport : null
    },
    close() {
      connection?.close()
      localChannel?.close()
      localChannel = null
      remote = null
    },
  }
}

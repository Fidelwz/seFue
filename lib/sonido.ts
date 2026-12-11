let ctx: AudioContext | null = null

// Beep corto sin assets (WebAudio). Requiere un gesto previo del usuario.
export function beep(frecuencia = 880, duracionMs = 180) {
  try {
    ctx ??= new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = frecuencia
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duracionMs / 1000)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + duracionMs / 1000 + 0.05)
  } catch {
    /* sin audio */
  }
}

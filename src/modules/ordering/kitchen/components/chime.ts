/** Two short tones — loud enough for a kitchen, no sound file to load */
export function chime(audio: AudioContext) {
     void audio.resume()
     for (const [i, frequency] of [880, 1320].entries()) {
          const at = audio.currentTime + i * 0.18
          const osc = audio.createOscillator()
          const gain = audio.createGain()
          osc.frequency.value = frequency
          gain.gain.setValueAtTime(0.0001, at)
          gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02)
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
          osc.connect(gain).connect(audio.destination)
          osc.start(at)
          osc.stop(at + 0.17)
     }
}

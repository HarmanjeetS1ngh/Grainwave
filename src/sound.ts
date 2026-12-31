// Manual mode sounds: slider ticks and Randomise
let ac: AudioContext | undefined;
export function beep(f: number, dur=.05, at=0, vol=.04) {
  ac ||= new AudioContext(); void ac.resume();
  const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime+at;
  o.type='triangle'; o.frequency.value=f; g.gain.setValueAtTime(vol*2.6,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t+dur);
}

/** The dice-roll flurry: Randomise */
export const diceSound = () => [0,.07,.15,.26].forEach((t,i) => beep(220+Math.random()*300+i*40, .04, t, .06));

import { createRenderer } from './src/render';
import { HARMONIES } from './src/palette';
const R = createRenderer(), out = document.createElement('canvas'); out.width=1600; out.height=1800;
const x = out.getContext('2d')!;
for (let i=0;i<12;i++) { R.draw({comp:1000+i*77,pal:500+i*131,harmony:HARMONIES[i%5],grain:.11,size:1.6,warp:1,soft:.45},720,1080);
  x.drawImage(R.canvas,(i%4)*400,Math.floor(i/4)*600,400,600); }
(window as any).sheet = out.toDataURL('image/jpeg',.9);

import { Reseau } from './reseau';
import { chercher } from './recherche';

let r: Reseau | undefined;
self.onmessage = (e: MessageEvent<{ n: number; x: Float32Array }>) => { r ??= new Reseau(); (self as unknown as Worker).postMessage({ n: e.data.n, t: chercher(r, e.data.x) }); };

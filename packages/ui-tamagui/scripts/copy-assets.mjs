// After tsc (GemsForge/ui#47): copies what tsc doesn't emit into dist, so the published imports resolve.
// The brand images GemLogo imports, and the *.png module declaration its types rely on.
import { cpSync, copyFileSync } from 'node:fs';

const at = (p) => new URL(`../${p}`, import.meta.url);
cpSync(at('src/assets'), at('dist/assets'), { recursive: true });
copyFileSync(at('src/assets.d.ts'), at('dist/assets.d.ts'));

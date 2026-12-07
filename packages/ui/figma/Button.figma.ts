// url=https://www.figma.com/design/sGLqGMS6M5tOl0SkBIU7gX/GemsForge-UI-library?node-id=3-128
// source=packages/ui/src/components/Button/index.tsx
// component=Button
// Code Connect (GemsForge/ui#19): links the Figma "Button" component set to the React Button.
// Storybook and contracts/Button.contract.json are the source of truth; Figma is for exploring and presenting.
// Every mapped prop must exist in the contract; test/figma.test.mjs checks that.
import figma from 'figma';

const instance = figma.selectedInstance;

const children = instance.getString('Label');
const variant = instance.getEnum('Variant', { Solid: 'solid', Outline: 'outline', Ghost: 'ghost' });
const tone = instance.getEnum('Tone', { Primary: 'primary', Neutral: 'neutral', Danger: 'danger' });
const size = instance.getEnum('Size', { md: 'md', lg: 'lg' });
const disabled = instance.getEnum('State', { Default: false, Disabled: true, Loading: false });
const loading = instance.getEnum('State', { Default: false, Disabled: false, Loading: true });

export default {
  example: figma.code`<Button variant="${variant}" tone="${tone}" size="${size}"${disabled ? ' disabled' : ''}${loading ? ' loading' : ''}>
  ${children}
</Button>`,
  imports: ['import { Button } from "@gemsforge/ui"'],
  id: 'button',
  metadata: { nestable: true },
};

// node --conditions=react-server --import ./register.mjs: load the package as a server components bundler would.
import { register } from 'node:module';

register('./loader.mjs', import.meta.url);

/* One page, two layers: the desktop composition and the film that opens it on a
   phone. The film is the only script a desktop can skip — its block is display:none
   there, and streaming 16 MB of portrait frames into a hidden canvas would be paid
   for and never seen. Everything else runs on both. */

import { isPhone } from './scrub.js';

if (isPhone) await import('./mobile-film.js');
await Promise.all([import('./main.js'), import('./stages.js')]);

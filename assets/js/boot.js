/* Two compositions share this document and never both run: the desktop page and
   the mobile film. Loading only the one in use keeps a phone from streaming the
   landscape frame sets, and a desktop from streaming the portrait ones. */

import { isPhone, PHONE_QUERY } from './scrub.js';

if (isPhone) await import('./mobile-film.js');
else await Promise.all([import('./main.js'), import('./stages.js')]);

/* The split is decided once, at load, because each composition mounts a different
   DOM and a different set of frames. A window that crosses the line afterwards —
   a desktop dragged narrow, a tablet turned — gets the other composition reloaded. */
window.matchMedia(PHONE_QUERY).addEventListener('change', () => window.location.reload());

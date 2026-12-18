/* The same page on both layers: the mobile composition is pure CSS, so the scripts a
   phone needs are the ones a desktop runs. Frame sequences stream the half-width
   encodes on a phone, which main.js picks up through its own media query. */

await Promise.all([import('./main.js'), import('./stages.js')]);

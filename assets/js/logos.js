/* Logo slots are data-driven so partners can be added by editing one file.
   Nothing is rendered unless a real logo is listed — no invented partnerships. */

const registry = window.NOHLAN_LOGOS || { official: [], partners: [] };

function card(entry, kind) {
  const fig = document.createElement('figure');
  fig.className = `logo-card logo-card--${kind}`;

  const img = document.createElement('img');
  img.className = 'logo-card__img';
  img.src = entry.src;
  img.alt = entry.name ? `${entry.name} logo` : 'Partner logo';
  img.loading = 'lazy';
  img.decoding = 'async';

  img.addEventListener('error', () => fig.remove(), { once: true });

  const cap = document.createElement('figcaption');
  cap.className = 'logo-card__name';
  cap.textContent = entry.name || '';

  fig.append(img, cap);

  if (entry.url) {
    const a = document.createElement('a');
    a.className = 'logo-card__link';
    a.href = entry.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(fig);
    return a;
  }
  return fig;
}

function fill(selector, entries, kind, emptyNode) {
  const host = document.querySelector(selector);
  if (!host) return;
  if (!entries.length) {
    host.classList.add('is-empty');
    emptyNode?.classList.add('is-visible');
    return;
  }
  emptyNode?.classList.remove('is-visible');
  entries.forEach((e) => host.appendChild(card(e, kind)));
}

fill('#officialLogos', registry.official || [], 'official', document.getElementById('officialEmpty'));
fill('#partnerLogos', registry.partners || [], 'partner', document.getElementById('partnerEmpty'));

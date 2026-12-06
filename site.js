/* NOHLAN F4 — navigation, révélations, sections pilotées par data.js */

const DATA = window.NOHLAN_DATA || {};
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Navigation : indicateur actif + thème sombre ---------- */

const body = document.body;
const nav = document.querySelector(".global-nav");
const navIndicator = nav ? nav.querySelector(".global-nav__indicator") : null;
const navLinks = nav
  ? Array.from(nav.querySelectorAll(".global-nav__list a"))
  : [];
const sections = Array.from(document.querySelectorAll("section[id]"));
const darkSections = new Set(["about", "vision", "progress", "sponsors"]);

function moveIndicator(link) {
  if (!navIndicator || !link) return;
  const navRect = nav.getBoundingClientRect();
  const rect = link.getBoundingClientRect();
  navIndicator.style.width = `${rect.width}px`;
  navIndicator.style.transform = `translateX(${rect.left - navRect.left}px)`;
}

function setActiveSection(id) {
  navLinks.forEach((link) => {
    const isActive = link.dataset.section === id;
    link.classList.toggle("is-active", isActive);
    if (isActive) moveIndicator(link);
  });
  body.classList.toggle("on-dark", darkSections.has(id));
}

const sectionObserver = new IntersectionObserver(
  (entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (visible) setActiveSection(visible.target.id);
  },
  { threshold: [0.25, 0.5] },
);

sections.forEach((section) => sectionObserver.observe(section));

window.addEventListener("resize", () => {
  const active = nav.querySelector(".global-nav__list a.is-active");
  moveIndicator(active);
});

if (nav) {
  nav.addEventListener("pointermove", (event) => {
    const rect = nav.getBoundingClientRect();
    nav.style.setProperty("--glow-x", `${event.clientX - rect.left}px`);
  });
}

navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    const target = document.querySelector(link.getAttribute("href"));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: prefersReducedMotion.matches ? "auto" : "smooth" });
  });
});

setActiveSection("home");

/* ---------- Scroll reveals (rect-based, never leaves content hidden) ---------- */

const revealEls = Array.from(document.querySelectorAll(".reveal"));
let revealPending = false;

function revealIfInView(el) {
  const rect = el.getBoundingClientRect();
  if (rect.top < window.innerHeight * 0.92) {
    el.classList.add("is-visible");
    return true;
  }
  return false;
}

function checkReveals() {
  revealPending = false;
  for (let i = revealEls.length - 1; i >= 0; i -= 1) {
    if (revealIfInView(revealEls[i])) revealEls.splice(i, 1);
  }
  if (!revealEls.length) {
    document.documentElement.classList.remove("js-reveal");
  }
}

const scheduleReveals = () => {
  if (revealPending) return;
  revealPending = true;
  requestAnimationFrame(checkReveals);
};

if (!prefersReducedMotion.matches && revealEls.length) {
  document.documentElement.classList.add("js-reveal");
  window.addEventListener("scroll", scheduleReveals, { passive: true });
  window.addEventListener("resize", scheduleReveals);
  /* Guarantee: a coalesced animation frame must never leave content hidden. */
  setInterval(() => {
    if (revealEls.length) checkReveals();
    else document.documentElement.classList.remove("js-reveal");
  }, 400);
}
scheduleReveals();

/* ---------- Section 2 : galerie dirigée par la souris ---------- */

const galleryViewport = document.querySelector(".gallery-viewport");
const gallery = document.querySelector("[data-mouse-gallery]");

if (gallery && galleryViewport) {
  const isDesktop = window.matchMedia("(min-width: 961px)").matches;
  if (isDesktop && !prefersReducedMotion.matches) {
    let targetShift = 0;
    let renderedShift = 0;
    let rafId = 0;

    const render = () => {
      renderedShift += (targetShift - renderedShift) * 0.06;
      gallery.style.setProperty("--gallery-x", `${renderedShift.toFixed(2)}vw`);
      if (Math.abs(targetShift - renderedShift) > 0.01) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    };

    galleryViewport.addEventListener("pointermove", (event) => {
      const rect = galleryViewport.getBoundingClientRect();
      const normalized = (event.clientX - rect.left) / rect.width - 0.5;
      targetShift = -normalized * 4;
      if (!rafId) rafId = requestAnimationFrame(render);
    });

    galleryViewport.addEventListener("pointerleave", () => {
      targetShift = 0;
      if (!rafId) rafId = requestAnimationFrame(render);
    });
  }
}

/* ---------- Section 2 : mini sponsors ---------- */

const miniTrack = document.querySelector("[data-mini-sponsors]");
if (miniTrack && Array.isArray(DATA.miniSponsors) && DATA.miniSponsors.length) {
  miniTrack.innerHTML = DATA.miniSponsors
    .map((sponsor) => {
      const name = String(sponsor.name || "").replace(/[<>&"]/g, "");
      if (sponsor.logo) {
        return `<span class="mini-sponsors__logo"><img src="${sponsor.logo}" alt="${name}" loading="lazy"></span>`;
      }
      return `<span class="mini-sponsors__logo"><span>${name}</span></span>`;
    })
    .join("");
}

/* ---------- Section 4 : progression honnête ---------- */

const progressBar = document.querySelector("[data-progress-bar]");
if (progressBar) {
  const fill = progressBar.querySelector("[data-progress-fill]");
  const car = progressBar.querySelector("[data-progress-car]");
  const status = document.querySelector("[data-progress-status]");
  const value = Number.isFinite(DATA.progress) && DATA.progress !== null
    ? Math.min(100, Math.max(0, Number(DATA.progress)))
    : null;

  if (value !== null) {
    progressBar.setAttribute("aria-valuenow", String(value));
    progressBar.style.setProperty("--progress", value);
  } else if (status) {
    status.textContent = "PROJECT DEVELOPMENT IN PROGRESS";
  }
}

const milestoneList = document.querySelector("[data-milestones]");
if (milestoneList && Array.isArray(DATA.milestones) && DATA.milestones.length) {
  milestoneList.innerHTML = DATA.milestones
    .map((milestone) => {
      const date = String(milestone.date || "").slice(0, 10);
      const description = String(milestone.description || "").replace(/[<>&]/g, "");
      return `<li><time>${date}</time><span>${description}</span></li>`;
    })
    .join("");
}

/* ---------- Section 5 : classement sponsors ---------- */

const sponsorSlots = Array.from(document.querySelectorAll("[data-sponsor-slot]"));
const sponsors = Array.isArray(DATA.sponsors)
  ? [...DATA.sponsors].filter((s) => s.visible !== false)
  : [];

const TIERS = [
  "LEAD PARTNER",
  "OFFICIAL PARTNER",
  "PARTNER",
  "SUPPORTER",
];

sponsorSlots.forEach((slot, index) => {
  const sponsor = sponsors[index];
  if (sponsor) {
    const name = String(sponsor.name || "Partner").replace(/[<>&"]/g, "");
    const desc = String(sponsor.description || "").replace(/[<>&]/g, "");
    slot.innerHTML = `
      <span class="sponsor-card__tier">${TIERS[index] || "PARTNER"}</span>
      <p class="sponsor-card__name">${name}</p>
      <p class="sponsor-card__desc">${desc}</p>`;
    if (sponsor.url) {
      const url = String(sponsor.url);
      slot.querySelector(".sponsor-card__name").innerHTML =
        `<a href="${url}" rel="noopener" target="_blank" style="color:inherit;text-decoration:none">${name}</a>`;
    }
  } else {
    slot.innerHTML = '<p class="sponsor-card__story">MON HISTOIRE</p>';
  }
});

/* ---------- Section 6 : opportunités (7 jours d'affichage) ---------- */

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function activeOpportunities() {
  if (!Array.isArray(DATA.opportunities)) return [];
  const now = Date.now();
  return DATA.opportunities
    .filter((opportunity) => {
      const published = Date.parse(opportunity.publishedAt);
      return Number.isFinite(published) && published + SEVEN_DAYS_MS > now;
    })
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
}

function renderOpportunity(opportunity) {
  const title = String(opportunity.title || "Opportunity").replace(/[<>&]/g, "");
  const desc = String(opportunity.description || "").replace(/[<>&]/g, "");
  const format = String(opportunity.format || "").replace(/[<>&]/g, "");
  const published = Date.parse(opportunity.publishedAt);
  const expires = new Date(published + SEVEN_DAYS_MS);
  return `
    <div class="opp__inner">
      <span class="opp__status">AVAILABLE</span>
      <h3 class="opp__title">${title}</h3>
      <p class="opp__desc">${desc}</p>
      <p class="opp__meta">${format ? `${format} — ` : ""}Published ${formatDate(
        published,
      )} · Displayed until ${expires.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}</p>
      <span class="opp__countdown" data-countdown="${published}"></span>
      <a class="opp__cta" href="#contact">Enquire about this placement</a>
    </div>`;
}

const oppSlots = Array.from(document.querySelectorAll("[data-opp-slot]"));
const opportunities = activeOpportunities();
const order = [
  "black-left",
  "low-left",
  "black-right",
  "low-right",
  "panel-left",
  "panel-right",
];

function updateCountdowns() {
  const now = Date.now();
  document.querySelectorAll("[data-countdown]").forEach((el) => {
    const published = Number(el.dataset.countdown);
    const remaining = published + SEVEN_DAYS_MS - now;
    if (remaining <= 0) {
      el.textContent = "Display period ended";
      return;
    }
    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    el.textContent = `Time remaining: ${days} d ${hours} h ${minutes} min`;
  });
}

oppSlots.forEach((slot) => {
  const key = slot.dataset.oppSlot;
  if (key.startsWith("black") || key.startsWith("low")) {
    const opportunity = opportunities[order.indexOf(key)];
    if (opportunity) {
      slot.innerHTML = renderOpportunity(opportunity);
    } else {
      slot.innerHTML = `
        <div class="opp__inner">
          <h3 class="opp__title">NEW PARTNERSHIP OPPORTUNITIES COMING SOON.</h3>
          <p class="opp__desc">No active placement is listed right now. New partnership opportunities will be published here and displayed for exactly seven days from publication — a display period, not a reservation.</p>
        </div>`;
    }
  } else {
    const partner = DATA.opportunityPartner;
    const hasLogo = key === "panel-left" && partner && partner.logo;
    const logo = hasLogo
      ? `<img class="opp--light-logo" src="${String(partner.logo).replace(/["<>]/g, "")}" alt="${(
          String(partner.name || "Partner").replace(/[<>&"]/g, "") + " logo"
        )}" loading="lazy" decoding="async" width="1088" height="161">`
      : "";
    slot.innerHTML = `<div class="opp--light-content${
      logo ? " opp--light-content--logo" : ""
    }">${logo}<p>Discover the opportunities available to become part of the NOHLAN&nbsp;F4 project.</p></div>`;
  }
});

updateCountdowns();
setInterval(updateCountdowns, 60000);

/* ---------- Section 7 : actualités ---------- */

const newsSlots = Array.from(document.querySelectorAll("[data-news-slot]"));
const news = Array.isArray(DATA.news) ? [...DATA.news] : [];

function formatDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? ""
    : parsed.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

newsSlots.forEach((slot, index) => {
  const article = news[index];
  if (article) {
    const media = article.media || {};
    const credit = article.credit
      ? `<p class="news-card__credit">${String(article.credit).replace(/[<>&]/g, "")}</p>`
      : "";
    let mediaHtml = "";
    if (media.type === "video" && media.src) {
      mediaHtml = `
        <div class="news-card__media">
          <video src="${media.src}" ${media.poster ? `poster="${media.poster}"` : ""} muted loop playsinline preload="none"></video>
          <button class="news-card__play" type="button" aria-label="Play video">
            <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          </button>
        </div>`;
    } else if (media.src) {
      mediaHtml = `
        <div class="news-card__media">
          <img src="${media.src}" alt="" loading="lazy" decoding="async">
        </div>`;
    }
    slot.innerHTML = `
      ${mediaHtml}
      ${credit}
      <div class="news-card__panel">
        <span class="news-card__date">${formatDate(article.date)}</span>
        <h3 class="news-card__headline">${String(article.title || "").replace(/[<>&]/g, "")}</h3>
      </div>`;
  }
});

/* Les cartes sans actualité vérifiée gardent leur état vide écrit dans
   index.html : le site reste complet même sans JavaScript. */
document.querySelectorAll(".news-card__play").forEach((play) => {
  const video = play.parentElement.querySelector("video");
  if (!video) return;
  play.addEventListener("click", () => {
    video.play();
    play.style.display = "none";
  });
  video.addEventListener("click", () => {
    video.pause();
    play.style.display = "";
  });
});

/* ---------- Section 8 : coordonnées pilotées par data.js ---------- */

document.querySelectorAll("[data-social-link]").forEach((link) => {
  const value = DATA[link.dataset.socialLink];
  if (typeof value === "string" && value.trim()) {
    link.href = value.trim();
  } else {
    link.remove();
  }
});

const email = typeof DATA.email === "string" ? DATA.email.trim() : "";
document.querySelectorAll("[data-contact-email]").forEach((link) => {
  if (!email) {
    link.remove();
    return;
  }
  link.href = `mailto:${email}`;
  const label = link.querySelector("[data-contact-email-label]");
  if (label) label.textContent = email;
});

/* ---------- Section 8 : honest contact form ---------- */

const form = document.querySelector("[data-contact-form]");
if (form) {
  const feedback = form.querySelector("[data-contact-feedback]");
  const submit = form.querySelector(".contact__submit");
  let submitting = false;

  const validateEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (submitting) return;

    let valid = true;
    form.querySelectorAll(".field").forEach((field) => {
      const input = field.querySelector("input, textarea");
      if (!input) return;
      const filled = input.value.trim().length > 0;
      const emailOk = input.type !== "email" || validateEmail(input.value.trim());
      const ok = filled && emailOk;
      field.classList.toggle("is-invalid", !ok);
      if (!ok) valid = false;
    });

    if (!valid) {
      feedback.textContent = "Please complete every field correctly.";
      feedback.className = "contact__feedback is-error";
      return;
    }

    if (!DATA.contactBackend) {
      feedback.textContent =
        "Message delivery is not configured yet, so your message has not been sent. The contact connection will be enabled soon.";
      feedback.className = "contact__feedback is-error";
      return;
    }

    submitting = true;
    submit.disabled = true;
    feedback.textContent = "Sending…";
    feedback.className = "contact__feedback";

    fetch(DATA.contactBackend, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    })
      .then((response) => {
        if (!response.ok) throw new Error("network");
        feedback.textContent = "Your request has been sent. Thank you!";
        feedback.className = "contact__feedback is-success";
        form.reset();
      })
      .catch(() => {
        feedback.textContent =
          "Sending failed. Please try again later.";
        feedback.className = "contact__feedback is-error";
      })
      .finally(() => {
        submitting = false;
        submit.disabled = false;
      });
  });
}

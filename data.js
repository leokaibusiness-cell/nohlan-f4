/*
 * NOHLAN F4 — editable website data.
 * Every value displayed on the site comes from this file.
 * Nothing is invented: when a list is empty the site shows its honest empty state.
 */
window.NOHLAN_DATA = {
  /*
   * Real project progress.
   * - progress: null = not configured (the site shows
   *   "PROJECT DEVELOPMENT IN PROGRESS" and keeps the bar in its honest
   *   initial state). Otherwise a number 0-100.
   * - milestones: REAL milestones only.
   *   Example: { date: "2026-05-12", description: "…" }
   */
  progress: null,
  milestones: [],

  /*
   * Real sponsors, sorted by descending verified investment.
   * Example: { name: "…", logo: "assets/media/x.png", amount: 5000,
   *            url: "https://…", description: "…", visible: true }
   * If the amount is confidential, leave it null: the ranking uses the array
   * order without publishing any value.
   */
  sponsors: [],

  /*
   * Partnership opportunities. Each opportunity is displayed for exactly seven
   * days from publishedAt (ISO), then automatically removed. This is a display
   * duration, NOT a reservation or a booking.
   * Example: { id: "…", title: "…", description: "…",
   *            format: "…", publishedAt: "2026-12-03" }
   */
  opportunities: [],

  /*
   * Real project news.
   * Example: { date: "2026-12-01", title: "…", excerpt: "…",
   *            media: { type: "image"|"video", src: "…", poster: "…" },
   *            credit: "…" }
   */
  news: [],

  /*
   * Contact. contactBackend: null = not configured (the form validates the
   * fields and states honestly that sending is not active yet).
   * Set contactBackend to a POST endpoint to make the form really send.
   */
  contactBackend: null,

  /*
   * Direct contact details, shown next to the navigation bar and in the
   * contact section. Leave a value empty ("") to hide it everywhere.
   */
  instagram: "https://www.instagram.com/nohlan_boyer?cnvx=cmFzaTZ2em04MHpr",
  email: "nohlanb44@gmail.com",

  /*
   * Partner logo displayed inside the left Opportunities card (section 6).
   * name is used for the alternative text. Leave logo empty ("") to show only
   * the introductory sentence.
   */
  opportunityPartner: {
    name: "CIRCUITPT",
    logo: "assets/media/partner-circuitpt.png",
  },

  /*
   * Mini sponsor strip (section 2). Keep it empty until a partner is official:
   * the site then shows "YOUR BRAND COULD BE PART OF THE JOURNEY."
   */
  miniSponsors: [],
};

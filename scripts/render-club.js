// render-club.js
// Turns one club's JSON data into the club's public HTML pages, in the same
// design as the national site (public/css/site.css + public/css/club.css).
// The header, menu and footer come from club-shell.js.
//
// This file is intentionally plain, heavily-commented JS — no framework —
// so it's easy to open and understand later even without a dev background.

const { escapeHtml, renderPage, renderCityMap } = require("./club-shell");

/* ------------------------------------------------------------------
   Small pieces
   ------------------------------------------------------------------ */

function icon(name) {
  return `<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
}

function button(href, label, variant = "primary") {
  return `<a class="btn btn--${variant}" href="${href}">${label}<span class="btn__arrow">${icon("arrow-right")}</span></a>`;
}

function backLink(href, label) {
  return `<a class="club-back" href="${href}">${icon("arrow-right")}${escapeHtml(label)}</a>`;
}

// Page title whose words rise one after the other, like the national pages.
// `accent` is the part shown in light blue.
function animatedTitle(plain, accent = "") {
  let i = 0;
  const words = (text) =>
    String(text).split(/\s+/).filter(Boolean)
      .map((w) => `<span class="w"><span class="w__in" style="--i:${i++}">${escapeHtml(w)}</span></span>`)
      .join(" ");
  const first = words(plain);
  return `<h1 class="display display--page" data-words>${first}${accent ? ` <em>${words(accent)}</em>` : ""}</h1>`;
}

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MONTHS_SHORT = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];

// "2026-03-14" -> { day: "14", month: "Mars", long: "14 mars 2026" }.
// Returns null for a missing date or free text that isn't a date.
function parseDate(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "");
  if (!m || +m[2] < 1 || +m[2] > 12) return null;
  const month = +m[2] - 1;
  return { day: m[3], month: MONTHS_SHORT[month], long: `${+m[3] === 1 ? "1er" : +m[3]} ${MONTHS[month]} ${m[1]}` };
}

// "Lycée Belgesm" -> "du lycée Belgesm", for sentences like "le club des élèves du lycée Belgesm".
function ofSchool(name) {
  const kinds = [[/^Lycée\s+/i, "du lycée "], [/^Collège\s+/i, "du collège "], [/^[EÉ]cole\s+/i, "de l’école "],
    [/^Université\s+/i, "de l’université "], [/^Faculté\s+/i, "de la faculté "], [/^Institut\s+/i, "de l’institut "]];
  for (const [re, of] of kinds) if (re.test(name)) return of + name.replace(re, "");
  return `de ${name}`;
}

function isFormOpen(form) {
  return Boolean(form && form.enabled && form.fields && form.fields.length);
}

/* ------------------------------------------------------------------
   Club page
   ------------------------------------------------------------------ */

function renderEventCard(evt) {
  const date = parseDate(evt.date);
  const when = date ? date.long : evt.date;
  const meta = [
    when ? `<span${date ? ` data-event-date="${evt.date}"` : ""}>${escapeHtml(when)}</span>` : "",
    evt.location ? `<span>${escapeHtml(evt.location)}</span>` : "",
  ].join("");
  return `
      <article class="event" data-reveal>
        <div class="event__media">
          ${evt.image
            ? `<img src="${escapeHtml(evt.image)}" alt="" loading="lazy" decoding="async">`
            : `<span class="event__ph">${icon("calendar-blank")}</span>`}
          ${date ? `<div class="event__date" aria-hidden="true"><b>${date.day}</b><span>${date.month}</span></div>` : ""}
        </div>
        <div class="event__body">
          ${evt.axis ? `<span class="label">${escapeHtml(evt.axis)}</span>` : ""}
          <h3>${escapeHtml(evt.title)}</h3>
          ${evt.description ? `<p>${escapeHtml(evt.description)}</p>` : ""}
          ${meta ? `<p class="event__meta">${meta}</p>` : ""}
        </div>
      </article>`;
}

function renderPartner(partner) {
  return `
      <li class="club-partner" data-reveal>
        <span class="club-partner__logo">${partner.logo
          ? `<img src="${escapeHtml(partner.logo)}" alt="" loading="lazy" decoding="async">`
          : icon("handshake")}</span>
        <div><h3>${escapeHtml(partner.name)}</h3>${partner.description ? `<p>${escapeHtml(partner.description)}</p>` : ""}</div>
      </li>`;
}

function renderHistoryItem(item) {
  return `
        <li data-reveal><span class="club-history__when">${escapeHtml(item.period)}</span><div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></div></li>`;
}

// One of the two photo cards that close every page of the site.
function renderPath({ href, photo, focus, who, title, go, delay }) {
  return `
      <a class="path" href="${href}" data-reveal${delay ? ` style="--d:${delay}"` : ""}>
        <span class="path__media"><img src="${photo}" width="640" height="704" alt="" loading="lazy" decoding="async" style="--fp:${focus}"></span>
        <span class="path__body"><small class="path__who">${who}</small><span class="path__t">${title}</span><span class="path__go">${go}<svg class="path__arw" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4 10h12M11 5l5 5-5 5"/></svg></span></span>
      </a>`;
}

// Adds "(terminé)" next to past dates. Done in the browser because the pages
// are static: what was upcoming at build time must not stay "upcoming".
const PAST_EVENTS_SCRIPT = `<script>
(function(){
  var now = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; };
  var today = now.getFullYear() + '-' + p(now.getMonth() + 1) + '-' + p(now.getDate());
  document.querySelectorAll('[data-event-date]').forEach(function(el){
    if (el.getAttribute('data-event-date') < today) el.textContent += ' (terminé)';
  });
})();
</script>`;

function renderClubPage(club) {
  const root = "../../";
  const name = club.name || "Établissement";
  // Display name puts "Youth Club" AFTER the school's name, e.g.
  // "Lycée Pilote Sekiet Ezzit Youth Club".
  const displayName = `${name} Youth Club`;
  // Newest first — events without a date sort to the end (nothing to
  // compare them by), keeping their original insertion order among themselves.
  const events = [...(club.events || [])].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return b.date.localeCompare(a.date);
  });
  const partners = club.partners || [];
  const history = club.history || [];
  const joinOpen = isFormOpen(club.forms && club.forms.join);

  // Only facts the club has really filled in: a new club has 0 members.
  const facts = [
    club.founded && ["Année de fondation", club.founded],
    club.memberCount > 0 && ["Membres actifs", club.memberCount],
  ].filter(Boolean);

  // Never a button towards an empty list or a closed form.
  const actions = [
    joinOpen ? ["rejoindre/", "Rejoindre le club"] : [`${root}contact`, "Nous contacter"],
    events.length && ["#evenements", "Voir les événements"],
  ].filter(Boolean).map(([href, label], i) => button(href, label, i ? "ghost" : "primary")).join("");

  // The club's own photo if it has one, otherwise its city on the map. Never a
  // stock photo: visitors would take the people on it for the club's members.
  const art = club.heroImage
    ? `
    <div class="page-hero__art"><div class="photo-arch"><img src="${escapeHtml(club.heroImage)}" alt="" fetchpriority="high"></div></div>`
    : renderCityMap(club.city);

  const body = `<section class="page-hero club-hero">
  <div class="wrap page-hero__grid">
    <div class="page-hero__copy">
      ${backLink(`${root}rejoindre#ecoles`, "Tous les clubs")}
      ${club.logo ? `<img class="club-logo" src="${escapeHtml(club.logo)}" alt="">` : ""}
      ${animatedTitle(displayName)}
      <p class="lede" data-reveal>Le club des élèves ${escapeHtml(ofSchool(name))}${club.city ? `, à ${escapeHtml(club.city)}` : ""}, membre du réseau de l’Association YOUTH CLUBs.</p>
      ${facts.length ? `<dl class="club-facts" data-reveal>${facts.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>` : ""}
      <div class="actions" data-reveal>${actions}</div>
    </div>${art}
  </div>
</section>
${club.about || history.length ? `
<section class="section club-section" id="about" aria-labelledby="about-title">
  <div class="wrap club-about">
    <h2 id="about-title" data-reveal>${history.length ? "L’histoire du club" : "À propos du club"}</h2>
    <div>
      ${club.about ? `<p class="club-about__text" data-reveal>${escapeHtml(club.about)}</p>` : ""}
      ${history.length ? `<ol class="club-history">${history.map(renderHistoryItem).join("")}
      </ol>` : ""}
    </div>
  </div>
</section>` : ""}
<section class="section club-section" id="evenements" aria-labelledby="evt-title">
  <div class="wrap">
    <h2 id="evt-title" data-reveal>Événements du club</h2>
    ${events.length ? `<div class="events${events.length === 1 ? " events--solo" : ""}">${events.map(renderEventCard).join("")}
    </div>` : `<div class="club-empty" data-reveal>
      <span class="club-empty__icon">${icon("calendar-blank")}</span>
      <div><h3>Aucun événement annoncé pour le moment</h3><p>Les rendez-vous du club apparaîtront ici dès leur publication.</p>
      <a class="link" href="${root}evenements">Voir les projets de l’association${icon("arrow-right")}</a></div>
    </div>`}
  </div>
</section>
${partners.length ? `
<section class="section club-section" id="partenaires-locaux" aria-labelledby="ptn-title">
  <div class="wrap">
    <h2 id="ptn-title" data-reveal>Partenaires du club</h2>
    <ul class="club-partners">${partners.map(renderPartner).join("")}
    </ul>
  </div>
</section>` : ""}
<section class="sp-cta" aria-labelledby="cta-title">
  <div class="wrap">
    <div class="sp-cta__head">
      <h2 id="cta-title" data-reveal>${joinOpen ? "Les adhésions sont ouvertes" : "Rejoindre le club"}</h2>
      <p data-reveal>${joinOpen
        ? "Le formulaire d’adhésion du club est ouvert. Tu es dans un autre établissement ? Cherche ton club dans la liste."
        : "Le formulaire d’adhésion du club n’est pas ouvert en ligne pour le moment, mais tu peux écrire à l’association."}</p>
    </div>
    <div class="paths">${joinOpen
      ? renderPath({ href: "rejoindre/", photo: `${root}assets/img/hero/salle-3-640.webp`, focus: "62% 30%", who: "Je suis élève ici", title: "Remplis le formulaire d’adhésion", go: "Rejoindre le club" })
      : renderPath({ href: `${root}contact`, photo: `${root}assets/img/hero/salle-3-640.webp`, focus: "62% 30%", who: "Je suis élève ici", title: "Écris-nous pour rejoindre ce club", go: "Nous contacter" })}${renderPath({ href: `${root}rejoindre#ecoles`, photo: `${root}assets/img/hero/axe-4-640.webp`, focus: "45% 30%", who: "Je suis ailleurs", title: "Trouve le YOUTH CLUB de ton établissement", go: "Voir tous les clubs", delay: 120 })}
    </div>
  </div>
</section>`;

  return renderPage({
    root,
    title: `${displayName} · Association YOUTH CLUBs`,
    description: `${displayName}${club.city ? `, à ${club.city}` : ""} : la page du club, membre du réseau de l’Association YOUTH CLUBs.`,
    body,
    script: events.some((e) => parseDate(e.date)) ? PAST_EVENTS_SCRIPT : "",
  });
}

/* ------------------------------------------------------------------
   Form pages
   ------------------------------------------------------------------ */

function renderFormField(field) {
  const id = escapeHtml(field.id);
  const label = escapeHtml(field.label);
  const req = field.required ? " required" : "";
  const optional = field.required ? "" : ' <span class="form-hint">(optionnel)</span>';
  if (field.type === "checkbox") {
    return `
        <label class="form-choice form-field--full" for="${id}"><input type="checkbox" id="${id}" name="${id}"${req}><span>${label}${optional}</span></label>`;
  }
  if (field.type === "date") {
    return `
        <div class="form-field">
          <label for="${id}">${label}${optional}</label>
          <input type="date" id="${id}" name="${id}"${req}>
        </div>`;
  }
  if (field.type === "drive_link") {
    return `
        <div class="form-field form-field--full">
          <label for="${id}">${label}${optional}</label>
          <input type="url" id="${id}" name="${id}" placeholder="https://drive.google.com/..." aria-describedby="${id}__hint"${req}>
          <p class="form-hint" id="${id}__hint">Assure-toi que le lien est accessible (« Toute personne disposant du lien »).</p>
        </div>`;
  }
  if (field.type === "checkbox_group" && Array.isArray(field.options)) {
    const type = field.multiSelect ? "checkbox" : "radio";
    const options = field.options
      .map((opt, i) => `
            <label class="form-choice" for="${id}__${i}"><input type="${type}" id="${id}__${i}" name="${id}${field.multiSelect ? "[]" : ""}" value="${escapeHtml(opt)}"><span>${escapeHtml(opt)}</span></label>`)
      .join("");
    return `
        <fieldset class="form-group form-field--full" data-required="${field.required ? "1" : "0"}">
          <legend>${label}${optional}</legend>
          <p class="form-hint">${field.multiSelect ? "Plusieurs réponses possibles." : "Une seule réponse."}</p>
          <div class="form-choices">${options}
          </div>
        </fieldset>`;
  }
  // short_text (default)
  return `
        <div class="form-field">
          <label for="${id}">${label}${optional}</label>
          <input type="text" id="${id}" name="${id}"${req}>
        </div>`;
}

// Renders the public submission page for one form (join or one of the 3
// team forms). apiBaseUrl is the bot's Vercel URL, since submissions post
// there (not to GitHub Pages, which can't run server code).
function renderFormPage(club, formId, form, apiBaseUrl) {
  // The join form sits at clubs/<slug>/rejoindre/, the team forms one folder
  // deeper at clubs/<slug>/equipes/<team>/ (see FORM_PATHS in build.js).
  const clubHome = formId === "join" ? "../" : "../../";
  const root = `${clubHome}../../`;
  const displayName = `${club.name} Youth Club`;
  const title = form ? form.title : "Formulaire";
  const isOpen = isFormOpen(form);

  const card = isOpen
    ? `<div class="club-card">
      <div class="club-done" id="doneNote" tabindex="-1" hidden>
        <span class="club-empty__icon">${icon("check")}</span>
        <div><h2 id="doneTitle">Formulaire déjà envoyé</h2><p id="doneText">Tu as déjà soumis ce formulaire depuis cet appareil. Si c’est une erreur, contacte le club.</p>
        ${backLink(clubHome, "Retour à la page du club")}</div>
      </div>
      <form id="applyForm" class="form-grid" novalidate>${form.fields.map(renderFormField).join("")}
        <p class="form-state" id="formState" role="alert"></p>
        <div class="form-actions">
          <button type="submit" class="btn btn--primary" id="formSubmitBtn"><span id="formSubmitLabel">Envoyer</span><span class="btn__arrow">${icon("arrow-right")}</span></button>
          <p class="form-note">Si tu as moins de 18 ans, demande d’abord l’accord d’un parent. N’écris rien de confidentiel.</p>
        </div>
      </form>
    </div>`
    : `<div class="club-empty">
      <span class="club-empty__icon">${icon("note-pencil")}</span>
      <div><h2>Ce formulaire n’est pas ouvert pour le moment</h2><p>Pour rejoindre le club dès maintenant, écris à l’association.</p>
      <div class="actions">${button(`${root}contact`, "Nous contacter")}${backLink(clubHome, "Retour au club")}</div></div>
    </div>`;

  const body = `<section class="page-hero page-hero--plain club-hero club-hero--form">
  <div class="wrap page-hero__grid">
    <div class="page-hero__copy">
      ${backLink(clubHome, displayName)}
      ${animatedTitle(title)}
      ${isOpen ? `<p class="lede" data-reveal>Remplis ce formulaire pour envoyer ta candidature au club.</p>` : ""}
    </div>
  </div>
</section>
<section class="section club-section club-form" aria-label="${escapeHtml(title)}">
  <div class="wrap">
    ${card}
  </div>
</section>`;

  return renderPage({
    root,
    title: `${title} · ${displayName}`,
    description: `${title}, ${displayName}.`,
    body,
    script: isOpen ? renderFormScript(club, formId, apiBaseUrl) : "",
  });
}

// JSON.stringify for a value printed inside an inline <script>.
function jsValue(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function renderFormScript(club, formId, apiBaseUrl) {
  // One localStorage key per club+form — so blocking a repeat submission
  // on the join form doesn't also block that same visitor from a team
  // form, and vice versa. Cleared if the person clears browser data or
  // uses a different browser/device (localStorage-level block, as
  // requested — not IP-based, to avoid blocking multiple real students
  // on the same school wifi).
  const storageKey = `ayc_submitted_${club.slug}_${formId}`;
  return `<script>
(function(){
  var STORAGE_KEY = ${jsValue(storageKey)};
  var form = document.getElementById('applyForm');
  var done = document.getElementById('doneNote');
  var stateEl = document.getElementById('formState');
  var btn = document.getElementById('formSubmitBtn');
  var btnLabel = document.getElementById('formSubmitLabel');

  function alreadySubmitted(){
    try { return window.localStorage.getItem(STORAGE_KEY) === '1'; }
    catch (e) { return false; } // localStorage unavailable (private mode etc.) — fail open, don't block
  }
  function markSubmitted(){
    try { window.localStorage.setItem(STORAGE_KEY, '1'); } catch (e) {}
  }
  function showDone(){ form.hidden = true; done.hidden = false; }

  if (alreadySubmitted()) showDone();

  // Clears a field's error as soon as the person changes it.
  form.addEventListener('input', function(e){
    e.target.removeAttribute('aria-invalid');
    var group = e.target.closest('.form-group');
    if (group) group.classList.remove('is-invalid');
  });

  form.addEventListener('submit', function(e){
    e.preventDefault();
    if (alreadySubmitted()){ showDone(); return; }
    stateEl.textContent = '';

    // novalidate is set on the form because native "required" can't express
    // "at least one of these boxes"; everything is checked here, in page order.
    var firstBad = null;
    Array.from(form.querySelectorAll('input, .form-group')).forEach(function(el){
      var isGroup = el.classList.contains('form-group');
      var bad = isGroup
        ? el.getAttribute('data-required') === '1' && !el.querySelector('input:checked')
        : !el.checkValidity();
      if (isGroup) el.classList.toggle('is-invalid', bad);
      else if (bad) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
      if (bad && !firstBad) firstBad = isGroup ? el.querySelector('input') : el;
    });
    if (firstBad){
      stateEl.textContent = 'Vérifie les champs signalés en rouge, puis renvoie le formulaire.';
      firstBad.focus();
      return;
    }

    btn.disabled = true;
    btnLabel.textContent = 'Envoi...';

    var data = {};
    Array.from(form.elements).forEach(function(el){
      if (!el.name) return;
      // Checkbox-group fields are rendered as name="fieldId[]" (multi-select)
      // or name="fieldId" with type=radio (single-select) — both collapse
      // back down to the plain fieldId key the server expects, collecting
      // every checked value into an array so multi-select answers aren't
      // silently overwritten by the last checkbox alone.
      if (el.type === 'checkbox' && /\\[\\]$/.test(el.name)) {
        var key = el.name.replace(/\\[\\]$/, '');
        if (!Array.isArray(data[key])) data[key] = [];
        if (el.checked) data[key].push(el.value);
      } else if (el.type === 'radio') {
        if (el.checked) data[el.name] = el.value;
        else if (!(el.name in data)) data[el.name] = null;
      } else {
        data[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      }
    });

    fetch(${jsValue(apiBaseUrl)} + '/api/submit-form', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clubSlug: ${jsValue(club.slug)}, formId: ${jsValue(formId)}, answers: data })
    })
    .then(function(res){ return res.json().then(function(json){ return { ok: res.ok, json: json }; }); })
    .then(function(result){
      if (!result.ok) throw new Error((result.json && result.json.error) || 'Erreur');
      markSubmitted();
      document.getElementById('doneTitle').textContent = 'Merci !';
      document.getElementById('doneText').textContent = 'Ta candidature a bien été envoyée au club.';
      showDone();
      done.focus();
    })
    .catch(function(){
      stateEl.textContent = "Une erreur est survenue lors de l'envoi. Réessaie dans quelques instants.";
      btn.disabled = false;
      btnLabel.textContent = 'Envoyer';
    });
  });
})();
</script>`;
}

/* ------------------------------------------------------------------
   Card of the club list on rejoindre.html
   ------------------------------------------------------------------ */

function renderSchoolCard(club) {
  return `      <a href="clubs/${escapeHtml(club.slug)}/" class="school-card">
        <div class="school-card-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 8l10 5 10-5-10-5Z"/><path d="M6 10v6c0 1.5 2.7 3 6 3s6-1.5 6-3v-6"/></svg>
        </div>
        <h3>${escapeHtml(club.name)}</h3>
        <p>${escapeHtml(club.city)}</p>
      </a>`;
}

module.exports = { renderClubPage, renderSchoolCard, renderFormPage };

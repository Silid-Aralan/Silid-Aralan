"use strict";








const API = "classroom_api.php";
const HOME = "index.html";


async function api(action, body) {
  let res;

  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  try {
    res = await fetch(`${API}?action=${action}`, {
      method: body ? "POST" : "GET",
      headers: !body
        ? {}
        : isForm
          ? { "X-Requested-With": "silid" }
          : { "Content-Type": "application/json", "X-Requested-With": "silid" },
      credentials: "same-origin",
      body: !body ? undefined : isForm ? body : JSON.stringify(body)
    });
  } catch (e) {
    throw new Error("Cannot reach the server. Check your internet connection and try again.");
  }

  let data = null;

  try {
    data = await res.json();
  } catch (e) {
    throw new Error("The server did not answer correctly. Please try again in a moment.");
  }

  if (!res.ok || data.error) {
    const err = new Error(data.error || "Something went wrong. Try again.");
    err.status = res.status;
    throw err;
  }

  return data;
}





const DEFAULT_THEME = "light";


const THEMES = [
  { id: "light",   label: "Light",       icon: "\u2600\uFE0E", bg: "#f2f4fa", dot: "#2b2f77" },
  { id: "dark",    label: "Dark",        icon: "\u263E\uFE0E", bg: "#0b0c0e", dot: "#ffffff" },
  { id: "dream",   label: "Enchanted Dream", icon: "\u2740\uFE0E", bg: "#f6ebff", dot: "#7e3fe0" },
  { id: "aurora",  label: "Aurora Borealis", icon: "\u223F\uFE0E", bg: "#041018", dot: "#4ff0b0" },
  { id: "jeep",    label: "Jeepney",     icon: "\u2605\uFE0E", bg: "#d8ecfb", dot: "#e63946" },
  { id: "star",    label: "Starry Night", icon: "\u2726\uFE0E", bg: "#0a0d33", dot: "#ffd666" }
];


function currentTheme() {
  const t = document.documentElement.dataset.theme;

  return THEMES.some(x => x.id === t) ? t : "light";
}


function nextTheme() {
  const id = currentTheme() === "light" ? "dark" : "light";

  return THEMES.find(x => x.id === id);
}


function nextPlain() {
  return THEMES.find(x => x.id === (currentTheme() === "dark" ? "light" : "dark"));
}


function applyTheme(t, persist = true) {
  if (!THEMES.some(x => x.id === t)) t = "light";

  document.documentElement.dataset.theme = t;

  if (persist) {
    try {
      localStorage.setItem("silid-theme", t);
    } catch (e) {}
  }

  return t;
}


(function () {
  let t = DEFAULT_THEME;

  try {
    t = localStorage.getItem("silid-theme") || DEFAULT_THEME;
  } catch (e) {}

  applyTheme(t, false);
})();


let onThemeSynced = null;


function syncAccountTheme(user) {
  const saved = user && THEMES.some(x => x.id === user.theme) ? user.theme : DEFAULT_THEME;

  applyTheme(saved, true);

  if (onThemeSynced) onThemeSynced();
}


function resetTheme() {
  try {
    localStorage.removeItem("silid-theme");
  } catch (e) {}

  applyTheme(DEFAULT_THEME, false);

  if (onThemeSynced) onThemeSynced();
}


function saveThemeToAccount(t) {
  api("save_theme", { theme: t }).catch(e => console.error("Theme not saved:", e.message));
}






function startApp() {




const COLORS = ["#2b2f77", "#1d7a6e", "#c2410c", "#7c3aed", "#0e7490", "#b45309"];


function fail(e) {
  if (e && e.status === 401) {
    location.href = "signin.html";
    return;
  }

  alert((e && e.message) || "Something went wrong. Try again.");
}





const $ = s => document.querySelector(s);


const esc = s => String(s).replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));




const ALLOWED_TAGS = ["B", "STRONG", "I", "EM", "U", "UL", "OL", "LI", "BR", "P", "DIV", "A"];

function cleanHtml(html) {
  const doc = new DOMParser().parseFromString("<body>" + html + "</body>", "text/html");

  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) return;

      if (n.nodeType !== 1) {
        n.remove();
        return;
      }

      walk(n);

      if (!ALLOWED_TAGS.includes(n.tagName)) {
        n.replaceWith(...n.childNodes);
        return;
      }

      const href = n.tagName === "A" ? (n.getAttribute("href") || "") : "";

      [...n.attributes].forEach(a => n.removeAttribute(a.name));

      if (n.tagName === "A") {
        if (/^(https?:\/\/|mailto:)/i.test(href)) {
          n.setAttribute("href", href);
          n.setAttribute("target", "_blank");
          n.setAttribute("rel", "noopener noreferrer");
        } else {
          n.replaceWith(...n.childNodes);
        }
      }
    });
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

function postHtml(text) {
  const t = String(text || "");

  return /<\/?[a-z][\s\S]*>/i.test(t)
    ? cleanHtml(t)
    : esc(t).replace(/\n/g, "<br>");
}


const FILE_MAX_COUNT = 5;
const FILE_MAX_MB = 10;
const FILE_TYPES = [
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "rtf",
  "odt", "ods", "odp", "zip", "rar", "7z",
  "png", "jpg", "jpeg", "gif", "webp", "mp3", "wav", "m4a", "mp4"
];
const IMAGE_TYPES = ["png", "jpg", "jpeg", "gif", "webp"];


const fileExt = name => String(name).includes(".") ? String(name).split(".").pop().toLowerCase() : "";


function fmtSize(n) {
  if (n == null) return "";
  if (n < 1024) return n + " B";
  if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";

  return (n / 1048576).toFixed(1) + " MB";
}


function fileGlyph(name) {
  const e = fileExt(name);

  if (IMAGE_TYPES.includes(e)) return "\u{1F5BC}\uFE0E";
  if (e === "pdf") return "PDF";
  if (["mp3", "wav", "m4a"].includes(e)) return "\u{266B}";
  if (e === "mp4") return "\u{25B6}\uFE0E";
  if (["zip", "rar", "7z"].includes(e)) return "ZIP";

  return "\u{1F4C4}\uFE0E";
}


const AV_COLORS = ["#d93025", "#e8710a", "#188038", "#1a73e8", "#9334e6", "#c2185b", "#00897b", "#5d4037", "#3949ab"];
function avColor(name) {
  let h = 0;
  for (const ch of String(name || "?")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AV_COLORS[h % AV_COLORS.length];
}
const safeAvatar = u => /^https:\/\//i.test(u || "") ? u : "";

function avatarHtml(name, url, cls, letters) {
  const letter = String(letters || name || "?").trim().slice(0, letters ? 2 : 1).toUpperCase() || "?";
  const bg = avColor(name);
  const photo = safeAvatar(url);
  return photo
    ? `<span class="av ${cls} av-photo" data-letter="${esc(letter)}" data-bg="${bg}"><img class="av-img" src="${esc(photo)}" alt="" referrerpolicy="no-referrer" loading="lazy"></span>`
    : `<span class="av ${cls}" style="background:${bg};color:#fff">${esc(letter)}</span>`;
}

function avatarUrlFor(cls, who) {
  if (who === "You") return state.user && state.user.avatar;
  return cls && cls.avatars ? cls.avatars[who] : "";
}

document.addEventListener("error", e => {
  const i = e.target;
  if (!i || i.tagName !== "IMG" || !i.classList.contains("av-img")) return;
  const p = i.parentNode;
  p.classList.remove("av-photo");
  p.style.background = p.dataset.bg;
  p.style.color = "#fff";
  p.textContent = p.dataset.letter;
}, true);


const LINK_LABEL = { drive: "Google Drive", youtube: "YouTube", link: "Link" };
const LINK_GLYPH = { drive: "\u25B2", youtube: "\u25B6\uFE0E", link: "\u{1F517}\uFE0E" };

const FILE_KINDS = {
  doc: ["Microsoft Word", "W", "pf-word"], docx: ["Microsoft Word", "W", "pf-word"],
  rtf: ["Rich text document", "W", "pf-word"], odt: ["OpenDocument text", "W", "pf-word"],
  ppt: ["Microsoft PowerPoint", "P", "pf-ppt"], pptx: ["Microsoft PowerPoint", "P", "pf-ppt"],
  odp: ["OpenDocument presentation", "P", "pf-ppt"],
  xls: ["Microsoft Excel", "X", "pf-xls"], xlsx: ["Microsoft Excel", "X", "pf-xls"],
  csv: ["CSV spreadsheet", "X", "pf-xls"], ods: ["OpenDocument spreadsheet", "X", "pf-xls"],
  pdf: ["PDF", "PDF", "pf-pdf"], txt: ["Text file", "TXT", "pf-gen"],
  zip: ["ZIP archive", "ZIP", "pf-gen"], rar: ["RAR archive", "RAR", "pf-gen"], "7z": ["7z archive", "7Z", "pf-gen"],
  mp3: ["Audio", "\u266B", "pf-media"], wav: ["Audio", "\u266B", "pf-media"], m4a: ["Audio", "\u266B", "pf-media"],
  mp4: ["Video", "\u25B6\uFE0E", "pf-media"],
  png: ["Image", "IMG", "pf-img"], jpg: ["Image", "IMG", "pf-img"], jpeg: ["Image", "IMG", "pf-img"],
  gif: ["Image", "IMG", "pf-img"], webp: ["Image", "IMG", "pf-img"]
};
const fileKind = name => FILE_KINDS[fileExt(name)] || ["File", "\u{1F4C4}\uFE0E", "pf-gen"];

const filePrevHtml = name => {
  const [, glyph, cls] = fileKind(name);
  return `<span class="post-file-prev ${cls}" aria-hidden="true">${glyph}</span>`;
};
const linkPrevHtml = kind => `<span class="post-file-prev pf-${kind in LINK_LABEL ? kind : "link"}" aria-hidden="true">${LINK_GLYPH[kind] || LINK_GLYPH.link}</span>`;

function filesHtml(files) {
  if (!Array.isArray(files) || !files.length) return "";

  return `
    <ul class="post-files" aria-label="Attached files">
      ${files.map(f => {
        if (f.kind === "link") {
          const safe = /^https?:\/\//i.test(f.url || "") ? f.url : "#";
          const lt = f.linkType === "drive" || f.linkType === "youtube" ? f.linkType : "link";
          return `
          <li class="post-file-item">
            <a class="post-file" href="${esc(safe)}" target="_blank" rel="noopener noreferrer" title="${esc(f.name)}">
              <span class="post-file-meta">
                <span class="post-file-name">${esc(f.name)}</span>
                <small>${LINK_LABEL[lt]}</small>
              </span>
              ${linkPrevHtml(lt)}
            </a>
          </li>`;
        }

        const url = `${API}?action=file&id=${+f.id}`;

        return `
          <li class="post-file-item">
            <a class="post-file" href="${url}" target="_blank" rel="noopener" title="${esc(f.name)}">
              <span class="post-file-meta">
                <span class="post-file-name">${esc(f.name)}</span>
                <small>${esc(fileKind(f.name)[0])}${f.size != null ? " \u00B7 " + esc(fmtSize(f.size)) : ""}</small>
              </span>
              ${f.kind === "image"
                ? `<span class="post-file-prev"><img src="${url}" alt="" loading="lazy"></span>`
                : filePrevHtml(f.name)}
            </a>

            <a class="post-file-dl" href="${url}&dl=1" download aria-label="Download ${esc(f.name)}" title="Download">&#8681;</a>
          </li>
        `;
      }).join("")}
    </ul>
  `;
}


const pending = c => c.work.filter(w => !w.done).length;


function fmt(iso) {
  const d = new Date(iso);
  const t = new Date();


  const days = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()) -
      new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5
  );


  const day = days === 0 ? "Today"
    : days === 1 ? "Tomorrow"
    : days === -1 ? "Yesterday"
    : d.toLocaleDateString([], {
        month: "short",
        day: "numeric"
      });


  return day + ", " + d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}


const dueText = w => w.due ? "Due " + fmt(w.due) : "No due date";

function studentSubmissionStatus(w) {
  const status = w.submissionStatus || (w.done ? "turned_in" : "assigned");
  const dueAt = w.due ? new Date(w.due).getTime() : NaN;
  const turnedAt = w.turnedInAt ? new Date(w.turnedInAt).getTime() : NaN;
  const isTurnedIn = status === "turned_in" || status === "returned";

  if (status === "returned") return w.grade != null ? "Graded" : "Returned";

  if (isTurnedIn) {
    return Number.isFinite(dueAt) && Number.isFinite(turnedAt) && turnedAt > dueAt
      ? "Turned in late"
      : "Turned in";
  }
  return Number.isFinite(dueAt) && Date.now() > dueAt ? "Late" : "Assigned";
}

function studentYourWork(c, w) {
  const status = studentSubmissionStatus(w);
  const returned = w.submissionStatus === "returned";
  const turned = returned || status === "Turned in" || status === "Turned in late";
  const studentFiles = Array.isArray(w.submissionFiles) ? w.submissionFiles : [];
  const closed = w.accepting === false && !(w.submissionStatus === "turned_in");
  const statusClass = returned || status === "Turned in" ? "is-turned" : status === "Turned in late" || status === "Late" ? "is-late" : "";
  return `
    <div class="stream-your-work cw-your-work">
      <div class="stream-your-work-head"><b>Your work</b><span class="stream-status ${statusClass}">${status}</span></div>
      ${studentFiles.length ? `<div class="stream-sub-files">${filesHtml(studentFiles)}</div>` : `<p class="muted">${turned ? "Your work has been turned in." : "No work attached yet."}</p>`}
      ${closed ? `<p class="muted">Your teacher is not accepting submissions.</p>` : ""}
      <div class="stream-submit-actions">
        <button type="button" class="ghost" data-submit-open="${c.id}:${w.id}">＋ Add or create</button>
        ${returned
          ? `<button type="button" class="primary" data-submit-turnin="${w.id}" data-cid="${c.id}" ${closed ? "disabled" : ""}>Resubmit</button>`
          : turned
            ? `<button type="button" class="ghost" data-submit-reclaim="${w.id}">Unsubmit</button>`
            : `<button type="button" class="primary" data-submit-turnin="${w.id}" data-cid="${c.id}" ${closed ? "disabled" : ""}>Turn in</button>`}
      </div>
    </div>`;
}





try {
  localStorage.removeItem("silid-aralan-v2");
  localStorage.removeItem("silid-prefs-v1");
} catch (e) {}


async function refresh() {
  try {
    const d = await api("bootstrap");

    if (d.user && !state.loaded) syncAccountTheme(d.user);
    if (d.user) state.user = d.user;

    state.classes = d.classes || [];

    state.prefs = Object.assign(
      structuredClone(PREF_DEFAULTS),
      d.prefs || {}
    );

    if (state.view === "class" && !current()) {
      state.view = "home";
      state.id = null;
    }
  } catch (e) {
  }

  state.loaded = true;
  render();
}





const PREF_DEFAULTS = {
  email: true,
  c_posts: true,
  c_mention: true,
  c_private: true,
  t_posts: true,
  t_grades: true,
  t_invites: true,
  t_due: true,
  cls: {}
};


const PREF_GROUPS = [
  [
    "Comments",
    [
      ["c_posts", "Replies to your posts"],
      ["c_mention", "When someone mentions you"],
      ["c_private", "Private comments on your work"]
    ]
  ],
  [
    "Your classes",
    [
      ["t_posts", "New classwork and posts from teachers"],
      ["t_grades", "Returned work and grades"],
      ["t_invites", "Invitations to join a class"],
      ["t_due", "Reminders before work is due"]
    ]
  ]
];


function savePrefs() {
  api("save_prefs", { prefs: state.prefs }).catch(fail);
}





const now = new Date();


const state = {
  classes: [],
  loaded: false,
  view: "home",
  id: null,
  tab: "stream",
  q: "",
  soonOpen: true,
  teachingOpen: true,
  pinnedOpen: true,
  homeRole: (() => { try { return localStorage.getItem("silid-home-role") || "enrolled"; } catch (e) { return "enrolled"; } })(),
  reviewTab: "review",
  reviewClass: "all",
  ws: null,
  progressOpen: false,
  rvClosed: {},
  enrolledOpen: true,
  clsnOpen: false,
  themeOpen: false,
  prefs: structuredClone(PREF_DEFAULTS),
  cal: {
    y: now.getFullYear(),
    m: now.getMonth()
  }
};


const current = () => state.classes.find(c => c.id === state.id);


const active = () => state.classes.filter(c => !c.archived);


const visible = () => active().filter(c => !c.hidden);


const ordered = () => [...visible()].sort(
  (a, b) => !!b.pinned - !!a.pinned
);


const DOTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';


const PIN = '<svg class="pinico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 3 3v2h-4v6l-1 1-1-1v-6H7v-2l3-3-1-6z"/></svg>';





function getRoute() {
  return {
    silidAralan: true,
    view: state.view,
    id: state.id,
    tab: state.tab
  };
}


function navigateTo(view, id = null, tab = "stream") {
  state.view = view;
  state.id = id;
  state.tab = tab;


  try {
    history.pushState(getRoute(), "", location.href);
  } catch (e) {}


  render();
}


function restoreRoute(route) {
  if (!route || !route.silidAralan) {
    state.view = "home";
    state.id = null;
    state.tab = "stream";
  } else {
    state.view = route.view || "home";
    state.id = route.id ?? null;
    state.tab = route.tab || "stream";
  }


  clearSearch();
  render();
}


try {
  if (!history.state || !history.state.silidAralan) {
    history.replaceState(getRoute(), "", location.href);
  }
} catch (e) {}


window.addEventListener("popstate", e => {
  restoreRoute(e.state);
});





function clearSearch() {
  state.q = "";
  $("#q").value = "";
}


function setTheme(t, persist = true) {
  t = applyTheme(t, persist);

  if (persist) saveThemeToAccount(t);


  const b = $("#themeBtn");
  const next = nextPlain();


  b.hidden = !["light", "dark"].includes(currentTheme());


  b.textContent = next.icon;


  b.setAttribute("aria-label", `Switch to ${next.label} theme`);
}





function sideHtml() {
  const v = (view, label) =>
    `<button data-view="${view}" class="${state.view === view ? "active" : ""}">${label}</button>`;


  const item = k => `
    <li>
      <button data-open="${k.id}" class="${state.view === "class" && k.id === state.id ? "active" : ""}">
        <i style="background:${COLORS[k.color]}">${esc(k.name[0])}</i>
        <span class="cls">
          <span class="nm">${esc(k.name)}</span>
          <small>${esc(k.section)}</small>
        </span>
        ${k.pinned ? PIN : ""}
      </button>
    </li>
  `;


  const all = ordered();
  const pinnedAll = all.filter(k => k.pinned);
  const unpinned = all.filter(k => !k.pinned);

  const hasTeaching = all.some(k => k.teacher === "You");

  const pinnedItems = pinnedAll.map(item).join("");
  const teaching = unpinned.filter(k => k.teacher === "You").map(item).join("");
  const enrolled = unpinned.filter(k => k.teacher !== "You").map(item).join("");


  const group = (key, label, open, body) =>
    `<button class="grp" data-toggle="${key}" aria-expanded="${open}">
      <span>${label}</span>
      <span aria-hidden="true">${open ? "\u25B4" : "\u25BE"}</span>
    </button>` + (open ? body : "");


  return v("home", "Home") +
    v("calendar", "Calendar") +

    (pinnedItems
      ? group("pinned", "Pinned", state.pinnedOpen, `<ul>${pinnedItems}</ul>`)
      : "") +

    (hasTeaching
      ? group("teaching", "Teaching", state.teachingOpen,
          v("review", "To review") + `<ul>${teaching}</ul>`)
      : "") +

    group("enrolled", "Enrolled", state.enrolledOpen,
      v("todo", "To-do") + `<ul>${enrolled}</ul>`) +

    v("archived", "Archived classes") +
    v("settings", "Settings");
}





function dueSoonPanel() {
  const limit = Date.now() + 7 * 864e5;


  const rows = active()
    .filter(c => c.teacher !== "You")
    .flatMap(c => c.work.map(w => ({ w, c })))
    .filter(x => !x.w.done && x.w.due && new Date(x.w.due) <= limit)
    .sort((a, b) => new Date(a.w.due) - new Date(b.w.due))
    .slice(0, 5);


  const open = state.soonOpen;


  return `
    <section class="panel">
      <div class="soon-head">
        <h2>Due soon</h2>


        <button class="ghost" data-view="todo">
          View To-do
        </button>


        <button class="icon" data-toggle="soon"
          aria-expanded="${open}"
          aria-label="${open ? "Collapse" : "Expand"} due soon">
          ${open ? "\u2212" : "+"}
        </button>
      </div>


      ${open ? (
        rows.length
          ? `<ul class="soon-list">
              ${rows.map(({ w, c }) => `
                <li>
                  <span class="dot" style="background:${COLORS[c.color]}"></span>
                  <span>${esc(w.title)}</span>
                  <button class="link" data-open="${c.id}" data-tab="classwork">${esc(c.name)}</button>
                  <span class="when">${fmt(w.due)}</span>
                </li>
              `).join("")}
            </ul>`
          : `<p class="muted">Nothing due in the next 7 days.</p>`
      ) : ""}
    </section>
  `;
}


function recentlyDuePanel() {
  const open = state.soonOpen;

  const rows = active()
    .filter(c => c.teacher === "You")
    .flatMap(c => c.work.map(w => ({ w, c })))
    .filter(x => x.w.due)
    .sort((a, b) => new Date(b.w.due) - new Date(a.w.due))
    .slice(0, 5);

  const row = x => `
    <li class="rv-row">
      <i class="rv-ico" style="background:${COLORS[x.c.color]}">&#128203;</i>
      <button class="rv-title" data-wopen="${x.c.id}:${x.w.id}">
        <span>${esc(x.w.title)}</span>
        <small>${esc(x.c.name)} &bull; Due ${fmt(x.w.due)}</small>
      </button>
      <div class="rv-stats">
        <div><b>${x.w.toReview || 0}</b><span>To review</span></div>
        <div><b>${x.w.assigned || 0}</b><span>Assigned</span></div>
        <div><b>${x.w.graded || 0}</b><span>Graded</span></div>
      </div>
    </li>
  `;

  return `
    <section class="panel">
      <div class="soon-head">
        <h2>Recently due</h2>

        <button class="ghost" data-view="review">
          View work in progress
        </button>

        <button class="icon" data-toggle="soon"
          aria-expanded="${open}"
          aria-label="${open ? "Collapse" : "Expand"} recently due">
          ${open ? "\u2212" : "+"}
        </button>
      </div>

      ${open ? (
        rows.length
          ? `<ul class="rv-list">${rows.map(row).join("")}</ul>`
          : `<p class="muted">No work with a due date yet.</p>`
      ) : ""}
    </section>
  `;
}


const TEACH_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v10H4zM2 18h20M9 14l-1 4M15 14l1 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ENROLL_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2 9l10 5 10-5zM6 11.5V16c3 2.5 9 2.5 12 0v-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';


function classCard(c) {
  const n = pending(c);


  return `
    <div class="cw">
      <button class="card spine" style="--c:${COLORS[c.color]}" data-open="${c.id}">
        <h2>${esc(c.name)}</h2>


        <span class="sticker">
          <span>${esc(c.teacher)}<br>${esc(c.section)}</span>
          <b>${n ? n + " to do" : "All done"}</b>
        </span>
      </button>


      <button class="pin" data-pin="${c.id}"
        aria-pressed="${!!c.pinned}"
        aria-label="${c.pinned ? "Unpin" : "Pin"} ${esc(c.name)}">
        ${PIN}
      </button>


      <button class="pin kebab" data-kebab="${c.id}"
        aria-label="Options for ${esc(c.name)}"
        aria-haspopup="menu">
        ${DOTS}
      </button>
    </div>
  `;
}


function homeView() {
  const list = ordered();


  if (!state.loaded) {
    return `
      <h1>Your classes</h1>
      <p class="muted">Loading your classes...</p>
    `;
  }


  if (!list.length) {
    return `
      <h1>Your classes</h1>
      <div class="empty">
        ${active().length
          ? `<p>All your classes are hidden.</p><p>Show them again from Archived classes.</p>`
          : `<p>You haven't joined any classes yet.</p><p>Use the + button to join with a class code or create your own class.</p>`
        }
      </div>
    `;
  }


  const teachingList = list.filter(c => c.teacher === "You");
  const enrolledList = list.filter(c => c.teacher !== "You");
  const hasBoth = teachingList.length > 0 && enrolledList.length > 0;

  if (hasBoth && state.homeRole !== "teaching" && state.homeRole !== "enrolled") {
    state.homeRole = "enrolled";
  }

  const shown = hasBoth
    ? (state.homeRole === "teaching" ? teachingList : enrolledList)
    : list;

  const roleToggle = hasBoth ? `
    <div class="role-toggle" role="tablist" aria-label="Class role">
      <button type="button" role="tab" class="role-btn${state.homeRole === "teaching" ? " active" : ""}"
        aria-selected="${state.homeRole === "teaching"}" data-homerole="teaching"><span class="role-ico">${state.homeRole === "teaching" ? "\u2713" : TEACH_ICO}</span>Teaching</button>
      <button type="button" role="tab" class="role-btn${state.homeRole === "enrolled" ? " active" : ""}"
        aria-selected="${state.homeRole === "enrolled"}" data-homerole="enrolled"><span class="role-ico">${state.homeRole === "enrolled" ? "\u2713" : ENROLL_ICO}</span>Enrolled</button>
    </div>
  ` : "";

  const pinned = shown.filter(c => c.pinned);
  const rest = shown.filter(c => !c.pinned);


  const add = `
    <button class="ghost" data-addclass="1" aria-haspopup="menu">
      + Add class
    </button>
  `;


  const section = (title, items, extra, empty) => `
    <section class="panel">
      <div class="sec-head">
        <h2>${title}</h2>
        ${extra || ""}
      </div>


      ${items.length
        ? `<div class="grid">${items.map(classCard).join("")}</div>`
        : `<p class="muted">${empty}</p>`
      }
    </section>
  `;


  const showTeaching = hasBoth
    ? state.homeRole === "teaching"
    : teachingList.length > 0;

  return roleToggle +
    (showTeaching ? recentlyDuePanel() : dueSoonPanel()) +
    (pinned.length
      ? section(pinned.length > 1 ? "Pinned classes" : "Pinned class", pinned)
      : "") +
    section("Classes", rest, add, "All your classes are pinned above.");
}





function workRow(w, i, c, showClass) {
  return `
    <li class="${w.done ? "done" : ""}">
      <label>
        <input type="checkbox" data-done="${i}" data-cid="${c.id}" ${w.done ? "checked" : ""}>
        <span>${esc(w.title)}</span>
      </label>


      <small>
        ${showClass ? esc(c.name) + ", " : ""}
        ${dueText(w)}
      </small>
    </li>
  `;
}





const MEET_REACTIONS = ["👍", "❤️", "😂", "😮", "🎉", "👎"];


function postReactionBar(post, postIndex) {
  const reactions = post.reactions || {};

  const chips = Object.entries(reactions)
    .filter(([emoji, users]) =>
      MEET_REACTIONS.includes(emoji) &&
      Array.isArray(users) &&
      users.length > 0
    )
    .map(([emoji, users]) => `
      <button
        type="button"
        class="comment-reaction ${users.includes("You") ? "reacted" : ""}"
        data-post-react="${postIndex}"
        data-emoji="${emoji}"
        title="${esc(users.join(", "))}"
        aria-label="${emoji}, ${users.length} reactions"
      >
        <span>${emoji}</span>
        <small>${users.length}</small>
      </button>
    `).join("");

  return `
    <div class="post-actions comment-actions">

      <button
        type="button"
        class="post-react-trigger"
        data-post-picker="${postIndex}"
        aria-label="React to post"
      >
        <span aria-hidden="true">☺</span> React
      </button>

      <div
        class="comment-reaction-picker"
        data-post-picker-content="${postIndex}"
        hidden
      >
        ${MEET_REACTIONS.map(emoji => `
          <button
            type="button"
            data-post-react="${postIndex}"
            data-emoji="${emoji}"
            aria-label="React with ${emoji}"
          >
            ${emoji}
          </button>
        `).join("")}
      </div>

      ${chips}

    </div>
  `;
}


function commentSection(post, postIndex) {
  if (!Array.isArray(post.comments)) {
    post.comments = [];
  }


  const comments = post.comments.map((comment, commentIndex) => {
    const reactions = comment.reactions || {};


    const reactionButtons = Object.entries(reactions)
      .filter(([emoji, users]) =>
        MEET_REACTIONS.includes(emoji) &&
        Array.isArray(users) &&
        users.length > 0
      )
      .map(([emoji, users]) => `
        <button
          type="button"
          class="comment-reaction ${users.includes("You") ? "reacted" : ""}"
          data-comment-react="${postIndex}"
          data-comment-index="${commentIndex}"
          data-emoji="${emoji}"
          aria-label="${emoji}, ${users.length} reactions"
        >
          <span>${emoji}</span>
          <small>${users.length}</small>
        </button>
      `).join("");


    return `
      <div class="comment-item">


        <!-- Comment profile icon -->
        ${avatarHtml(comment.who === "You" ? ((state.user && state.user.name) || "You") : (comment.who || "U"), avatarUrlFor(current(), comment.who), "comment-avatar")}


        <div class="comment-content">


          <!-- Comment message -->
          <div class="comment-bubble">


            <div class="comment-header">


              <div class="comment-author">
                <strong>${esc(comment.who || "Student")}</strong>


                <small>
                  ${fmt(comment.time)}${comment.edited ? " · edited" : ""}
                </small>
              </div>


              ${comment.who === "You" ? `
                <div class="comment-menu-wrap">


                  <button
                    type="button"
                    class="comment-menu-btn"
                    data-comment-menu="${postIndex}"
                    data-comment-index="${commentIndex}"
                    aria-label="Comment options"
                    aria-haspopup="menu"
                    aria-expanded="false"
                  >
                    ${DOTS}
                  </button>


                  <div
                    class="comment-menu"
                    data-comment-menu-content="${postIndex}-${commentIndex}"
                    role="menu"
                    hidden
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-edit-comment="${postIndex}"
                      data-comment-index="${commentIndex}"
                    >
                      Edit
                    </button>


                    <button
                      type="button"
                      class="delete-option"
                      role="menuitem"
                      data-delete-comment="${postIndex}"
                      data-comment-index="${commentIndex}"
                    >
                      Delete
                    </button>
                  </div>


                </div>
              ` : ""}


            </div>


            <p>${esc(comment.text)}</p>
          </div>


          <!-- Comment reaction controls -->
          <div class="comment-actions">


            <button
              type="button"
              class="comment-react-trigger"
              data-comment-picker="${postIndex}"
              data-comment-index="${commentIndex}"
              aria-label="React to comment"
            >
              React
            </button>


            <!-- Google Meet-style emoji picker -->
            <div
              class="comment-reaction-picker"
              data-picker-content="${postIndex}-${commentIndex}"
              hidden
            >
              ${MEET_REACTIONS.map(emoji => `
                <button
                  type="button"
                  data-comment-react="${postIndex}"
                  data-comment-index="${commentIndex}"
                  data-emoji="${emoji}"
                  aria-label="React with ${emoji}"
                >
                  ${emoji}
                </button>
              `).join("")}
            </div>


            <!-- Selected reactions and their counts -->
            ${reactionButtons}


          </div>
        </div>
      </div>
    `;
  }).join("");


  return `
    <div class="post-comments">


      <div class="comments-heading">
        <strong>Comments</strong>
        <span>${post.comments.length}</span>
      </div>


      <!-- Existing comments -->
      <div class="comments-list">
        ${comments || `
          <p class="comments-empty">
            No comments yet. Start the conversation!
          </p>
        `}
      </div>


      <!-- Add a new comment -->
      <div class="comment-input-area">


        ${avatarHtml((state.user && state.user.name) || "You", state.user && state.user.avatar, "comment-avatar you-avatar")}


        <textarea
          rows="1"
          data-comment-input="${postIndex}"
          placeholder="Write a comment..."
          aria-label="Write a comment"
        ></textarea>


        <button
          type="button"
          class="comment-send"
          data-comment-submit="${postIndex}"
          aria-label="Send comment"
        >
          ➤
        </button>


      </div>
    </div>
  `;
}





const CW_ICON = {
  assignment: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>',
  quiz: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm-1.5 14.5L7 14l1.4-1.4 2.1 2.1 5.1-5.1L17 11l-6.5 6.5z"/></svg>',
  question: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-6 15h-2v-2h2v2zm2.1-7.8c-.4.6-1 .9-1.5 1.4-.4.4-.6.8-.6 1.4h-2c0-1 .3-1.6.9-2.2.5-.5 1.1-.8 1.4-1.2.3-.4.3-1.2-.3-1.6-.7-.5-1.7-.2-2 .6l-1.8-.7C10 7.5 11.4 7 12.4 7c1.9 0 3.2 1.1 3.2 2.5 0 .3-.1.5-.5.7z"/></svg>',
  material: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M18 2H7a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h12a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1h-1zM9 4h6v6l-3-1.8L9 10V4z"/></svg>',
  reuse: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>',
  topic: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3 5v14h18V5H3zm5 12H5v-3h3v3zm0-5H5V9h3v3zm11 5H10v-3h9v3zm0-5H10V9h9v3z"/></svg>'
};

const CW_LABEL = {
  assignment: "Assignment",
  quiz: "Quiz assignment",
  question: "Question",
  material: "Material"
};


function classView(c) {
  const isCreator = c.teacher === "You";

  const names = { stream: "Stream", classwork: "Classwork", people: "People" };
  names.grades = "Grades";


  let body = "";


  if (state.tab === "stream") {
    const announcements = c.canPost === false ? "" : `
      <div class="stream-top">
        <button class="ann-btn" id="newAnn" type="button">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
          New announcement
        </button>
      </div>`;

    const feedItems = [
      ...(c.posts || []).map((p, postIndex) => ({ ...p, feedType: "post", feedTime: p.time, postIndex })),
      ...(c.work || []).map(w => ({ ...w, feedType: "work", streamKind: w.type || "assignment", feedTime: w.posted })),
      ...(c.materials || []).map(w => ({ ...w, feedType: "work", streamKind: "material", feedTime: w.posted }))
    ].sort((a, b) => new Date(b.feedTime || 0) - new Date(a.feedTime || 0));

    const feedCards = feedItems.map(item => {
      if (item.feedType === "post") {
        const p = item;
        const i = item.postIndex;
        if (!Array.isArray(p.comments)) p.comments = [];
        return `
          <article class="panel stream-post">
            <div class="stream-post-head" style="display:flex;align-items:center;gap:8px;">
              ${avatarHtml(p.who === "You" ? ((state.user && state.user.name) || "You") : p.who, avatarUrlFor(c, p.who), "stream-av")}
              <div><b>${esc(p.who)}</b><small>${fmt(p.time)}</small></div>
              ${p.who === "You" ? `
                <div style="position:relative;margin-left:auto;">
                  <button class="icon" type="button" data-post-menu="${i}" aria-label="Post options" aria-expanded="false">${DOTS}</button>
                  <div data-post-menu-content="${i}" hidden style="position:absolute;right:0;top:44px;z-index:3;min-width:140px;padding:6px;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.18);">
                    <button type="button" data-editpost="${i}" style="display:block;width:100%;padding:9px 12px;border:0;border-radius:6px;background:none;color:inherit;text-align:left;">Edit post</button>
                    <button type="button" data-delete-post="${i}" style="display:block;width:100%;padding:9px 12px;border:0;border-radius:6px;background:none;color:var(--danger);text-align:left;">Delete post</button>
                  </div>
                </div>` : ""}
            </div>
            <div class="post-body">${postHtml(p.text)}</div>
            ${filesHtml(p.files)}
            ${postReactionBar(p, i)}
            ${commentSection(p, i)}
          </article>`;
      }

      const w = item;
      const isMaterial = w.streamKind === "material";

      if (isCreator) {
        const me = (state.user && state.user.name) || "You";
        const what = isMaterial ? "material" : (w.streamKind === "quiz" ? "quiz assignment" : w.streamKind === "question" ? "question" : "assignment");
        return `
          <button type="button" class="stream-compact" data-open-assignment="${c.id}:${w.id}">
            <span class="stream-compact-ico" style="background:${COLORS[c.color]}">${CW_ICON[isMaterial ? "material" : (w.streamKind || "assignment")] || CW_ICON.assignment}</span>
            <span class="stream-compact-text">
              <b>${esc(me)}</b> posted a new ${what}: ${esc(w.title)}
              <small>${esc(fmt(w.posted))}</small>
            </span>
          </button>`;
      }

      return `
        <article class="panel stream-work-card">
          <div class="stream-work-head">
            <span class="stream-work-icon">${isMaterial ? "▤" : "▣"}</span>
            <div class="stream-work-heading">
              <b>${esc(w.title)}</b>
              <small>${esc(CW_LABEL[w.streamKind] || "Classwork")} · ${esc(fmt(w.posted))}</small>
            </div>
            ${!isMaterial && w.points != null ? `<span class="stream-points">${esc(w.points)} points</span>` : ""}
          </div>
          ${w.instructions ? `<div class="stream-work-instructions">${postHtml(w.instructions)}</div>` : ""}
          ${filesHtml(w.files)}
          <div class="stream-work-meta">
            ${!isMaterial ? `<span>${esc(dueText(w))}</span>` : `<span>Posted to Classwork</span>`}
            <button type="button" class="link-btn" data-open-assignment="${c.id}:${w.id}">View ${isMaterial ? "material" : "assignment"}</button>
          </div>
          ${!isCreator && !isMaterial ? studentYourWork(c, w) : ""}
        </article>`;
    }).join("");

    body = announcements + (feedCards
      ? feedCards
      : `<div class="stream-card"><div><h2>This is where you can talk to your class</h2><p>Announcements and classwork shared by your teacher will appear here.</p></div></div>`);

    if (isCreator) {
      const soon = (c.work || [])
        .filter(w => w.due && new Date(w.due) > new Date())
        .sort((a, b) => new Date(a.due) - new Date(b.due))
        .slice(0, 3);

      body = `
        <div class="stream-grid">
          <aside class="stream-side">
            <div class="side-card">
              <div class="side-card-head"><b>Class code</b>
                <button type="button" class="icon" data-copy-code="${esc(c.code)}" aria-label="Copy class code" title="Copy class code">&#10697;</button>
              </div>
              <p class="side-code">${esc(c.code)}</p>
            </div>
            <div class="side-card">
              <b>Upcoming</b>
              ${soon.length
                ? `<ul class="side-upcoming">${soon.map(w => `<li><button type="button" class="link-btn" data-open-assignment="${c.id}:${w.id}">${esc(w.title)}</button><small>${esc(dueText(w))}</small></li>`).join("")}</ul>`
                : `<p class="muted">No work due soon</p>`}
              <button type="button" class="link-btn side-all" data-open="${c.id}" data-tab="classwork">View all</button>
            </div>
          </aside>
          <div class="stream-feed">${body}</div>
        </div>`;
    }

  } else if (state.tab === "classwork") {


    const mine = c.teacher === "You";
    const topics = c.topics || [];

    const items = [
      ...c.work.map((w, i) => ({ w, i, kind: w.type || "assignment" })),
      ...(c.materials || []).map(w => ({ w, i: -1, kind: "material" }))
    ].sort((a, b) => b.w.id - a.w.id);

    const card = ({ w, i, kind }) => {
      const isWork = kind !== "material";

      const posted = (w.posted ? "Posted " + fmt(w.posted) : "") +
        (isWork && w.points != null ? " \u2022 " + w.points + " points" : "");

      return `
      <li class="cw-card${!mine && isWork && w.done ? " done" : ""}">
        <i class="cw-ico" style="background:${COLORS[c.color]}">${CW_ICON[kind] || CW_ICON.assignment}</i>

        <details class="cw-main">
          <summary>
            <span class="cw-title">${esc(w.title)}</span>
            <span class="cw-due">${isWork ? esc(dueText(w)) : (w.posted ? "Posted " + esc(fmt(w.posted)) : "")}</span>
          </summary>

          <div class="cw-body">
            <div class="cw-meta">
              <p class="cw-posted">${esc(posted)}</p>
              ${!mine && isWork ? studentListStatus(w) : ""}

              ${mine && isWork
                ? `<div class="rv-stats cw-stats">
                     <div><b>${w.toReview || 0}</b><span>To review</span></div>
                     <div><b>${w.assigned || 0}</b><span>Assigned</span></div>
                     <div><b>${w.graded || 0}</b><span>Graded</span></div>
                   </div>`
                : ""}
            </div>

            <p class="cw-kind">${CW_LABEL[kind] || "Assignment"}</p>

            ${w.instructions
              ? `<div class="cw-instr">${postHtml(w.instructions)}</div>`
              : `<p class="muted">No instructions.</p>`}
            ${filesHtml(w.files)}

            <div class="cw-foot">
              <button type="button" class="link-btn" data-open-assignment="${c.id}:${w.id}">${!mine && isWork ? "View instructions" : "View " + (isWork ? "assignment" : "material")}</button>
              ${mine && isWork
                ? `<button type="button" class="primary cw-review" data-wopen="${c.id}:${w.id}">Review work</button>`
                : ""}
            </div>
          </div>
        </details>

        ${mine
          ? `<button class="rv-more" type="button" data-cwmore="${w.id}" aria-haspopup="menu" aria-label="More options for ${esc(w.title)}" title="More options"><i></i><i></i><i></i></button>`
          : ""}
      </li>
    `;
    };

    const list = arr => arr.length
      ? `<ul class="cw-list">${arr.map(card).join("")}</ul>`
      : "";

    const noTopic = items.filter(x => !topics.some(t => t.id === x.w.topic));

    const noTopicBlock = noTopic.length
      ? `
        <section class="cw-topic cw-notopic">
          <div class="cw-topic-head">
            <h2>No topic</h2>
          </div>
          ${list(noTopic)}
        </section>
      `
      : "";

    const topicBlocks = topics.map(t => {
      const inTopic = items.filter(x => x.w.topic === t.id);

      if (!mine && !inTopic.length) return "";

      return `
        <section class="cw-topic">
          <div class="cw-topic-head">
            <h2>${esc(t.name)}</h2>
            ${mine
              ? `<button class="icon" type="button" data-deltopic="${t.id}" aria-label="Delete topic ${esc(t.name)}" title="Delete topic">&times;</button>`
              : ""}
          </div>
          ${inTopic.length ? list(inTopic) : `<p class="muted cw-topic-empty">Nothing in this topic yet.</p>`}
        </section>
      `;
    }).join("");

    const menu = mine ? `
      <div class="cw-top">
        <div class="cw-menu-wrap">
          <button class="primary cw-create" type="button" data-cwmenu
                  aria-haspopup="menu" aria-expanded="false">
            <span aria-hidden="true">+</span> Create
          </button>

          <div class="menu cw-menu" id="cwMenu" role="menu" hidden>
            <button type="button" role="menuitem" data-cwnew="assignment">${CW_ICON.assignment}Assignment</button>
            <button type="button" role="menuitem" data-cwnew="quiz">${CW_ICON.quiz}Quiz assignment</button>
            <button type="button" role="menuitem" data-cwnew="question">${CW_ICON.question}Question</button>
            <button type="button" role="menuitem" data-cwnew="material">${CW_ICON.material}Material</button>
            <button type="button" role="menuitem" data-cwnew="reuse">${CW_ICON.reuse}Reuse post</button>
            <hr>
            <button type="button" role="menuitem" data-cwnew="topic">${CW_ICON.topic}Topic</button>
          </div>
        </div>
      </div>
    ` : "";

    body = menu + (
      items.length || topics.length
        ? `<div class="cw-wrap">
             ${items.length ? `<div class="cw-collapse"><button type="button" class="link-btn" data-cwcollapse>Collapse all</button></div>` : ""}
             ${noTopicBlock}${topicBlocks}
           </div>`
        : `<div class="cw-empty">
             ${CW_ICON.assignment.replace('width="20" height="20"', 'width="96" height="96" opacity=".35"')}
             <h3>${mine ? "This is where you\u2019ll assign work" : "No classwork yet"}</h3>
             <p>${mine
               ? "You can add assignments and other work for the class, then organize it into topics."
               : "Your teacher hasn\u2019t assigned any work yet."}</p>
           </div>`
    );


  } else if (state.tab === "grades" && isCreator) {
    body = gradebookHtml(c);

  } else if (state.tab === "grades") {
    body = studentGradesHtml(c);

  } else {

    const ids = c.ids || {};
    const me = (state.user && state.user.name) || "You";

    const avatar = n => avatarHtml(n === "You" ? me : n, n === "You" ? (state.user && state.user.avatar) : (c.avatars || {})[n], "ppl-av");

    const teachers = c.people.teachers.map(n => `
      <li class="ppl-row">${avatar(n)}<span class="ppl-name">${esc(n === "You" ? me : n)}</span></li>`).join("");

    const studentRows = c.people.students.map(n => `
      <li class="ppl-row">
        ${avatar(n)}<span class="ppl-name">${esc(n)}</span>
        ${isCreator && (c.muted || {})[n] ? `<span class="ppl-muted" style="margin-left:8px;font-size:12px;opacity:.7">Muted</span>` : ""}
        ${isCreator && ids[n] ? `<button type="button" class="icon ppl-more" data-student-menu="${ids[n]}" data-name="${esc(n)}" aria-haspopup="menu" aria-label="Options for ${esc(n)}" title="More options">${DOTS}</button>` : ""}
      </li>`).join("");

    const count = c.people.students.length;

    body = `
      <div class="ppl">
        <div class="ppl-head"><h2>Teachers</h2></div>
        <ul class="ppl-list">${teachers}</ul>

        <div class="ppl-head"><h2>${isCreator ? "Students" : "Classmates"}</h2>
          <span class="ppl-count">${count} ${isCreator ? "student" : "classmate"}${count === 1 ? "" : "s"}</span>
        </div>
        ${count
          ? `<ul class="ppl-list">${studentRows}</ul>`
          : `<p class="muted">${isCreator
              ? `No students yet. Share the class code ${esc(c.code)} so others can join.`
              : `No classmates yet. Share the class code ${esc(c.code)} so others can join.`}</p>`}
      </div>
    `;
  }


  const schedule = [c.day, c.time].filter(Boolean).join(" ");

  const details = [c.subject, c.levels, c.room ? "Room " + c.room : "", schedule]
    .filter(Boolean)
    .map(x => esc(x))
    .join(", ");

  return `
    <div class="hero spine" style="--c:${COLORS[c.color]}">


      <h1>${esc(c.name)}</h1>


      <p>${esc(c.section)}, ${esc(c.teacher)}</p>

      ${details ? `<p>${details}</p>` : ""}


      <p>
        Class code: <b>${esc(c.code)}</b>
      </p>


      <div class="acts">
        <button class="ghost" data-pin="${c.id}">
          ${c.pinned ? "Unpin class" : "Pin class"}
        </button>


        <button class="ghost" data-archive="${c.id}">
          Archive class
        </button>


        <button class="icon kebab" data-kebab="${c.id}"
          aria-label="Class options" aria-haspopup="menu">
          ${DOTS}
        </button>
      </div>
    </div>


    <div class="tabs">
      ${Object.keys(names).map(t => `
        <button data-tab="${t}" class="${state.tab === t ? "active" : ""}">
          ${names[t]}
        </button>
      `).join("")}
    </div>


    ${body}
  `;
}





function todoView() {
  const key = t => t.w.due ? +new Date(t.w.due) : Infinity;


  const all = active()
    .filter(c => c.teacher !== "You")
    .flatMap(c => c.work.map((w, i) => ({ w, i, c })))
    .sort((a, b) => key(a) - key(b));


  const rows = a => `
    <ul class="work">
      ${a.map(t => workRow(t.w, t.i, t.c, true)).join("")}
    </ul>
  `;


  const todo = all.filter(t => !t.w.done);
  const done = all.filter(t => t.w.done);


  return `
    <h1>To-do</h1>
    ${todo.length
      ? rows(todo)
      : `<div class="empty">Nothing due right now.</div>`
    }
    ${done.length
      ? `<h2>Done</h2>${rows(done)}`
      : ""
    }
  `;
}





function reviewView() {
  const mine = active().filter(c => c.teacher === "You");


  if (state.reviewClass !== "all" && !mine.some(c => String(c.id) === state.reviewClass)) {
    state.reviewClass = "all";
  }


  const picked = state.reviewClass === "all"
    ? mine
    : mine.filter(c => String(c.id) === state.reviewClass);


  const all = picked
    .flatMap(c => c.work.map(w => ({ w, c })))
    .sort((a, b) => new Date(b.w.posted || 0) - new Date(a.w.posted || 0));


  const n = x => x.w.toReview || 0;


  const reviewed = all.filter(x => x.w.reviewed);
  const open = all.filter(x => !x.w.reviewed);
  const progress = open.filter(x => n(x) === 0);
  const toReview = open.filter(x => n(x) > 0);

  const newNoDue = progress.filter(x => !x.w.due);
  const wip = progress.filter(x => x.w.due);

  const reviewList = all.filter(x => toReview.includes(x) || newNoDue.includes(x));


  const posted = iso => {
    if (!iso) return "";
    const days = Math.round(
      (new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5
    );
    return days <= 0 ? "Today" : days === 1 ? "Yesterday"
      : new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
  };


  const row = x => `
    <li class="rv-row">
      <i class="rv-ico" style="background:${COLORS[x.c.color]}">&#128203;</i>
      <button class="rv-title" data-wopen="${x.c.id}:${x.w.id}">
        <span>${esc(x.w.title)}</span>
        <small>${esc(x.c.name)} &bull; Posted ${posted(x.w.posted)}</small>
      </button>
      <div class="rv-stats">
        <div><b>${x.w.toReview || 0}</b><span>To review</span></div>
        <div><b>${x.w.assigned || 0}</b><span>Assigned</span></div>
        <div><b>${x.w.graded || 0}</b><span>Graded</span></div>
      </div>
      <button class="rv-more" data-rvmenu="${x.c.id}:${x.w.id}" aria-haspopup="menu" aria-label="More options" title="More options">
        <i></i><i></i><i></i>
      </button>
    </li>
  `;


  const rvSection = (title, items) => {
    const open = !state.rvClosed[title];

    return `
      <section class="rv-group">
        <button class="rv-ghead" data-rvgroup="${esc(title)}" aria-expanded="${open}">
          <h2>${esc(title)}</h2>
          <span class="rv-count">${items.length}</span>
          <span class="rv-chev" aria-hidden="true"></span>
        </button>
        ${open ? `<ul class="rv-list">${items.map(row).join("")}</ul>` : ""}
      </section>
    `;
  };


  const rvBoxed = (title, items, extra = "") =>
    `<div class="rv-box ${extra}">${rvSection(title, items)}</div>`;


  const group = list => {
    const nodue = list.filter(x => !x.w.due);
    const dated = list.filter(x => x.w.due)
      .sort((a, b) => new Date(a.w.due) - new Date(b.w.due));


    const byDay = {};
    dated.forEach(x => {
      const k = "Due " + fmt(x.w.due);
      (byDay[k] = byDay[k] || []).push(x);
    });


    const sec = (title, items) => rvSection(title, items);


    return (nodue.length ? rvBoxed("No due date", nodue) : "") +
      Object.entries(byDay).map(([k, v]) => sec(k, v)).join("");
  };


  const isReview = state.reviewTab === "review";
  

  const select = `
    <select class="rv-select" id="reviewClass" aria-label="Filter by class">
      <option value="all"${state.reviewClass === "all" ? " selected" : ""}>All classes</option>
      ${mine.map(c => `<option value="${c.id}"${String(c.id) === state.reviewClass ? " selected" : ""}>${esc(c.name)}</option>`).join("")}
    </select>
  `;


  return `
    <h1>${isReview ? "To review" : "Reviewed"}</h1>
    <div class="tabs">
      <button data-rtab="review" class="${isReview ? "active" : ""}">To review</button>
      <button data-rtab="reviewed" class="${!isReview ? "active" : ""}">Reviewed</button>
    </div>
    <div class="rv">
      ${select}
      ${mine.length === 0
        ? `<div class="empty"><p>Create a class to start reviewing student work.</p></div>`
        : (isReview
            ? (reviewList.length
                ? group(reviewList)
                : rvBoxed("No due date", [])) +
              rvBoxed("Work in progress", wip, "rv-wipbox")
            : (reviewed.length
                ? group(reviewed)
                : `<div class="empty"><p>No reviewed work yet.</p></div>`))}
    </div>
  `;
}





function assignmentDetailView() {
  const cls = current();
  const workId = +state.tab;
  const work = cls && [...(cls.work || []), ...(cls.materials || [])].find(w => w.id === workId);

  if (!cls || !work) {
    return `<div class="empty"><p>This classwork is no longer available.</p><button class="ghost" data-open="${state.id}" data-tab="classwork">Back to Classwork</button></div>`;
  }

  const isTeacher = cls.teacher === "You";
  const isMaterial = (work.type || "assignment") === "material";
  const titleKind = CW_LABEL[work.type || "assignment"] || "Assignment";
  const meta = [
    titleKind,
    work.due ? dueText(work) : (isMaterial ? "Learning material" : "No due date"),
    !isMaterial && work.points != null ? `${work.points} points` : ""
  ].filter(Boolean).join(" · ");

  const teacherPanel = isTeacher && !isMaterial ? `
    <aside class="assignment-side-card">
      <div class="assignment-side-head"><b>Student work</b><span class="stream-status">Assigned</span></div>
      <div class="rv-stats assignment-counts">
        <div><b>${work.toReview || 0}</b><span>Turned in</span></div>
        <div><b>${work.assigned || 0}</b><span>Assigned</span></div>
        <div><b>${work.graded || 0}</b><span>Graded</span></div>
      </div>
      <button type="button" class="primary" data-wopen="${cls.id}:${work.id}">View student work</button>
    </aside>` : "";

  if (!isMaterial) cwLoadThreads(cls, work, isTeacher);

  const studentPanel = !isTeacher && !isMaterial ? `
    <aside class="assignment-side">
      <div class="assignment-side-card assignment-your-work">
        ${studentYourWork(cls, work)}
      </div>
      ${privateCommentsCard(cls, work)}
    </aside>` : "";

  const scoreLine = !isTeacher && !isMaterial && work.submissionStatus === "returned" && work.grade != null
    ? `<p class="assignment-score">${esc(work.grade)}${work.points != null ? "/" + esc(work.points) : ""}</p>`
    : "";

  return `
    <div class="assignment-detail">
      <div class="assignment-detail-top">
        <button type="button" class="link-btn" data-open="${cls.id}" data-tab="classwork">← Classwork</button>
        <span>${esc(cls.name)}</span>
      </div>
      <div class="assignment-detail-grid">
        <article class="panel assignment-detail-main">
          <div class="assignment-detail-title">
            <i class="cw-ico" style="background:${COLORS[cls.color]}">${CW_ICON[work.type || "assignment"] || CW_ICON.assignment}</i>
            <div><h1>${esc(work.title)}</h1><p>${esc(meta)}</p></div>
          </div>
          <div class="assignment-detail-author">
            <span>${esc(cls.teacher === "You" ? "You" : cls.teacher)}</span>
            <small>Posted ${esc(fmt(work.posted))}</small>
          </div>
          ${scoreLine}
          <section class="assignment-instructions">
            <h2>Instructions</h2>
            ${work.instructions ? `<div class="cw-instr">${postHtml(work.instructions)}</div>` : `<p class="muted">No instructions provided.</p>`}
          </section>
          ${filesHtml(work.files)}
          ${isTeacher ? `<div class="assignment-detail-actions"><button type="button" class="ghost" data-open="${cls.id}" data-tab="classwork">Back to Classwork</button></div>` : ""}
          ${!isMaterial ? classCommentsBlock(work) : ""}
        </article>
        ${studentPanel || teacherPanel || ""}
      </div>
    </div>`;
}






function studentGradesHtml(c) {
  const items = (c.work || []).filter(w => (w.type || "assignment") !== "material")
    .sort((a, b) => new Date(b.posted || 0) - new Date(a.posted || 0));

  if (!items.length) return `<div class="empty"><p>No classwork yet.</p></div>`;

  const scored = items.filter(w => w.submissionStatus === "returned" && w.grade != null && w.points != null && w.points > 0);
  const got = scored.reduce((s, w) => s + w.grade, 0);
  const max = scored.reduce((s, w) => s + w.points, 0);
  const pct = max > 0 ? Math.round(got / max * 1000) / 10 : null;
  const num = x => Math.round(x * 100) / 100;

  const rows = items.map(w => {
    const returned = w.submissionStatus === "returned";
    const hasGrade = returned && w.grade != null;
    const state_ = hasGrade ? "Graded" : studentSubmissionStatus(w);
    const score = hasGrade
      ? `<b>${esc(num(w.grade))}</b><span>${w.points != null ? "/" + esc(w.points) : ""}</span>`
      : `<em>${w.points != null ? "\u2014/" + esc(w.points) : "No grade"}</em>`;
    return `
      <li class="sg-row">
        <button type="button" class="sg-main" data-open-assignment="${c.id}:${w.id}">
          <span class="sg-title">${esc(w.title)}</span>
          <small>${esc(dueText(w))} &bull; ${esc(state_)}</small>
        </button>
        <span class="sg-score">${score}</span>
      </li>`;
  }).join("");

  return `
    <div class="sg">
      <div class="sg-summary">
        <div><small>Overall</small><b>${pct === null ? "\u2014" : pct + "%"}</b></div>
        <div><small>Points</small><b>${scored.length ? esc(num(got)) + " / " + esc(num(max)) : "\u2014"}</b></div>
        <div><small>Graded</small><b>${scored.length} of ${items.length}</b></div>
      </div>
      <p class="muted sg-note">Scores appear here after your teacher returns your work.</p>
      <ul class="sg-list">${rows}</ul>
    </div>`;
}


function gradebookHtml(c) {
  if (!state.gb || state.gb.id !== c.id) {
    const id = c.id;
    state.gb = { id, loading: true, error: "", data: null, sort: "last" };
    api(`class_grades&class_id=${id}`).then(res => {
      if (!state.gb || state.gb.id !== id) return;
      state.gb.data = res;
      state.gb.loading = false;
      render();
    }).catch(ex => {
      if (!state.gb || state.gb.id !== id) return;
      state.gb.loading = false;
      state.gb.error = ex.message;
      render();
    });
  }

  const g = state.gb;
  if (g.loading) return `<p class="hint gb-msg">Loading grades...</p>`;
  if (g.error) return `<p class="err gb-msg">${esc(g.error)}</p>`;

  const { work, students, grades } = g.data;
  if (!work.length) return `<div class="empty"><p>No assignments yet. Grades appear here once you assign work.</p></div>`;

  const lastName = n => (n.trim().split(/\s+/).pop() || "").toLowerCase();
  const list = [...students].sort((a, b) =>
    g.sort === "first" ? a.name.localeCompare(b.name) : lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name));

  const avg = w => {
    const v = students.map(s => (grades[s.id] || {})[w.id]).filter(x => x !== undefined && x !== null);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) / 100 : "";
  };

  const dueShort = w => w.due ? new Date(w.due).toLocaleDateString([], { month: "short", day: "numeric" }) : "No due date";

  const head = work.map(w => `
    <th class="gb-col">
      <small class="gb-due">${esc(dueShort(w))}</small>
      <button type="button" class="link-btn gb-title" data-wopen="${c.id}:${w.id}">${esc(w.title)}</button>
      <small class="gb-out">${w.points != null ? "out of " + esc(w.points) : "No points"}</small>
    </th>`).join("");

  const rows = list.map(s => `
    <tr>
      <th class="gb-name"><span class="ppl-av">${esc((s.name || "?").charAt(0).toUpperCase())}</span>${esc(s.name)}</th>
      ${work.map(w => {
        const v = (grades[s.id] || {})[w.id];
        return `<td><input type="number" min="0" ${w.points != null ? `max="${w.points}"` : ""} step="any" class="gb-cell"
                  data-gb-s="${s.id}" data-gb-w="${w.id}" value="${v === undefined || v === null ? "" : v}" aria-label="${esc(s.name)} - ${esc(w.title)}"></td>`;
      }).join("")}
    </tr>`).join("");

  return `
    <div class="gb">
      <div class="gb-bar">
        <select class="rv-select" id="gbSort" aria-label="Sort students">
          <option value="last"${g.sort === "last" ? " selected" : ""}>Sort by last name</option>
          <option value="first"${g.sort === "first" ? " selected" : ""}>Sort by first name</option>
        </select>
      </div>
      <div class="gb-scroll">
        <table class="gb-table">
          <thead><tr><th class="gb-corner"></th>${head}</tr></thead>
          <tbody>
            <tr class="gb-avg"><th class="gb-name"><span aria-hidden="true">&#128101;</span> Class average</th>
              ${work.map(w => `<td>${esc(avg(w))}</td>`).join("")}</tr>
            ${rows || `<tr><td class="muted" colspan="${work.length + 1}">No students yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

document.addEventListener("change", e => {
  const el = e.target;
  if (!el || !state.gb) return;

  if (el.id === "gbSort") {
    state.gb.sort = el.value;
    render();
    return;
  }

  if (el.classList && el.classList.contains("gb-cell")) {
    const sid = +el.dataset.gbS, wid = +el.dataset.gbW;
    const raw = el.value.trim();
    const g = state.gb;
    api("set_grade", { coursework_id: wid, student_id: sid, grade: raw === "" ? null : raw })
      .then(res => {
        if (!g.data.grades[sid]) g.data.grades[sid] = {};
        if (res.grade === null) delete g.data.grades[sid][wid]; else g.data.grades[sid][wid] = res.grade;
        state.ws = null;
        render();
      })
      .catch(ex => {
        const old = (g.data.grades[sid] || {})[wid];
        el.value = old === undefined ? "" : old;
        fail(ex);
      });
  }
});

function openStudentMenu(btn) {
  const c = current();
  const name = btn.dataset.name;
  const id = btn.dataset.studentMenu;
  const m = $("#cmenu");
  if (!c || !m) return;

  const r = btn.getBoundingClientRect();
  const isMuted = !!(c.muted || {})[name];
  const item = (act, label) =>
    `<button role="menuitem" data-sm="${act}" data-sid="${id}" data-name="${esc(name)}">${label}</button>`;

  m.innerHTML =
    item("remove", "Remove") +
    item("mute", (isMuted ? "Unmute " : "Mute ") + esc(name));

  m.hidden = false;
  m.style.top = r.bottom + 4 + "px";
  m.style.left = Math.max(
    8,
    Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)
  ) + "px";

  m.querySelector("button").focus();
}

document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("button");
  if (!b) return;

  if (b.dataset.studentMenu) {
    openStudentMenu(b);
    return;
  }

  if (b.dataset.sm) {
    const c = current();
    const name = b.dataset.name;
    const sid = +b.dataset.sid;
    const act = b.dataset.sm;
    $("#cmenu").hidden = true;
    if (!c) return;

    if (act === "remove") {
      if (!confirm("Remove " + name + " from this class?")) return;
      api("remove_student", { class_id: c.id, user_id: sid }).then(res => {
        const i = state.classes.findIndex(x => x.id === c.id);
        if (i !== -1 && res.class) state.classes[i] = res.class;
        state.gb = null;
        render();
      }).catch(fail);

    } else if (act === "mute") {
      const mute = !(c.muted || {})[name];
      api("mute_student", { class_id: c.id, user_id: sid, muted: mute }).then(res => {
        const i = state.classes.findIndex(x => x.id === c.id);
        if (i !== -1 && res.class) state.classes[i] = res.class;
        render();
      }).catch(fail);
    }
    return;
  }

  if (b.dataset.copyCode) {
    const code = b.dataset.copyCode;
    (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => {
      b.textContent = "\u2713";
      setTimeout(() => { b.innerHTML = "&#10697;"; }, 1200);
    }).catch(() => { prompt("Class code:", code); });

  } else if (b.dataset.rmStudent) {
    const c = current();
    if (!c || !confirm("Remove " + b.dataset.name + " from this class?")) return;
    api("remove_student", { class_id: c.id, user_id: +b.dataset.rmStudent }).then(res => {
      const i = state.classes.findIndex(x => x.id === c.id);
      if (i !== -1 && res.class) state.classes[i] = res.class;
      state.gb = null;
      render();
    }).catch(fail);
  }
});


function studentListStatus(w) {
  const status = studentSubmissionStatus(w);
  const good = w.submissionStatus === "returned" || status === "Turned in";
  const bad = status === "Late" || status === "Turned in late";
  const score = w.submissionStatus === "returned" && w.grade != null
    ? `<b class="cw-score">${esc(w.grade)}${w.points != null ? "/" + esc(w.points) : ""}</b>` : "";
  return `<p class="cw-status ${good ? "is-turned" : bad ? "is-late" : ""}">${score}<span>${esc(status)}</span></p>`;
}

function cwcDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function cwcAvatar(c) {
  return avatarHtml(c.who, c.avatar, "cwc-av", c.initials || c.who || "?");
}

function cwcItem(c) {
  return `
    <li class="cwc-item">
      ${cwcAvatar(c)}
      <div class="cwc-body">
        <p class="cwc-head"><b>${esc(c.mine ? c.who + " (You)" : c.who)}</b><small>${esc(cwcDate(c.time))}</small></p>
        <p class="cwc-text">${esc(c.text).replace(/\n/g, "<br>")}</p>
      </div>
    </li>`;
}

function cwLoadThreads(cls, work, isTeacher) {
  if (!state.cwc || state.cwc.id !== work.id) {
    const id = work.id;
    state.cwc = { id, loading: true, error: "", comments: [], draft: "", sending: false };
    api(`cw_comments&coursework_id=${id}`).then(res => {
      if (!state.cwc || state.cwc.id !== id) return;
      state.cwc.comments = res.comments;
      state.cwc.loading = false;
      render();
    }).catch(ex => {
      if (!state.cwc || state.cwc.id !== id) return;
      state.cwc.loading = false;
      state.cwc.error = ex.message;
      render();
    });
  }

  if (!isTeacher && (!state.pcs || state.pcs.id !== work.id)) {
    const id = work.id;
    state.pcs = { id, loading: true, error: "", comments: [], draft: "", sending: false };
    api(`private_comments&coursework_id=${id}`).then(res => {
      if (!state.pcs || state.pcs.id !== id) return;
      state.pcs.comments = res.comments;
      state.pcs.loading = false;
      render();
    }).catch(ex => {
      if (!state.pcs || state.pcs.id !== id) return;
      state.pcs.loading = false;
      state.pcs.error = ex.message;
      render();
    });
  }
}

function classCommentsBlock(work) {
  const k = state.cwc;
  if (!k || k.id !== work.id) return "";
  const n = k.comments.length;
  return `
    <section class="cwc">
      <h2 class="cwc-title"><span aria-hidden="true">&#128101;</span> ${n} class comment${n === 1 ? "" : "s"}</h2>
      ${k.loading ? `<p class="muted">Loading comments...</p>` : ""}
      ${k.error ? `<p class="err">${esc(k.error)}</p>` : ""}
      <ul class="cwc-list">${k.comments.map(cwcItem).join("")}</ul>
      <div class="cwc-compose">
        <span class="cwc-av me">${esc((state.user && state.user.initials) || "ME")}</span>
        <textarea rows="1" class="cwc-input" data-cwc-input placeholder="Add class comment..." aria-label="Add class comment">${esc(k.draft)}</textarea>
        <button type="button" class="icon cwc-send" data-cwc-send aria-label="Post class comment" ${k.sending ? "disabled" : ""}>&#10148;</button>
      </div>
    </section>`;
}

function privateCommentsCard(cls, work) {
  const k = state.pcs;
  if (!k || k.id !== work.id) return "";
  return `
    <div class="assignment-side-card cwc-private">
      <h3 class="cwc-title"><span aria-hidden="true">&#128100;</span> Private comments</h3>
      ${k.loading ? `<p class="muted">Loading...</p>` : ""}
      ${k.error ? `<p class="err">${esc(k.error)}</p>` : ""}
      <ul class="cwc-list">${k.comments.map(cwcItem).join("")}</ul>
      <div class="cwc-compose">
        <textarea rows="1" class="cwc-input" data-pc-input placeholder="Add comment to ${esc(cls.teacher)}" aria-label="Add private comment">${esc(k.draft)}</textarea>
        <button type="button" class="icon cwc-send" data-pc-send aria-label="Send private comment" ${k.sending ? "disabled" : ""}>&#10148;</button>
      </div>
    </div>`;
}

function cwPostComment(kind) {
  const k = kind === "pc" ? state.pcs : state.cwc;
  if (!k || k.sending) return;
  const text = k.draft.trim();
  if (!text) return;

  const id = k.id;
  k.sending = true;
  api(kind === "pc" ? "private_comment_add" : "cw_comment_add", { coursework_id: id, text }).then(res => {
    const cur = kind === "pc" ? state.pcs : state.cwc;
    if (!cur || cur.id !== id) return;
    cur.comments.push(res.comment);
    cur.draft = "";
    cur.sending = false;
    render();
  }).catch(ex => {
    k.sending = false;
    render();
    fail(ex);
  });
}

document.addEventListener("input", e => {
  const el = e.target;
  if (!el || !el.matches) return;
  if (el.matches("[data-cwc-input]") && state.cwc) state.cwc.draft = el.value;
  if (el.matches("[data-pc-input]") && state.pcs) state.pcs.draft = el.value;
  if (el.matches("[data-cwc-input],[data-pc-input]")) {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  }
});

document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.shiftKey || !e.target || !e.target.matches) return;
  if (e.target.matches("[data-cwc-input]")) { e.preventDefault(); cwPostComment("cwc"); }
  else if (e.target.matches("[data-pc-input]")) { e.preventDefault(); cwPostComment("pc"); }
});

document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("button");
  if (!b) return;
  if (b.dataset.cwcSend !== undefined) cwPostComment("cwc");
  else if (b.dataset.pcSend !== undefined) cwPostComment("pc");
});



const WS_LABEL = { assigned: "Assigned", turned_in: "Turned in", returned: "Returned" };


const wsInitials = s => esc(s.initials || (s.name || "?").slice(0, 2).toUpperCase());


function wsSyncCounts(w) {
  const list = state.ws.students;

  w.toReview = list.filter(s => s.status === "turned_in").length;
  w.assigned = list.filter(s => s.status === "assigned").length;
  w.graded   = list.filter(s => s.status === "returned").length;
}


function workDetailView() {
  const cls = current();
  const wid = +state.tab;
  const w = cls && cls.work.find(x => x.id === wid);

  if (!cls || !w || cls.teacher !== "You") {
    return `
      <div class="empty">
        <p>This classwork is not available.</p>
        <button class="ghost" data-wback>Back to To review</button>
      </div>`;
  }

  if (!state.ws || state.ws.id !== wid) {
    state.ws = {
      id: wid, loading: true, error: "", students: [],
      sel: new Set(), filter: "all", sort: "status", tab: "students"
    };

    api(`work_students&coursework_id=${wid}`).then(res => {
      if (!state.ws || state.ws.id !== wid) return;

      state.ws.students = res.students;
      state.ws.loading = false;
      wsSyncCounts(w);
      render();
    }).catch(ex => {
      if (!state.ws || state.ws.id !== wid) return;

      state.ws.loading = false;
      state.ws.error = ex.message;
      render();
    });
  }

  const ws = state.ws;
  const pts = w.points;

  const head = `
    <div class="ws-head">
      <button class="icon" data-wback aria-label="Back to To review">&larr;</button>
      <i class="rv-ico" style="background:${COLORS[cls.color]}">&#128203;</i>
      <div class="ws-title">
        <h1>${esc(w.title)}</h1>
        <small>${esc(cls.name)}</small>
      </div>
    </div>
    <div class="tabs">
      <button data-wtab="instructions" class="${ws.tab === "instructions" ? "active" : ""}">Instructions</button>
      <button data-wtab="students" class="${ws.tab === "students" ? "active" : ""}">Student work</button>
    </div>`;

  if (ws.tab === "instructions") {
    return `<div class="ws">${head}
      <div class="ws-instr">
        <p class="ws-author">${esc((state.user && state.user.name) || "You")} &bull; ${esc(fmt(w.posted))}</p>
        <p class="ws-meta">
          ${pts == null ? "Ungraded" : pts + " points"} &nbsp;|&nbsp;
          ${w.due ? "Due " + esc(fmt(w.due)) : "No due date"}
        </p>
        ${w.instructions
          ? `<div class="ws-body">${postHtml(w.instructions)}</div>`
          : `<p class="hint">No instructions.</p>`}
        ${(cwLoadThreads(cls, w, true), classCommentsBlock(w))}
      </div>
    </div>`;
  }

  if (ws.loading) return `<div class="ws">${head}<p class="hint">Loading...</p></div>`;
  if (ws.error)   return `<div class="ws">${head}<p class="err">${esc(ws.error)}</p></div>`;

  const rank = { turned_in: 0, assigned: 1, returned: 2 };
  const list = [...ws.students].sort((a, b) =>
    ws.sort === "name"
      ? a.name.localeCompare(b.name)
      : rank[a.status] - rank[b.status] || a.name.localeCompare(b.name));

  const groups = ["turned_in", "assigned", "returned"]
    .map(st => ({ st, items: list.filter(s => s.status === st) }))
    .filter(g => g.items.length);

  const canReturn = ws.students.some(s => ws.sel.has(s.id) && s.status === "turned_in");
  const allOn = ws.students.length > 0 && ws.students.every(s => ws.sel.has(s.id));

  const leftRow = s => `
    <li class="ws-row">
      <label class="ws-who">
        <input type="checkbox" class="ws-check" data-sid="${s.id}" ${ws.sel.has(s.id) ? "checked" : ""}
               aria-label="Select ${esc(s.name)}">
        <span class="ws-av">${wsInitials(s)}</span>
        <span class="ws-name">${esc(s.name)}</span>
      </label>
      <span class="ws-score">${s.grade != null ? s.grade : (pts != null ? `<em>/${pts}</em>` : "")}</span>
    </li>`;

  const left = ws.sort === "name"
    ? `<ul class="ws-list">${list.map(leftRow).join("")}</ul>`
    : groups.map(g => `
        <h3 class="ws-group">${WS_LABEL[g.st]} <span>${g.items.length}</span></h3>
        <ul class="ws-list">${g.items.map(leftRow).join("")}</ul>`).join("");

  const shown = list.filter(s => ws.filter === "all" || s.status === ws.filter);

  const card = s => `
    <div class="ws-card">
      <div class="ws-card-top">
        <span class="ws-av">${wsInitials(s)}</span>
        <span class="ws-name">${esc(s.name)}</span>
      </div>
      <small class="ws-status ws-${s.status}">${WS_LABEL[s.status] || "Turned in"}</small>
      ${Array.isArray(s.files) && s.files.length ? filesHtml(s.files) : ""}
      ${s.status === "assigned" ? "" : `
        <label class="ws-grade">
          <input type="number" min="0" ${pts != null ? `max="${pts}"` : ""} step="any"
                 data-gsid="${s.id}" value="${s.grade ?? ""}" placeholder="Grade">
          ${pts != null ? `<span>/ ${pts}</span>` : ""}
        </label>`}
      ${wsPrivateBlock(s)}
    </div>`;

  return `
    <div class="ws">
      ${head}

      <div class="ws-bar">
        <button class="primary" data-wreturn ${canReturn ? "" : "disabled"}>Return</button>
        <span class="ws-pts">${pts == null ? "Ungraded" : pts + " points"}</span>
      </div>

      <div class="ws-cols">
        <aside class="ws-left">
          <label class="ws-all">
            <input type="checkbox" id="wsAll" ${allOn ? "checked" : ""}> All students
          </label>
          <select class="rv-select" id="wsSort" aria-label="Sort students">
            <option value="status"${ws.sort === "status" ? " selected" : ""}>Sort by status</option>
            <option value="name"${ws.sort === "name" ? " selected" : ""}>Sort by name</option>
          </select>
          ${left || `<p class="hint">No students have joined this class yet.</p>`}
        </aside>

        <section class="ws-right">
          <div class="rv-stats ws-stats">
            <div><b>${w.toReview || 0}</b><span>To review</span></div>
            <div><b>${w.assigned || 0}</b><span>Assigned</span></div>
            <div><b>${w.graded || 0}</b><span>Graded</span></div>
          </div>

          <label class="ws-accept">
            <input type="checkbox" id="wsAccept" ${w.accepting === false ? "" : "checked"}>
            <span class="ws-switch" aria-hidden="true"></span>
            <span>Accepting submissions</span>
          </label>

          <select class="rv-select" id="wsFilter" aria-label="Filter students">
            <option value="all"${ws.filter === "all" ? " selected" : ""}>All</option>
            <option value="turned_in"${ws.filter === "turned_in" ? " selected" : ""}>Turned in</option>
            <option value="assigned"${ws.filter === "assigned" ? " selected" : ""}>Assigned</option>
            <option value="returned"${ws.filter === "returned" ? " selected" : ""}>Returned</option>
          </select>

          <div class="ws-cards">${shown.map(card).join("") || `<p class="hint">Nobody here.</p>`}</div>
        </section>
      </div>
    </div>`;
}



function wsPrivateBlock(s) {
  const pc = (state.ws.pc = state.ws.pc || {})[s.id];
  if (!pc) {
    return `<button type="button" class="link-btn ws-pc-open" data-wspc-open="${s.id}">Private comments</button>`;
  }
  return `
    <div class="cwc-private ws-pc">
      <h4 class="cwc-title">Private comments</h4>
      ${pc.loading ? `<p class="muted">Loading...</p>` : ""}
      <ul class="cwc-list">${pc.comments.map(cwcItem).join("")}</ul>
      <div class="cwc-compose">
        <textarea rows="1" class="cwc-input" data-wspc-input="${s.id}" placeholder="Add comment to ${esc(s.name)}" aria-label="Private comment">${esc(pc.draft || "")}</textarea>
        <button type="button" class="icon cwc-send" data-wspc-send="${s.id}" aria-label="Send">&#10148;</button>
      </div>
    </div>`;
}

document.addEventListener("input", e => {
  const el = e.target;
  if (el && el.dataset && el.dataset.wspcInput && state.ws && state.ws.pc && state.ws.pc[el.dataset.wspcInput]) {
    state.ws.pc[el.dataset.wspcInput].draft = el.value;
  }
});

document.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey && e.target && e.target.dataset && e.target.dataset.wspcInput) {
    e.preventDefault();
    const send = document.querySelector(`[data-wspc-send="${e.target.dataset.wspcInput}"]`);
    if (send) send.click();
  }
});

document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("button");
  const ws = state.ws;
  if (!b || !ws) return;

  if (b.dataset.wspcOpen) {
    const sid = +b.dataset.wspcOpen;
    ws.pc = ws.pc || {};
    ws.pc[sid] = { loading: true, comments: [], draft: "" };
    render();
    api(`private_comments&coursework_id=${ws.id}&student_id=${sid}`).then(res => {
      if (state.ws !== ws || !ws.pc[sid]) return;
      ws.pc[sid].comments = res.comments;
      ws.pc[sid].loading = false;
      render();
    }).catch(ex => { ws.pc[sid].loading = false; render(); fail(ex); });

  } else if (b.dataset.wspcSend) {
    const sid = +b.dataset.wspcSend;
    const pc = ws.pc && ws.pc[sid];
    const text = pc && pc.draft ? pc.draft.trim() : "";
    if (!text) return;
    b.disabled = true;
    api("private_comment_add", { coursework_id: ws.id, student_id: sid, text }).then(res => {
      pc.comments.push(res.comment);
      pc.draft = "";
      render();
    }).catch(ex => { b.disabled = false; fail(ex); });
  }
});

function returnSelectedWork(btn) {
  const ws = state.ws;
  const cls = current();
  const w = cls && cls.work.find(x => x.id === ws.id);
  if (!w) return;

  const ids = ws.students.filter(s => ws.sel.has(s.id) && s.status === "turned_in").map(s => s.id);
  if (!ids.length) return;

  btn.disabled = true;

  api("return_work", { coursework_id: ws.id, student_ids: ids }).then(() => {
    ws.students.forEach(s => {
      if (ids.includes(s.id)) s.status = "returned";
    });
    ws.sel.clear();
    wsSyncCounts(w);
    render();
  }).catch(ex => {
    btn.disabled = false;
    fail(ex);
  });
}


document.addEventListener("change", e => {
  const el = e.target;
  const ws = state.ws;

  if (state.view !== "workdetail" || !ws) return;

  if (el.classList.contains("ws-check")) {
    const id = +el.dataset.sid;

    el.checked ? ws.sel.add(id) : ws.sel.delete(id);
    render();

  } else if (el.id === "wsAll") {
    ws.sel = el.checked ? new Set(ws.students.map(s => s.id)) : new Set();
    render();

  } else if (el.id === "wsAccept") {
    const cls = current();
    const w = cls && cls.work.find(x => x.id === ws.id);
    if (!w) return;
    const on = el.checked;
    api("set_accepting", { id: w.id, accepting: on })
      .then(() => { w.accepting = on; })
      .catch(ex => { el.checked = !on; fail(ex); });

  } else if (el.id === "wsSort") {
    ws.sort = el.value;
    render();

  } else if (el.id === "wsFilter") {
    ws.filter = el.value;
    render();

  } else if (el.dataset.gsid) {
    const s = ws.students.find(x => x.id === +el.dataset.gsid);
    const raw = el.value.trim();

    if (!s) return;

    api("set_grade", { coursework_id: ws.id, student_id: s.id, grade: raw === "" ? null : raw })
      .then(res => {
        s.grade = res.grade;
        state.gb = null;
        render();
      })
      .catch(ex => {
        el.value = s.grade ?? "";
        fail(ex);
      });
  }
});





const GCAL_KEY = "AIzaSyAo0PU1rJcwaBzqcy_LgKWWTffdy_q2uHQ";

const GCAL_ID = "en.philippines#holiday@group.v.calendar.google.com";

const holidayCache = {};


function monthHolidays(y, m) {
  const key = `${y}-${m}`;
  const saved = holidayCache[key];

  if (saved && (!saved.error || Date.now() - saved.at < 30000)) return saved;

  const entry = holidayCache[key] = { list: [], error: "" };

  const params = new URLSearchParams({
    key: GCAL_KEY,
    timeMin: new Date(y, m, 1).toISOString(),
    timeMax: new Date(y, m + 1, 1).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "100"
  });

  fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(GCAL_ID)}/events?${params}`)
    .then(async res => {
      const data = await res.json();

      if (!res.ok) {
        throw new Error((data.error && data.error.message) || "Error " + res.status);
      }

      entry.list = (data.items || [])
        .filter(e => e.start && e.start.date)
        .map(e => ({
          start: e.start.date,
          end: e.end && e.end.date,
          title: e.summary || "Holiday",
          observance: /^observance/i.test(e.description || "")
        }));
    })
    .catch(ex => {
      entry.error = ex.message;
      entry.at = Date.now();
      console.warn("Holidays could not be loaded:", ex.message);
    })
    .finally(() => {
      if (state.view === "calendar" && !state.q) render();
    });

  return entry;
}


function calendarView() {
  const { y, m } = state.cal;


  const first = new Date(y, m, 1);
  const days = new Date(y, m + 1, 0).getDate();
  const today = new Date();


  const items = active()
    .flatMap(c => c.work.filter(w => w.due).map(w => ({
      w, c, d: new Date(w.due)
    })))
    .filter(x =>
      x.d.getFullYear() === y &&
      x.d.getMonth() === m
    );


  const holidays = monthHolidays(y, m);
  const pad = n => String(n).padStart(2, "0");


  let cells = '<div class="day off"></div>'.repeat(first.getDay());


  for (let d = 1; d <= days; d++) {
    const chips = items
      .filter(x => x.d.getDate() === d)
      .map(x => `
        <button
          class="chip"
          style="--c:${COLORS[x.c.color]}"
          data-open="${x.c.id}"
          data-tab="classwork"
          title="${esc(x.c.name)}"
        >
          ${esc(x.w.title)}
        </button>
      `).join("");


    const date = `${y}-${pad(m + 1)}-${pad(d)}`;

    const holidayChips = holidays.list
      .filter(h => h.start === date || (h.start < date && date < h.end))
      .map(h => `
        <div
          class="chip holiday${h.observance ? " observance" : ""}"
          title="${esc(h.title)} (${h.observance ? "observance" : "holiday"})"
        >
          ${esc(h.title)}
        </div>
      `).join("");


    const isToday =
      today.getFullYear() === y &&
      today.getMonth() === m &&
      today.getDate() === d;


    cells += `
      <div class="day ${isToday ? "today" : ""}">
        <b>${d}</b>
        ${holidayChips}
        ${chips}
      </div>
    `;
  }


  return `
    <h1>Calendar</h1>


    <div class="cal-head">
      <button class="ghost" data-cal="-1" aria-label="Previous month">
        \u2039
      </button>


      <h2>
        ${first.toLocaleDateString([], {
          month: "long",
          year: "numeric"
        })}
      </h2>


      <button class="ghost" data-cal="1" aria-label="Next month">
        \u203A
      </button>
    </div>


    <div class="cal">
      ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        .map(n => `<div class="dow">${n}</div>`).join("")}


      ${cells}
    </div>

    ${holidays.error
      ? `<p class="muted" role="status">Holidays could not be loaded: ${esc(holidays.error)}</p>`
      : ""}
  `;
}





const canRestore = c => c.teacher === "You" || (!!c.ownArchive && !c.classArchived);


function archivedView() {
  const row = (c, attr, label) => `
    <li>
      <span>
        <b>${esc(c.name)}</b><br>
        <small>${esc(c.section)}, ${esc(c.teacher)}</small>
      </span>


      ${attr === "data-restore" && !canRestore(c) ? "" : `
      <button class="ghost" ${attr}="${c.id}">
        ${label}
      </button>
      `}
    </li>
  `;


  const arch = state.classes.filter(c => c.archived);
  const hid = active().filter(c => c.hidden);


  return `
    <h1>Archived classes</h1>


    ${arch.length
      ? `<ul class="work">${arch.map(c => row(c, "data-restore", "Restore")).join("")}</ul>`
      : `<div class="empty">No archived classes. Archive a class from its page to move it here.</div>`
    }


    <h2>Hidden classes</h2>


    ${hid.length
      ? `<ul class="work">${hid.map(c => row(c, "data-unhide", "Show")).join("")}</ul>`
      : `<p class="muted">No hidden classes. Use Hide in a class's menu to tuck one away.</p>`
    }
  `;
}





function settingsView() {
  const theme = currentTheme();
  const cur = THEMES.find(x => x.id === theme);
  const p = state.prefs;


  const sw = (label, on, attr, off = false) => `
    <label class="opt">
      <span>${label}</span>


      <span class="switch">
        <input
          type="checkbox"
          role="switch"
          ${attr}
          ${on ? "checked" : ""}
          ${off ? "disabled" : ""}
        >
        <i></i>
      </span>
    </label>
  `;


  const groups = PREF_GROUPS.map(([title, items]) =>
    `<h3>${title}</h3>` +
    items.map(([k, l]) =>
      sw(l, p[k], `data-pref="${k}"`, !p.email)
    ).join("")
  ).join("");


  const perClass = active().length
    ? active().map(c =>
        sw(
          `${esc(c.name)} <small>${esc(c.section)}</small>`,
          p.cls[c.id] !== false,
          `data-ncls="${c.id}"`
        )
      ).join("")
    : `<p class="muted">You are not in any classes yet.</p>`;


  return `
    <h1>Settings</h1>


    <div class="panel">
      <h2>Appearance</h2>


      <div class="theme-pick">
        <button
          class="theme-current"
          type="button"
          data-themetoggle
          aria-expanded="${state.themeOpen}"
          aria-controls="themeList"
        >
          <span class="theme-dot" style="--sw-bg:${cur.bg};--sw-dot:${cur.dot}"></span>
          <span class="theme-name">${cur.label}</span>
          <span class="theme-chev" aria-hidden="true"></span>
        </button>

        <div class="theme-list" id="themeList" ${state.themeOpen ? "" : "hidden"}>
          ${THEMES.filter(x => x.id !== theme).map(x => `
            <button type="button" data-theme="${x.id}">
              <span class="theme-dot" style="--sw-bg:${x.bg};--sw-dot:${x.dot}"></span>
              <span class="theme-name">${x.label}</span>
            </button>
          `).join("")}
        </div>
      </div>
    </div>


    <div class="panel">
      <h2>Notifications</h2>


      <h3>Email</h3>
      <p class="muted">Choose which updates reach your inbox.</p>


      ${sw("Send me email notifications", p.email, 'data-pref="email"')}


      <div class="${p.email ? "" : "dim"}">
        ${groups}
      </div>


      <button class="acc" data-toggle="clsn" aria-expanded="${state.clsnOpen}">
        <span>
          <b>Class notifications</b>
          <small>Turn notifications on or off for each class, by email and on this device.</small>
        </span>


        <span aria-hidden="true">
          ${state.clsnOpen ? "\u25B4" : "\u25BE"}
        </span>
      </button>


      ${state.clsnOpen ? perClass : ""}
    </div>
  `;
}





function searchView() {
  const q = state.q;
  const m = s => s.toLowerCase().includes(q);
  const shown = esc($("#q").value.trim());


  const hit = (c, tab, title, extra) => `
    <li>
      <button class="hit" data-open="${c.id}" data-tab="${tab}">
        <span>${esc(title)}</span>
        <small>${esc(extra)}</small>
      </button>
    </li>
  `;


  const list = active();


  const sections = [
    [
      "Classes",
      list.filter(c =>
        m(c.name) || m(c.teacher) || m(c.section)
      ).map(classCard)
    ],
    [
      "Classwork",
      list.flatMap(c =>
        c.work.filter(w => m(w.title))
          .map(w => hit(c, "classwork", w.title, c.name))
      )
    ],
    [
      "Posts",
      list.flatMap(c =>
        c.posts.filter(p => m(p.text) || m(p.who))
          .map(p => hit(
            c,
            "stream",
            p.text.length > 90
              ? p.text.slice(0, 90) + "\u2026"
              : p.text,
            c.name
          ))
      )
    ]
  ].filter(s => s[1].length);


  return `
    <h1>Search results</h1>


    ${sections.length
      ? sections.map(s =>
          `<h2>${s[0]}</h2>` +
          (s[0] === "Classes"
            ? `<div class="grid">${s[1].join("")}</div>`
            : `<ul class="hits">${s[1].join("")}</ul>`
          )
        ).join("")
      : `
        <div class="empty">
          <p>No results for \u201C${shown}\u201D.</p>
          <p>Try a class name, a teacher, or a word from an assignment.</p>
        </div>
      `
    }
  `;
}





function render() {
  const c = current();


  const views = {
    home: homeView,
    todo: todoView,
    review: reviewView,
    workdetail: workDetailView,
    assignment: assignmentDetailView,
    calendar: calendarView,
    archived: archivedView,
    settings: settingsView
  };


  $("#side").innerHTML = sideHtml();


  $("#main").innerHTML = state.q
    ? searchView()
    : state.view === "class" && c
      ? classView(c)
      : (views[state.view] || homeView)();
}






function attachCardHtml(prev, name, sub, rmAttr, label) {
  return `
    <li class="post-file-item work-card">
      <span class="post-file" title="${esc(name)}">
        <span class="post-file-meta">
          <span class="post-file-name">${esc(name)}</span>
          <small>${esc(sub)}</small>
        </span>
        ${prev}
      </span>
      <button type="button" class="post-file-dl work-card-x" ${rmAttr} aria-label="Remove ${esc(label)}" title="Remove">&times;</button>
    </li>`;
}

function checkAttachLink(kind, raw, existing) {
  raw = String(raw || "").trim();
  if (raw && !/^https?:\/\//i.test(raw)) raw = "https://" + raw;

  let u;
  try { u = new URL(raw); } catch { u = null; }
  const host = u ? u.hostname.replace(/^www\./, "").toLowerCase() : "";

  if (!u || !/^https?:$/.test(u.protocol) || !host.includes(".")) return { error: "Enter a valid link, like https://example.com" };
  if (kind === "youtube" && !/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return { error: "That is not a YouTube link." };
  if (kind === "drive" && !/(^|\.)(drive\.google\.com|docs\.google\.com)$/.test(host)) return { error: "That is not a Google Drive or Google Docs link." };
  if (existing.some(l => l.url === u.href)) return { error: "That link is already attached." };

  return { link: { kind, url: u.href, title: host + (u.pathname.length > 1 ? u.pathname : "") } };
}

const linkPlaceholder = kind => kind === "youtube" ? "Paste a YouTube link"
  : kind === "drive" ? "Paste a Google Drive link" : "Paste a link (https://...)";


function drawWorkFiles() {
  const box = $("#workFilesList");
  if (!box) return;
  box.hidden = !(workFiles.length || workLinks.length);
  box.innerHTML =
    workFiles.map((f, i) => attachCardHtml(filePrevHtml(f.name), f.name, fileKind(f.name)[0] + " \u00B7 " + fmtSize(f.size), `data-rmworkfile="${i}"`, f.name)).join("") +
    workLinks.map((l, i) => attachCardHtml(linkPrevHtml(l.kind), l.title, LINK_LABEL[l.kind] || "Link", `data-rmworklink="${i}"`, l.title)).join("");
}


function openWorkLinkRow(kind, hint) {
  const row = $("#workLinkRow");
  if (!row) return;
  const input = $("#workLinkInput");
  row.hidden = false;
  row.dataset.kind = kind;
  input.placeholder = linkPlaceholder(kind);
  input.value = "";
  $("#workLinkHint").textContent = hint || "";
  input.focus();
}

function closeWorkLinkRow() {
  const row = $("#workLinkRow");
  if (row) row.hidden = true;
  const menu = $("#workCreateMenu");
  if (menu) menu.hidden = true;
}

function addWorkLink() {
  const row = $("#workLinkRow");
  const input = $("#workLinkInput");
  const err = $("#workLinkErr");
  if (!row || !input) return;

  const say = m => { err.textContent = m; err.hidden = !m; };
  const r = checkAttachLink(row.dataset.kind || "link", input.value, workLinks);

  if (r.error) return say(r.error);
  if (workFiles.length + workLinks.length >= FILE_MAX_COUNT) return say(`You can attach up to ${FILE_MAX_COUNT} items.`);

  workLinks.push(r.link);
  say("");
  closeWorkLinkRow();
  drawWorkFiles();
}


function openWorkModal(type = "assignment", pre = {}) {
  workFiles = [];
  workLinks = [];
  const cls = current();
  const topics = cls.topics || [];
  const isMat = type === "material";
  const label = CW_LABEL[type] || "Assignment";
  const val = x => esc(x == null ? "" : String(x));

  $("#modal").innerHTML = `
    <form id="mf" class="cc-form cw-form" data-kind="work" data-type="${type}">

      <header class="cw-head">
        <button type="button" class="icon" data-close aria-label="Close">&times;</button>
        <span class="cw-head-ico">${CW_ICON[type]}</span>
        <h2>${label}</h2>
        <button class="primary"${pre.title ? "" : " disabled"}>${isMat ? "Post" : "Assign"}</button>
      </header>

      <div class="cw-cols">

        <div class="cw-left">
          <div class="cc-field cc-first">
            <input id="wk-title" name="a" placeholder=" " required maxlength="200"
                   autocomplete="off" value="${val(pre.title)}">
            <label for="wk-title">${type === "question" ? "Question*" : "Title*"}</label>
          </div>

          <p class="cc-required">*Required</p>

          <div class="cc-field">
            <textarea id="wk-instr" name="instructions" placeholder=" " rows="8"
                      maxlength="5000">${val(pre.instructions)}</textarea>
            <label for="wk-instr">${isMat ? "Description (optional)" : "Instructions (optional)"}</label>
          </div>

          <div class="work-attach">
            <div class="work-attach-head"><strong>Attach</strong><small>Up to ${FILE_MAX_COUNT} items · files up to ${FILE_MAX_MB} MB each</small></div>
            <div class="work-attach-actions">
              <button type="button" class="work-attach-btn" data-work-add="drive">
                <span class="work-attach-circle wa-drive" aria-hidden="true">&#9650;</span><span>Drive</span>
              </button>
              <button type="button" class="work-attach-btn" data-work-add="youtube">
                <span class="work-attach-circle wa-yt" aria-hidden="true">&#9654;&#65038;</span><span>YouTube</span>
              </button>
              <span class="work-attach-pop">
                <button type="button" class="work-attach-btn" data-work-add="create" aria-haspopup="menu">
                  <span class="work-attach-circle wa-create" aria-hidden="true">+</span><span>Create</span>
                </button>
                <div class="work-attach-menu" id="workCreateMenu" role="menu" hidden>
                  <button type="button" role="menuitem" data-work-new="https://docs.new">Docs</button>
                  <button type="button" role="menuitem" data-work-new="https://slides.new">Slides</button>
                  <button type="button" role="menuitem" data-work-new="https://sheets.new">Sheets</button>
                  <button type="button" role="menuitem" data-work-new="https://forms.new">Forms</button>
                </div>
              </span>
              <button type="button" class="work-attach-btn" data-work-attach>
                <span class="work-attach-circle" aria-hidden="true">&#8679;</span><span>Upload</span>
              </button>
              <button type="button" class="work-attach-btn" data-work-add="link">
                <span class="work-attach-circle" aria-hidden="true">&#128279;&#65038;</span><span>Link</span>
              </button>
            </div>
            <input type="file" id="workFilesInput" name="files[]" multiple hidden
                   accept="${FILE_TYPES.map(t => "." + t).join(",")}">

            <div class="work-link-row" id="workLinkRow" hidden>
              <div class="work-link-line">
                <input type="url" id="workLinkInput" autocomplete="off" aria-label="Link">
                <button type="button" class="ghost" data-work-linkadd>Add</button>
                <button type="button" class="ghost" data-work-linkcancel>Cancel</button>
              </div>
              <small class="muted" id="workLinkHint"></small>
              <small class="work-link-err" id="workLinkErr" role="alert" hidden></small>
            </div>

            <ul class="post-files work-files" id="workFilesList" aria-label="Attached items" hidden></ul>
          </div>
          <p class="err" id="err" role="alert"></p>
        </div>

        <aside class="cw-side">
          <label class="cw-set">
            <span>For</span>
            <select disabled aria-label="Class">
              <option>${esc(cls.name)}${cls.section && cls.section !== "No section" ? " " + esc(cls.section) : ""}</option>
            </select>
          </label>

          <div class="cw-set">
            <span>Assign to</span>
            <button type="button" class="cw-assign" aria-label="Assign to all students">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.7 0-8 1.3-8 4v2h10.3a6 6 0 0 1-.3-2c0-1.3.4-2.5 1.2-3.5A14 14 0 0 0 9 14zm9-1a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0-1a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/></svg>
              All students
            </button>
          </div>

          ${isMat ? "" : `
            <label class="cw-set">
              <span>Points</span>
              <input name="points" type="number" min="0" max="1000" step="any"
                     placeholder="Ungraded" value="${pre.points != null ? val(pre.points) : "100"}">
            </label>

            <div class="cw-set">
              <span>Due</span>
              <select name="duemode" aria-label="Due date">
                <option value="none">No due date</option>
                <option value="set">Set due date</option>
              </select>
              <input name="due" type="datetime-local" aria-label="Due date and time" hidden>
            </div>
          `}

          <div class="cw-set">
            <span>Topic</span>
            <select name="topic">
              <option value="">No topic</option>
              ${topics.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}
              <option value="__new">Create topic</option>
            </select>

            <div class="cw-newtopic" hidden>
              <input name="newtopic" placeholder="Topic name" maxlength="120" autocomplete="off">
              <button type="button" class="ghost" data-addtopic>Add</button>
            </div>
          </div>
        </aside>

      </div>
    </form>
  `;

  $("#modal").showModal();
  $("#wk-title").focus();
}


function openReuseModal() {
  const rows = state.classes
    .filter(k => k.teacher === "You")
    .flatMap(k => [
      ...k.work.map(w => ({ k, w, kind: w.type || "assignment" })),
      ...(k.materials || []).map(w => ({ k, w, kind: "material" }))
    ])
    .sort((a, b) => new Date(b.w.posted || 0) - new Date(a.w.posted || 0));

  $("#modal").innerHTML = `
    <div class="cc-form cw-form cw-reuse">
      <header class="cw-head">
        <button type="button" class="icon" data-close aria-label="Close">&times;</button>
        <h2>Reuse post</h2>
      </header>

      ${rows.length
        ? `<ul class="cw-reuse-list">
            ${rows.map(r => `
              <li>
                <button type="button" data-reuse="${r.k.id}:${r.w.id}:${r.kind}">
                  <i class="cw-ico" style="background:${COLORS[r.k.color]}">${CW_ICON[r.kind]}</i>
                  <span><b>${esc(r.w.title)}</b><small>${esc(r.k.name)} &bull; ${CW_LABEL[r.kind]}</small></span>
                </button>
              </li>
            `).join("")}
          </ul>`
        : `<p class="muted">You have nothing to reuse yet. Create an assignment first.</p>`}
    </div>
  `;

  $("#modal").showModal();
}


function openTopicModal() {
  $("#modal").innerHTML = `
    <form id="mf" class="cc-form" data-kind="topic">
      <h2>Add topic</h2>

      <div class="cc-field cc-first">
        <input id="tp-name" name="a" placeholder=" " required maxlength="120" autocomplete="off">
        <label for="tp-name">Topic name*</label>
      </div>

      <p class="err" id="err" role="alert"></p>

      <div class="row">
        <button type="button" class="ghost" data-close>Cancel</button>
        <button class="primary" disabled>Add</button>
      </div>
    </form>
  `;

  $("#modal").showModal();
  $("#tp-name").focus();
}





function openModal(kind) {
  const actions = `
    <p class="err" id="err" role="alert"></p>


    <div class="row">
      <button type="button" class="ghost" data-close>
        Cancel
      </button>


      <button class="primary"${kind === "join" ? "" : " disabled"}>
        ${kind === "join" ? "Join class" : "Create"}
      </button>
    </div>
  `;


  $("#modal").innerHTML = kind === "join"
    ? `
      <form id="mf" data-kind="join">
        <h2>Join class</h2>
        <p>Ask your teacher for the class code, then enter it here.</p>


        <label>
          Class code
          <input name="a" required autocomplete="off">
        </label>


        ${actions}
      </form>
    `
    : `
      <form id="mf" class="cc-form" data-kind="create">
        <h2>Create class</h2>


        <div class="cc-field cc-first">
          <input id="cc-name" name="a" placeholder=" " required
                 maxlength="150" autocomplete="off">
          <label for="cc-name">Class name*</label>
        </div>

        <p class="cc-required">*Required</p>


        <div class="cc-field">
          <input id="cc-section" name="b" placeholder=" "
                 maxlength="100" autocomplete="off">
          <label for="cc-section">Section</label>
        </div>


        <div class="cc-field">
          <input id="cc-levels" name="levels" placeholder=" "
                 maxlength="100" autocomplete="off">
          <label for="cc-levels">Level(s)</label>
        </div>


        <div class="cc-field">
          <input id="cc-subject" name="subject" placeholder=" "
                 maxlength="100" autocomplete="off">
          <label for="cc-subject">Subject</label>
        </div>


        <div class="cc-field">
          <input id="cc-room" name="room" placeholder=" "
                 maxlength="50" autocomplete="off">
          <label for="cc-room">Room</label>
        </div>


        <div class="cc-field">
          <input id="cc-day" name="day" placeholder=" "
                 maxlength="60" autocomplete="off">
          <label for="cc-day">Day(s), e.g. Mon, Wed, Fri</label>
        </div>


        <div class="cc-field">
          <input id="cc-time" name="time" placeholder=" "
                 maxlength="60" autocomplete="off">
          <label for="cc-time">Time, e.g. 8:00 AM - 9:30 AM</label>
        </div>


        ${actions}
      </form>
    `;


  $("#modal").showModal();
}



function submissionListHtml(files, canEdit) {
  if (!files.length) return `<p class="muted">Nothing added yet.</p>`;
  return files.map(f => `
    <p class="submission-item">
      ${f.kind === "link"
        ? `<span aria-hidden="true">&#128279;</span> <a href="${esc(/^https?:\/\//i.test(f.url || "") ? f.url : "#")}" target="_blank" rel="noopener noreferrer">${esc(f.name)}</a>`
        : `<span aria-hidden="true">&#128206;</span> ${esc(f.name)}`}
      ${canEdit ? `<button type="button" class="icon submission-rm" data-sub-rm="${f.id}" aria-label="Remove ${esc(f.name)}" title="Remove">&times;</button>` : ""}
    </p>`).join("");
}

function openSubmissionModal(classId, workId, opts = {}) {
  const cls = state.classes.find(c => c.id === +classId);
  const work = cls && (cls.work || []).find(w => w.id === +workId);
  if (!cls || !work) return;
  if (cls.teacher === "You") return;
  const files = Array.isArray(work.submissionFiles) ? work.submissionFiles : [];
  const turned = work.submissionStatus === "turned_in";
  const returned = work.submissionStatus === "returned";
  $("#modal").innerHTML = `
    <div class="cc-form submission-modal" data-submit-class="${cls.id}" data-submit-work="${work.id}">
      <h2>Your work</h2>
      <p><b>${esc(work.title)}</b></p>
      <p class="muted">${esc(CW_LABEL[work.type] || "Assignment")} · ${esc(dueText(work))}</p>
      <div class="submission-files" id="submissionFiles">${submissionListHtml(files, work.submissionStatus !== "turned_in")}</div>
      <div class="submission-link" id="submissionLinkRow" ${opts.link ? "" : "hidden"} data-kind="${opts.link === "drive" ? "drive" : "link"}">
        <input type="url" id="submissionLinkInput" placeholder="${opts.link === "drive" ? "Paste your Google Drive link" : "Paste a link (https://...)"}" aria-label="Link">
        <button type="button" class="ghost" id="submissionLinkAdd">Add</button>
      </div>
      <p class="muted" id="submissionHint">${esc(opts.hint || "")}</p>
      <input type="file" id="submissionFilePicker" multiple hidden accept="${FILE_TYPES.map(t => "." + t).join(",")}">
      <p class="err" id="submissionErr" role="alert"></p>
      <div class="row submission-actions">
        <button type="button" class="ghost" id="submissionAdd">＋ Add or create</button>
        <button type="button" class="ghost" data-close>Close</button>
        <button type="button" class="primary" id="submissionTurnIn" ${turned ? "disabled" : ""}>${turned ? "Turned in" : returned ? "Resubmit" : "Turn in"}</button>
      </div>
    </div>`;
  if (!$("#modal").open) $("#modal").showModal();
  if (opts.link) { const i = $("#submissionLinkInput"); if (i) i.focus(); }
}


const SUBMIT_CREATE = {
  docs:     { label: "Docs",     url: "https://docs.new",   color: "#4285f4" },
  slides:   { label: "Slides",   url: "https://slides.new", color: "#f4b400" },
  sheets:   { label: "Sheets",   url: "https://sheets.new", color: "#0f9d58" },
  drawings: { label: "Drawings", url: "https://docs.google.com/drawings/create", color: "#db4437" },
  vids:     { label: "Vids",     url: "https://docs.google.com/videos/create",   color: "#7b6ef6" }
};

function closeSubmitMenu() {
  const m = document.getElementById("submitMenu");
  if (m) m.remove();
}

function showSubmitMenu(btn, cid, wid) {
  closeSubmitMenu();
  const host = btn.closest("dialog") || document.body;
  const r = btn.getBoundingClientRect();
  const m = document.createElement("div");
  m.className = "menu submit-menu";
  m.id = "submitMenu";
  m.setAttribute("role", "menu");
  m.dataset.cid = cid;
  m.dataset.wid = wid;
  m.innerHTML = `
    <button type="button" role="menuitem" data-submit-add="drive"><span class="sm-ico">&#9650;</span>Google Drive</button>
    <button type="button" role="menuitem" data-submit-add="link"><span class="sm-ico">&#128279;</span>Link</button>
    <button type="button" role="menuitem" data-submit-add="file"><span class="sm-ico">&#128206;</span>File</button>
    <hr>
    <p class="sm-head">Create new</p>
    ${Object.entries(SUBMIT_CREATE).map(([k, v]) =>
      `<button type="button" role="menuitem" data-submit-add="${k}"><span class="sm-ico" style="color:${v.color}">&#9632;</span>${v.label}</button>`).join("")}`;
  m.style.cssText = `position:fixed;left:${Math.max(8, r.left)}px;top:${r.bottom + 4}px;width:${Math.max(r.width, 230)}px;z-index:2000;right:auto;`;
  host.appendChild(m);
  const over = m.getBoundingClientRect().bottom - window.innerHeight + 8;
  if (over > 0) m.style.top = Math.max(8, r.top - m.offsetHeight - 4) + "px";
}

document.addEventListener("click", e => {
  const inMenu = e.target.closest && e.target.closest("#submitMenu");
  const opener = e.target.closest && e.target.closest("[data-submit-open], #submissionAdd");
  if (!inMenu && !opener) closeSubmitMenu();

  const b = e.target.closest && e.target.closest("button");
  if (!b) return;

  if (inMenu && b.dataset.submitAdd) {
    const menu = document.getElementById("submitMenu");
    const cid = +menu.dataset.cid, wid = +menu.dataset.wid;
    const what = b.dataset.submitAdd;
    closeSubmitMenu();

    if (what === "file") {
      openSubmissionModal(cid, wid);
      const pick = $("#submissionFilePicker");
      if (pick) pick.click();
    } else if (what === "link") {
      openSubmissionModal(cid, wid, { link: "link", hint: "Paste the link to a web page or file." });
    } else if (what === "drive") {
      openSubmissionModal(cid, wid, { link: "drive", hint: "Paste a Google Drive link. Make sure your teacher can view it." });
    } else if (SUBMIT_CREATE[what]) {
      window.open(SUBMIT_CREATE[what].url, "_blank", "noopener");
      openSubmissionModal(cid, wid, { link: "link", hint: "Create your file in the new tab, then paste its share link here." });
    }
    return;
  }

  if (b.id === "submissionLinkAdd") {
    const wrap = b.closest("[data-submit-class]");
    const input = $("#submissionLinkInput");
    const err = $("#submissionErr");
    const url = input.value.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) { err.textContent = "Enter a link that starts with http:// or https://"; return; }
    b.disabled = true;
    submissionApply(wrap, api("add_submission_link", {
      coursework_id: +wrap.dataset.submitWork, url, kind: $("#submissionLinkRow").dataset.kind
    }), "Link added.").then(ok => { b.disabled = false; if (ok) input.value = ""; });
    return;
  }

  if (b.dataset.subRm) {
    const wrap = b.closest("[data-submit-class]");
    submissionApply(wrap, api("remove_submission_file", { coursework_id: +wrap.dataset.submitWork, id: +b.dataset.subRm }), "Removed.");
  }
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeSubmitMenu();
  if (e.key === "Enter" && e.target && e.target.id === "submissionLinkInput") {
    e.preventDefault();
    const add = $("#submissionLinkAdd");
    if (add) add.click();
  }
});

function submissionApply(wrap, promise, okText) {
  const cid = +wrap.dataset.submitClass, wid = +wrap.dataset.submitWork;
  const err = $("#submissionErr");
  return promise.then(res => {
    const cls = state.classes.find(c => c.id === cid);
    const work = cls && cls.work.find(w => w.id === wid);
    if (work) work.submissionFiles = res.files || [];
    const list = $("#submissionFiles");
    if (list) list.innerHTML = submissionListHtml(res.files || [], true);
    err.textContent = okText;
    render();
    return true;
  }).catch(ex => { err.textContent = ex.message; return false; });
}


let annFiles = [];
let annLinks = [];
let workFiles = [];
let workLinks = [];


function openAnnouncement() {
  annFiles = [];
  annLinks = [];

  const cur = current();
  const list = active().filter(c => c.canPost !== false);

  if (!cur || !list.length) return;

  $("#modal").innerHTML = `
    <form id="af" class="ann-form" novalidate>
      <h2>Announcement</h2>

      <div class="ann-for">
        <p>For</p>

        <div class="ann-for-row">
          <select id="annClass" aria-label="Class">
            ${list.map(c => `
              <option value="${c.id}"${c.id === cur.id ? " selected" : ""}>
                ${esc(c.name)} ${esc(c.section === "No section" ? "" : c.section)}
              </option>
            `).join("")}
          </select>

          <span class="ann-chip">All students</span>
        </div>
      </div>

      <div class="ann-editor-wrap">
        <p class="ann-label">Announce something to your class</p>

        <div class="ann-editor" id="annText" contenteditable="true"
             role="textbox" aria-multiline="true"
             aria-label="Announcement text"></div>

        <div class="ann-tools" role="toolbar" aria-label="Formatting">
          <button type="button" data-fmt="bold" aria-label="Bold"><b>B</b></button>
          <button type="button" data-fmt="italic" aria-label="Italic"><i>I</i></button>
          <button type="button" data-fmt="underline" aria-label="Underline"><u>U</u></button>
          <button type="button" data-fmt="insertUnorderedList" aria-label="Bulleted list">&#8226;&#8801;</button>
          <button type="button" data-fmt="removeFormat" aria-label="Clear formatting">T&#823;</button>
          <button type="button" data-fmt="link" aria-label="Add link">&#128279;</button>
        </div>
      </div>

      <!-- Link box (Drive / YouTube / Link) -->
      <div class="work-link-row ann-link-row" id="annLinkRow" hidden>
        <div class="work-link-line">
          <input type="url" id="annLinkInput" autocomplete="off" aria-label="Link">
          <button type="button" class="ghost" data-ann-linkadd>Add</button>
          <button type="button" class="ghost" data-ann-linkcancel>Cancel</button>
        </div>
        <small class="muted" id="annLinkHint"></small>
        <small class="work-link-err" id="annLinkErr" role="alert" hidden></small>
      </div>

      <!-- Files and links, shown as cards -->
      <ul class="post-files ann-cards" id="annFiles" aria-label="Attached items" hidden></ul>

      <input type="file" id="annFile" multiple hidden
             accept="${FILE_TYPES.map(t => "." + t).join(",")}">

      <p class="err" id="err" role="alert"></p>

      <div class="row ann-actions">
        <div class="ann-icons" role="group" aria-label="Attach">
          <button type="button" class="ann-icon" data-ann-add="drive" aria-label="Add from Google Drive" title="Google Drive">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M8.5 3.5h7l5.5 9.5-3.5 6h-11L3 13z M8.5 3.5 14 13l-3.5 6 M14 13h7"/></svg>
          </button>
          <button type="button" class="ann-icon" data-ann-add="youtube" aria-label="Add a YouTube video" title="YouTube">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3z"/></svg>
          </button>
          <button type="button" class="ann-icon" data-attach aria-label="Upload a file" title="Upload">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 16V4m0 0L7 9m5-5 5 5M5 20h14"/></svg>
          </button>
          <button type="button" class="ann-icon" data-ann-add="link" aria-label="Add a link" title="Link">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>
          </button>
        </div>
        <button type="button" class="ghost ann-cancel" data-close>Cancel</button>
        <button type="button" class="primary" id="annPost" disabled>Post</button>
      </div>
    </form>
  `;

  $("#modal").showModal();
  $("#annText").focus();
}


function drawAnnFiles() {
  const box = $("#annFiles");

  if (!box) return;

  box.hidden = !(annFiles.length || annLinks.length);

  box.innerHTML =
    annFiles.map((f, i) => attachCardHtml(filePrevHtml(f.name), f.name, fileKind(f.name)[0] + " \u00B7 " + fmtSize(f.size), `data-rmfile="${i}"`, f.name)).join("") +
    annLinks.map((l, i) => attachCardHtml(linkPrevHtml(l.kind), l.title, LINK_LABEL[l.kind] || "Link", `data-rmannlink="${i}"`, l.title)).join("");

  updateAnnPost();
}


function openAnnLinkRow(kind) {
  const row = $("#annLinkRow");
  if (!row) return;
  const input = $("#annLinkInput");
  row.hidden = false;
  row.dataset.kind = kind;
  input.placeholder = linkPlaceholder(kind);
  input.value = "";
  $("#annLinkHint").textContent = kind === "drive" ? "Make sure your students can view the file." : "";
  $("#annLinkErr").hidden = true;
  input.focus();
}

function addAnnLink() {
  const row = $("#annLinkRow");
  const err = $("#annLinkErr");
  if (!row) return;

  const say = m => { err.textContent = m; err.hidden = !m; };
  const r = checkAttachLink(row.dataset.kind || "link", $("#annLinkInput").value, annLinks);

  if (r.error) return say(r.error);
  if (annFiles.length + annLinks.length >= FILE_MAX_COUNT) return say(`You can attach up to ${FILE_MAX_COUNT} items.`);

  annLinks.push(r.link);
  say("");
  row.hidden = true;
  drawAnnFiles();
}


function updateAnnPost() {
  const b = $("#annPost");

  if (b) b.disabled = !($("#annText").textContent.trim() || annFiles.length || annLinks.length);
}




function openClassMenu(btn) {
  const c = state.classes.find(x => x.id === +btn.dataset.kebab);
  const m = $("#cmenu");
  const r = btn.getBoundingClientRect();
  const item = (act, label) =>
    `<button role="menuitem" data-cm="${act}" data-id="${c.id}">${label}</button>`;


  m.innerHTML =
    item("move", "Move") +
    item("hide", "Hide") +
    (c.teacher === "You" ? item("edit", "Edit class") + item("newcode", "Reset join code") : "") +
    item("leave", c.teacher === "You" ? "Delete class" : "Unenroll") +
    "<hr>" +
    item("report", "Report abuse");


  m.hidden = false;
  m.style.top = r.bottom + 4 + "px";


  m.style.left = Math.max(
    8,
    Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)
  ) + "px";


  m.querySelector("button").focus();
}


function openReviewMenu(btn) {
  const [cid, wid] = btn.dataset.rvmenu.split(":").map(Number);
  const c = state.classes.find(x => x.id === cid);
  const w = c && c.work.find(x => x.id === wid);
  const m = $("#cmenu");
  const r = btn.getBoundingClientRect();

  if (!w) return;


  m.innerHTML = `
    <button role="menuitem" data-markreviewed="${cid}:${wid}">
      ${w.reviewed ? "Mark as not reviewed" : "Mark as reviewed"}
    </button>
    <button role="menuitem" data-open="${cid}" data-tab="classwork">Open in Classwork</button>
  `;


  m.hidden = false;
  m.style.top = r.bottom + 4 + "px";


  m.style.left = Math.max(
    8,
    Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)
  ) + "px";


  m.querySelector("button").focus();
}


function openWorkMenu(btn) {
  const c = current();
  const id = +btn.dataset.cwmore;
  const w = c && [...c.work, ...(c.materials || [])].find(x => x.id === id);
  const m = $("#cmenu");
  const r = btn.getBoundingClientRect();

  if (!w) return;

  const isWork = (w.type || "assignment") !== "material";

  m.innerHTML =
    (isWork ? `<button role="menuitem" data-wopen="${c.id}:${w.id}">Review work</button>` : "") +
    `<button role="menuitem" data-winstr="${w.id}">View instructions</button>` +
    `<hr>` +
    `<button role="menuitem" data-editwork="${w.id}">Edit</button>` +
    `<button role="menuitem" data-delwork="${w.id}">Delete</button>`;


  m.hidden = false;
  m.style.top = r.bottom + 4 + "px";


  m.style.left = Math.max(
    8,
    Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)
  ) + "px";


  m.querySelector("button").focus();
}


function openInstructionsModal(id) {
  const c = current();
  const w = c && [...c.work, ...(c.materials || [])].find(x => x.id === id);
  if (!w) return;

  const kind = w.type || "assignment";
  const isWork = kind !== "material";
  const meta = [CW_LABEL[kind] || "Assignment", isWork ? dueText(w) : "",
    isWork && w.points != null ? w.points + " points" : ""].filter(Boolean).join(" • ");
  const workIndex = c.work.findIndex(item => item.id === id);
  const files = (w.files || []).map(file =>
    `<a class="cw-detail-file" href="${esc(file.url || "#")}" target="_blank" rel="noopener">${esc(file.title || file.name || "Open attachment")}</a>`
  ).join("");

  $("#modal").innerHTML = `
    <div class="cc-form cw-instr-modal cw-detail-modal">
      <p class="muted">${esc(meta)}</p>
      <h2>${esc(w.title)}</h2>
      <h3>Instructions</h3>
      ${w.instructions ? `<p class="cw-instr">${esc(w.instructions)}</p>` : `<p class="muted">No instructions.</p>`}
      ${files ? `<section class="cw-detail-section"><h3>Attachments</h3><div class="cw-detail-files">${files}</div></section>` : ""}
      ${isWork && workIndex >= 0 ? `
        <section class="cw-your-work">
          <div><h3>Your work</h3><p class="muted">${w.done ? "This assignment is marked as done." : "When you finish, mark this assignment as done."}</p></div>
          <label class="cw-done"><input type="checkbox" data-done="${workIndex}" data-cid="${c.id}" ${w.done ? "checked" : ""}> Mark as done</label>
        </section>` : ""}
      <div class="row"><button type="button" class="ghost" data-close>Close</button></div>
    </div>`;
  $("#modal").showModal();
}

function openAddClassMenu(btn) {
  const m = $("#cmenu");
  const r = btn.getBoundingClientRect();


  m.innerHTML = `
    <button role="menuitem" data-modal="join">Join class</button>
    <button role="menuitem" data-modal="create">Create class</button>
  `;


  m.hidden = false;
  m.style.top = r.bottom + 4 + "px";


  m.style.left = Math.max(
    8,
    Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)
  ) + "px";


  m.querySelector("button").focus();
}





function classAction(act, id) {
  const c = state.classes.find(x => x.id === id);


  if (act === "hide") {
    api("set_hidden", { class_id: id, hidden: true }).then(() => {
      c.hidden = true;


      if (state.view === "class" && state.id === id) {
        state.view = "home";
      }


      render();
    }).catch(fail);


  } else if (act === "leave") {
    const mine = c.teacher === "You";


    if (confirm(
      mine
        ? `Delete ${c.name}? Its posts and classwork will be removed for everyone.`
        : `Unenroll from ${c.name}? You can rejoin later with the class code.`
    )) {
      api(mine ? "delete_class" : "unenroll", { class_id: id }).then(() => {
        state.classes = state.classes.filter(x => x.id !== id);


        if (state.id === id) {
          state.view = "home";
        }


        render();
      }).catch(fail);
    }


  } else if (act === "move") {
    const others = ordered().filter(x => x.id !== id);


    $("#modal").innerHTML = `
      <form id="mf" data-kind="move" data-id="${id}">
        <h2>Move class</h2>


        <p>
          Choose where ${esc(c.name)} should appear on your home page.
          Pinned classes always stay first.
        </p>


        <label>
          Place before
          <select name="a">
            ${others.map(x => `
              <option value="${x.id}">${esc(x.name)}</option>
            `).join("")}


            <option value="">End of the list</option>
          </select>
        </label>


        <div class="row">
          <button type="button" class="ghost" data-close>Cancel</button>
          <button class="primary">Move class</button>
        </div>
      </form>
    `;


    $("#modal").showModal();


  } else if (act === "report") {
    $("#modal").innerHTML = `
      <form id="mf" data-kind="report" data-id="${id}">
        <h2>Report abuse</h2>


        <p>Tell us what is wrong in ${esc(c.name)}.</p>


        <label>
          Reason
          <select name="a">
            <option>Spam or unwanted posts</option>
            <option>Bullying or harassment</option>
            <option>Inappropriate content</option>
            <option>Something else</option>
          </select>
        </label>


        <label>
          Details (optional)
          <textarea name="b" rows="3"></textarea>
        </label>


        <div class="row">
          <button type="button" class="ghost" data-close>Cancel</button>
          <button class="primary">Submit report</button>
        </div>
      </form>
    `;


    $("#modal").showModal();
  }
}


document.addEventListener("scroll", () => {
  $("#cmenu").hidden = true;
}, true);





function setupAccountMenu() {
  const avatar = document.querySelector(".avatar");


  if (!avatar || document.querySelector("#accountMenuWrap")) return;


  const savedProfile = (() => {
    try {
      return JSON.parse(localStorage.getItem("silid-profile-v1")) || {};
    } catch (e) {
      return {};
    }
  })();


  const accounts = (() => {
    try {
      return JSON.parse(localStorage.getItem("silid-accounts-v1")) || [];
    } catch (e) {
      return [];
    }
  })();


  if (!accounts.length) {
    accounts.push({
      name: savedProfile.name || "Silid-Aralan User",
      email: savedProfile.email || "user@example.com",
      initials: "ME"
    });
  }


  let activeIndex = Math.max(
    0,
    Math.min(
      accounts.length - 1,
      Number(localStorage.getItem("silid-active-account") || 0)
    )
  );


  const wrap = document.createElement("div");
  wrap.id = "accountMenuWrap";
  wrap.className = "menu-wrap account-wrap";


  avatar.parentNode.insertBefore(wrap, avatar);
  wrap.appendChild(avatar);


  const button = document.createElement("button");


  button.type = "button";
  button.className = avatar.className;
  button.id = "accountAvatarBtn";
  button.title = "Your account";
  button.setAttribute("aria-label", "Open account menu");
  button.setAttribute("aria-haspopup", "true");
  button.setAttribute("aria-expanded", "false");


  button.textContent = accounts[activeIndex].initials || "ME";


  avatar.replaceWith(button);


  const panel = document.createElement("div");


  panel.id = "accountMenu";
  panel.className = "account-menu";
  panel.hidden = true;


  wrap.appendChild(panel);


  function paint() {
    const a = accounts[activeIndex] || accounts[0];


    button.textContent = a.initials ||
      (a.name || "ME")
        .split(/\s+/)
        .map(x => x[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();


    if (safeAvatar(a.avatar)) {
      button.innerHTML = `<img class="av-img" src="${esc(safeAvatar(a.avatar))}" alt="" referrerpolicy="no-referrer">`;
    }

    panel.innerHTML = `
      <div class="account-current">
        <div class="account-large-avatar">
          ${safeAvatar(a.avatar) ? `<img class="av-img" src="${esc(safeAvatar(a.avatar))}" alt="" referrerpolicy="no-referrer">` : esc(a.initials || "ME")}
        </div>


        <strong>${esc(a.name || "Silid-Aralan User")}</strong>
        <small>${esc(a.email || "")}</small>


        <span class="account-label">
          Currently using this account
        </span>
      </div>


      <div class="account-list">
        ${accounts.map((x, i) => `
          <button
            type="button"
            class="account-option"
            data-account-switch="${i}"
            ${i === activeIndex ? 'aria-current="true"' : ""}
          >
            <span class="account-mini-avatar">
              ${safeAvatar(x.avatar) ? `<img class="av-img" src="${esc(safeAvatar(x.avatar))}" alt="" referrerpolicy="no-referrer">` : esc(x.initials || (x.name || "ME").slice(0, 2).toUpperCase())}
            </span>


            <span>
              <b>${esc(x.name || "Silid-Aralan User")}</b>
              <small>${esc(x.email || "")}</small>
            </span>


            ${i === activeIndex
              ? '<span class="account-check">✓</span>'
              : ""
            }
          </button>
        `).join("")}
      </div>


      <div class="account-actions">
        <button type="button" data-account-action="add">
          Switch account
        </button>


        <button type="button" data-account-action="signout">
          Sign out
        </button>
      </div>
    `;
  }


  paint();


  fetch("classroom_api.php?action=me", { credentials: "same-origin" })
    .then(r => r.json())
    .then(d => {
      if (!d || !d.user) return;

      accounts.length = 0;

      accounts.push({
        name: d.user.name,
        email: d.user.email,
        initials: d.user.initials,
        avatar: d.user.avatar || ""
      });

      activeIndex = 0;
      paint();
    })
    .catch(() => {});


  button.addEventListener("click", e => {
    e.stopPropagation();


    panel.hidden = !panel.hidden;


    button.setAttribute(
      "aria-expanded",
      String(!panel.hidden)
    );
  });


  panel.addEventListener("click", e => {
    const action = e.target.closest("[data-account-action]");
    const choice = e.target.closest("[data-account-switch]");


    if (choice) {
      activeIndex = Number(choice.dataset.accountSwitch);


      try {
        localStorage.setItem(
          "silid-active-account",
          String(activeIndex)
        );
      } catch (e) {}


      paint();
      panel.hidden = true;


      button.setAttribute("aria-expanded", "false");


    } else if (action?.dataset.accountAction === "add") {
      location.href = "signin.html";

    } else if (action?.dataset.accountAction === "signout") {
      panel.hidden = true;


      button.setAttribute("aria-expanded", "false");


      fetch("classroom_api.php?action=logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "silid"
        },
        credentials: "same-origin",
        body: "{}"
      })
        .catch(() => {})
        .finally(() => {
          resetTheme();
          location.href = "signin.html";
        });
    }
  });


  document.addEventListener("click", e => {
    if (!wrap.contains(e.target)) {
      panel.hidden = true;
      button.setAttribute("aria-expanded", "false");
    }
  });
}





document.addEventListener("click", e => {
  const t = e.target.closest("button");
  const menu = $("#addMenu");


  if (!t || t.dataset.cwmenu === undefined) {
    const cw = $("#cwMenu");

    if (cw) cw.hidden = true;
  }


  if (!t || t.id !== "addBtn") {
    menu.hidden = true;
    $("#addBtn").setAttribute("aria-expanded", "false");
  }


  if (!t || (
    !t.dataset.kebab &&
    !t.dataset.rvmenu &&
    !t.dataset.cwmore &&
    !t.dataset.addclass &&
    !t.dataset.studentMenu &&
    t.dataset.commentMenu === undefined
  )) {
    $("#cmenu").hidden = true;
  }


  if (!t || t.dataset.commentMenu === undefined) {
    document.querySelectorAll(".comment-menu").forEach(m => {
      m.hidden = true;
    });


    document.querySelectorAll("[data-comment-menu]").forEach(b => {
      b.setAttribute("aria-expanded", "false");
    });
  }


  if (!t || (t.dataset.commentPicker === undefined && t.dataset.postPicker === undefined)) {
    document.querySelectorAll(".comment-reaction-picker").forEach(p => {
      p.hidden = true;
    });
  }


  if (!t) return;


  const d = t.dataset;


  if (d.view || d.open) {
    clearSearch();
  }




  if (t.id === "menuBtn") {
    document.body.classList.toggle("nav-closed");


  } else if (t.id === "themeBtn") {
    setTheme(nextPlain().id);
    state.themeOpen = false;


    render();


  } else if (d.themetoggle !== undefined) {
    state.themeOpen = !state.themeOpen;
    render();


  } else if (d.theme) {
    setTheme(d.theme);
    state.themeOpen = false;
    render();


  } else if (t.id === "addBtn") {
    menu.hidden = !menu.hidden;


    t.setAttribute(
      "aria-expanded",
      String(!menu.hidden)
    );


  } else if (d.homerole) {
    state.homeRole = d.homerole;

    try { localStorage.setItem("silid-home-role", d.homerole); } catch (e) {}

    render();


  } else if (d.modal) {
    openModal(d.modal);


  } else if (d.rvgroup) {
    state.rvClosed[d.rvgroup] = !state.rvClosed[d.rvgroup];

    render();


  } else if (d.toggle) {
    const k = {
      soon: "soonOpen",
      teaching: "teachingOpen",
      pinned: "pinnedOpen",
      enrolled: "enrolledOpen",
      progress: "progressOpen",
      clsn: "clsnOpen"
    }[d.toggle];


    state[k] = !state[k];


    render();


  } else if (d.cal) {
    const n = new Date(
      state.cal.y,
      state.cal.m + +d.cal,
      1
    );


    state.cal = {
      y: n.getFullYear(),
      m: n.getMonth()
    };


    render();


  } else if (d.archive || d.restore) {
    const id = +(d.archive || d.restore);
    const archived = !!d.archive;


    api("archive", { class_id: id, archived }).then(() => {
      const k = state.classes.find(c => c.id === id);


      if (k) {
        if (k.teacher === "You") {
          k.classArchived = archived;
          k.archived = archived;
        } else {
          k.ownArchive = archived;
          k.archived = archived || !!k.classArchived;
        }
      }


      if (archived) {
        state.view = "home";
      }


      render();
    }).catch(fail);




  } else if (d.addclass) {
    openAddClassMenu(t);


  } else if (d.kebab) {
    openClassMenu(t);


  } else if (d.rvmenu) {
    openReviewMenu(t);


  } else if (d.cwmore) {
    openWorkMenu(t);


  } else if (d.winstr) {
    openInstructionsModal(+d.winstr);


  } else if (d.cwcollapse !== undefined) {
    document.querySelectorAll(".cw-main[open]").forEach(el => el.removeAttribute("open"));


  } else if (d.markreviewed) {
    const [cid, wid] = d.markreviewed.split(":").map(Number);
    const c = state.classes.find(x => x.id === cid);
    const w = c && c.work.find(x => x.id === wid);

    if (!w) return;

    const reviewed = !w.reviewed;

    api("set_reviewed", { id: w.id, reviewed }).then(() => {
      w.reviewed = reviewed;
      render();
    }).catch(fail);




  } else if (d.postMenu !== undefined) {
    const article = t.closest("article");


    const postMenu = article &&
      article.querySelector(
        `[data-post-menu-content="${d.postMenu}"]`
      );


    if (postMenu) {
      const opening = postMenu.hidden;


      document.querySelectorAll("[data-post-menu-content]")
        .forEach(m => {
          m.hidden = true;
        });


      postMenu.hidden = !opening;
      t.setAttribute(
        "aria-expanded",
        String(opening)
      );
    }


  } else if (d.deletePost !== undefined) {
    const c = current();
    const index = +d.deletePost;
    const post = c && c.posts[index];


    if (!post || post.who !== "You") return;


    if (confirm("Delete this post? This action cannot be undone.")) {
      api("delete_post", { post_id: post.id }).then(() => {
        const at = c.posts.indexOf(post);


        if (at !== -1) c.posts.splice(at, 1);


        render();
      }).catch(fail);
    }




  } else if (d.commentMenu !== undefined) {
    const postIndex = Number(d.commentMenu);
    const commentIndex = Number(d.commentIndex);


    const menuContent = document.querySelector(
      `[data-comment-menu-content="${postIndex}-${commentIndex}"]`
    );


    if (menuContent) {
      const opening = menuContent.hidden;


      document.querySelectorAll(".comment-menu").forEach(m => {
        m.hidden = true;
      });


      document.querySelectorAll("[data-comment-menu]").forEach(b => {
        b.setAttribute("aria-expanded", "false");
      });


      menuContent.hidden = !opening;


      t.setAttribute(
        "aria-expanded",
        String(opening)
      );
    }




  } else if (d.editComment !== undefined) {
    const postIndex = Number(d.editComment);
    const commentIndex = Number(d.commentIndex);


    const post = current()?.posts[postIndex];
    const comment = post?.comments?.[commentIndex];


    if (!comment || comment.who !== "You") return;


    const updatedText = prompt(
      "Edit your comment:",
      comment.text
    );


    if (updatedText === null) return;


    const cleanedText = updatedText.trim();


    if (!cleanedText) {
      alert("Your comment cannot be empty.");
      return;
    }


    api("edit_comment", { comment_id: comment.id, text: cleanedText }).then(() => {
      comment.text = cleanedText;
      comment.edited = true;


      render();
    }).catch(fail);




  } else if (d.deleteComment !== undefined) {
    const postIndex = Number(d.deleteComment);
    const commentIndex = Number(d.commentIndex);


    const post = current()?.posts[postIndex];
    const comment = post?.comments?.[commentIndex];


    if (!comment || comment.who !== "You") return;


    if (confirm("Delete this comment? This action cannot be undone.")) {
      api("delete_comment", { comment_id: comment.id }).then(() => {
        const at = post.comments.indexOf(comment);


        if (at !== -1) post.comments.splice(at, 1);


        render();
      }).catch(fail);
    }




  } else if (d.commentSubmit !== undefined) {
    const postIndex = Number(d.commentSubmit);
    const post = current()?.posts[postIndex];


    const input = document.querySelector(
      `[data-comment-input="${postIndex}"]`
    );


    if (!post || !input) return;


    const text = input.value.trim();


    if (!text) {
      input.focus();
      return;
    }


    if (!Array.isArray(post.comments)) {
      post.comments = [];
    }


    t.disabled = true;


    api("create_comment", { post_id: post.id, text }).then(res => {
      post.comments.push(res.comment);
      render();
    }).catch(ex => {
      t.disabled = false;
      fail(ex);
    });


  } else if (d.commentPicker !== undefined) {
    const postIndex = d.commentPicker;
    const commentIndex = d.commentIndex;


    const picker = document.querySelector(
      `[data-picker-content="${postIndex}-${commentIndex}"]`
    );


    if (picker) {
      const opening = picker.hidden;


      document.querySelectorAll(".comment-reaction-picker")
        .forEach(item => {
          item.hidden = true;
        });


      picker.hidden = !opening;
    }


  } else if (d.postPicker !== undefined) {
    const picker = document.querySelector(
      `[data-post-picker-content="${d.postPicker}"]`
    );

    if (picker) {
      const opening = picker.hidden;

      document.querySelectorAll(".comment-reaction-picker")
        .forEach(item => {
          item.hidden = true;
        });

      picker.hidden = !opening;
    }


  } else if (d.postReact !== undefined) {
    const post = current()?.posts[Number(d.postReact)];
    const emoji = d.emoji;

    if (!post || !MEET_REACTIONS.includes(emoji)) {
      return;
    }

    api("toggle_post_reaction", { post_id: post.id, emoji }).then(() => {
      if (!post.reactions) {
        post.reactions = {};
      }

      if (!Array.isArray(post.reactions[emoji])) {
        post.reactions[emoji] = [];
      }

      const users = post.reactions[emoji];
      const existingIndex = users.indexOf("You");

      if (existingIndex !== -1) {
        users.splice(existingIndex, 1);
      } else {
        users.push("You");
      }

      if (users.length === 0) {
        delete post.reactions[emoji];
      }

      render();
    }).catch(fail);


  } else if (d.commentReact !== undefined) {
    const postIndex = Number(d.commentReact);
    const commentIndex = Number(d.commentIndex);
    const emoji = d.emoji;
    const post = current()?.posts[postIndex];
    const comment = post?.comments?.[commentIndex];


    if (!comment || !MEET_REACTIONS.includes(emoji)) {
      return;
    }


    api("toggle_reaction", { comment_id: comment.id, emoji }).then(() => {
      if (!comment.reactions) {
        comment.reactions = {};
      }


      if (!Array.isArray(comment.reactions[emoji])) {
        comment.reactions[emoji] = [];
      }


      const users = comment.reactions[emoji];
      const existingIndex = users.indexOf("You");


      if (existingIndex !== -1) {
        users.splice(existingIndex, 1);
      } else {
        users.push("You");
      }


      if (users.length === 0) {
        delete comment.reactions[emoji];
      }


      render();
    }).catch(fail);




  } else if (t.id === "postBtn") {
    const text = $("#postText").value.trim();


    if (!text) {
      $("#postText").focus();
      return;
    }


    const cls = current();


    t.disabled = true;


    api("create_post", { class_id: cls.id, text }).then(res => {
      cls.posts.unshift(res.post);
      render();
    }).catch(ex => {
      t.disabled = false;
      fail(ex);
    });




  } else if (t.id === "addWork") {
    const title = $("#wTitle").value.trim();
    const due = $("#wDue").value;


    if (!title) {
      $("#wTitle").focus();
      return;
    }


    const cls = current();


    t.disabled = true;


    api("create_work", {
      class_id: cls.id,
      title,
      due: due ? new Date(due).toISOString() : null
    }).then(res => {
      cls.work.push(res.work);
      render();
    }).catch(ex => {
      t.disabled = false;
      fail(ex);
    });


  } else if (d.addtopic !== undefined) {
    const form = t.closest("form");
    const inp = form.elements.newtopic;
    const name = inp.value.trim();
    const cls = current();


    if (!name) {
      inp.focus();
      return;
    }


    t.disabled = true;


    api("create_topic", { class_id: cls.id, name }).then(res => {
      cls.topics = cls.topics || [];
      cls.topics.push(res.topic);


      const sel = form.elements.topic;
      const opt = new Option(res.topic.name, res.topic.id);


      sel.insertBefore(opt, sel.querySelector('option[value="__new"]'));
      sel.value = String(res.topic.id);


      inp.value = "";
      form.querySelector(".cw-newtopic").hidden = true;
      t.disabled = false;
    }).catch(ex => {
      t.disabled = false;
      fail(ex);
    });


  } else if (d.cwmenu !== undefined) {
    const m = $("#cwMenu");

    m.hidden = !m.hidden;
    t.setAttribute("aria-expanded", String(!m.hidden));


  } else if (d.cwnew) {
    if (d.cwnew === "reuse") openReuseModal();
    else if (d.cwnew === "topic") openTopicModal();
    else openWorkModal(d.cwnew);


  } else if (d.reuse) {
    const [kid, wid, kind] = d.reuse.split(":");
    const src = state.classes.find(k => k.id === +kid);
    const w = src && [...src.work, ...(src.materials || [])].find(x => x.id === +wid);

    if (w) openWorkModal(kind, w);


  } else if (d.deltopic) {
    const cls = current();
    const tp = (cls.topics || []).find(x => x.id === +d.deltopic);


    if (tp && confirm(`Delete the topic "${tp.name}"? Its classwork stays in the class.`)) {
      api("delete_topic", { id: tp.id }).then(() => {
        cls.topics = cls.topics.filter(x => x.id !== tp.id);
        [...cls.work, ...(cls.materials || [])].forEach(x => {
          if (x.topic === tp.id) x.topic = null;
        });
        render();
      }).catch(fail);
    }


  } else if (d.delwork) {
    const cls = current();
    const all = [...cls.work, ...(cls.materials || [])];
    const w = all.find(x => x.id === +d.delwork);


    if (w && confirm(`Delete "${w.title}"? Students will no longer see it.`)) {
      api("delete_work", { id: w.id }).then(() => {
        cls.work = cls.work.filter(x => x.id !== w.id);
        cls.materials = (cls.materials || []).filter(x => x.id !== w.id);
        render();
      }).catch(fail);
    }


  } else if (t.hasAttribute("data-work-attach")) {
    closeWorkLinkRow();
    $("#workFilesInput")?.click();

  } else if (d.workAdd) {
    if (d.workAdd === "create") {
      const menu = $("#workCreateMenu");
      const was = menu.hidden;
      closeWorkLinkRow();
      menu.hidden = !was;
    } else {
      closeWorkLinkRow();
      openWorkLinkRow(d.workAdd, d.workAdd === "drive" ? "Make sure your students can view the file." : "");
    }

  } else if (d.workNew) {
    window.open(d.workNew, "_blank", "noopener");
    closeWorkLinkRow();
    openWorkLinkRow("drive", "Create it in the new tab, then paste its link here.");

  } else if (t.hasAttribute("data-work-linkadd")) {
    addWorkLink();

  } else if (t.hasAttribute("data-work-linkcancel")) {
    closeWorkLinkRow();

  } else if (d.rmworklink !== undefined) {
    workLinks.splice(+d.rmworklink, 1);
    drawWorkFiles();

  } else if (d.rmworkfile !== undefined) {
    workFiles.splice(+d.rmworkfile, 1);
    drawWorkFiles();

  } else if (t.hasAttribute("data-close")) {
    $("#modal").close();


  } else if (d.cm) {
    classAction(d.cm, +d.id);


  } else if (d.unhide) {
    const id = +d.unhide;


    api("set_hidden", { class_id: id, hidden: false }).then(() => {
      const k = state.classes.find(c => c.id === id);


      if (k) k.hidden = false;


      render();
    }).catch(fail);


  } else if (d.pin) {
    const id = +d.pin;
    const c = state.classes.find(x => x.id === id);
    const pinned = !c.pinned;


    api("set_pin", { class_id: id, pinned }).then(() => {
      c.pinned = pinned;


      render();


      const again = document.querySelector(
        `[data-pin="${id}"]`
      );


      if (again) again.focus();
    }).catch(fail);




  } else if (d.rtab) {
    state.reviewTab = d.rtab;
    render();


  } else if (d.wopen) {
    const [k, w] = d.wopen.split(":");

    state.ws = null;
    navigateTo("workdetail", +k, w);


  } else if (d.wback !== undefined) {
    navigateTo("review");


  } else if (d.wtab) {
    if (state.ws) state.ws.tab = d.wtab;
    render();


  } else if (d.wreturn !== undefined) {
    returnSelectedWork(t);


  } else if (d.view) {
    navigateTo(d.view);


  } else if (d.open) {
    navigateTo(
      "class",
      +d.open,
      d.tab || "stream"
    );


  } else if (d.tab) {
    navigateTo(
      state.view,
      state.id,
      d.tab
    );
  }


  if (innerWidth <= 800 && (d.view || d.open)) {
    document.body.classList.add("nav-closed");
  }
});





document.addEventListener("change", e => {
  const t = e.target;


  if (t.id === "workFilesInput") {
    const picked = [...(t.files || [])];
    const allowed = FILE_TYPES;
    for (const file of picked) {
      if (!allowed.includes(fileExt(file.name))) {
        alert(`"${file.name}" is not an allowed file type.`);
        continue;
      }
      if (file.size > FILE_MAX_MB * 1024 * 1024) {
        alert(`"${file.name}" is too large. Maximum size is ${FILE_MAX_MB} MB.`);
        continue;
      }
      if (workFiles.length + workLinks.length >= FILE_MAX_COUNT) {
        alert(`You can attach up to ${FILE_MAX_COUNT} items.`);
        break;
      }
      if (!workFiles.some(x => x.name === file.name && x.size === file.size)) workFiles.push(file);
    }
    t.value = "";
    drawWorkFiles();
    return;
  }

  if (t.name === "duemode" && t.form) {
    t.form.elements.due.hidden = t.value !== "set";
    return;
  }


  if (t.name === "topic" && t.form) {
    const row = t.form.querySelector(".cw-newtopic");

    if (row) {
      row.hidden = t.value !== "__new";
      if (t.value === "__new") row.querySelector("input").focus();
    }

    return;
  }


  if (t.id === "reviewClass") {
    state.reviewClass = t.value;
    render();
    return;
  }


  if (t.dataset.pref || t.dataset.ncls) {
    if (t.dataset.pref) {
      state.prefs[t.dataset.pref] = t.checked;
    } else {
      state.prefs.cls[t.dataset.ncls] = t.checked;
    }


    savePrefs();


    if (t.dataset.pref === "email") {
      render();
      $('[data-pref="email"]').focus();
    }


    return;
  }


  if (t.dataset.done === undefined) return;


  const cls = state.classes.find(
    c => c.id === +t.dataset.cid
  );
  const work = cls.work[+t.dataset.done];

  if (cls.teacher !== "You" && t.checked && !work.done &&
      !confirm(`Turn in "${work.title}"? Your teacher will see it as handed in.`)) {
    t.checked = false;
    return;
  }

  api("set_done", { coursework_id: work.id, done: t.checked })
    .then(res => { work.done = res.done; render(); })
    .catch(ex => { render(); fail(ex); });
});





document.addEventListener("submit", async e => {
  const f = e.target;

  if (f.id !== "mf") return;

  e.preventDefault();

  const a = f.elements.a.value.trim();
  const b = f.elements.b ? f.elements.b.value.trim() : "";

  const err = $("#err");
  const btn = f.querySelector("button.primary, button[type=submit]");

  if (btn) btn.disabled = true;

  try {
    if (f.dataset.kind === "move") {
      const i = state.classes.findIndex(x => x.id === +f.dataset.id);
      const [moved] = state.classes.splice(i, 1);
      const j = a
        ? state.classes.findIndex(x => x.id === +a)
        : state.classes.length;
      state.classes.splice(j, 0, moved);

      try {
        await api("reorder", { order: state.classes.map(x => x.id) });
      } catch (ex) {
        await refresh();
        throw ex;
      }

      $("#modal").close();
      render();
      return;
    }

    if (f.dataset.kind === "work") {
      const cls = current();
      const type = f.dataset.type || "assignment";
      const due = f.elements.due && f.elements.duemode &&
        f.elements.duemode.value === "set"
        ? f.elements.due.value
        : "";
      const pts = f.elements.points ? f.elements.points.value : "";
      const topic = f.elements.topic ? f.elements.topic.value : "";

      const payload = new FormData();
      payload.append("class_id", String(cls.id));
      payload.append("type", type);
      payload.append("title", a);
      payload.append("instructions", f.elements.instructions.value.trim());
      payload.append("points", pts === "" ? "" : String(+pts));
      payload.append("topic_id", topic === "" || topic === "__new" ? "" : String(+topic));
      payload.append("due", due ? new Date(due).toISOString() : "");
      workFiles.forEach(file => payload.append("files[]", file, file.name));
      payload.append("links", JSON.stringify(workLinks));
      const res = await api("create_work", payload);

      if (res.material) {
        cls.materials = cls.materials || [];
        cls.materials.push(res.work);
      } else {
        cls.work.push(res.work);
      }

      $("#modal").close();
      render();
      return;
    }

    if (f.dataset.kind === "topic") {
      const cls = current();
      const res = await api("create_topic", { class_id: cls.id, name: a });

      cls.topics = cls.topics || [];
      cls.topics.push(res.topic);

      $("#modal").close();
      render();
      return;
    }

    if (f.dataset.kind === "report") {
      await api("report", { class_id: +f.dataset.id, reason: a, details: b });

      f.innerHTML = `
        <h2>Report sent</h2>
        <p>Thank you. Your report has been sent to a teacher or admin.</p>
        <div class="row">
          <button type="button" class="primary" data-close>Close</button>
        </div>
      `;
      return;
    }

    const res = f.dataset.kind === "join"
      ? await api("join", { code: a })
      : await api("create_class", {
          name: a,
          section: b,
          levels: f.elements.levels ? f.elements.levels.value.trim() : "",
          subject: f.elements.subject ? f.elements.subject.value.trim() : "",
          room: f.elements.room ? f.elements.room.value.trim() : "",
          day: f.elements.day ? f.elements.day.value.trim() : "",
          time: f.elements.time ? f.elements.time.value.trim() : ""
        });

    const k = res.class;
    const i = state.classes.findIndex(x => x.id === k.id);

    if (i >= 0) state.classes[i] = k;
    else state.classes.push(k);

    $("#modal").close();
    navigateTo("class", k.id, "stream");
  } catch (ex) {
    if (err && ex.status !== 401) err.textContent = ex.message;
    else fail(ex);
  } finally {
    if (btn) btn.disabled = false;
  }
});


document.addEventListener("input", e => {
  const f = e.target.closest ? e.target.closest("#mf.cc-form") : null;

  if (!f) return;

  const go = f.querySelector("button.primary");

  if (go) go.disabled = !f.elements.a.value.trim();
});




document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;


  $("#addMenu").hidden = true;
  $("#cmenu").hidden = true;
  if ($("#cwMenu")) $("#cwMenu").hidden = true;


  document.querySelectorAll(".comment-menu").forEach(m => {
    m.hidden = true;
  });


  document.querySelectorAll(".comment-reaction-picker").forEach(p => {
    p.hidden = true;
  });


  document.querySelectorAll("[data-comment-menu]").forEach(b => {
    b.setAttribute("aria-expanded", "false");
  });


  if (e.target.id === "q" && state.q) {
    clearSearch();
    render();
  }
});





$("#q").addEventListener("input", e => {
  state.q = e.target.value.trim().toLowerCase();
  render();
});





if (innerWidth <= 800) {
  document.body.classList.add("nav-closed");
}


setTheme(currentTheme(), false);

onThemeSynced = () => {
  setTheme(currentTheme(), false);

  if (state.loaded) render();
};


render();
setupAccountMenu();





(function () {


  const root = document.documentElement;
  const box = $("#intro");


  if (!root.classList.contains("has-intro")) return;


  root.classList.remove("has-intro");


  let done = false;


  const end = () => {
    if (done) return;


    done = true;


    try {
      sessionStorage.setItem("silid-intro", "1");
    } catch (e) {}


    box.classList.add("out");


    setTimeout(() => {
      root.classList.remove("has-intro");
      box.remove();
    }, 500);
  };


  window.silidPlayIntro = function (name) {
    try { sessionStorage.setItem("silid-intro", "1"); } catch (e) {}
    if (!box.isConnected) return;


    $("#hello").textContent = name ? "Welcome, " + name : "Welcome";
    root.classList.add("has-intro");


    $("#skipIntro").addEventListener("click", end);


    document.addEventListener("keydown", e => {
      if (e.key === "Escape") end();
    });


    setTimeout(end, 2600);


    $("#skipIntro").focus();
  };
})();



(function () {
  const STATUS = {
    present: "Present",
    late: "Late",
    absent: "Absent",
    excused: "Excused"
  };

  const fmtDate = d => d.toLocaleDateString([], {
    weekday: "short", month: "short", day: "numeric", year: "numeric"
  });

  const isoToday = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")].join("-");
  };

  function myRows(c) {
    return (c.attendance || [])
      .filter(x => x.records && x.records.You)
      .map(x => {
        const [y, m, d] = String(x.date).split("-").map(Number);
        return {
          date: new Date(y, m - 1, d),
          topic: x.topic || "Class session",
          status: x.records.You
        };
      })
      .sort((a, b) => b.date - a.date);
  }

  function stats(rows) {
    const count = key => rows.filter(r => r.status === key).length;
    const out = {
      present: count("present"), late: count("late"),
      absent: count("absent"), excused: count("excused")
    };
    const counted = out.present + out.late + out.absent;
    out.rate = counted ? Math.round(((out.present + out.late) / counted) * 100) : null;
    return out;
  }

  function teacherAttendance(c) {
    const sessions = [...(c.attendance || [])].sort((a, b) => b.date.localeCompare(a.date));
    const selectedId = state.attSessionId && sessions.some(x => x.id === state.attSessionId)
      ? state.attSessionId : (sessions[0] ? sessions[0].id : null);
    state.attSessionId = selectedId;
    const session = sessions.find(x => x.id === selectedId) || null;
    const students = Object.entries(c.ids || {}).map(([name, id]) => ({
      name, id: Number(id), status: session && session.records ? session.records[name] || "present" : "present"
    }));

    const present = students.filter(x => x.status === "present").length;
    const late = students.filter(x => x.status === "late").length;
    const absent = students.filter(x => x.status === "absent").length;
    const excused = students.filter(x => x.status === "excused").length;
    const marked = present + late + absent + excused;

    return `
      <section class="att-teacher">
        <div class="att-toolbar">
          <div class="att-date-fields">
            <label>
              <span>Date</span>
              <input id="attDate" type="date" value="${esc(session ? session.date : isoToday())}">
            </label>
            <label class="att-topic-field">
              <span>Lesson / topic (optional)</span>
              <input id="attTopic" type="text" maxlength="200"
                placeholder="e.g. Introduction to HTML"
                value="${esc(session && session.topic || "")}">
            </label>
          </div>
          <button class="primary" type="button" id="attStart">
            ${session ? "Load / create attendance" : "Take attendance"}
          </button>
        </div>

        ${sessions.length > 1 ? `
          <label class="att-session-picker">
            <span>Attendance session</span>
            <select id="attSession">
              ${sessions.map(x => `<option value="${x.id}" ${x.id === selectedId ? "selected" : ""}>
                ${esc(x.date)}${x.topic ? " — " + esc(x.topic) : ""}
              </option>`).join("")}
            </select>
          </label>` : ""}

        ${session ? `
          <div class="att-session-head">
            <div>
              <h2>${esc(session.topic || "Class attendance")}</h2>
              <p>${fmtDate(new Date(session.date + "T00:00:00"))}</p>
            </div>
            <div class="att-session-actions">
              <button class="ghost" type="button" data-att-all="present">Mark all present</button>
              <button class="ghost att-delete-session" type="button" id="attDelete">Delete session</button>
            </div>
          </div>

          <div class="att-progress">
            <div class="att-progress-copy">
              <b>${marked} of ${students.length} marked</b>
              <span>${present} present · ${late} late · ${absent} absent · ${excused} excused</span>
            </div>
            <div class="att-bar"><span style="--w:${students.length ? marked / students.length * 100 : 0}%"></span></div>
          </div>

          ${students.length ? `
            <div class="att-roster">
              ${students.map((student, i) => `
                <div class="att-student-row" style="--i:${i}">
                  <div class="att-student-ident">
                    <span class="att-avatar">${esc(student.name.trim().charAt(0).toUpperCase())}</span>
                    <span><b>${esc(student.name)}</b><small>${STATUS[student.status]}</small></span>
                  </div>
                  <select class="att-status-select att-${student.status}"
                    data-att-student="${student.id}" aria-label="Attendance status for ${esc(student.name)}">
                    ${Object.entries(STATUS).map(([key, label]) =>
                      `<option value="${key}" ${student.status === key ? "selected" : ""}>${label}</option>`
                    ).join("")}
                  </select>
                </div>
              `).join("")}
            </div>
          ` : `<div class="empty">No students have joined this class yet.</div>`}
          <p class="muted att-note">Changes are saved automatically. Late counts as attended; excused absences are not counted against a student's attendance rate.</p>
        ` : `
          <div class="empty att-empty">
            <p>No attendance sessions yet.</p>
            <p>Choose a date and select <b>Take attendance</b> to create your first class record.</p>
          </div>
        `}
      </section>
    `;
  }

  function studentAttendance(c) {
    const rows = myRows(c);
    if (!rows.length) {
      return `<div class="empty"><p>No attendance recorded yet.</p>
        <p>Your teacher hasn't taken attendance for this class.</p></div>`;
    }

    const st = stats(rows);
    const rate = st.rate;
    const chips = Object.keys(STATUS).map(k =>
      `<span class="att-badge att-${k}">${STATUS[k]} <b>${st[k]}</b></span>`
    ).join("");

    return `
      <div class="panel">
        <h2>My attendance</h2>
        <div class="att-summary">
          <div class="att-rate">
            <b data-rate="${rate === null ? "" : rate}">${rate === null ? "–" : rate + "%"}</b>
            <span>attendance rate</span>
          </div>
          <div class="att-chips">${chips}</div>
        </div>
        <div class="att-bar" role="img" aria-label="Attendance rate ${rate === null ? "not available" : rate + " percent"}">
          <span style="--w:${rate === null ? 0 : rate}%"></span>
        </div>
        <p class="muted">Late counts as attended. Excused absences are not counted against you.</p>
      </div>
      <h2>My sessions</h2>
      <ul class="work att-list">
        ${rows.map((r, i) => `
          <li style="--i:${i}">
            <span><b>${fmtDate(r.date)}</b><br><small>${esc(r.topic)}</small></span>
            <span class="att-badge att-${r.status}">${STATUS[r.status]}</span>
          </li>`).join("")}
      </ul>
    `;
  }

  function attendanceBody(c) {
    return c.teacher === "You" ? teacherAttendance(c) : studentAttendance(c);
  }

  function addTab(html, isActive) {
    return html.replace(/(<div class="tabs">)([\s\S]*?)(<\/div>)/,
      (m, open, inner, close) => {
        if (isActive) inner = inner.replace(/class="active"/g, 'class=""');
        return open + inner +
          `<button data-tab="attendance" class="${isActive ? "active" : ""}">Attendance</button>` + close;
      });
  }

  const baseClassView = classView;
  classView = function (c) {
    if (state.tab !== "attendance") return addTab(baseClassView(c), false);

    const saved = state.tab;
    let html;
    state.tab = "people";
    try { html = baseClassView(c); }
    finally { state.tab = saved; }

    html = addTab(html, true);
    const tabsAt = html.indexOf('<div class="tabs">');
    const end = html.indexOf("</div>", tabsAt) + 6;
    return html.slice(0, end) + attendanceBody(c);
  };

  function replaceClass(updated) {
    const index = state.classes.findIndex(x => x.id === updated.id);
    if (index !== -1) state.classes[index] = updated;
    state.attSessionId = null;
    render();
  }

  document.addEventListener("click", async e => {
    const button = e.target.closest("button");
    if (!button) return;
    const c = current();
    if (!c || state.view !== "class" || state.tab !== "attendance" || c.teacher !== "You") return;

    if (button.id === "attStart") {
      const date = $("#attDate") && $("#attDate").value;
      const topic = $("#attTopic") && $("#attTopic").value.trim();
      if (!date) { alert("Please choose an attendance date."); return; }
      button.disabled = true;
      try {
        const result = await api("att_start", { class_id: c.id, date, topic });
        replaceClass(result.class);
      } catch (ex) { button.disabled = false; fail(ex); }
    }

    if (button.dataset.attAll) {
      const session = (c.attendance || []).find(x => x.id === state.attSessionId);
      if (!session) return;
      button.disabled = true;
      try {
        await api("att_all", { session_id: session.id, status: button.dataset.attAll });
        const result = await api("bootstrap");
        state.classes = result.classes || state.classes;
        render();
      } catch (ex) { button.disabled = false; fail(ex); }
    }

    if (button.id === "attDelete") {
      const session = (c.attendance || []).find(x => x.id === state.attSessionId);
      if (!session || !confirm("Delete this attendance session and all its student records?")) return;
      button.disabled = true;
      try {
        await api("att_delete", { session_id: session.id });
        const result = await api("bootstrap");
        state.classes = result.classes || state.classes;
        state.attSessionId = null;
        render();
      } catch (ex) { button.disabled = false; fail(ex); }
    }
  });

  document.addEventListener("change", async e => {
    const el = e.target;
    const c = current();
    if (!c || state.view !== "class" || state.tab !== "attendance" || c.teacher !== "You") return;

    if (el.id === "attSession") {
      state.attSessionId = Number(el.value) || null;
      render();
      return;
    }

    if (el.matches("[data-att-student]")) {
      const session = (c.attendance || []).find(x => x.id === state.attSessionId);
      if (!session) return;
      const studentId = Number(el.dataset.attStudent);
      const studentName = Object.keys(c.ids || {}).find(name => Number(c.ids[name]) === studentId);
      const previous = studentName ? session.records[studentName] : null;
      el.disabled = true;
      try {
        await api("att_set", { session_id: session.id, student_id: studentId, status: el.value });
        if (studentName) session.records[studentName] = el.value;
        render();
      } catch (ex) {
        if (studentName && previous) session.records[studentName] = previous;
        fail(ex);
        render();
      }
    }
  });

  function animateRate() {
    if (state.view !== "class" || state.tab !== "attendance") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = document.querySelector(".att-rate b[data-rate]");
    if (!el || el.dataset.rate === "") return;
    const to = +el.dataset.rate, start = performance.now(), time = 900;
    el.textContent = "0%";
    const tick = now => {
      const p = Math.min(1, (now - start) / time);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + "%";
      if (p < 1 && el.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const baseRender = render;
  render = function () { baseRender(); animateRate(); };
  render();
})();



(function () {
  const gate = document.getElementById("gate");

  if (!gate) return;

  const behind = [document.querySelector(".top"), document.querySelector(".shell")];

  function lock(on) {
    gate.hidden = !on;
    document.body.classList.toggle("gated", on);

    behind.forEach(el => {
      if (el) el.inert = on;
    });
  }

  fetch("classroom_api.php?action=me", { credentials: "same-origin" })
    .then(r => r.json())
    .then(d => {
      if (!d || !("user" in d)) return;

      if (d.user) {
        syncAccountTheme(d.user);

        if (window.silidPlayIntro) window.silidPlayIntro(d.user.name);

        return;
      }

      resetTheme();

      document.documentElement.classList.remove("has-intro");

      const intro = document.getElementById("intro");

      if (intro) intro.remove();

      lock(true);
      document.getElementById("gateSignIn").focus();
    })
    .catch(() => {
    });
})();



refresh();

window.addEventListener("pageshow", e => {
  if (e.persisted) refresh();
});



document.addEventListener("click", e => {
  const t = e.target.closest("button");
  if (!t) return;

  if (t.dataset.submitOpen) {
    const [cid, wid] = t.dataset.submitOpen.split(":");
    showSubmitMenu(t, +cid, +wid);
    return;
  }
  if (t.id === "submissionAdd") {
    const wrap = t.closest("[data-submit-class]");
    showSubmitMenu(t, +wrap.dataset.submitClass, +wrap.dataset.submitWork);
    return;
  }
  if (t.id === "submissionTurnIn") {
    const wrap = t.closest("[data-submit-class]");
    const cid = +wrap.dataset.submitClass;
    const wid = +wrap.dataset.submitWork;
    t.disabled = true;
    api("set_done", { coursework_id: wid, done: true }).then(res => {
      const cls = state.classes.find(c => c.id === cid);
      const work = cls && cls.work.find(w => w.id === wid);
      if (work) { work.done = res.done; work.submissionStatus = "turned_in"; work.grade = null; work.returnedAt = null; work.turnedInAt = res.turnedInAt || new Date().toISOString(); }
      $("#modal").close();
      render();
    }).catch(ex => { t.disabled = false; $("#submissionErr").textContent = ex.message; });
    return;
  }
  if (t.dataset.submitTurnin) {
    const cid = +t.dataset.cid, wid = +t.dataset.submitTurnin;
    api("set_done", { coursework_id: wid, done: true }).then(res => {
      const cls = state.classes.find(c => c.id === cid);
      const work = cls && cls.work.find(w => w.id === wid);
      if (work) { work.done = res.done; work.submissionStatus = "turned_in"; work.grade = null; work.returnedAt = null; work.turnedInAt = res.turnedInAt || new Date().toISOString(); }
      render();
    }).catch(fail);
    return;
  }
  if (t.dataset.submitReclaim) {
    const wid = +t.dataset.submitReclaim;
    const cls = current();
    api("set_done", { coursework_id: wid, done: false }).then(res => {
      const work = cls && cls.work.find(w => w.id === wid);
      if (work) { work.done = res.done; work.submissionStatus = "assigned"; work.turnedInAt = null; }
      render();
    }).catch(fail);
    return;
  }
  if (t.dataset.openAssignment) {
    const [cid, wid] = t.dataset.openAssignment.split(":");
    navigateTo("assignment", +cid, +wid);
    return;
  }
  if (t.dataset.streamWork) {
    const cls = current();
    navigateTo("assignment", cls.id, +t.dataset.streamWork);
    return;
  }

  if (t.id === "newAnn") {
    openAnnouncement();
    return;
  }

  if (!t.closest("#af")) return;

  const ed = $("#annText");

  if (t.dataset.attach !== undefined) {
    $("#annLinkRow").hidden = true;
    $("#annFile").click();
    return;
  }

  if (t.dataset.annAdd) {
    openAnnLinkRow(t.dataset.annAdd);
    return;
  }
  if (t.dataset.annLinkadd !== undefined) {
    addAnnLink();
    return;
  }
  if (t.dataset.annLinkcancel !== undefined) {
    $("#annLinkRow").hidden = true;
    return;
  }
  if (t.dataset.rmannlink !== undefined) {
    annLinks.splice(+t.dataset.rmannlink, 1);
    drawAnnFiles();
    return;
  }

  if (t.dataset.rmfile !== undefined) {
    annFiles.splice(+t.dataset.rmfile, 1);
    $("#err").textContent = "";
    drawAnnFiles();
    return;
  }

  if (t.dataset.fmt) {
    ed.focus();

    if (t.dataset.fmt === "link") {
      const url = (prompt("Paste a link (https://...)") || "").trim();

      if (/^https?:\/\//i.test(url)) {
        document.execCommand("createLink", false, url);
      }
    } else {
      document.execCommand(t.dataset.fmt, false, null);
    }

    ed.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }

  if (t.id === "annPost") {
    const html = cleanHtml(ed.innerHTML).trim();
    const err = $("#err");

    if (!ed.textContent.trim() && !annFiles.length && !annLinks.length) return;

    t.disabled = true;
    err.textContent = "";

    const form = new FormData();

    form.append("class_id", $("#annClass").value);
    form.append("text", html);
    annFiles.forEach(f => form.append("files[]", f, f.name));
    form.append("links", JSON.stringify(annLinks));

    const label = t.textContent;

    if (annFiles.length) t.textContent = "Uploading...";

    api("create_post", form).then(res => {
      const k = state.classes.find(x => x.id === +$("#annClass").value);

      if (k) k.posts.unshift(res.post);

      $("#modal").close();

      if (k && k.id !== state.id) navigateTo("class", k.id, "stream");
      else render();
    }).catch(ex => {
      t.disabled = false;
      t.textContent = label;

      if (ex.status === 401) fail(ex);
      else err.textContent = ex.message;
    });
  }
});

document.addEventListener("change", e => {
  if (e.target.id !== "submissionFilePicker") return;
  const wrap = e.target.closest("[data-submit-class]") || $(".submission-modal");
  if (!wrap || !e.target.files.length) return;
  const cid = +wrap.dataset.submitClass;
  const wid = +wrap.dataset.submitWork;
  const form = new FormData();
  form.append("coursework_id", wid);
  [...e.target.files].forEach(file => form.append("files[]", file, file.name));
  const err = $("#submissionErr");
  err.textContent = "Uploading your work...";
  api("upload_submission", form).then(res => {
    const cls = state.classes.find(c => c.id === cid);
    const work = cls && cls.work.find(w => w.id === wid);
    if (work) work.submissionFiles = res.files || [];
    const list = $("#submissionFiles");
    if (list) list.innerHTML = submissionListHtml(res.files || [], true);
    err.textContent = "Files added. You can now turn in your work.";
    render();
    e.target.value = "";
  }).catch(ex => { err.textContent = ex.message; });
});

document.addEventListener("input", e => {
  if (e.target.id !== "annText") return;

  updateAnnPost();
});

document.addEventListener("change", e => {
  if (e.target.id !== "annFile") return;

  const problems = [];

  [...e.target.files].forEach(f => {
    if (!FILE_TYPES.includes(fileExt(f.name))) {
      problems.push(`"${f.name}" is not an allowed file type.`);
    } else if (f.size > FILE_MAX_MB * 1048576) {
      problems.push(`"${f.name}" is bigger than ${FILE_MAX_MB} MB.`);
    } else if (annFiles.some(x => x.name === f.name && x.size === f.size)) {
    } else if (annFiles.length + annLinks.length >= FILE_MAX_COUNT) {
      if (!problems.some(p => p.startsWith("You can attach"))) {
        problems.push(`You can attach up to ${FILE_MAX_COUNT} items.`);
      }
    } else {
      annFiles.push(f);
    }
  });

  e.target.value = "";
  $("#err").textContent = problems.join(" ");
  drawAnnFiles();
});

document.addEventListener("paste", e => {
  if (e.target.id !== "annText") return;

  e.preventDefault();
  document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text"));
});


}





function startAuthPage() {
  const emailForm = document.getElementById("emailForm");

  if (!emailForm) return;



  const codeForm = document.getElementById("codeForm");
  const emailStep = document.getElementById("emailStep");
  const codeStep = document.getElementById("codeStep");
  const resendBtn = document.getElementById("resendBtn");
  const themeBtn = document.getElementById("themeBtn");

  const purpose = location.pathname.toLowerCase().includes("signup") ? "signup" : "signin";
  const isSignup = purpose === "signup";

  let email = "";
  let fullName = "";
  let timer = null;



  const paintTheme = () => {
    const next = nextPlain();

    themeBtn.hidden = !["light", "dark"].includes(currentTheme());

    themeBtn.textContent = next.icon;
    themeBtn.setAttribute("aria-label", `Switch to ${next.label} theme`);
  };

  paintTheme();

  onThemeSynced = paintTheme;

  themeBtn.addEventListener("click", () => {
    applyTheme(nextPlain().id, false);
    paintTheme();
  });



  const setErr = (form, msg) => {
    form.querySelector(".err").textContent = msg || "";
  };

  const busy = (form, on, text) => {
    const b = form.querySelector(".primary");

    if (on) b.dataset.label = b.textContent;

    b.disabled = on;
    b.textContent = on ? text : (b.dataset.label || b.textContent);
  };

  const showStep = step => {
    emailStep.hidden = step !== "email";
    codeStep.hidden = step !== "code";

    (step === "email" ? emailForm.elements.email : codeForm.elements.code).focus();
  };

  const cooldown = seconds => {
    clearInterval(timer);

    let left = seconds;

    const paint = () => {
      resendBtn.disabled = left > 0;
      resendBtn.textContent = left > 0 ? `Resend code (${left}s)` : "Resend code";
    };

    paint();

    timer = setInterval(() => {
      left -= 1;
      paint();

      if (left <= 0) clearInterval(timer);
    }, 1000);
  };

  async function sendCode(form) {
    const res = await api("send_code", { email, purpose });

    cooldown(res.resend || 60);
    return res;
  }



  const views = {
    loading: document.getElementById("loadingView"),
    account: document.getElementById("accountView"),
    form: document.getElementById("formView")
  };

  const show = name => {
    Object.entries(views).forEach(([k, el]) => {
      if (el) el.hidden = k !== name;
    });
  };

  if (isSignup) {
    api("me").then(d => {
      if (d.user) location.replace(HOME);
      else resetTheme();
    }).catch(() => {});
  } else {
    api("me").then(d => {
      if (!d.user) {
        resetTheme();
        show("form");
        emailForm.elements.email.focus();
        return;
      }

      syncAccountTheme(d.user);

      const av = document.getElementById("acctAvatar");
      if (safeAvatar(d.user.avatar)) {
        av.innerHTML = `<img class="av-img" src="${esc(safeAvatar(d.user.avatar))}" alt="" referrerpolicy="no-referrer">`;
      } else {
        av.textContent = d.user.initials || "?";
      }
      document.getElementById("acctName").textContent = d.user.name;
      document.getElementById("acctEmail").textContent = d.user.email;

      show("account");
      document.getElementById("continueBtn").focus();
    }).catch(() => {
      show("form");
    });

    document.getElementById("continueBtn").addEventListener("click", () => {
      location.href = HOME;
    });

    document.getElementById("switchBtn").addEventListener("click", async () => {
      try {
        await api("logout", {});
      } catch (e) {}

      resetTheme();
      show("form");
      emailForm.elements.email.focus();
    });
  }



  emailForm.addEventListener("submit", async e => {
    e.preventDefault();
    setErr(emailForm, "");

    const value = String(new FormData(emailForm).get("email") || "").trim().toLowerCase();

    if (!/^\S+@\S+\.\S+$/.test(value)) {
      return setErr(emailForm, "Enter a valid email address.");
    }

    if (isSignup) {
      fullName = String(new FormData(emailForm).get("name") || "").trim();

      if (fullName.length < 2) {
        return setErr(emailForm, "Enter your name.");
      }
    }

    email = value;
    busy(emailForm, true, "Sending...");

    try {
      await sendCode(emailForm);

      document.getElementById("sentTo").textContent = email;
      codeForm.reset();
      setErr(codeForm, "");
      showStep("code");
    } catch (ex) {
      setErr(emailForm, ex.message);
    }

    busy(emailForm, false);
  });



  codeForm.elements.code.addEventListener("input", e => {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6);
  });

  codeForm.addEventListener("submit", async e => {
    e.preventDefault();
    setErr(codeForm, "");

    const code = codeForm.elements.code.value.trim();

    if (!/^\d{6}$/.test(code)) {
      return setErr(codeForm, "Enter the 6-digit code from the email.");
    }

    busy(codeForm, true, "Verifying...");

    try {
      const res = await api("verify_code", { email, purpose, code, name: fullName });

      if (res && res.user) syncAccountTheme(res.user);

      location.href = HOME;
      return;
    } catch (ex) {
      setErr(codeForm, ex.message);
    }

    busy(codeForm, false);
  });

  resendBtn.addEventListener("click", async () => {
    setErr(codeForm, "");
    resendBtn.disabled = true;

    try {
      await sendCode(codeForm);
      setErr(codeForm, "A new code is on its way.");
    } catch (ex) {
      setErr(codeForm, ex.message);
      cooldown(5);
    }
  });

  document.getElementById("changeBtn").addEventListener("click", () => {
    clearInterval(timer);
    setErr(emailForm, "");
    showStep("email");
  });
}





if (document.getElementById("main")) {
  startApp();
} else {
  document.addEventListener("DOMContentLoaded", startAuthPage);
}



document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target && e.target.id === "annLinkInput") {
    e.preventDefault();
    addAnnLink();
    return;
  }

  if (e.key === "Enter" && e.target && e.target.id === "workLinkInput") {
    e.preventDefault();
    addWorkLink();
    return;
  }

  if (e.key !== "Enter" || !e.target || e.target.name !== "newtopic") return;

  e.preventDefault();

  const add = e.target.parentNode.querySelector("[data-addtopic]");

  if (add) add.click();
});

;
(() => {
  const toLocal = iso => {
    if (!iso) return "";
    const d = new Date(iso);
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  function editor(title, fields, save) {
    const dlg = document.createElement("dialog");
    dlg.style.cssText = "width:min(92vw,460px);padding:20px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink)";
    const box = "display:block;width:100%;box-sizing:border-box;margin:4px 0 12px;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit";
    dlg.innerHTML = `<form method="dialog"><h3></h3><div></div><p role="alert" style="color:var(--danger)"></p>
      <button type="button" data-x>Cancel</button> <button type="submit">Save</button></form>`;
    dlg.querySelector("h3").textContent = title;
    const inputs = {};
    for (const [key, label, value, type] of fields) {
      const wrap = document.createElement("label");
      wrap.textContent = label;
      const rich = type === "rich";
      const el = document.createElement(rich ? "div" : type === "area" ? "textarea" : "input");
      el.style.cssText = box;
      if (rich) { el.contentEditable = "true"; el.innerHTML = value || ""; }
      else {
        if (el.tagName === "INPUT") el.type = type || "text";
        el.value = value ?? "";
      }
      wrap.append(el);
      dlg.querySelector("div").append(wrap);
      inputs[key] = () => (rich ? el.innerHTML : el.value);
    }
    dlg.querySelector("[data-x]").onclick = () => dlg.close();
    dlg.onclose = () => dlg.remove();
    dlg.querySelector("form").onsubmit = async e => {
      e.preventDefault();
      const data = {};
      for (const k in inputs) data[k] = inputs[k]();
      try {
        await save(data);
        dlg.close();
        await refresh();
      } catch (err) {
        dlg.querySelector("[role=alert]").textContent = err.message;
      }
    };
    document.body.append(dlg);
    dlg.showModal();
  }

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-editpost],[data-editwork],[data-cm=edit],[data-cm=newcode]");
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    const d = t.dataset;
    document.querySelector("#cmenu").hidden = true;
    document.querySelectorAll("[data-post-menu-content]").forEach(m => (m.hidden = true));

    if (d.cm) {
      const c = state.classes.find(x => x.id === +d.id);
      if (d.cm === "newcode") {
        if (confirm("Reset the join code? The old code will stop working.")) {
          api("reset_code", { class_id: c.id })
            .then(r => { alert("New join code: " + r.code); return refresh(); })
            .catch(err => alert(err.message));
        }
        return;
      }
      const f = k => (c[k] === "No section" ? "" : c[k]);
      editor("Edit class",
        [["name", "Class name", f("name")], ["section", "Section", f("section")], ["subject", "Subject", f("subject")],
         ["room", "Room", f("room")], ["day", "Days", f("day")], ["time", "Time", f("time")]],
        data => api("edit_class", { class_id: c.id, ...data }));
    } else if (d.editpost !== undefined) {
      const post = current().posts[+d.editpost];
      editor("Edit post", [["text", "Post", post.text, "rich"]],
        data => api("edit_post", { post_id: post.id, ...data }));
    } else {
      const c = current();
      const material = (c.materials || []).some(x => x.id === +d.editwork);
      const w = [...c.work, ...(c.materials || [])].find(x => x.id === +d.editwork);
      const fields = [["title", "Title", w.title], ["instructions", "Instructions", w.instructions, "area"]];
      if (!material) fields.push(["points", "Points (blank = ungraded)", w.points, "number"],
                                 ["due", "Due date", toLocal(w.due), "datetime-local"]);
      editor("Edit classwork", fields, data => api("edit_work", {
        id: w.id, ...data, due: data.due ? new Date(data.due).toISOString() : null
      }));
    }
  }, true);
})();

;
(() => {
  const EVERY = 60000;
  let lastJson = "", running = false;

  const bell = document.createElement("button");
  bell.type = "button";
  bell.className = "icon";
  bell.style.position = "relative";
  bell.innerHTML = '&#128276;<b hidden style="position:absolute;top:0;right:0;min-width:16px;border-radius:8px;background:var(--danger);color:#fff;font-size:11px"></b>';
  bell.setAttribute("aria-label", "Notifications");
  const panel = document.createElement("div");
  panel.hidden = true;
  panel.style.cssText = "position:fixed;top:64px;right:8px;z-index:50;width:min(92vw,340px);max-height:70vh;overflow:auto;padding:6px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18)";
  const spacer = document.querySelector("header.top .spacer");
  if (!spacer) return;
  spacer.after(bell);
  document.body.append(panel);

  const key = () => "silid_notif_" + (state.user && (state.user.id || state.user.email));
  const load = () => {
    try { return JSON.parse(localStorage.getItem(key())); } catch (e) { return null; }
  };
  const save = s => {
    try { localStorage.setItem(key(), JSON.stringify(s)); } catch (e) {   }
  };

  function events(c) {
    const out = [];
    const add = (id, pref, text) => out.push({ id, pref, text, cid: c.id });
    const teaching = c.teacher === "You";
    for (const p of c.posts || []) {
      if (p.who !== "You") add("p" + p.id, "t_posts", `${p.who} posted in ${c.name}`);
      else for (const m of p.comments || []) {
        if (m.who !== "You") add("c" + m.id, "c_posts", `${m.who} replied to your post in ${c.name}`);
      }
    }
    if (!teaching) {
      for (const w of [...(c.work || []), ...(c.materials || [])]) {
        add("w" + w.id, "t_posts", `New in ${c.name}: ${w.title}`);
        if (w.submissionStatus === "returned") add("r" + w.id, "t_grades", `Returned: ${w.title}`);
        const left = w.due ? new Date(w.due) - Date.now() : -1;
        if (!w.done && left > 0 && left < 86400000) add("d" + w.id, "t_due", `Due within 24 hours: ${w.title}`);
      }
    }
    return out;
  }

  function check(classes, prefs) {
    const old = load();
    const s = old || { seen: [], classes: [], list: [], unread: 0 };
    const seen = new Set(s.seen);
    const fresh = [];
    for (const c of classes) {
      const known = old && s.classes.includes(c.id);
      for (const ev of events(c)) {
        if (seen.has(ev.id)) continue;
        seen.add(ev.id);
        if (known && prefs[ev.pref] !== false && (prefs.cls || {})[c.id] !== false) fresh.push(ev);
      }
    }
    s.seen = [...seen].slice(-2000);
    s.classes = classes.map(c => c.id);
    s.list = [...fresh, ...s.list].slice(0, 30);
    s.unread += fresh.length;
    save(s);
    badge(s);
    if (fresh.length && document.hidden && window.Notification && Notification.permission === "granted") {
      try {
        new Notification("Silid-Aralan", { body: fresh.length > 1 ? `${fresh.length} new updates` : fresh[0].text });
      } catch (e) {   }
    }
  }

  function badge(s) {
    const b = bell.querySelector("b");
    b.textContent = Math.min(s.unread, 99);
    b.hidden = !s.unread;
  }

  function busy() {
    const a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
    const open = document.querySelectorAll('dialog[open], [role="dialog"], [role="menu"], [data-post-menu-content]');
    if ([...open].some(el => el.getClientRects().length)) return true;
    return [...document.querySelectorAll("#main textarea, #main input, #main [contenteditable=true]")].some(el =>
      el.type === "file" ? el.files.length :
      el.isContentEditable ? el.textContent.trim() :
      !/^(checkbox|radio|button|submit)$/.test(el.type) && el.value !== el.defaultValue);
  }

  async function poll() {
    if (running || !state.loaded || !state.user) return;
    running = true;
    try {
      const d = await api("bootstrap");
      const classes = d.classes || [];
      check(classes, Object.assign({}, PREF_DEFAULTS, d.prefs));
      const json = JSON.stringify(classes);
      if (json !== lastJson && !document.hidden && !busy()) {
        lastJson = json;
        state.classes = classes;
        if (state.view === "class" && !current()) { state.view = "home"; state.id = null; }
        const y = scrollY;
        render();
        scrollTo(0, y);
      }
    } catch (e) {
    } finally {
      running = false;
    }
  }

  bell.onclick = () => {
    panel.hidden = !panel.hidden;
    if (panel.hidden) return;
    if (window.Notification && Notification.permission === "default") Notification.requestPermission();
    const s = load() || { list: [], unread: 0 };
    panel.textContent = s.list.length ? "" : "No notifications yet.";
    for (const ev of s.list) {
      const row = document.createElement("button");
      row.type = "button";
      row.textContent = ev.text;
      row.style.cssText = "display:block;width:100%;padding:10px;border:0;border-radius:8px;background:none;color:inherit;text-align:left;font:inherit";
      row.onclick = () => {
        panel.hidden = true;
        if (!state.classes.some(c => c.id === ev.cid)) return;
        state.q = "";
        state.view = "class";
        state.id = ev.cid;
        render();
      };
      panel.append(row);
    }
    s.unread = 0;
    if (state.user) save(s);
    badge(s);
  };

  document.addEventListener("click", e => {
    if (!panel.contains(e.target) && !bell.contains(e.target)) panel.hidden = true;
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
  setTimeout(poll, 3000);
  setInterval(poll, EVERY);
})();

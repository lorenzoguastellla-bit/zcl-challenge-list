
const SUPABASE_URL = "https://wvbeipvosrusrutcwtdo.supabase.co"; "https://wvbeipvosrusrutctwdo.supabase.co";
const SUPABASE_KEY = "sb_publishable_VrRKk0LI8pzW--L0vaUugw_XX-8XBVt";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let data = { challenges: [], records: [], pending: [] };
let currentAdminTab = "pending";
let isAdmin = false;

const $ = id => document.getElementById(id);

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

function showView(name) {
  document.querySelectorAll(".view").forEach(v =>
    v.classList.toggle("active", v.id === "view-" + name)
  );
  document.querySelectorAll(".nav-link").forEach(b =>
    b.classList.toggle("active", b.dataset.view === name)
  );
  document.querySelector(".nav").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-view]").forEach(b =>
  b.addEventListener("click", () => showView(b.dataset.view))
);

document.querySelectorAll("[data-go]").forEach(b =>
  b.addEventListener("click", () => showView(b.dataset.go))
);

$("mobile-menu").onclick = () =>
  document.querySelector(".nav").classList.toggle("open");

$("search").addEventListener("input", renderChallenges);
$("sort-select").addEventListener("change", renderChallenges);

async function loadData() {
  try {
    const [challenges, records] = await Promise.all([
      db.from("challenges").select("*").order("rank"),
      db.from("records").select("*").order("created_at", { ascending: false })
    ]);

    if (challenges.error) throw challenges.error;
    if (records.error) throw records.error;

    data.challenges = challenges.data.map(c => ({
      ...c,
      levelId: c.level_id,
      thumbnail: c.thumbnail_url,
      proof: c.proof_url
    }));

    data.records = records.data.map(r => ({
      ...r,
      challengeId: r.challenge_id,
      challengeName: r.challenge_name
    }));

    renderAll();
  } catch (error) {
    console.error(error);
    toast("Could not load the list. Check your database.");
  }
}

async function loadPending() {
  if (!isAdmin) return;

  const { data: submissions, error } = await db
    .from("submissions")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    toast("Could not load submissions.");
    return;
  }

  data.pending = submissions.map(p => ({
    ...p,
    levelId: p.level_id,
    challengeId: p.challenge_id,
    challengeName: p.challenge_name,
    progress: p.progress,
    proof: p.proof_url,
    evidencePath: p.evidence_path
  }));

 updateStats();
}

function renderAll() {
  renderChallenges();
  renderRecords();
  updateStats();
  populateChallengeSelect();

  if (!$("admin-modal").classList.contains("hidden")) {
    renderAdmin();
  }
}

function updateStats() {
  $("stat-levels").textContent = data.challenges.length;
  $("stat-records").textContent = data.records.length;
  $("stat-pending").textContent = data.pending.length;
  $("pending-badge").textContent = data.pending.length;
}

function renderChallenges() {
  const q = $("search").value.toLowerCase();
  const sort = $("sort-select").value;

  let arr = [...data.challenges].filter(x =>
    [x.name, x.creator, x.verifier, x.levelId]
      .join(" ").toLowerCase().includes(q)
  );

  if (sort === "name") arr.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "creator") arr.sort((a, b) => a.creator.localeCompare(b.creator));
  if (sort === "rank") arr.sort((a, b) => a.rank - b.rank);

  $("challenge-list").innerHTML = arr.map(x => `
    <div class="challenge-row" data-id="${esc(x.id)}">
      <div class="rank ${x.rank <= 3 ? "top" : ""}">#${x.rank}</div>
      <div class="level-cell">
        <div class="level-thumb">
          ${x.thumbnail ? `<img src="${esc(x.thumbnail)}" alt="">` : "Z"}
        </div>
        <div class="level-info">
          <strong>${esc(x.name)}</strong>
          <small>ID: ${esc(x.levelId)}</small>
        </div>
      </div>
      <div class="creator">${esc(x.creator)}</div>
      <div class="verifier">${esc(x.verifier || "—")}</div>
      <div class="difficulty">${esc(x.difficulty || "EXTREME")}</div>
    </div>
  `).join("");

  $("empty-state").classList.toggle("hidden", arr.length !== 0);
  $("showing-count").textContent = arr.length;

  document.querySelectorAll(".challenge-row").forEach(row => {
    row.onclick = () => openDetail(row.dataset.id);
  });
}

function openDetail(id) {
  const x = data.challenges.find(c => String(c.id) === String(id));
  if (!x) return;

  $("detail-content").innerHTML = `
    <div class="eyebrow">ZCL RANKING • #${x.rank}</div>
    <div class="detail-top">
      <div class="level-thumb">
        ${x.thumbnail ? `<img src="${esc(x.thumbnail)}" alt="">` : "Z"}
      </div>
      <div>
        <h2>${esc(x.name)}</h2>
        <span class="difficulty">${esc(x.difficulty || "EXTREME")}</span>
      </div>
    </div>
    <div class="detail-meta">
      <div><small>Creator</small><strong>${esc(x.creator)}</strong></div>
      <div><small>Verifier</small><strong>${esc(x.verifier || "—")}</strong></div>
      <div><small>Level ID</small><strong>${esc(x.levelId)}</strong></div>
      <div><small>List position</small><strong>#${x.rank}</strong></div>
    </div>
    <p class="detail-proof">
      ${esc(x.notes || "No additional notes.")}
      ${x.proof ? `<br><br><a href="${esc(x.proof)}" target="_blank" rel="noopener">View proof / showcase ↗</a>` : ""}
    </p>
  `;

  $("detail-modal").classList.remove("hidden");
}

function renderRecords() {
  $("records-list").innerHTML = data.records.map(r => `
    <div class="record-card">
      <div>
        <strong>${esc(r.player)}</strong>
        <p>${esc(r.challengeName)} · ${esc(r.created_at ? new Date(r.created_at).toLocaleDateString() : "Approved")}</p>
      </div>
      <div class="record-percent">${esc(r.progress)}%</div>
    </div>
  `).join("");

  $("records-empty").classList.toggle("hidden", data.records.length > 0);
}

function populateChallengeSelect() {
  const s = $("record-challenge");
  const old = s.value;

  s.innerHTML = data.challenges.map(c =>
    `<option value="${esc(c.id)}">${c.rank}. ${esc(c.name)}</option>`
  ).join("");

  if (old) s.value = old;
}

document.querySelectorAll(".form-tab").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll(".form-tab").forEach(x =>
      x.classList.toggle("active", x === b)
    );

    $("challenge-form").classList.toggle("hidden", b.dataset.form !== "challenge");
    $("record-form").classList.toggle("hidden", b.dataset.form !== "record");
  };
});

async function uploadEvidence(file) {
  if (!file) return null;

  if (file.size > 100 * 1024 * 1024) {
    throw new Error("Evidence must be smaller than 100 MB.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${crypto.randomUUID()}-${safeName}`;

  const { error } = await db.storage
    .from("zcl-submissions")
    .upload(path, file);

  if (error) throw error;
  return path;
}

async function submitForm(form, type) {
  const f = new FormData(form);
  const file = f.get("evidence");
  let evidencePath = null;

  try {
    if (file instanceof File && file.size > 0) {
      evidencePath = await uploadEvidence(file);
    }

    let submission = {
      type,
      status: "pending",
      proof_url: String(f.get("proof") || "").trim() || null,
      evidence_path: evidencePath,
      notes: String(f.get("notes") || "").trim()
    };

    if (type === "challenge") {
      submission.name = String(f.get("name")).trim();
      submission.creator = String(f.get("creator")).trim();
      submission.level_id = String(f.get("levelId")).trim();
      submission.verifier = String(f.get("verifier") || "").trim();
    } else {
      const challenge = data.challenges.find(
        c => String(c.id) === String(f.get("challenge"))
      );

      if (!challenge) throw new Error("Please select a valid challenge.");

      submission.challenge_id = challenge.id;
      submission.challenge_name = challenge.name;
      submission.player = String(f.get("player")).trim();
      submission.progress = Number(f.get("progress"));
    }

    const { error } = await db.from("submissions").insert(submission);
    if (error) throw error;

    form.reset();
    toast("Submission sent successfully!");
    if (isAdmin) await loadPending();

  } catch (error) {
    console.error(error);
    toast(error.message || "Submission failed.");
  }
}

$("challenge-form").onsubmit = e => {
  e.preventDefault();
  submitForm(e.target, "challenge");
};

$("record-form").onsubmit = e => {
  e.preventDefault();
  submitForm(e.target, "record");
};

async function checkAdmin() {
  const { data: { session } } = await db.auth.getSession();

  if (!session) {
    isAdmin = false;
    return false;
  }

  const { data: admin, error } = await db
    .from("admin_users")
    .select("user_id")
    .eq("user_id", session.user.id)
    .maybeSingle();

  isAdmin = !error && !!admin;
  return isAdmin;
}

async function openAdmin() {
  const { data: { session } } = await db.auth.getSession();

  if (!session) {
    const email = prompt("Enter your admin email:");
    if (!email) return;

    const password = prompt("Enter your admin password:");
    if (!password) return;

    const { error } = await db.auth.signInWithPassword({ email, password });

    if (error) {
      toast("Login failed: " + error.message);
      return;
    }
  }

  const allowed = await checkAdmin();

  if (!allowed) {
    await db.auth.signOut();
    toast("This account is not an authorized ZCL admin.");
    return;
  }

  $("admin-modal").classList.remove("hidden");
  await loadPending();
  renderAdmin();
}

$("admin-open").onclick = openAdmin;

document.querySelectorAll("[data-close]").forEach(b => {
  b.onclick = () => b.closest(".modal-backdrop").classList.add("hidden");
});

document.querySelectorAll(".modal-backdrop").forEach(b => {
  b.addEventListener("click", e => {
    if (e.target === b) b.classList.add("hidden");
  });
});

document.querySelectorAll(".admin-tab").forEach(b => {
  b.onclick = () => {
    currentAdminTab = b.dataset.admin;

    document.querySelectorAll(".admin-tab").forEach(x =>
      x.classList.toggle("active", x === b)
    );

    renderAdmin();
  };
});

async function renderAdmin() {
  if (!isAdmin) return;

  const host = $("admin-content");
  updateStats();

  if (currentAdminTab === "pending") {
    await loadPending();

    host.innerHTML = data.pending.length ? data.pending.map(p => `
      <div class="admin-item">
        <div>
          <strong>
            ${p.type === "challenge"
              ? "New challenge: " + esc(p.name)
              : "Record: " + esc(p.player) + " — " + esc(p.challengeName)}
          </strong>
          <p>
            ${p.type === "challenge"
              ? "Creator: " + esc(p.creator) + " · ID: " + esc(p.levelId)
              : "Progress: " + esc(p.progress) + "%"}
          </p>
          ${p.proof ? `<a class="subtle" href="${esc(p.proof)}" target="_blank" rel="noopener">Open proof ↗</a>` : ""}
          ${p.evidencePath ? `<button class="small-btn" data-evidence="${esc(p.id)}">Preview evidence</button>` : ""}
          ${p.evidencePath ? `<div id="evidence-${esc(p.id)}"></div>` : ""}
        </div>
        <div class="admin-actions">
          <button class="small-btn approve" data-approve="${esc(p.id)}">Approve</button>
          <button class="small-btn reject" data-reject="${esc(p.id)}">Reject</button>
        </div>
      </div>
    `).join("") : '<div class="admin-empty">No pending submissions.</div>';

    host.querySelectorAll("[data-evidence]").forEach(b => {
      b.onclick = () => previewEvidence(b.dataset.evidence);
    });

    host.querySelectorAll("[data-approve]").forEach(b => {
      b.onclick = () => approve(b.dataset.approve);
    });

    host.querySelectorAll("[data-reject]").forEach(b => {
      b.onclick = () => reject(b.dataset.reject);
    });

  } else {
    host.innerHTML = `
      <div class="admin-empty">
        List management will be available after the database list is loaded.
      </div>
      <div class="admin-item">
        <button class="small-btn" id="admin-refresh">Refresh list</button>
        <button class="small-btn" id="admin-logout">Log out</button>
      </div>
    `;

    $("admin-refresh").onclick = loadData;
    $("admin-logout").onclick = logout;
  }
}

async function previewEvidence(id) {
  const p = data.pending.find(x => String(x.id) === String(id));
  if (!p || !p.evidencePath) return;

  const { data: signed, error } = await db.storage
    .from("zcl-submissions")
    .createSignedUrl(p.evidencePath, 3600);

  if (error) {
    toast("Could not open evidence.");
    return;
  }

  const url = signed.signedUrl;
  const host = $("evidence-" + id);

  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(p.evidencePath)) {
    host.innerHTML = `<video controls playsinline style="width:100%;max-height:320px;margin-top:12px"><source src="${esc(url)}"></video>`;
  } else {
    host.innerHTML = `<a href="${esc(url)}" target="_blank" rel="noopener">Open uploaded evidence ↗</a>`;
  }
}

async function approve(id) {
  if (!isAdmin) return;

  const p = data.pending.find(x => String(x.id) === String(id));
  if (!p) return;

  let error;

  if (p.type === "challenge") {
    const { data: last, error: rankError } = await db
      .from("challenges")
      .select("rank")
      .order("rank", { ascending: false })
      .limit(1);

    if (rankError) {
      toast(rankError.message);
      return;
    }

    const { error: insertError } = await db.from("challenges").insert({
      rank: (last?.[0]?.rank || 0) + 1,
      name: p.name,
      creator: p.creator,
      level_id: p.levelId,
      verifier: p.verifier,
      difficulty: "EXTREME",
      proof_url: p.proof,
      notes: p.notes
    });

    error = insertError;
  } else {
    const { error: insertError } = await db.from("records").insert({
      challenge_id: p.challengeId,
      challenge_name: p.challengeName,
      player: p.player,
      progress: p.progress,
      proof_url: p.proof
    });

    error = insertError;
  }

  if (error) {
    toast(error.message);
    return;
  }

  await setSubmissionStatus(id, "approved");
  await loadData();
  await loadPending();
  toast("Submission approved!");
}

async function reject(id) {
  if (!isAdmin) return;
  await setSubmissionStatus(id, "rejected");
  await loadPending();
  toast("Submission rejected.");
}

async function setSubmissionStatus(id, status) {
  const { error } = await db.from("submissions")
    .update({ status })
    .eq("id", id);

  if (error) {
    console.error(error);
    toast(error.message);
  }
}

async function moveRank(id, delta) {
  if (!isAdmin) return;

  const arr = [...data.challenges].sort((a, b) => a.rank - b.rank);
  const i = arr.findIndex(c => String(c.id) === String(id));
  const j = i + delta;

  if (i < 0 || j < 0 || j >= arr.length) return;

  const first = arr[i];
  const second = arr[j];

  const { error: e1 } = await db.from("challenges")
    .update({ rank: second.rank }).eq("id", first.id);

  const { error: e2 } = await db.from("challenges")
    .update({ rank: first.rank }).eq("id", second.id);

  if (e1 || e2) {
    toast("Could not change ranking.");
    return;
  }

  await loadData();
}

async function logout() {
  await db.auth.signOut();
  isAdmin = false;
  $("admin-modal").classList.add("hidden");
  toast("Logged out.");
}

renderAll();
loadData();

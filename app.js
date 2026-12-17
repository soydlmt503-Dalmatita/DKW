const PB_URL = "https://dalmataklanworld.site";
const pb = new PocketBase(PB_URL);

function isEditableNode(node) {
  if (!node) return false;
  const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(el.closest("input, textarea, select, [contenteditable='true'], .allow-select"));
}

document.addEventListener("contextmenu", (e) => {
  if (!isEditableNode(e.target)) e.preventDefault();
});

["copy", "cut", "selectstart", "dragstart"].forEach((evtName) => {
  document.addEventListener(evtName, (e) => {
    if (!isEditableNode(e.target)) e.preventDefault();
  });
});

// PWA con icono limpio sin letras
let deferredInstallPrompt = null;
const installBtn = document.getElementById("btn-install-app");

function createCleanAppIconDataUrl(size) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#111b21";
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#00a884");
  grad.addColorStop(1, "#3390ec");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#111b21";
  ctx.beginPath();
  ctx.arc(size * 0.42, size * 0.44, size * 0.06, 0, Math.PI * 2);
  ctx.arc(size * 0.58, size * 0.44, size * 0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#111b21";
  ctx.lineWidth = Math.max(3, size * 0.045);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.54, size * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  return c.toDataURL("image/png");
}

function setupPwaManifestAndWorker() {
  const icon192 = createCleanAppIconDataUrl(192);
  const icon512 = createCleanAppIconDataUrl(512);
  if (icon192) {
    const appleLink = document.createElement("link");
    appleLink.rel = "apple-touch-icon";
    appleLink.href = icon192;
    document.head.appendChild(appleLink);
  }
  const manifestObj = {
    name: "DalmataklanWorld",
    short_name: "DKW",
    start_url: "./",
    scope: "./",
    display: "standalone",
    background_color: "#0b141a",
    theme_color: "#111b21",
    icons: [
      ...(icon192 ? [{ src: icon192, sizes: "192x192", type: "image/png" }] : []),
      ...(icon512 ? [{ src: icon512, sizes: "512x512", type: "image/png" }] : []),
    ],
  };
  const blob = new Blob([JSON.stringify(manifestObj)], { type: "application/manifest+json" });
  const manifestUrl = URL.createObjectURL(blob);
  const link = document.createElement("link");
  link.rel = "manifest";
  link.href = manifestUrl;
  document.head.appendChild(link);

  if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

setupPwaManifestAndWorker();

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installBtn?.classList.remove("hidden");
});

installBtn?.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.classList.add("hidden");
});

window.addEventListener("appinstalled", () => {
  installBtn?.classList.add("hidden");
});

const views = {
  welcome: document.getElementById("view-welcome"),
  login: document.getElementById("view-login"),
  rules: document.getElementById("view-rules"),
  profile: document.getElementById("view-profile"),
  messages: document.getElementById("view-messages"),
  chatRoom: document.getElementById("view-chat-room"),
  plans: document.getElementById("view-plans"),
  discover: document.getElementById("view-discover"),
  missions: document.getElementById("view-missions"),
  trends: document.getElementById("view-trends"),
  roulette: document.getElementById("view-roulette"),
  createPlan: document.getElementById("view-create-plan"),
  myPlans: document.getElementById("view-my-plans"),
  myProfile: document.getElementById("view-my-profile"),
  ecosystem: document.getElementById("view-ecosystem"),
};

const shellEl = document.getElementById("dkw-viewport");
const wtTopbar = document.getElementById("wt-topbar");
const wtMoreSheet = document.getElementById("wt-more-sheet");
const wtForwardModal = document.getElementById("wt-forward-modal");
const wtMemberModal = document.getElementById("wt-member-modal");
const wtQuickMsgModal = document.getElementById("wt-quick-msg-modal");
const bottomDock = document.getElementById("bottom-dock");
const sessionStrip = document.getElementById("session-strip");
const userBadge = document.getElementById("user-badge");
const unreadBadge = document.getElementById("unread-badge");

const navMessages = document.getElementById("nav-messages");
const navPlans = document.getElementById("nav-plans");
const navDiscover = document.getElementById("nav-discover");
const navCreate = document.getElementById("nav-create");
const navProfile = document.getElementById("nav-profile");

let activeConversationId = null;
let activePeerId = null;
let activePeerRecord = null;
let unsubscribeMessages = null;
let unsubscribeConversations = null;
let unsubscribeMembers = null;
let presenceInterval = null;
let cachedPlans = [];
let cachedConversations = [];
let lastRenderedMessages = [];
let selectedCategory = "Todos";
let selectedMood = "Todos";
let selectedTrendCountry = "Todos";
let discoverIndex = 0;
let duelModeEnabled = false;
let myPlansSubtab = "created";
let ecosystemTab = "tournaments";
let lastSpinIdea = null;
let typingCooldown = null;
let remoteTypingTimer = null;
let replyingToMessage = null;
let forwardPayload = null;
let selectedForwardTargets = new Set();
let quickMsgContext = null;

let pbPrefsRecord = null;
let savedPlanIdsPB = new Set();
let hiddenChatIdsPB = new Set();
let deletedChatIdsLocal = new Set();
let pinnedChatIdsLocal = new Set();
let viewingArchivedChats = false;
let isSendingQuickMsg = false;
let longPressChatTimer = null;
let ignoreNextChatClick = false;
let statusNotePB = "";
let lookingForPB = "";
let interestsPB = "";
let vibePB = "";
let avatarDataPB = "";

function toArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function getLocalChatSetsKey(suffix) {
  const me = pb.authStore.model?.id || "guest";
  return `dkw_${suffix}_${me}`;
}

function loadLocalChatLists() {
  try {
    const pinned = JSON.parse(localStorage.getItem(getLocalChatSetsKey("pinned")) || "[]");
    pinnedChatIdsLocal = new Set(Array.isArray(pinned) ? pinned : []);
  } catch (_) {
    pinnedChatIdsLocal = new Set();
  }
  try {
    const deleted = JSON.parse(localStorage.getItem(getLocalChatSetsKey("deleted")) || "[]");
    deletedChatIdsLocal = new Set(Array.isArray(deleted) ? deleted : []);
  } catch (_) {
    deletedChatIdsLocal = new Set();
  }
}

function saveLocalChatLists() {
  try {
    localStorage.setItem(getLocalChatSetsKey("pinned"), JSON.stringify(Array.from(pinnedChatIdsLocal)));
    localStorage.setItem(getLocalChatSetsKey("deleted"), JSON.stringify(Array.from(deletedChatIdsLocal)));
  } catch (_) {}
}

function escapeHTML(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getMemberAvatarSrc(member) {
  if (!member) return "";
  if (member.avatar_data && typeof member.avatar_data === "string" && member.avatar_data.startsWith("data:image/")) {
    return member.avatar_data;
  }
  return "";
}

function renderAvatarHTML(member, fallbackText, sizeClass = "wt-avatar") {
  const src = getMemberAvatarSrc(member);
  if (src) {
    return `<img src="${escapeHTML(src)}" alt="Foto" class="${sizeClass}" />`;
  }
  const initial = escapeHTML((fallbackText || member?.username || member?.name || "D").charAt(0).toUpperCase());
  return `<div class="${sizeClass}">${initial}</div>`;
}

// Presencia en línea REAL (solo si last_seen está dentro de los últimos 25 segundos)
function isMemberCurrentlyOnline(member) {
  if (!member || !member.last_seen) return false;
  const ts = new Date(member.last_seen).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 25000;
}

async function pingPresenceInPB(isLeaving = false) {
  const me = pb.authStore.model?.id;
  if (!me || !pb.authStore.isValid) return;
  const stamp = isLeaving ? new Date(Date.now() - 60000).toISOString() : new Date().toISOString();
  try {
    await pb.collection("members").update(me, { last_seen: stamp });
  } catch (_) {}
}

function startPresenceHeartbeat() {
  if (presenceInterval) clearInterval(presenceInterval);
  pingPresenceInPB(false);
  presenceInterval = setInterval(() => {
    if (!document.hidden && pb.authStore.isValid && pb.authStore.model) {
      pingPresenceInPB(false);
    }
  }, 12000);
}

document.addEventListener("visibilitychange", () => {
  if (!pb.authStore.isValid || !pb.authStore.model) return;
  if (document.hidden) pingPresenceInPB(true);
  else pingPresenceInPB(false);
});

window.addEventListener("beforeunload", () => {
  if (pb.authStore.isValid && pb.authStore.model) {
    pingPresenceInPB(true);
  }
});

function updateActiveChatPeerPresenceUI() {
  const tag = document.getElementById("chat-realtime-tag");
  if (!tag) return;
  if (activePeerRecord && isMemberCurrentlyOnline(activePeerRecord)) {
    tag.textContent = "en línea";
    tag.classList.remove("hidden");
  } else {
    tag.textContent = "";
    tag.classList.add("hidden");
  }
}

async function subscribeMembersPresence() {
  if (unsubscribeMembers) {
    unsubscribeMembers();
    unsubscribeMembers = null;
  }
  if (!pb.authStore.isValid || !pb.authStore.model) return;
  try {
    unsubscribeMembers = await pb.collection("members").subscribe("*", async (e) => {
      if (!e.record) return;
      if (activePeerId && e.record.id === activePeerId) {
        activePeerRecord = e.record;
        updateActiveChatPeerPresenceUI();
      }
      if (!views.messages.classList.contains("hidden")) {
        await loadConversations();
      }
    });
  } catch (_) {}
}

// Preferencias y datos guardados en PocketBase
async function syncUserPreferencesFromPB() {
  const me = pb.authStore.model?.id;
  if (!me) return;

  loadLocalChatLists();
  const u = pb.authStore.model || {};
  statusNotePB = u.status_note || "";
  lookingForPB = u.looking_for || "";
  interestsPB = u.interests || "";
  vibePB = u.vibe || "";
  avatarDataPB = u.avatar_data || "";

  savedPlanIdsPB = new Set(
    cachedPlans.filter((p) => toArray(p.saved_by).includes(me)).map((p) => p.id)
  );
  hiddenChatIdsPB = new Set(
    cachedConversations.filter((c) => toArray(c.hidden_for).includes(me)).map((c) => c.id)
  );

  try {
    const res = await pb.collection("user_preferences").getList(1, 1, {
      filter: `user = "${me}"`,
    });
    if (res.items && res.items[0]) {
      pbPrefsRecord = res.items[0];
      if (pbPrefsRecord.status_note) statusNotePB = pbPrefsRecord.status_note;
      if (pbPrefsRecord.looking_for) lookingForPB = pbPrefsRecord.looking_for;
      if (pbPrefsRecord.interests) interestsPB = pbPrefsRecord.interests;
      if (pbPrefsRecord.vibe) vibePB = pbPrefsRecord.vibe;
      toArray(pbPrefsRecord.saved_plans).forEach((id) => savedPlanIdsPB.add(id));
      toArray(pbPrefsRecord.hidden_chats).forEach((id) => hiddenChatIdsPB.add(id));
      toArray(pbPrefsRecord.deleted_chats).forEach((id) => deletedChatIdsLocal.add(id));
    } else {
      pbPrefsRecord = await pb.collection("user_preferences").create({
        user: me,
        saved_plans: Array.from(savedPlanIdsPB),
        hidden_chats: Array.from(hiddenChatIdsPB),
        deleted_chats: Array.from(deletedChatIdsLocal),
        status_note: statusNotePB,
        looking_for: lookingForPB,
        interests: interestsPB,
        vibe: vibePB,
      });
    }
  } catch (_) {
    pbPrefsRecord = null;
  }
}

async function persistDeletedChatsPB(nextSet) {
  const me = pb.authStore.model?.id;
  if (!me) return;
  deletedChatIdsLocal = new Set(nextSet);
  saveLocalChatLists();
  if (pbPrefsRecord) {
    try {
      pbPrefsRecord = await pb.collection("user_preferences").update(pbPrefsRecord.id, {
        deleted_chats: Array.from(deletedChatIdsLocal),
      });
    } catch (_) {}
  }
}

async function persistSavedPlansPB(nextSet) {
  const me = pb.authStore.model?.id;
  if (!me) return;
  savedPlanIdsPB = new Set(nextSet);
  if (pbPrefsRecord) {
    try {
      pbPrefsRecord = await pb.collection("user_preferences").update(pbPrefsRecord.id, {
        saved_plans: Array.from(savedPlanIdsPB),
      });
    } catch (_) {}
  }
}

async function persistHiddenChatsPB(nextSet) {
  const me = pb.authStore.model?.id;
  if (!me) return;
  hiddenChatIdsPB = new Set(nextSet);
  if (pbPrefsRecord) {
    try {
      pbPrefsRecord = await pb.collection("user_preferences").update(pbPrefsRecord.id, {
        hidden_chats: Array.from(hiddenChatIdsPB),
      });
    } catch (_) {}
  }
}

async function toggleSavedPlanIdPB(planId) {
  const next = new Set(savedPlanIdsPB);
  if (next.has(planId)) next.delete(planId);
  else next.add(planId);
  await persistSavedPlansPB(next);
}

async function hideChatIdPB(convId) {
  const next = new Set(hiddenChatIdsPB);
  next.add(convId);
  await persistHiddenChatsPB(next);
}

async function unhideChatIdPB(convId) {
  const next = new Set(hiddenChatIdsPB);
  next.delete(convId);
  const nextDel = new Set(deletedChatIdsLocal);
  nextDel.delete(convId);
  await persistDeletedChatsPB(nextDel);
  await persistHiddenChatsPB(next);
}

async function persistProfileDetailsPB() {
  const me = pb.authStore.model?.id;
  if (!me) return;
  const payload = {
    status_note: statusNotePB,
    looking_for: lookingForPB,
    interests: interestsPB,
    vibe: vibePB,
  };
  try {
    await pb.collection("members").update(me, payload);
  } catch (_) {}
  if (pbPrefsRecord) {
    try {
      pbPrefsRecord = await pb.collection("user_preferences").update(pbPrefsRecord.id, payload);
    } catch (_) {}
  }
}

// Compresor ligero de foto de perfil para ahorrar espacio en PocketBase
function compressAvatarFile(file, maxSize = 260, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxSize) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          }
        } else if (h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function hasCompletedProfile(user) {
  return Boolean(
    user &&
    user.is_over_18 === true &&
    Number(user.age) >= 18 &&
    user.name &&
    user.last_name &&
    user.username &&
    user.country
  );
}

function computePlanChemistry(plan) {
  const meUser = pb.authStore.model || {};
  let score = 76;
  const place = (plan.location || plan.place || "").trim().toLowerCase();
  const myCountry = (meUser.country || "").trim().toLowerCase();
  if (place && myCountry && place.includes(myCountry)) score += 11;
  const seed = ((plan.id || "dkw").charCodeAt(0) + (plan.title || "").length * 3) % 7;
  return Math.min(99, score + seed);
}

// Tarjeta de perfil con foto en grande y descripciones completas
window.openMemberProfileModal = async function (memberId, fallbackOwner) {
  if (!memberId) return;
  let member = fallbackOwner || null;
  try {
    member = await pb.collection("members").getOne(memberId);
  } catch (_) {}
  if (!member) return;

  const online = isMemberCurrentlyOnline(member);
  const body = document.getElementById("wt-member-modal-body");
  const fullName = `${member.name || ""} ${member.last_name || ""}`.trim();
  const bioText = member.status_note || "";
  const lookingText = member.looking_for || "";
  const interestsText = member.interests || "";
  const vibeText = member.vibe || "";

  body.innerHTML = `
    <div class="wt-member-hero">
      ${renderAvatarHTML(member, member.username || member.name, "wt-avatar-lg")}
      <div>
        <strong style="font-size:1.05rem;">@${escapeHTML(member.username || "miembro")}</strong>
        ${fullName ? `<div class="wt-muted">${escapeHTML(fullName)}</div>` : ""}
        <div class="wt-muted">
          ${member.age ? `${escapeHTML(String(member.age))} años` : ""}${member.country ? ` · ${escapeHTML(member.country)}` : ""}
          ${online ? ` · <span class="wt-online">en línea</span>` : ""}
        </div>
      </div>
    </div>
    <div class="wt-member-meta-list">
      <div class="wt-member-meta-row"><strong>Estado:</strong> ${bioText ? escapeHTML(bioText) : `<span class="wt-muted">Sin estado escrito.</span>`}</div>
      ${lookingText ? `<div class="wt-member-meta-row"><strong>Busca:</strong> ${escapeHTML(lookingText)}</div>` : ""}
      ${interestsText ? `<div class="wt-member-meta-row"><strong>Intereses:</strong> ${escapeHTML(interestsText)}</div>` : ""}
      ${vibeText ? `<div class="wt-member-meta-row"><strong>Estilo / Vibe:</strong> ${escapeHTML(vibeText)}</div>` : ""}
    </div>
  `;
  wtMemberModal.classList.remove("hidden");
};

document.getElementById("btn-close-member-modal")?.addEventListener("click", () => {
  wtMemberModal.classList.add("hidden");
});

document.getElementById("chat-room-peer-trigger")?.addEventListener("click", () => {
  if (activePeerId) {
    window.openMemberProfileModal(activePeerId, activePeerRecord);
  }
});

// Menú superior
document.getElementById("btn-top-more")?.addEventListener("click", () => {
  wtMoreSheet.classList.toggle("hidden");
});

document.getElementById("btn-close-more")?.addEventListener("click", () => {
  wtMoreSheet.classList.add("hidden");
});

document.getElementById("wt-brand-title")?.addEventListener("click", async () => {
  wtMoreSheet.classList.add("hidden");
  viewingArchivedChats = false;
  showView("messages");
  await loadConversations();
  await refreshUnreadCount();
});

document.getElementById("btn-top-dm")?.addEventListener("click", async () => {
  wtMoreSheet.classList.add("hidden");
  viewingArchivedChats = false;
  showView("messages");
  await loadConversations();
  await refreshUnreadCount();
});

document.querySelectorAll("#wt-more-sheet .wt-sheet-item[data-go]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const dest = btn.dataset.go;
    wtMoreSheet.classList.add("hidden");
    if (dest === "missions") {
      showView("missions");
      renderMissionsSection();
    } else if (dest === "trends") {
      if (!cachedPlans.length) await loadAllPlans();
      showView("trends");
      renderTrendsSection();
    } else if (dest === "roulette") {
      if (!cachedPlans.length) await loadAllPlans();
      showView("roulette");
    } else if (dest === "myPlans") {
      if (!cachedPlans.length) await loadAllPlans();
      if (!cachedConversations.length) await loadConversations();
      showView("myPlans");
      renderMyPlansSection();
    } else if (dest === "ecosystem") {
      showView("ecosystem");
      renderEcosystemSection();
    } else if (dest === "rules") {
      showView("rules");
    }
  });
});

// Enviar mensaje directo desde una tarjeta de plan sin abrir la sala de chat
window.openQuickMessageFromPlan = function (planId, ownerId, planTitle) {
  const me = pb.authStore.model?.id;
  if (!me || !ownerId || me === ownerId) return;
  const plan = cachedPlans.find((p) => p.id === planId);
  const handle = plan?.expand?.owner?.username ? `@${plan.expand.owner.username}` : "miembro";

  quickMsgContext = {
    planId,
    ownerId,
    planTitle: plan?.title || planTitle || "Plan",
  };

  document.getElementById("wt-quick-msg-title").textContent = `Mensaje para ${handle}`;
  document.getElementById("wt-quick-msg-plan").textContent = `Plan: "${quickMsgContext.planTitle}"`;
  document.getElementById("wt-quick-msg-input").value = "";
  document.getElementById("wt-quick-msg-status").textContent = "";
  wtQuickMsgModal.classList.remove("hidden");
  setTimeout(() => document.getElementById("wt-quick-msg-input")?.focus(), 50);
};

function closeQuickMsgModal() {
  wtQuickMsgModal.classList.add("hidden");
  quickMsgContext = null;
  document.getElementById("wt-quick-msg-status").textContent = "";
}

document.getElementById("btn-close-quick-msg")?.addEventListener("click", closeQuickMsgModal);
document.getElementById("btn-cancel-quick-msg")?.addEventListener("click", closeQuickMsgModal);

document.getElementById("btn-send-quick-msg")?.addEventListener("click", async () => {
  if (!quickMsgContext || isSendingQuickMsg || !pb.authStore.model) return;
  const me = pb.authStore.model.id;
  const { planId, ownerId } = quickMsgContext;
  const inputEl = document.getElementById("wt-quick-msg-input");
  const statusEl = document.getElementById("wt-quick-msg-status");
  const text = (inputEl.value || "").trim();

  if (!text) {
    statusEl.textContent = "Escribe un mensaje antes de enviar.";
    return;
  }

  isSendingQuickMsg = true;
  const sendBtn = document.getElementById("btn-send-quick-msg");
  sendBtn.disabled = true;
  statusEl.textContent = "Enviando...";

  try {
    const existing = await pb.collection("conversations").getList(1, 1, {
      filter: `((user_a = "${me}" && user_b = "${ownerId}") || (user_a = "${ownerId}" && user_b = "${me}"))`,
      sort: "-updated",
    });

    let conv = existing.items[0];
    if (!conv) {
      conv = await pb.collection("conversations").create({
        plan: planId,
        user_a: me,
        user_b: ownerId,
        last_message: text.slice(0, 60),
        last_sender: me,
        unread_for: ownerId,
      });
    } else {
      await pb.collection("conversations").update(conv.id, {
        plan: planId || conv.plan,
        last_message: text.slice(0, 60),
        last_sender: me,
        unread_for: ownerId,
      });
    }

    await pb.collection("messages").create({
      conversation: conv.id,
      sender: me,
      body: text,
      read: false,
    });

    const nextDel = new Set(deletedChatIdsLocal);
    nextDel.delete(conv.id);
    await persistDeletedChatsPB(nextDel);

    const nextHid = new Set(hiddenChatIdsPB);
    nextHid.delete(conv.id);
    await persistHiddenChatsPB(nextHid);

    await loadConversations();
    await refreshUnreadCount();
    closeQuickMsgModal();
  } catch (err) {
    statusEl.textContent = "No se pudo enviar el mensaje.";
    console.error(err);
  } finally {
    isSendingQuickMsg = false;
    sendBtn.disabled = false;
  }
});

// Modal Reenviar / Enviar a varios chats
async function openForwardModal(payload) {
  forwardPayload = payload;
  selectedForwardTargets = new Set();
  document.getElementById("wt-forward-preview").textContent = payload.previewText;
  document.getElementById("wt-forward-note").value = "";
  document.getElementById("wt-forward-status").textContent = "";

  if (!cachedConversations.length) {
    try {
      const res = await pb.collection("conversations").getList(1, 30, {
        sort: "-updated",
        expand: "user_a,user_b,plan",
      });
      cachedConversations = res.items || [];
    } catch (_) {}
  }

  const me = pb.authStore.model?.id;
  const targetsEl = document.getElementById("wt-forward-targets");

  const chatRows = cachedConversations
    .filter((c) => !hiddenChatIdsPB.has(c.id) && !deletedChatIdsLocal.has(c.id))
    .map((c) => {
      const other = c.user_a === me ? c.expand?.user_b : c.expand?.user_a;
      const handle = other?.username ? `@${escapeHTML(other.username)}` : "Chat";
      return `
        <label class="wt-target-row">
          <span>💬 ${handle}</span>
          <input type="checkbox" class="wt-fwd-cb" data-target="chat:${c.id}" />
        </label>
      `;
    });

  const extraRows =
    payload.kind === "plan"
      ? `
        <label class="wt-target-row">
          <span>✚ Usar en Nuevo plan</span>
          <input type="checkbox" class="wt-fwd-cb" data-target="action:create_plan" />
        </label>
        <label class="wt-target-row">
          <span>📌 Guardar en favoritos</span>
          <input type="checkbox" class="wt-fwd-cb" data-target="action:save_plan" />
        </label>
      `
      : "";

  targetsEl.innerHTML =
    (chatRows.length ? chatRows.join("") : `<p class="wt-muted">No tienes chats abiertos aún.</p>`) + extraRows;

  targetsEl.querySelectorAll(".wt-fwd-cb").forEach((cb) => {
    cb.addEventListener("change", () => {
      if (cb.checked) selectedForwardTargets.add(cb.dataset.target);
      else selectedForwardTargets.delete(cb.dataset.target);
    });
  });

  wtForwardModal.classList.remove("hidden");
}

window.openForwardForPlan = async function (planId) {
  const plan = cachedPlans.find((p) => p.id === planId);
  if (!plan) return;
  await openForwardModal({
    kind: "plan",
    plan,
    previewText: `Plan: "${plan.title}" · ${plan.location || plan.place || "Sin lugar"}`,
    forwardText: `📌 Plan: "${plan.title}" (${plan.location || plan.place || "Sin lugar"}) — ${plan.description || ""}`,
  });
};

window.openForwardForMessage = async function (msgId) {
  const msg = lastRenderedMessages.find((m) => m.id === msgId);
  if (!msg) return;
  await openForwardModal({
    kind: "message",
    msg,
    previewText: `Mensaje: "${msg.body.slice(0, 70)}"`,
    forwardText: `↪ Reenviado: ${msg.body}`,
  });
};

document.getElementById("btn-close-forward-modal")?.addEventListener("click", () => {
  wtForwardModal.classList.add("hidden");
});

document.getElementById("btn-forward-copy")?.addEventListener("click", async () => {
  if (!forwardPayload) return;
  const note = (document.getElementById("wt-forward-note").value || "").trim();
  const full = `${note ? `${note} — ` : ""}${forwardPayload.forwardText}`;
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(full);
    document.getElementById("wt-forward-status").textContent = "Copiado.";
  } catch (_) {}
});

document.getElementById("btn-confirm-forward")?.addEventListener("click", async () => {
  const statusEl = document.getElementById("wt-forward-status");
  if (!forwardPayload || !pb.authStore.model) return;
  if (!selectedForwardTargets.size) {
    statusEl.textContent = "Selecciona al menos un destino.";
    return;
  }

  const me = pb.authStore.model.id;
  const note = (document.getElementById("wt-forward-note").value || "").trim();
  const textToSend = `${note ? `${note} — ` : ""}${forwardPayload.forwardText}`;
  let done = 0;

  for (const t of selectedForwardTargets) {
    if (t.startsWith("chat:")) {
      const convId = t.replace("chat:", "");
      try {
        const conv = cachedConversations.find((c) => c.id === convId) || (await pb.collection("conversations").getOne(convId));
        const receiver = conv.user_a === me ? conv.user_b : conv.user_a;
        await pb.collection("messages").create({
          conversation: convId,
          sender: me,
          body: textToSend,
          read: false,
        });
        await pb.collection("conversations").update(convId, {
          last_message: textToSend.slice(0, 60),
          last_sender: me,
          unread_for: receiver,
        });
        done += 1;
      } catch (_) {}
    } else if (t === "action:save_plan" && forwardPayload.plan) {
      const next = new Set(savedPlanIdsPB);
      next.add(forwardPayload.plan.id);
      await persistSavedPlansPB(next);
      done += 1;
    } else if (t === "action:create_plan" && forwardPayload.plan) {
      const p = forwardPayload.plan;
      document.getElementById("plan-title").value = p.title || "";
      document.getElementById("plan-category").value = p.category || "Café y charla";
      document.getElementById("plan-description").value = p.description || "";
      document.getElementById("plan-place").value = p.location || p.place || "";
      wtForwardModal.classList.add("hidden");
      showView("createPlan");
      return;
    }
  }

  statusEl.textContent = `Enviado a ${done} destino(s).`;
  if (!views.plans.classList.contains("hidden")) renderFilteredPlans();
});

// Traductor multi-idioma (API en línea + respaldo local)
function guessSourceLang(text) {
  const clean = String(text || "").toLowerCase().trim();
  if (/[áéíóúñ¿¡]/.test(clean)) return "es";
  if (/[ãõç]/.test(clean)) return "pt";
  if (/\b(hola|como|cómo|estas|estás|que|qué|donde|dónde|gracias|bien|vamos|amigo|plan|cita|cafe|café)\b/.test(clean)) {
    return "es";
  }
  if (/\b(bonjour|salut|comment|merci|avec|pour|demain|ami)\b/.test(clean)) {
    return "fr";
  }
  if (/\b(ola|olá|tudo|obrigado|obrigada|hoje|amanha|amanhã)\b/.test(clean)) {
    return "pt";
  }
  return "en";
}

function translateLocalFallbackMulti(text, targetLang = "es") {
  const raw = String(text || "").trim();
  if (!raw) return "";

  const quickToEs = {
    hello: "hola",
    hi: "hola",
    hey: "hola",
    "how are you": "¿cómo estás?",
    "what's up": "¿qué tal?",
    "good morning": "buenos días",
    "good night": "buenas noches",
    "thank you": "gracias",
    thanks: "gracias",
    coffee: "café",
    date: "cita",
    plan: "plan",
    friend: "amigo",
    today: "hoy",
    tomorrow: "mañana",
  };

  const quickToEn = {
    hola: "hello",
    "¿cómo estás?": "how are you?",
    "como estas": "how are you",
    "cómo estás": "how are you",
    gracias: "thank you",
    café: "coffee",
    cafe: "coffee",
    cita: "date",
    plan: "plan",
    amigo: "friend",
    hoy: "today",
    mañana: "tomorrow",
  };

  const lower = raw.toLowerCase();
  if (targetLang === "en" && quickToEn[lower]) {
    return `[EN] ${quickToEn[lower]}`;
  }
  if (targetLang === "es" && quickToEs[lower]) {
    return `[ES] ${quickToEs[lower]}`;
  }

  return `[${targetLang.toUpperCase()}] ${raw}`;
}

async function translateTextSmart(text, forcedTargetLang = "") {
  const raw = String(text || "").trim();
  if (!raw) return "";

  const sourceLang = guessSourceLang(raw);
  const targetLang = forcedTargetLang || (sourceLang === "es" ? "en" : "es");

  if (sourceLang === targetLang) {
    return `[${targetLang.toUpperCase()}] ${raw}`;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(raw)}&langpair=${sourceLang}|${targetLang}`;
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (resp.ok) {
      const data = await resp.json();
      const translated = data?.responseData?.translatedText;
      if (
        translated &&
        typeof translated === "string" &&
        translated.trim().toLowerCase() !== raw.toLowerCase() &&
        !/MYMEMORY WARNING/i.test(translated)
      ) {
        return `[${targetLang.toUpperCase()}] ${translated.trim()}`;
      }
    }
  } catch (_) {}

  return translateLocalFallbackMulti(raw, targetLang);
}

// Reacciones animadas en PocketBase
function parseReactionsField(rawReactions) {
  if (!rawReactions) return {};
  if (typeof rawReactions === "object" && !Array.isArray(rawReactions)) return rawReactions;
  if (typeof rawReactions === "string") {
    try {
      const parsed = JSON.parse(rawReactions);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  return {};
}

function getUserReactionForMessage(msg) {
  const me = pb.authStore.model?.id || "me";
  const pbMap = parseReactionsField(msg?.reactions);
  return pbMap[me] || "";
}

window.toggleMsgReaction = async function (msgId, emoji) {
  if (!pb.authStore.model) return;
  const me = pb.authStore.model.id;
  const found = lastRenderedMessages.find((m) => m.id === msgId);
  const current = found ? getUserReactionForMessage(found) : "";
  const nextEmoji = current === emoji ? "" : emoji;

  try {
    const rec = await pb.collection("messages").getOne(msgId);
    const currentObj = { ...parseReactionsField(rec.reactions) };
    if (nextEmoji) currentObj[me] = nextEmoji;
    else delete currentObj[me];
    await pb.collection("messages").update(msgId, { reactions: currentObj });
  } catch (_) {}

  if (activeConversationId) await renderMessages(activeConversationId);
};

window.handleDoubleTapMessage = async function (event, msgId) {
  const el = event.currentTarget;
  if (el) {
    const heart = document.createElement("span");
    heart.className = "wt-heart-anim";
    heart.textContent = "❤️";
    el.appendChild(heart);
    setTimeout(() => heart.remove(), 700);
  }
  await window.toggleMsgReaction(msgId, "❤️");
};

window.translateMessageById = async function (msgId, targetLang = "") {
  const found = lastRenderedMessages.find((m) => m.id === msgId);
  if (!found) return;
  const nextTrans = !targetLang && found.translation
    ? ""
    : await translateTextSmart(found.body, targetLang);
  try {
    await pb.collection("messages").update(msgId, { translation: nextTrans });
  } catch (_) {}
  if (activeConversationId) await renderMessages(activeConversationId);
};

window.quoteMessageById = function (msgId) {
  const found = lastRenderedMessages.find((m) => m.id === msgId);
  if (!found) return;
  replyingToMessage = found;
  const banner = document.getElementById("reply-preview-banner");
  const txt = document.getElementById("reply-preview-text");
  if (banner && txt) {
    txt.textContent = `↩ "${found.body.slice(0, 70)}"`;
    banner.classList.remove("hidden");
  }
  document.getElementById("chat-input")?.focus();
};

document.getElementById("btn-cancel-reply")?.addEventListener("click", () => {
  replyingToMessage = null;
  document.getElementById("reply-preview-banner")?.classList.add("hidden");
});

window.openMessageActionSheet = function (msgId) {
  const found = lastRenderedMessages.find((m) => m.id === msgId);
  const sheet = document.getElementById("msg-action-bar");
  if (!found || !sheet) return;
  const emojis = ["❤️", "👍", "😂", "🔥", "😮", "🙏"];
  sheet.innerHTML = `
    <div class="wt-sheet-head">
      <strong>Reaccionar o responder</strong>
      <button type="button" class="wt-x-btn" onclick="closeMessageActionSheet()">✕</button>
    </div>
    <div class="wt-row-gap" style="margin-bottom:8px;">
      ${emojis
        .map(
          (emo) =>
            `<button type="button" class="wt-mini-btn" style="animation:wtReactionPop 0.25s ease;" onclick="toggleMsgReaction('${msgId}', '${emo}'); closeMessageActionSheet();">${emo}</button>`
        )
        .join("")}
    </div>
    <div class="wt-sheet-grid">
      <button type="button" class="wt-sheet-item" onclick="quoteMessageById('${msgId}'); closeMessageActionSheet();">↩ Responder</button>
      <button type="button" class="wt-sheet-item" onclick="openForwardForMessage('${msgId}'); closeMessageActionSheet();">↪ Enviar a varios</button>
      <button type="button" class="wt-sheet-item" onclick="translateMessageById('${msgId}', 'es'); closeMessageActionSheet();">🌐 A Español</button>
      <button type="button" class="wt-sheet-item" onclick="translateMessageById('${msgId}', 'en'); closeMessageActionSheet();">🌐 A Inglés</button>
      <button type="button" class="wt-sheet-item" onclick="translateMessageById('${msgId}', 'pt'); closeMessageActionSheet();">🌐 A Portugués</button>
      <button type="button" class="wt-sheet-item" onclick="translateMessageById('${msgId}', 'fr'); closeMessageActionSheet();">🌐 A Francés</button>
      <button type="button" class="wt-sheet-item" onclick="copyMessageText('${msgId}'); closeMessageActionSheet();">📋 Copiar</button>
    </div>
  `;
  sheet.classList.remove("hidden");
};

window.closeMessageActionSheet = function () {
  document.getElementById("msg-action-bar")?.classList.add("hidden");
};

window.copyMessageText = async function (msgId) {
  const found = lastRenderedMessages.find((m) => m.id === msgId);
  if (found && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(found.body);
    } catch (_) {}
  }
};

function showView(viewName) {
  if (viewName !== "chatRoom" && unsubscribeMessages) {
    unsubscribeMessages();
    unsubscribeMessages = null;
    activeConversationId = null;
    activePeerId = null;
    activePeerRecord = null;
  }

  wtMoreSheet?.classList.add("hidden");
  closeMessageActionSheet();
  window.closeChatContextSheet?.();

  Object.values(views).forEach((el) => {
    if (el) {
      el.classList.add("hidden");
      el.classList.remove("anim-enter");
    }
  });

  if (views[viewName]) {
    views[viewName].classList.remove("hidden");
    void views[viewName].offsetWidth;
    views[viewName].classList.add("anim-enter");
  }

  const isChatFullScreen = viewName === "chatRoom";
  document.body.classList.toggle("chat-open", isChatFullScreen);
  shellEl?.classList.toggle("chat-fullscreen-active", isChatFullScreen);

  const isMemberArea = [
    "messages",
    "plans",
    "discover",
    "missions",
    "trends",
    "roulette",
    "createPlan",
    "myPlans",
    "myProfile",
    "ecosystem",
  ].includes(viewName);

  wtTopbar.classList.toggle("hidden", !isMemberArea);
  bottomDock.classList.toggle("hidden", !isMemberArea);
  sessionStrip.classList.toggle("hidden", !isMemberArea);

  navMessages.classList.toggle("active", viewName === "messages");
  navPlans.classList.toggle("active", viewName === "plans");
  navDiscover.classList.toggle("active", viewName === "discover");
  navCreate.classList.toggle("active", viewName === "createPlan");
  navProfile.classList.toggle("active", viewName === "myProfile");

  if (isMemberArea && pb.authStore.model) {
    const u = pb.authStore.model;
    userBadge.textContent = `@${u.username || ""} · ${u.country || ""} · ${u.email || ""}`;
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.getElementById("btn-go-login-screen")?.addEventListener("click", () => {
  const errEl = document.getElementById("welcome-error");
  if (errEl) errEl.textContent = "";
  showView("login");
});
document.getElementById("btn-back-welcome")?.addEventListener("click", () => showView("welcome"));
document.getElementById("btn-go-rules-screen")?.addEventListener("click", () => showView("rules"));
document.getElementById("btn-rules-to-login")?.addEventListener("click", () => showView("login"));
document.getElementById("btn-rules-to-welcome")?.addEventListener("click", () => showView("welcome"));

async function refreshUnreadCount() {
  if (!pb.authStore.isValid || !pb.authStore.model) {
    unreadBadge.classList.add("hidden");
    unreadBadge.textContent = "0";
    return;
  }
  const me = pb.authStore.model.id;
  try {
    const res = await pb.collection("conversations").getList(1, 50, {
      filter: `unread_for = "${me}"`,
    });
    const visibleUnread = (res.items || []).filter(
      (c) => !hiddenChatIdsPB.has(c.id) && !deletedChatIdsLocal.has(c.id)
    ).length;
    unreadBadge.textContent = String(visibleUnread);
    unreadBadge.classList.toggle("hidden", visibleUnread === 0);
  } catch (_) {
    unreadBadge.classList.add("hidden");
  }
}

async function subscribeConversationsBadge() {
  if (unsubscribeConversations) {
    unsubscribeConversations();
    unsubscribeConversations = null;
  }
  if (!pb.authStore.isValid || !pb.authStore.model) return;
  try {
    unsubscribeConversations = await pb.collection("conversations").subscribe("*", async (e) => {
      await refreshUnreadCount();
      if (!views.messages.classList.contains("hidden")) await loadConversations();
      if (activeConversationId && e.record && e.record.id === activeConversationId && e.record.last_sender === activePeerId) {
        updateActiveChatPeerPresenceUI();
      }
    });
  } catch (_) {}
}

async function routeUser() {
  if (!pb.authStore.isValid || !pb.authStore.model) {
    showView("welcome");
    return;
  }

  const cachedUser = pb.authStore.model;
  if (!hasCompletedProfile(cachedUser)) {
    showView("profile");
  }

  try {
    await pb.collection("members").authRefresh();
  } catch (_) {
    pb.authStore.clear();
    showView("welcome");
    return;
  }
  const user = pb.authStore.model;
  if (!hasCompletedProfile(user)) {
    document.getElementById("prof-name").value = user.name || "";
    document.getElementById("prof-lastname").value = user.last_name || "";
    document.getElementById("prof-username").value = user.username || "";
    document.getElementById("prof-age").value = user.age || "";
    document.getElementById("prof-country").value = user.country || "";
    document.getElementById("prof-looking-for").value = user.looking_for || "";
    document.getElementById("prof-interests").value = user.interests || "";
    document.getElementById("prof-over18").checked = Boolean(user.is_over_18);
    showView("profile");
    return;
  }

  startPresenceHeartbeat();
  await subscribeMembersPresence();
  await syncUserPreferencesFromPB();
  showView("messages");
  await refreshUnreadCount();
  await subscribeConversationsBadge();
  await loadConversations();
  await loadAllPlans();
}

let pendingOtpId = null;
let pendingOtpEmail = "";

async function syncOtpSessionAndRoute() {
  if (!pb.authStore.isValid) return false;
  try {
    await pb.collection("members").authRefresh();
  } catch (_) {}
  if (!pb.authStore.isValid) return false;
  await routeUser();
  return true;
}

document.getElementById("btn-request-otp")?.addEventListener("click", async () => {
  const emailInput = document.getElementById("otp-email-input");
  const codeStep = document.getElementById("otp-code-step");
  const codeInput = document.getElementById("otp-code-input");
  const statusEl = document.getElementById("welcome-status");
  const errorEl = document.getElementById("welcome-error");
  const btnReq = document.getElementById("btn-request-otp");

  if (errorEl) errorEl.textContent = "";
  if (statusEl) statusEl.textContent = "";

  const email = (emailInput?.value || "").trim().toLowerCase();
  if (!email) {
    if (errorEl) errorEl.textContent = "Escribe tu correo Gmail para pedir el código.";
    emailInput?.focus();
    return;
  }

  if (btnReq) btnReq.disabled = true;
  if (statusEl) statusEl.textContent = "Enviando código a tu Gmail...";

  try {
    const tempPass = crypto.randomUUID() + "A1!";
await fetch(`${pb.baseUrl}/api/collections/members/records`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    email,
    password: tempPass,
    passwordConfirm: tempPass
  })
}).catch(() => {});

    const res = await fetch(`${pb.baseUrl}/api/collections/members/request-otp`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email })
});
const data = await res.json().catch(() => ({}));
if (!res.ok) {
  throw new Error(data?.message || `HTTP ${res.status}`);
}
pendingOtpId = data?.otpId || null;
    pendingOtpEmail = email;

    if (codeStep) codeStep.classList.remove("hidden");
    if (codeInput) {
      codeInput.value = "";
      codeInput.focus();
    }
    if (statusEl) {
      statusEl.textContent = `Código enviado a ${email}. Revisa tu bandeja o spam.`;
    }
  } catch (err) {
    pendingOtpId = null;
    pendingOtpEmail = "";
    errorEl.textContent = "No se pudo enviar el código: " + (err?.message || err?.status || "revisa tu correo o el servidor.");
    console.error(err);
  } finally {
    if (btnReq) btnReq.disabled = false;
  }
});

document.getElementById("btn-verify-otp")?.addEventListener("click", async () => {
  const emailInput = document.getElementById("otp-email-input");
  const codeInput = document.getElementById("otp-code-input");
  const statusEl = document.getElementById("welcome-status");
  const errorEl = document.getElementById("welcome-error");
  const btnVerify = document.getElementById("btn-verify-otp");

  if (errorEl) errorEl.textContent = "";

  const email = (emailInput?.value || pendingOtpEmail || "").trim().toLowerCase();
  const code = (codeInput?.value || "").trim();

  if (!code) {
    if (errorEl) errorEl.textContent = "Escribe el código que llegó a tu Gmail.";
    codeInput?.focus();
    return;
  }

  if (btnVerify) btnVerify.disabled = true;
  if (statusEl) statusEl.textContent = "Verificando código...";

try {
    if (!pendingOtpId) {
      throw new Error("Falta el ID del código. Pide un código nuevo.");
    }

    const verifyRes = await fetch(`${pb.baseUrl}/api/collections/members/auth-with-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ otpId: pendingOtpId, password: code })
    });
    const verifyData = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok) {
      throw new Error(verifyData?.message || `HTTP ${verifyRes.status}`);
    }
    if (verifyData?.token && verifyData?.record) {
      pb.authStore.save(verifyData.token, verifyData.record);
    }

    pendingOtpId = null;
    pendingOtpEmail = "";
    if (statusEl) statusEl.textContent = "";
    await syncOtpSessionAndRoute();
  } catch (err) {
    if (errorEl) errorEl.textContent = "Código inválido o vencido. Pide uno nuevo si hace falta.";
    console.error(err);
  } finally {
    if (btnVerify) btnVerify.disabled = false;
  }
});
document.getElementById("profile-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const profileError = document.getElementById("profile-error");
  profileError.textContent = "";
  const user = pb.authStore.model;
  if (!user) return;

  const name = document.getElementById("prof-name").value.trim();
  const lastName = document.getElementById("prof-lastname").value.trim();
  const username = document.getElementById("prof-username").value.trim().toLowerCase();
  const age = Number(document.getElementById("prof-age").value);
  const country = document.getElementById("prof-country").value.trim();
  const lookingFor = document.getElementById("prof-looking-for").value.trim();
  const interests = document.getElementById("prof-interests").value.trim();
  const isOver18 = document.getElementById("prof-over18").checked;

  if (!isOver18 || Number.isNaN(age) || age < 18) {
    profileError.textContent = "Debes confirmar que eres mayor de 18 años.";
    return;
  }

  try {
    await pb.collection("members").update(user.id, {
      name,
      last_name: lastName,
      username,
      age,
      country,
      looking_for: lookingFor,
      interests,
      is_over_18: true,
      profile_completed: true,
    });
    await routeUser();
  } catch (err) {
    profileError.textContent = "No se pudo guardar el perfil.";
    console.error(err);
  }
});

// Pestañas inferiores
navMessages?.addEventListener("click", async () => {
  viewingArchivedChats = false;
  showView("messages");
  await loadConversations();
  await refreshUnreadCount();
});

navPlans?.addEventListener("click", async () => {
  showView("plans");
  await loadAllPlans();
});

navDiscover?.addEventListener("click", async () => {
  if (!cachedPlans.length) await loadAllPlans();
  discoverIndex = 0;
  showView("discover");
  renderDiscoverStage();
});

navCreate?.addEventListener("click", () => {
  document.getElementById("create-plan-msg").textContent = "";
  showView("createPlan");
});

navProfile?.addEventListener("click", () => {
  showView("myProfile");
  renderMyProfileSection();
});

document.getElementById("btn-discover-back-plans")?.addEventListener("click", async () => {
  showView("plans");
  await loadAllPlans();
});

document.getElementById("btn-myplans-create")?.addEventListener("click", () => showView("createPlan"));
document.getElementById("btn-refresh-plans")?.addEventListener("click", loadAllPlans);
document.getElementById("btn-refresh-chats")?.addEventListener("click", async () => {
  await loadConversations();
  await refreshUnreadCount();
});

document.getElementById("btn-back-chats")?.addEventListener("click", async () => {
  showView("messages");
  await loadConversations();
  await refreshUnreadCount();
});

document.getElementById("btn-logout")?.addEventListener("click", async () => {
  await pingPresenceInPB(true);
  if (presenceInterval) clearInterval(presenceInterval);
  if (unsubscribeMessages) unsubscribeMessages();
  if (unsubscribeConversations) unsubscribeConversations();
  if (unsubscribeMembers) unsubscribeMembers();
  activeConversationId = null;
  activePeerId = null;
  activePeerRecord = null;
  pb.authStore.clear();
  showView("welcome");
});

// Plantillas al crear plan
const PRESETS = {
  cafe: { title: "Café y charla tranquila", category: "Café y charla", description: "Tomar un café y charlar a gusto.", place: "San Salvador" },
  cita: { title: "Cita para conocernos", category: "Salir", description: "Plan relajado para conversar y ver química.", place: "Santa Ana" },
  gaming: { title: "Partidas en dúo o grupo", category: "Gaming", description: "Jugar un rato y pasarla bien.", place: "En línea" },
  salir: { title: "Salida de fin de semana", category: "Salir", description: "Salir a pasear y conocer gente.", place: "La Libertad" },
};

document.querySelectorAll("#view-create-plan .preset-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    document.getElementById("plan-title").value = p.title;
    document.getElementById("plan-category").value = p.category;
    document.getElementById("plan-description").value = p.description;
    document.getElementById("plan-place").value = p.place;
  });
});

// Planes: clic en autor abre perfil + muestra hora en que lo publicaron + botón de mensaje directo
function formatPublishedTime(createdIso) {
  if (!createdIso) return "";
  const d = new Date(createdIso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { 
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatPlanCardHTML(plan) {
  const currentUserId = pb.authStore.model?.id;
  const owner = plan.expand?.owner;
  const isMine = plan.owner === currentUserId;
  const isSaved = savedPlanIdsPB.has(plan.id);
  const chem = computePlanChemistry(plan);

  const rawHandle = owner?.username || "miembro";
  const agePart = owner?.age ? ` · ${owner.age}a` : "";
  const placeLabel = plan.location || plan.place || "Por definir";
  const publishedHour = formatPublishedTime(plan.plan_date || plan.created);

  return `
    <article class="wt-card">
      <div class="wt-card-head">
        <div class="wt-author-trigger" onclick="openMemberProfileModal('${escapeHTML(plan.owner || "")}')">
          ${renderAvatarHTML(owner, rawHandle, "wt-avatar-sm")}
          <strong>@${escapeHTML(rawHandle)}${agePart}</strong>
        </div>
        <span class="wt-muted">${escapeHTML(plan.category || "Plan")} · ${chem}%</span>
      </div>
      <div style="font-size:0.98rem;font-weight:700;">${escapeHTML(plan.title)}</div>
      <p style="font-size:0.88rem;line-height:1.38;">${escapeHTML(plan.description)}</p>
      <div class="wt-muted">📍 ${escapeHTML(placeLabel)}${publishedHour ? ` · Publicado ${escapeHTML(publishedHour)}` : ""}</div>
      <div class="wt-card-actions">
        ${
          isMine
            ? `<button type="button" class="wt-mini-btn" onclick="deleteMyPlan('${plan.id}')">Borrar</button>`
            : `<button type="button" class="wt-btn-pri" onclick="openQuickMessageFromPlan('${plan.id}', '${plan.owner}', '${escapeHTML(plan.title)}')">Enviar mensaje</button>`
        }
        <button type="button" class="wt-mini-btn" onclick="openForwardForPlan('${plan.id}')">Enviar a...</button>
        <button type="button" class="wt-mini-btn" onclick="onToggleSavePlan('${plan.id}')">${isSaved ? "Guardado" : "Guardar"}</button>
      </div>
    </article>
  `;
}

window.onToggleSavePlan = async function (planId) {
  await toggleSavedPlanIdPB(planId);
  if (!views.plans.classList.contains("hidden")) renderFilteredPlans();
  if (!views.myPlans.classList.contains("hidden")) renderMyPlansSection();
  if (!views.trends.classList.contains("hidden")) renderTrendsSection();
};

document.getElementById("plan-search")?.addEventListener("input", renderFilteredPlans);

document.querySelectorAll("#category-chips .wt-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("#category-chips .wt-chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    selectedCategory = chip.dataset.category || "Todos";
    renderFilteredPlans();
  });
});

function renderFilteredPlans() {
  const plansList = document.getElementById("plans-list");
  const query = (document.getElementById("plan-search").value || "").trim().toLowerCase();

  const filtered = cachedPlans.filter((plan) => {
    const owner = plan.expand?.owner;
    const ownerId = owner?.id || plan.owner || "";
    const currentUserId = (typeof me !== "undefined" && me?.id) || pb?.authStore?.model?.id || "";
    const isMine = Boolean(currentUserId && ownerId && String(ownerId) === String(currentUserId));
    const isWelcomeAdminPlan =
    String(plan.title || "").trim().toUpperCase() === "¡BIENVENIDO/A!" ||
   (String(owner?.username || "").toLowerCase() === "administrador" &&
    String(plan.category || "").toLowerCase() === "gaming" &&
    String(plan.title || "").includes("BIENVENIDO"));
    const cat = plan.category || "General";
    const matchesCat =
      selectedCategory === "Mis planes"
    ? isMine
    : selectedCategory === "Todos"
      ? !isMine && !isWelcomeAdminPlan
      : cat === selectedCategory;
    const placeText = (plan.location || plan.place || "").toLowerCase();
    const authorText = `${owner?.username || ""} ${owner?.country || ""}`.toLowerCase();
    const matchesQuery =
      !query ||
      (plan.title || "").toLowerCase().includes(query) ||
      (plan.description || "").toLowerCase().includes(query) ||
      placeText.includes(query) ||
      authorText.includes(query);
    return matchesCat && matchesQuery;
  });

  plansList.innerHTML = filtered.length ? filtered.map(formatPlanCardHTML).join("") : `<p class="wt-muted">No hay planes con ese filtro.</p>`;
}

// Citas y Duelo
document.querySelectorAll("#discover-mood-chips .wt-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("#discover-mood-chips .wt-chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    selectedMood = chip.dataset.mood || "Todos";
    discoverIndex = 0;
    renderDiscoverStage();
  });
});

document.getElementById("btn-toggle-duel-mode")?.addEventListener("click", (e) => {
  duelModeEnabled = !duelModeEnabled;
  e.currentTarget.textContent = duelModeEnabled ? "Carta" : "Duelo";
  renderDiscoverStage();
});

function renderDiscoverStage() {
  const stage = document.getElementById("discover-stage");
  const me = pb.authStore.model?.id;
  const pool = cachedPlans.filter((p) => p.owner !== me && (selectedMood === "Todos" || (p.category || "") === selectedMood));

  if (!pool.length) {
    stage.innerHTML = `<div class="wt-card"><p class="wt-muted">No hay planes de otras personas en este filtro.</p></div>`;
    return;
  }

  if (duelModeEnabled && pool.length >= 2) {
    const a = pool[discoverIndex % pool.length];
    const b = pool[(discoverIndex + 1) % pool.length];
    const card = (p) => `
      <div class="wt-card">
        <div class="wt-author-trigger" onclick="openMemberProfileModal('${escapeHTML(p.owner || "")}')">
          ${renderAvatarHTML(p.expand?.owner, p.expand?.owner?.username, "wt-avatar-sm")}
          <span class="wt-muted">@${escapeHTML(p.expand?.owner?.username || "miembro")} · ${escapeHTML(p.location || p.place || "")}</span>
        </div>
        <h3>${escapeHTML(p.title)}</h3>
        <p>${escapeHTML(p.description)}</p>
        <div class="wt-card-actions">
          <button type="button" class="wt-btn-pri" onclick="openQuickMessageFromPlan('${p.id}', '${p.owner}', '${escapeHTML(p.title)}')">Enviar mensaje</button>
          <button type="button" class="wt-mini-btn" onclick="openForwardForPlan('${p.id}')">↪ Enviar</button>
        </div>
      </div>
    `;
    stage.innerHTML = `<div class="wt-duel-grid">${card(a)}${card(b)}</div><button type="button" class="wt-btn-sec full" style="margin-top:8px;" onclick="discoverIndex+=2;renderDiscoverStage();">Siguiente duelo →</button>`;
    return;
  }

  const plan = pool[discoverIndex % pool.length];
  const handle = plan.expand?.owner?.username ? `@${escapeHTML(plan.expand.owner.username)}` : "miembro";
  stage.innerHTML = `
    <div class="wt-card">
      <div class="wt-author-trigger" onclick="openMemberProfileModal('${escapeHTML(plan.owner || "")}')">
        ${renderAvatarHTML(plan.expand?.owner, handle, "wt-avatar-sm")}
        <span class="wt-muted">${handle} · ${escapeHTML(plan.category || "Plan")} · 📍 ${escapeHTML(plan.location || plan.place || "")}</span>
      </div>
      <h2>${escapeHTML(plan.title)}</h2>
      <p>${escapeHTML(plan.description)}</p>
      <div class="wt-card-actions">
        <button type="button" class="wt-btn-sec" id="btn-disc-skip">Pasar</button>
        <button type="button" class="wt-btn-pri" id="btn-disc-chat">Enviar mensaje</button>
        <button type="button" class="wt-mini-btn" onclick="openForwardForPlan('${plan.id}')">↪ Enviar</button>
      </div>
    </div>
  `;
  document.getElementById("btn-disc-skip")?.addEventListener("click", () => {
    discoverIndex += 1;
    renderDiscoverStage();
  });
  document.getElementById("btn-disc-chat")?.addEventListener("click", () => {
    window.openQuickMessageFromPlan(plan.id, plan.owner, plan.title);
  });
}

// Retos, Radar, Ruleta, Guardados y Ecosistema
const MISSION_PACKS = [
  { title: "2 verdades y 1 anécdota", category: "Café y charla", text: "Cuéntame dos cosas reales y una anécdota loca." },
  { title: "Dúo de partidas rápidas", category: "Gaming", text: "Jugamos unas rondas y el que gana elige el próximo plan." },
  { title: "Paseo y café sin prisa", category: "Salir", text: "Caminamos un rato, tomamos algo y platicamos." },
];
let missionOffset = 0;

function renderMissionsSection() {
  const list = document.getElementById("missions-list");
  const rotated = MISSION_PACKS.map((_, i) => MISSION_PACKS[(i + missionOffset) % MISSION_PACKS.length]);
  list.innerHTML = rotated
    .map(
      (m, i) => `
      <div class="wt-card">
        <span class="wt-muted">${escapeHTML(m.category)}</span>
        <h3>${escapeHTML(m.title)}</h3>
        <p>${escapeHTML(m.text)}</p>
        <div class="wt-card-actions">
          <button type="button" class="wt-mini-btn" onclick="useMissionInCreate(${i})">Usar en plan</button>
        </div>
      </div>
    `
    )
    .join("");
}

document.getElementById("btn-new-mission-pack")?.addEventListener("click", () => {
  missionOffset += 1;
  renderMissionsSection();
});

window.useMissionInCreate = function (idx) {
  const item = MISSION_PACKS[(idx + missionOffset) % MISSION_PACKS.length];
  if (!item) return;
  document.getElementById("plan-title").value = item.title;
  document.getElementById("plan-category").value = item.category;
  document.getElementById("plan-description").value = item.text;
  showView("createPlan");
};

document.getElementById("btn-trends-refresh")?.addEventListener("click", renderTrendsSection);

function renderTrendsSection() {
  const chips = document.getElementById("trends-country-chips");
  const list = document.getElementById("trends-list");
  const places = new Set(["Todos"]);
  cachedPlans.forEach((p) => {
    const loc = (p.location || p.place || "").trim();
    if (loc) places.add(loc);
  });
  chips.innerHTML = Array.from(places)
    .slice(0, 8)
    .map(
      (pl) =>
        `<button type="button" class="wt-chip ${selectedTrendCountry === pl ? "active" : ""}" onclick="selectedTrendCountry='${escapeHTML(pl)}';renderTrendsSection();">${escapeHTML(pl)}</button>`
    )
    .join("");

  const ranked = [...cachedPlans]
    .filter((p) => selectedTrendCountry === "Todos" || (p.location || p.place || "").trim() === selectedTrendCountry)
    .sort((a, b) => computePlanChemistry(b) - computePlanChemistry(a));

  list.innerHTML = ranked.length ? ranked.map(formatPlanCardHTML).join("") : `<p class="wt-muted">Sin planes en este lugar.</p>`;
}

const ROULETTE_IDEAS = [
  { title: "Cita de café y charla", category: "Café y charla", description: "Platicar tranquilos con un café.", place: "Centro" },
  { title: "Partidas y risas", category: "Gaming", description: "Jugar un rato en equipo.", place: "En línea" },
  { title: "Paseo al atardecer", category: "Salir", description: "Caminar y conocer gente.", place: "Parque / Plaza" },
];

function spinWheel(badge) {
  const w = document.getElementById("roulette-wheel");
  document.getElementById("roulette-center-badge").textContent = badge;
  w.classList.remove("spinning");
  void w.offsetWidth;
  w.classList.add("spinning");
}

document.getElementById("btn-spin-idea")?.addEventListener("click", () => {
  spinWheel("🎲");
  const pick = ROULETTE_IDEAS[Math.floor(Math.random() * ROULETTE_IDEAS.length)];
  lastSpinIdea = pick;
  document.getElementById("roulette-result").innerHTML = `<h3>${escapeHTML(pick.title)}</h3><p class="wt-muted">${escapeHTML(pick.description)}</p>`;
});

document.getElementById("btn-spin-real-plan")?.addEventListener("click", () => {
  spinWheel("⚡");
  const me = pb.authStore.model?.id;
  const pool = cachedPlans.filter((p) => p.owner !== me);
  if (!pool.length) {
    document.getElementById("roulette-result").innerHTML = `<p class="wt-muted">No hay planes de otros miembros para sortear.</p>`;
    return;
  }
  const p = pool[Math.floor(Math.random() * pool.length)];
  document.getElementById("roulette-result").innerHTML = `
    <h3>${escapeHTML(p.title)}</h3>
    <p class="wt-muted">@${escapeHTML(p.expand?.owner?.username || "miembro")} · ${escapeHTML(p.location || p.place || "")}</p>
    <div class="wt-card-actions"><button type="button" class="wt-btn-pri" onclick="openQuickMessageFromPlan('${p.id}','${p.owner}','${escapeHTML(p.title)}')">Enviar mensaje</button></div>
  `;
});

document.getElementById("btn-spin-oracle")?.addEventListener("click", () => {
  spinWheel("🔮");
  const msgs = ["Un plan sencillo suele ser el mejor.", "Rompe el hielo con una pregunta distinta.", "Buena vibra y respeto primero."];
  document.getElementById("roulette-result").innerHTML = `<h3>${escapeHTML(msgs[Math.floor(Math.random() * msgs.length)])}</h3>`;
});

document.getElementById("btn-roulette-go-create")?.addEventListener("click", () => {
  const idea = lastSpinIdea || ROULETTE_IDEAS[0];
  document.getElementById("plan-title").value = idea.title;
  document.getElementById("plan-category").value = idea.category;
  document.getElementById("plan-description").value = idea.description;
  document.getElementById("plan-place").value = idea.place;
  showView("createPlan");
});

document.querySelectorAll("#myplans-subtabs .wt-chip").forEach((btn) => {
  btn.addEventListener("click", async () => {
    document.querySelectorAll("#myplans-subtabs .wt-chip").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    myPlansSubtab = btn.dataset.sub || "created";
    if (myPlansSubtab === "hidden_chats" && !cachedConversations.length) await loadConversations();
    renderMyPlansSection();
  });
});

function renderMyPlansSection() {
  const container = document.getElementById("my-plans-container");
  const me = pb.authStore.model?.id;
  if (myPlansSubtab === "created") {
    const mine = cachedPlans.filter((p) => p.owner === me);
    container.innerHTML = mine.length ? mine.map(formatPlanCardHTML).join("") : `<p class="wt-muted">Aún no has creado planes.</p>`;
  } else if (myPlansSubtab === "saved") {
    const saved = cachedPlans.filter((p) => savedPlanIdsPB.has(p.id));
    container.innerHTML = saved.length ? saved.map(formatPlanCardHTML).join("") : `<p class="wt-muted">No tienes planes guardados.</p>`;
  } else {
    const hiddenConvs = cachedConversations.filter((c) => hiddenChatIdsPB.has(c.id) && !deletedChatIdsLocal.has(c.id));
    container.innerHTML = hiddenConvs.length
      ? hiddenConvs
          .map((c) => {
            const other = c.user_a === me ? c.expand?.user_b : c.expand?.user_a;
            return `<div class="wt-card" style="flex-direction:row;justify-content:space-between;align-items:center;"><strong>@${escapeHTML(other?.username || "chat")}</strong><button type="button" class="wt-mini-btn" onclick="unhideChatIdPB('${c.id}').then(renderMyPlansSection);">Desarchivar</button></div>`;
          })
          .join("")
      : `<p class="wt-muted">No hay chats archivados.</p>`;
  }
}

function renderMyProfileSection() {
  const u = pb.authStore.model || {};
  const currentUserObj = {
    ...u,
    avatar_data: avatarDataPB || u.avatar_data || "",
    status_note: statusNotePB,
    looking_for: lookingForPB,
    interests: interestsPB,
    vibe: vibePB,
  };

  const bioInput = document.getElementById("local-bio-input");
  const lookingInput = document.getElementById("profile-looking-input");
  const interestsInput = document.getElementById("profile-interests-input");
  const vibeInput = document.getElementById("profile-vibe-input");

  if (bioInput) bioInput.value = statusNotePB;
  if (lookingInput) lookingInput.value = lookingForPB;
  if (interestsInput) interestsInput.value = interestsPB;
  if (vibeInput) vibeInput.value = vibePB;

  const pills = [
    u.age ? `${escapeHTML(String(u.age))} años` : "",
    u.country ? `📍 ${escapeHTML(u.country)}` : "",
    vibePB ? `✨ ${escapeHTML(vibePB)}` : "",
  ].filter(Boolean);

  document.getElementById("profile-showcase").innerHTML = `
    <div class="wt-profile-top">
      ${renderAvatarHTML(currentUserObj, u.username || u.name || "D", "wt-avatar-lg")}
      <div style="min-width:0;flex:1;">
        <strong style="font-size:1.05rem;">@${escapeHTML(u.username || "miembro")}</strong>
        <div class="wt-muted">${escapeHTML(u.name || "")} ${escapeHTML(u.last_name || "")}</div>
        <div class="wt-muted wt-ellipsis">${escapeHTML(u.email || "")}</div>
        ${pills.length ? `<div class="wt-profile-tags">${pills.map((t) => `<span class="wt-profile-pill">${t}</span>`).join("")}</div>` : ""}
      </div>
    </div>
    ${statusNotePB ? `<p style="margin-top:4px;font-size:0.88rem;">${escapeHTML(statusNotePB)}</p>` : ""}
    ${lookingForPB ? `<div class="wt-muted"><strong>Busca:</strong> ${escapeHTML(lookingForPB)}</div>` : ""}
    ${interestsPB ? `<div class="wt-muted"><strong>Intereses:</strong> ${escapeHTML(interestsPB)}</div>` : ""}
  `;
}

document.getElementById("avatar-file-input")?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  const statusEl = document.getElementById("avatar-status");
  if (!file || !pb.authStore.model) return;
  statusEl.textContent = "Comprimiendo foto...";
  try {
    const compressedDataUrl = await compressAvatarFile(file, 260, 0.72);
    await pb.collection("members").update(pb.authStore.model.id, { avatar_data: compressedDataUrl });
    avatarDataPB = compressedDataUrl;
    statusEl.textContent = "Foto actualizada.";
    renderMyProfileSection();
    await loadAllPlans();
  } catch (err) {
    statusEl.textContent = "No se pudo subir la foto.";
    console.error(err);
  }
});

document.getElementById("btn-remove-avatar")?.addEventListener("click", async () => {
  const statusEl = document.getElementById("avatar-status");
  if (!pb.authStore.model) return;
  try {
    await pb.collection("members").update(pb.authStore.model.id, { avatar_data: "" });
    avatarDataPB = "";
    document.getElementById("avatar-file-input").value = "";
    statusEl.textContent = "Foto eliminada.";
    renderMyProfileSection();
    await loadAllPlans();
  } catch (_) {}
});

document.getElementById("btn-save-local-bio")?.addEventListener("click", async () => {
  statusNotePB = (document.getElementById("local-bio-input").value || "").trim();
  lookingForPB = (document.getElementById("profile-looking-input").value || "").trim();
  interestsPB = (document.getElementById("profile-interests-input").value || "").trim();
  vibePB = (document.getElementById("profile-vibe-input").value || "").trim();
  await persistProfileDetailsPB();
  document.getElementById("bio-save-status").textContent = "Detalles guardados.";
  renderMyProfileSection();
});

document.getElementById("btn-edit-profile-open")?.addEventListener("click", () => {
  const u = pb.authStore.model || {};
  document.getElementById("prof-name").value = u.name || "";
  document.getElementById("prof-lastname").value = u.last_name || "";
  document.getElementById("prof-username").value = u.username || "";
  document.getElementById("prof-age").value = u.age || "";
  document.getElementById("prof-country").value = u.country || "";
  document.getElementById("prof-looking-for").value = lookingForPB || u.looking_for || "";
  document.getElementById("prof-interests").value = interestsPB || u.interests || "";
  document.getElementById("prof-over18").checked = Boolean(u.is_over_18);
  showView("profile");
});

document.querySelectorAll("#eco-tabs .wt-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#eco-tabs .wt-chip").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    ecosystemTab = btn.dataset.eco || "tournaments";
    renderEcosystemSection();
  });
});

function renderEcosystemSection() {
  const box = document.getElementById("eco-content");
  if (ecosystemTab === "tournaments") {
    box.innerHTML = `<div class="wt-card"><h3>Torneos DKW</h3><p class="wt-muted">Crea o únete a planes de Gaming para armar partidas.</p></div>`;
  } else if (ecosystemTab === "blogs") {
    box.innerHTML = `<div class="wt-card"><h3>Blogs DKW</h3><p class="wt-muted">Guías, ideas y novedades de DalmataklanWorld.</p></div>`;
  } else {
    box.innerHTML = `<div class="wt-card"><h3>Apps y Archivos DKW</h3><p class="wt-muted">Comunidad, herramientas y archivos de DKW.</p></div>`;
  }
}

// Cargar / Crear / Borrar Planes (sin fecha/hora en creación)
async function loadAllPlans() {
  const plansList = document.getElementById("plans-list");
  const plansError = document.getElementById("plans-error");
  plansError.textContent = "";
  plansList.innerHTML = `<p class="wt-muted">Cargando...</p>`;

  try {
    const res = await pb.collection("plans").getList(1, 50, {
      sort: "-created",
      expand: "owner",
    });
    cachedPlans = res.items || [];
    await syncUserPreferencesFromPB();
    renderFilteredPlans();
  } catch (err) {
    plansError.textContent = "No se pudieron cargar los planes.";
    console.error(err);
  }
}

document.getElementById("create-plan-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById("create-plan-msg");
  msgEl.textContent = "";

  const title = document.getElementById("plan-title").value.trim();
  const category = document.getElementById("plan-category").value;
  const description = document.getElementById("plan-description").value.trim();
  const place = document.getElementById("plan-place").value.trim();

  const payload = {
    title,
    category,
    description,
    place,
    location: place,
    owner: pb.authStore.model.id,
    plan_date: new Date().toISOString(),
  };

  try {
    await pb.collection("plans").create(payload);
    document.getElementById("create-plan-form").reset();
    showView("plans");
    await loadAllPlans();
  } catch (err) {
    msgEl.textContent = "No se pudo publicar el plan.";
    console.error(err);
  }
});

window.deleteMyPlan = async function (planId) {
  if (!confirm("¿Eliminar este plan?")) return;
  await pb.collection("plans").delete(planId);
  await loadAllPlans();
};

// Chats, burbuja al mantener pulsado, Archivados y Sala en pantalla completa
document.getElementById("btn-toggle-archived-view")?.addEventListener("click", () => {
  viewingArchivedChats = !viewingArchivedChats;
  renderConversationsList();
});

window.closeChatContextSheet = function () {
  const sheet = document.getElementById("chat-inbox-action-sheet");
  if (!sheet) return;
  sheet.classList.add("hidden");
  sheet.innerHTML = "";
};

window.togglePinChat = function (convId) {
  if (pinnedChatIdsLocal.has(convId)) pinnedChatIdsLocal.delete(convId);
  else pinnedChatIdsLocal.add(convId);
  saveLocalChatLists();
  window.closeChatContextSheet();
  renderConversationsList();
};

window.toggleArchiveChat = async function (convId) {
  if (hiddenChatIdsPB.has(convId)) {
    await unhideChatIdPB(convId);
  } else {
    await hideChatIdPB(convId);
  }
  window.closeChatContextSheet();
  renderConversationsList();
  await refreshUnreadCount();
};

window.markChatReadFromSheet = async function (convId) {
  try {
    await pb.collection("conversations").update(convId, { unread_for: "" });
    const found = cachedConversations.find((c) => c.id === convId);
    if (found) found.unread_for = "";
  } catch (_) {}
  window.closeChatContextSheet();
  renderConversationsList();
  await refreshUnreadCount();
};

window.deleteChatFromInbox = async function (convId) {
  if (!confirm("¿Eliminar este chat de tu bandeja?")) return; 
  try {
    const msgs = await pb.collection("messages").getFullList({
      filter: `conversation = "${convId}"`,
    });
    for (const m of msgs) {
      await pb.collection("messages").delete(m.id);
    }
    await pb.collection("conversations").delete(convId);
  } catch (err) {
    console.error("Error al eliminar chat en PocketBase:", err);
    alert("No se pudo eliminar el chat de la base de datos.");
    return;
  }

  if (Array.isArray(cachedConversations)) {
    cachedConversations = cachedConversations.filter((c) => c.id !== convId);
  }
  const nextDel = new Set(deletedChatIdsLocal);
  nextDel.add(convId);
  pinnedChatIdsLocal.delete(convId);
  await persistDeletedChatsPB(nextDel);
  await hideChatIdPB(convId);
  try {
    await pb.collection("conversations").update(convId, { unread_for: "" });
  } catch (_) {}
  window.closeChatContextSheet();
  renderConversationsList();
  await refreshUnreadCount();
};

window.openChatContextSheet = function (convId) {
  const sheet = document.getElementById("chat-inbox-action-sheet");
  const conv = cachedConversations.find((c) => c.id === convId);
  if (!sheet || !conv) return;

  const me = pb.authStore.model?.id;
  const other = conv.user_a === me ? conv.expand?.user_b : conv.expand?.user_a;
  const handle = other?.username ? `@${escapeHTML(other.username)}` : "Chat";
  const isPinned = pinnedChatIdsLocal.has(convId);
  const isArchived = hiddenChatIdsPB.has(convId);
  const isUnread = conv.unread_for === me;

  sheet.innerHTML = `
    <div class="wt-ctx-menu-card" onclick="event.stopPropagation()">
      <div class="wt-ctx-header">
        <strong>${handle}</strong>
        <div class="wt-muted wt-ellipsis">${escapeHTML(conv.last_message || "Opciones del chat")}</div>
      </div>
      <button type="button" class="wt-ctx-item" onclick="togglePinChat('${convId}')">
        <span>📌</span><span>${isPinned ? "Desfijar chat" : "Fijar arriba"}</span>
      </button>
      <button type="button" class="wt-ctx-item" onclick="toggleArchiveChat('${convId}')">
        <span>📥</span><span>${isArchived ? "Desarchivar chat" : "Archivar chat"}</span>
      </button>
      ${
        isUnread
          ? `<button type="button" class="wt-ctx-item" onclick="markChatReadFromSheet('${convId}')"><span>✓✓</span><span>Marcar como leído</span></button>`
          : ""
      }
      <button type="button" class="wt-ctx-item danger" onclick="deleteChatFromInbox('${convId}')">
        <span>🗑️</span><span>Eliminar chat</span>
      </button>
      <button type="button" class="wt-ctx-item" onclick="closeChatContextSheet()">
        <span>✕</span><span>Cancelar</span>
      </button>
    </div>
  `;
  sheet.onclick = () => window.closeChatContextSheet();
  sheet.classList.remove("hidden");
};

function bindChatListLongPress() {
  const listEl = document.getElementById("chats-list");
  if (!listEl) return;

  listEl.querySelectorAll(".wt-chat-item[data-conv-id]").forEach((row) => {
    const convId = row.dataset.convId;

    const startHold = () => {
      clearTimeout(longPressChatTimer);
      longPressChatTimer = setTimeout(() => {
        ignoreNextChatClick = true;
        if (navigator.vibrate) navigator.vibrate(25);
        window.openChatContextSheet(convId);
      }, 480);
    };

    const cancelHold = () => {
      clearTimeout(longPressChatTimer);
    };

    row.addEventListener("touchstart", startHold, { passive: true });
    row.addEventListener("touchend", cancelHold);
    row.addEventListener("touchmove", cancelHold);
    row.addEventListener("touchcancel", cancelHold);
    row.addEventListener("mousedown", (e) => {
      if (e.button === 0) startHold();
    });
    row.addEventListener("mouseup", cancelHold);
    row.addEventListener("mouseleave", cancelHold);
    row.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      window.openChatContextSheet(convId);
    });
    row.addEventListener("click", () => {
      if (ignoreNextChatClick) {
        ignoreNextChatClick = false;
        return;
      }
      window.openChatRoom(convId);
    });
  });
}

document.getElementById("chat-search-input")?.addEventListener("input", renderConversationsList);

function renderConversationsList() {
  const listEl = document.getElementById("chats-list");
  const archivedBar = document.getElementById("archived-chats-bar");
  const archivedBtn = document.getElementById("btn-toggle-archived-view");
  const archivedCountEl = document.getElementById("archived-chats-count");
  const me = pb.authStore.model?.id;
  const q = (document.getElementById("chat-search-input").value || "").trim().toLowerCase();

  const validConversations = cachedConversations.filter((c) => !deletedChatIdsLocal.has(c.id));
  const archivedList = validConversations.filter((c) => hiddenChatIdsPB.has(c.id));

  if (archivedBar && archivedBtn && archivedCountEl) {
    if (archivedList.length > 0 || viewingArchivedChats) {
      archivedBar.classList.remove("hidden");
      archivedBtn.classList.toggle("is-open", viewingArchivedChats);
      archivedBtn.firstElementChild.textContent = viewingArchivedChats
        ? "‹ Volver a chats principales"
        : "📥 Chats archivados";
      archivedCountEl.textContent = String(archivedList.length);
    } else {
      archivedBar.classList.add("hidden");
    }
  }

  const items = validConversations
    .filter((c) => {
      const isArchived = hiddenChatIdsPB.has(c.id);
      if (viewingArchivedChats ? !isArchived : isArchived) return false;
      const other = c.user_a === me ? c.expand?.user_b : c.expand?.user_a;
      const handle = (other?.username || "miembro").toLowerCase();
      const lastMsg = (c.last_message || "").toLowerCase();
      return !q || handle.includes(q) || lastMsg.includes(q);
    })
    .sort((a, b) => {
      const pinA = pinnedChatIdsLocal.has(a.id) ? 1 : 0;
      const pinB = pinnedChatIdsLocal.has(b.id) ? 1 : 0;
      return pinB - pinA;
    });

  if (!items.length) {
    listEl.innerHTML = viewingArchivedChats
      ? `<p class="wt-muted">No tienes chats archivados.</p>`
      : `<p class="wt-muted">No tienes chats aún. Ve a <strong>Planes</strong> y envía un mensaje.</p>`;
    return;
  }

  listEl.innerHTML = items
    .map((c) => {
      const other = c.user_a === me ? c.expand?.user_b : c.expand?.user_a;
      const rawHandle = other?.username || "miembro";
      const isUnread = c.unread_for === me;
      const isOnline = isMemberCurrentlyOnline(other);
      const isPinned = pinnedChatIdsLocal.has(c.id);
      const timeStr = c.updated ? new Date(c.updated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

      return `
        <div class="wt-chat-item ${isPinned ? "is-pinned" : ""}" data-conv-id="${c.id}">
          ${renderAvatarHTML(other, rawHandle, "wt-avatar")}
          <div class="wt-chat-body">
            <div class="wt-chat-top">
              <strong>${isPinned ? "📌 " : ""}@${escapeHTML(rawHandle)}${isOnline ? ` <span class="wt-online">· en línea</span>` : ""}</strong>
              <span class="wt-muted">${escapeHTML(timeStr)}</span>
            </div>
            <div class="wt-chat-top" style="margin-top:3px;">
              <span class="wt-muted wt-ellipsis">${escapeHTML(c.last_message || "Abrir conversación")}</span>
              ${isUnread ? `<span class="wt-unread-pill">1</span>` : ""}
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  bindChatListLongPress();
}

async function loadConversations() {
  const listEl = document.getElementById("chats-list");
  listEl.innerHTML = `<p class="wt-muted">Cargando chats...</p>`;
  try {
    const res = await pb.collection("conversations").getList(1, 40, {
      sort: "-updated",
      expand: "user_a,user_b,plan",
    });
    cachedConversations = res.items || [];
    await syncUserPreferencesFromPB();
    renderConversationsList();
  } catch (err) {
    listEl.innerHTML = `<p class="wt-err">Error al cargar chats.</p>`;
    console.error(err);
  }
}

function showRealRemoteTyping(handle) {
  const el = document.getElementById("chat-typing-indicator");
  if (!el) return;
  el.textContent = "escribiendo...";
  el.classList.remove("hidden");
  clearTimeout(remoteTypingTimer);
  remoteTypingTimer = setTimeout(() => el.classList.add("hidden"), 2400);
}

async function markIncomingMessagesSeen(convId, me) {
  try {
    const unreadMsgs = await pb.collection("messages").getList(1, 30, {
      filter: `conversation = "${convId}" && sender != "${me}" && read = false`,
    });
    for (const m of unreadMsgs.items || []) {
      try {
        await pb.collection("messages").update(m.id, { read: true });
      } catch (_) {}
    }
  } catch (_) {}
}
async function requestChatNotificationPermission() {
  if (!("Notification" in window)) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  return await Notification.requestPermission();
}

function triggerMessageNotification(title, body) {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title || "Nuevo mensaje", {
      body: body || "Tienes un mensaje nuevo",
    });
  } catch (e) {
    console.error(e);
  }
}

window.openChatRoom = async function (convId) {
  showView("chatRoom");
  activeConversationId = convId;
  replyingToMessage = null;
  document.getElementById("reply-preview-banner")?.classList.add("hidden");
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
  document.getElementById("chat-typing-indicator")?.classList.add("hidden");

  const me = pb.authStore.model.id;
  const conv = await pb.collection("conversations").getOne(convId, {
    expand: "user_a,user_b,plan",
  });

  const other = conv.user_a === me ? conv.expand?.user_b : conv.expand?.user_a;
  activePeerId = other ? other.id : null;
  activePeerRecord = other || null;

  if (activePeerId) {
    try {
      activePeerRecord = await pb.collection("members").getOne(activePeerId);
    } catch (_) {}
  }

  document.getElementById("chat-room-title").textContent = other ? `@${other.username}` : "Chat";
  document.getElementById("chat-room-plan").textContent = conv.expand?.plan ? `Plan: ${conv.expand.plan.title}` : "";
  updateActiveChatPeerPresenceUI();

  if (conv.unread_for === me) {
    await pb.collection("conversations").update(convId, { unread_for: "" });
    await refreshUnreadCount();
  }

   requestChatNotificationPermission()
  await markIncomingMessagesSeen(convId, me);
  await renderMessages(convId);

  unsubscribeMessages = await pb.collection("messages").subscribe("*", async (e) => {
    if (!e.record || e.record.conversation !== convId) return;
    if (e.record.body === "__DKW_TYPING__" && e.record.sender !== me) {
      showRealRemoteTyping(other?.username || "");
      return;
    }
    if (e.action === "create" || e.action === "update") {
      document.getElementById("chat-typing-indicator")?.classList.add("hidden");
      await renderMessages(convId);
      if (e.record.sender !== me) {
        if (e.action === "create") {
          triggerMessageNotification(
            other?.username ? `@${other.username}` : "Nuevo mensaje",
            e.record.body || "🎤 Nota de voz"
          );
        }
        await pb.collection("conversations").update(convId, { unread_for: "" });
        await refreshUnreadCount();
        await markIncomingMessagesSeen(convId, me);
      }
    }
  });
};

function parseQuotedPrefix(bodyText) {
  const raw = String(bodyText || "");
  const match = raw.match(/^↩\s*"([^"]+)"\s*—\s*(.+)$/s);
  if (!match) return { quote: "", cleanBody: raw };
  return { quote: match[1], cleanBody: match[2] };
}

async function renderMessages(convId) {
  const box = document.getElementById("chat-messages");
  const me = pb.authStore.model.id;

  const res = await pb.collection("messages").getList(1, 60, {
    filter: `conversation = "${convId}"`,
    sort: "created",
  });

  const visibleMsgs = (res.items || []).filter((m) => m && (m.body ||  m.audio) && m.body !== "__DKW_TYPING__");
  lastRenderedMessages = visibleMsgs;

  if (!visibleMsgs.length) {
    box.innerHTML = `<p class="wt-muted">Envía el primer mensaje 👋</p>`;
    return;
  }

  box.innerHTML = visibleMsgs
    .map((m) => {
      const mine = m.sender === me;
      const time = new Date(m.created).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const checkHTML = mine
        ? m.read === true
          ? ` <span class="wt-check-seen">✓✓</span>`
          : ` <span>✓</span>`
        : "";

      const pbReacts = parseReactionsField(m.reactions);
      const allEmojis = Object.values(pbReacts).filter(Boolean);
      const myPicked = getUserReactionForMessage(m);
      const summaryEmoji = myPicked || allEmojis[0] || "";
      const summaryCount = allEmojis.length || (myPicked ? 1 : 0);
      const { quote, cleanBody } = parseQuotedPrefix(m.body);
      const translated = m.translation || "";
      const audioUrl = m.audio
        ? `${String(pb.baseUrl || window.location.origin).replace(/\/+$/, "")}/api/files/messages/${m.id}/${m.audio}`
        : "";
      const voiceId = `vp_${String(m.id || Math.random()).replace(/[^a-zA-Z0-9_-]/g, "")}`;

      const audioPlayerHTML = audioUrl
        ? `
          <div class="ios-voice-player" data-voice-src="${escapeHTML(audioUrl)}" data-voice-id="${voiceId}">
            <button type="button" class="ios-voice-btn" aria-label="Reproducir o pausar nota de voz">
              <span class="ios-voice-icon">&#9654;</span>
            </button>
            <div class="ios-voice-wave" aria-hidden="true">
              <span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
          </div>
        `
        : "";

      return `
        <div class="wt-msg-wrap ${mine ? "mine" : "theirs"}">
          ${quote ? `<div class="wt-quote">↩ "${escapeHTML(quote)}"</div>` : ""}
          <div class="wt-bubble ${mine ? "mine" : "theirs"}" ondblclick="handleDoubleTapMessage(event, '${m.id}')">
            <div>${audioUrl ? "" : escapeHTML(cleanBody)}</div>
            ${audioPlayerHTML}
            ${translated ? `<div class="wt-trans-box">🌐 ${escapeHTML(translated)}</div>` : ""}
            <div class="wt-msg-meta">
              <span>${time}${checkHTML}</span>
              <span>
                <button type="button" class="wt-tiny-act" onclick="event.stopPropagation();quoteMessageById('${m.id}')">↩</button>
                <button type="button" class="wt-tiny-act" onclick="event.stopPropagation();openMessageActionSheet('${m.id}')">⋯</button>
              </span>
            </div>
          </div>
          <div class="wt-react-row">
            ${
              summaryEmoji
                ? `<button type="button" class="wt-react-chip" onclick="event.stopPropagation();toggleMsgReaction('${m.id}', '${escapeHTML(summaryEmoji)}')">${escapeHTML(summaryEmoji)}${summaryCount > 1 ? ` ${summaryCount}` : ""}</button>`
                : ""
            }
            <button type="button" class="wt-react-quick" title="Reaccionar ❤️" onclick="event.stopPropagation();toggleMsgReaction('${m.id}', '❤️')">♡</button>
          </div>
        </div>
      `;
    })
    .join("");

  box.scrollTop = box.scrollHeight;
}

document.getElementById("btn-chat-options")?.addEventListener("click", () => {
  document.getElementById("chat-options-drawer")?.classList.toggle("hidden");
});

document.getElementById("opt-close-menu")?.addEventListener("click", () => {
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
});

document.getElementById("opt-propose-date")?.addEventListener("click", () => {
  const inp = document.getElementById("chat-input");
  inp.value = "💘 ¿Nos vemos hoy o este fin de semana para un café y platicar?";
  inp.focus();
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
});

document.getElementById("opt-random-challenge")?.addEventListener("click", () => {
  const inp = document.getElementById("chat-input");
  inp.value = "🎲 Reto: dime tu plan ideal de domingo y una canción favorita.";
  inp.focus();
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
});

document.getElementById("opt-oracle-msg")?.addEventListener("click", () => {
  const inp = document.getElementById("chat-input");
  inp.value = "🔮 Buena química se arma con planes simples y risas.";
  inp.focus();
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
});

document.getElementById("opt-ask-plan")?.addEventListener("click", () => {
  const inp = document.getElementById("chat-input");
  inp.value = "📍 ¿Qué lugar o zona te queda mejor?";
  inp.focus();
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
});

document.getElementById("opt-clear-local-view")?.addEventListener("click", async () => {
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
  if (activeConversationId) await renderMessages(activeConversationId);
});

document.getElementById("opt-hide-chat")?.addEventListener("click", async () => {
  if (!activeConversationId) return;
  await hideChatIdPB(activeConversationId);
  document.getElementById("chat-options-drawer")?.classList.add("hidden");
  showView("messages");
  await loadConversations();
  await refreshUnreadCount();
});

document.querySelectorAll("#icebreakers-bar .wt-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const inp = document.getElementById("chat-input");
    inp.value = chip.dataset.ice || "";
    inp.focus();
  });
});

document.getElementById("chat-input")?.addEventListener("input", () => {
  if (!activeConversationId || !pb.authStore.model || typingCooldown) return;
  typingCooldown = setTimeout(() => {
    typingCooldown = null;
  }, 1800);
  (async () => {
    try {
      await pb.collection("messages").create({
        conversation: activeConversationId,
        sender: pb.authStore.model.id,
        body: "__DKW_TYPING__",
        read: false,
      });
    } catch (_) {}
  })();
});

document.getElementById("chat-send-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!activeConversationId) return;
  const input = document.getElementById("chat-input");
  let text = input.value.trim();
  if (!text) return;

  if (replyingToMessage && replyingToMessage.body) {
    text = `↩ "${replyingToMessage.body.slice(0, 50)}" — ${text}`;
    replyingToMessage = null;
    document.getElementById("reply-preview-banner")?.classList.add("hidden");
  }

  const me = pb.authStore.model.id;
  input.value = "";

  try {
    const conv = await pb.collection("conversations").getOne(activeConversationId);
    const receiver = conv.user_a === me ? conv.user_b : conv.user_a;
    await pb.collection("messages").create({
      conversation: activeConversationId,
      sender: me,
      body: text,
      read: false,
    });
    await pb.collection("conversations").update(activeConversationId, {
      last_message: text.slice(0, 60),
      last_sender: me,
      unread_for: receiver,
    });
  } catch (err) {
    alert("No se pudo enviar el mensaje.");
    console.error(err);
  }
});

let voiceRecorder = null;
let voiceChunks = [];
let voiceStream = null;

async function sendVoiceNoteToPB(audioBlob) {
  const me = pb.authStore?.model?.id;
  if (!audioBlob || !activeConversationId || !me) return;

  try {
    const ext = (audioBlob.type || "").includes("mp4") ? "m4a" : "webm";
    const file = new File([audioBlob], `voz_${Date.now()}.${ext}`, {
      type: audioBlob.type || "audio/webm",
    });

    const formData = new FormData();
    formData.append("conversation", activeConversationId);
    formData.append("sender", me);
    formData.append("body", "🎤 Nota de voz");
    formData.append("audio", file);

    await pb.collection("messages").create(formData);

    try {
      const conv = await pb.collection("conversations").getOne(activeConversationId);
      const receiver = conv.user_a === me ? conv.user_b : conv.user_a;
      await pb.collection("conversations").update(activeConversationId, {
        last_message: "🎤 Nota de voz",
        last_sender: me,
        unread_for: receiver,
      });
    } catch (_) {}

    await renderMessages(activeConversationId);
  } catch (err) {
    console.error("Error al subir nota de voz:", err);
    alert("No se pudo enviar la nota de voz: " + (err?.message || err));
  }
}

document.getElementById("btn-record-voice")?.addEventListener("click", async () => {
  const btn = document.getElementById("btn-record-voice");
  if (!activeConversationId) return;

  if (voiceRecorder && voiceRecorder.state === "recording") {
    voiceRecorder.stop();
    if (btn) btn.textContent = "🎤";
    return;
  }

  try {
    voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    voiceChunks = [];
    voiceRecorder = new MediaRecorder(voiceStream);

    voiceRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) voiceChunks.push(e.data);
    };

    voiceRecorder.onstop = async () => {
      const blob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || "audio/webm" });
      if (voiceStream) {
        voiceStream.getTracks().forEach((t) => t.stop());
        voiceStream = null;
      }
      if (blob.size > 0) {
        await sendVoiceNoteToPB(blob);
      }
    };

    voiceRecorder.start();
    if (btn) btn.textContent = "⏹";
  } catch (err) {
    console.error("No se pudo iniciar grabación:", err);
    alert("Permite el acceso al micrófono para grabar notas de voz.");
  }
});

if (!pb.authStore.isValid || !pb.authStore.model) {
  showView("welcome");
} else {
  showView("messages");
}

routeUser();

let activeVoiceAudio = null;
let activeVoicePlayerEl = null;

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".ios-voice-btn");
  if (!btn) return;

  const player = btn.closest(".ios-voice-player");
  if (!player) return;

  const src = player.getAttribute("data-voice-src");
  const icon = btn.querySelector(".ios-voice-icon");
  if (!src) return;

  if (activeVoiceAudio && activeVoicePlayerEl === player) {
    if (!activeVoiceAudio.paused) {
      activeVoiceAudio.pause();
      player.classList.remove("is-playing");
      if (icon) icon.innerHTML = "&#9654;";
    } else {
      activeVoiceAudio.play();
      player.classList.add("is-playing");
      if (icon) icon.innerHTML = "&#10074;&#10074;";
    }
    return;
  }

  if (activeVoiceAudio) {
    activeVoiceAudio.pause();
    if (activeVoicePlayerEl) {
      activeVoicePlayerEl.classList.remove("is-playing");
      const oldIcon = activeVoicePlayerEl.querySelector(".ios-voice-icon");
      if (oldIcon) oldIcon.innerHTML = "&#9654;";
    }
  }

  const audio = new Audio(src);
  activeVoiceAudio = audio;
  activeVoicePlayerEl = player;

  player.classList.add("is-playing");
  if (icon) icon.innerHTML = "&#10074;&#10074;";

  audio.addEventListener("ended", () => {
    player.classList.remove("is-playing");
    if (icon) icon.innerHTML = "&#9654;";
    activeVoiceAudio = null;
    activeVoicePlayerEl = null;
  });

  audio.play().catch((err) => {
    console.error("Error al reproducir nota de voz:", err);
    player.classList.remove("is-playing");
    if (icon) icon.innerHTML = "&#9654;";
  });
});
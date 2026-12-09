import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  set,
  update,
  remove,
  onValue
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

// =========================================================================
// 1. KONFIGURASI PROJEK FIREBASE MASJID AL EHSAN SS4
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyBrVZfP2yvup-EJ2GljBzw4e_e0FvShvlA",
  authDomain: "masjid-al-ehsan-ss4.firebaseapp.com",
  databaseURL: "https://masjid-al-ehsan-ss4-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "masjid-al-ehsan-ss4",
  storageBucket: "masjid-al-ehsan-ss4.firebasestorage.app",
  messagingSenderId: "180283516698",
  appId: "1:180283516698:web:533f85d60a0fe772d56ea3",
  measurementId: "G-JJ3Q9B61EV"
};

let db = null;
let auth = null;
let isAdmin = false;
let allFamilies = [];

// DOM References
const tableBody = document.getElementById("familyTableBody");
const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const adminEditorPanel = document.getElementById("adminEditorPanel");
const adminActionHeader = document.getElementById("adminActionHeader");
const roleBadge = document.getElementById("roleBadge");
const authTriggerBtn = document.getElementById("authTriggerBtn");
const dbConnectionStatus = document.getElementById("dbConnectionStatus");
const recordCountStatus = document.getElementById("recordCountStatus");
const familyForm = document.getElementById("familyForm");
const saveFamilyBtn = document.getElementById("saveFamilyBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const formLegend = document.getElementById("formLegend");
const feedbackBanner = document.getElementById("feedbackBanner");

const loginModal = document.getElementById("loginModal");
const adminLoginForm = document.getElementById("adminLoginForm");
const loginErrorMsg = document.getElementById("loginErrorMsg");
const loginSubmitBtn = document.getElementById("loginSubmitBtn");
const togglePasswordCheck = document.getElementById("togglePasswordCheck");
const adminPasswordInput = document.getElementById("adminPassword");

// =========================================================================
// 2. FEEDBACK & MODAL HELPERS
// =========================================================================
let feedbackTimer = null;
function showFeedback(message, isError = false) {
  feedbackBanner.textContent = message;
  feedbackBanner.classList.remove("hidden", "error");
  if (isError) {
    feedbackBanner.classList.add("error");
  }
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    feedbackBanner.classList.add("hidden");
  }, 5000);
}

function openLoginModal() {
  loginErrorMsg.classList.add("hidden");
  loginModal.classList.remove("hidden");
  document.getElementById("adminEmail").focus();
}

function closeLoginModal() {
  loginModal.classList.add("hidden");
  loginErrorMsg.classList.add("hidden");
  adminLoginForm.reset();
  adminPasswordInput.type = "password";
}

document.getElementById("closeModalXBtn").addEventListener("click", closeLoginModal);
document.getElementById("cancelLoginBtn").addEventListener("click", closeLoginModal);

loginModal.addEventListener("click", (e) => {
  if (e.target === loginModal) closeLoginModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !loginModal.classList.contains("hidden")) {
    closeLoginModal();
  }
});

togglePasswordCheck.addEventListener("change", () => {
  adminPasswordInput.type = togglePasswordCheck.checked ? "text" : "password";
});

// =========================================================================
// 3. FIREBASE REALTIME DATABASE & AUTH INITIALIZATION
// =========================================================================
try {
  const app = initializeApp(firebaseConfig);
  db = getDatabase(app);
  auth = getAuth(app);

  onAuthStateChanged(auth, (user) => {
    setAdminState(Boolean(user), user ? user.email : "");
  });

  const familiesRef = ref(db, "families");
  onValue(
    familiesRef,
    (snapshot) => {
      dbConnectionStatus.textContent =
        "Status Pangkalan Data: Bersambung secara langsung (Firebase Realtime DB)";
      const data = snapshot.val() || {};
      allFamilies = Object.entries(data)
        .map(([id, val]) => ({
          id,
          ...val
        }))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      renderTable();
    },
    (error) => {
      dbConnectionStatus.textContent = "Ralat Pangkalan Data: " + error.message;
      tableBody.innerHTML = `<tr><td colspan="7" class="empty-state">Tidak dapat membaca data. Pastikan Firebase Realtime Database Rules membenarkan <code>".read": true</code>.</td></tr>`;
    }
  );
} catch (initErr) {
  dbConnectionStatus.textContent = "Ralat Sambungan Firebase: " + initErr.message;
}

// =========================================================================
// 4. ROLE & ADMIN LOGIN / LOGOUT
// =========================================================================
function setAdminState(loggedIn, email = "") {
  isAdmin = loggedIn;
  if (isAdmin) {
    roleBadge.textContent = email ? `Mod Admin (${email})` : "Mod Pentadbir (AJK)";
    roleBadge.className = "role-pill admin-active";
    authTriggerBtn.textContent = "Log Keluar Admin";
    adminEditorPanel.classList.remove("hidden");
    adminActionHeader.classList.remove("hidden");
  } else {
    roleBadge.textContent = "Paparan Jemaah";
    roleBadge.className = "role-pill";
    authTriggerBtn.textContent = "Log Masuk AJK / Admin";
    adminEditorPanel.classList.add("hidden");
    adminActionHeader.classList.add("hidden");
    resetForm();
  }
  renderTable();
}

authTriggerBtn.addEventListener("click", async () => {
  if (isAdmin) {
    await signOut(auth);
    showFeedback("Anda telah berjaya log keluar daripada mod Admin.");
  } else {
    openLoginModal();
  }
});

adminLoginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("adminEmail").value.trim();
  const password = adminPasswordInput.value;

  loginErrorMsg.classList.add("hidden");
  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "Sedang mengesahkan...";

  try {
    await signInWithEmailAndPassword(auth, email, password);
    closeLoginModal();
    showFeedback("Log masuk Admin berjaya! Anda kini boleh menambah atau mengemaskini rekod keluarga.");
  } catch (err) {
    let msg = "Log masuk tidak berjaya. Sila semak e-mel dan kata laluan anda.";
    if (err.code === "auth/operation-not-allowed") {
      msg = "Ralat Tetapan: Sila aktifkan 'Email/Password' dalam Firebase Console > Authentication > Sign-in method.";
    } else if (err.code === "auth/network-request-failed") {
      msg = "Ralat Rangkaian: Sila pastikan sambungan internet aktif.";
    }
    loginErrorMsg.textContent = msg;
    loginErrorMsg.classList.remove("hidden");
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = "Log Masuk";
  }
});

// =========================================================================
// 5. CRUD OPERATIONS (TAMBAH / KEMASKINI / PADAM)
// =========================================================================
familyForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isAdmin) return;

  const editId = document.getElementById("editFamilyId").value;
  const membersRaw = document.getElementById("householdMembers").value;
  const membersArray = membersRaw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

  const payload = {
    headOfHousehold: document.getElementById("headOfHousehold").value.trim(),
    phoneNumber: document.getElementById("phoneNumber").value.trim(),
    houseNumber: document.getElementById("houseNumber").value.trim(),
    numDependents: Number(document.getElementById("numDependents").value) || 0,
    address: document.getElementById("address").value.trim(),
    householdMembers: membersArray,
    updatedAt: Date.now()
  };

  saveFamilyBtn.disabled = true;
  saveFamilyBtn.textContent = "Menyimpan...";

  try {
    if (editId) {
      await update(ref(db, `families/${editId}`), payload);
      showFeedback(`Rekod keluarga "${payload.headOfHousehold}" berjaya dikemaskini.`);
    } else {
      const newRef = push(ref(db, "families"));
      await set(newRef, payload);
      showFeedback(`Rekod keluarga "${payload.headOfHousehold}" berjaya ditambah ke pangkalan data.`);
    }
    resetForm();
  } catch (err) {
    showFeedback("Gagal menyimpan rekod: " + err.message, true);
  } finally {
    saveFamilyBtn.disabled = false;
    saveFamilyBtn.textContent = "Simpan Rekod Keluarga";
  }
});

window.startEditFamily = (id) => {
  const fam = allFamilies.find((item) => item.id === id);
  if (!fam) return;

  document.getElementById("editFamilyId").value = fam.id;
  document.getElementById("headOfHousehold").value = fam.headOfHousehold || "";
  document.getElementById("phoneNumber").value = fam.phoneNumber || "";
  document.getElementById("houseNumber").value = fam.houseNumber || "";
  document.getElementById("numDependents").value = fam.numDependents ?? 0;
  document.getElementById("address").value = fam.address || "";
  document.getElementById("householdMembers").value = (fam.householdMembers || []).join(", ");

  formLegend.textContent = `Kemaskini Rekod: ${fam.headOfHousehold}`;
  saveFamilyBtn.textContent = "Kemaskini Rekod Keluarga";
  cancelEditBtn.classList.remove("hidden");
  adminEditorPanel.scrollIntoView({ behavior: "smooth" });
};

window.deleteFamily = async (id, name) => {
  if (!isAdmin) return;
  if (!confirm(`Adakah anda pasti ingin memadam rekod keluarga "${name}"?`)) return;

  try {
    await remove(ref(db, `families/${id}`));
    showFeedback(`Rekod keluarga "${name}" telah dipadam.`);
  } catch (err) {
    showFeedback("Gagal memadam rekod: " + err.message, true);
  }
};

function resetForm() {
  familyForm.reset();
  document.getElementById("editFamilyId").value = "";
  formLegend.textContent = "Tambah Rekod Keluarga Baharu (Mod Admin)";
  saveFamilyBtn.textContent = "Simpan Rekod Keluarga";
  cancelEditBtn.classList.add("hidden");
}

cancelEditBtn.addEventListener("click", resetForm);

// =========================================================================
// 6. DIRECTORY RENDERING & SEARCH
// =========================================================================
function formatWhatsAppUrl(phone) {
  const digits = (phone || "").replace(/\D/g, "");
  const intl = digits.startsWith("0") ? "6" + digits : digits;
  return `https://wa.me/${intl}`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderTable() {
  const query = searchInput.value.trim().toLowerCase();

  const filtered = allFamilies.filter((fam) => {
    const membersStr = (fam.householdMembers || []).join(" ").toLowerCase();
    return (
      (fam.headOfHousehold || "").toLowerCase().includes(query) ||
      (fam.houseNumber || "").toLowerCase().includes(query) ||
      (fam.address || "").toLowerCase().includes(query) ||
      (fam.phoneNumber || "").toLowerCase().includes(query) ||
      membersStr.includes(query)
    );
  });

  recordCountStatus.textContent = `${filtered.length} Keluarga`;

  if (filtered.length === 0) {
    const emptyMsg = query
      ? "Tiada rekod keluarga yang sepadan dengan carian anda."
      : "Belum ada rekod keluarga didaftarkan. Log masuk sebagai Admin untuk menambah rekod pertama.";
    tableBody.innerHTML = `<tr><td colspan="${isAdmin ? 7 : 6}" class="empty-state">${emptyMsg}</td></tr>`;
    return;
  }

  tableBody.innerHTML = filtered
    .map((fam) => {
      const membersHtml =
        fam.householdMembers && fam.householdMembers.length
          ? fam.householdMembers.map((m) => `<span class="member-tag">${escapeHtml(m)}</span>`).join("")
          : "<em>Tiada rekod</em>";

      const cleanPhone = escapeHtml(fam.phoneNumber);
      const waLink = formatWhatsAppUrl(fam.phoneNumber);

      const adminCells = isAdmin
        ? `<td data-label="Tindakan Admin">
            <div class="action-btn-group">
              <button type="button" class="btn-edit" onclick="startEditFamily('${fam.id}')">Edit</button>
              <button type="button" class="btn-delete" onclick="deleteFamily('${fam.id}', '${escapeHtml(fam.headOfHousehold)}')">Padam</button>
            </div>
          </td>`
        : "";

      return `
        <tr>
          <td data-label="No. Rumah"><span class="house-badge">${escapeHtml(fam.houseNumber)}</span></td>
          <td data-label="Ketua Keluarga"><strong>${escapeHtml(fam.headOfHousehold)}</strong></td>
          <td data-label="Ahli Isi Rumah">${membersHtml}</td>
          <td data-label="Alamat">${escapeHtml(fam.address)}</td>
          <td data-label="Bilangan Tanggungan">${escapeHtml(fam.numDependents)} orang</td>
          <td data-label="Hubungi Jiran">
            <div class="phone-display">${cleanPhone}</div>
            <div class="action-btn-group">
              <a class="contact-btn btn-call" href="tel:${cleanPhone}">Telefon (Call)</a>
              <a class="contact-btn btn-wa" href="${waLink}" target="_blank" rel="noopener">WhatsApp</a>
            </div>
          </td>
          ${adminCells}
        </tr>
      `;
    })
    .join("");
}

searchInput.addEventListener("input", renderTable);
clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  searchInput.focus();
  renderTable();
});
import { auth, db, userManagementAuth } from "./firebase.js";
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";
import {
  ref,
  push,
  get,
  onValue,
  set,
  update,
  remove,
  runTransaction
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

const state = {
  users: [],
  scaleCategories: [],
  scaleMembers: [],
  scaleServices: {},
  scaleDayTypes: {},
  maintenanceAssignments: {},
  maintenanceRecords: {},
  vehicles: [],
  drivers: [],
  missions: [],
  workOrders: [],
  inventoryItems: [],
  inventoryLoans: [],
  inventoryMovements: [],
  arranchamentoEntries: [],
  arranchamentoMine: null,
  peculioAttendance: {}
};

let missionCalendarDate = new Date();
missionCalendarDate.setDate(1);

let missionWeeklyDate = new Date();
missionWeeklyDate.setDate(missionWeeklyDate.getDate() - missionWeeklyDate.getDay());

const dataSectionIds = ["dashboard", "search", "vehicles", "drivers", "missions", "monthlyCalendar", "workOrders", "peculio"];
const sectionIds = ["dashboard", "users", "scale", "arranchamento", "maintenance", "inventory", "cautela", "account", "search", "vehicles", "drivers", "missions", "monthlyCalendar", "workOrders", "peculio"];
const sectionTitles = {
  dashboard: "Dashboard",
  users: "Usuários",
  scale: "Escala de serviço",
  peculio: "Pecúlio",
  arranchamento: "Arranchamento semanal",
  maintenance: "Escala de manutenção",
  inventory: "Estoque",
  cautela: "Cautela",
  account: "Minha conta",
  search: "Pesquisa geral",
  vehicles: "Veículos",
  drivers: "Condutores",
  missions: "Missões",
  monthlyCalendar: "Calendário do mês",
  workOrders: "Operações"
};
const peculioMilitaryRoster = [
  { id: "ricardo-1-ten", rank: "1º TEN", name: "RICARDO" },
  { id: "cavalheiro-2-sgt", rank: "2º SGT", name: "CAVALHEIRO" },
  { id: "lucas-souza-2-sgt", rank: "2º SGT", name: "LUCAS SOUZA" },
  { id: "thalles-3-sgt", rank: "3º SGT", name: "THALLES" },
  { id: "espindola-3-sgt", rank: "3º SGT", name: "ESPÍNDOLA" },
  { id: "soares-goncalves-3-sgt", rank: "3º SGT", name: "SOARES GONÇALVES" },
  { id: "diego-oliveira-3-sgt", rank: "3º SGT", name: "DIEGO OLIVEIRA" },
  { id: "carvalho-3-sgt", rank: "3º SGT", name: "CARVALHO" },
  { id: "lucchesi-3-sgt", rank: "3º SGT", name: "LUCCHESI" },
  { id: "catalani-cb", rank: "CB", name: "CATALANI" },
  { id: "alisson-oliveira-cb", rank: "CB", name: "ALISSON OLIVEIRA" },
  { id: "h-matheus-cb", rank: "CB", name: "H MATHEUS" },
  { id: "santos-cb", rank: "CB", name: "SANTOS" },
  { id: "joao-reis-cb", rank: "CB", name: "JOÃO REIS" },
  { id: "vicente-cb", rank: "CB", name: "VICENTE" },
  { id: "wavylla-cb", rank: "CB", name: "WAVYLLA" },
  { id: "alves-rocha-cb", rank: "CB", name: "ALVES ROCHA" },
  { id: "cicero-sd", rank: "SD", name: "CÍCERO" },
  { id: "hiago-silva-sd", rank: "SD", name: "HIAGO SILVA" },
  { id: "ricardo-willian-sd", rank: "SD", name: "RICARDO WILLIAN" },
  { id: "amaro-sd", rank: "SD", name: "AMARO" },
  { id: "pivatti-sd", rank: "SD", name: "PIVATTI" },
  { id: "gogoy-sd", rank: "SD", name: "GOGOY" },
  { id: "patrick-sd", rank: "SD", name: "PATRICK" },
  { id: "caovilla-sd", rank: "SD", name: "CAOVILLA" },
  { id: "saraceni-sd", rank: "SD", name: "SARACENI" },
  { id: "pedro-henrique-sd", rank: "SD", name: "PEDRO HENRIQUE" },
  { id: "furtado-sd", rank: "SD", name: "FURTADO" },
  { id: "alves-silva-sd", rank: "SD", name: "ALVES SILVA" },
  { id: "mateus-silva-sd", rank: "SD", name: "MATEUS SILVA" }
];

let activeSectionId = "dashboard";
let arranchamentoWeekStart = getArranchamentoWeekStart(new Date());
let arranchamentoUnsubscribe = null;
let peculioAttendanceUnsubscribe = null;
let scaleStartDate = new Date();
scaleStartDate.setHours(0, 0, 0, 0);
const scaleIsMobile = window.matchMedia("(max-width: 767px)").matches;
scaleStartDate.setDate(scaleStartDate.getDate() - (scaleIsMobile ? 7 : 30));
let scaleLoadedDays = scaleIsMobile ? 14 : 60;
let lastScaleCenteredDateKey = "";
const scaleMobileQuery = window.matchMedia("(max-width: 767px)");
let scaleViewMode = (() => {
  try { return localStorage.getItem("pmt.scale.mobileView") === "table" ? "table" : "day"; } catch { return "day"; }
})();
let scaleSelectedDateKey = "";
let scaleCenterSelectedDay = true;
let activeScaleCategoryId = "";
let scaleMembersUnsubscribe = null;
let scaleServicesUnsubscribe = null;

const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const pageTitle = document.getElementById("pageTitle");
const sidebarToggle = document.getElementById("sidebarToggle");
const vehicleHistorySelect = document.getElementById("vehicleHistorySelect");
const vehicleHistoryList = document.getElementById("vehicleHistoryList");
const generalSearchInput = document.getElementById("generalSearchInput");
const generalSearchType = document.getElementById("generalSearchType");
const generalSearchStatus = document.getElementById("generalSearchStatus");
const generalSearchResults = document.getElementById("generalSearchResults");
const generalSearchSummary = document.getElementById("generalSearchSummary");
const missionCalendarModal = document.getElementById("missionCalendarModal");
const missionCalendarModalTitle = document.getElementById("missionCalendarModalTitle");
const missionCalendarModalSummary = document.getElementById("missionCalendarModalSummary");
const missionCalendarModalList = document.getElementById("missionCalendarModalList");
const missionCalendarModalClose = document.getElementById("missionCalendarModalClose");
const missionStatusFilter = document.getElementById("missionStatusFilter");
const peculioDateInput = document.getElementById("peculioDate");
const peculioAttendanceForm = document.getElementById("peculioAttendanceForm");
const peculioAttendanceList = document.getElementById("peculioAttendanceList");
const peculioMorningCount = document.getElementById("peculioMorningCount");
const peculioAfternoonCount = document.getElementById("peculioAfternoonCount");
const peculioSaveButton = document.getElementById("peculioSaveButton");
if (peculioDateInput) peculioDateInput.value = toDateKey(new Date());
const authScreen = document.getElementById("authScreen");
const appShell = document.getElementById("appShell");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authMessage = document.getElementById("authMessage");
const authSubmit = document.getElementById("authSubmit");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const forgotPassword = document.getElementById("forgotPassword");
const logoutButton = document.getElementById("logoutButton");
const themeToggle = document.getElementById("themeToggle");
const currentUserEmail = document.getElementById("currentUserEmail");
const passwordForm = document.getElementById("passwordForm");
const currentPasswordInput = document.getElementById("currentPassword");
const newPasswordInput = document.getElementById("newPassword");
const confirmNewPasswordInput = document.getElementById("confirmNewPassword");
const passwordMessage = document.getElementById("passwordMessage");
const usersNavItem = document.getElementById("usersNavItem");
const usersAdminContent = document.getElementById("usersAdminContent");
const usersAccessMessage = document.getElementById("usersAccessMessage");
const userForm = document.getElementById("userForm");
const userMessage = document.getElementById("userMessage");
const usersTableBody = document.getElementById("usersTableBody");
const userPermissionsPanel = document.getElementById("userPermissionsPanel");
const userPermissionsTarget = document.getElementById("userPermissionsTarget");
const userPermissionsForm = document.getElementById("userPermissionsForm");
const closeUserPermissions = document.getElementById("closeUserPermissions");
const cancelUserPermissions = document.getElementById("cancelUserPermissions");
const permissionInputs = {
  view: document.getElementById("permissionView"),
  scaleView: document.getElementById("permissionScaleView"),
  create: document.getElementById("permissionCreate"),
  edit: document.getElementById("permissionEdit"),
  delete: document.getElementById("permissionDelete"),
  scaleEdit: document.getElementById("permissionScaleEdit"),
  inventoryView: document.getElementById("permissionInventoryView"),
  inventoryEdit: document.getElementById("permissionInventoryEdit"),
  cautelaView: document.getElementById("permissionCautelaView"),
  cautelaCreate: document.getElementById("permissionCautelaCreate"),
  cautelaReturn: document.getElementById("permissionCautelaReturn"),
  arranchamentoManage: document.getElementById("permissionArranchamentoManage")
};
const editPermissionInputs = {
  view: document.getElementById("editPermissionView"),
  scaleView: document.getElementById("editPermissionScaleView"),
  create: document.getElementById("editPermissionCreate"),
  edit: document.getElementById("editPermissionEdit"),
  delete: document.getElementById("editPermissionDelete"),
  scaleEdit: document.getElementById("editPermissionScaleEdit"),
  inventoryView: document.getElementById("editPermissionInventoryView"),
  inventoryEdit: document.getElementById("editPermissionInventoryEdit"),
  cautelaView: document.getElementById("editPermissionCautelaView"),
  cautelaCreate: document.getElementById("editPermissionCautelaCreate"),
  cautelaReturn: document.getElementById("editPermissionCautelaReturn"),
  arranchamentoManage: document.getElementById("editPermissionArranchamentoManage")
};

let dataUnsubscribers = [];
let userAccessUnsubscribe = null;
let managedUsersUnsubscribe = null;
let currentUserProfile = null;
let selectedPermissionsUserId = "";
const popupLayer = document.getElementById("popupLayer");
const confirmDialog = document.getElementById("confirmDialog");
const confirmDialogMessage = document.getElementById("confirmDialogMessage");
const confirmDialogConfirm = document.getElementById("confirmDialogConfirm");
const confirmDialogCancel = document.getElementById("confirmDialogCancel");
let pendingConfirmResolve = null;

function refreshIcons() {
  if (window.lucide?.createIcons) {
    window.lucide.createIcons();
  }
  refreshTooltips();
}

function refreshTooltips() {
  if (!window.tippy) return;
  document.querySelectorAll("[title], button[aria-label]").forEach((element) => {
    const content = element.getAttribute("title") || element.getAttribute("aria-label");
    if (!content) return;
    element.setAttribute("data-tippy-content", content);
    if (element._tippy) {
      element._tippy.setContent(content);
    } else {
      window.tippy(element, {
        animation: "shift-away",
        delay: [180, 0],
        duration: [160, 120],
        placement: "top",
        theme: "pmt"
      });
    }
  });
}

const themeStorageKey = "pmt-theme";

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  if (!themeToggle) return;
  const nextThemeLabel = isDark ? "Ativar modo claro" : "Ativar modo escuro";
  themeToggle.setAttribute("aria-label", nextThemeLabel);
  themeToggle.setAttribute("title", nextThemeLabel);
  themeToggle.innerHTML = `<i data-lucide="${isDark ? "sun" : "moon"}" class="h-4 w-4" aria-hidden="true"></i>`;
  refreshIcons();
  refreshTooltips();
}

function getStoredTheme() {
  try {
    return localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

applyTheme(getStoredTheme());

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeText(value, fallback = "-") {
  return escapeHtml(value === undefined || value === null || value === "" ? fallback : value);
}

function showPopup(message, type = "info") {
  if (!message || !popupLayer) return;
  const icons = {
    success: "circle-check",
    error: "circle-alert",
    info: "info"
  };
  const toast = document.createElement("div");
  toast.className = "popup-toast";
  toast.dataset.type = type;

  const icon = document.createElement("i");
  icon.setAttribute("data-lucide", icons[type] || icons.info);
  icon.setAttribute("aria-hidden", "true");

  const text = document.createElement("p");
  text.className = "text-sm leading-5";
  text.textContent = message;

  toast.append(icon, text);
  popupLayer.appendChild(toast);
  refreshIcons();

  setTimeout(() => {
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 180);
  }, 4200);
}

function closeConfirmDialog(result) {
  confirmDialog?.classList.add("hidden");
  confirmDialog?.classList.remove("flex");
  confirmDialog?.setAttribute("aria-hidden", "true");
  pendingConfirmResolve?.(result);
  pendingConfirmResolve = null;
}

function confirmPopup(message) {
  if (!confirmDialog || !confirmDialogMessage) return Promise.resolve(false);
  if (pendingConfirmResolve) closeConfirmDialog(false);
  confirmDialogMessage.textContent = message;
  confirmDialog.classList.remove("hidden");
  confirmDialog.classList.add("flex");
  confirmDialog.setAttribute("aria-hidden", "false");
  confirmDialogConfirm?.focus();
  return new Promise((resolve) => {
    pendingConfirmResolve = resolve;
  });
}

confirmDialogConfirm?.addEventListener("click", () => closeConfirmDialog(true));
confirmDialogCancel?.addEventListener("click", () => closeConfirmDialog(false));
confirmDialog?.addEventListener("click", (event) => {
  if (event.target === confirmDialog) closeConfirmDialog(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && pendingConfirmResolve) closeConfirmDialog(false);
});

const permissionNames = {
  view: "visualizar os dados gerais",
  scaleView: "visualizar a escala",
  create: "adicionar",
  edit: "editar",
  delete: "excluir",
  scaleEdit: "editar a escala",
  inventoryView: "visualizar o estoque",
  inventoryEdit: "cadastrar e editar itens, ajustar quantidades e registrar entradas",
  cautelaView: "visualizar cautelas",
  cautelaCreate: "registrar cautelas",
  cautelaReturn: "registrar descautelas",
  arranchamentoManage: "gerenciar o arranchamento"
};

function hasPermission(permission) {
  if (currentUserProfile?.role === "admin" && currentUserProfile.active !== false) return true;
  if (currentUserProfile?.active === false) return false;
  if (permission === "view") {
    if (currentUserProfile?.permissions?.create === true || currentUserProfile?.permissions?.edit === true || currentUserProfile?.permissions?.delete === true) return true;
    if (currentUserProfile?.permissions?.view === undefined) return true;
  }
  if (permission === "scaleView") {
    if (currentUserProfile?.permissions?.scaleView === true || currentUserProfile?.permissions?.scaleEdit === true) return true;
    if (currentUserProfile?.permissions?.scaleView === undefined) return currentUserProfile?.permissions?.view !== false;
    return false;
  }
  if (permission === "inventoryView" && ["inventoryEdit", "cautelaView", "cautelaCreate", "cautelaReturn"].some((key) => currentUserProfile?.permissions?.[key] === true)) return true;
  if (permission === "cautelaView" && (currentUserProfile?.permissions?.cautelaCreate === true || currentUserProfile?.permissions?.cautelaReturn === true)) return true;
  return currentUserProfile?.active !== false && currentUserProfile?.permissions?.[permission] === true;
}

function requirePermission(permission) {
  if (hasPermission(permission)) return true;
  showPopup(`Você não tem permissão para ${permissionNames[permission] || "executar esta ação"}.`, "error");
  return false;
}

function canModifyRecords() {
  return hasPermission("edit") || hasPermission("delete");
}

function canAccessSection(sectionId) {
  if (!currentUserProfile) return true;
  if (sectionId === "account") return true;
  if (sectionId === "users") return currentUserProfile.role === "admin" && currentUserProfile.active !== false;
  if (sectionId === "scale" || sectionId === "maintenance") return hasPermission("scaleView") || hasPermission("scaleEdit");
  if (sectionId === "inventory") return hasPermission("inventoryView") || hasPermission("inventoryEdit");
  if (sectionId === "cautela") return hasPermission("cautelaView") || hasPermission("cautelaCreate") || hasPermission("cautelaReturn");
  if (sectionId === "arranchamento") return currentUserProfile.active !== false;
  if (dataSectionIds.includes(sectionId)) return hasPermission("view");
  return true;
}

function getDefaultSectionId() {
  if (hasPermission("view")) return "dashboard";
  if (hasPermission("scaleView") || hasPermission("scaleEdit")) return "scale";
  if (hasPermission("inventoryView") || hasPermission("inventoryEdit")) return "inventory";
  if (hasPermission("cautelaView") || hasPermission("cautelaCreate") || hasPermission("cautelaReturn")) return "cautela";
  return "account";
}

function applyAccessVisibility() {
  document.querySelectorAll(".nav-item, .mobile-nav-item").forEach((item) => {
    const isAdminOnly = item.id === "usersNavItem" && !(currentUserProfile?.role === "admin" && currentUserProfile?.active !== false);
    item.classList.toggle("hidden", isAdminOnly || !canAccessSection(item.dataset.target));
  });
  updateNavGroupVisibility();
  if (!canAccessSection(activeSectionId)) {
    setActiveSection(getDefaultSectionId());
  }
}

function getPermissionsFromInputs(inputs) {
  const permissions = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, Boolean(input?.checked)]));
  if (permissions.create || permissions.edit || permissions.delete) permissions.view = true;
  if (permissions.scaleEdit) permissions.scaleView = true;
  if (permissions.inventoryEdit || permissions.cautelaView || permissions.cautelaCreate || permissions.cautelaReturn) permissions.inventoryView = true;
  if (permissions.cautelaCreate || permissions.cautelaReturn) permissions.cautelaView = true;
  return permissions;
}

function setPermissionInputs(inputs, permissions) {
  const normalizedPermissions = {
    ...permissions,
    view: permissions.view === true || permissions.create === true || permissions.edit === true || permissions.delete === true,
    scaleView: permissions.scaleView === true || permissions.scaleEdit === true,
    inventoryView: permissions.inventoryView === true || permissions.inventoryEdit === true || permissions.cautelaView === true || permissions.cautelaCreate === true || permissions.cautelaReturn === true,
    cautelaView: permissions.cautelaView === true || permissions.cautelaCreate === true || permissions.cautelaReturn === true
  };
  Object.entries(inputs).forEach(([key, input]) => {
    if (input) input.checked = normalizedPermissions[key] === true;
  });
}

function applyPermissionUi() {
  const formPermissions = {
    vehicleForm: ["create", "edit"],
    driverForm: ["create", "edit"],
    missionForm: ["create", "edit"]
  };
  Object.entries(formPermissions).forEach(([formId, permissions]) => {
    const form = document.getElementById(formId);
    const panel = form?.closest(".bg-white");
    if (panel) panel.classList.toggle("hidden", !permissions.some((permission) => hasPermission(permission)));
  });
  document.getElementById("inventoryRegisterTab")?.classList.toggle("hidden", !hasPermission("inventoryEdit"));
  document.getElementById("inventoryItemEditor")?.classList.toggle("hidden", !hasPermission("inventoryEdit"));
  if (!hasPermission("inventoryEdit") && activeInventoryTab === "register") setInventoryTab("query");
  document.getElementById("inventoryLoanEditor")?.classList.toggle("hidden", !hasPermission("cautelaCreate"));
  document.querySelectorAll("[data-inventory-return]").forEach((button) => button.classList.toggle("hidden", !hasPermission("cautelaReturn")));
  document.querySelectorAll("[data-action=edit]").forEach((button) => button.classList.toggle("hidden", !hasPermission("edit")));
  document.querySelectorAll("[data-action=delete]").forEach((button) => button.classList.toggle("hidden", !hasPermission("delete")));
  document.querySelectorAll("[data-action=toggle], [data-action=close], [data-action=save-mission-operation], [data-action=complete-mission-operation]")
    .forEach((button) => button.classList.toggle("hidden", !hasPermission("edit")));
  document.querySelectorAll("[data-action-column], [data-action-cell]")
    .forEach((element) => element.classList.toggle("hidden", !canModifyRecords()));
  document.querySelectorAll("[data-mission-vehicle], [data-mission-driver]")
    .forEach((field) => { field.disabled = !hasPermission("edit"); });
}

document.getElementById("userRole")?.addEventListener("change", (event) => {
  const isAdmin = event.target.value === "admin";
  setPermissionInputs(permissionInputs, isAdmin
    ? { view: true, scaleView: true, create: true, edit: true, delete: true, scaleEdit: true, inventoryView: true, inventoryEdit: true, cautelaView: true, cautelaCreate: true, cautelaReturn: true, arranchamentoManage: true }
    : { view: true, scaleView: true, create: false, edit: false, delete: false, scaleEdit: false, inventoryView: false, inventoryEdit: false, cautelaView: false, cautelaCreate: false, cautelaReturn: false, arranchamentoManage: false });
  Object.values(permissionInputs).forEach((input) => { if (input) input.disabled = isAdmin; });
});

function setAuthMessage(message, type = "error") {
  authMessage?.classList.add("hidden");
  showPopup(message, type);
}

function getAuthErrorMessage(error) {
  const messages = {
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/invalid-email": "Informe um e-mail válido.",
    "auth/email-already-in-use": "Este e-mail já está cadastrado.",
    "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
    "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    "auth/user-not-found": "Não existe uma conta com este e-mail.",
    "auth/wrong-password": "Senha atual incorreta.",
    "auth/requires-recent-login": "Entre novamente no sistema e tente alterar a senha.",
    "auth/operation-not-allowed": "Ative o login por e-mail e senha nas configurações do Firebase.",
    "auth/network-request-failed": "Não foi possível conectar ao Firebase. Verifique sua internet."
  };
  return messages[error?.code] || "Não foi possível concluir a operação. Tente novamente.";
}

authForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = authEmail.value.trim();
  const password = authPassword.value;
  authSubmit.disabled = true;
  authMessage.classList.add("hidden");

  try {
    await signInWithEmailAndPassword(auth, email, password);
    authForm.reset();
  } catch (error) {
    setAuthMessage(error.code ? getAuthErrorMessage(error) : error.message);
  } finally {
    authSubmit.disabled = false;
  }
});

forgotPassword?.addEventListener("click", async () => {
  const email = authEmail.value.trim();
  if (!email) {
    setAuthMessage("Informe seu e-mail para receber o link de recuperação.");
    authEmail.focus();
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    setAuthMessage("Enviamos um link de recuperação para seu e-mail.", "success");
  } catch (error) {
    setAuthMessage(getAuthErrorMessage(error));
  }
});

logoutButton?.addEventListener("click", () => signOut(auth));

function setPasswordMessage(message, type = "error") {
  passwordMessage?.classList.add("hidden");
  showPopup(message, type);
}

passwordForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const user = auth.currentUser;
  const currentPassword = currentPasswordInput?.value || "";
  const newPassword = newPasswordInput?.value || "";
  const confirmPassword = confirmNewPasswordInput?.value || "";

  if (!user?.email) {
    setPasswordMessage("Não foi possível identificar o usuário logado.");
    return;
  }
  if (newPassword !== confirmPassword) {
    setPasswordMessage("A confirmação da nova senha não confere.");
    return;
  }

  const submit = passwordForm.querySelector("button[type=submit]");
  submit.disabled = true;
  passwordMessage?.classList.add("hidden");
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    passwordForm.reset();
    setPasswordMessage("Senha alterada com sucesso.", "success");
  } catch (error) {
    setPasswordMessage(getAuthErrorMessage(error));
  } finally {
    submit.disabled = false;
  }
});

function setUserMessage(message, type = "error") {
  userMessage?.classList.add("hidden");
  showPopup(message, type);
}

function renderUsersTable() {
  if (!usersTableBody) return;
  if (!state.users.length) {
    usersTableBody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-slate-500">Nenhuma pessoa cadastrada.</td></tr>';
    return;
  }
  usersTableBody.innerHTML = [...state.users]
    .sort((a, b) => (a.name || a.email || "").localeCompare(b.name || b.email || ""))
    .map((item) => {
      const active = item.active !== false;
      const isCurrentUser = item.id === auth.currentUser?.uid;
      const userId = safeText(item.id, "");
      return `<tr class="border-t border-slate-100">
        <td class="py-3 pr-4"><p class="font-medium">${safeText(item.name, "Sem nome")}</p><p class="text-xs text-slate-500">${safeText(item.email)}</p></td>
        <td class="py-3 pr-4">${item.role === "admin" ? "Administrador" : "Operador"}</td>
        <td class="py-3 pr-4"><span class="rounded-full px-2 py-1 text-xs ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}">${active ? "Ativo" : "Bloqueado"}</span></td>
        <td class="py-3"><div class="flex flex-wrap gap-2">${item.role === "admin" ? "Administrador" : `<button type="button" title="Gerenciar permissões do usuário" class="text-accent hover:underline" data-user-action="permissions" data-id="${userId}">Permissões</button><button type="button" title="${active ? "Bloquear usuário" : "Reativar usuário"}" class="text-accent hover:underline" data-user-action="toggle" data-id="${userId}" ${isCurrentUser ? "disabled" : ""}>${active ? "Bloquear" : "Reativar"}</button>`}</div></td>
      </tr>`;
    })
    .join("");
  applyPermissionUi();
}

userForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (currentUserProfile?.role !== "admin") return;
  const submit = userForm.querySelector("button[type=submit]");
  const email = document.getElementById("userEmail").value.trim();
  const name = document.getElementById("userName").value.trim();
  const password = document.getElementById("userPassword").value;
  const role = "operator";
  const permissions = getPermissionsFromInputs(permissionInputs);
  submit.disabled = true;
  userMessage.classList.add("hidden");

  try {
    const credential = await createUserWithEmailAndPassword(userManagementAuth, email, password);
    await update(ref(db, `users/${credential.user.uid}`), {
      name,
      email,
      role,
      permissions,
      active: true,
      createdAt: Date.now(),
      createdBy: auth.currentUser.uid
    });
    userForm.reset();
    setUserMessage("Acesso cadastrado com sucesso.", "success");
  } catch (error) {
    setUserMessage(getAuthErrorMessage(error));
  } finally {
    await signOut(userManagementAuth).catch(() => {});
    submit.disabled = false;
  }
});

usersTableBody?.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-user-action]");
  if (!button || currentUserProfile?.role !== "admin") return;
  const item = state.users.find((entry) => entry.id === button.dataset.id);
  if (!item) return;
  if (button.dataset.userAction === "permissions") {
    selectedPermissionsUserId = item.id;
    userPermissionsTarget.textContent = `${item.name || "Sem nome"} (${item.email || "sem e-mail"})`;
    setPermissionInputs(editPermissionInputs, item.role === "admin"
      ? { view: true, scaleView: true, create: true, edit: true, delete: true, scaleEdit: true, inventoryView: true, inventoryEdit: true, cautelaView: true, cautelaCreate: true, cautelaReturn: true, arranchamentoManage: true }
      : {
        view: item.permissions?.view !== false,
        scaleView: item.permissions?.scaleView === true || item.permissions?.scaleEdit === true || (item.permissions?.scaleView === undefined && item.permissions?.view !== false),
        create: item.permissions?.create === true,
        edit: item.permissions?.edit === true,
        delete: item.permissions?.delete === true,
        scaleEdit: item.permissions?.scaleEdit === true,
        inventoryView: item.permissions?.inventoryView === true,
        inventoryEdit: item.permissions?.inventoryEdit === true,
        cautelaView: item.permissions?.cautelaView === true,
        cautelaCreate: item.permissions?.cautelaCreate === true,
        cautelaReturn: item.permissions?.cautelaReturn === true,
        arranchamentoManage: item.permissions?.arranchamentoManage === true
      });
    Object.values(editPermissionInputs).forEach((input) => { if (input) input.disabled = false; });
    userPermissionsPanel?.classList.remove("hidden");
    userPermissionsPanel?.classList.add("flex");
    userPermissionsPanel?.setAttribute("aria-hidden", "false");
    userPermissionsPanel?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (button.dataset.userAction === "toggle" && !button.disabled) {
    await update(ref(db, `users/${item.id}`), { active: item.active === false, updatedAt: Date.now() });
  }
});

userPermissionsForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (currentUserProfile?.role !== "admin" || !selectedPermissionsUserId) return;
  const item = state.users.find((entry) => entry.id === selectedPermissionsUserId);
  if (!item || item.role === "admin") return;
  await update(ref(db, `users/${selectedPermissionsUserId}`), {
    permissions: getPermissionsFromInputs(editPermissionInputs),
    updatedAt: Date.now()
  });
  userPermissionsPanel?.classList.add("hidden");
});

closeUserPermissions?.addEventListener("click", () => {
  selectedPermissionsUserId = "";
  userPermissionsPanel?.classList.add("hidden");
  userPermissionsPanel?.classList.remove("flex");
  userPermissionsPanel?.setAttribute("aria-hidden", "true");
});

cancelUserPermissions?.addEventListener("click", () => closeUserPermissions?.click());
userPermissionsPanel?.addEventListener("click", (event) => {
  if (event.target === userPermissionsPanel) closeUserPermissions?.click();
});

const scaleCategoryForm = document.getElementById("scaleCategoryForm");
const scaleCategoryName = document.getElementById("scaleCategoryName");
const scaleCategorySelect = document.getElementById("scaleCategorySelect");
const scaleCategoryDelete = document.getElementById("scaleCategoryDelete");
const scaleMemberForm = document.getElementById("scaleMemberForm");
const scaleMemberEditor = document.getElementById("scaleMemberEditor");
const scaleDriverSelect = document.getElementById("scaleDriverSelect");
const scaleMessage = document.getElementById("scaleMessage");
const scaleCalendarGrid = document.getElementById("scaleCalendarGrid");
const scaleDayView = document.getElementById("scaleDayView");
const scaleCalendarTitle = document.getElementById("scaleCalendarTitle");

function setScaleMessage(message, type = "error") {
  scaleMessage?.classList.add("hidden");
  showPopup(message, type);
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function defaultScaleTypeForDate(dateKey) {
  const day = fromDateKey(dateKey).getDay();
  return day === 0 || day === 6 ? "red" : "black";
}

// Dias trocados manualmente (ex.: feriado vira vermelha) valem para todas as categorias.
function scaleTypeForDate(dateKey) {
  const override = state.scaleDayTypes?.[dateKey];
  if (override === "red" || override === "black") return override;
  return defaultScaleTypeForDate(dateKey);
}

function scaleTypeLabel(type) {
  return type === "red" ? "Vermelha" : "Preta";
}

function scaleVisibleDays() {
  return Array.from({ length: scaleLoadedDays }, (_, index) => {
    const date = new Date(scaleStartDate);
    date.setDate(scaleStartDate.getDate() + index);
    return date;
  });
}

function countScaleDays(startDateKey, endDateKey, type) {
  let count = 0;
  const cursor = fromDateKey(startDateKey);
  const end = fromDateKey(endDateKey);
  while (cursor <= end) {
    if (scaleTypeForDate(toDateKey(cursor)) === type) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

function scaleMemberStartDate(member) {
  if (member.startedDate) return member.startedDate;
  if (member.createdAt) return toDateKey(new Date(member.createdAt));
  return toDateKey(scaleStartDate);
}

function scaleCounterFor(member, dateKey) {
  const type = scaleTypeForDate(dateKey);
  const services = Object.entries(state.scaleServices[member.id] || {})
    .filter(([serviceDate, service]) => service && scaleTypeForDate(serviceDate) === type && serviceDate <= dateKey)
    .sort(([a], [b]) => a.localeCompare(b));
  const lastServiceDate = services.at(-1)?.[0] || "";
  if (lastServiceDate === dateKey) return 0;
  const startDate = lastServiceDate
    ? toDateKey(new Date(fromDateKey(lastServiceDate).setDate(fromDateKey(lastServiceDate).getDate() + 1)))
    : scaleMemberStartDate(member);
  if (startDate > dateKey) return "-";
  return countScaleDays(startDate, dateKey, type);
}

function renderScaleCategories() {
  if (!scaleCategorySelect) return;
  const current = activeScaleCategoryId;
  scaleCategorySelect.innerHTML = state.scaleCategories.length
    ? state.scaleCategories.map((category) => `<option value="${safeText(category.id, "")}">${safeText(category.name, "Sem nome")}</option>`).join("")
    : '<option value="">Nenhuma categoria criada</option>';
  if (state.scaleCategories.some((category) => category.id === current)) {
    scaleCategorySelect.value = current;
  }
  scaleCategorySelect.disabled = !state.scaleCategories.length;
  if (scaleCategoryDelete) {
    scaleCategoryDelete.disabled = !state.scaleCategories.length || !hasPermission("scaleEdit");
  }
}

function renderScaleDriverOptions() {
  if (!scaleDriverSelect) return;
  const current = scaleDriverSelect.value;
  scaleDriverSelect.innerHTML = '<option value="">Selecione um condutor</option>'
    + state.drivers.map((driver) => `<option value="${safeText(driver.id, "")}">${safeText(formatDriverLabel(driver))}</option>`).join("");
  if (current) scaleDriverSelect.value = current;
}

function centerScaleToday() {
  if (!scaleCalendarGrid || !scaleCalendarGrid.clientWidth) return;
  const todayKey = toDateKey(new Date());
  const todayCell = scaleCalendarGrid.querySelector(`.scale-day-header[data-scale-date="${todayKey}"]`);
  if (!todayCell) return;
  scaleCalendarGrid.scrollLeft = Math.max(0, todayCell.offsetLeft - (scaleCalendarGrid.clientWidth - todayCell.offsetWidth) / 2);
  lastScaleCenteredDateKey = todayKey;
}

function getScaleFilteredMembers() {
  const query = normalizeText(document.getElementById("scaleFilter")?.value || "");
  return [...state.scaleMembers]
    .filter((member) => !query || normalizeText([member.number, member.rank, member.name].join(" ")).includes(query))
    .sort((a, b) => (a.number || "").localeCompare(b.number || "", "pt-BR", { numeric: true }) || (a.name || "").localeCompare(b.name || "", "pt-BR"));
}

// Celular: mostra um dia por vez, com uma faixa de dias para escolher e os militares em cartões grandes.
function renderScaleDayView(days, todayKey) {
  if (!scaleDayView) return;
  const dayKeys = days.map(toDateKey);
  if (!dayKeys.includes(scaleSelectedDateKey)) {
    scaleSelectedDateKey = dayKeys.includes(todayKey) ? todayKey : dayKeys[0];
    scaleCenterSelectedDay = true;
  }
  const previousStrip = scaleDayView.querySelector(".scale-day-strip");
  const previousStripScroll = previousStrip?.scrollLeft || 0;
  const selectedKey = scaleSelectedDateKey;
  const selectedType = scaleTypeForDate(selectedKey);
  const canEdit = hasPermission("scaleEdit");

  const chips = days.map((date) => {
    const dateKey = toDateKey(date);
    const type = scaleTypeForDate(dateKey);
    const weekday = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    const month = date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
    return `<button type="button" class="scale-day-chip ${dateKey === selectedKey ? "is-selected" : ""} ${dateKey === todayKey ? "is-today" : ""}" data-scale-pick-day data-date="${dateKey}" data-scale-type="${type}" aria-pressed="${dateKey === selectedKey}" aria-label="${safeText(`${formatDate(dateKey)}, escala ${scaleTypeLabel(type).toLowerCase()}`)}"><span class="chip-weekday">${weekday}</span><span class="chip-day">${date.getDate()}</span><span class="chip-month">${month}</span></button>`;
  }).join("");

  const selectedDate = fromDateKey(selectedKey);
  const longDate = selectedDate.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const title = longDate.charAt(0).toUpperCase() + longDate.slice(1);
  const isChanged = selectedType !== defaultScaleTypeForDate(selectedKey);
  const badgeInner = `<i data-lucide="${selectedType === "red" ? "calendar-range" : "calendar-days"}" aria-hidden="true"></i>${scaleTypeLabel(selectedType)}${isChanged ? " ✎" : ""}`;
  const badge = canEdit
    ? `<button type="button" class="scale-type-badge" data-scale-type="${selectedType}" data-scale-day-toggle data-date="${selectedKey}" aria-label="Escala ${scaleTypeLabel(selectedType).toLowerCase()}. Tocar para trocar">${badgeInner}</button>`
    : `<span class="scale-type-badge" data-scale-type="${selectedType}">${badgeInner}</span>`;

  const members = getScaleFilteredMembers();
  const cards = members.length ? members.map((member) => {
    const hasService = Boolean(state.scaleServices[member.id]?.[selectedKey]);
    const counter = String(scaleCounterFor(member, selectedKey));
    const status = hasService
      ? `<span class="scale-member-status"><span class="status-number">✓</span><span class="status-label">Serviço</span></span>`
      : `<span class="scale-member-status"><span class="status-number">${safeText(counter)}</span><span class="status-label">Folga</span></span>`;
    const info = `<span class="min-w-0"><span class="member-name truncate">${safeText(member.name, "Sem nome")}</span><span class="member-meta">${safeText(member.number, "---")} · ${safeText(member.rank, "Sem graduação")}</span></span>`;
    return canEdit
      ? `<button type="button" class="scale-member-card ${hasService ? "is-service" : ""}" data-scale-service data-member-id="${safeText(member.id, "")}" data-date="${selectedKey}" aria-label="${safeText(`${member.name || "Militar"}: ${hasService ? "remover serviço" : "marcar serviço"} em ${formatDate(selectedKey)}`)}">${info}${status}</button>`
      : `<div class="scale-member-card ${hasService ? "is-service" : ""}">${info}${status}</div>`;
  }).join("") : '<p class="py-6 text-center text-sm text-slate-500">Nenhum militar encontrado.</p>';

  scaleDayView.innerHTML = `<div class="scale-day-strip">${chips}</div><div class="scale-day-head"><span class="scale-day-title">${safeText(title)}</span>${badge}</div><div class="scale-member-list">${cards}</div>`;
  refreshIcons();

  const strip = scaleDayView.querySelector(".scale-day-strip");
  strip?.addEventListener("scroll", () => {
    if (strip.scrollWidth - strip.scrollLeft - strip.clientWidth > 120 || strip.dataset.loadingMore === "true") return;
    strip.dataset.loadingMore = "true";
    scaleLoadedDays += 14;
    renderScaleCalendar();
  });
  const shouldCenter = scaleCenterSelectedDay;
  requestAnimationFrame(() => {
    if (!strip) return;
    if (shouldCenter) centerScaleSelectedDay();
    else strip.scrollLeft = previousStripScroll;
  });
}

function centerScaleSelectedDay() {
  const strip = scaleDayView?.querySelector(".scale-day-strip");
  const selectedChip = strip?.querySelector(".scale-day-chip.is-selected");
  // Enquanto a tela está escondida não há medidas; tenta de novo quando ela aparecer.
  if (!strip || !selectedChip || !strip.clientWidth) return;
  strip.scrollLeft = Math.max(0, selectedChip.offsetLeft - (strip.clientWidth - selectedChip.offsetWidth) / 2);
  scaleCenterSelectedDay = false;
}

function renderScaleCalendar() {
  if (!scaleCalendarGrid) return;
  const useDayView = scaleMobileQuery.matches && scaleViewMode === "day";
  scaleCalendarGrid.classList.toggle("hidden", useDayView);
  scaleDayView?.classList.toggle("hidden", !useDayView);
  document.querySelectorAll("[data-scale-view]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.scaleView === scaleViewMode));
  });
  const target = useDayView && scaleDayView ? scaleDayView : scaleCalendarGrid;
  if (!hasPermission("scaleView") && !hasPermission("scaleEdit")) {
    target.innerHTML = '<p class="py-8 text-center text-sm text-slate-500">Você não tem permissão para visualizar a escala.</p>';
    return;
  }
  const previousScrollLeft = scaleCalendarGrid.scrollLeft;
  const category = state.scaleCategories.find((item) => item.id === activeScaleCategoryId);
  const days = scaleVisibleDays();
  const todayKey = toDateKey(new Date());
  if (scaleCalendarTitle) scaleCalendarTitle.textContent = category ? `Escala - ${category.name}` : "Escala";
  if (!category || !state.scaleMembers.length) {
    target.innerHTML = '<p class="py-8 text-center text-sm text-slate-500">Nenhum militar nesta escala.</p>';
    return;
  }
  if (useDayView) {
    renderScaleDayView(days, todayKey);
    return;
  }

  const monthGroups = days.reduce((groups, date) => {
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const label = date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const lastGroup = groups.at(-1);
    if (lastGroup?.monthKey === monthKey) {
      lastGroup.count += 1;
    } else {
      groups.push({ monthKey, label, count: 1 });
    }
    return groups;
  }, []);

  const monthHeader = monthGroups
    .map((group) => `<th class="scale-month-header border-b border-l border-slate-200 px-3 py-2 text-left" colspan="${group.count}">${safeText(group.label)}</th>`)
    .join("");

  const header = days.map((date, index) => {
    const dateKey = toDateKey(date);
    const type = scaleTypeForDate(dateKey);
    const label = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    const isMonthStart = index === 0 || date.getDate() === 1;
    const isToday = dateKey === todayKey;
    const isChanged = type !== defaultScaleTypeForDate(dateKey);
    const inner = `<span class="block text-[11px] font-medium uppercase ${type === "red" ? "text-rose-700" : "text-slate-600"}">${label}</span><span class="block text-base font-semibold text-slate-900">${date.getDate()}</span><span class="block text-[10px] ${type === "red" ? "text-rose-600" : "text-slate-500"}">${isToday ? "Hoje" : scaleTypeLabel(type)}${isChanged ? " ✎" : ""}</span>`;
    const nextType = type === "red" ? "black" : "red";
    const content = hasPermission("scaleEdit")
      ? `<button type="button" class="scale-day-toggle" data-scale-day-toggle data-date="${dateKey}" title="Clique para trocar para escala ${scaleTypeLabel(nextType).toLowerCase()}${isChanged ? " (dia alterado manualmente)" : ""}" aria-label="${safeText(`${formatDate(dateKey)}: escala ${scaleTypeLabel(type).toLowerCase()}. Trocar para ${scaleTypeLabel(nextType).toLowerCase()}`)}">${inner}</button>`
      : inner;
    return `<th class="scale-day-header ${isMonthStart ? "scale-month-start" : ""} ${isToday ? "scale-today" : ""} ${isChanged ? "scale-day-changed" : ""} border-b border-l border-slate-200 px-2 py-2 text-center" data-scale-type="${type}" data-scale-date="${dateKey}">${content}</th>`;
  }).join("");

  const scaleQuery = normalizeText(document.getElementById("scaleFilter")?.value || "");
  const visibleMembers = [...state.scaleMembers]
    .filter((member) => !scaleQuery || normalizeText([member.number, member.rank, member.name].join(" ")).includes(scaleQuery));
  const rows = !visibleMembers.length
    ? `<tr><td colspan="${days.length + 1}" class="sticky left-0 px-3 py-6 text-left text-sm text-slate-500">Nenhum militar encontrado.</td></tr>`
    : visibleMembers
    .sort((a, b) => (a.number || "").localeCompare(b.number || "", "pt-BR", { numeric: true }) || (a.name || "").localeCompare(b.name || "", "pt-BR"))
    .map((member) => {
    const cells = days.map((date) => {
      const dateKey = toDateKey(date);
      const type = scaleTypeForDate(dateKey);
      const service = state.scaleServices[member.id]?.[dateKey];
      const counter = String(scaleCounterFor(member, dateKey));
      const isMonthStart = date === days[0] || date.getDate() === 1;
      const isToday = dateKey === todayKey;
      const content = service
        ? `<span class="block text-xs uppercase tracking-wide">Serviço</span>`
        : `<span class="block text-sm font-semibold">${counter}</span><span class="block text-[10px]">Folga</span>`;
      return `<td class="scale-cell ${isMonthStart ? "scale-month-start" : ""} ${isToday ? "scale-today" : ""} border-b border-l border-slate-200 p-1 text-center" data-scale-type="${type}" data-scale-date="${dateKey}">${hasPermission("scaleEdit") ? `<button type="button" class="scale-cell-button ${service ? "scale-service" : "text-slate-600"}" data-scale-service data-member-id="${safeText(member.id, "")}" data-date="${safeText(dateKey, "")}" aria-label="${safeText(`${service ? "Remover serviço" : "Marcar serviço"} em ${formatDate(dateKey)}`)}">${content}</button>` : `<div class="scale-cell-static ${service ? "scale-service" : "text-slate-600"}">${content}</div>`}</td>`;
    }).join("");
    return `<tr class="scale-row"><th class="scale-person-cell sticky left-0 z-10 border-b border-slate-200 px-3 py-2 text-left"><span class="block truncate font-medium text-slate-900">${safeText(member.name, "Sem nome")}</span><span class="block truncate text-xs text-slate-500">${safeText(member.number, "---")} · ${safeText(member.rank, "Sem graduação")}</span>${hasPermission("scaleEdit") ? `<button type="button" class="scale-remove-button mt-1 inline-flex items-center gap-1 text-xs" data-scale-member-remove data-member-id="${safeText(member.id, "")}"><i data-lucide="x" class="h-3 w-3" aria-hidden="true"></i>Remover</button>` : ""}</th>${cells}</tr>`;
  }).join("");
  scaleCalendarGrid.innerHTML = `<table class="border-separate border-spacing-0 text-sm"><thead><tr><th class="scale-person-cell sticky left-0 z-20 border-b border-slate-200 px-3 py-2 text-left">Mês</th>${monthHeader}</tr><tr><th class="scale-person-cell sticky left-0 z-20 border-b border-slate-200 px-3 py-2 text-left">Militar</th>${header}</tr></thead><tbody>${rows}</tbody></table>`;
  refreshIcons();
  const shouldCenterToday = lastScaleCenteredDateKey !== todayKey;
  if (shouldCenterToday) lastScaleCenteredDateKey = todayKey;
  requestAnimationFrame(() => {
    if (shouldCenterToday) {
      centerScaleToday();
    } else {
      scaleCalendarGrid.scrollLeft = previousScrollLeft;
    }
  });
}

function detachScaleCategoryListeners() {
  scaleMembersUnsubscribe?.();
  scaleServicesUnsubscribe?.();
  scaleMembersUnsubscribe = null;
  scaleServicesUnsubscribe = null;
  state.scaleMembers = [];
  state.scaleServices = {};
}

function attachScaleCategoryListeners() {
  detachScaleCategoryListeners();
  if (!activeScaleCategoryId) {
    renderScaleCalendar();
    return;
  }
  scaleMembersUnsubscribe = onValue(ref(db, `scaleMembers/${activeScaleCategoryId}`), (snapshot) => {
    state.scaleMembers = toArray(snapshot);
    renderScaleCalendar();
  });
  scaleServicesUnsubscribe = onValue(ref(db, `scaleServices/${activeScaleCategoryId}`), (snapshot) => {
    state.scaleServices = snapshot.val() || {};
    renderScaleCalendar();
  });
}

scaleCategorySelect?.addEventListener("change", () => {
  activeScaleCategoryId = scaleCategorySelect.value;
  attachScaleCategoryListeners();
});

scaleCategoryForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requirePermission("scaleEdit")) return;
  const name = scaleCategoryName.value.trim();
  if (!name) return;
  await push(ref(db, "scaleCategories"), { name, createdAt: Date.now(), createdBy: auth.currentUser.uid });
  scaleCategoryForm.reset();
});

scaleCategoryDelete?.addEventListener("click", async () => {
  if (!requirePermission("scaleEdit")) return;
  const categoryId = activeScaleCategoryId;
  const category = state.scaleCategories.find((item) => item.id === categoryId);
  if (!category) return;
  if (!await confirmPopup(`Deseja excluir a categoria "${category.name || "Sem nome"}"? Todos os militares e serviços dessa escala serão removidos.`)) return;

  scaleCategoryDelete.disabled = true;
  try {
    await update(ref(db), {
      [`scaleCategories/${categoryId}`]: null,
      [`scaleMembers/${categoryId}`]: null,
      [`scaleServices/${categoryId}`]: null
    });
    state.scaleCategories = state.scaleCategories.filter((item) => item.id !== categoryId);
    activeScaleCategoryId = "";
    detachScaleCategoryListeners();
    renderScaleCategories();
    renderScaleCalendar();
    showPopup("Categoria de escala excluída.", "success");
  } catch {
    showPopup("Não foi possível excluir a categoria de escala.", "error");
  }
});

scaleMemberForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requirePermission("scaleEdit")) return;
  if (!activeScaleCategoryId) {
    setScaleMessage("Crie ou selecione uma categoria primeiro.");
    return;
  }
  const driver = state.drivers.find((item) => item.id === scaleDriverSelect.value);
  if (!driver) {
    setScaleMessage("Selecione um condutor cadastrado.");
    return;
  }
  if (state.scaleMembers.some((member) => member.driverId === driver.id)) {
    setScaleMessage("Este condutor já está nesta categoria de escala.");
    return;
  }
  const name = (driver.name || "").trim();
  const number = (driver.number || "").trim();
  const rank = (driver.rank || driver.role || "").trim();
  if (number && !/^\d{1,3}$/.test(number)) {
    setScaleMessage("O número do condutor deve ter no máximo 3 dígitos.");
    return;
  }
  await update(ref(db, `scaleMembers/${activeScaleCategoryId}/${driver.id}`), {
    driverId: driver.id,
    name,
    number,
    rank,
    startedDate: toDateKey(new Date()),
    createdAt: Date.now(),
    createdBy: auth.currentUser.uid
  });
  scaleMemberForm.reset();
  setScaleMessage("Militar adicionado à escala.", "success");
});

async function handleScaleClick(event) {
  const dayPick = event.target.closest("[data-scale-pick-day]");
  if (dayPick) {
    scaleSelectedDateKey = dayPick.dataset.date;
    scaleCenterSelectedDay = true;
    renderScaleCalendar();
    return;
  }
  const dayToggle = event.target.closest("[data-scale-day-toggle]");
  if (dayToggle) {
    if (!requirePermission("scaleEdit")) return;
    const dateKey = dayToggle.dataset.date;
    const nextType = scaleTypeForDate(dateKey) === "red" ? "black" : "red";
    try {
      // Voltar ao padrão (fim de semana vermelho, dia útil preto) apaga a troca manual.
      await update(ref(db, "scaleDayTypes"), {
        [dateKey]: nextType === defaultScaleTypeForDate(dateKey) ? null : nextType
      });
      showPopup(`${formatDate(dateKey)} agora é escala ${scaleTypeLabel(nextType).toLowerCase()}.`, "success");
    } catch (error) {
      showPopup(`Não foi possível trocar o tipo do dia: ${error.message}`, "error");
    }
    return;
  }
  const serviceButton = event.target.closest("[data-scale-service]");
  const removeButton = event.target.closest("[data-scale-member-remove]");
  if (removeButton) {
    if (!requirePermission("scaleEdit")) return;
    const memberId = removeButton.dataset.memberId;
    if (await confirmPopup("Deseja remover este militar da escala?")) {
      await remove(ref(db, `scaleMembers/${activeScaleCategoryId}/${memberId}`));
      await remove(ref(db, `scaleServices/${activeScaleCategoryId}/${memberId}`));
    }
    return;
  }
  if (!serviceButton || !requirePermission("scaleEdit")) return;
  const memberId = serviceButton.dataset.memberId;
  const dateKey = serviceButton.dataset.date;
  const path = ref(db, `scaleServices/${activeScaleCategoryId}/${memberId}/${dateKey}`);
  if (state.scaleServices[memberId]?.[dateKey]) {
    await remove(path);
  } else {
    await update(path, { scaleType: scaleTypeForDate(dateKey), createdAt: Date.now(), createdBy: auth.currentUser.uid });
  }
}

scaleCalendarGrid?.addEventListener("click", handleScaleClick);
scaleDayView?.addEventListener("click", handleScaleClick);

document.querySelectorAll("[data-scale-view]").forEach((button) => {
  button.addEventListener("click", () => {
    scaleViewMode = button.dataset.scaleView === "table" ? "table" : "day";
    try { localStorage.setItem("pmt.scale.mobileView", scaleViewMode); } catch {}
    scaleCenterSelectedDay = true;
    lastScaleCenteredDateKey = "";
    renderScaleCalendar();
  });
});

let lastScaleLayoutIsMobile = scaleMobileQuery.matches;
function handleScaleLayoutChange() {
  if (scaleMobileQuery.matches === lastScaleLayoutIsMobile) return;
  lastScaleLayoutIsMobile = scaleMobileQuery.matches;
  scaleCenterSelectedDay = true;
  lastScaleCenteredDateKey = "";
  renderScaleCalendar();
}
scaleMobileQuery.addEventListener?.("change", handleScaleLayoutChange);
window.addEventListener("resize", handleScaleLayoutChange);

scaleCalendarGrid?.addEventListener("scroll", () => {
  const distanceToEnd = scaleCalendarGrid.scrollWidth - scaleCalendarGrid.scrollLeft - scaleCalendarGrid.clientWidth;
  if (distanceToEnd > 360 || scaleCalendarGrid.dataset.loadingMore === "true") return;
  scaleCalendarGrid.dataset.loadingMore = "true";
  scaleLoadedDays += 30;
  renderScaleCalendar();
  requestAnimationFrame(() => {
    delete scaleCalendarGrid.dataset.loadingMore;
  });
});

// ---------- Escala de manutenção de viaturas ----------
const maintenanceAssignForm = document.getElementById("maintenanceAssignForm");
const maintenanceEditor = document.getElementById("maintenanceEditor");
const maintenanceDriverSelect = document.getElementById("maintenanceDriverSelect");
const maintenanceVehicleSelect = document.getElementById("maintenanceVehicleSelect");
const maintenanceDriverVehicles = document.getElementById("maintenanceDriverVehicles");
const maintenanceGrid = document.getElementById("maintenanceGrid");
const maintenanceTitle = document.getElementById("maintenanceTitle");
const maintenanceSummary = document.getElementById("maintenanceSummary");
const maintenanceFilter = document.getElementById("maintenanceFilter");
const maintenanceStatusLabels = {
  agendada: "Agendada",
  feita: "Feita",
  pendente: "Pendente",
  atrasada: "Não feita",
  vazia: "—"
};
let maintenanceFrequency = "weekly";
let lastMaintenanceCenteredKey = "";

function maintenanceWeekStart(date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const offset = (start.getDay() + 6) % 7; // segunda-feira como início da semana
  start.setDate(start.getDate() - offset);
  return start;
}

function maintenancePeriodKey(frequency, date) {
  if (frequency === "monthly") {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }
  return toDateKey(maintenanceWeekStart(date));
}

function maintenancePeriods(frequency) {
  const today = new Date();
  if (frequency === "monthly") {
    return Array.from({ length: 16 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth() - 3 + index, 1);
      return {
        key: maintenancePeriodKey("monthly", date),
        top: date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""),
        bottom: String(date.getFullYear()),
        label: date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
      };
    });
  }
  const firstWeek = maintenanceWeekStart(today);
  firstWeek.setDate(firstWeek.getDate() - 7 * 8);
  return Array.from({ length: 30 }, (_, index) => {
    const start = new Date(firstWeek);
    start.setDate(firstWeek.getDate() + index * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const format = (date) => date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return {
      key: toDateKey(start),
      top: format(start),
      bottom: `a ${format(end)}`,
      label: `semana de ${format(start)} a ${format(end)}`
    };
  });
}

function maintenanceStatusFor(vehicleId, periodKey, assignment, currentKey) {
  const record = state.maintenanceRecords?.[maintenanceFrequency]?.[vehicleId]?.[periodKey];
  if (record?.status === "feita" || record?.status === "agendada") return record.status;
  const assignedKey = maintenancePeriodKey(maintenanceFrequency, new Date(assignment?.assignedAt || Date.now()));
  if (periodKey < assignedKey) return "vazia";
  if (periodKey === currentKey) return "pendente";
  if (periodKey < currentKey) return "atrasada";
  return "vazia";
}

function getMaintenanceVehicleIdsForDriver(driverId) {
  return Object.entries(state.maintenanceAssignments || {})
    .filter(([, assignment]) => assignment?.driverId === driverId)
    .map(([vehicleId]) => vehicleId);
}

function renderMaintenanceControls() {
  if (!maintenanceDriverSelect || !maintenanceVehicleSelect) return;
  const currentDriver = maintenanceDriverSelect.value;
  const currentVehicle = maintenanceVehicleSelect.value;
  maintenanceDriverSelect.innerHTML = '<option value="">Selecione um condutor</option>'
    + state.drivers.map((driver) => `<option value="${safeText(driver.id, "")}">${safeText(formatDriverLabel(driver))}</option>`).join("");
  if (state.drivers.some((driver) => driver.id === currentDriver)) maintenanceDriverSelect.value = currentDriver;

  const selectedDriverId = maintenanceDriverSelect.value;
  maintenanceVehicleSelect.innerHTML = '<option value="">Selecione uma viatura</option>'
    + state.vehicles.map((vehicle) => {
      const ownerId = state.maintenanceAssignments?.[vehicle.id]?.driverId;
      const owner = ownerId && ownerId !== selectedDriverId ? state.drivers.find((driver) => driver.id === ownerId) : null;
      const alreadyMine = ownerId && ownerId === selectedDriverId;
      const suffix = alreadyMine ? " (já atribuída)" : owner ? ` (com ${owner.name || "outro condutor"})` : "";
      return `<option value="${safeText(vehicle.id, "")}"${alreadyMine ? " disabled" : ""}>${safeText(formatVehicleLabel(vehicle) + suffix)}</option>`;
    }).join("");
  if (state.vehicles.some((vehicle) => vehicle.id === currentVehicle)) maintenanceVehicleSelect.value = currentVehicle;

  if (maintenanceDriverVehicles) {
    if (!selectedDriverId) {
      maintenanceDriverVehicles.innerHTML = '<span>—</span>';
    } else {
      const vehicleIds = getMaintenanceVehicleIdsForDriver(selectedDriverId);
      maintenanceDriverVehicles.innerHTML = vehicleIds.length
        ? vehicleIds.map((vehicleId) => {
          const vehicle = state.vehicles.find((item) => item.id === vehicleId);
          const removeButton = hasPermission("scaleEdit")
            ? `<button type="button" class="ml-0.5 text-slate-400 hover:text-red-600" data-maintenance-unassign="${safeText(vehicleId, "")}" aria-label="Remover viatura do condutor" title="Remover viatura do condutor">✕</button>`
            : "";
          return `<span class="chip">${safeText(vehicle ? formatVehicleLabel(vehicle) : "Viatura removida")}${removeButton}</span>`;
        }).join("")
        : '<span>Nenhuma viatura.</span>';
    }
  }
}

function centerMaintenanceCurrent() {
  if (!maintenanceGrid || !maintenanceGrid.clientWidth) return;
  const currentKey = maintenancePeriodKey(maintenanceFrequency, new Date());
  const cell = maintenanceGrid.querySelector(`.maintenance-period-header[data-period="${currentKey}"]`);
  if (!cell) return;
  maintenanceGrid.scrollLeft = Math.max(0, cell.offsetLeft - (maintenanceGrid.clientWidth - cell.offsetWidth) / 2);
  lastMaintenanceCenteredKey = `${maintenanceFrequency}:${currentKey}`;
}

function renderMaintenance() {
  if (!maintenanceGrid) return;
  renderMaintenanceControls();
  const canEdit = hasPermission("scaleEdit");
  maintenanceEditor?.classList.toggle("hidden", !canEdit);
  document.querySelectorAll("[data-maintenance-frequency]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.maintenanceFrequency === maintenanceFrequency));
  });
  if (maintenanceTitle) maintenanceTitle.textContent = maintenanceFrequency === "monthly" ? "Manutenção mensal" : "Manutenção semanal";
  if (!hasPermission("scaleView") && !canEdit) {
    maintenanceGrid.innerHTML = '<p class="py-8 text-center text-sm text-slate-500">Você não tem permissão para visualizar a escala de manutenção.</p>';
    return;
  }

  const assignments = Object.entries(state.maintenanceAssignments || {})
    .map(([vehicleId, assignment]) => ({ vehicleId, ...assignment }))
    .filter((assignment) => assignment.driverId);
  const driverIds = [...new Set(assignments.map((assignment) => assignment.driverId))];
  const periods = maintenancePeriods(maintenanceFrequency);
  const currentKey = maintenancePeriodKey(maintenanceFrequency, new Date());
  const currentPeriod = periods.find((period) => period.key === currentKey);
  const pendingNow = assignments.filter((assignment) =>
    maintenanceStatusFor(assignment.vehicleId, currentKey, assignment, currentKey) !== "feita").length;
  if (maintenanceSummary) {
    maintenanceSummary.textContent = assignments.length
      ? `${driverIds.length} condutor(es) · ${assignments.length} viatura(s) · ${pendingNow} sem manutenção feita ${maintenanceFrequency === "monthly" ? "neste mês" : "nesta semana"}${currentPeriod ? ` (${currentPeriod.label})` : ""}`
      : "";
  }
  if (!assignments.length) {
    maintenanceGrid.innerHTML = '<p class="py-8 text-center text-sm text-slate-500">Nenhuma viatura atribuída.</p>';
    return;
  }

  const previousScrollLeft = maintenanceGrid.scrollLeft;
  const header = periods.map((period) => {
    const isCurrent = period.key === currentKey;
    return `<th class="maintenance-period-header ${isCurrent ? "scale-today" : ""} border-b border-l border-slate-200 px-2 py-2 text-center" data-period="${safeText(period.key, "")}"><span class="block text-[11px] font-medium uppercase text-slate-600">${safeText(period.top)}</span><span class="block text-[11px] text-slate-500">${isCurrent ? (maintenanceFrequency === "monthly" ? "Mês atual" : "Semana atual") : safeText(period.bottom)}</span></th>`;
  }).join("");

  const sortedDrivers = driverIds
    .map((driverId) => ({ driverId, driver: state.drivers.find((driver) => driver.id === driverId) }))
    .sort((a, b) => (a.driver?.number || "").localeCompare(b.driver?.number || "", "pt-BR", { numeric: true })
      || (a.driver?.name || "").localeCompare(b.driver?.name || "", "pt-BR"));

  const maintenanceQuery = normalizeText(maintenanceFilter?.value || "");
  const rows = sortedDrivers.map(({ driverId, driver }) => {
    const driverMatches = !maintenanceQuery || normalizeText(driver ? formatDriverLabel(driver) : "").includes(maintenanceQuery);
    const driverAssignments = assignments
      .filter((assignment) => assignment.driverId === driverId)
      .map((assignment) => ({ ...assignment, vehicle: state.vehicles.find((vehicle) => vehicle.id === assignment.vehicleId) }))
      .filter((assignment) => driverMatches || normalizeText(formatVehicleLabel(assignment.vehicle)).includes(maintenanceQuery))
      .sort((a, b) => formatVehicleLabel(a.vehicle).localeCompare(formatVehicleLabel(b.vehicle), "pt-BR", { numeric: true }));
    if (!driverAssignments.length) return "";
    const driverRow = `<tr class="maintenance-driver-row"><th class="scale-person-cell sticky left-0 z-10 border-b border-slate-200 px-3 py-2 text-left"><span class="block truncate font-semibold text-slate-900">${safeText(driver ? formatDriverLabel(driver) : "Condutor removido")}</span><span class="block text-[11px] font-normal text-slate-500">${driverAssignments.length} viatura(s)</span></th><th class="border-b border-slate-200" colspan="${periods.length}"></th></tr>`;
    const vehicleRows = driverAssignments.map((assignment) => {
      const cells = periods.map((period) => {
        const status = maintenanceStatusFor(assignment.vehicleId, period.key, assignment, currentKey);
        const label = maintenanceStatusLabels[status];
        const content = `<span>${label}</span>`;
        return `<td class="scale-cell border-b border-l border-slate-200 p-1 text-center">${canEdit
          ? `<button type="button" class="maintenance-cell" data-status="${status}" data-maintenance-cell data-vehicle-id="${safeText(assignment.vehicleId, "")}" data-driver-id="${safeText(driverId, "")}" data-period="${safeText(period.key, "")}" aria-label="${safeText(`${formatVehicleLabel(assignment.vehicle)}, ${period.label}: ${label}`)}">${content}</button>`
          : `<div class="maintenance-cell" data-status="${status}">${content}</div>`}</td>`;
      }).join("");
      const removeButton = canEdit
        ? `<button type="button" class="scale-remove-button mt-1 inline-flex items-center gap-1 text-xs" data-maintenance-unassign="${safeText(assignment.vehicleId, "")}"><i data-lucide="x" class="h-3 w-3" aria-hidden="true"></i>Remover</button>`
        : "";
      return `<tr class="scale-row"><th class="scale-person-cell sticky left-0 z-10 border-b border-slate-200 px-3 py-2 pl-6 text-left"><span class="block truncate font-medium text-slate-900">${safeText(assignment.vehicle?.eb || "Viatura removida")}</span><span class="block truncate text-xs text-slate-500">${safeText(assignment.vehicle?.model, "Sem modelo")}</span>${removeButton}</th>${cells}</tr>`;
    }).join("");
    return driverRow + vehicleRows;
  }).join("");

  const body = rows || `<tr><td colspan="${periods.length + 1}" class="sticky left-0 px-3 py-6 text-left text-sm text-slate-500">Nada encontrado.</td></tr>`;
  maintenanceGrid.innerHTML = `<table class="border-separate border-spacing-0 text-sm"><thead><tr><th class="scale-person-cell sticky left-0 z-20 border-b border-slate-200 px-3 py-2 text-left">Condutor / viatura</th>${header}</tr></thead><tbody>${body}</tbody></table>`;
  refreshIcons();
  const centerKey = `${maintenanceFrequency}:${currentKey}`;
  const shouldCenter = lastMaintenanceCenteredKey !== centerKey;
  requestAnimationFrame(() => {
    if (shouldCenter) centerMaintenanceCurrent();
    else maintenanceGrid.scrollLeft = previousScrollLeft;
  });
}

maintenanceDriverSelect?.addEventListener("change", renderMaintenanceControls);
maintenanceFilter?.addEventListener("input", renderMaintenance);
document.getElementById("scaleFilter")?.addEventListener("input", renderScaleCalendar);

document.querySelectorAll("[data-maintenance-frequency]").forEach((button) => {
  button.addEventListener("click", () => {
    maintenanceFrequency = button.dataset.maintenanceFrequency === "monthly" ? "monthly" : "weekly";
    renderMaintenance();
  });
});

maintenanceAssignForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requirePermission("scaleEdit")) return;
  const driver = state.drivers.find((item) => item.id === maintenanceDriverSelect.value);
  const vehicle = state.vehicles.find((item) => item.id === maintenanceVehicleSelect.value);
  if (!driver || !vehicle) return showPopup("Selecione o condutor e a viatura.", "error");
  const currentOwnerId = state.maintenanceAssignments?.[vehicle.id]?.driverId;
  if (currentOwnerId === driver.id) return showPopup("Esta viatura já está com este condutor.", "info");
  if (currentOwnerId) {
    const owner = state.drivers.find((item) => item.id === currentOwnerId);
    if (!await confirmPopup(`A viatura ${formatVehicleLabel(vehicle)} está com ${owner?.name || "outro condutor"}. Deseja passá-la para ${driver.name || "este condutor"}?`)) return;
  }
  try {
    await update(ref(db, `maintenanceAssignments/${vehicle.id}`), {
      driverId: driver.id,
      assignedAt: Date.now(),
      assignedBy: auth.currentUser?.uid || ""
    });
    maintenanceVehicleSelect.value = "";
    showPopup(`${formatVehicleLabel(vehicle)} atribuída a ${driver.name || "condutor"}.`, "success");
  } catch (error) {
    showPopup(`Não foi possível atribuir a viatura: ${error.message}`, "error");
  }
});

async function unassignMaintenanceVehicle(vehicleId) {
  if (!requirePermission("scaleEdit")) return;
  const vehicle = state.vehicles.find((item) => item.id === vehicleId);
  if (!await confirmPopup(`Remover ${vehicle ? formatVehicleLabel(vehicle) : "esta viatura"} do condutor? O histórico de manutenção da viatura é mantido.`)) return;
  try {
    await remove(ref(db, `maintenanceAssignments/${vehicleId}`));
    showPopup("Viatura removida do condutor.", "success");
  } catch (error) {
    showPopup(`Não foi possível remover a viatura: ${error.message}`, "error");
  }
}

maintenanceDriverVehicles?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-maintenance-unassign]");
  if (button) void unassignMaintenanceVehicle(button.dataset.maintenanceUnassign);
});

maintenanceGrid?.addEventListener("click", async (event) => {
  const unassignButton = event.target.closest("[data-maintenance-unassign]");
  if (unassignButton) {
    await unassignMaintenanceVehicle(unassignButton.dataset.maintenanceUnassign);
    return;
  }
  const cell = event.target.closest("[data-maintenance-cell]");
  if (!cell || !requirePermission("scaleEdit")) return;
  const { vehicleId, driverId, period } = cell.dataset;
  const path = ref(db, `maintenanceRecords/${maintenanceFrequency}/${vehicleId}/${period}`);
  const currentStatus = state.maintenanceRecords?.[maintenanceFrequency]?.[vehicleId]?.[period]?.status;
  try {
    if (currentStatus === "feita") {
      await remove(path);
    } else {
      await update(path, {
        status: currentStatus === "agendada" ? "feita" : "agendada",
        driverId,
        updatedAt: Date.now(),
        updatedBy: auth.currentUser?.uid || ""
      });
    }
  } catch (error) {
    showPopup(`Não foi possível atualizar a manutenção: ${error.message}`, "error");
  }
});

const arranchamentoWeekTitle = document.getElementById("arranchamentoWeekTitle");
const arranchamentoSignupForm = document.getElementById("arranchamentoSignupForm");
const arranchamentoSignupName = document.getElementById("arranchamentoSignupName");
const arranchamentoDays = document.getElementById("arranchamentoDays");
const arranchamentoSignupStatus = document.getElementById("arranchamentoSignupStatus");
const arranchamentoCancelSignup = document.getElementById("arranchamentoCancelSignup");
const arranchamentoManagerPanel = document.getElementById("arranchamentoManagerPanel");
const arranchamentoCount = document.getElementById("arranchamentoCount");
const arranchamentoTableBody = document.getElementById("arranchamentoTableBody");
const arranchamentoExport = document.getElementById("arranchamentoExport");
const arranchamentoExportDate = document.getElementById("arranchamentoExportDate");
const arranchamentoDailyPdf = document.getElementById("arranchamentoDailyPdf");
const arranchamentoMeals = [
  { key: "breakfast", label: "Café da manhã" },
  { key: "lunch", label: "Almoço" },
  { key: "dinner", label: "Janta" }
];

function getArranchamentoWeekStart(date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function getArranchamentoWeekKey(date = arranchamentoWeekStart) {
  return toDateKey(date);
}

function isArranchamentoManager() {
  return hasPermission("arranchamentoManage");
}

function formatArranchamentoWeek() {
  const end = new Date(arranchamentoWeekStart);
  end.setDate(end.getDate() + 6);
  const format = (date) => date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `${format(arranchamentoWeekStart)} a ${format(end)} de ${end.getFullYear()}`;
}

function getArranchamentoScheduleFromForm() {
  const schedule = {};
  arranchamentoDays?.querySelectorAll("input[data-arranchamento-meal]:checked").forEach((input) => {
    const dateKey = input.dataset.date;
    if (!schedule[dateKey]) {
      schedule[dateKey] = Object.fromEntries(arranchamentoMeals.map((meal) => [meal.key, false]));
    }
    schedule[dateKey][input.dataset.arranchamentoMeal] = true;
  });
  return schedule;
}

function formatArranchamentoSchedule(schedule) {
  if (!schedule || !Object.keys(schedule).length) return "Refeições não especificadas";
  return Object.entries(schedule).sort(([a], [b]) => a.localeCompare(b)).map(([dateKey, meals]) => {
    const date = fromDateKey(dateKey);
    const day = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    const selected = arranchamentoMeals.filter((meal) => meals?.[meal.key] === true).map((meal) => meal.label);
    return selected.length ? `<span class="block"><strong>${safeText(day)} ${date.getDate()}</strong>: ${safeText(selected.join(", "))}</span>` : "";
  }).filter(Boolean).join("");
}

function renderArranchamento() {
  if (!arranchamentoWeekTitle) return;
  const weekKey = getArranchamentoWeekKey();
  const thisWeekKey = getArranchamentoWeekKey(getArranchamentoWeekStart(new Date()));
  const editableWeek = weekKey >= thisWeekKey;
  const manager = isArranchamentoManager();
  const mine = manager
    ? state.arranchamentoEntries.find((entry) => entry.uid === auth.currentUser?.uid)
    : state.arranchamentoMine;

  arranchamentoWeekTitle.textContent = `Semana de ${formatArranchamentoWeek()}`;
  document.getElementById("arranchamentoThisWeek").classList.toggle("hidden", weekKey === thisWeekKey);
  arranchamentoManagerPanel?.classList.toggle("hidden", !manager);

  if (arranchamentoSignupName && document.activeElement !== arranchamentoSignupName) {
    arranchamentoSignupName.value = mine?.name || currentUserProfile?.name || auth.currentUser?.email?.split("@")[0] || "";
  }
  if (arranchamentoDays) {
    arranchamentoDays.innerHTML = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(arranchamentoWeekStart);
      date.setDate(date.getDate() + index);
      const dateKey = toDateKey(date);
      const weekday = date.toLocaleDateString("pt-BR", { weekday: "long" });
      const dayName = `${weekday.charAt(0).toLocaleUpperCase("pt-BR")}${weekday.slice(1)}`;
      const selectedMeals = mine?.schedule?.[dateKey] || {};
      return `<fieldset class="rounded-lg border border-slate-200 p-3">
        <legend class="px-1 text-sm font-semibold">${safeText(dayName)} <span class="font-normal text-slate-500">${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span></legend>
        <div class="mt-1 space-y-1.5">${arranchamentoMeals.map((meal) => `<label class="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" data-arranchamento-meal="${meal.key}" data-date="${dateKey}" ${selectedMeals[meal.key] === true ? "checked" : ""} ${editableWeek ? "" : "disabled"} class="rounded border-slate-300 text-accent focus:ring-accent" />
          ${meal.label}
        </label>`).join("")}</div>
      </fieldset>`;
    }).join("");
  }
  if (arranchamentoSignupStatus) {
    arranchamentoSignupStatus.textContent = mine
      ? "Você está inscrito nesta semana."
      : editableWeek ? "Você ainda não está inscrito nesta semana." : "O período de inscrição desta semana já passou.";
    arranchamentoSignupStatus.className = `text-sm ${mine ? "text-emerald-700" : "text-slate-500"}`;
  }
  const signupButton = arranchamentoSignupForm?.querySelector("button[type=submit]");
  if (signupButton) {
    signupButton.disabled = !editableWeek;
    signupButton.textContent = mine ? "Atualizar inscrição" : "Confirmar arranchamento";
  }
  if (arranchamentoSignupName) arranchamentoSignupName.disabled = !editableWeek;
  if (arranchamentoCancelSignup) {
    arranchamentoCancelSignup.classList.toggle("hidden", !mine);
    arranchamentoCancelSignup.disabled = !editableWeek;
  }

  if (manager && arranchamentoTableBody) {
    const entries = [...state.arranchamentoEntries].sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR"));
    if (arranchamentoExportDate) {
      const previousDate = arranchamentoExportDate.value;
      const days = Array.from({ length: 7 }, (_, index) => {
        const date = new Date(arranchamentoWeekStart);
        date.setDate(date.getDate() + index);
        return { date, dateKey: toDateKey(date) };
      });
      arranchamentoExportDate.innerHTML = days.map(({ date, dateKey }) => {
        const weekday = date.toLocaleDateString("pt-BR", { weekday: "long" });
        const dayName = `${weekday.charAt(0).toLocaleUpperCase("pt-BR")}${weekday.slice(1)}`;
        const dateLabel = date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
        return `<option value="${dateKey}">${safeText(`${dayName} ${dateLabel}`)}</option>`;
      }).join("");
      const todayKey = toDateKey(new Date());
      arranchamentoExportDate.value = days.some(({ dateKey }) => dateKey === previousDate)
        ? previousDate
        : days.some(({ dateKey }) => dateKey === todayKey) ? todayKey : days[0].dateKey;
    }
    arranchamentoCount.textContent = `${entries.length} ${entries.length === 1 ? "inscrito" : "inscritos"}`;
    arranchamentoExport.disabled = entries.length === 0;
    arranchamentoDailyPdf.disabled = entries.length === 0;
    arranchamentoTableBody.innerHTML = entries.length
      ? entries.map((entry, index) => `<tr class="border-t border-slate-100">
          <td class="py-3 pr-4">${index + 1}</td>
          <td class="py-3 pr-4 font-medium">${safeText(entry.name, "Sem nome")}</td>
          <td class="py-3 pr-4">${formatArranchamentoSchedule(entry.schedule)}</td>
          <td class="py-3 pr-4">${safeText(entry.email)}</td>
          <td class="py-3 pr-4">${entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("pt-BR") : "-"}</td>
          <td class="py-3 text-right"><button type="button" class="text-sm text-red-600 hover:underline" data-arranchamento-remove="${safeText(entry.uid, "")}">Remover</button></td>
        </tr>`).join("")
      : '<tr><td colspan="6" class="py-6 text-center text-slate-500">Ninguém se inscreveu nesta semana.</td></tr>';
  }
}

function attachArranchamentoListener(user) {
  arranchamentoUnsubscribe?.();
  arranchamentoUnsubscribe = null;
  state.arranchamentoEntries = [];
  state.arranchamentoMine = null;
  renderArranchamento();

  const weekPath = `arranchamento/${getArranchamentoWeekKey()}`;
  const path = isArranchamentoManager() ? weekPath : `${weekPath}/${user.uid}`;
  arranchamentoUnsubscribe = onValue(ref(db, path), (snapshot) => {
    if (isArranchamentoManager()) {
      state.arranchamentoEntries = Object.entries(snapshot.val() || {}).map(([uid, entry]) => ({ ...entry, uid }));
      state.arranchamentoMine = state.arranchamentoEntries.find((entry) => entry.uid === user.uid) || null;
    } else {
      state.arranchamentoMine = snapshot.val() || null;
      state.arranchamentoEntries = state.arranchamentoMine ? [{ ...state.arranchamentoMine, uid: user.uid }] : [];
    }
    renderArranchamento();
  }, (error) => showPopup(`Falha ao carregar o arranchamento: ${error.message}`, "error"));
}

function changeArranchamentoWeek(offset) {
  arranchamentoWeekStart.setDate(arranchamentoWeekStart.getDate() + offset * 7);
  if (auth.currentUser && currentUserProfile?.active !== false) attachArranchamentoListener(auth.currentUser);
}

document.getElementById("arranchamentoPrevWeek")?.addEventListener("click", () => changeArranchamentoWeek(-1));
document.getElementById("arranchamentoNextWeek")?.addEventListener("click", () => changeArranchamentoWeek(1));
document.getElementById("arranchamentoThisWeek")?.addEventListener("click", () => {
  arranchamentoWeekStart = getArranchamentoWeekStart(new Date());
  if (auth.currentUser && currentUserProfile?.active !== false) attachArranchamentoListener(auth.currentUser);
});

arranchamentoSignupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const user = auth.currentUser;
  const name = arranchamentoSignupName?.value.trim();
  if (!user || !name || !currentUserProfile || currentUserProfile.active === false) return;
  if (getArranchamentoWeekKey() < getArranchamentoWeekKey(getArranchamentoWeekStart(new Date()))) return;

  const schedule = getArranchamentoScheduleFromForm();
  if (!Object.keys(schedule).length) {
    showPopup("Selecione ao menos um dia e uma refeição.", "error");
    return;
  }
  const existing = state.arranchamentoMine;
  const now = Date.now();
  try {
    await update(ref(db, `arranchamento/${getArranchamentoWeekKey()}/${user.uid}`), {
      uid: user.uid,
      name,
      email: currentUserProfile.email || user.email || "",
      schedule,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    });
    showPopup("Arranchamento confirmado.", "success");
  } catch (error) {
    showPopup(`Não foi possível confirmar o arranchamento: ${error.message}`, "error");
  }
});

arranchamentoCancelSignup?.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user || !state.arranchamentoMine || getArranchamentoWeekKey() < getArranchamentoWeekKey(getArranchamentoWeekStart(new Date()))) return;
  if (!await confirmPopup("Deseja cancelar sua inscrição nesta semana?")) return;
  try {
    await remove(ref(db, `arranchamento/${getArranchamentoWeekKey()}/${user.uid}`));
    showPopup("Inscrição cancelada.", "success");
  } catch (error) {
    showPopup(`Não foi possível cancelar a inscrição: ${error.message}`, "error");
  }
});

arranchamentoTableBody?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-arranchamento-remove]");
  const uid = button?.dataset.arranchamentoRemove;
  if (!uid || !isArranchamentoManager()) return;
  if (!await confirmPopup("Remover esta pessoa da relação semanal?")) return;
  try {
    await remove(ref(db, `arranchamento/${getArranchamentoWeekKey()}/${uid}`));
  } catch (error) {
    showPopup(`Não foi possível remover a inscrição: ${error.message}`, "error");
  }
});

arranchamentoExport?.addEventListener("click", () => {
  if (!isArranchamentoManager()) return;
  const entries = [...state.arranchamentoEntries].sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR"));
  const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csvCell = (value) => {
    const text = String(value ?? "");
    return quote(/^\s*[=+\-@]/.test(text) ? `'${text}` : text);
  };
  const rows = [["Semana", "Nº", "Nome", ...Array.from({ length: 7 }, (_, index) => {
    const day = new Date(arranchamentoWeekStart);
    day.setDate(day.getDate() + index);
    return day.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
  }), "E-mail", "Inscrito em"]];
  entries.forEach((entry, index) => rows.push([
    formatArranchamentoWeek(),
    index + 1,
    entry.name || "",
    ...Array.from({ length: 7 }, (_, dayIndex) => {
      const day = new Date(arranchamentoWeekStart);
      day.setDate(day.getDate() + dayIndex);
      const meals = entry.schedule?.[toDateKey(day)] || {};
      return arranchamentoMeals.filter((meal) => meals[meal.key] === true).map((meal) => meal.label).join(", ");
    }),
    entry.email || "",
    entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("pt-BR") : ""
  ]));
  const csv = `\ufeff${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `arranchamento-${getArranchamentoWeekKey()}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

arranchamentoDailyPdf?.addEventListener("click", () => {
  if (!isArranchamentoManager()) return;
  const dateKey = arranchamentoExportDate?.value;
  if (!dateKey) {
    showPopup("Selecione um dia para gerar o arranchamento.", "error");
    return;
  }
  const date = fromDateKey(dateKey);
  const entries = [...state.arranchamentoEntries]
    .map((entry) => ({
      ...entry,
      meals: arranchamentoMeals
        .filter((meal) => entry.schedule?.[dateKey]?.[meal.key] === true)
        .map((meal) => meal.label)
    }))
    .filter((entry) => entry.meals.length > 0)
    .sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR"));
  const dateLabel = date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
  const rows = entries.length
    ? entries.map((entry, index) => `<tr>
        <td>${index + 1}</td>
        <td>${safeText(entry.name, "Sem nome")}</td>
        <td>${safeText(entry.meals.join(", "))}</td>
      </tr>`).join("")
    : '<tr><td colspan="3" class="empty">Nenhum inscrito para este dia.</td></tr>';
  const reportWindow = window.open("", "_blank");
  if (!reportWindow) {
    showPopup("Permita a abertura de janelas pop-up para gerar o arranchamento em PDF.", "error");
    return;
  }

  reportWindow.addEventListener("load", () => reportWindow.print(), { once: true });
  reportWindow.document.write(`<!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8">
        <title>Arranchamento - ${safeText(dateLabel)}</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          * { box-sizing: border-box; }
          body { color: #172033; font: 12px Arial, sans-serif; margin: 0; }
          h1 { font-size: 20px; margin: 0 0 16px; text-transform: capitalize; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
          th { background: #eaf0f6; }
          tbody tr { break-inside: avoid; }
          .number { width: 12%; }
          .empty { color: #526071; text-align: center; }
          @media screen {
            body { margin: 24px auto; max-width: 760px; padding: 0 18px; }
          }
        </style>
      </head>
      <body>
        <h1>Arranchamento - ${safeText(dateLabel)}</h1>
        <table>
          <thead><tr><th class="number">Nº</th><th>Nome</th><th>Refeição</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>`);
  reportWindow.document.close();
});

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

function toggleSidebar(open) {
  const shouldOpen = typeof open === "boolean" ? open : sidebar.classList.contains("-translate-x-full");
  sidebar.classList.toggle("-translate-x-full", !shouldOpen);
  sidebarOverlay.classList.toggle("hidden", !shouldOpen);
}

function setActiveSection(sectionId) {
  if (!canAccessSection(sectionId)) {
    sectionId = getDefaultSectionId();
  }
  activeSectionId = sectionId;
  sectionIds.forEach((id) => {
    const section = document.getElementById(id);
    if (section) {
      section.classList.toggle("hidden", id !== sectionId);
    }
  });

  document.querySelectorAll(".nav-item, .mobile-nav-item").forEach((item) => {
    item.classList.toggle("bg-blue-50", item.dataset.target === sectionId);
    item.classList.toggle("text-accent", item.dataset.target === sectionId);
    item.classList.toggle("is-active", item.dataset.target === sectionId);
  });
  const activeNavGroup = document.querySelector(`.nav-item[data-target="${sectionId}"]`)?.closest("[data-nav-group]");
  if (activeNavGroup) setNavGroupExpanded(activeNavGroup, true);

  pageTitle.textContent = sectionTitles[sectionId] || "Dashboard";
  toggleSidebar(false);

  if (sectionId === "scale") {
    requestAnimationFrame(() => {
      centerScaleToday();
      if (scaleCenterSelectedDay) centerScaleSelectedDay();
    });
  }

  if (sectionId === "maintenance") {
    requestAnimationFrame(centerMaintenanceCurrent);
  }

  if (sectionId === "cautela") {
    requestAnimationFrame(prepareInventorySignature);
  }

  if (sectionId === "dashboard") {
    updateDashboard(true);
    animateDashboard();
  }
}

const inventoryItemsBody = document.getElementById("inventoryItemsBody");
const inventoryItemsCards = document.getElementById("inventoryItemsCards");
const inventoryExportPdf = document.getElementById("inventoryExportPdf");
const inventoryLoansBody = document.getElementById("inventoryLoansBody");
const inventoryHistoryBody = document.getElementById("inventoryHistoryBody");
const inventoryItemForm = document.getElementById("inventoryItemForm");
const inventoryEditModal = document.getElementById("inventoryEditModal");
const inventoryEditForm = document.getElementById("inventoryEditForm");
const inventoryLoanForm = document.getElementById("inventoryLoanForm");
const inventoryLoanSearch = document.getElementById("inventoryLoanSearch");
const inventorySearch = document.getElementById("inventorySearch");
const inventoryFilterControls = document.getElementById("inventoryFilterControls");
const inventoryGroups = [
  "Motor",
  "Alimentação e combustível",
  "Elétrica",
  "Filtros",
  "Lubrificantes e fluidos",
  "Freios",
  "Suspensão e direção",
  "Transmissão",
  "Pneus e rodas",
  "Carroceria e acessórios",
  "Ferramentas e equipamentos",
  "Materiais de consumo",
  "Outros"
];
const inventoryGroupAliases = new Map([
  ["alimentacao", "Alimentação e combustível"],
  ["eletrica", "Elétrica"],
  ["filtro lubrificante", "Filtros"],
  ["motor", "Motor"]
]);
const inventoryGroupRules = [
  ["Filtros", /filt/],
  ["Freios", /freio|pastilh|lona(s)? de freio|tambor de freio|\bdot\s*4\b|fluido de freio|\bdisco(s)?\b/],
  ["Pneus e rodas", /pneu|roda|camara de ar|cubos? de roda|rolamento conico|kit borracheiro|kit reparo para pneus/],
  ["Transmissão", /embreag|cambio|trambulador|cruzeta|diferencial|velocimetro|redutor.*velocidade|\bpeao\b|cabos de velocimetro/],
  ["Suspensão e direção", /suspens|amortec|bucha|cox|pitman|direcao|munhao|barras? estabilizadoras?|terminal de direcao|hidrovacuo|cross bar cushion|rolamentos? diversos/],
  ["Alimentação e combustível", /combust|diesel|alimentador|alimentacao|bomba alimentadora|purificador|separador de agua|tanque|abastecimento|bomba de combustivel/],
  ["Elétrica", /bateria|fusivel|buzina|farol|farois|lanterna|chave de seta|reguladores? de voltagem|eletric|solenoide|sensor|cinta de aterramento|carregador|auxiliar de partida/],
  ["Lubrificantes e fluidos", /oleo|lubrificante|graxa|aditivo|fluido|agente redutor/],
  ["Ferramentas e equipamentos", /ferrament|caixa.*oficina|caixa.*chave|extrator|desforcimetro|marreta|macaco|densimetro|retifica|soldagem|calibrador de pneus|multimetro/],
  ["Materiais de consumo", /tinta|esmalte|thinner|adesivo|bracadeiras? de nylon/],
  ["Carroceria e acessórios", /porta|macaneta|retrovisor|quebra-sol|cortina|limpador|palheta|trava.*cap|reservatorio de ar|fechadura|descansa-braco/],
  ["Motor", /motor|correias? dentadas?|tensionador|tensor|bombas? d.?agua|valvula|retentor|mangueira|anel|aneis|cilindro atuador|cabos do acelerador/]
];
function inferInventoryGroup(itemName) {
  const name = normalizeText(itemName);
  return inventoryGroupRules.find(([, pattern]) => pattern.test(name))?.[0] || "";
}
function getInventoryGroupLabel(group, itemName) {
  const rawGroup = String(group || "").trim();
  const key = normalizeText(rawGroup);
  const legacyGroup = inventoryGroupAliases.get(key);
  const isLegacyGroup = legacyGroup && rawGroup === rawGroup.toLocaleUpperCase("pt-BR");
  if (isLegacyGroup) return inferInventoryGroup(itemName) || legacyGroup;
  return inventoryGroups.find((option) => normalizeText(option) === key)
    || inferInventoryGroup(itemName)
    || legacyGroup
    || "Outros";
}
const inventoryFilterFields = {
  group: {label: "Grupo", value: (item) => getInventoryGroupLabel(item.group, item.name)},
  vehicle: {label: "Viatura", value: (item) => item.vehicle},
  location: {label: "Local", value: (item) => item.location || item.code}
};
const inventoryFilterFieldKeys = Object.keys(inventoryFilterFields);
const inventoryVisibleFilters = inventoryFilterFieldKeys;
const inventoryFilterValues = Object.fromEntries(inventoryFilterFieldKeys.map((key) => [key, ""]));
const inventoryItemSelect = document.getElementById("inventoryLoanItem");
const inventorySignatureCanvas = document.getElementById("inventorySignature");
let inventorySignaturePad = null;
let activeInventoryTab = "query";
const inventoryCleanupInFlight = new Set();
const inventoryLoanStock = document.getElementById("inventoryLoanStock");
const inventoryStockLabels = { "nao-blindado": "Não blindado", blindado: "Blindado" };
const inventoryLoanTypeLabels = { permanente: "Permanente", consumivel: "Consumível" };

function itemStock(item) {
  return item?.stock === "blindado" ? "blindado" : "nao-blindado";
}

function loanTypeOf(record) {
  return record?.loanType === "consumivel" ? "consumivel" : "permanente";
}

function getSavedInventoryStock() {
  try {
    return localStorage.getItem("pmt.inventory.stock") === "blindado" ? "blindado" : "nao-blindado";
  } catch {
    return "nao-blindado";
  }
}

let activeInventoryStock = getSavedInventoryStock();
if (inventoryLoanStock) inventoryLoanStock.value = activeInventoryStock;

function stockChip(stock) {
  return stock === "blindado" ? '<span class="chip" data-kind="blindado">Blindado</span>' : "";
}

function loanTypeChip(loanType) {
  return `<span class="chip" data-kind="${loanType}">${inventoryLoanTypeLabels[loanType]}</span>`;
}

function setInventoryStock(stock) {
  activeInventoryStock = stock === "blindado" ? "blindado" : "nao-blindado";
  try { localStorage.setItem("pmt.inventory.stock", activeInventoryStock); } catch {}
  Object.keys(inventoryFilterValues).forEach((key) => { inventoryFilterValues[key] = ""; });
  renderInventory();
}

document.querySelectorAll("[data-inventory-stock]").forEach((button) => {
  button.addEventListener("click", () => setInventoryStock(button.dataset.inventoryStock));
});
inventoryLoanStock?.addEventListener("change", renderInventory);

function formatInventoryItemName(name) {
  return String(name || "").toLocaleUpperCase("pt-BR");
}

async function cleanupEmptyInventoryItems() {
  if (!hasPermission("inventoryView")) return;
  for (const item of state.inventoryItems) {
    if (Number(item.totalQuantity) !== 0 || Number(item.loanedQuantity) !== 0 || inventoryCleanupInFlight.has(item.id)) continue;
    inventoryCleanupInFlight.add(item.id);
    try {
      await runTransaction(ref(db, `inventory/items/${item.id}`), (current) =>
        current?.totalQuantity === 0 && current?.loanedQuantity === 0 ? null : undefined);
    } catch (error) {
      console.warn(`Não foi possível remover o item sem saldo ${item.id}:`, error);
    } finally {
      inventoryCleanupInFlight.delete(item.id);
    }
  }
}

function setInventoryTab(tab) {
  if (tab === "register" && !hasPermission("inventoryEdit")) tab = "query";
  activeInventoryTab = tab;
  const isRegister = tab === "register";
  document.getElementById("inventoryRegisterPanel")?.classList.toggle("hidden", !isRegister);
  document.getElementById("inventoryQueryPanel")?.classList.toggle("hidden", isRegister);
  const registerTab = document.getElementById("inventoryRegisterTab");
  const queryTab = document.getElementById("inventoryQueryTab");
  registerTab?.setAttribute("aria-selected", String(isRegister));
  queryTab?.setAttribute("aria-selected", String(!isRegister));
  if (registerTab) registerTab.tabIndex = isRegister ? 0 : -1;
  if (queryTab) queryTab.tabIndex = isRegister ? -1 : 0;
  registerTab?.classList.toggle("border-accent", isRegister);
  registerTab?.classList.toggle("border-transparent", !isRegister);
  registerTab?.classList.toggle("text-accent", isRegister);
  queryTab?.classList.toggle("border-accent", !isRegister);
  queryTab?.classList.toggle("border-transparent", isRegister);
  queryTab?.classList.toggle("text-accent", !isRegister);
}

document.querySelectorAll("[data-inventory-tab]").forEach((button) => {
  button.addEventListener("click", () => setInventoryTab(button.dataset.inventoryTab));
  button.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = Array.from(document.querySelectorAll("[data-inventory-tab]"))
      .filter((tabButton) => !tabButton.classList.contains("hidden"));
    const currentIndex = tabs.indexOf(button);
    const nextIndex = event.key === "Home" ? 0
      : event.key === "End" ? tabs.length - 1
      : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    const nextButton = tabs[nextIndex];
    if (!nextButton) return;
    setInventoryTab(nextButton.dataset.inventoryTab);
    nextButton.focus();
  });
});

function prepareInventorySignature() {
  if (!inventorySignatureCanvas || !window.SignaturePad) return;
  if (inventorySignaturePad) {
    const previousData = inventorySignaturePad.toData();
    const bounds = inventorySignatureCanvas.getBoundingClientRect();
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    if (bounds.width && (inventorySignatureCanvas.width !== Math.round(bounds.width * ratio)
      || inventorySignatureCanvas.height !== Math.round(bounds.height * ratio))) {
      inventorySignatureCanvas.width = Math.round(bounds.width * ratio);
      inventorySignatureCanvas.height = Math.round(bounds.height * ratio);
      inventorySignatureCanvas.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0);
      inventorySignaturePad.clear();
      inventorySignaturePad.fromData(previousData);
    }
    return;
  }
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  const bounds = inventorySignatureCanvas.getBoundingClientRect();
  if (!bounds.width) return;
  inventorySignatureCanvas.width = Math.round(bounds.width * ratio);
  inventorySignatureCanvas.height = Math.round(bounds.height * ratio);
  const context = inventorySignatureCanvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  inventorySignaturePad = new window.SignaturePad(inventorySignatureCanvas, {
    minWidth: 0.7,
    maxWidth: 2.2,
    penColor: "#172554",
    backgroundColor: "rgb(255, 255, 255)"
  });
}

function renderInventoryFilterControls() {
  if (!inventoryFilterControls) return;
  const stockItems = state.inventoryItems.filter((item) => itemStock(item) === activeInventoryStock);
  inventoryFilterControls.innerHTML = inventoryVisibleFilters.map((key) => {
    const field = inventoryFilterFields[key];
    const values = [...new Set(stockItems.map((item) => String(field.value(item) || "").trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "pt-BR", {numeric: true, sensitivity: "base"}));
    const selected = values.some((value) => normalizeText(value) === normalizeText(inventoryFilterValues[key]))
      ? inventoryFilterValues[key]
      : "";
    inventoryFilterValues[key] = selected;
    const options = values.map((value) =>
      `<option value="${safeText(value, "")}"${value === selected ? " selected" : ""}>${safeText(value)}</option>`
    ).join("");
    return `<label class="block text-sm font-medium text-slate-600">${field.label}<select data-inventory-filter-value="${key}" class="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-normal text-slate-800"><option value="">Todos</option>${options}</select></label>`;
  }).join("");
}

function filterInventoryItems(items) {
  const query = normalizeText(inventorySearch?.value || "");
  return items.filter((item) => {
    if (itemStock(item) !== activeInventoryStock) return false;
    const matchesQuery = normalizeText([item.name, getInventoryGroupLabel(item.group, item.name), item.vehicle, item.location || item.code].join(" ")).includes(query);
    const matchesFilters = inventoryVisibleFilters.every((key) => {
      const selected = inventoryFilterValues[key];
      return !selected || normalizeText(inventoryFilterFields[key].value(item)) === normalizeText(selected);
    });
    return matchesQuery && matchesFilters;
  });
}

function renderInventory() {
  const allItems = [...state.inventoryItems].sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR"));
  const items = allItems.filter((item) => itemStock(item) === activeInventoryStock);
  const openLoans = state.inventoryLoans.filter((loan) => loan.status === "aberto" || loan.status === "processando").sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  document.querySelectorAll("[data-inventory-stock]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.inventoryStock === activeInventoryStock));
  });
  const stockSummary = document.getElementById("inventoryStockSummary");
  if (stockSummary) {
    const units = items.reduce((sum, item) => sum + Number(item.totalQuantity || 0), 0);
    stockSummary.textContent = `Estoque ${inventoryStockLabels[activeInventoryStock].toLowerCase()}: ${items.length} item(ns), ${units} unidade(s)`;
  }
  const registerStockLabel = document.getElementById("inventoryRegisterStockLabel");
  if (registerStockLabel) {
    registerStockLabel.textContent = inventoryStockLabels[activeInventoryStock];
    if (activeInventoryStock === "blindado") registerStockLabel.dataset.kind = "blindado";
    else delete registerStockLabel.dataset.kind;
  }
  renderInventoryFilterControls();
  const filteredItems = filterInventoryItems(items);
  if (inventoryExportPdf) inventoryExportPdf.disabled = !filteredItems.length;
  const hasInventoryFilters = Boolean(inventorySearch?.value)
    || inventoryVisibleFilters.some((key) => inventoryFilterValues[key]);
  const emptyMessage = hasInventoryFilters
    ? "Nenhum item encontrado."
    : `Estoque ${inventoryStockLabels[activeInventoryStock].toLowerCase()} vazio. Cadastre o primeiro item.`;
  inventoryItemsBody.innerHTML = filteredItems.length ? filteredItems.map((item) => {
    const total = Number(item.totalQuantity || 0);
    const loaned = Number(item.loanedQuantity || 0);
    const canDelete = item.loanedQuantity === 0;
    const itemName = formatInventoryItemName(item.name);
    const actions = hasPermission("inventoryEdit")
      ? `<div class="flex flex-wrap gap-2"><button type="button" class="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-accent shadow-sm transition hover:border-accent hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2" data-inventory-edit="${safeText(item.id, "")}" aria-label="Editar ${safeText(itemName, "ITEM")}">Editar</button><button type="button" class="inline-flex items-center rounded-lg border border-accent bg-accent px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-accent-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2" data-inventory-entry="${safeText(item.id, "")}" aria-label="Registrar entrada para ${safeText(itemName, "ITEM")}">＋ Entrada</button><button type="button" class="inline-flex items-center rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 shadow-sm transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" data-inventory-delete="${safeText(item.id, "")}" aria-label="Excluir ${safeText(itemName, "ITEM")}" title="${canDelete ? "Excluir item" : loaned ? "Devolva as unidades cauteladas antes de excluir" : "Saldo cautelado inválido"}"${canDelete ? "" : " disabled"}>Excluir</button></div>`
      : "—";
    const location = item.location || item.code;
    return `<tr class="border-b border-slate-100"><td class="px-2 py-3"><span class="font-medium">${safeText(itemName, "ITEM")}</span><span class="block text-xs text-slate-500">${safeText(location, "Local não informado")}</span></td><td class="px-2 py-3">${total}</td><td class="px-2 py-3">${actions}</td></tr>`;
  }).join("") : `<tr><td colspan="3" class="px-2 py-6 text-center text-slate-500">${emptyMessage}</td></tr>`;
  inventoryItemsCards.innerHTML = filteredItems.length ? filteredItems.map((item) => {
    const total = Number(item.totalQuantity || 0);
    const loaned = Number(item.loanedQuantity || 0);
    const canDelete = item.loanedQuantity === 0;
    const itemName = formatInventoryItemName(item.name);
    const location = item.location || item.code;
    const actions = hasPermission("inventoryEdit")
      ? `<div class="flex items-center gap-2">
          <button type="button" class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-accent shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" data-inventory-edit="${safeText(item.id, "")}" aria-label="Editar ${safeText(itemName, "ITEM")}" title="Editar item"><i data-lucide="pencil" class="h-4 w-4" aria-hidden="true"></i></button>
          <button type="button" class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-accent bg-accent text-white shadow-sm hover:bg-accent-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" data-inventory-entry="${safeText(item.id, "")}" aria-label="Registrar entrada para ${safeText(itemName, "ITEM")}" title="Registrar entrada"><i data-lucide="plus" class="h-4 w-4" aria-hidden="true"></i></button>
          <button type="button" class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50" data-inventory-delete="${safeText(item.id, "")}" aria-label="Excluir ${safeText(itemName, "ITEM")}" title="${canDelete ? "Excluir item" : loaned ? "Devolva as unidades cauteladas antes de excluir" : "Saldo cautelado inválido"}"${canDelete ? "" : " disabled"}><i data-lucide="trash-2" class="h-4 w-4" aria-hidden="true"></i></button>
        </div>`
      : "";
    return `<article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <h4 class="truncate text-sm font-semibold text-slate-900">${safeText(itemName, "ITEM")}</h4>
          <p class="mt-1 truncate text-sm text-slate-500">${safeText(location, "Local não informado")}</p>
        </div>
        <div class="shrink-0 text-right">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Total</p>
          <p class="mt-0.5 text-xl font-semibold leading-6 text-accent">${total}</p>
        </div>
      </div>
      ${actions ? `<div class="mt-3 flex justify-end border-t border-slate-100 pt-3">${actions}</div>` : ""}
    </article>`;
  }).join("") : `<p class="rounded-xl border border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">${emptyMessage}</p>`;
  refreshIcons();

  const loanStock = inventoryLoanStock?.value === "blindado" ? "blindado" : "nao-blindado";
  const availableItems = allItems.filter((item) => itemStock(item) === loanStock && Number(item.totalQuantity || 0) > Number(item.loanedQuantity || 0));
  const loanQuery = normalizeText(inventoryLoanSearch?.value || "");
  const searchableLoanItems = availableItems.filter((item) => normalizeText([
    item.name, item.vehicle, getInventoryGroupLabel(item.group, item.name), item.location || item.code
  ].join(" ")).includes(loanQuery));
  const selectedItemId = inventoryItemSelect.value;
  inventoryItemSelect.innerHTML = searchableLoanItems.length
    ? searchableLoanItems.map((item) => `<option value="${safeText(item.id, "")}">${safeText(formatInventoryItemName(item.name), "ITEM")} · ${Number(item.totalQuantity || 0) - Number(item.loanedQuantity || 0)} disponível(is)</option>`).join("")
    : `<option value="">${availableItems.length ? "Nenhum item corresponde à busca" : "Nenhum item disponível"}</option>`;
  if (searchableLoanItems.some((item) => item.id === selectedItemId)) inventoryItemSelect.value = selectedItemId;
  inventoryItemSelect.disabled = !searchableLoanItems.length;
  const loanSubmit = inventoryLoanForm?.querySelector('button[type="submit"]');
  if (loanSubmit) loanSubmit.disabled = !searchableLoanItems.length;
  inventoryLoansBody.innerHTML = openLoans.length ? openLoans.map((loan) => {
    const signature = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(loan.signatureData || "")
      ? `<img class="inventory-signature-image" src="${loan.signatureData}" alt="Assinatura de ${safeText(loan.person, "responsável")}" />`
      : "Assinatura indisponível";
    return `<tr class="border-b border-slate-100"><td class="px-2 py-3"><span class="font-medium">${safeText(formatInventoryItemName(loan.itemName), "ITEM")}</span> ${stockChip(loan.stock)}<span class="block text-xs text-slate-500">${safeText(loan.person, "Responsável")}</span><span class="block text-xs text-slate-500">${safeText(loan.purpose, "")}</span></td><td class="px-2 py-3">${Number(loan.quantity || 0)}</td><td class="px-2 py-3">${safeText(new Date(loan.createdAt || Date.now()).toLocaleString("pt-BR"))}</td><td class="px-2 py-3">${signature}</td><td class="px-2 py-3">${loan.status === "aberto" && hasPermission("cautelaReturn") ? `<button type="button" class="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-accent hover:bg-slate-50" data-inventory-return="${safeText(loan.id, "")}">Registrar descautela</button>` : loan.status === "processando" ? "Processando" : "—"}</td></tr>`;
  }).join("") : `<tr><td colspan="5" class="px-2 py-6 text-center text-slate-500">Nenhuma cautela em aberto.</td></tr>`;
  const movements = state.inventoryMovements.filter((movement) => movement.type === "cautela")
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 100);
  const formatDateTimeCell = (timestamp) => {
    const date = new Date(timestamp);
    return `<span class="block">${safeText(date.toLocaleDateString("pt-BR"))}</span><span class="block text-xs text-slate-500">${safeText(date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))}</span>`;
  };
  inventoryHistoryBody.innerHTML = movements.length ? movements.map((movement) => {
    const relatedLoan = state.inventoryLoans.find((loan) => loan.id === movement.loanId);
    const loanSignature = movement.signatureData || relatedLoan?.signatureData || "";
    const signature = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(loanSignature)
      ? `<img class="inventory-signature-image" src="${loanSignature}" alt="Assinatura de ${safeText(movement.person, "responsável")}" />`
      : "—";
    const loanType = loanTypeOf(relatedLoan || movement);
    const stock = relatedLoan?.stock || movement.stock;
    let returnCell;
    if (loanType === "consumivel") {
      returnCell = '<span class="text-xs text-slate-500">Consumido, sem devolução</span>';
    } else if (relatedLoan?.returnedAt) {
      returnCell = formatDateTimeCell(relatedLoan.returnedAt);
    } else if (relatedLoan?.status === "processando") {
      returnCell = '<span class="text-xs text-slate-500">Processando</span>';
    } else {
      returnCell = '<span class="status-pill">Em aberto</span>';
    }
    return `<tr class="border-b border-slate-100"><td class="px-2 py-3"><span class="font-medium">${safeText(formatInventoryItemName(movement.itemName), "ITEM")}</span> ${stockChip(stock)}${movement.person ? `<span class="block text-xs text-slate-500">${safeText(movement.person)}</span>` : ""}</td><td class="px-2 py-3">${loanTypeChip(loanType)}</td><td class="px-2 py-3">${Number(movement.quantity || 0)}</td><td class="px-2 py-3">${formatDateTimeCell(movement.createdAt || Date.now())}</td><td class="px-2 py-3">${returnCell}</td><td class="px-2 py-3">${signature}</td></tr>`;
  }).join("") : `<tr><td colspan="6" class="px-2 py-6 text-center text-slate-500">Nenhuma cautela registrada.</td></tr>`;
  applyPermissionUi();
}

inventoryExportPdf?.addEventListener("click", () => {
  if (!requirePermission("inventoryView")) return;
  const items = filterInventoryItems(state.inventoryItems)
    .sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR"));
  if (!items.length) return showPopup("Nenhum item corresponde aos filtros atuais para exportar.", "info");

  const itemCells = (item) => {
    const identification = [
      item.vehicle && `Viatura ${item.vehicle}`,
      `Quantidade de entrada ${Number(item.totalQuantity || 0)}`
    ].filter(Boolean).join(" · ");
    const classification = [
      `Grupo ${getInventoryGroupLabel(item.group, item.name)}`,
      (item.location || item.code) && `Local ${item.location || item.code}`
    ].filter(Boolean).join(" · ");
    return `<td><strong>${safeText(formatInventoryItemName(item.name), "ITEM")}</strong><span class="secondary">${safeText(identification)}</span></td>
      <td>${safeText(classification)}</td>`;
  };
  const rows = [];
  for (let index = 0; index < items.length; index += 2) {
    const firstItem = itemCells(items[index]);
    const secondItem = items[index + 1] ? itemCells(items[index + 1]) : "<td></td><td></td>";
    rows.push(`<tr>${firstItem}${secondItem}</tr>`);
  }
  const reportWindow = window.open("", "_blank");
  if (!reportWindow) return showPopup("Permita a abertura de janelas pop-up para exportar o estoque em PDF.", "error");

  reportWindow.addEventListener("load", () => reportWindow.print(), {once: true});
  reportWindow.document.write(`<!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8">
        <title>Relatório de estoque</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          * { box-sizing: border-box; }
          body { color: #172033; font: 10px Arial, sans-serif; margin: 0; }
          h1 { font-size: 19px; margin: 0 0 5px; }
          table { border-collapse: collapse; table-layout: fixed; width: 100%; }
          th, td { border: 1px solid #cbd5e1; overflow-wrap: anywhere; padding: 6px; text-align: left; vertical-align: top; }
          th { background: #eaf0f6; font-size: 9px; }
          tbody tr { break-inside: avoid; }
          .secondary { color: #526071; display: block; font-size: 9px; margin-top: 3px; }
          .print-hint { color: #526071; font-size: 9px; margin-top: 10px; }
          @media screen {
            body { margin: 24px auto; max-width: 1200px; padding: 0 18px; }
          }
        </style>
      </head>
      <body>
        <h1>Relatório de estoque</h1>
        <table>
          <thead><tr><th style="width: 28%">Item / identificação</th><th style="width: 22%">Grupo / local</th><th style="width: 28%">Item / identificação</th><th style="width: 22%">Grupo / local</th></tr></thead>
          <tbody>${rows.join("")}</tbody>
        </table>
        <p class="print-hint">Na janela de impressão, escolha “Salvar como PDF” como destino.</p>
      </body>
    </html>`);
  reportWindow.document.close();
});

document.getElementById("clearInventorySignature")?.addEventListener("click", () => inventorySignaturePad?.clear());
inventorySearch?.addEventListener("input", renderInventory);
inventoryLoanSearch?.addEventListener("input", renderInventory);
inventoryFilterControls?.addEventListener("change", (event) => {
  const select = event.target.closest("[data-inventory-filter-value]");
  if (!select) return;
  inventoryFilterValues[select.dataset.inventoryFilterValue] = select.value;
  renderInventory();
  document.querySelector(`[data-inventory-filter-value="${select.dataset.inventoryFilterValue}"]`)?.focus();
});
window.addEventListener("resize", prepareInventorySignature);

inventoryItemForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requirePermission("inventoryEdit")) return;
  const name = formatInventoryItemName(document.getElementById("inventoryItemName").value.trim());
  const location = document.getElementById("inventoryItemLocation").value.trim();
  const quantity = Number(document.getElementById("inventoryItemQuantity").value);
  const fields = {
    vehicle: document.getElementById("inventoryItemVehicle").value.trim(),
    group: document.getElementById("inventoryItemGroup").value.trim()
  };
  if (!name || !fields.group || !Number.isInteger(quantity) || quantity < 1) return showPopup("Informe o item, selecione um grupo e indique uma quantidade inteira maior que zero.", "error");
  const match = state.inventoryItems.find((item) => item.id === inventoryItemForm.dataset.editId);
  const itemRef = match ? ref(db, `inventory/items/${match.id}`) : push(ref(db, "inventory/items"));
  try {
    const result = await runTransaction(itemRef, (current) => {
      if (match && !current) return;
      const now = Date.now();
      const updatedItem = {
        ...(current || {}),
        name,
        location: location || current?.location || current?.code || "",
        ...fields,
        stock: match ? itemStock(current) : activeInventoryStock,
        totalQuantity: Number(current?.totalQuantity || 0) + quantity,
        loanedQuantity: Number(current?.loanedQuantity || 0),
        createdAt: current?.createdAt || now,
        updatedAt: now
      };
      delete updatedItem.code;
      delete updatedItem.ficha;
      delete updatedItem.originalCode;
      delete updatedItem.parallelCode;
      delete updatedItem.simatEx;
      delete updatedItem.unitPrice;
      delete updatedItem.notes;
      return updatedItem;
    });
    if (!result.committed) return showPopup("O item foi alterado. Atualize a tela e tente novamente.", "error");
    inventoryItemForm.reset();
    delete inventoryItemForm.dataset.editId;
    document.getElementById("inventoryItemQuantity").value = "1";
    showPopup("Entrada de estoque registrada.", "success");
  } catch (error) {
    showPopup(`Não foi possível salvar a entrada: ${error.message}`, "error");
  }
});

document.getElementById("inventoryQueryPanel")?.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-inventory-delete]");
  if (deleteButton) {
    if (!requirePermission("inventoryEdit")) return;
    const item = state.inventoryItems.find((entry) => entry.id === deleteButton.dataset.inventoryDelete);
    if (!item) return showPopup("O item não está mais disponível. Atualize a tela e tente novamente.", "error");
    if (item.loanedQuantity !== 0) {
      return showPopup(Number(item.loanedQuantity || 0) > 0
        ? "Devolva as unidades cauteladas antes de excluir este item."
        : "Não foi possível confirmar o saldo cautelado. Atualize os dados do item antes de excluí-lo.", "error");
    }
    if (!await confirmPopup(`Deseja excluir permanentemente "${formatInventoryItemName(item.name)}"? O saldo atual de ${Number(item.totalQuantity || 0)} unidade(s) será removido. O histórico de movimentações será mantido.`)) return;
    try {
      const result = await runTransaction(ref(db, `inventory/items/${item.id}`), (current) =>
        current?.loanedQuantity === 0 ? null : undefined);
      if (!result.committed) {
        return showPopup("Não foi possível excluir: o item pode ter cautelas em aberto ou ter sido alterado. Atualize a tela e tente novamente.", "error");
      }
      showPopup("Item excluído do estoque.", "success");
    } catch (error) {
      showPopup(`Não foi possível excluir o item: ${error.message}`, "error");
    }
    return;
  }

  const editButton = event.target.closest("[data-inventory-edit]");
  if (editButton) {
    if (!requirePermission("inventoryEdit")) return;
    const item = state.inventoryItems.find((entry) => entry.id === editButton.dataset.inventoryEdit);
    if (!item || !inventoryEditModal || !inventoryEditForm) return;
    const fields = {
      name: formatInventoryItemName(item.name),
      vehicle: item.vehicle || "",
      group: getInventoryGroupLabel(item.group, item.name),
      location: item.location || item.code || "",
      stock: itemStock(item)
    };
    Object.entries(fields).forEach(([name, value]) => {
      inventoryEditForm.querySelector(`[name="${name}"]`).value = value;
    });
    const totalQuantityInput = inventoryEditForm.querySelector('[name="totalQuantity"]');
    totalQuantityInput.value = String(Number(item.totalQuantity || 0));
    totalQuantityInput.min = String(Math.max(1, Number(item.loanedQuantity || 0)));
    document.getElementById("inventoryEditBalanceSummary").textContent =
      `${Number(item.loanedQuantity || 0)} cautelado(s) · ${Math.max(0, Number(item.totalQuantity || 0) - Number(item.loanedQuantity || 0))} disponível(is)`;
    inventoryEditForm.dataset.itemId = item.id;
    inventoryEditModal.showModal();
    inventoryEditForm.querySelector('[name="name"]').focus();
    return;
  }

  const button = event.target.closest("[data-inventory-entry]");
  if (!button || !requirePermission("inventoryEdit")) return;
  const item = state.inventoryItems.find((entry) => entry.id === button.dataset.inventoryEntry);
  if (!item) return;
  document.getElementById("inventoryItemName").value = formatInventoryItemName(item.name);
  document.getElementById("inventoryItemLocation").value = item.location || item.code || "";
  document.getElementById("inventoryItemVehicle").value = item.vehicle || "";
  document.getElementById("inventoryItemGroup").value = getInventoryGroupLabel(item.group, item.name);
  inventoryItemForm.dataset.editId = item.id;
  setInventoryTab("register");
  document.getElementById("inventoryItemQuantity").focus();
  document.getElementById("inventoryItemEditor").scrollIntoView({ behavior: "smooth", block: "center" });
});

inventoryEditModal?.querySelectorAll("[data-inventory-edit-close]").forEach((button) => {
  button.addEventListener("click", () => inventoryEditModal.close());
});
inventoryEditModal?.addEventListener("click", (event) => {
  if (event.target === inventoryEditModal) inventoryEditModal.close();
});
inventoryEditModal?.addEventListener("close", () => {
  delete inventoryEditForm.dataset.itemId;
});

inventoryEditForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requirePermission("inventoryEdit")) return;
  const itemId = inventoryEditForm.dataset.itemId;
  const item = state.inventoryItems.find((entry) => entry.id === itemId);
  if (!item) return showPopup("O item não está mais disponível. Atualize a tela e tente novamente.", "error");
  const name = formatInventoryItemName(inventoryEditForm.querySelector('[name="name"]').value.trim());
  const totalQuantity = Number(inventoryEditForm.querySelector('[name="totalQuantity"]').value);
  const fields = {
    vehicle: inventoryEditForm.querySelector('[name="vehicle"]').value.trim(),
    group: inventoryEditForm.querySelector('[name="group"]').value,
    location: inventoryEditForm.querySelector('[name="location"]').value.trim(),
    stock: inventoryEditForm.querySelector('[name="stock"]').value === "blindado" ? "blindado" : "nao-blindado"
  };
  if (!name || !fields.group || !Number.isInteger(totalQuantity) || totalQuantity < Math.max(1, Number(item.loanedQuantity || 0))) {
    return showPopup("Informe o nome do item, selecione um grupo e um saldo total inteiro que não seja menor que a quantidade cautelada.", "error");
  }
  try {
    const result = await runTransaction(ref(db, `inventory/items/${itemId}`), (current) => {
      if (!current || totalQuantity < Number(current.loanedQuantity || 0)) return;
      const updatedItem = {
        ...current,
        ...fields,
        name,
        totalQuantity,
        loanedQuantity: Number(current.loanedQuantity || 0),
        updatedAt: Date.now()
      };
      delete updatedItem.code;
      delete updatedItem.ficha;
      delete updatedItem.originalCode;
      delete updatedItem.parallelCode;
      delete updatedItem.simatEx;
      delete updatedItem.unitPrice;
      delete updatedItem.notes;
      return updatedItem;
    });
    if (!result.committed) return showPopup("A quantidade cautelada foi alterada. Atualize o item e tente novamente.", "error");
    inventoryEditModal.close();
    delete inventoryEditForm.dataset.itemId;
    showPopup("Item atualizado com sucesso.", "success");
  } catch (error) {
    showPopup(`Não foi possível atualizar o item: ${error.message}`, "error");
  }
});

inventoryLoanForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requirePermission("cautelaCreate")) return;
  if (!window.SignaturePad || !inventorySignaturePad) return showPopup("O campo de assinatura não carregou. Atualize a página e tente novamente.", "error");
  if (inventorySignaturePad.isEmpty()) return showPopup("A assinatura de quem recebe é obrigatória.", "error");
  const itemId = inventoryItemSelect.value;
  const person = document.getElementById("inventoryLoanPerson").value.trim();
  const purpose = document.getElementById("inventoryLoanPurpose").value.trim();
  const quantity = Number(document.getElementById("inventoryLoanQuantity").value);
  const item = state.inventoryItems.find((entry) => entry.id === itemId);
  if (!item || !person || !Number.isInteger(quantity) || quantity < 1) return showPopup("Confira o item, responsável e quantidade.", "error");
  const loanType = inventoryLoanForm.querySelector('[name="inventoryLoanType"]:checked')?.value === "consumivel" ? "consumivel" : "permanente";
  const isConsumable = loanType === "consumivel";
  const stock = itemStock(item);
  const signatureData = inventorySignaturePad.toDataURL("image/png");
  const itemRef = ref(db, `inventory/items/${itemId}`);
  try {
    // Permanente: fica cautelado até a descautela. Consumível: sai do saldo total e não volta.
    const result = await runTransaction(itemRef, (current) => {
      if (!current) return;
      const total = Number(current.totalQuantity || 0);
      const loaned = Number(current.loanedQuantity || 0);
      if (total - loaned < quantity) return;
      return isConsumable
        ? { ...current, totalQuantity: total - quantity, loanedQuantity: loaned, updatedAt: Date.now() }
        : { ...current, loanedQuantity: loaned + quantity, updatedAt: Date.now() };
    });
    if (!result.committed) return showPopup("Não há quantidade disponível suficiente para essa cautela.", "error");
    const now = Date.now();
    const loanRecord = {
      itemId,
      itemName: result.snapshot.val()?.name || item.name,
      person,
      purpose,
      quantity,
      loanType,
      stock,
      signatureData,
      signedBy: auth.currentUser?.email || "",
      status: isConsumable ? "consumido" : "aberto",
      createdAt: now,
      createdBy: auth.currentUser?.uid || ""
    };
    const loanRef = push(ref(db, "inventory/loans"));
    const movementRef = push(ref(db, "inventory/movements"));
    try {
      await update(ref(db), {
        [`inventory/loans/${loanRef.key}`]: loanRecord,
        [`inventory/movements/${movementRef.key}`]: {
          type: "cautela",
          loanId: loanRef.key,
          itemId,
          itemName: loanRecord.itemName,
          person,
          quantity,
          loanType,
          stock,
          createdAt: now,
          createdBy: auth.currentUser?.uid || ""
        }
      });
    } catch (error) {
      await runTransaction(itemRef, (current) => {
        if (isConsumable) {
          return current
            ? { ...current, totalQuantity: Number(current.totalQuantity || 0) + quantity, updatedAt: Date.now() }
            : { ...result.snapshot.val(), totalQuantity: quantity, loanedQuantity: 0, updatedAt: Date.now() };
        }
        return current
          ? { ...current, loanedQuantity: Math.max(0, Number(current.loanedQuantity || 0) - quantity), updatedAt: Date.now() }
          : current;
      });
      throw error;
    }
    inventoryLoanForm.reset();
    if (inventoryLoanStock) inventoryLoanStock.value = stock;
    document.getElementById("inventoryLoanQuantity").value = "1";
    inventorySignaturePad.clear();
    renderInventory();
    showPopup(isConsumable ? "Cautela de consumível registrada; o saldo foi baixado." : "Cautela assinada e registrada.", "success");
  } catch (error) {
    showPopup(`Não foi possível registrar a cautela: ${error.message}`, "error");
  }
});

inventoryLoansBody?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-inventory-return]");
  if (!button || !requirePermission("cautelaReturn")) return;
  const loan = state.inventoryLoans.find((entry) => entry.id === button.dataset.inventoryReturn && entry.status === "aberto");
  if (!loan) return;
  if (!await confirmPopup(`Registrar a descautela de ${loan.quantity} unidade(s) de ${formatInventoryItemName(loan.itemName)}?`)) return;
  const itemRef = ref(db, `inventory/items/${loan.itemId}`);
  const loanRef = ref(db, `inventory/loans/${loan.id}`);
  let claimCommitted = false;
  let quantityReturned = false;
  try {
    const claim = await runTransaction(loanRef, (current) => current?.status === "aberto"
      ? { ...current, status: "processando" }
      : undefined);
    if (!claim.committed) return showPopup("Esta descautela já está sendo processada.", "info");
    claimCommitted = true;
    const result = await runTransaction(itemRef, (current) => {
      if (!current || Number(current.loanedQuantity || 0) < Number(loan.quantity || 0)) return;
      return { ...current, loanedQuantity: Number(current.loanedQuantity || 0) - Number(loan.quantity || 0), updatedAt: Date.now() };
    });
    if (!result.committed) {
      await update(loanRef, { status: "aberto" });
      claimCommitted = false;
      return showPopup("Não foi possível atualizar o saldo do item.", "error");
    }
    quantityReturned = true;
    await update(loanRef, { status: "devolvido", returnedAt: Date.now() });
    claimCommitted = false;
    showPopup("Descautela registrada; saldo atualizado.", "success");
  } catch (error) {
    if (claimCommitted) {
      try {
        if (quantityReturned) {
          await runTransaction(itemRef, (current) => current
            ? { ...current, loanedQuantity: Number(current.loanedQuantity || 0) + Number(loan.quantity || 0), updatedAt: Date.now() }
            : current);
        }
        await update(loanRef, { status: "aberto" });
      } catch {
        // O administrador pode recuperar uma cautela interrompida no banco de dados.
      }
    }
    showPopup(`Não foi possível registrar a descautela: ${error.message}`, "error");
  }
});

function toArray(snapshot) {
  const data = snapshot.val() || {};
  return Object.keys(data).map((id) => ({ id, ...data[id] }));
}

function formatVehicleLabel(vehicle) {
  if (!vehicle) return "Não definido";
  const model = vehicle.model ? ` - ${vehicle.model}` : "";
  return `${vehicle.eb || "Sem EB"}${model}`;
}

function formatDriverLabel(driver) {
  if (!driver) return "Não definido";
  const number = driver.number ? `${driver.number} - ` : "";
  const role = (driver.rank || driver.role) ? `${driver.rank || driver.role} - ` : "";
  const name = driver.name || "Sem nome";
  return `${number}${role}${name}`.trim();
}

function normalizeText(value) {
  return (value || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const closedWorkOrderStatuses = new Set(["Concluída", "Cancelada"]);

function isWorkOrderOpen(order) {
  const status = (order?.status || "Aberta").trim();
  return !closedWorkOrderStatuses.has(status);
}

function isDriverOnMission(driverId) {
  return state.workOrders.some((order) => order.driverId === driverId && isWorkOrderOpen(order))
    || state.missions.some((mission) => mission.driverId === driverId && isMissionInProgress(mission));
}

function isVehicleAvailableForScheduling(vehicleId, proposedDepartureDate, proposedDepartureTime) {
  const openOrders = state.workOrders.filter((order) => order.vehicleId === vehicleId && isWorkOrderOpen(order));

  if (!openOrders.length) return { available: true };

  const proposedDateTime = toTimestamp(proposedDepartureDate, proposedDepartureTime);
  const conflicts = [];

  openOrders.forEach((order) => {
    const expectedReturnDateTime = toTimestamp(order.expectedArrivalDate, order.expectedArrivalTime);
    const departureDateTime = toTimestamp(order.departureDate, order.departureTime);

    if (!expectedReturnDateTime) {
      conflicts.push({
        order,
        reason: `Operação aberta em ${formatDateTime(order.departureDate, order.departureTime)} sem horário previsto de retorno`
      });
    } else if (proposedDateTime < expectedReturnDateTime) {
      conflicts.push({
        order,
        reason: `Veículo deve retornar às ${formatDateTime(order.expectedArrivalDate, order.expectedArrivalTime)}`
      });
    }
  });

  return { available: conflicts.length === 0, conflicts };
}

function getDriverStatusLabel(driver) {
  if (!driver) return "-";
  return isDriverOnMission(driver.id) ? "Em missão" : driver.status || "Ocioso";
}

function formatDateTime(dateValue, timeValue) {
  if (!dateValue && !timeValue) return "-";
  if (dateValue && timeValue) return `${dateValue} ${timeValue}`;
  return dateValue || timeValue;
}

function getMissionPriorityLabel(priority) {
  return priority || "Média";
}

function getMissionPriorityClass(priority) {
  if (priority === "Alta") return "bg-rose-50 text-rose-700";
  if (priority === "Baixa") return "bg-emerald-50 text-emerald-700";
  return "bg-amber-50 text-amber-700";
}

function getMissionPeriodLabel(mission) {
  const startLabel = formatDateTime(formatDate(mission?.date), mission?.time);
  const endLabel = formatDate(mission?.endDate);
  if (startLabel === "-" && endLabel === "-") return "-";
  if (endLabel === "-") return `Início: ${startLabel}`;
  if (startLabel === "-") return `Fim: ${endLabel}`;
  return `${startLabel} até ${endLabel}`;
}

function formatDate(dateValue) {
  if (!dateValue) return "-";
  const [year, month, day] = dateValue.split("-");
  if (!year || !month || !day) return dateValue;
  return `${day}/${month}/${year}`;
}

function getCurrentDateTime() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return { date: `${year}-${month}-${day}`, time: `${hours}:${minutes}` };
}

function formatTimestamp(timestamp) {
  if (!timestamp) return "-";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("pt-BR");
}

function toTimestamp(dateValue, timeValue) {
  if (dateValue) {
    const iso = timeValue ? `${dateValue}T${timeValue}` : `${dateValue}T00:00`;
    const parsed = Date.parse(iso);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return null;
}

function getWorkOrderTimestamp(order) {
  return order?.createdAt
    || toTimestamp(order?.departureDate, order?.departureTime)
    || order?.updatedAt
    || 0;
}

function getMissionOperationTimestamp(mission) {
  return toTimestamp(mission?.date, mission?.time)
    || mission?.updatedAt
    || mission?.createdAt
    || 0;
}

function renderTimeline(container, events, emptyMessage) {
  if (!container) return;
  if (!events.length) {
    container.innerHTML = `<p class="text-slate-500">${safeText(emptyMessage)}</p>`;
    return;
  }
  container.innerHTML = events
    .map(
      (event) => `<div class="flex gap-3">
        <i data-lucide="history" class="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true"></i>
        <div>
          <p class="font-medium">${safeText(event.title)}</p>
          <p class="text-xs text-slate-500">${safeText(event.meta)}</p>
        </div>
      </div>`
    )
    .join("");
  refreshIcons();
}

function closeMissionCalendarModal() {
  if (!missionCalendarModal) return;
  missionCalendarModal.classList.add("hidden");
  missionCalendarModal.setAttribute("aria-hidden", "true");
}

function openMissionCalendarModal(dateKey) {
  if (!missionCalendarModal || !missionCalendarModalTitle || !missionCalendarModalSummary || !missionCalendarModalList) {
    return;
  }

  const missions = state.missions
    .filter((mission) => mission.date === dateKey)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const workOrders = state.workOrders
    .filter((order) => order.departureDate === dateKey)
    .sort((a, b) => (a.departureTime || "").localeCompare(b.departureTime || ""));
  const completed = missions.filter((mission) => normalizeMissionStatus(mission.status) === "Concluída").length;
  const inProgress = missions.length - completed;
  const totalItems = missions.length + workOrders.length;

  missionCalendarModalTitle.textContent = `Agenda de ${formatDate(dateKey)}`;
  missionCalendarModalSummary.textContent = totalItems
    ? `${missions.length} missão(ões) • ${inProgress} em andamento • ${completed} concluída(s) • ${workOrders.length} operação(ões).`
    : "Nenhuma missão ou operação cadastrada para este dia.";

  if (!totalItems) {
    missionCalendarModalList.innerHTML = '<p class="text-sm text-slate-500">Não há missões ou operações registradas para esta data.</p>';
  } else {
    const items = [
      ...missions.map((mission) => ({ type: "mission", mission })),
      ...workOrders.map((order) => ({ type: "workOrder", order }))
    ].sort((a, b) => {
      const aTime = a.type === "mission" ? a.mission.time : a.order.departureTime;
      const bTime = b.type === "mission" ? b.mission.time : b.order.departureTime;
      return (aTime || "99:99").localeCompare(bTime || "99:99");
    });
    missionCalendarModalList.innerHTML = items
      .map((item) => {
        if (item.type === "mission") {
          const { mission } = item;
          const status = normalizeMissionStatus(mission.status);
          const statusClass = getMissionStatusClass(status);
          const timeLabel = safeText(mission.time, "Sem hora");
          const locationLabel = safeText(mission.location, "Sem local");
          const priorityLabel = safeText(getMissionPriorityLabel(mission.priority));
          const endLabel = mission.endDate ? ` • Fim: ${safeText(formatDate(mission.endDate))}` : "";
          const notesLabel = mission.notes ? `<p class="text-sm text-slate-500 mt-1">${safeText(mission.notes)}</p>` : "";
          return `<div class="rounded-xl border border-slate-200 p-4 bg-slate-50">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="font-semibold text-slate-900">${safeText(mission.title, "Missão")}</p>
                <p class="text-sm text-slate-600 mt-1">${timeLabel} • ${locationLabel}${endLabel}</p>
                <p class="text-xs text-slate-500 mt-1">Prioridade: ${priorityLabel}</p>
              </div>
              <span class="text-xs px-2 py-1 rounded-full ${statusClass}">${safeText(status)}</span>
            </div>
            ${notesLabel}
          </div>`;
        }
        const { order } = item;
        const vehicle = state.vehicles.find((v) => v.id === order.vehicleId);
        const driver = state.drivers.find((d) => d.id === order.driverId);
        const timeLabel = order.departureTime || "Sem hora";
        const meta = [formatVehicleLabel(vehicle), formatDriverLabel(driver)].filter(Boolean).join(" • ");
        return `<div class="rounded-xl border border-slate-200 p-4 bg-slate-50">
          <div class="flex items-start justify-between gap-3">
            <div>
            <p class="font-semibold text-slate-900">${safeText(order.destination, "Operação")}</p>
            <p class="text-sm text-slate-600 mt-1">${safeText(timeLabel)}${meta ? ` • ${safeText(meta)}` : ""}</p>
            </div>
            <span class="text-xs px-2 py-1 rounded-full bg-sky-50 text-sky-700">${safeText(order.status, "Aberta")}</span>
          </div>
        </div>`;
      })
      .join("");
  }

  missionCalendarModal.classList.remove("hidden");
  missionCalendarModal.setAttribute("aria-hidden", "false");
}

function setFormMode(form, isEditing) {
  const submit = form.querySelector("[data-submit]");
  const cancel = form.querySelector("[data-cancel]");
  if (submit) {
    submit.textContent = isEditing ? submit.dataset.editText : submit.dataset.defaultText;
  }
  if (cancel) {
    cancel.classList.toggle("hidden", !isEditing);
  }
  if (!isEditing) {
    delete form.dataset.editId;
    form.reset();
  }
}

function updateVehicleSelects() {
  const selects = document.querySelectorAll("[data-vehicle-select]");
  selects.forEach((select) => {
    const current = select.value;
    select.innerHTML = '<option value="">Selecione um veículo</option>';
    state.vehicles.forEach((vehicle) => {
      const option = document.createElement("option");
      option.value = vehicle.id;
      option.textContent = formatVehicleLabel(vehicle);
      select.appendChild(option);
    });
    if (current) {
      select.value = current;
    }
  });
}

function updateDriverSelects() {
  const selects = document.querySelectorAll("[data-driver-select]");
  selects.forEach((select) => {
    const current = select.value;
    select.innerHTML = '<option value="">Selecione um condutor</option>';
    state.drivers.forEach((driver) => {
      const option = document.createElement("option");
      option.value = driver.id;
      option.textContent = formatDriverLabel(driver);
      select.appendChild(option);
    });
    if (current) {
      select.value = current;
    }
  });
}

function renderEmptyRow(tbody, colspan, message) {
  tbody.innerHTML = `<tr><td colspan="${colspan}" class="py-6 text-center text-slate-500">${safeText(message)}</td></tr>`;
}

function getMissionStatusClass(status) {
  status = normalizeMissionStatus(status);
  if (status === "Concluída") return "bg-emerald-50 text-emerald-700";
  return "bg-sky-50 text-sky-700";
}

function normalizeMissionStatus(status) {
  return status === "Concluída" ? "Concluída" : "Em andamento";
}

function isMissionInProgress(mission) {
  return normalizeMissionStatus(mission.status) === "Em andamento";
}

function renderVehiclesTable() {
  const tbody = document.getElementById("vehiclesTableBody");
  if (!tbody) return;
  if (!state.vehicles.length) {
    renderEmptyRow(tbody, 4, "Nenhum veículo cadastrado.");
    return;
  }
  tbody.innerHTML = state.vehicles
    .map(
      (vehicle) => `<tr class="border-t border-slate-100">
        <td class="py-3 pr-4">${safeText(vehicle.eb)}</td>
        <td class="py-3 pr-4">${safeText(vehicle.model)}</td>
        <td class="py-3 pr-4">${safeText(vehicle.status)}</td>
        <td class="py-3" data-action-cell>
          <button class="text-accent mr-3" title="Editar veículo" data-action="edit" data-id="${safeText(vehicle.id, "")}">Editar</button>
          <button class="text-red-600" title="Excluir veículo" data-action="delete" data-id="${safeText(vehicle.id, "")}">Excluir</button>
        </td>
      </tr>`
    )
    .join("");
}

function renderDriversTable() {
  const tbody = document.getElementById("driversTableBody");
  if (!tbody) return;
  if (!state.drivers.length) {
    renderEmptyRow(tbody, 5, "Nenhum condutor cadastrado.");
    return;
  }
  tbody.innerHTML = state.drivers
    .map(
      (driver) => `<tr class="border-t border-slate-100">
        <td class="py-3 pr-4">${safeText(formatDriverLabel(driver))}</td>
        <td class="py-3 pr-4">${safeText(driver.number)}</td>
        <td class="py-3 pr-4">${safeText(driver.phone)}</td>
        <td class="py-3 pr-4">${safeText(getDriverStatusLabel(driver))}</td>
        <td class="py-3" data-action-cell>
          <button class="text-accent mr-3" title="Editar condutor" data-action="edit" data-id="${safeText(driver.id, "")}">Editar</button>
          <button class="text-red-600" title="Excluir condutor" data-action="delete" data-id="${safeText(driver.id, "")}">Excluir</button>
        </td>
      </tr>`
    )
    .join("");
}

function updatePeculioCounts() {
  const morning = peculioAttendanceList?.querySelectorAll('[data-peculio-present="morning"]:checked').length || 0;
  const afternoon = peculioAttendanceList?.querySelectorAll('[data-peculio-present="afternoon"]:checked').length || 0;
  if (peculioMorningCount) peculioMorningCount.textContent = String(morning);
  if (peculioAfternoonCount) peculioAfternoonCount.textContent = String(afternoon);
}

function renderPeculioAttendance() {
  if (!peculioAttendanceList) return;
  const canEditAttendance = hasPermission("edit");
  if (peculioSaveButton) peculioSaveButton.classList.toggle("hidden", !canEditAttendance);
  peculioAttendanceList.innerHTML = peculioMilitaryRoster
    .map((military) => {
      const attendance = state.peculioAttendance[military.id] || {};
      const shiftCell = (shift) => {
        const shiftAttendance = attendance[shift] || {};
        const present = shiftAttendance.present === true;
        return `<td class="px-1 py-3 text-center sm:px-4">
          <label class="inline-flex min-h-10 items-center justify-center gap-2 font-medium text-slate-700 sm:justify-start">
            <input type="checkbox" data-peculio-present="${shift}" aria-label="Marcar ${safeText(military.name)} presente pela ${shift === "morning" ? "manhã" : "tarde"}" class="h-5 w-5 shrink-0 rounded border-slate-300 text-accent focus:ring-accent" ${present ? "checked" : ""}${canEditAttendance ? "" : " disabled"} />
            <span class="sr-only sm:not-sr-only">Presente</span>
          </label>
        </td>`;
      };
      const destinationCell = (shift, shiftLabel) => {
        const shiftAttendance = attendance[shift] || {};
        const inputId = `peculio-destination-${military.id}-${shift}`;
        return `<div data-peculio-destination-container="${shift}" class="min-w-0">
          <label for="${inputId}" class="mb-1 block text-xs font-medium text-slate-500">Destino (${shiftLabel})</label>
          <input id="${inputId}" data-peculio-destination="${shift}" type="text" maxlength="160" value="${safeText(shiftAttendance.destination, "")}" placeholder="Escreva o destino" class="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"${canEditAttendance ? "" : " disabled"} />
        </div>`;
      };
      return `<tr data-peculio-id="${military.id}" class="odd:bg-white even:bg-slate-50/60">
        <td class="break-words px-1.5 py-3 font-medium text-slate-700 sm:px-4">${safeText(military.rank)}</td>
        <td class="break-words px-1.5 py-3 font-semibold text-slate-900 sm:px-4">${safeText(military.name)}</td>
        ${shiftCell("morning")}
        ${shiftCell("afternoon")}
      </tr>
      <tr data-peculio-destination-row class="bg-slate-50">
        <td colspan="4" class="px-3 py-3 sm:px-4">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            ${destinationCell("morning", "manhã")}
            ${destinationCell("afternoon", "tarde")}
          </div>
        </td>
      </tr>`;
    })
    .join("");
  updatePeculioCounts();
}

peculioDateInput?.addEventListener("change", attachPeculioAttendanceListener);
peculioAttendanceList?.addEventListener("change", (event) => {
  if (!event.target.matches("[data-peculio-present]")) return;
  updatePeculioCounts();
});

peculioAttendanceForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requirePermission("edit")) return;
  const date = peculioDateInput?.value;
  if (!date) {
    showPopup("Selecione uma data para salvar a presença.", "error");
    return;
  }
  const records = {};
  peculioAttendanceList?.querySelectorAll("[data-peculio-id]").forEach((row) => {
    const id = row.dataset.peculioId;
    records[id] = {};
    ["morning", "afternoon"].forEach((shift) => {
      const present = row.querySelector(`[data-peculio-present="${shift}"]`).checked;
      const destination = row.nextElementSibling.querySelector(`[data-peculio-destination="${shift}"]`).value.trim();
      records[id][shift] = { present, destination };
    });
  });
  try {
    await set(ref(db, `peculioAttendance/${date}`), { records, updatedAt: Date.now() });
    showPopup("Presença salva com sucesso.", "success");
  } catch (error) {
    showPopup(`Falha ao salvar a presença: ${error.message}`, "error");
  }
});


function renderMissionsTable() {
  const tbody = document.getElementById("missionsTableBody");
  if (!tbody) return;
  if (!state.missions.length) {
    renderEmptyRow(tbody, 7, "Nenhuma missão cadastrada.");
    return;
  }
  const statusFilter = missionStatusFilter?.value || "all";
  const filteredMissions = [...state.missions].filter((mission) => {
    if (statusFilter === "all") return true;
    return normalizeMissionStatus(mission.status) === statusFilter;
  });
  if (!filteredMissions.length) {
    renderEmptyRow(tbody, 7, "Nenhuma missão encontrada para este status.");
    return;
  }
  tbody.innerHTML = filteredMissions
    .sort((a, b) => (toTimestamp(a.date, a.time) || 0) - (toTimestamp(b.date, b.time) || 0))
    .map((mission) => {
      const status = normalizeMissionStatus(mission.status);
      const priority = getMissionPriorityLabel(mission.priority);
      const toggleLabel = status === "Concluída" ? "Reabrir" : "Concluir";
      const statusClass = getMissionStatusClass(status);
      return `<tr class="border-t border-slate-100">
        <td class="py-3 pr-4">
          <p class="font-medium">${safeText(mission.title)}</p>
          <p class="text-xs text-slate-500">${safeText(mission.location, "")}${mission.location && mission.notes ? " • " : ""}${safeText(mission.notes, "")}</p>
        </td>
        <td class="py-3 pr-4">
          <span class="text-xs px-2 py-1 rounded-full ${getMissionPriorityClass(priority)}">${safeText(priority)}</span>
        </td>
        <td class="py-3 pr-4">${safeText(mission.location)}</td>
        <td class="py-3 pr-4">${safeText(formatDateTime(formatDate(mission.date), mission.time))}</td>
        <td class="py-3 pr-4">${safeText(formatDate(mission.endDate))}</td>
        <td class="py-3 pr-4">
          <span class="text-xs px-2 py-1 rounded-full ${statusClass}">${safeText(status)}</span>
        </td>
        <td class="py-3 whitespace-nowrap" data-action-cell>
          <button class="text-accent mr-3" title="${toggleLabel} missão" data-action="toggle" data-id="${safeText(mission.id, "")}">${safeText(toggleLabel)}</button>
          <button class="text-accent mr-3" title="Editar missão" data-action="edit" data-id="${safeText(mission.id, "")}">Editar</button>
          <button class="text-red-600" title="Excluir missão" data-action="delete" data-id="${safeText(mission.id, "")}">Excluir</button>
        </td>
      </tr>`;
    })
    .join("");
}

function renderOngoingMissionsPanel() {
  const container = document.getElementById("ongoingMissionsPanel");
  if (!container) return;
  const ongoingMissions = state.missions
    .filter(isMissionInProgress)
    .sort((a, b) => (toTimestamp(a.date, a.time) || 0) - (toTimestamp(b.date, b.time) || 0));
  if (!ongoingMissions.length) {
    container.innerHTML = '<p class="text-slate-500">Nenhuma operação em andamento.</p>';
    return;
  }
  const vehicleOptions = ['<option value="">Selecione um veículo</option>']
    .concat(state.vehicles.map((vehicle) => `<option value="${safeText(vehicle.id, "")}">${safeText(formatVehicleLabel(vehicle))}</option>`))
    .join("");
  const driverOptions = ['<option value="">Selecione um condutor</option>']
    .concat(state.drivers.map((driver) => `<option value="${safeText(driver.id, "")}">${safeText(formatDriverLabel(driver))}</option>`))
    .join("");
  container.innerHTML = ongoingMissions
    .map((mission) => {
      const vehicle = state.vehicles.find((item) => item.id === mission.vehicleId);
      const driver = state.drivers.find((item) => item.id === mission.driverId);
      const dateLabel = formatDateTime(formatDate(mission.date), mission.time);
      const locationLabel = safeText(mission.location, "Sem local");
      const notesLabel = mission.notes ? `<p class="text-xs text-slate-500 mt-1">${safeText(mission.notes)}</p>` : "";
      return `<div class="rounded-md border border-slate-100 p-4 bg-white">
        <div class="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div>
            <p class="font-medium text-slate-900">${safeText(mission.title, "Operação")}</p>
            <p class="text-xs text-slate-500">${safeText(dateLabel)} • ${locationLabel}</p>
            ${notesLabel}
          </div>
          <span class="text-xs px-2 py-1 rounded-full ${getMissionStatusClass("Em andamento")}">Em andamento</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          <div>
            <label class="text-xs text-slate-500">Veículo</label>
            <select data-mission-vehicle data-id="${safeText(mission.id, "")}" class="w-full mt-1 rounded-md border border-slate-200 px-3 py-2 text-sm">
              ${vehicleOptions}
            </select>
            <p class="text-[11px] text-slate-400 mt-1">${safeText(vehicle ? formatVehicleLabel(vehicle) : "Nenhum veículo vinculado")}</p>
          </div>
          <div>
            <label class="text-xs text-slate-500">Condutor</label>
            <select data-mission-driver data-id="${safeText(mission.id, "")}" class="w-full mt-1 rounded-md border border-slate-200 px-3 py-2 text-sm">
              ${driverOptions}
            </select>
            <p class="text-[11px] text-slate-400 mt-1">${safeText(driver ? formatDriverLabel(driver) : "Nenhum condutor vinculado")}</p>
          </div>
        </div>
        <div class="flex flex-wrap justify-end gap-2 mt-4">
           <button type="button" title="Marcar operação como concluída" data-action="complete-mission-operation" data-id="${safeText(mission.id, "")}" class="px-3 py-2 rounded-md border border-slate-200 text-slate-600 text-xs hover:text-accent hover:border-accent transition">Concluir missão</button>
           <button type="button" title="Salvar veículo e condutor da operação" data-action="save-mission-operation" data-id="${safeText(mission.id, "")}" class="px-3 py-2 rounded-md bg-accent text-white text-xs shadow-sm shadow-blue-500/20 hover:bg-accent-dark transition">Salvar equipe</button>
        </div>
      </div>`;
    })
    .join("");
  ongoingMissions.forEach((mission) => {
    const vehicleSelect = container.querySelector(`[data-mission-vehicle][data-id="${mission.id}"]`);
    const driverSelect = container.querySelector(`[data-mission-driver][data-id="${mission.id}"]`);
    if (vehicleSelect) vehicleSelect.value = mission.vehicleId || "";
    if (driverSelect) driverSelect.value = mission.driverId || "";
  });
}

function renderWorkOrdersTable() {
  const tbody = document.getElementById("workOrdersTableBody");
  if (!tbody) return;
  if (!state.workOrders.length) {
    renderEmptyRow(tbody, 7, "Nenhuma operação cadastrada.");
    return;
  }
  tbody.innerHTML = state.workOrders
    .map((item) => {
      const vehicle = state.vehicles.find((v) => v.id === item.vehicleId);
      const driver = state.drivers.find((d) => d.id === item.driverId);
      const departureDateTime = formatDateTime(item.departureDate, item.departureTime);
      const arrivalDateTime = formatDateTime(item.arrivalDate, item.arrivalTime);
      const canClose = (item.status || "Aberta") === "Aberta";
      return `<tr class="border-t border-slate-100">
         <td class="py-3 pr-4">${safeText(formatVehicleLabel(vehicle))}</td>
         <td class="py-3 pr-4">${safeText(formatDriverLabel(driver))}</td>
         <td class="py-3 pr-4">${safeText(item.destination)}</td>
         <td class="py-3 pr-4">${safeText(departureDateTime)}</td>
         <td class="py-3 pr-4">${safeText(arrivalDateTime)}</td>
         <td class="py-3 pr-4">${safeText(item.status)}</td>
        <td class="py-3 whitespace-nowrap" data-action-cell>
           ${canClose ? `<button class="text-accent mr-3" title="Fechar operação" data-action="close" data-id="${safeText(item.id, "")}">Fechar</button>` : ""}
           <button class="text-red-600" title="Excluir operação" data-action="delete" data-id="${safeText(item.id, "")}">Excluir</button>
        </td>
      </tr>`;
    })
    .join("");
}

function buildVehicleTimeline(vehicleId) {
  const events = [];
  const vehicle = state.vehicles.find((item) => item.id === vehicleId);
  if (vehicle?.createdAt) {
    events.push({
      sortKey: vehicle.createdAt,
      title: "Veículo cadastrado",
      meta: `${formatVehicleLabel(vehicle)} • ${formatTimestamp(vehicle.createdAt)}`
    });
  }
  if (vehicle?.updatedAt) {
    events.push({
      sortKey: vehicle.updatedAt,
      title: "Veículo atualizado",
      meta: `${formatVehicleLabel(vehicle)} • ${formatTimestamp(vehicle.updatedAt)}`
    });
  }


  state.workOrders
    .filter((item) => item.vehicleId === vehicleId)
    .forEach((item) => {
      const driver = state.drivers.find((entry) => entry.id === item.driverId);
      const departureLabel = formatDateTime(item.departureDate, item.departureTime);
      const timestamp = toTimestamp(item.departureDate, item.departureTime) || item.createdAt || item.updatedAt || 0;
      events.push({
        sortKey: timestamp,
        title: "Operação aberta",
        meta: `${departureLabel} • ${item.destination || "-"} • ${formatDriverLabel(driver)} • ${item.status || "Aberta"}`
      });

      if (item.status === "Concluída" && (item.arrivalDate || item.arrivalTime)) {
        const arrivalLabel = formatDateTime(item.arrivalDate, item.arrivalTime);
        const arrivalTimestamp =
          toTimestamp(item.arrivalDate, item.arrivalTime) || item.updatedAt || timestamp;
        events.push({
          sortKey: arrivalTimestamp,
          title: "Operação concluída",
          meta: `${arrivalLabel} • ${item.destination || "-"} • ${formatDriverLabel(driver)}`
        });
      }
    });

  return events.sort((a, b) => (b.sortKey || 0) - (a.sortKey || 0));
}

function getOrderReferenceTimestamp(order) {
  return order.createdAt || toTimestamp(order.departureDate, order.departureTime) || 0;
}

function renderVehicleHistory() {
  const vehicleId = vehicleHistorySelect?.value;
  if (!vehicleId) {
    renderTimeline(vehicleHistoryList, [], "Selecione um veículo para visualizar o histórico.");
    return;
  }
  const events = buildVehicleTimeline(vehicleId);
  renderTimeline(vehicleHistoryList, events, "Sem eventos registrados para este veículo.");
}

function getCurrentMonthInfo() {
  const year = missionCalendarDate.getFullYear();
  const month = missionCalendarDate.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthName = missionCalendarDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return { year, month, monthKey, monthName };
}

function changeMissionCalendarMonth(offset) {
  missionCalendarDate = new Date(
    missionCalendarDate.getFullYear(),
    missionCalendarDate.getMonth() + offset,
    1
  );
  renderMissionCalendar();
}

function resetMissionCalendarMonth() {
  missionCalendarDate = new Date();
  missionCalendarDate.setDate(1);
  renderMissionCalendar();
}

function changeMissionWeeklyWeek(offset) {
  missionWeeklyDate = new Date(missionWeeklyDate.getTime() + offset * 7 * 24 * 60 * 60 * 1000);
  renderMissionWeekly();
}

function resetMissionWeeklyWeek() {
  missionWeeklyDate = new Date();
  missionWeeklyDate.setDate(missionWeeklyDate.getDate() - missionWeeklyDate.getDay());
  renderMissionWeekly();
}

function getTodayKey() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function buildCompactCalendarCell({
  dateKey,
  dayLabel,
  pendingCount,
  completedCount,
  operationCount,
  missions = [],
  workOrders = [],
  isToday
}) {
  const dayNumber = isToday
    ? `<span class="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 px-1.5 text-xs font-semibold leading-none text-white">${dayLabel}</span>`
    : `<span class="text-sm font-semibold text-slate-700 leading-none">${dayLabel}</span>`;
  const indicators = [];
  if (pendingCount > 0) {
    indicators.push('<i data-lucide="clock-3" class="h-3 w-3 text-amber-500" aria-hidden="true"></i>');
  }
  if (completedCount > 0) {
    indicators.push('<i data-lucide="check-check" class="h-3 w-3 text-emerald-600" aria-hidden="true"></i>');
  }
  if (operationCount > 0) {
    indicators.push('<i data-lucide="route" class="h-3 w-3 text-sky-600" aria-hidden="true"></i>');
  }
  const indicatorRow = indicators.length
    ? `<div class="flex items-center gap-1 md:hidden">${indicators.join("")}</div>`
    : '<div class="h-2"></div>';
  const missionPreview = missions.slice(0, 2);
  const workOrderPreview = workOrders.slice(0, 2);
  const detailLines = [
    ...missionPreview.map((mission) => {
      const status = normalizeMissionStatus(mission.status);
      const icon = status === "Concluída" ? "check-check" : "clock-3";
      const iconClass = status === "Concluída" ? "text-emerald-600" : "text-amber-500";
      return `<div class="flex items-center gap-1 text-[11px] text-slate-600">
        <i data-lucide="${icon}" class="h-3 w-3 ${iconClass}" aria-hidden="true"></i>
        <span class="truncate">${safeText(mission.title, "Missão")}${mission.priority ? ` • ${safeText(mission.priority)}` : ""}</span>
      </div>`;
    }),
    ...workOrderPreview.map((order) => `<div class="flex items-center gap-1 text-[11px] text-slate-600">
      <i data-lucide="route" class="h-3 w-3 text-sky-600" aria-hidden="true"></i>
      <span class="truncate">${safeText(order.destination, "Operação")}</span>
    </div>`)
  ];
  if (missions.length > missionPreview.length) {
    detailLines.push(`<div class="text-[10px] text-slate-400">+${missions.length - missionPreview.length} missão(ões)</div>`);
  }
  if (workOrders.length > workOrderPreview.length) {
    detailLines.push(`<div class="text-[10px] text-slate-400">+${workOrders.length - workOrderPreview.length} operação(ões)</div>`);
  }
  const detailBlock = detailLines.length
    ? `<div class="hidden lg:flex flex-col gap-1 mt-2">${detailLines.join("")}</div>`
    : "";
  return `<button type="button" data-calendar-date="${safeText(dateKey, "")}" aria-label="${safeText(`Abrir agenda de ${formatDate(dateKey)}`)}" class="group aspect-square lg:aspect-auto lg:min-h-[6rem] rounded-lg border border-slate-200 bg-white p-2 text-left flex flex-col transition hover:border-accent hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-accent">
    ${dayNumber}
    ${detailBlock}
    <div class="mt-auto">${indicatorRow}</div>
  </button>`;
}

function renderMissionWeekly() {
  const weeklyContainer = document.getElementById("missionWeekly");
  const weeklyTitle = document.getElementById("missionWeeklyTitle");
  const weeklySummary = document.getElementById("missionWeeklySummary");
  if (!weeklyContainer) return;

  const startOfWeek = new Date(missionWeeklyDate);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(endOfWeek.getDate() + 6);

  const weekKey = startOfWeek.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const endKey = endOfWeek.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

  const missionsByDate = new Map();
  state.missions.forEach((mission) => {
    const list = missionsByDate.get(mission.date) || [];
    list.push(mission);
    missionsByDate.set(mission.date, list);
  });
  const workOrdersByDate = new Map();
  state.workOrders.forEach((order) => {
    if (!order.departureDate) return;
    const list = workOrdersByDate.get(order.departureDate) || [];
    list.push(order);
    workOrdersByDate.set(order.departureDate, list);
  });

  let totalMissions = 0;
  let completedMissions = 0;
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(startOfWeek);
    day.setDate(day.getDate() + i);
    const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const dayMissions = missionsByDate.get(dateKey) || [];
    totalMissions += dayMissions.length;
    completedMissions += dayMissions.filter((m) => normalizeMissionStatus(m.status) === "Concluída").length;
  }

  if (weeklyTitle) {
    weeklyTitle.textContent = `Miss\u00f5es da semana (${weekKey} - ${endKey})`;
  }
  if (weeklySummary) {
    weeklySummary.textContent = totalMissions
      ? `${totalMissions} missão(ões) • ${totalMissions - completedMissions} em andamento • ${completedMissions} concluída(s).`
      : "Nenhuma miss\u00e3o cadastrada para esta semana.";
  }

  const todayKey = getTodayKey();
  const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "S\u00e1b"];
  const cells = weekDays.map(
    (day) => `<div class="text-[10px] font-semibold text-center text-slate-400 uppercase tracking-wide">${day}</div>`
  );

  for (let i = 0; i < 7; i += 1) {
    const day = new Date(startOfWeek);
    day.setDate(day.getDate() + i);
    const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const missions = (missionsByDate.get(dateKey) || [])
      .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    const workOrders = (workOrdersByDate.get(dateKey) || [])
      .sort((a, b) => (a.departureTime || "").localeCompare(b.departureTime || ""));
    const completedCount = missions.filter((mission) => normalizeMissionStatus(mission.status) === "Concluída").length;
    const pendingCount = missions.length - completedCount;
    const dayLabel = String(day.getDate()).padStart(2, "0");
    cells.push(buildCompactCalendarCell({
      dateKey,
      dayLabel,
      pendingCount,
      completedCount,
      operationCount: workOrders.length,
      missions,
      workOrders,
      isToday: dateKey === todayKey
    }));
  }

  weeklyContainer.innerHTML = cells.join("");
  refreshIcons();
}

function renderMissionCalendar() {
  const calendar = document.getElementById("missionCalendar");
  const title = document.getElementById("missionCalendarTitle");
  const summary = document.getElementById("missionCalendarSummary");
  if (!calendar) return;

  const { year, month, monthKey, monthName } = getCurrentMonthInfo();
  const monthMissions = state.missions.filter((mission) => (mission.date || "").startsWith(monthKey));
  const completed = monthMissions.filter((mission) => normalizeMissionStatus(mission.status) === "Concluída").length;
  const inProgress = monthMissions.length - completed;
  const missionsByDate = new Map();
  const monthWorkOrders = state.workOrders.filter((order) => (order.departureDate || "").startsWith(monthKey));
  const workOrdersByDate = new Map();

  monthMissions.forEach((mission) => {
    const list = missionsByDate.get(mission.date) || [];
    list.push(mission);
    missionsByDate.set(mission.date, list);
  });
  monthWorkOrders.forEach((order) => {
    if (!order.departureDate) return;
    const list = workOrdersByDate.get(order.departureDate) || [];
    list.push(order);
    workOrdersByDate.set(order.departureDate, list);
  });


  if (title) {
    title.textContent = `Missões de ${monthName}`;
  }
  if (summary) {
    summary.textContent = `${monthMissions.length} no mês • ${inProgress} em andamento • ${completed} concluída(s).`;
  }

  const todayKey = getTodayKey();
  const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = weekDays.map(
    (day) => `<div class="text-[10px] font-semibold text-center text-slate-400 uppercase tracking-wide">${day}</div>`
  );

  for (let i = 0; i < firstDay; i += 1) {
    cells.push('<div class="aspect-square lg:aspect-auto lg:min-h-[6rem] rounded-lg border border-slate-100 bg-slate-50"></div>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
    const missions = (missionsByDate.get(dateKey) || [])
      .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    const workOrders = (workOrdersByDate.get(dateKey) || [])
      .sort((a, b) => (a.departureTime || "").localeCompare(b.departureTime || ""));
    const completedCount = missions.filter((mission) => normalizeMissionStatus(mission.status) === "Concluída").length;
    const pendingCount = missions.length - completedCount;
    const dayLabel = String(day).padStart(2, "0");
    cells.push(buildCompactCalendarCell({
      dateKey,
      dayLabel,
      pendingCount,
      completedCount,
      operationCount: workOrders.length,
      missions,
      workOrders,
      isToday: dateKey === todayKey
    }));
  }

  calendar.innerHTML = cells.join("");
  refreshIcons();
}

function updateDashboard(animate = false) {
  const ongoingMissions = state.missions.filter(isMissionInProgress);
  const setCountText = (id, value) => {
    const element = document.getElementById(id);
    if (!element) return;
    if (animate && typeof anime !== "undefined") {
      animateCounter(id, value);
      return;
    }
    element.textContent = String(value);
  };

  setCountText("countVehicles", state.vehicles.length);
  setCountText("countDrivers", state.drivers.length);
  setCountText("countMissions", state.missions.length);
  setCountText("countWorkOrders", ongoingMissions.length);
  const totalVehicles = state.vehicles.length;
  const availableVehicles = state.vehicles.filter((vehicle) => vehicle.status === "Disponível").length;
  const availableRestricted = state.vehicles.filter((vehicle) => vehicle.status === "Disponível (restrição)").length;
  const unavailableVehicles = state.vehicles.filter((vehicle) => vehicle.status === "Indisponível").length;
  const operationalVehicles = availableVehicles + availableRestricted;
  const availabilityPercent = totalVehicles
    ? Math.round((operationalVehicles / totalVehicles) * 100)
    : 0;

  const fleetAvailabilityPercent = document.getElementById("fleetAvailabilityPercent");
  const fleetAvailabilityBar = document.getElementById("fleetAvailabilityBar");
  const fleetAvailable = document.getElementById("fleetAvailable");
  const fleetInService = document.getElementById("fleetInService");
  const fleetInactive = document.getElementById("fleetInactive");

  if (fleetAvailabilityPercent) {
    fleetAvailabilityPercent.textContent = `${availabilityPercent}%`;
  }
  if (fleetAvailabilityBar) {
    fleetAvailabilityBar.style.width = `${availabilityPercent}%`;
  }
  if (fleetAvailable) {
    fleetAvailable.textContent = String(availableVehicles);
  }
  if (fleetInService) {
    fleetInService.textContent = String(availableRestricted);
  }
  if (fleetInactive) {
    fleetInactive.textContent = String(unavailableVehicles);
  }

  const latestWorkOrders = document.getElementById("latestWorkOrders");
  if (latestWorkOrders) {
    const sortedMissions = [...ongoingMissions].sort((a, b) => getMissionOperationTimestamp(b) - getMissionOperationTimestamp(a));

    if (!sortedMissions.length) {
      latestWorkOrders.innerHTML = '<p class="text-slate-500">Sem operações em andamento.</p>';
    } else {
      latestWorkOrders.innerHTML = sortedMissions.slice(0, 5).map((mission) => {
        const vehicle = state.vehicles.find((v) => v.id === mission.vehicleId);
        const driver = state.drivers.find((d) => d.id === mission.driverId);
        const operationDateTime = formatDateTime(formatDate(mission.date), mission.time);
        return `<div class="flex flex-col gap-3 border border-slate-100 rounded-md p-3 md:flex-row md:items-center md:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p class="font-medium text-slate-900">${safeText(mission.title, "Operação")}</p>
              <span class="text-xs px-2 py-1 rounded-full ${getMissionStatusClass("Em andamento")}">Em andamento</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">${safeText(formatVehicleLabel(vehicle))} • ${safeText(formatDriverLabel(driver))}</p>
          </div>
          <div class="flex flex-col items-start gap-2 md:items-end">
            <span class="text-xs text-slate-500">${safeText(operationDateTime)}</span>
            <button class="text-xs px-2 py-2 rounded-md border border-slate-200 text-slate-600 hover:text-accent hover:border-accent transition" data-action="complete-mission-operation" data-id="${safeText(mission.id, "")}">Concluir</button>
          </div>
        </div>`;
      }).join("");
    }
  }

  renderMissionWeekly();
  renderMissionCalendar();
}

function animateDashboard() {
  return;
  if (typeof anime === "undefined") return;

  const fleetAvailabilityBar = document.getElementById("fleetAvailabilityBar");
  const targetWidth = fleetAvailabilityBar?.style.width;

  anime.remove(".quick-link");
  if (fleetAvailabilityBar) {
    anime.remove(fleetAvailabilityBar);
  }

  anime({
    targets: ".quick-link",
    opacity: [0, 1],
    translateY: [40, 0],
    scale: [0.9, 1],
    duration: 700,
    easing: "easeOutExpo",
    delay: anime.stagger(120),
    complete() {
      anime({
        targets: ".quick-link",
        translateY: [
          { value: -3, duration: 1200 },
          { value: 0, duration: 1200 }
        ],
        easing: "easeInOutSine",
        direction: "alternate",
        loop: true,
        delay: anime.stagger(200)
      });
    }
  });

  if (fleetAvailabilityBar && targetWidth) {
    anime({
      targets: fleetAvailabilityBar,
      width: ["0%", targetWidth],
      duration: 1400,
      easing: "easeOutQuart"
    });
  }
}

function animateCounter(id, value) {
  if (typeof anime === "undefined") return;

  anime({
    targets: { n: 0 },
    n: value,
    round: 1,
    easing: "easeOutExpo",
    duration: 1500,
    update(anim) {
      const element = document.getElementById(id);
      if (!element) return;
      element.textContent = String(Math.round(anim.animations[0].currentValue));
    }
  });
}

const statusOptionsByType = {
  all: [{ value: "all", label: "Todos" }],
  vehicles: [
    { value: "all", label: "Todos" },
    { value: "Disponível", label: "Disponível" },
    { value: "Disponível (restrição)", label: "Disponível (restrição)" },
    { value: "Indisponível", label: "Indisponível" }
  ],
  drivers: [
    { value: "all", label: "Todos" },
    { value: "Em missão", label: "Em missão" },
    { value: "Ocioso", label: "Ocioso" },
    { value: "Indisponível", label: "Indisponível" }
  ],

  missions: [
    { value: "all", label: "Todos" },
    { value: "Em andamento", label: "Em andamento" },
    { value: "Concluída", label: "Concluída" }
  ],
  workOrders: [
    { value: "all", label: "Todos" },
    { value: "Em andamento", label: "Em andamento" }
  ]
};

function updateSearchStatusOptions(type) {
  if (!generalSearchStatus) return;
  const options = statusOptionsByType[type] || statusOptionsByType.all;
  const current = generalSearchStatus.value;
  generalSearchStatus.innerHTML = "";
  options.forEach((optionItem) => {
    const option = document.createElement("option");
    option.value = optionItem.value;
    option.textContent = optionItem.label;
    generalSearchStatus.appendChild(option);
  });
  if (options.some((option) => option.value === current)) {
    generalSearchStatus.value = current;
  }
}

function buildSearchItems() {
  const items = [];

  state.vehicles.forEach((vehicle) => {
    const details = [];
    items.push({
      id: vehicle.id,
      typeId: "vehicles",
      typeLabel: "Veículo",
      title: formatVehicleLabel(vehicle),
      description: details.join(" • "),
      status: vehicle.status || "Disponível"
    });
  });

  state.drivers.forEach((driver) => {
    items.push({
      id: driver.id,
      typeId: "drivers",
      typeLabel: "Condutor",
      title: formatDriverLabel(driver),
      description: driver.phone ? `Telefone: ${driver.phone}` : "",
      status: getDriverStatusLabel(driver)
    });
  });



  state.missions.forEach((mission) => {
    const details = [mission.location, formatDateTime(formatDate(mission.date), mission.time), formatDate(mission.endDate), `Prioridade: ${getMissionPriorityLabel(mission.priority)}`, mission.notes]
      .filter(Boolean);
    items.push({
      id: mission.id,
      typeId: "missions",
      typeLabel: "Missão",
      title: mission.title || "Missão",
      description: details.join(" • "),
      status: normalizeMissionStatus(mission.status)
    });
  });

  state.missions.filter(isMissionInProgress).forEach((mission) => {
    const vehicle = state.vehicles.find((v) => v.id === mission.vehicleId);
    const driver = state.drivers.find((d) => d.id === mission.driverId);
    const operationDateTime = formatDateTime(formatDate(mission.date), mission.time);
    items.push({
      id: mission.id,
      typeId: "workOrders",
      typeLabel: "Operação",
      title: mission.title || "Operação",
      description: `${formatVehicleLabel(vehicle)} • ${formatDriverLabel(driver)} • ${operationDateTime}`,
      status: "Em andamento"
    });
  });

  return items;
}

function renderGeneralSearch() {
  if (!generalSearchResults) return;
  const query = normalizeText(generalSearchInput?.value || "");
  const typeFilter = generalSearchType?.value || "all";
  const statusFilter = generalSearchStatus?.value || "all";

  let items = buildSearchItems();
  if (typeFilter !== "all") {
    items = items.filter((item) => item.typeId === typeFilter);
  }
  if (statusFilter !== "all") {
    items = items.filter(
      (item) => normalizeText(item.status) === normalizeText(statusFilter)
    );
  }
  if (query) {
    items = items.filter((item) => {
      const haystack = normalizeText(
        [item.typeLabel, item.title, item.description, item.status].filter(Boolean).join(" ")
      );
      return haystack.includes(query);
    });
  }

  if (generalSearchSummary) {
    generalSearchSummary.textContent = `${items.length} resultado(s) encontrado(s).`;
  }

  if (!items.length) {
    generalSearchResults.innerHTML = '<p class="text-slate-500">Nenhum resultado encontrado.</p>';
    return;
  }

  generalSearchResults.innerHTML = items
    .map((item) => {
      const statusBadge = item.status
        ? `<span class="text-xs px-2 py-1 rounded-full bg-slate-100 text-slate-600">${safeText(item.status)}</span>`
        : "";
      const details = item.description ? ` • ${safeText(item.description)}` : "";
      const actionLabel = item.typeId === "workOrders" ? "Abrir" : "Editar";
      const editButton = `<button class="text-accent text-xs font-medium" data-action="edit" data-type="${safeText(item.typeId, "")}" data-id="${safeText(item.id, "")}">${safeText(actionLabel)}</button>`;
      const actions = `<div class="flex items-center gap-2">${statusBadge}${editButton}</div>`;
      return `<div class="flex items-start justify-between gap-3 border border-slate-100 rounded-md p-3">
        <div>
          <p class="font-medium">${safeText(item.title)}</p>
          <p class="text-xs text-slate-500">${safeText(item.typeLabel)}${details}</p>
        </div>
        ${actions}
      </div>`;
    })
    .join("");
}

document.querySelectorAll(".nav-item").forEach((item) => {
  item.classList.add(
    "w-full",
    "text-left",
    "px-4",
    "py-2",
    "rounded-md",
    "text-slate-600",
    "hover:bg-blue-50",
    "hover:text-accent",
    "transition"
  );
  item.addEventListener("click", () => setActiveSection(item.dataset.target));
});

document.querySelectorAll(".mobile-nav-item").forEach((item) => {
  item.addEventListener("click", () => setActiveSection(item.dataset.target));
});

const navGroupStorageKey = "pmt.nav.collapsedGroups";

function getCollapsedNavGroups() {
  try {
    const saved = JSON.parse(localStorage.getItem(navGroupStorageKey) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function setNavGroupExpanded(group, expanded) {
  group.querySelector(".nav-group-toggle")?.setAttribute("aria-expanded", String(expanded));
}

function updateNavGroupVisibility() {
  document.querySelectorAll("[data-nav-group]").forEach((group) => {
    const hasVisibleItem = Array.from(group.querySelectorAll(".nav-item")).some((item) => !item.classList.contains("hidden"));
    group.classList.toggle("hidden", !hasVisibleItem);
  });
}

(function initNavGroups() {
  const collapsed = new Set(getCollapsedNavGroups());
  document.querySelectorAll("[data-nav-group]").forEach((group) => {
    setNavGroupExpanded(group, !collapsed.has(group.dataset.navGroup));
    group.querySelector(".nav-group-toggle")?.addEventListener("click", (event) => {
      const toggle = event.currentTarget;
      const expanded = toggle.getAttribute("aria-expanded") !== "true";
      setNavGroupExpanded(group, expanded);
      const current = new Set(getCollapsedNavGroups());
      if (expanded) current.delete(group.dataset.navGroup);
      else current.add(group.dataset.navGroup);
      try { localStorage.setItem(navGroupStorageKey, JSON.stringify([...current])); } catch {}
    });
  });
})();

document.querySelectorAll(".quick-link").forEach((button) => {
  if (!button.classList.contains("calendar-icon-button")) {
    button.classList.add(
      "px-4",
      "py-3",
      "rounded-md",
      "bg-blue-50",
      "border",
      "border-blue-200",
      "text-blue-700",
      "hover:bg-blue-100",
      "hover:border-accent",
      "hover:text-accent-dark",
      "transition",
      "text-sm"
    );
  }
  button.addEventListener("click", () => setActiveSection(button.dataset.target));
});

refreshIcons();

document.getElementById("missionWeeklyPrev")?.addEventListener("click", () => {
  changeMissionWeeklyWeek(-1);
});

document.getElementById("missionWeeklyToday")?.addEventListener("click", () => {
  resetMissionWeeklyWeek();
});

document.getElementById("missionWeeklyNext")?.addEventListener("click", () => {
  changeMissionWeeklyWeek(1);
});

document.getElementById("missionWeekly")?.addEventListener("click", (event) => {
  const dayButton = event.target.closest("[data-calendar-date]");
  if (!dayButton) return;
  const dateKey = dayButton.dataset.calendarDate;
  if (!dateKey) return;
  openMissionCalendarModal(dateKey);
});

document.getElementById("missionCalendarPrev")?.addEventListener("click", () => {
  changeMissionCalendarMonth(-1);
});

document.getElementById("missionCalendarToday")?.addEventListener("click", () => {
  resetMissionCalendarMonth();
});

document.getElementById("missionCalendarNext")?.addEventListener("click", () => {
  changeMissionCalendarMonth(1);
});

document.getElementById("missionCalendar")?.addEventListener("click", (event) => {
  const dayButton = event.target.closest("[data-calendar-date]");
  if (!dayButton) return;
  const dateKey = dayButton.dataset.calendarDate;
  if (!dateKey) return;
  openMissionCalendarModal(dateKey);
});

missionCalendarModalClose?.addEventListener("click", closeMissionCalendarModal);

missionCalendarModal?.addEventListener("click", (event) => {
  if (event.target === missionCalendarModal) {
    closeMissionCalendarModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMissionCalendarModal();
  }
});

vehicleHistorySelect?.addEventListener("change", renderVehicleHistory);
generalSearchInput?.addEventListener("input", renderGeneralSearch);
generalSearchType?.addEventListener("change", () => {
  updateSearchStatusOptions(generalSearchType.value);
  renderGeneralSearch();
});
generalSearchStatus?.addEventListener("change", renderGeneralSearch);
missionStatusFilter?.addEventListener("change", renderMissionsTable);
generalSearchResults?.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.action !== "edit") return;
  if (!requirePermission("edit")) return;
  const id = button.dataset.id;
  const type = button.dataset.type;
  if (!id || !type) return;
  if (type === "vehicles") {
    setActiveSection("vehicles");
    startEditVehicle(id);
  }
  if (type === "drivers") {
    setActiveSection("drivers");
    startEditDriver(id);
  }
  if (type === "missions") {
    setActiveSection("missions");
    startEditMission(id);
  }
  if (type === "workOrders") {
    setActiveSection("workOrders");
  }
});

const latestWorkOrdersContainer = document.getElementById("latestWorkOrders");
async function completeMissionOperation(id) {
  if (!id || !requirePermission("edit")) return;
  await update(ref(db, `missions/${id}`), {
    status: "Concluída",
    updatedAt: Date.now()
  });
}

latestWorkOrdersContainer?.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.action !== "complete-mission-operation") return;
  await completeMissionOperation(button.dataset.id);
});

document.getElementById("ongoingMissionsPanel")?.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.action === "complete-mission-operation") {
    await completeMissionOperation(button.dataset.id);
    return;
  }
  if (button.dataset.action !== "save-mission-operation") return;
  if (!requirePermission("edit")) return;

  const missionId = button.dataset.id;
  const mission = state.missions.find((item) => item.id === missionId);
  if (!mission) return;

  const vehicleId = document.querySelector(`[data-mission-vehicle][data-id="${missionId}"]`)?.value || "";
  const driverId = document.querySelector(`[data-mission-driver][data-id="${missionId}"]`)?.value || "";

  await update(ref(db, `missions/${missionId}`), {
    vehicleId,
    driverId,
    updatedAt: Date.now()
  });
});

if (sidebarToggle) {
  sidebarToggle.addEventListener("click", () => toggleSidebar());
}

themeToggle?.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(themeStorageKey, nextTheme);
  } catch {
    // Theme switching still works when browser storage is unavailable.
  }
  applyTheme(nextTheme);
});

if (sidebarOverlay) {
  sidebarOverlay.addEventListener("click", () => toggleSidebar(false));
}

const vehicleForm = document.getElementById("vehicleForm");
const driverForm = document.getElementById("driverForm");
const missionForm = document.getElementById("missionForm");
const workOrderForm = document.getElementById("workOrderForm");

function startEditVehicle(id) {
  const vehicle = state.vehicles.find((item) => item.id === id);
  if (!vehicle || !vehicleForm) return;
  document.getElementById("vehicleEB").value = vehicle.eb || "";
  document.getElementById("vehicleModel").value = vehicle.model || "";
  document.getElementById("vehicleStatus").value = vehicle.status || "Disponível";
  vehicleForm.dataset.editId = id;
  setFormMode(vehicleForm, true);
  vehicleForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function startEditDriver(id) {
  const driver = state.drivers.find((item) => item.id === id);
  if (!driver || !driverForm) return;
  document.getElementById("driverRole").value = driver.role || "";
  document.getElementById("driverNumber").value = driver.number || "";
  document.getElementById("driverName").value = driver.name || "";
  document.getElementById("driverPhone").value = driver.phone || "";
  driverForm.dataset.editId = id;
  setFormMode(driverForm, true);
  driverForm.scrollIntoView({ behavior: "smooth", block: "start" });
}


function startEditMission(id) {
  const mission = state.missions.find((item) => item.id === id);
  if (!mission || !missionForm) return;
  document.getElementById("missionTitle").value = mission.title || "";
  document.getElementById("missionLocation").value = mission.location || "";
  document.getElementById("missionDate").value = mission.date || "";
  document.getElementById("missionTime").value = mission.time || "";
  document.getElementById("missionEndDate").value = mission.endDate || "";
  document.getElementById("missionPriority").value = mission.priority || "Média";
  document.getElementById("missionStatus").value = normalizeMissionStatus(mission.status);
  document.getElementById("missionNotes").value = mission.notes || "";
  missionForm.dataset.editId = id;
  setFormMode(missionForm, true);
  missionForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function startEditWorkOrder(id) {
  const item = state.workOrders.find((entry) => entry.id === id);
  if (!item || !workOrderForm) return;
  document.getElementById("workOrderVehicle").value = item.vehicleId || "";
  document.getElementById("workOrderDriver").value = item.driverId || "";
  document.getElementById("workOrderDestination").value = item.destination || "";
  document.getElementById("workOrderDescription").value = item.description || "";
  document.getElementById("workOrderStatus").value = item.status || "Aberta";
  document.getElementById("workOrderDepartureDate").value = item.departureDate || "";
  document.getElementById("workOrderDepartureTime").value = item.departureTime || "";
  document.getElementById("workOrderExpectedArrivalDate").value = item.expectedArrivalDate || "";
  document.getElementById("workOrderExpectedArrivalTime").value = item.expectedArrivalTime || "";
  document.getElementById("workOrderArrivalDate").value = item.arrivalDate || "";
  document.getElementById("workOrderArrivalTime").value = item.arrivalTime || "";
  workOrderForm.dataset.editId = id;
  setFormMode(workOrderForm, true);
  workOrderForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

vehicleForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    eb: document.getElementById("vehicleEB").value.trim(),
    model: document.getElementById("vehicleModel").value.trim(),
    status: document.getElementById("vehicleStatus").value
  };
  const editId = vehicleForm.dataset.editId;
  if (!requirePermission(editId ? "edit" : "create")) return;
  if (editId) {
    await update(ref(db, `vehicles/${editId}`), {
      ...payload,
      updatedAt: Date.now()
    });
    setFormMode(vehicleForm, false);
  } else {
    await push(ref(db, "vehicles"), { ...payload, createdAt: Date.now() });
    vehicleForm.reset();
  }
});

driverForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    role: document.getElementById("driverRole").value.trim(),
    rank: document.getElementById("driverRole").value.trim(),
    number: document.getElementById("driverNumber").value.trim(),
    name: document.getElementById("driverName").value.trim(),
    phone: document.getElementById("driverPhone").value.trim()
  };
  const editId = driverForm.dataset.editId;
  if (!requirePermission(editId ? "edit" : "create")) return;
  if (editId) {
    await update(ref(db, `drivers/${editId}`), { ...payload, updatedAt: Date.now() });
    setFormMode(driverForm, false);
  } else {
    await push(ref(db, "drivers"), { ...payload, createdAt: Date.now() });
    driverForm.reset();
  }
});

missionForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    title: document.getElementById("missionTitle").value.trim(),
    location: document.getElementById("missionLocation").value.trim(),
    date: document.getElementById("missionDate").value,
    time: document.getElementById("missionTime").value,
    endDate: document.getElementById("missionEndDate").value,
    priority: document.getElementById("missionPriority").value,
    status: document.getElementById("missionStatus").value,
    notes: document.getElementById("missionNotes").value.trim()
  };
  const editId = missionForm.dataset.editId;
  if (!requirePermission(editId ? "edit" : "create")) return;
  if (editId) {
    await update(ref(db, `missions/${editId}`), { ...payload, updatedAt: Date.now() });
    setFormMode(missionForm, false);
  } else {
    await push(ref(db, "missions"), { ...payload, createdAt: Date.now() });
    missionForm.reset();
  }
});

document.querySelectorAll("form [data-cancel]").forEach((button) => {
  button.addEventListener("click", () => {
    const form = button.closest("form");
    if (form) {
      setFormMode(form, false);
    }
  });
});

document.getElementById("vehiclesTableBody")?.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const id = button.dataset.id;
  if (!id) return;
  if (button.dataset.action === "edit") {
    if (!requirePermission("edit")) return;
    startEditVehicle(id);
  }
  if (button.dataset.action === "delete") {
    if (!requirePermission("delete")) return;
    if (await confirmPopup("Deseja excluir este veículo?")) {
      await remove(ref(db, `vehicles/${id}`));
    }
  }
});

document.getElementById("driversTableBody")?.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const id = button.dataset.id;
  if (!id) return;
  if (button.dataset.action === "edit") {
    if (!requirePermission("edit")) return;
    startEditDriver(id);
  }
  if (button.dataset.action === "delete") {
    if (!requirePermission("delete")) return;
    if (await confirmPopup("Deseja excluir este condutor?")) {
      await remove(ref(db, `drivers/${id}`));
    }
  }
});



document.getElementById("missionsTableBody")?.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const id = button.dataset.id;
  if (!id) return;
  if (button.dataset.action === "toggle") {
    if (!requirePermission("edit")) return;
    const mission = state.missions.find((item) => item.id === id);
    const currentStatus = normalizeMissionStatus(mission?.status);
    const nextStatus = currentStatus === "Concluída" ? "Em andamento" : "Concluída";
    await update(ref(db, `missions/${id}`), {
      status: nextStatus,
      updatedAt: Date.now()
    });
  }
  if (button.dataset.action === "edit") {
    if (!requirePermission("edit")) return;
    startEditMission(id);
  }
  if (button.dataset.action === "delete") {
    if (!requirePermission("delete")) return;
    if (await confirmPopup("Deseja excluir esta missão?")) {
      await remove(ref(db, `missions/${id}`));
    }
  }
});

document.getElementById("workOrdersTableBody")?.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const id = button.dataset.id;
  if (!id) return;
  if (button.dataset.action === "close") {
    if (!requirePermission("edit")) return;
    const { date, time } = getCurrentDateTime();
    await update(ref(db, `workOrders/${id}`), {
      arrivalDate: date,
      arrivalTime: time,
      status: "Concluída",
      updatedAt: Date.now()
    });
  }
  if (button.dataset.action === "delete") {
    if (!requirePermission("delete")) return;
    if (await confirmPopup("Deseja excluir esta operação?")) {
      await remove(ref(db, `workOrders/${id}`));
    }
  }
});

function detachDataListeners() {
  detachScaleCategoryListeners();
  arranchamentoUnsubscribe?.();
  arranchamentoUnsubscribe = null;
  peculioAttendanceUnsubscribe?.();
  peculioAttendanceUnsubscribe = null;
  dataUnsubscribers.forEach((unsubscribe) => unsubscribe());
  dataUnsubscribers = [];
  state.arranchamentoEntries = [];
  state.arranchamentoMine = null;
  state.peculioAttendance = {};
}

function attachPeculioAttendanceListener() {
  peculioAttendanceUnsubscribe?.();
  peculioAttendanceUnsubscribe = null;
  state.peculioAttendance = {};
  renderPeculioAttendance();
  const date = peculioDateInput?.value;
  if (!date || !hasPermission("view")) return;
  peculioAttendanceUnsubscribe = onValue(
    ref(db, `peculioAttendance/${date}`),
    (snapshot) => {
      state.peculioAttendance = snapshot.val()?.records || {};
      renderPeculioAttendance();
    },
    (error) => showPopup(`Falha ao carregar presença: ${error.message}`, "error")
  );
}

function detachUserAccessListeners() {
  userAccessUnsubscribe?.();
  managedUsersUnsubscribe?.();
  userAccessUnsubscribe = null;
  managedUsersUnsubscribe = null;
  currentUserProfile = null;
  state.users = [];
}

function attachUserAccessListener(user) {
  detachUserAccessListeners();
  userAccessUnsubscribe = onValue(ref(db, `users/${user.uid}`), async (snapshot) => {
    currentUserProfile = snapshot.val() || null;

    // Migra a primeira conta autenticada para administrador quando o cadastro de perfis ainda esta vazio.
    if (!currentUserProfile) {
      try {
        const usersSnapshot = await get(ref(db, "users"));
        const users = usersSnapshot.val() || {};
        if (!Object.keys(users).length) {
          await update(ref(db, `users/${user.uid}`), {
            name: user.email?.split("@")[0] || "Administrador",
            email: user.email || "",
            role: "admin",
            active: true,
            createdAt: Date.now(),
            createdBy: user.uid
          });
          return;
        }
      } catch (error) {
        setAuthMessage(getAuthErrorMessage(error));
        await signOut(auth);
        return;
      }
    }

    const isAdmin = currentUserProfile?.role === "admin" && currentUserProfile?.active !== false;
    attachDataListeners();
    usersNavItem?.classList.toggle("hidden", !isAdmin);
    usersAdminContent?.classList.toggle("hidden", !isAdmin);
    usersAdminContent?.classList.toggle("grid", isAdmin);
    usersAccessMessage?.classList.toggle("hidden", isAdmin);
    applyAccessVisibility();
    applyPermissionUi();
    renderScaleCategories();
    scaleCategoryForm?.closest(".scale-toolbar-block")?.classList.toggle("hidden", !hasPermission("scaleEdit"));
    scaleMemberEditor?.classList.toggle("hidden", !hasPermission("scaleEdit"));
    renderScaleCalendar();
    renderMaintenance();

    if (!isAdmin) {
      if (activeSectionId === "users") setActiveSection("dashboard");
      state.users = [];
      managedUsersUnsubscribe?.();
      managedUsersUnsubscribe = null;
      renderUsersTable();
      if (!currentUserProfile || currentUserProfile.active === false) {
        setAuthMessage("Seu acesso ainda não foi liberado pelo administrador.");
        await signOut(auth);
        return;
      }
      attachArranchamentoListener(user);
      return;
    }

    attachArranchamentoListener(user);
    if (!managedUsersUnsubscribe) {
      managedUsersUnsubscribe = onValue(ref(db, "users"), (usersSnapshot) => {
        state.users = toArray(usersSnapshot);
        renderUsersTable();
      });
    }
  });
}

function attachDataListeners() {
  detachDataListeners();
  const listen = (path, permission, callback) => hasPermission(permission)
    ? onValue(ref(db, path), callback, (error) => showPopup(`Falha ao carregar dados: ${error.message}`, "error"))
    : () => {};
  dataUnsubscribers = [
    listen("vehicles", "view", (snapshot) => {
      state.vehicles = toArray(snapshot);
      renderVehiclesTable();
      updateVehicleSelects();
      renderVehicleHistory();
      renderMaintenance();
      updateDashboard(activeSectionId === "dashboard");
      renderGeneralSearch();
      applyPermissionUi();
    }),
    listen("drivers", "view", (snapshot) => {
      state.drivers = toArray(snapshot);
      renderDriversTable();
      updateDriverSelects();
      renderScaleDriverOptions();
      renderMaintenance();
      updateDashboard(activeSectionId === "dashboard");
      renderGeneralSearch();
      applyPermissionUi();
    }),
    listen("missions", "view", (snapshot) => {
      state.missions = toArray(snapshot);
      renderMissionsTable();
      renderDriversTable();
      renderOngoingMissionsPanel();
      updateDashboard(activeSectionId === "dashboard");
      renderGeneralSearch();
      applyPermissionUi();
    }),
    listen("workOrders", "view", (snapshot) => {
      state.workOrders = toArray(snapshot);
      renderWorkOrdersTable();
      renderOngoingMissionsPanel();
      updateDashboard(activeSectionId === "dashboard");
      renderGeneralSearch();
      applyPermissionUi();
    }),
    listen("scaleCategories", "scaleView", (snapshot) => {
      state.scaleCategories = toArray(snapshot);
      if (!state.scaleCategories.some((category) => category.id === activeScaleCategoryId)) {
        activeScaleCategoryId = state.scaleCategories[0]?.id || "";
      }
      renderScaleCategories();
      attachScaleCategoryListeners();
      renderScaleCalendar();
    }),
    listen("scaleDayTypes", "scaleView", (snapshot) => {
      state.scaleDayTypes = snapshot.val() || {};
      renderScaleCalendar();
    }),
    listen("maintenanceAssignments", "scaleView", (snapshot) => {
      state.maintenanceAssignments = snapshot.val() || {};
      renderMaintenance();
    }),
    listen("maintenanceRecords", "scaleView", (snapshot) => {
      state.maintenanceRecords = snapshot.val() || {};
      renderMaintenance();
    }),
    listen("inventory/items", "inventoryView", (snapshot) => {
      state.inventoryItems = toArray(snapshot);
      renderInventory();
      void cleanupEmptyInventoryItems();
    }),
    listen("inventory/loans", "cautelaView", (snapshot) => {
      state.inventoryLoans = toArray(snapshot);
      renderInventory();
    }),
    listen("inventory/movements", "cautelaView", (snapshot) => {
      state.inventoryMovements = toArray(snapshot);
      renderInventory();
    })
  ];
  attachPeculioAttendanceListener();
}

onAuthStateChanged(auth, (user) => {
  const isAuthenticated = Boolean(user);
  if (authScreen) authScreen.hidden = isAuthenticated;
  if (appShell) appShell.hidden = !isAuthenticated;
  if (currentUserEmail) currentUserEmail.textContent = user?.email || "";

  if (isAuthenticated) {
    attachUserAccessListener(user);
    updateSearchStatusOptions(generalSearchType?.value || "all");
    renderGeneralSearch();
    renderMissionWeekly();
    renderOngoingMissionsPanel();
    setActiveSection("dashboard");
  } else {
    detachDataListeners();
    detachUserAccessListeners();
    state.vehicles = [];
    state.drivers = [];
    state.missions = [];
    state.workOrders = [];
    state.scaleCategories = [];
    state.scaleMembers = [];
    state.scaleServices = {};
    state.scaleDayTypes = {};
    state.maintenanceAssignments = {};
    state.maintenanceRecords = {};
    activeScaleCategoryId = "";
    state.inventoryItems = [];
    state.inventoryLoans = [];
    state.inventoryMovements = [];
    renderInventory();
  }
});

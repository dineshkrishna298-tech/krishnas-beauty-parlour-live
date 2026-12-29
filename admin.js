// Admin account details
// Note: Demo only. Real production apps should use Firebase Auth for admin login.
const ADMIN_NAME = "Dinesh Krishna";
const ADMIN_EMAIL = "dineshkrishna298@gmail.com";
const ADMIN_PASSWORD = "demo@298";

// Storage keys (same as script.js and auth.js)
const BOOKINGS_STORAGE_KEY = "parlourBookings";
const USERS_STORAGE_KEY = "parlourUsers";
const CURRENT_USER_KEY = "parlourCurrentUser";

// Daily time slot order for sorting bookings
const TIME_SLOTS = [
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "01:00 PM",
  "02:00 PM",
  "03:00 PM",
  "04:00 PM",
  "05:00 PM",
  "06:00 PM"
];

// DOM elements
const menuToggle = document.getElementById("menu-toggle");
const navLinks = document.getElementById("nav-links");
const adminLogoutBtn = document.getElementById("admin-logout-btn");
const dashboardLogoutBtn = document.getElementById("dashboard-logout-btn");
const loginSection = document.getElementById("admin-login-section");
const dashboardSection = document.getElementById("admin-dashboard-section");
const adminLoginForm = document.getElementById("admin-login-form");
const adminEmailInput = document.getElementById("admin-email");
const adminPasswordInput = document.getElementById("admin-password");
const adminLoginMessage = document.getElementById("admin-login-message");
const adminDisplayName = document.getElementById("admin-display-name");
const syncStatus = document.getElementById("sync-status");
const statTotalBookings = document.getElementById("stat-total-bookings");
const statTodayBookings = document.getElementById("stat-today-bookings");
const statTotalRevenue = document.getElementById("stat-total-revenue");
const statTotalUsers = document.getElementById("stat-total-users");
const filterDateInput = document.getElementById("filter-date");
const clearFilterBtn = document.getElementById("clear-filter-btn");
const adminMessage = document.getElementById("admin-message");
const adminBookingsList = document.getElementById("admin-bookings-list");
const adminUsersBody = document.getElementById("admin-users-body");
const adminUsersEmpty = document.getElementById("admin-users-empty");

// Live data arrays synced from Firebase Firestore
let liveBookings = [];
let liveUsers = [];
let unsubscribeBookings = null;
let unsubscribeUsers = null;

// Helper to safely load an array from localStorage (used as offline fallback)
function loadArray(key) {
  const raw = localStorage.getItem(key);
  if (!raw) {
    return [];
  } else {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      } else {
        return [];
      }
    } catch (error) {
      return [];
    }
  }
}

// Load current logged-in user
function loadCurrentUser() {
  const raw = localStorage.getItem(CURRENT_USER_KEY);
  if (!raw) {
    return null;
  } else {
    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }
}

// Check if current session belongs to admin
function isAdminLoggedIn() {
  const user = loadCurrentUser();
  if (user && user.role === "admin") {
    return true;
  } else {
    return false;
  }
}

// Pad a number to 2 digits
function padNumber(num) {
  if (num < 10) {
    return "0" + String(num);
  } else {
    return String(num);
  }
}

// Get today's local date in YYYY-MM-DD format
function getTodayDateString() {
  const today = new Date();
  return today.getFullYear() + "-" + padNumber(today.getMonth() + 1) + "-" + padNumber(today.getDate());
}

// Update cloud sync status text
function setSyncStatus(text, type) {
  if (!syncStatus) {
    return;
  }
  syncStatus.textContent = text;
  if (type === "live") {
    syncStatus.className = "sync-status live";
  } else if (type === "error") {
    syncStatus.className = "sync-status error";
  } else {
    syncStatus.className = "sync-status";
  }
}

// Show feedback message in login or dashboard
function showTextMessage(element, text, type) {
  element.textContent = text;
  if (type === "error") {
    element.className = "form-message error";
  } else if (type === "success") {
    element.className = "form-message success";
  } else {
    element.className = "form-message";
  }
}

// Sort bookings by date and time slot order
function sortBookings(bookings) {
  const copy = bookings.slice();
  copy.sort(function (a, b) {
    if (a.date < b.date) {
      return -1;
    } else if (a.date > b.date) {
      return 1;
    } else {
      return TIME_SLOTS.indexOf(a.timeSlot) - TIME_SLOTS.indexOf(b.timeSlot);
    }
  });
  return copy;
}

// Build a WhatsApp message link for a customer booking
function buildCustomerWhatsAppUrl(booking) {
  let digits = booking.phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.charAt(0) === "0") {
    digits = digits.substring(1);
  }
  if (digits.length === 10) {
    digits = "91" + digits;
  }

  const message =
    "Hello " + booking.name + ",\n" +
    "This is a reminder from Krishna's Beauty Parlour.\n" +
    "Service: " + booking.service + " (₹" + booking.price + ")\n" +
    "Date: " + booking.date + "\n" +
    "Time Slot: " + booking.timeSlot + "\n" +
    "We look forward to seeing you!";

  return "https://wa.me/" + digits + "?text=" + encodeURIComponent(message);
}

// Update the 4 summary statistic cards
function renderStats(bookings, users) {
  const today = getTodayDateString();
  let todayCount = 0;
  let totalRevenue = 0;

  for (let i = 0; i < bookings.length; i = i + 1) {
    const item = bookings[i];
    if (item.date === today) {
      todayCount = todayCount + 1;
    }
    const numericPrice = Number(item.price);
    if (!isNaN(numericPrice)) {
      totalRevenue = totalRevenue + numericPrice;
    }
  }

  statTotalBookings.textContent = String(bookings.length);
  statTodayBookings.textContent = String(todayCount);
  statTotalRevenue.textContent = "₹" + totalRevenue;
  statTotalUsers.textContent = String(users.length);
}

// Delete a booking from Firestore (or localStorage fallback)
function deleteBooking(bookingId) {
  if (db) {
    db.collection("bookings").doc(bookingId).delete().then(
      function () {
        showTextMessage(adminMessage, "Booking removed from cloud database.", "success");
      },
      function () {
        showTextMessage(adminMessage, "Could not delete booking. Check Firestore rules or internet.", "error");
      }
    );
  } else {
    const updated = [];
    for (let i = 0; i < liveBookings.length; i = i + 1) {
      if (liveBookings[i].id !== bookingId) {
        updated.push(liveBookings[i]);
      }
    }
    liveBookings = updated;
    localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(updated));
    showTextMessage(adminMessage, "Booking removed locally.", "success");
    renderDashboard();
  }
}

// Render all bookings (with optional date filter)
function renderBookings(bookings) {
  const filterDate = filterDateInput.value;
  const sorted = sortBookings(bookings);
  const filtered = [];

  for (let i = 0; i < sorted.length; i = i + 1) {
    if (!filterDate || sorted[i].date === filterDate) {
      filtered.push(sorted[i]);
    }
  }

  adminBookingsList.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    if (filterDate) {
      empty.textContent = "No bookings found for " + filterDate + ".";
    } else {
      empty.textContent = "No bookings have been made yet.";
    }
    adminBookingsList.appendChild(empty);
    return;
  }

  for (let i = 0; i < filtered.length; i = i + 1) {
    const booking = filtered[i];

    const item = document.createElement("div");
    item.className = "booking-item";

    const details = document.createElement("div");
    details.className = "booking-details";

    const heading = document.createElement("h3");
    heading.textContent = booking.service + " - ₹" + booking.price;

    const slotLine = document.createElement("p");
    slotLine.textContent = "Date: " + booking.date + " | Time: " + booking.timeSlot;

    const customerLine = document.createElement("p");
    customerLine.textContent = "Customer: " + booking.name + " | " + booking.phone + " | " + booking.email;

    details.appendChild(heading);
    details.appendChild(slotLine);
    details.appendChild(customerLine);

    const actions = document.createElement("div");
    actions.className = "admin-booking-actions";

    const waBtn = document.createElement("a");
    waBtn.className = "btn btn-whatsapp btn-small";
    waBtn.href = buildCustomerWhatsAppUrl(booking);
    waBtn.target = "_blank";
    waBtn.rel = "noopener noreferrer";
    waBtn.textContent = "WhatsApp";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-danger btn-small";
    deleteBtn.textContent = "Cancel";
    deleteBtn.addEventListener("click", function () {
      deleteBooking(booking.id);
    });

    actions.appendChild(waBtn);
    actions.appendChild(deleteBtn);

    item.appendChild(details);
    item.appendChild(actions);
    adminBookingsList.appendChild(item);
  }
}

// Render registered customers table (passwords are never displayed)
function renderUsers(users) {
  adminUsersBody.innerHTML = "";

  if (users.length === 0) {
    adminUsersEmpty.classList.remove("hidden");
    return;
  } else {
    adminUsersEmpty.classList.add("hidden");
  }

  for (let i = 0; i < users.length; i = i + 1) {
    const user = users[i];
    const row = document.createElement("tr");

    const numCell = document.createElement("td");
    numCell.textContent = String(i + 1);

    const nameCell = document.createElement("td");
    nameCell.textContent = user.name;

    const phoneCell = document.createElement("td");
    phoneCell.textContent = user.phone;

    const emailCell = document.createElement("td");
    emailCell.textContent = user.email;

    row.appendChild(numCell);
    row.appendChild(nameCell);
    row.appendChild(phoneCell);
    row.appendChild(emailCell);
    adminUsersBody.appendChild(row);
  }
}

// Draw all dashboard sections from current arrays
function renderDashboard() {
  adminDisplayName.textContent = ADMIN_NAME;
  renderStats(liveBookings, liveUsers);
  renderBookings(liveBookings);
  renderUsers(liveUsers);
}

// Stop real-time Firestore listeners
function stopCloudSync() {
  if (unsubscribeBookings) {
    unsubscribeBookings();
    unsubscribeBookings = null;
  }
  if (unsubscribeUsers) {
    unsubscribeUsers();
    unsubscribeUsers = null;
  }
}

// Start real-time Firestore listeners for bookings and users
function startCloudSync() {
  stopCloudSync();

  if (!db) {
    liveBookings = loadArray(BOOKINGS_STORAGE_KEY);
    liveUsers = loadArray(USERS_STORAGE_KEY);
    setSyncStatus("Offline mode: showing data saved on this device only.", "error");
    renderDashboard();
    return;
  }

  setSyncStatus("Connecting to live cloud database...", "info");

  unsubscribeBookings = db.collection("bookings").onSnapshot(
    function (snapshot) {
      const items = [];
      snapshot.forEach(function (doc) {
        const data = doc.data();
        data.id = doc.id;
        items.push(data);
      });
      liveBookings = items;
      setSyncStatus("Live cloud sync active — new bookings appear automatically.", "live");
      renderDashboard();
    },
    function () {
      setSyncStatus("Cloud sync error: check Firestore Database & rules in Firebase Console.", "error");
    }
  );

  unsubscribeUsers = db.collection("users").onSnapshot(
    function (snapshot) {
      const items = [];
      snapshot.forEach(function (doc) {
        const data = doc.data();
        data.id = doc.id;
        items.push(data);
      });
      liveUsers = items;
      renderDashboard();
    },
    function () {
      setSyncStatus("Could not load users from Firestore. Check rules in Firebase Console.", "error");
    }
  );
}

// Switch between login view and dashboard view
function updateView() {
  if (isAdminLoggedIn()) {
    loginSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");
    adminLogoutBtn.classList.remove("hidden");
    startCloudSync();
  } else {
    stopCloudSync();
    loginSection.classList.remove("hidden");
    dashboardSection.classList.add("hidden");
    adminLogoutBtn.classList.add("hidden");
  }
}

// Handle admin login form submit
function handleAdminLogin(event) {
  event.preventDefault();

  const email = adminEmailInput.value.trim().toLowerCase();
  const password = adminPasswordInput.value;

  if (!email || !password) {
    showTextMessage(adminLoginMessage, "Please enter admin email and password.", "error");
    return;
  }

  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    const adminSession = {
      name: ADMIN_NAME,
      phone: "",
      email: ADMIN_EMAIL,
      role: "admin"
    };
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(adminSession));
    adminLoginForm.reset();
    showTextMessage(adminLoginMessage, "", "");
    updateView();
  } else {
    showTextMessage(adminLoginMessage, "Invalid admin email or password.", "error");
  }
}

// Logout admin
function handleAdminLogout() {
  localStorage.removeItem(CURRENT_USER_KEY);
  navLinks.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  showTextMessage(adminMessage, "", "");
  showTextMessage(adminLoginMessage, "Logged out successfully.", "success");
  updateView();
}

// Toggle mobile navigation menu
function setupMobileMenu() {
  menuToggle.addEventListener("click", function () {
    const isOpen = navLinks.classList.toggle("open");
    if (isOpen) {
      menuToggle.setAttribute("aria-expanded", "true");
    } else {
      menuToggle.setAttribute("aria-expanded", "false");
    }
  });

  const links = navLinks.querySelectorAll("a");
  for (let i = 0; i < links.length; i = i + 1) {
    links[i].addEventListener("click", function () {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  }
}

// Initialize admin page
function initAdmin() {
  setupMobileMenu();
  updateView();

  adminLoginForm.addEventListener("submit", handleAdminLogin);
  adminLogoutBtn.addEventListener("click", handleAdminLogout);
  dashboardLogoutBtn.addEventListener("click", handleAdminLogout);

  filterDateInput.addEventListener("change", function () {
    renderBookings(liveBookings);
  });

  clearFilterBtn.addEventListener("click", function () {
    filterDateInput.value = "";
    renderBookings(liveBookings);
  });
}

initAdmin();

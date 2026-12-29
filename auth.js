// Storage keys for user accounts and active session
// Note: Demo only. Real production apps should use Firebase Auth.
const USERS_STORAGE_KEY = "parlourUsers";
const CURRENT_USER_KEY = "parlourCurrentUser";

// Admin account details (demo only)
const ADMIN_NAME = "Dinesh Krishna";
const ADMIN_EMAIL = "dineshkrishna298@gmail.com";
const ADMIN_PASSWORD = "demo@298";

// Shared elements
const menuToggle = document.getElementById("menu-toggle");
const navLinks = document.getElementById("nav-links");
const authMessage = document.getElementById("auth-message");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const alreadyLoggedInBox = document.getElementById("already-logged-in");
const loggedInText = document.getElementById("logged-in-text");
const authLogoutBtn = document.getElementById("auth-logout-btn");

// Load registered users from localStorage (fallback if offline)
function loadUsers() {
  const raw = localStorage.getItem(USERS_STORAGE_KEY);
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

// Save registered users to localStorage
function saveUsers(users) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

// Save currently logged-in user (without password)
function saveCurrentUser(user, role) {
  let userRole = "customer";
  if (role === "admin") {
    userRole = "admin";
  }

  const sessionUser = {
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: userRole
  };
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(sessionUser));
}

// Load currently logged-in user from localStorage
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

// Find a user by email (case-insensitive)
function findUserByEmail(email, users) {
  const target = email.toLowerCase();
  for (let i = 0; i < users.length; i = i + 1) {
    if (users[i].email.toLowerCase() === target) {
      return users[i];
    }
  }
  return null;
}

// Display feedback message on login or register form
function showAuthMessage(text, type) {
  if (!authMessage) {
    return;
  }

  authMessage.textContent = text;
  if (type === "error") {
    authMessage.className = "form-message error";
  } else if (type === "success") {
    authMessage.className = "form-message success";
  } else {
    authMessage.className = "form-message";
  }
}

// Show notice if someone visits login/register while already signed in
function checkExistingSession() {
  const currentUser = loadCurrentUser();
  if (currentUser && alreadyLoggedInBox && loggedInText) {
    loggedInText.textContent = "You are already logged in as " + currentUser.name + ".";
    alreadyLoggedInBox.classList.remove("hidden");

    if (currentUser.role === "admin") {
      const actionsBox = alreadyLoggedInBox.querySelector(".auth-notice-actions");
      if (actionsBox) {
        const adminBtn = document.createElement("a");
        adminBtn.href = "admin.html";
        adminBtn.className = "btn btn-outline btn-small";
        adminBtn.textContent = "Admin Panel";
        actionsBox.appendChild(adminBtn);
      }
    }
  }

  if (authLogoutBtn) {
    authLogoutBtn.addEventListener("click", function () {
      localStorage.removeItem(CURRENT_USER_KEY);
      if (alreadyLoggedInBox) {
        alreadyLoggedInBox.classList.add("hidden");
      }
      showAuthMessage("You have been logged out.", "success");
    });
  }
}

// Finish saving user locally and redirect to home
function finishRegistration(newUser) {
  saveCurrentUser(newUser, "customer");
  showAuthMessage("Registration successful! Redirecting to home page...", "success");
  registerForm.reset();

  setTimeout(function () {
    window.location.href = "index.html";
  }, 900);
}

// Handle new account registration (saves to Firestore when available)
function handleRegister(event) {
  event.preventDefault();

  const name = document.getElementById("reg-name").value.trim();
  const phone = document.getElementById("reg-phone").value.trim();
  const email = document.getElementById("reg-email").value.trim().toLowerCase();
  const password = document.getElementById("reg-password").value;
  const confirmPassword = document.getElementById("reg-confirm-password").value;

  if (!name || !phone || !email || !password || !confirmPassword) {
    showAuthMessage("Please fill in all fields.", "error");
    return;
  }

  const digitsOnly = phone.replace(/\D/g, "");
  if (digitsOnly.length < 10) {
    showAuthMessage("Please enter a valid phone number (at least 10 digits).", "error");
    return;
  }

  if (email.indexOf("@") === -1 || email.indexOf(".") === -1) {
    showAuthMessage("Please enter a valid email address.", "error");
    return;
  }

  if (password.length < 6) {
    showAuthMessage("Password must be at least 6 characters long.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showAuthMessage("Passwords do not match.", "error");
    return;
  }

  if (email === ADMIN_EMAIL) {
    showAuthMessage("This email is reserved for the admin account. Please login.", "error");
    return;
  }

  const newUser = {
    name: name,
    phone: phone,
    email: email,
    password: password,
    createdAt: new Date().toISOString()
  };

  if (db) {
    showAuthMessage("Creating account...", "info");
    db.collection("users").where("email", "==", email).get().then(
      function (snapshot) {
        if (!snapshot.empty) {
          showAuthMessage("An account with this email already exists. Please login.", "error");
          return;
        }
        db.collection("users").add(newUser).then(
          function () {
            finishRegistration(newUser);
          },
          function () {
            showAuthMessage("Could not save account to cloud. Check Firestore rules.", "error");
          }
        );
      },
      function () {
        showAuthMessage("Could not connect to database. Please try again.", "error");
      }
    );
  } else {
    const users = loadUsers();
    const existingUser = findUserByEmail(email, users);
    if (existingUser) {
      showAuthMessage("An account with this email already exists. Please login.", "error");
      return;
    }
    newUser.id = String(Date.now());
    users.push(newUser);
    saveUsers(users);
    finishRegistration(newUser);
  }
}

// Handle user login (checks Firestore first when available)
function handleLogin(event) {
  event.preventDefault();

  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const password = document.getElementById("login-password").value;

  if (!email || !password) {
    showAuthMessage("Please enter both email and password.", "error");
    return;
  }

  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    const adminUser = {
      name: ADMIN_NAME,
      phone: "",
      email: ADMIN_EMAIL
    };
    saveCurrentUser(adminUser, "admin");
    showAuthMessage("Admin login successful! Opening Admin Panel...", "success");
    loginForm.reset();

    setTimeout(function () {
      window.location.href = "admin.html";
    }, 700);
    return;
  }

  if (db) {
    showAuthMessage("Checking account...", "info");
    db.collection("users").where("email", "==", email).get().then(
      function (snapshot) {
        if (snapshot.empty) {
          showAuthMessage("Invalid email or password. Please try again.", "error");
          return;
        }
        let matchedUser = null;
        snapshot.forEach(function (doc) {
          const data = doc.data();
          if (data.password === password) {
            matchedUser = data;
          }
        });

        if (!matchedUser) {
          showAuthMessage("Invalid email or password. Please try again.", "error");
          return;
        }

        saveCurrentUser(matchedUser, "customer");
        showAuthMessage("Login successful! Redirecting to home page...", "success");
        loginForm.reset();

        setTimeout(function () {
          window.location.href = "index.html";
        }, 800);
      },
      function () {
        showAuthMessage("Could not connect to database. Check Firestore rules.", "error");
      }
    );
  } else {
    const users = loadUsers();
    const user = findUserByEmail(email, users);

    if (!user || user.password !== password) {
      showAuthMessage("Invalid email or password. Please try again.", "error");
      return;
    }

    saveCurrentUser(user, "customer");
    showAuthMessage("Login successful! Redirecting to home page...", "success");
    loginForm.reset();

    setTimeout(function () {
      window.location.href = "index.html";
    }, 800);
  }
}

// Toggle mobile navigation menu
function setupMobileMenu() {
  if (!menuToggle || !navLinks) {
    return;
  }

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

// Initialize auth page
function initAuth() {
  setupMobileMenu();
  checkExistingSession();

  if (registerForm) {
    registerForm.addEventListener("submit", handleRegister);
  }

  if (loginForm) {
    loginForm.addEventListener("submit", handleLogin);
  }
}

initAuth();

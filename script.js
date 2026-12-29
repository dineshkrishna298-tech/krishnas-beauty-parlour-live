// Easy-to-edit settings
const PARLOUR_NAME = "Krishna's Beauty Parlour";
const DEFAULT_COUNTRY_CODE = "91"; // Used when customer enters a 10-digit number
const STORAGE_KEY = "parlourBookings";
const MY_BOOKING_IDS_KEY = "parlourMyBookingIds";
const CURRENT_USER_KEY = "parlourCurrentUser";

// EmailJS settings (replace with your free EmailJS account keys for auto emails)
const EMAILJS_PUBLIC_KEY = "YOUR_PUBLIC_KEY";
const EMAILJS_SERVICE_ID = "YOUR_SERVICE_ID";
const EMAILJS_TEMPLATE_ID = "YOUR_TEMPLATE_ID";

// List of beauty services with prices (in INR)
const SERVICES = [
  {
    category: "Hair",
    name: "Haircut & Styling",
    price: 499,
    duration: "45 mins",
    description: "Wash, customized haircut, and blow-dry finish."
  },
  {
    category: "Skincare",
    name: "Glow Facial",
    price: 899,
    duration: "60 mins",
    description: "Deep cleansing, gentle scrub, massage, and brightening mask."
  },
  {
    category: "Hair",
    name: "Hair Spa",
    price: 799,
    duration: "50 mins",
    description: "Nourishing cream treatment for smooth and healthy hair."
  },
  {
    category: "Nails",
    name: "Manicure & Pedicure",
    price: 699,
    duration: "60 mins",
    description: "Nail shaping, cuticle care, exfoliation, and relaxing massage."
  },
  {
    category: "Beauty",
    name: "Threading & Waxing",
    price: 399,
    duration: "30 mins",
    description: "Eyebrow threading and smooth full-arms waxing combo."
  },
  {
    category: "Makeup",
    name: "Party Makeup",
    price: 1999,
    duration: "90 mins",
    description: "Long-lasting soft glam look suited for any celebration."
  }
];

// Daily appointment slots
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
const servicesGrid = document.getElementById("services-grid");
const bookingForm = document.getElementById("booking-form");
const nameInput = document.getElementById("customer-name");
const phoneInput = document.getElementById("customer-phone");
const emailInput = document.getElementById("customer-email");
const serviceSelect = document.getElementById("service-select");
const dateInput = document.getElementById("booking-date");
const timeSlotSelect = document.getElementById("time-slot");
const slotHint = document.getElementById("slot-hint");
const formMessage = document.getElementById("form-message");
const confirmationCard = document.getElementById("confirmation-card");
const confirmationSummary = document.getElementById("confirmation-summary");
const emailStatus = document.getElementById("email-status");
const whatsappLink = document.getElementById("whatsapp-link");
const bookingsList = document.getElementById("bookings-list");
const navAdmin = document.getElementById("nav-admin");
const navLogin = document.getElementById("nav-login");
const navRegister = document.getElementById("nav-register");
const navUser = document.getElementById("nav-user");
const navLogout = document.getElementById("nav-logout");
const bookingAuthNote = document.getElementById("booking-auth-note");

// Tracks the booking currently shown in the confirmation card
let lastConfirmedId = null;

// Live bookings list synced from Firestore (or localStorage if offline)
let allBookings = [];

// Load saved guest booking IDs from this device
function loadMyBookingIds() {
  const raw = localStorage.getItem(MY_BOOKING_IDS_KEY);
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

// Remember a booking ID created on this device
function addMyBookingId(bookingId) {
  const ids = loadMyBookingIds();
  if (ids.indexOf(bookingId) === -1) {
    ids.push(bookingId);
    localStorage.setItem(MY_BOOKING_IDS_KEY, JSON.stringify(ids));
  }
}

// Remove a booking ID from this device list
function removeMyBookingId(bookingId) {
  const ids = loadMyBookingIds();
  const updated = [];
  for (let i = 0; i < ids.length; i = i + 1) {
    if (ids[i] !== bookingId) {
      updated.push(ids[i]);
    }
  }
  localStorage.setItem(MY_BOOKING_IDS_KEY, JSON.stringify(updated));
}

// Return bookings from memory (synced from Firestore) or localStorage fallback
function loadBookings() {
  if (db) {
    return allBookings;
  } else {
    const raw = localStorage.getItem(STORAGE_KEY);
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
}

// Return only the bookings this visitor should see under "My Bookings"
function getVisibleBookings() {
  const bookings = loadBookings();
  const currentUser = loadCurrentUser();

  if (currentUser && currentUser.role === "admin") {
    return bookings;
  }

  if (currentUser && currentUser.email) {
    const targetEmail = currentUser.email.toLowerCase();
    const mine = [];
    for (let i = 0; i < bookings.length; i = i + 1) {
      if (bookings[i].email && bookings[i].email.toLowerCase() === targetEmail) {
        mine.push(bookings[i]);
      }
    }
    return mine;
  }

  const deviceIds = loadMyBookingIds();
  const guestBookings = [];
  for (let i = 0; i < bookings.length; i = i + 1) {
    if (deviceIds.indexOf(bookings[i].id) !== -1) {
      guestBookings.push(bookings[i]);
    }
  }
  return guestBookings;
}

// Listen for real-time booking updates across all devices
function startBookingsSync() {
  if (!db) {
    allBookings = loadBookings();
    updateTimeSlots();
    renderBookings();
    return;
  }

  db.collection("bookings").onSnapshot(
    function (snapshot) {
      const items = [];
      snapshot.forEach(function (doc) {
        const data = doc.data();
        data.id = doc.id;
        items.push(data);
      });
      allBookings = items;
      updateTimeSlots();
      renderBookings();
    },
    function () {
      showMessage("Could not sync bookings from cloud. Check Firestore setup.", "error");
    }
  );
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

// Update navbar and pre-fill booking form when a user is logged in
function updateAuthUI() {
  const currentUser = loadCurrentUser();

  if (currentUser) {
    navLogin.classList.add("hidden");
    navRegister.classList.add("hidden");

    if (currentUser.role === "admin") {
      navUser.textContent = "Hi, " + currentUser.name + " (Admin)";
      navAdmin.textContent = "Admin Panel";
    } else {
      navUser.textContent = "Hi, " + currentUser.name;
      navAdmin.textContent = "Admin";
    }

    navUser.classList.remove("hidden");
    navLogout.classList.remove("hidden");

    if (bookingAuthNote) {
      bookingAuthNote.textContent = "Logged in as " + currentUser.name + " (" + currentUser.email + ").";
    }

    if (!nameInput.value && currentUser.name) {
      nameInput.value = currentUser.name;
    }
    if (!phoneInput.value && currentUser.phone) {
      phoneInput.value = currentUser.phone;
    }
    if (!emailInput.value && currentUser.email) {
      emailInput.value = currentUser.email;
    }
  } else {
    navAdmin.textContent = "Admin";
    navLogin.classList.remove("hidden");
    navRegister.classList.remove("hidden");
    navUser.classList.add("hidden");
    navLogout.classList.add("hidden");

    if (bookingAuthNote) {
      bookingAuthNote.innerHTML = 'Have an account? <a href="login.html">Login</a> or <a href="register.html">Register</a> to auto-fill your details.';
    }
  }
}

// Log out the current user
function handleLogout() {
  localStorage.removeItem(CURRENT_USER_KEY);
  nameInput.value = "";
  phoneInput.value = "";
  emailInput.value = "";
  navLinks.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  updateAuthUI();
  renderBookings();
  showMessage("You have been logged out.", "success");
}

// Save bookings array to localStorage
function saveBookings(bookings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}

// Format a number to two digits (e.g. 5 -> "05")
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
  const year = today.getFullYear();
  const month = padNumber(today.getMonth() + 1);
  const day = padNumber(today.getDate());
  return year + "-" + month + "-" + day;
}

// Find a service object by name
function findServiceByName(serviceName) {
  for (let i = 0; i < SERVICES.length; i = i + 1) {
    if (SERVICES[i].name === serviceName) {
      return SERVICES[i];
    }
  }
  return null;
}

// Check if a date and time slot is already booked
function isSlotBooked(dateValue, timeSlotValue, bookings) {
  for (let i = 0; i < bookings.length; i = i + 1) {
    const item = bookings[i];
    if (item.date === dateValue && item.timeSlot === timeSlotValue) {
      return true;
    }
  }
  return false;
}

// Show feedback message below the form
function showMessage(text, type) {
  formMessage.textContent = text;
  if (type === "error") {
    formMessage.className = "form-message error";
  } else if (type === "success") {
    formMessage.className = "form-message success";
  } else {
    formMessage.className = "form-message";
  }
}

// Render service cards and populate the service dropdown
function renderServices() {
  servicesGrid.innerHTML = "";
  serviceSelect.innerHTML = "";

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "Select a service";
  serviceSelect.appendChild(defaultOption);

  for (let i = 0; i < SERVICES.length; i = i + 1) {
    const service = SERVICES[i];

    // Add option to the dropdown
    const option = document.createElement("option");
    option.value = service.name;
    option.textContent = service.name + " - ₹" + service.price;
    serviceSelect.appendChild(option);

    // Create clickable service card
    const card = document.createElement("div");
    card.className = "service-card";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");

    const top = document.createElement("div");
    const category = document.createElement("span");
    category.className = "service-category";
    category.textContent = service.category;
    const title = document.createElement("h3");
    title.textContent = service.name;
    const desc = document.createElement("p");
    desc.className = "service-desc";
    desc.textContent = service.description;
    top.appendChild(category);
    top.appendChild(title);
    top.appendChild(desc);

    const meta = document.createElement("div");
    meta.className = "service-meta";
    const priceWrap = document.createElement("div");
    priceWrap.className = "service-price-wrap";
    const price = document.createElement("span");
    price.className = "service-price";
    price.textContent = "₹" + service.price;
    const duration = document.createElement("span");
    duration.className = "service-duration";
    duration.textContent = service.duration;
    priceWrap.appendChild(price);
    priceWrap.appendChild(duration);

    const pill = document.createElement("span");
    pill.className = "service-select-pill";
    pill.textContent = "Select Service";

    meta.appendChild(priceWrap);
    meta.appendChild(pill);

    card.appendChild(top);
    card.appendChild(meta);

    // Clicking a service card selects it and scrolls to the form
    card.addEventListener("click", function () {
      serviceSelect.value = service.name;
      document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
    });

    card.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        serviceSelect.value = service.name;
        document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
      }
    });

    servicesGrid.appendChild(card);
  }
}

// Refresh time slot options based on the selected date
function updateTimeSlots() {
  const selectedDate = dateInput.value;
  const bookings = loadBookings();
  const previousChoice = timeSlotSelect.value;

  timeSlotSelect.innerHTML = "";

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "Select a time slot";
  timeSlotSelect.appendChild(defaultOption);

  let availableCount = 0;

  for (let i = 0; i < TIME_SLOTS.length; i = i + 1) {
    const slot = TIME_SLOTS[i];
    const option = document.createElement("option");
    option.value = slot;

    if (selectedDate && isSlotBooked(selectedDate, slot, bookings)) {
      option.textContent = slot + " (Booked)";
      option.disabled = true;
    } else {
      option.textContent = slot;
      availableCount = availableCount + 1;
    }

    timeSlotSelect.appendChild(option);
  }

  // Keep previous selection if it is still available
  if (previousChoice && selectedDate && !isSlotBooked(selectedDate, previousChoice, bookings)) {
    timeSlotSelect.value = previousChoice;
  } else {
    timeSlotSelect.value = "";
  }

  if (!selectedDate) {
    slotHint.textContent = "Select a date to see available time slots.";
  } else if (availableCount === 0) {
    slotHint.textContent = "All time slots are booked for this date. Please choose another date.";
  } else {
    slotHint.textContent = availableCount + " slot(s) available on " + selectedDate + ".";
  }
}

// Check whether EmailJS keys have been added by the owner
function isEmailJsConfigured() {
  if (
    EMAILJS_PUBLIC_KEY === "YOUR_PUBLIC_KEY" ||
    EMAILJS_SERVICE_ID === "YOUR_SERVICE_ID" ||
    EMAILJS_TEMPLATE_ID === "YOUR_TEMPLATE_ID"
  ) {
    return false;
  } else {
    return true;
  }
}

// Show email delivery status inside the confirmation card
function setEmailStatus(text, type) {
  if (!emailStatus) {
    return;
  }
  emailStatus.textContent = text;
  if (type === "success") {
    emailStatus.className = "email-status success";
  } else if (type === "error") {
    emailStatus.className = "email-status error";
  } else {
    emailStatus.className = "email-status";
  }
}

// Send booking confirmation email automatically using EmailJS
function sendConfirmationEmail(booking) {
  if (!isEmailJsConfigured()) {
    setEmailStatus("Auto-email ready: add your EmailJS keys in script.js to send emails automatically.", "info");
    return;
  }

  if (typeof emailjs === "undefined") {
    setEmailStatus("Could not load EmailJS. Check your internet connection.", "error");
    return;
  }

  setEmailStatus("Sending confirmation email to " + booking.email + "...", "info");

  const templateParams = {
    to_email: booking.email,
    to_name: booking.name,
    customer_name: booking.name,
    customer_phone: booking.phone,
    customer_email: booking.email,
    parlour_name: PARLOUR_NAME,
    service_name: booking.service,
    service_price: "₹" + booking.price,
    booking_date: booking.date,
    time_slot: booking.timeSlot
  };

  emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams).then(
    function () {
      setEmailStatus("Confirmation email sent automatically to " + booking.email + "!", "success");
    },
    function () {
      setEmailStatus("Booking saved, but email could not be sent. Please check your EmailJS settings.", "error");
    }
  );
}

// Clean customer phone number for WhatsApp URL
function formatWhatsAppNumber(phone) {
  let digits = phone.replace(/\D/g, "");

  // Remove a leading 0 if entered like 09876543210
  if (digits.length === 11 && digits.charAt(0) === "0") {
    digits = digits.substring(1);
  }

  // Add default country code for 10-digit numbers
  if (digits.length === 10) {
    digits = DEFAULT_COUNTRY_CODE + digits;
  }

  return digits;
}

// Build a WhatsApp link to send booking details directly to the customer
function buildWhatsAppUrl(booking) {
  const customerNumber = formatWhatsAppNumber(booking.phone);
  const message =
    "Hello " + booking.name + ",\n" +
    "Your appointment at " + PARLOUR_NAME + " is confirmed!\n" +
    "Service: " + booking.service + " (₹" + booking.price + ")\n" +
    "Date: " + booking.date + "\n" +
    "Time Slot: " + booking.timeSlot + "\n" +
    "Phone: " + booking.phone + "\n" +
    "Email: " + booking.email + "\n" +
    "Thank you for booking with us!";

  return "https://wa.me/" + customerNumber + "?text=" + encodeURIComponent(message);
}

// Sort bookings by date and then by time slot order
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

// Cancel a booking by id (deletes from Firestore when connected)
function cancelBooking(bookingId) {
  if (db) {
    db.collection("bookings").doc(bookingId).delete().then(
      function () {
        removeMyBookingId(bookingId);
        if (lastConfirmedId === bookingId) {
          confirmationCard.classList.add("hidden");
          lastConfirmedId = null;
        }
        showMessage("Booking cancelled and time slot is available again.", "success");
      },
      function () {
        showMessage("Could not cancel booking. Please try again.", "error");
      }
    );
    return;
  }

  const bookings = loadBookings();
  const updated = [];

  for (let i = 0; i < bookings.length; i = i + 1) {
    if (bookings[i].id !== bookingId) {
      updated.push(bookings[i]);
    }
  }

  saveBookings(updated);
  removeMyBookingId(bookingId);

  if (lastConfirmedId === bookingId) {
    confirmationCard.classList.add("hidden");
    lastConfirmedId = null;
  }

  renderBookings();
  updateTimeSlots();
  showMessage("Booking cancelled and time slot is available again.", "success");
}

// Render the saved bookings list
function renderBookings() {
  const bookings = sortBookings(getVisibleBookings());
  bookingsList.innerHTML = "";

  if (bookings.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No bookings yet. Reserve your first slot above!";
    bookingsList.appendChild(empty);
    return;
  }

  for (let i = 0; i < bookings.length; i = i + 1) {
    const booking = bookings[i];

    const card = document.createElement("div");
    card.className = "booking-item";

    const details = document.createElement("div");
    details.className = "booking-details";

    const heading = document.createElement("h3");
    heading.textContent = booking.service + " - ₹" + booking.price;

    const slotLine = document.createElement("p");
    slotLine.textContent = "Date: " + booking.date + " | Time: " + booking.timeSlot;

    const customerLine = document.createElement("p");
    customerLine.textContent = booking.name + " | " + booking.phone + " | " + booking.email;

    details.appendChild(heading);
    details.appendChild(slotLine);
    details.appendChild(customerLine);

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "btn btn-danger";
    cancelButton.textContent = "Cancel Booking";
    cancelButton.addEventListener("click", function () {
      cancelBooking(booking.id);
    });

    card.appendChild(details);
    card.appendChild(cancelButton);
    bookingsList.appendChild(card);
  }
}

// Handle booking form submission
function handleFormSubmit(event) {
  event.preventDefault();

  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();
  const email = emailInput.value.trim();
  const serviceName = serviceSelect.value;
  const dateValue = dateInput.value;
  const timeSlotValue = timeSlotSelect.value;
  const today = getTodayDateString();

  // Check required fields
  if (!name || !phone || !email || !serviceName || !dateValue || !timeSlotValue) {
    showMessage("Please fill in all fields before booking.", "error");
    return;
  }

  // Basic phone and email checks
  const digitsOnly = phone.replace(/\D/g, "");
  if (digitsOnly.length < 10) {
    showMessage("Please enter a valid phone number (at least 10 digits).", "error");
    return;
  }

  if (email.indexOf("@") === -1 || email.indexOf(".") === -1) {
    showMessage("Please enter a valid email address.", "error");
    return;
  }

  // Prevent past dates
  if (dateValue < today) {
    showMessage("Past dates cannot be selected. Please pick today or a future date.", "error");
    return;
  }

  const bookings = loadBookings();

  // Prevent booking the same date and time slot twice
  if (isSlotBooked(dateValue, timeSlotValue, bookings)) {
    showMessage("This date and time slot is already booked. Please choose another slot.", "error");
    updateTimeSlots();
    return;
  }

  const selectedService = findServiceByName(serviceName);
  let price = 0;
  if (selectedService) {
    price = selectedService.price;
  }

  // Show confirmation, email status, and open WhatsApp for the booked customer
  function showBookingSuccess(savedBooking) {
    const whatsappUrl = buildWhatsAppUrl(savedBooking);
    lastConfirmedId = savedBooking.id;
    confirmationSummary.textContent =
      savedBooking.name + " booked " + savedBooking.service + " (₹" + savedBooking.price + ") on " +
      savedBooking.date + " at " + savedBooking.timeSlot + ".";
    whatsappLink.href = whatsappUrl;
    confirmationCard.classList.remove("hidden");
    sendConfirmationEmail(savedBooking);

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");

    bookingForm.reset();
    dateInput.min = getTodayDateString();
    updateAuthUI();
    updateTimeSlots();
    renderBookings();
    showMessage("Your appointment has been booked!", "success");
    confirmationCard.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const newBooking = {
    name: name,
    phone: phone,
    email: email,
    service: serviceName,
    price: price,
    date: dateValue,
    timeSlot: timeSlotValue,
    createdAt: new Date().toISOString()
  };

  const submitBtn = bookingForm.querySelector('button[type="submit"]');

  if (db) {
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Booking...";
    }
    showMessage("Checking slot availability...", "info");

    db.collection("bookings")
      .where("date", "==", dateValue)
      .where("timeSlot", "==", timeSlotValue)
      .get()
      .then(
        function (snapshot) {
          if (!snapshot.empty) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Confirm Booking";
            }
            showMessage("This date and time slot was just booked. Please pick another slot.", "error");
            updateTimeSlots();
            return;
          }

          db.collection("bookings").add(newBooking).then(
            function (docRef) {
              if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = "Confirm Booking";
              }
              newBooking.id = docRef.id;
              addMyBookingId(docRef.id);
              showBookingSuccess(newBooking);
            },
            function () {
              if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = "Confirm Booking";
              }
              showMessage("Could not save booking to cloud. Check Firestore rules.", "error");
            }
          );
        },
        function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Confirm Booking";
          }
          showMessage("Could not connect to database. Please check your internet.", "error");
        }
      );
  } else {
    newBooking.id = String(Date.now());
    bookings.push(newBooking);
    saveBookings(bookings);
    addMyBookingId(newBooking.id);
    showBookingSuccess(newBooking);
  }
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

  // Close mobile menu when a link is clicked
  const links = navLinks.querySelectorAll("a");
  for (let i = 0; i < links.length; i = i + 1) {
    links[i].addEventListener("click", function () {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  }
}

// Hero slideshow with dots, arrows, auto-play, and touch swipe
function setupHeroSlider() {
  const slider = document.getElementById("home");
  const slides = document.querySelectorAll(".hero-slider .slide");
  const dotsWrap = document.getElementById("hero-dots");
  const prevBtn = document.getElementById("hero-prev");
  const nextBtn = document.getElementById("hero-next");

  if (!slider || slides.length === 0 || !dotsWrap) {
    return;
  }

  let currentIndex = 0;
  let timerId = null;
  let touchStartX = 0;

  dotsWrap.innerHTML = "";
  const dots = [];

  for (let i = 0; i < slides.length; i = i + 1) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "slider-dot";
    dot.setAttribute("aria-label", "Go to slide " + String(i + 1));
    dot.addEventListener("click", function () {
      showSlide(i);
      restartAutoSlide();
    });
    dotsWrap.appendChild(dot);
    dots.push(dot);
  }

  function showSlide(index) {
    if (index < 0) {
      currentIndex = slides.length - 1;
    } else if (index >= slides.length) {
      currentIndex = 0;
    } else {
      currentIndex = index;
    }

    for (let i = 0; i < slides.length; i = i + 1) {
      if (i === currentIndex) {
        slides[i].classList.add("active");
        dots[i].classList.add("active");
      } else {
        slides[i].classList.remove("active");
        dots[i].classList.remove("active");
      }
    }
  }

  function startAutoSlide() {
    if (timerId !== null) {
      clearInterval(timerId);
    }
    timerId = setInterval(function () {
      showSlide(currentIndex + 1);
    }, 5000);
  }

  function stopAutoSlide() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function restartAutoSlide() {
    stopAutoSlide();
    startAutoSlide();
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      showSlide(currentIndex - 1);
      restartAutoSlide();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      showSlide(currentIndex + 1);
      restartAutoSlide();
    });
  }

  slider.addEventListener("mouseenter", stopAutoSlide);
  slider.addEventListener("mouseleave", startAutoSlide);

  slider.addEventListener("touchstart", function (event) {
    touchStartX = event.changedTouches[0].screenX;
  }, { passive: true });

  slider.addEventListener("touchend", function (event) {
    const touchEndX = event.changedTouches[0].screenX;
    const diff = touchStartX - touchEndX;
    if (diff > 45) {
      showSlide(currentIndex + 1);
      restartAutoSlide();
    } else if (diff < -45) {
      showSlide(currentIndex - 1);
      restartAutoSlide();
    }
  }, { passive: true });

  // Buttons inside slides can pre-select a service in the booking form
  const quickButtons = slider.querySelectorAll("[data-select-service]");
  for (let i = 0; i < quickButtons.length; i = i + 1) {
    quickButtons[i].addEventListener("click", function () {
      const targetService = quickButtons[i].getAttribute("data-select-service");
      if (targetService) {
        serviceSelect.value = targetService;
      }
    });
  }

  showSlide(0);
  startAutoSlide();
}

// Customer reviews mini-slider
function setupReviewSlider() {
  const slides = document.querySelectorAll(".review-slide");
  const dotsWrap = document.getElementById("review-dots");
  const prevBtn = document.getElementById("review-prev");
  const nextBtn = document.getElementById("review-next");

  if (slides.length === 0 || !dotsWrap) {
    return;
  }

  let currentReview = 0;
  dotsWrap.innerHTML = "";
  const dots = [];

  for (let i = 0; i < slides.length; i = i + 1) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "review-dot";
    dot.setAttribute("aria-label", "Show review " + String(i + 1));
    dot.addEventListener("click", function () {
      showReview(i);
    });
    dotsWrap.appendChild(dot);
    dots.push(dot);
  }

  function showReview(index) {
    if (index < 0) {
      currentReview = slides.length - 1;
    } else if (index >= slides.length) {
      currentReview = 0;
    } else {
      currentReview = index;
    }

    for (let i = 0; i < slides.length; i = i + 1) {
      if (i === currentReview) {
        slides[i].classList.add("active");
        dots[i].classList.add("active");
      } else {
        slides[i].classList.remove("active");
        dots[i].classList.remove("active");
      }
    }
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      showReview(currentReview - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      showReview(currentReview + 1);
    });
  }

  showReview(0);
  setInterval(function () {
    showReview(currentReview + 1);
  }, 6000);
}

// Initialize the app
function init() {
  if (isEmailJsConfigured() && typeof emailjs !== "undefined") {
    emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
  }

  dateInput.min = getTodayDateString();
  renderServices();
  updateAuthUI();
  updateTimeSlots();
  renderBookings();
  startBookingsSync();
  setupMobileMenu();
  setupHeroSlider();
  setupReviewSlider();

  dateInput.addEventListener("change", updateTimeSlots);
  bookingForm.addEventListener("submit", handleFormSubmit);
  navLogout.addEventListener("click", handleLogout);
}

init();

# Krishna's Beauty Parlour

A clean, mobile-friendly beauty parlour slot booking web app built with pure **HTML**, **CSS**, and **JavaScript**.

## Features

- **Home Hero Slideshow** with custom salon photography, auto-play, navigation arrows, dots, and mobile touch swipe
- **Services Menu** with categories, prices, durations, and click-to-select booking
- **Booking Form** with full validation (name, phone, email, service, date, time slot)
- **Smart Slot Rules** preventing past dates and double-booking the same date + time slot
- **WhatsApp Integration** that auto-opens WhatsApp to the customer's phone number with booking details (plus a backup button)
- **EmailJS Ready** for automatic confirmation emails (add your EmailJS keys at the top of `script.js`)
- **My Bookings List** saved in `localStorage` with instant cancel support
- **Registration & Login Pages** (`register.html`, `login.html`) that auto-fill booking details
- **Admin Dashboard** (`admin.html`) showing total/today's bookings, revenue, registered users, date filter, WhatsApp reminders, and booking cancellation
- **Client Reviews Slider** and responsive design for desktop and mobile

## Pages

- `index.html` — Main website, services, booking form, reviews, and bookings list
- `register.html` — Customer registration page
- `login.html` — Customer & admin login page
- `admin.html` — Owner admin dashboard

## How to Run

Open `index.html` directly in any web browser—no build step or server required.

## Note

All user accounts and bookings are stored locally in the browser via `localStorage` for demo purposes. Do not deploy hardcoded credentials to a public server without a backend.

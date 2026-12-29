// Firebase configuration for Krishna's Beauty Parlour
// Shared across index.html, login.html, register.html, and admin.html
const firebaseConfig = {
  apiKey: "AIzaSyCc6ey8gPvmL3L0WOUsY12stFHszQ9V7kA",
  authDomain: "krishna-s-beauty-parlour.firebaseapp.com",
  projectId: "krishna-s-beauty-parlour",
  storageBucket: "krishna-s-beauty-parlour.firebasestorage.app",
  messagingSenderId: "631398329839",
  appId: "1:631398329839:web:23fc42c84b0a100c1e5a1a",
  measurementId: "G-XV1176EH20"
};

// Initialize Firebase and Firestore safely
let db = null;

if (typeof firebase !== "undefined") {
  if (firebase.apps.length === 0) {
    firebase.initializeApp(firebaseConfig);
  }
  db = firebase.firestore();
}

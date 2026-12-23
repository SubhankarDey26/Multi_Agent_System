// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const apiKey = String(import.meta.env.VITE_FIREBASE_API_KEY || "").trim();

const firebaseConfig = {
  apiKey,
  authDomain: "cortexai-105fb.firebaseapp.com",
  projectId: "cortexai-105fb",
  storageBucket: "cortexai-105fb.firebasestorage.app",
  messagingSenderId: "478051677996",
  appId: "1:478051677996:web:eaa6afe5c64ef128a75e89",
};

let auth = null;
let googleProvider = null;
let firebaseInitError = null;

if (!apiKey) {
  firebaseInitError =
    "Firebase Web API key (VITE_FIREBASE_API_KEY) is not configured in this build.";
  console.error(firebaseInitError);
} else {
  try {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: "select_account" });
  } catch (err) {
    firebaseInitError = err?.message || "Failed to initialize Firebase Auth.";
    console.error("Firebase init error:", err);
  }
}

export { auth, googleProvider, firebaseInitError };
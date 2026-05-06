import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// КЛЮЧІ:
const firebaseConfig = {
  apiKey: "AIzaSyAQtoFSTZb1WAORUX7g5-dDt3EWh9mGUro",
  authDomain: "dentalcrm-b73ec.firebaseapp.com",
  projectId: "dentalcrm-b73ec",
  storageBucket: "dentalcrm-b73ec.firebasestorage.app",
  messagingSenderId: "786115547443",
  appId: "1:786115547443:web:15ec5a96386f53dda92e46"
};


// Ініціалізація Firebase
const app = initializeApp(firebaseConfig);

// Експортуємо інструменти для авторизації та бази даних (Firestore)
export const auth = getAuth(app);
export const db = getFirestore(app);
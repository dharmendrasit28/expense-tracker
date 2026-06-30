// Firebase configuration (compat SDK)
const firebaseConfig = {
  apiKey: "AIzaSyCSYOid4Krqw9IMb28jN8GmWzan-87hwB4",
  authDomain: "expense-tracker-d0e4f.firebaseapp.com",
  projectId: "expense-tracker-d0e4f",
  storageBucket: "expense-tracker-d0e4f.firebasestorage.app",
  messagingSenderId: "241288582264",
  appId: "1:241288582264:web:3ec7c00dfdd4ce2cf6498d"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

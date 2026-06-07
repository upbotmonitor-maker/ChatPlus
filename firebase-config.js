import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut } from "firebase/auth";
import { getDatabase, ref, set, get, update, onValue, onChildAdded, push, query, orderByChild } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyD6yMoEfm_p8TheroIA2qir4YNcjF0dgeA",
  authDomain: "chatplus-3bb30.firebaseapp.com",
  projectId: "chatplus-3bb30",
  storageBucket: "chatplus-3bb30.firebasestorage.app",
  messagingSenderId: "865668740845",
  appId: "1:865668740845:web:b35fd721af559dfd573ee4"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

const usersRef = ref(database, 'users');
const messagesRef = ref(database, 'messages');
const userStatusRef = ref(database, 'status');
const typingRef = ref(database, 'typing');

export {
    auth, database,
    usersRef, messagesRef, userStatusRef, typingRef,
    ref, set, get, update, onValue, onChildAdded, push, query, orderByChild,
    signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut
};

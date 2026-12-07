import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Estas chaves identificam o projeto e não são segredo; a proteção vem das
// regras do Firestore (firestore.rules) e do login.
const firebaseConfig = {
  apiKey: "AIzaSyA4PfUq-mZuhTigs176jp4pqWqA6_98LsY",
  authDomain: "mymangalist-d76ad.firebaseapp.com",
  projectId: "mymangalist-d76ad",
  storageBucket: "mymangalist-d76ad.firebasestorage.app",
  messagingSenderId: "658088308670",
  appId: "1:658088308670:web:7de341fab5c2e508ccd3ef",
};

const app = initializeApp(firebaseConfig);

// Cache persistente no navegador (IndexedDB), compartilhado entre abas.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
export const auth = getAuth(app);

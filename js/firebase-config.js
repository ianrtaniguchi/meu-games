import { initializeApp } from "firebase/app";

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyB1V9asrrIcheljBO6PRgEHK_jHoTof_Eg",
  authDomain: "meu-games.firebaseapp.com",
  databaseURL: "https://meu-games-default-rtdb.firebaseio.com",
  projectId: "meu-games",
  storageBucket: "meu-games.firebasestorage.app",
  messagingSenderId: "318919238547",
  appId: "1:318919238547:web:232e0185e45b4f7341be66"
};

export const app = initializeApp(firebaseConfig);

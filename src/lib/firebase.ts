// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBuAjScb285jceixN6Wh5TpNzr6GGNDvh8",
  authDomain: "saas-mwn.firebaseapp.com",
  projectId: "saas-mwn",
  storageBucket: "saas-mwn.firebasestorage.app",
  messagingSenderId: "712909739809",
  appId: "1:712909739809:web:7fef3a5de987cd6c981060"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export default app;

// Firebase Web App configuration
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyD4s3-aLD4Zk-QZ6t8DJi-lXyl0hSXv_A0",
  authDomain: "animation-7f170.firebaseapp.com",
  projectId: "animation-7f170",
  storageBucket: "animation-7f170.firebasestorage.app",
  messagingSenderId: "138434899015",
  appId: "1:138434899015:web:76d818eb02ba6bbc169562",
  measurementId: "G-6ZLTCV30W9"
};

export function isFirebaseConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
}

const { initializeApp } = require('firebase/app');
const { getFirestore, doc, setDoc } = require('firebase/firestore');
const firebaseConfig = {
  apiKey: 'AIzaSyDTOA_4ZRzaxzDXn42TcpDiWFOFYqFGR6k',
  authDomain: 'footxpog.firebaseapp.com',
  projectId: 'footxpog',
  storageBucket: 'footxpog.firebasestorage.app',
  messagingSenderId: '74950607434',
  appId: '1:74950607434:web:1d4223c68b8628c9245cb3',
  measurementId: 'G-V2SKESCV9F'
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
(async () => {
  try {
    await setDoc(doc(db, 'test_write', 'node-test'), { hello: 'world', time: new Date().toISOString() });
    console.log('WRITE OK');
  } catch (err) {
    console.error('WRITE ERROR', err.message);
    console.error(err);
  }
})();

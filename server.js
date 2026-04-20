const express = require('express');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, addDoc, getDocs, updateDoc, deleteDoc, doc, query, where } = require("firebase/firestore");

const app = express();
const PORT = process.env.PORT || 3000;

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDTOA_4ZRzaxzDXn42TcpDiWFOFYqFGR6k",
  authDomain: "footxpog.firebaseapp.com",
  projectId: "footxpog",
  storageBucket: "footxpog.firebasestorage.app",
  messagingSenderId: "74950607434",
  appId: "1:74950607434:web:1d4223c68b8628c9245cb3",
  measurementId: "G-V2SKESCV9F"
};

// Initialize Firebase
const appFirebase = initializeApp(firebaseConfig);
const db = getFirestore(appFirebase);

// Middleware to parse JSON and standard form submissions
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log every request so we can verify ngrok traffic
app.use((req, res, next) => {
    console.log(`[SERVER] ${req.method} ${req.url}`);
    next();
});

// Serve static files (HTML, CSS, etc.)
app.use(express.static(path.join(__dirname)));

// Explicitly serve footxp.html
app.get('/footxp.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'footxp.html'));
});

// Redirect the root URL to footxp.html
app.get('/', (req, res) => {
    res.redirect('/footxp.html');
});

// Route to handle account creation
app.post('/create', async (req, res) => {
    const userData = req.body;
    userData.createdAt = new Date().toISOString();
    
    const excelFile = path.join(__dirname, 'user.xlsx');
    let workbook;
    let worksheet;
    
    try {
        // Read existing file or create new workbook
        if (fs.existsSync(excelFile)) {
            workbook = XLSX.readFile(excelFile);
            worksheet = workbook.Sheets[workbook.SheetNames[0]];
        } else {
            workbook = XLSX.utils.book_new();
            worksheet = XLSX.utils.json_to_sheet([]);
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Accounts');
        }
        
        // Get existing data
        const data = XLSX.utils.sheet_to_json(worksheet) || [];
        
        // Add new user
        data.push(userData);
        
        // Write back to Excel
        worksheet = XLSX.utils.json_to_sheet(data);
        workbook.Sheets[workbook.SheetNames[0]] = worksheet;
        XLSX.writeFile(workbook, excelFile);

        // Save account to Firebase Firestore
        const userRef = await addDoc(collection(db, 'users'), userData);

        res.json({ status: 'success', message: 'Account saved to Firebase and Excel', userId: userRef.id });
    } catch (err) {
        console.error('Error saving account:', err);
        res.status(500).json({ status: 'error', message: 'Failed to save account' });
    }
});

// Route to handle sign-in (check Firebase first, then Excel if needed)
app.post('/signin', async (req, res) => {
    console.log('Signin request body:', req.body);
    const { email, password } = req.body;

    try {
        const usersQuery = query(collection(db, 'users'), where('email', '==', email));
        const snapshot = await getDocs(usersQuery);
        let firebaseUser = null;

        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.password === password) {
                firebaseUser = { id: doc.id, ...data };
            }
        });

        if (firebaseUser) {
            return res.json({ status: 'success', user: firebaseUser });
        }
    } catch (err) {
        console.error('Error checking Firebase users:', err);
    }

    const excelFile = path.join(__dirname, 'user.xlsx');
    try {
        if (!fs.existsSync(excelFile)) {
            return res.status(500).json({ status: 'error', message: 'No accounts found' });
        }
        
        const workbook = XLSX.readFile(excelFile);
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const accounts = XLSX.utils.sheet_to_json(worksheet) || [];
        
        const user = accounts.find(acc => acc.email === email && acc.password === password);
        
        if (user) {
            return res.json({ status: 'success', user });
        }

        res.status(401).json({ status: 'error', message: 'Invalid credentials' });
    } catch (err) {
        console.error('Error reading Excel:', err);
        res.status(500).json({ status: 'error', message: 'Failed to check accounts' });
    }
});

// Firebase Game Hosting API Routes

// Host a new game
app.post('/host-game', async (req, res) => {
    try {
        const { title, datetime, price, location, hostName } = req.body;

        const gameData = {
            title,
            datetime,
            price: parseInt(price),
            location: {
                lat: location.lat,
                lng: location.lng
            },
            hostName,
            status: "pending",
            createdAt: new Date().toISOString()
        };

        const docRef = await addDoc(collection(db, "games"), gameData);

        res.json({
            status: 'success',
            message: 'Game hosted successfully!',
            gameId: docRef.id
        });
    } catch (error) {
        console.error('Error hosting game:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to host game'
        });
    }
});

// Get all games (for admin)
app.get('/games', async (req, res) => {
    try {
        const snapshot = await getDocs(collection(db, "games"));

        let games = [];
        snapshot.forEach(doc => {
            games.push({ id: doc.id, ...doc.data() });
        });

        res.json(games);
    } catch (error) {
        console.error('Error getting games:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to get games'
        });
    }
});

// Get only accepted games (for public display)
app.get('/accepted-games', async (req, res) => {
    try {
        const q = query(collection(db, "games"), where("status", "==", "accepted"));
        const snapshot = await getDocs(q);

        let acceptedGames = [];
        snapshot.forEach(doc => {
            acceptedGames.push({ id: doc.id, ...doc.data() });
        });

        res.json(acceptedGames);
    } catch (error) {
        console.error('Error getting accepted games:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to get accepted games'
        });
    }
});

// Accept a game
app.post('/games/:id/accept', async (req, res) => {
    try {
        const gameRef = doc(db, "games", req.params.id);

        await updateDoc(gameRef, {
            status: "accepted",
            reviewedAt: new Date().toISOString()
        });

        res.json({
            status: 'success',
            message: 'Game accepted!'
        });
    } catch (error) {
        console.error('Error accepting game:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to accept game'
        });
    }
});

// Decline a game
app.post('/games/:id/decline', async (req, res) => {
    try {
        const gameRef = doc(db, "games", req.params.id);

        await updateDoc(gameRef, {
            status: "declined",
            reviewedAt: new Date().toISOString()
        });

        res.json({
            status: 'success',
            message: 'Game declined!'
        });
    } catch (error) {
        console.error('Error declining game:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to decline game'
        });
    }
});

// Clear all registered users (Firestore + Excel backup)
app.post('/clear-users', async (req, res) => {
    try {
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const deletePromises = [];

        usersSnapshot.forEach(docSnapshot => {
            deletePromises.push(deleteDoc(doc(db, 'users', docSnapshot.id)));
        });

        await Promise.all(deletePromises);

        const excelFile = path.join(__dirname, 'user.xlsx');
        if (fs.existsSync(excelFile)) {
            fs.unlinkSync(excelFile);
        }

        res.json({ status: 'success', message: 'All users removed from website storage.' });
    } catch (error) {
        console.error('Error clearing users:', error);
        res.status(500).json({ status: 'error', message: 'Failed to remove users.' });
    }
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
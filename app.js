import { 
    auth, database, usersRef, messagesRef, userStatusRef, typingRef,
    ref, set, get, update, onValue, onChildAdded, push, query, orderByChild,
    signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut
} from './firebase-config.js';

// DOM Elements
const authScreen = document.getElementById('auth-screen');
const chatScreen = document.getElementById('chat-screen');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const loginTab = document.getElementById('login-tab');
const registerTab = document.getElementById('register-tab');
const loginUsername = document.getElementById('login-username');
const loginPassword = document.getElementById('login-password');
const regUsername = document.getElementById('reg-username');
const regPassword = document.getElementById('reg-password');
const loginMessage = document.getElementById('login-message');
const registerMessage = document.getElementById('register-message');
const usernameCheckDiv = document.getElementById('username-check');
const usersListDiv = document.getElementById('users-list');
const messagesContainer = document.getElementById('messages-container');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const themeToggle = document.getElementById('theme-toggle');
const chatUsernameSpan = document.getElementById('chat-username');
const chatUserAvatar = document.getElementById('chat-user-avatar');
const chatUserStatusSpan = document.getElementById('chat-user-status');
const typingIndicatorDiv = document.getElementById('typing-indicator');
const navUsernameSpan = document.getElementById('nav-username');
const navProfileImg = document.getElementById('nav-profile-img');
const profilePreview = document.getElementById('profile-preview');
const userDropdown = document.getElementById('user-dropdown');
const editProfileBtn = document.getElementById('edit-profile-btn');
const logoutBtn = document.getElementById('logout-btn');
const profileModal = document.getElementById('profile-modal');
const modalProfileImg = document.getElementById('modal-profile-img');
const userBio = document.getElementById('user-bio');
const saveProfileBtn = document.getElementById('save-profile-btn');
const closeModal = document.querySelector('.close');
const searchUsers = document.getElementById('search-users');
const profilePicInput = document.getElementById('profile-pic-input');
const modalUploadBtn = document.getElementById('modal-upload-btn');
const togglePanelBtn = document.getElementById('toggle-panel-btn');
const usersPanel = document.getElementById('users-panel');

// Global
let currentUser = null;
let currentChatUser = null;
let users = {};
let usersRefListener = null;
let messagesListeners = {};
let typingTimeout = null;
let currentTheme = localStorage.getItem('theme') || 'light';

// Helpers
function showMessage(element, text, isError = true) {
    element.textContent = text;
    element.style.color = isError ? '#e53e3e' : '#38a169';
    setTimeout(() => element.textContent = '', 4000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getHours().toString().padStart(2,'0')}:${date.getMinutes().toString().padStart(2,'0')}`;
}

// Theme
function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    themeToggle.innerHTML = theme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
}
setTheme(currentTheme);
themeToggle.addEventListener('click', () => {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(currentTheme);
});

// Username check
async function isUsernameUnique(username) {
    const usernameRef = ref(database, `usernames/${username}`);
    const snapshot = await get(usernameRef);
    return !snapshot.exists();
}

regUsername.addEventListener('input', async () => {
    const username = regUsername.value.trim();
    if (username.length < 3) {
        usernameCheckDiv.textContent = 'En az 3 karakter';
        usernameCheckDiv.style.color = '#e53e3e';
        return;
    }
    const unique = await isUsernameUnique(username);
    if (unique) {
        usernameCheckDiv.textContent = '✓ Kullanılabilir';
        usernameCheckDiv.style.color = '#38a169';
    } else {
        usernameCheckDiv.textContent = '✗ Bu kullanıcı adı alınmış';
        usernameCheckDiv.style.color = '#e53e3e';
    }
});

// Login/Register
async function handleLogin(e) {
    e.preventDefault();
    const username = loginUsername.value.trim();
    const password = loginPassword.value.trim();
    if (!username || !password) return;
    try {
        const email = `${username}@chatplus.local`;
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const userRef = ref(database, `users/${userCredential.user.uid}`);
        const snapshot = await get(userRef);
        if (snapshot.exists()) {
            currentUser = { uid: userCredential.user.uid, ...snapshot.val() };
            await update(ref(database, `status/${currentUser.uid}`), { online: true, lastSeen: Date.now() });
            await update(ref(database, `users/${currentUser.uid}`), { online: true, lastSeen: Date.now() });
            showMessage(loginMessage, 'Giriş başarılı!', false);
            showChatScreen();
            loadUsers();
        } else throw new Error('Kullanıcı verisi yok');
    } catch (error) {
        showMessage(loginMessage, 'Geçersiz kullanıcı adı/şifre');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const username = regUsername.value.trim();
    const password = regPassword.value.trim();
    if (username.length < 3 || password.length < 6) {
        showMessage(registerMessage, 'Kullanıcı adı 3, şifre 6 karakter olmalı');
        return;
    }
    if (!await isUsernameUnique(username)) {
        showMessage(registerMessage, 'Kullanıcı adı alınmış');
        return;
    }
    try {
        const email = `${username}@chatplus.local`;
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        await set(ref(database, `users/${user.uid}`), {
            uid: user.uid, username: username, email: email,
            photoURL: '', bio: '', createdAt: Date.now(), online: true, lastSeen: Date.now()
        });
        await set(ref(database, `usernames/${username}`), user.uid);
        await set(ref(database, `status/${user.uid}`), { online: true, lastSeen: Date.now() });
        showMessage(registerMessage, 'Kayıt başarılı! Giriş yapın.', false);
        loginTab.click();
    } catch (error) {
        showMessage(registerMessage, error.message);
    }
}

loginForm.addEventListener('submit', handleLogin);
registerForm.addEventListener('submit', handleRegister);

loginTab.addEventListener('click', () => {
    loginTab.classList.add('active'); registerTab.classList.remove('active');
    loginForm.classList.add('active'); registerForm.classList.remove('active');
});
registerTab.addEventListener('click', () => {
    registerTab.classList.add('active'); loginTab.classList.remove('active');
    registerForm.classList.add('active'); loginForm.classList.remove('active');
});

function showChatScreen() {
    authScreen.classList.remove('active');
    chatScreen.classList.add('active');
}

// Load users
async function loadUsers() {
    if (usersRefListener) usersRefListener();
    usersRefListener = onValue(usersRef, (snapshot) => {
        users = {};
        snapshot.forEach((childSnapshot) => {
            const user = childSnapshot.val();
            if (user.uid !== currentUser?.uid) {
                users[user.uid] = user;
            }
        });
        renderUsersList();
    });
}

function renderUsersList() {
    const searchTerm = searchUsers.value.toLowerCase();
    const filtered = Object.values(users).filter(u => u.username.toLowerCase().includes(searchTerm));
    usersListDiv.innerHTML = '';
    filtered.forEach(user => {
        const div = document.createElement('div');
        div.className = `user-item ${currentChatUser?.uid === user.uid ? 'active' : ''}`;
        div.innerHTML = `
            <div style="position:relative;">
                <img src="${user.photoURL || 'https://via.placeholder.com/50'}" class="user-avatar">
                <div class="online-dot" style="background: ${user.online ? '#4caf50' : '#9e9e9e'};"></div>
            </div>
            <div class="user-info">
                <div class="user-name">${escapeHtml(user.username)}</div>
                <div class="user-last-message">${escapeHtml(user.bio || 'Merhaba!')}</div>
            </div>
            <div class="user-time">${user.lastSeen ? formatDate(user.lastSeen) : ''}</div>
        `;
        div.addEventListener('click', () => {
            currentChatUser = user;
            renderUsersList();
            loadMessages(currentChatUser.uid);
            updateChatHeader();
        });
        usersListDiv.appendChild(div);
    });
}

function updateChatHeader() {
    if (currentChatUser) {
        chatUsernameSpan.textContent = currentChatUser.username;
        chatUserAvatar.src = currentChatUser.photoURL || 'https://via.placeholder.com/45';
        chatUserStatusSpan.textContent = currentChatUser.online ? 'Çevrimiçi' : `Son görülme: ${formatDate(currentChatUser.lastSeen)}`;
    } else {
        chatUsernameSpan.textContent = 'Bir sohbet seçin';
        chatUserAvatar.src = 'https://via.placeholder.com/45';
        chatUserStatusSpan.textContent = '';
    }
}

// Messages
async function loadMessages(chatUserId) {
    if (messagesListeners[chatUserId]) messagesListeners[chatUserId]();
    const chatMessagesRef = ref(database, `messages/${currentUser.uid}/${chatUserId}`);
    const messagesQuery = query(chatMessagesRef, orderByChild('timestamp'));
    messagesContainer.innerHTML = '';
    messagesListeners[chatUserId] = onChildAdded(messagesQuery, (snapshot) => {
        const msg = snapshot.val();
        displayMessage(msg);
        if (msg.receiverId === currentUser.uid && !msg.read) {
            markMessageAsRead(msg.id, chatUserId);
        }
    });
}

function displayMessage(msg) {
    const isSent = msg.senderId === currentUser.uid;
    const div = document.createElement('div');
    div.className = `message ${isSent ? 'sent' : 'received'}`;
    let statusHtml = '';
    if (isSent) {
        statusHtml = `<div class="message-status ${msg.read ? 'read' : 'sent'}">${msg.read ? '✓✓✓' : '✓'}</div>`;
    }
    div.innerHTML = `
        <div class="message-content">${escapeHtml(msg.text)}</div>
        <div class="message-info">
            <span class="message-time">${formatDate(msg.timestamp)}</span>
            ${statusHtml}
        </div>
    `;
    messagesContainer.appendChild(div);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

async function sendMessage() {
    const text = messageInput.value.trim();
    if (!text || !currentChatUser) return;
    const msgId = push(ref(database, 'temp')).key;
    const msgData = {
        id: msgId, text: text, senderId: currentUser.uid, receiverId: currentChatUser.uid,
        timestamp: Date.now(), read: false, delivered: false
    };
    await set(ref(database, `messages/${currentUser.uid}/${currentChatUser.uid}/${msgId}`), msgData);
    await set(ref(database, `messages/${currentChatUser.uid}/${currentUser.uid}/${msgId}`), msgData);
    messageInput.value = '';
}

async function markMessageAsRead(msgId, chatUserId) {
    const msgRef = ref(database, `messages/${chatUserId}/${currentUser.uid}/${msgId}`);
    await update(msgRef, { read: true });
}

sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });

// Typing indicator
async function sendTyping() {
    if (!currentChatUser) return;
    await set(ref(database, `typing/${currentChatUser.uid}`), { [currentUser.uid]: true });
    if (typingTimeout) clearTimeout(typingTimeout);
    typingTimeout = setTimeout(async () => {
        await set(ref(database, `typing/${currentChatUser.uid}`), { [currentUser.uid]: false });
    }, 1500);
}

messageInput.addEventListener('input', () => { sendTyping(); });

function listenTyping() {
    const typingListener = ref(database, `typing/${currentUser.uid}`);
    onValue(typingListener, (snapshot) => {
        if (!currentChatUser) return;
        const typingUsers = snapshot.val() || {};
        if (typingUsers[currentChatUser.uid]) {
            typingIndicatorDiv.innerHTML = '<i class="fas fa-ellipsis-h"></i> Yazıyor...';
        } else {
            typingIndicatorDiv.innerHTML = '';
        }
    });
}

// Profile photo with ImgBB
async function uploadToImgBB(file) {
    const formData = new FormData();
    formData.append('image', file);
    const IMGBB_API_KEY = '760e2c6b6d8a6b3e9f4c8d2a1b5c7d3e'; // Kendi API key'inle değiştir
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
        method: 'POST',
        body: formData
    });
    const data = await response.json();
    if (data.success) return data.data.url;
    else throw new Error('ImgBB yükleme hatası');
}

async function updateProfilePhoto(file) {
    try {
        const imageUrl = await uploadToImgBB(file);
        await update(ref(database, `users/${currentUser.uid}`), { photoURL: imageUrl });
        currentUser.photoURL = imageUrl;
        navProfileImg.src = imageUrl;
        chatUserAvatar.src = imageUrl;
        modalProfileImg.src = imageUrl;
        showMessage(loginMessage, 'Fotoğraf güncellendi!', false);
    } catch (err) {
        console.error(err);
        showMessage(loginMessage, 'Fotoğraf yüklenemedi');
    }
}

profilePicInput.addEventListener('change', async (e) => {
    if (e.target.files[0]) await updateProfilePhoto(e.target.files[0]);
});
modalUploadBtn.addEventListener('click', () => { profilePicInput.click(); });

// Profile edit
async function saveProfile() {
    const bio = userBio.value.trim();
    await update(ref(database, `users/${currentUser.uid}`), { bio });
    currentUser.bio = bio;
    profileModal.style.display = 'none';
    renderUsersList();
}

editProfileBtn.addEventListener('click', () => {
    modalProfileImg.src = currentUser.photoURL || 'https://via.placeholder.com/100';
    userBio.value = currentUser.bio || '';
    profileModal.style.display = 'block';
});
closeModal.addEventListener('click', () => { profileModal.style.display = 'none'; });
saveProfileBtn.addEventListener('click', saveProfile);

// Logout
async function logout() {
    await update(ref(database, `status/${currentUser.uid}`), { online: false, lastSeen: Date.now() });
    await update(ref(database, `users/${currentUser.uid}`), { online: false, lastSeen: Date.now() });
    await signOut(auth);
    authScreen.classList.add('active');
    chatScreen.classList.remove('active');
    currentUser = null;
    currentChatUser = null;
    if (usersRefListener) usersRefListener();
    Object.values(messagesListeners).forEach(l => l());
}
logoutBtn.addEventListener('click', logout);

// Auth state
onAuthStateChanged(auth, async (user) => {
    if (user) {
        const snap = await get(ref(database, `users/${user.uid}`));
        if (snap.exists()) {
            currentUser = snap.val();
            navUsernameSpan.textContent = currentUser.username;
            navProfileImg.src = currentUser.photoURL || 'https://via.placeholder.com/40';
            await update(ref(database, `status/${currentUser.uid}`), { online: true, lastSeen: Date.now() });
            await update(ref(database, `users/${currentUser.uid}`), { online: true, lastSeen: Date.now() });
            loadUsers();
            listenTyping();
            authScreen.classList.remove('active');
            chatScreen.classList.add('active');
        }
    } else {
        if (currentUser) logout();
    }
});

// Mobile panel
togglePanelBtn.addEventListener('click', () => {
    usersPanel.classList.toggle('open');
});

// Dropdown
profilePreview.addEventListener('click', () => {
    userDropdown.classList.toggle('show');
});
window.addEventListener('click', (e) => {
    if (!profilePreview.contains(e.target)) userDropdown.classList.remove('show');
});

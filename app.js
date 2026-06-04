// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDHMzpSpyH_EfxlJDSXgqo4brVnyFjRBvo",
    authDomain: "kpssprogram-ea4a1.firebaseapp.com",
    projectId: "kpssprogram-ea4a1",
    storageBucket: "kpssprogram-ea4a1.firebasestorage.app",
    messagingSenderId: "1001885971833",
    appId: "1:1001885971833:web:38bb3be9d0c521560e6ba8",
    measurementId: "G-R7FY4HEHGQ"
};

// Initialize Firebase via Compat SDK (exposed globally on window)
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Application State
let currentUser = null;
let userRole = "user";
let currentView = "view-dashboard";
let weeklyChart = null;

// Flashcards State
let flashcardsList = [];
let currentCardIndex = 0;

// Default Lessons Setup (in case Firestore is empty)
const DEFAULT_LESSONS = {
    tarih: { name: "Tarih", critical_subjects: ["İslamiyet Öncesi Türk Tarihi", "Osmanlı Devleti Kuruluş ve Yükselme", "Milli Mücadele Dönemi"] },
    cografya: { name: "Coğrafya", critical_subjects: ["Türkiye'nin Coğrafi Konumu", "Türkiye'nin Yerşekilleri", "Türkiye'de İklim ve Bitki Örtüsü"] },
    turkce: { name: "Türkçe", critical_subjects: ["Sözcükte ve Cümlede Anlam", "Paragrafta Anlam", "Dil Bilgisi ve Yazım Kuralları"] },
    matematik: { name: "Matematik", critical_subjects: ["Sayılar ve Cebir", "Problemler (Yaş, İşçi, Hız vb.)", "Temel Geometri"] },
    anayasa: { name: "Vatandaşlık / Güncel", critical_subjects: ["Hukukun Temel Kavramları", "Anayasa Tarihi ve Yasama", "Güncel Bilgiler ve Gelişmeler"] }
};

// Default Books Setup (in case Firestore is empty)
const DEFAULT_BOOKS = [
    {
        title: "2026 KPSS Tarih Soru Bankası",
        author: "Benim Hocam Yayınları",
        image_url: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=300",
        url: "https://www.google.com"
    },
    {
        title: "2026 KPSS Coğrafya Soru Bankası",
        author: "Pegem Akademi",
        image_url: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=300",
        url: "https://www.google.com"
    },
    {
        title: "2026 KPSS Vatandaşlık Konu Anlatımı",
        author: "Kozmik Oda Yayıncılık",
        image_url: "https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?auto=format&fit=crop&q=80&w=300",
        url: "https://www.google.com"
    }
];

// ==========================================================================
// TOAST NOTIFICATIONS
// ==========================================================================
function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    let icon = "fa-check-circle";
    if (type === "danger") icon = "fa-exclamation-circle";
    if (type === "warning") icon = "fa-exclamation-triangle";

    toast.innerHTML = `
        <i class="fa-solid ${icon}"></i>
        <span>${message}</span>
    `;
    container.appendChild(toast);

    // Animate in
    setTimeout(() => toast.classList.add("show"), 10);

    // Auto remove
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Show/Hide global loading overlay
function setLoading(isLoading) {
    const loader = document.getElementById("loading-overlay");
    if (isLoading) {
        loader.classList.remove("hidden");
        loader.classList.add("active");
    } else {
        loader.classList.remove("active");
        loader.classList.add("hidden");
    }
}

// ==========================================================================
// AUTHENTICATION LOGIC
// ==========================================================================
auth.onAuthStateChanged(async (user) => {
    setLoading(true);
    if (user) {
        currentUser = user;
        // Fetch or create user document in Firestore to find role
        const userDocRef = db.collection("users").doc(user.uid);
        let userSnap = await userDocRef.get();

        if (!userSnap.exists) {
            // User registered but doc wasn't created yet
            const defaultDoc = {
                email: user.email,
                username: user.displayName || user.email.split("@")[0],
                role: "user"
            };
            await userDocRef.set(defaultDoc);
            userRole = "user";
            document.getElementById("user-display-name").textContent = defaultDoc.username;
        } else {
            const userData = userSnap.data();
            userRole = userData.role || "user";
            document.getElementById("user-display-name").textContent = userData.username || user.displayName || "Aday";
        }

        // Display role visually
        document.getElementById("user-display-role").textContent = userRole === "admin" ? "Yönetici" : "Öğrenci";
        document.getElementById("welcome-username").textContent = document.getElementById("user-display-name").textContent;

        // Handle admin panel menu option visibility
        const adminMenu = document.getElementById("menu-item-admin");
        if (userRole === "admin") {
            adminMenu.classList.remove("hidden");
        } else {
            adminMenu.classList.add("hidden");
            // If trying to access admin panel, kick back to dashboard
            if (currentView === "view-admin") {
                navigateTo("view-dashboard");
            }
        }

        // Initialize App Data
        await initializeAppData();

        // Show app dashboard and hide auth screen
        document.getElementById("view-auth").classList.add("hidden");
        document.getElementById("app-layout").classList.remove("hidden");

        // Set date in header
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        document.getElementById("header-date").textContent = new Date().toLocaleDateString('tr-TR', options);

    } else {
        // Reset state
        currentUser = null;
        userRole = "user";
        document.getElementById("app-layout").classList.add("hidden");
        document.getElementById("view-auth").classList.remove("hidden");
        switchAuthTab('login');
    }
    setLoading(false);
});

// Tab Switching on Auth Page
window.switchAuthTab = function (tab) {
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
    const loginBtn = document.getElementById("tab-login-btn");
    const registerBtn = document.getElementById("tab-register-btn");
    const authSubtitle = document.getElementById("auth-subtitle");

    if (tab === 'login') {
        loginForm.classList.remove("hidden");
        registerForm.classList.add("hidden");
        loginBtn.classList.add("active");
        registerBtn.classList.remove("active");
        authSubtitle.textContent = "Hedeflerinize bir adım daha yaklaşın";
    } else {
        loginForm.classList.add("hidden");
        registerForm.classList.remove("hidden");
        loginBtn.classList.remove("active");
        registerBtn.classList.add("active");
        authSubtitle.textContent = "Yeni bir hesap oluşturarak hedefinize başlayın";
    }
};

// Login Form Submit
document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    setLoading(true);
    try {
        await auth.signInWithEmailAndPassword(email, password);
        showToast("Başarıyla giriş yapıldı!");
    } catch (error) {
        let errorMsg = "Giriş yapılamadı. Bilgilerinizi kontrol edin.";
        if (error.code === "auth/invalid-credential" || error.code === "auth/user-not-found" || error.code === "auth/wrong-password") {
            errorMsg = "E-posta veya şifre hatalı.";
        }
        showToast(errorMsg, "danger");
        setLoading(false);
    }
});

// Register Form Submit
document.getElementById("register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("register-username").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const password = document.getElementById("register-password").value;

    if (password.length < 6) {
        showToast("Şifre en az 6 karakter olmalıdır.", "warning");
        return;
    }

    setLoading(true);
    try {
        const userCred = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCred.user;

        // Update Firebase Auth profile
        await user.updateProfile({ displayName: username });

        // Save to Firestore
        await db.collection("users").doc(user.uid).set({
            email: email,
            username: username,
            role: "user"
        });

        showToast("Kayıt başarıyla tamamlandı!");
    } catch (error) {
        let errorMsg = "Kayıt sırasında bir hata oluştu.";
        if (error.code === "auth/email-already-in-use") {
            errorMsg = "Bu e-posta adresi zaten kullanımda.";
        }
        showToast(errorMsg, "danger");
        setLoading(false);
    }
});

// Logout Action
document.getElementById("logout-btn").addEventListener("click", async () => {
    setLoading(true);
    try {
        await auth.signOut();
        showToast("Güvenli çıkış yapıldı.");
    } catch (error) {
        showToast("Çıkış yapılırken bir hata oluştu.", "danger");
        setLoading(false);
    }
});


// ==========================================================================
// SPA CLIENT ROUTER
// ==========================================================================
window.navigateTo = function (targetId) {
    if (targetId === "view-admin" && userRole !== "admin") {
        showToast("Bu alana erişim yetkiniz yok!", "danger");
        return;
    }

    // Hide current view
    document.getElementById(currentView).classList.add("hidden");

    // Update active link styling
    document.querySelectorAll(".menu-link").forEach(link => {
        link.classList.remove("active");
        if (link.getAttribute("data-target") === targetId) {
            link.classList.add("active");
        }
    });

    // Show target view
    const targetElement = document.getElementById(targetId);
    targetElement.classList.remove("hidden");
    currentView = targetId;

    // Update Page Header Title
    const titles = {
        "view-dashboard": "Ana Sayfa",
        "view-questions": "Soru Girişi & Analiz",
        "view-flashcards": "Bilgi Kartları",
        "view-books": "Önerilen Kitaplar",
        "view-admin": "Yönetim Paneli"
    };
    document.getElementById("page-title").textContent = titles[targetId] || "KPSS Takip";

    // Trigger view-specific dynamic updates
    if (targetId === "view-questions") {
        renderWeeklyChart();
    } else if (targetId === "view-flashcards") {
        loadFlashcards();
    } else if (targetId === "view-dashboard") {
        renderDashboardStats();
        loadDailyQuestion();
    } else if (targetId === "view-admin") {
        loadAdminBooks();
        loadAdminDailyQuestions();
        // Set default date to today
        const dqDateInput = document.getElementById("dq-date");
        if (dqDateInput && !dqDateInput.value) {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            dqDateInput.value = `${yyyy}-${mm}-${dd}`;
        }
        // Reset selectors
        document.getElementById("admin-card-lesson").value = "";
        document.getElementById("admin-cards-list").innerHTML = '<p class="empty-list-text">Önce ders seçiniz.</p>';
        document.getElementById("admin-lesson-id").value = "";
        document.getElementById("admin-subjects-list").innerHTML = '<p class="empty-list-text">Önce ders seçiniz.</p>';
    }

    // Close sidebar on mobile
    document.querySelector(".sidebar").classList.remove("active");
};

// Toggle mobile sidebar
document.getElementById("sidebar-open").addEventListener("click", () => {
    document.querySelector(".sidebar").classList.add("active");
});
document.getElementById("sidebar-close").addEventListener("click", () => {
    document.querySelector(".sidebar").classList.remove("active");
});


// ==========================================================================
// BUSINESS LOGIC & DATA SYNCHRONIZATION
// ==========================================================================
async function initializeAppData() {
    // 1. Seed Default Lessons in database if none exist
    for (const key of Object.keys(DEFAULT_LESSONS)) {
        const lessonRef = db.collection("lessons").doc(key);
        const snap = await lessonRef.get();
        if (!snap.exists) {
            await lessonRef.set(DEFAULT_LESSONS[key]);
        }
    }

    // 2. Seed default books if books collection is completely empty
    const booksColRef = db.collection("books");
    const bookSnap = await booksColRef.limit(1).get();
    if (bookSnap.empty) {
        for (const book of DEFAULT_BOOKS) {
            await booksColRef.add(book);
        }
    }

    // Load books list
    await loadBooksList();

    // Set question entry date default to today's local date
    const dateInput = document.getElementById("question-date");
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dateInput.value = `${yyyy}-${mm}-${dd}`;

    // Load dashboard stats
    await renderDashboardStats();
    // Load today's daily question
    await loadDailyQuestion();
}

// 1. Load critical subjects & stats in Dashboard
async function renderDashboardStats() {
    if (!currentUser) return;

    // Fetch critical subjects for each lesson from DB
    const listContainer = document.getElementById("critical-subjects-list");
    listContainer.innerHTML = "";

    let totalCriticalCount = 0;
    try {
        const lessonsSnap = await db.collection("lessons").get();
        lessonsSnap.forEach((docSnap) => {
            const lesson = docSnap.data();
            const id = docSnap.id;
            const subjects = lesson.critical_subjects || [];
            totalCriticalCount += subjects.length;

            const row = document.createElement("div");
            row.className = "subject-row";
            row.innerHTML = `
                <div class="subject-row-header">
                    <span>${lesson.name || id}</span>
                    <span class="text-accent">${subjects.length} Konu</span>
                </div>
                <div class="subject-tags">
                    ${subjects.map(s => `<span class="subject-tag">${s}</span>`).join("")}
                </div>
            `;
            listContainer.appendChild(row);
        });
    } catch (err) {
        listContainer.innerHTML = `<div class="error-text">Veriler yüklenirken hata oluştu.</div>`;
    }

    document.getElementById("stat-critical-count").textContent = `${totalCriticalCount} aktif konu`;

    // Fetch Total Questions Solved
    try {
        const qSnap = await db.collection("question_logs").where("user_id", "==", currentUser.uid).get();

        let totalQuestions = 0;
        let todayQuestions = 0;

        // Find today's date string
        const todayStr = new Date().toISOString().split("T")[0];

        qSnap.forEach(d => {
            const data = d.data();
            const count = Number(data.count) || 0;
            totalQuestions += count;
            if (data.date === todayStr) {
                todayQuestions += count;
            }
        });

        document.getElementById("stat-total-questions").textContent = `${totalQuestions} soru`;
        document.getElementById("stat-today-questions").textContent = `${todayQuestions} soru`;

    } catch (err) {
        console.error("Dashboard stats query error:", err);
    }
}

// 2. Question Log form submit
document.getElementById("question-log-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const lessonId = document.getElementById("question-lesson").value;
    const count = parseInt(document.getElementById("question-count").value, 10);
    const date = document.getElementById("question-date").value;

    if (!lessonId || isNaN(count) || count <= 0 || !date) {
        showToast("Lütfen tüm alanları doğru şekilde doldurun.", "warning");
        return;
    }

    setLoading(true);
    try {
        // Query to check if same user logged this lesson on this exact date
        const existingSnap = await db.collection("question_logs")
            .where("user_id", "==", currentUser.uid)
            .where("lesson_id", "==", lessonId)
            .where("date", "==", date)
            .get();

        if (!existingSnap.empty) {
            // Document already exists, update count
            const docId = existingSnap.docs[0].id;
            const currentCount = existingSnap.docs[0].data().count || 0;
            await db.collection("question_logs").doc(docId).update({
                count: currentCount + count
            });
        } else {
            // Create new record
            await db.collection("question_logs").add({
                user_id: currentUser.uid,
                lesson_id: lessonId,
                count: count,
                date: date,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }

        showToast("Soru girişi başarıyla kaydedildi!");
        document.getElementById("question-count").value = "";

        // Refresh chart
        await renderWeeklyChart();

    } catch (error) {
        showToast("Kaydedilirken hata oluştu.", "danger");
        console.error("Firestore logging error:", error);
    }
    setLoading(false);
});

// 3. Render Chart.js dynamic weekly performance
async function renderWeeklyChart() {
    if (!currentUser) return;

    // Get last 7 days starting from today backwards
    const dateLabels = [];
    const dateStrings = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const formattedDate = `${yyyy}-${mm}-${dd}`;
        dateStrings.push(formattedDate);

        // Human label for display
        const displayLabel = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
        dateLabels.push(displayLabel);
    }

    // Fetch logs for the past 7 days
    try {
        const snap = await db.collection("question_logs")
            .where("user_id", "==", currentUser.uid)
            .where("date", "in", dateStrings)
            .get();

        // Initialize sums per date
        const sumsByDate = {};
        dateStrings.forEach(ds => sumsByDate[ds] = 0);

        snap.forEach(docSnap => {
            const data = docSnap.data();
            if (sumsByDate[data.date] !== undefined) {
                sumsByDate[data.date] += Number(data.count) || 0;
            }
        });

        const chartData = dateStrings.map(ds => sumsByDate[ds]);

        // Clear previous chart if it exists
        if (weeklyChart) {
            weeklyChart.destroy();
        }

        // Draw the Chart
        const ctx = document.getElementById("weekly-chart").getContext("2d");
        weeklyChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: dateLabels,
                datasets: [{
                    label: 'Çözülen Soru Sayısı',
                    data: chartData,
                    backgroundColor: 'rgba(255, 109, 0, 0.65)',
                    borderColor: '#ff6d00',
                    borderWidth: 2,
                    borderRadius: 6,
                    hoverBackgroundColor: 'rgba(255, 145, 0, 0.8)',
                    hoverBorderColor: '#ff9100'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: {
                            color: '#1f2937',
                            font: { family: 'Outfit', size: 12 }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: 'rgba(0, 0, 0, 0.05)' },
                        ticks: { color: '#6b7280', font: { family: 'Outfit' } }
                    },
                    y: {
                        grid: { color: 'rgba(0, 0, 0, 0.05)' },
                        ticks: { color: '#6b7280', font: { family: 'Outfit' } },
                        beginAtZero: true
                    }
                }
            }
        });

    } catch (err) {
        console.error("Chart generation error:", err);
    }
}

// ==========================================================================
// FLASHCARDS SYSTEM
// ==========================================================================
const cardElement = document.getElementById("main-flashcard");
cardElement.addEventListener("click", () => {
    cardElement.classList.toggle("flipped");
});

document.getElementById("flip-card-btn").addEventListener("click", () => {
    cardElement.classList.toggle("flipped");
});

document.getElementById("flashcard-lesson-select").addEventListener("change", loadFlashcards);

async function loadFlashcards() {
    const selectedLesson = document.getElementById("flashcard-lesson-select").value;

    // Always start flipped side reset
    cardElement.classList.remove("flipped");

    try {
        const snap = await db.collection("flashcards").where("lesson_id", "==", selectedLesson).get();

        flashcardsList = [];
        snap.forEach(d => {
            flashcardsList.push({ id: d.id, ...d.data() });
        });

        currentCardIndex = 0;
        updateCardUI();

    } catch (err) {
        showToast("Kartlar yüklenemedi.", "danger");
        console.error(err);
    }
}

function updateCardUI() {
    const frontText = document.getElementById("flashcard-front-text");
    const backText = document.getElementById("flashcard-back-text");
    const progressText = document.getElementById("deck-progress");

    if (flashcardsList.length === 0) {
        frontText.textContent = "Bu ders için henüz bilgi kartı bulunmuyor.";
        backText.textContent = "Admin panelinden yeni bir kart ekleyebilirsiniz.";
        progressText.textContent = "Kart 0 / 0";
        return;
    }

    const currentCard = flashcardsList[currentCardIndex];
    frontText.textContent = currentCard.front;
    backText.textContent = currentCard.back;
    progressText.textContent = `Kart ${currentCardIndex + 1} / ${flashcardsList.length}`;
}

// Flashcard deck controls
document.getElementById("prev-card-btn").addEventListener("click", () => {
    if (flashcardsList.length === 0) return;
    cardElement.classList.remove("flipped");
    setTimeout(() => {
        currentCardIndex = (currentCardIndex - 1 + flashcardsList.length) % flashcardsList.length;
        updateCardUI();
    }, 150);
});

document.getElementById("next-card-btn").addEventListener("click", () => {
    if (flashcardsList.length === 0) return;
    cardElement.classList.remove("flipped");
    setTimeout(() => {
        currentCardIndex = (currentCardIndex + 1) % flashcardsList.length;
        updateCardUI();
    }, 150);
});


// ==========================================================================
// BOOKS CATALOG SYSTEM
// ==========================================================================
async function loadBooksList() {
    const grid = document.getElementById("books-grid");
    grid.innerHTML = "";

    try {
        const snap = await db.collection("books").get();

        if (snap.empty) {
            grid.innerHTML = `<div class="loading-placeholder">Henüz kayıtlı kitap bulunamadı.</div>`;
            return;
        }

        snap.forEach(docSnap => {
            const book = docSnap.data();
            const card = document.createElement("div");
            card.className = "book-card";
            card.innerHTML = `
                <div class="book-image">
                    <img src="${book.image_url}" alt="${book.title}" onerror="this.src='https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=300'">
                </div>
                <div class="book-info">
                    <h4>${book.title}</h4>
                    <p>${book.author}</p>
                    <a href="${book.url}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-block">
                        İncele / Satın Al <i class="fa-solid fa-up-right-from-square"></i>
                    </a>
                </div>
            `;
            grid.appendChild(card);
        });

    } catch (err) {
        grid.innerHTML = `<div class="error-text">Kitap listesi alınırken hata oluştu.</div>`;
        console.error(err);
    }
}


// ==========================================================================
// ADMIN DASHBOARD FORM HANDLERS
// ==========================================================================

// ==========================================================================
// ADMIN DASHBOARD FORM HANDLERS & DELETION
// ==========================================================================

// --- 1. Bilgi Kartı (Flashcard) Yönetimi ---

// Ders Seçildiğinde Kartları Yükle
document.getElementById("admin-card-lesson").addEventListener("change", (e) => {
    loadAdminCards(e.target.value);
});

// Kartları Listeleme
async function loadAdminCards(lessonId) {
    const listContainer = document.getElementById("admin-cards-list");
    if (!lessonId) {
        listContainer.innerHTML = '<p class="empty-list-text">Önce ders seçiniz.</p>';
        return;
    }
    listContainer.innerHTML = '<p class="empty-list-text">Kartlar yükleniyor...</p>';

    try {
        const snap = await db.collection("flashcards").where("lesson_id", "==", lessonId).get();
        if (snap.empty) {
            listContainer.innerHTML = '<p class="empty-list-text">Bu derse ait kart bulunamadı.</p>';
            return;
        }

        listContainer.innerHTML = "";
        snap.forEach(docSnap => {
            const card = docSnap.data();
            const cardId = docSnap.id;

            const row = document.createElement("div");
            row.className = "admin-item-row";
            row.innerHTML = `
                <span title="${card.front} | ${card.back}">${card.front.substring(0, 35)}${card.front.length > 35 ? '...' : ''}</span>
                <button class="btn-delete-icon" onclick="deleteAdminCard('${cardId}', '${lessonId}')" title="Kartı Sil">
                    <i class="fa-solid fa-trash-can"></i> Sil
                </button>
            `;
            listContainer.appendChild(row);
        });
    } catch (err) {
        listContainer.innerHTML = '<p class="empty-list-text">Yüklenirken hata oluştu.</p>';
        console.error(err);
    }
}
window.deleteAdminCard = async function (cardId, lessonId) {
    if (!confirm("Bu bilgi kartını silmek istediğinize emin misiniz?")) return;
    setLoading(true);
    try {
        await db.collection("flashcards").doc(cardId).delete();
        showToast("Bilgi kartı başarıyla silindi.");
        await loadAdminCards(lessonId);
        // Refresh flashcards deck if viewing it
        if (currentView === "view-flashcards") {
            await loadFlashcards();
        }
    } catch (err) {
        showToast("Kart silinemedi.", "danger");
        console.error(err);
    }
    setLoading(false);
}

// Yeni Bilgi Kartı Ekleme Formu
document.getElementById("admin-flashcard-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (userRole !== "admin") return;

    const lessonId = document.getElementById("admin-card-lesson").value;
    const front = document.getElementById("admin-card-front").value.trim();
    const back = document.getElementById("admin-card-back").value.trim();

    if (!lessonId || !front || !back) {
        showToast("Lütfen tüm alanları doldurun.", "warning");
        return;
    }

    setLoading(true);
    try {
        await db.collection("flashcards").add({
            lesson_id: lessonId,
            front: front,
            back: back,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast("Yeni bilgi kartı başarıyla eklendi!");
        document.getElementById("admin-card-front").value = "";
        document.getElementById("admin-card-back").value = "";

        // Yenile
        await loadAdminCards(lessonId);
    } catch (err) {
        showToast("Kart eklenirken bir hata oluştu.", "danger");
        console.error(err);
    }
    setLoading(false);
});


// --- 2. Kitap Önerileri Yönetimi ---

// Kitapları Listeleme
async function loadAdminBooks() {
    const listContainer = document.getElementById("admin-books-list");
    listContainer.innerHTML = '<p class="empty-list-text">Kitaplar yükleniyor...</p>';

    try {
        const snap = await db.collection("books").get();
        if (snap.empty) {
            listContainer.innerHTML = '<p class="empty-list-text">Kayıtlı kitap bulunamadı.</p>';
            return;
        }

        listContainer.innerHTML = "";
        snap.forEach(docSnap => {
            const book = docSnap.data();
            const bookId = docSnap.id;

            const row = document.createElement("div");
            row.className = "admin-item-row";
            row.innerHTML = `
                <span>${book.title} (${book.author})</span>
                <button class="btn-delete-icon" onclick="deleteAdminBook('${bookId}')" title="Kitabı Sil">
                    <i class="fa-solid fa-trash-can"></i> Sil
                </button>
            `;
            listContainer.appendChild(row);
        });
    } catch (err) {
        listContainer.innerHTML = '<p class="empty-list-text">Yüklenirken hata oluştu.</p>';
        console.error(err);
    }
}
window.loadAdminBooks = loadAdminBooks;

window.deleteAdminBook = async function (bookId) {
    if (!confirm("Bu kitabı listeden kaldırmak istediğinize emin misiniz?")) return;
    setLoading(true);
    try {
        await db.collection("books").doc(bookId).delete();
        showToast("Kitap başarıyla silindi.");
        await loadAdminBooks();
        await loadBooksList();
    } catch (err) {
        showToast("Kitap silinemedi.", "danger");
        console.error(err);
    }
    setLoading(false);
}

// Kitap Görseli - Dosyadan base64'e çevir
let adminBookImageBase64 = "";

document.getElementById("admin-book-image-file").addEventListener("change", function (e) {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 500 * 1024) {
        showToast("Görsel 500 KB'dan küçük olmalıdır.", "warning");
        this.value = "";
        adminBookImageBase64 = "";
        return;
    }

    const reader = new FileReader();
    reader.onload = function (event) {
        adminBookImageBase64 = event.target.result; // base64 data URL
        const previewContainer = document.getElementById("book-image-preview-container");
        previewContainer.innerHTML = `
            <img src="${adminBookImageBase64}" alt="Önizleme" style="max-width:100%; max-height:120px; border-radius:8px; object-fit:contain;">
            <small style="display:block;margin-top:6px;color:var(--success-color)"><i class="fa-solid fa-check"></i> ${file.name}</small>
        `;
    };
    reader.readAsDataURL(file);
});

// Önerilen Kitap Ekleme Formu
document.getElementById("admin-book-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (userRole !== "admin") return;

    const title = document.getElementById("admin-book-title").value.trim();
    const author = document.getElementById("admin-book-author").value.trim();
    const url = document.getElementById("admin-book-url").value.trim();

    if (!title || !author || !adminBookImageBase64 || !url) {
        showToast("Lütfen tüm alanları doldurun ve bir görsel seçin.", "warning");
        return;
    }

    setLoading(true);
    try {
        await db.collection("books").add({
            title,
            author,
            image_url: adminBookImageBase64,
            url,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast("Önerilen kitap başarıyla eklendi!");
        document.getElementById("admin-book-title").value = "";
        document.getElementById("admin-book-author").value = "";
        document.getElementById("admin-book-url").value = "";
        document.getElementById("admin-book-image-file").value = "";
        adminBookImageBase64 = "";
        document.getElementById("book-image-preview-container").innerHTML = `
            <i class="fa-solid fa-cloud-arrow-up"></i>
            <span>Resim seçmek için tıklayın</span>
            <small>PNG, JPG, WEBP desteklenir</small>
        `;

        // Yenile
        await loadAdminBooks();
        await loadBooksList();
    } catch (err) {
        showToast("Kitap eklenirken bir hata oluştu.", "danger");
        console.error(err);
    }
    setLoading(false);
});


// --- 3. Ders Konuları Yönetimi ---

// Ders Seçildiğinde Konuları Yükle
document.getElementById("admin-lesson-id").addEventListener("change", (e) => {
    loadAdminSubjects(e.target.value);
});

// Konuları Listeleme
async function loadAdminSubjects(lessonId) {
    const listContainer = document.getElementById("admin-subjects-list");
    if (!lessonId) {
        listContainer.innerHTML = '<p class="empty-list-text">Önce ders seçiniz.</p>';
        return;
    }
    listContainer.innerHTML = '<p class="empty-list-text">Konular yükleniyor...</p>';

    try {
        const snap = await db.collection("lessons").doc(lessonId).get();
        if (!snap.exists) {
            listContainer.innerHTML = '<p class="empty-list-text">Ders bulunamadı.</p>';
            return;
        }

        const data = snap.data();
        const subjects = data.critical_subjects || [];

        if (subjects.length === 0) {
            listContainer.innerHTML = '<p class="empty-list-text">Kayıtlı konu bulunamadı.</p>';
            return;
        }

        listContainer.innerHTML = "";
        subjects.forEach((subject, idx) => {
            const item = document.createElement("div");
            item.className = "admin-subject-tag-item";
            item.innerHTML = `
                <span>${subject}</span>
                <button class="btn-delete-icon" onclick="deleteAdminSubject('${lessonId}', ${idx})" title="Konuyu Sil" style="color: var(--danger-color); padding: 0;">
                    <i class="fa-solid fa-circle-xmark"></i>
                </button>
            `;
            listContainer.appendChild(item);
        });
    } catch (err) {
        listContainer.innerHTML = '<p class="empty-list-text">Yüklenirken hata oluştu.</p>';
        console.error(err);
    }
}

window.deleteAdminSubject = async function (lessonId, index) {
    if (!confirm("Bu konuyu kritik konular listesinden silmek istediğinize emin misiniz?")) return;
    setLoading(true);
    try {
        const lessonRef = db.collection("lessons").doc(lessonId);
        const snap = await lessonRef.get();
        if (snap.exists) {
            const subjects = snap.data().critical_subjects || [];
            subjects.splice(index, 1);
            await lessonRef.update({
                critical_subjects: subjects
            });
            showToast("Konu başarıyla silindi.");
            await loadAdminSubjects(lessonId);
            await renderDashboardStats();
        }
    } catch (err) {
        showToast("Konu silinemedi.", "danger");
        console.error(err);
    }
    setLoading(false);
}

// Konu Ekleme Formu
document.getElementById("admin-lesson-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (userRole !== "admin") return;

    const lessonId = document.getElementById("admin-lesson-id").value;
    const subjectsStr = document.getElementById("admin-lesson-subjects").value;

    if (!lessonId || !subjectsStr) {
        showToast("Lütfen tüm alanları doldurun.", "warning");
        return;
    }

    const newSubjects = subjectsStr.split(",").map(s => s.trim()).filter(s => s.length > 0);

    setLoading(true);
    try {
        const lessonRef = db.collection("lessons").doc(lessonId);
        const snap = await lessonRef.get();
        let existingSubjects = [];
        if (snap.exists) {
            existingSubjects = snap.data().critical_subjects || [];
        }

        // Birleştir ve tekilleştir
        const updatedSubjects = [...new Set([...existingSubjects, ...newSubjects])];

        await lessonRef.update({
            critical_subjects: updatedSubjects
        });

        showToast("Dersin kritik konuları başarıyla güncellendi!");
        document.getElementById("admin-lesson-subjects").value = "";

        // Yenile
        await loadAdminSubjects(lessonId);
        await renderDashboardStats();
    } catch (err) {
        showToast("Konular güncellenirken bir hata oluştu.", "danger");
        console.error(err);
    }
    setLoading(false);
});


// ==========================================================================
// GÜNLÜK SORU SİSTEMİ
// ==========================================================================

// Günün sorusunu yükle ve göster (kullanıcı tarafı)
async function loadDailyQuestion() {
    const body = document.getElementById("daily-question-body");
    const dateLabel = document.getElementById("dq-date-label");
    if (!body) return;

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    if (dateLabel) {
        dateLabel.textContent = today.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    }

    body.innerHTML = '<div class="loading-placeholder">Günün sorusu yükleniyor...</div>';

    try {
        // Get all daily questions, then filter client-side for today
        const allSnap = await db.collection("daily_questions").get();
        let todayDoc = null;

        allSnap.forEach(docSnap => {
            if (docSnap.data().date === todayStr) {
                todayDoc = docSnap;
            }
        });

        if (!todayDoc) {
            body.innerHTML = `
                <div class="dq-empty">
                    <i class="fa-regular fa-clock" style="font-size:2rem; color:var(--text-muted);"></i>
                    <p>Bugün için henüz soru eklenmedi. Yarın tekrar kontrol edin!</p>
                </div>`;
            return;
        }

        const dq = todayDoc.data();
        const dqId = todayDoc.id;

        // Check if user already answered - use single where + client filter
        let userAnswer = null;
        if (currentUser) {
            try {
                const ansSnap = await db.collection("daily_question_answers")
                    .where("user_id", "==", currentUser.uid)
                    .get();
                ansSnap.forEach(d => {
                    if (d.data().dq_id === dqId) {
                        userAnswer = d.data().answer;
                    }
                });
            } catch (ansErr) {
                console.warn("Answer check skipped:", ansErr);
            }
        }

        renderDailyQuestion(dq, dqId, userAnswer);

    } catch (err) {
        body.innerHTML = `<div class="error-text">Soru yüklenirken hata oluştu.</div>`;
        console.error("loadDailyQuestion error:", err);
    }
}
window.loadDailyQuestion = loadDailyQuestion;

function renderDailyQuestion(dq, dqId, userAnswer) {
    const body = document.getElementById("daily-question-body");
    const opts = ['A', 'B', 'C', 'D'];
    const optValues = [dq.opt_a, dq.opt_b, dq.opt_c, dq.opt_d];
    const answered = userAnswer !== null && userAnswer !== undefined;

    let optionsHTML = opts.map((letter, i) => {
        let cls = "dq-option";
        if (answered) {
            if (letter === dq.answer) cls += " dq-correct";
            else if (letter === userAnswer && userAnswer !== dq.answer) cls += " dq-wrong";
            else cls += " dq-disabled";
        }
        return `
            <button class="${cls}" data-letter="${letter}" 
                ${answered ? 'disabled' : `onclick="submitDailyAnswer('${dqId}', '${letter}', '${dq.answer}')"`}
                style="text-align:left;">
                <span class="dq-opt-badge dq-badge-${letter.toLowerCase()}">${letter}</span>
                <span>${optValues[i]}</span>
            </button>`;
    }).join('');

    let resultHTML = '';
    if (answered) {
        const correct = userAnswer === dq.answer;
        resultHTML = `
            <div class="dq-result ${correct ? 'dq-result-correct' : 'dq-result-wrong'}">
                <i class="fa-solid ${correct ? 'fa-circle-check' : 'fa-circle-xmark'}"></i>
                <span>${correct ? 'Tebrikler! Doğru cevap.' : `Yanlış. Doğru cevap: <strong>${dq.answer}</strong>`}</span>
            </div>`;
        if (dq.explanation) {
            resultHTML += `<div class="dq-explanation"><i class="fa-solid fa-lightbulb"></i> ${dq.explanation}</div>`;
        }
    }

    body.innerHTML = `
        <div class="dq-question-text"><p>${dq.question}</p></div>
        <div class="dq-options">${optionsHTML}</div>
        ${resultHTML}`;
}

window.submitDailyAnswer = async function (dqId, answer, correctAnswer) {
    if (!currentUser) return;
    try {
        await db.collection("daily_question_answers").add({
            user_id: currentUser.uid,
            dq_id: dqId,
            answer: answer,
            is_correct: answer === correctAnswer,
            answeredAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        // Sayfayı yeniden render et (cevabı göster)
        const snap = await db.collection("daily_questions").doc(dqId).get();
        if (snap.exists) {
            renderDailyQuestion(snap.data(), dqId, answer);
        }
    } catch (err) {
        showToast("Cevap kaydedilemedi.", "danger");
        console.error(err);
    }
};

// ==========================================================================
// ADMIN: GÜNLÜK SORU YÖNETİMİ
// ==========================================================================

// Günlük soruları listele
async function loadAdminDailyQuestions() {
    const list = document.getElementById("admin-dq-list");
    if (!list) return;
    list.innerHTML = '<p class="empty-list-text">Yükleniyor...</p>';
    try {
        const snap = await db.collection("daily_questions")
            .get();
        if (snap.empty) {
            list.innerHTML = '<p class="empty-list-text">Kayıtlı soru bulunamadı.</p>';
            return;
        }
        // Sort client-side by date descending, then take last 10
        const allDocs = [];
        snap.forEach(docSnap => {
            allDocs.push(docSnap);
        });
        allDocs.sort((a, b) => (b.data().date || "").localeCompare(a.data().date || ""));
        const limitedDocs = allDocs.slice(0, 10);

        list.innerHTML = "";
        limitedDocs.forEach(docSnap => {
            const dq = docSnap.data();
            const row = document.createElement("div");
            row.className = "admin-item-row";
            row.innerHTML = `
                <div style="flex:1; min-width:0;">
                    <strong style="font-size:0.78rem; color:var(--accent-color)">${dq.date}</strong>
                    <p style="font-size:0.82rem; margin:2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${dq.question}</p>
                </div>
                <button class="btn-delete-icon" onclick="deleteAdminDQ('${docSnap.id}')" title="Soruyu Sil">
                    <i class="fa-solid fa-trash-can"></i> Sil
                </button>`;
            list.appendChild(row);
        });
    } catch (err) {
        list.innerHTML = '<p class="empty-list-text">Yüklenirken hata oluştu.</p>';
        console.error(err);
    }
}
window.loadAdminDailyQuestions = loadAdminDailyQuestions;

window.deleteAdminDQ = async function (dqId) {
    if (!confirm("Bu soruyu silmek istediğinize emin misiniz?")) return;
    setLoading(true);
    try {
        await db.collection("daily_questions").doc(dqId).delete();
        showToast("Soru başarıyla silindi.");
        await loadAdminDailyQuestions();
    } catch (err) {
        showToast("Soru silinemedi.", "danger");
        console.error(err);
    }
    setLoading(false);
};

// Günlük soru ekleme formu
document.getElementById("admin-daily-question-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (userRole !== "admin") return;

    const date = document.getElementById("dq-date").value;
    const question = document.getElementById("dq-question").value.trim();
    const opt_a = document.getElementById("dq-opt-a").value.trim();
    const opt_b = document.getElementById("dq-opt-b").value.trim();
    const opt_c = document.getElementById("dq-opt-c").value.trim();
    const opt_d = document.getElementById("dq-opt-d").value.trim();
    const answer = document.getElementById("dq-answer").value;
    const explanation = document.getElementById("dq-explanation").value.trim();

    if (!date || !question || !opt_a || !opt_b || !opt_c || !opt_d || !answer) {
        showToast("Lütfen tüm zorunlu alanları doldurun.", "warning");
        return;
    }

    setLoading(true);
    try {
        // Aynı tarihe ait soru varsa uyar
        const existing = await db.collection("daily_questions").where("date", "==", date).get();
        if (!existing.empty) {
            if (!confirm(`${date} tarihine ait zaten bir soru var. Üzerine yazmak ister misiniz?`)) {
                setLoading(false);
                return;
            }
            // Eskiyi sil
            for (const d of existing.docs) {
                await db.collection("daily_questions").doc(d.id).delete();
            }
        }

        await db.collection("daily_questions").add({
            date, question, opt_a, opt_b, opt_c, opt_d, answer,
            explanation: explanation || "",
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        showToast("Günlük soru başarıyla kaydedildi!");
        document.getElementById("dq-question").value = "";
        document.getElementById("dq-opt-a").value = "";
        document.getElementById("dq-opt-b").value = "";
        document.getElementById("dq-opt-c").value = "";
        document.getElementById("dq-opt-d").value = "";
        document.getElementById("dq-answer").value = "";
        document.getElementById("dq-explanation").value = "";

        await loadAdminDailyQuestions();
    } catch (err) {
        showToast("Soru kaydedilirken hata oluştu.", "danger");
        console.error(err);
    }
    setLoading(false);
});
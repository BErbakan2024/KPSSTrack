# 📚 KPSS Takip Paneli

KPSS sınavına hazırlanan adaylar için geliştirilmiş, Firebase tabanlı kişisel çalışma takip uygulaması.

---

## 🚀 Özellikler

- **Kullanıcı Girişi & Kayıt** — Firebase Authentication ile e-posta/şifre ile giriş
- **Ana Sayfa / Dashboard** — Haftalık çalışma istatistikleri ve genel özet
- **Soru Girişi & Analiz** — Ders bazlı soru takibi ve performans analizi
- **Bilgi Kartları (Flashcards)** — Konu tekrarı için interaktif bilgi kartları
- **Önerilen Kitaplar** — KPSS için tavsiye edilen kaynaklar listesi
- **Günün Sorusu** — Her gün yeni bir KPSS sorusu (admin tarafından eklenir)
- **Yönetim Paneli** — Admin kullanıcılar için içerik yönetimi

---

## 🛠️ Kullanılan Teknolojiler

| Teknoloji | Açıklama |
|---|---|
| HTML / CSS / JavaScript | Temel yapı ve arayüz |
| Firebase Authentication | Kullanıcı girişi ve kimlik doğrulama |
| Firebase Firestore | Veritabanı |
| Chart.js | Haftalık çalışma grafikleri |
| Font Awesome | İkonlar |
| Google Fonts (Outfit) | Yazı tipi |

---

## 📁 Proje Yapısı

```
├── index.html      # Ana HTML dosyası (tüm view'lar burada)
├── style.css       # Stil dosyası
├── app.js          # Uygulama mantığı ve Firebase entegrasyonu
└── README.md       # Bu dosya
```

---

## ⚙️ Kurulum

### 1. Projeyi İndir

```bash
git clone https://github.com/kullanici-adi/kpss-takip.git
cd kpss-takip
```

### 2. Firebase Projesi Oluştur

1. [Firebase Console](https://console.firebase.google.com)'a git
2. Yeni proje oluştur
3. **Authentication** → E-posta/Şifre yöntemini etkinleştir
4. **Firestore Database** oluştur
5. Proje ayarlarından `firebaseConfig` bilgilerini al ve `app.js` içine yapıştır

### 3. Firestore Güvenlik Kuralları

Firebase Console → Firestore → **Rules** sekmesine aşağıdaki kuralları yapıştır:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    match /lessons/{lessonId} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    match /flashcards/{cardId} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    match /books/{bookId} {
      allow read: if true;
      allow write: if request.auth != null;
    }

    match /users/{userId} {
      allow read, write: if request.auth != null;
    }

    match /question_logs/{logId} {
      allow read, write: if request.auth != null;
    }

    match /daily_questions/{docId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == "admin";
    }

    match /daily_question_answers/{docId} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### 4. Uygulamayı Çalıştır

Bir yerel sunucu üzerinden aç (örn. VS Code Live Server eklentisi) ya da doğrudan `index.html` dosyasını tarayıcıda aç.

---

## 👤 Admin Kullanıcı Oluşturma

1. Normal kullanıcı olarak kayıt ol
2. Firebase Console → Firestore → `users` koleksiyonuna git
3. Kullanıcının dokümanını bul
4. `role` alanını `"admin"` olarak güncelle

Admin olan kullanıcı; bilgi kartı, kitap, kritik konu ve günlük soru ekleyip silebilir.

---

## 🗂️ Firestore Koleksiyonları

| Koleksiyon | Açıklama |
|---|---|
| `users` | Kullanıcı profilleri ve roller |
| `lessons` | Dersler ve kritik konular |
| `flashcards` | Bilgi kartları |
| `books` | Önerilen kitaplar |
| `question_logs` | Kullanıcı soru takip logları |
| `daily_questions` | Günlük sorular |
| `daily_question_answers` | Kullanıcıların günlük soru cevapları |

---

## 📄 Lisans

Bu proje kişisel kullanım amaçlı geliştirilmiştir.

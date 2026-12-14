# BookNest — Skrinshotlar, Video, Live Demo va Viva Tayyorgarlik Qo‘llanmasi

Ushbu qo‘llanma `UDE5007CM` kurs ishini LMS ga topshirishdan oldin hisobotga skrinshotlar qo‘shish, 5–10 daqiqalik zaxira video yozish hamda 10–15 daqiqalik jonli himoya (**Live Demo & Viva**) dan a’lo bahoga o‘tish uchun tayyorlandi.

---

## 1. Texnik hisobotga qo‘yiladigan 4 ta majburiy skrinshot

`docs/TECHNICAL_REPORT.md` faylini Word (.docx) ga ko‘chirib PDF qilayotganingizda, `[INSERT SCREENSHOT ...]` yozilgan joylarga quyidagi 4 ta real skrinshotni qo‘ying:

1. **Skrinshot 1 (Report 2-bo‘lim — `POST /api/auth/login`):**
   * Brauzerda `https://booknest-ecommerce.onrender.com/login.html` ni oching.
   * `F12` (Chrome DevTools) → **Network** tabini oching → **Fetch/XHR** filtrini tanlang.
   * Demo Customer tugmasini bosib **Sign In** qiling.
   * Network ro‘yxatidan `login` so‘rovini bosing: **Headers** (Request URL, Method `POST`, Status `200`, `Content-Type: application/json`) va **Response** (`token`, `user`) qismini ko‘rsatib skrinshot oling.
2. **Skrinshot 2 (Report 2-bo‘lim — `POST /api/orders` va HTTPS):**
   * Savatchaga 1 ta kitob qo‘shib **Proceed to Checkout → Place Order** bosing (DevTools Network ochiq tursin).
   * `orders` (`201 Created`) so‘rovini bosing → **Request Headers** ichida `Authorization: Bearer eyJ...` ko‘ringan joyini va brauzer manzil satridagi **HTTPS qulf belgisini** ko‘rsatib skrinshot oling.
3. **Skrinshot 3 (Report 3-bo‘lim — Render Dashboard & Environment):**
   * `https://dashboard.render.com` da `booknest-ecommerce` servisini oching.
   * **Environment** sahifasidan (`DATABASE_URL`, `JWT_SECRET`, `DB_SSL=true`, `NODE_ENV=production` — kalit qiymatlari yashiringan holda) va **Live** status ko‘ringan joydan skrinshot oling.
4. **Skrinshot 4 (Report 4-bo‘lim — ER Diagramma):**
   * `docs/ER_DIAGRAM.md` ichidagi Mermaid diagrammani GitHub’da (`https://github.com/Sabrina-web-dev/e-commerce-/blob/main/docs/ER_DIAGRAM.md`) ochib skrinshot oling — GitHub Mermaid kodini chiroyli grafik jadvalga aylantirib ko‘rsatadi.

---

## 2. 5–10 daqiqalik Screen-Recorded Video va 10–15 daqiqalik Live Demo rejasi

1. **Kirish va Live HTTPS namoyishi (2 daqiqa):**
   * `https://booknest-ecommerce.onrender.com` ni oching, qulf belgisi (HTTPS/TLS) ni ko‘rsating.
   * Qidiruv (`Clean Code`), kategoriya filtri, narx bo‘yicha saralash va "In Stock Only" ni ko‘rsating.
   * Kitobning **Details** oynasini ochib, **Listen to Audio Preview** (multimedia funksiyasi) ni bosib eshittiring.
2. **Ro‘yxatdan o‘tish, Login, Izoh va Buyurtma (3 daqiqa):**
   * `/register.html` da yangi akkaunt oching (yoki demo customer bilan kiring).
   * Kitobga izoh (Review) yozib, tahrirlang.
   * Savatchaga kitob qo‘shib, **Checkout** qiling → `/profile.html` ga o‘tib buyurtmani ko‘rsating va `pending` buyurtmani **Cancel Order** qilib ombor soni tiklanganini ko‘rsating.
3. **Admin Dashboard CRUD (2 daqiqa):**
   * `admin@booknest.co.uk` bilan kiring → `/admin.html` da KPI kartalar va HTML5 `<canvas>` grafikni ko‘rsating.
   * Yangi kitob qo‘shing (`Add New Book`), narxini tahrirlang (`Edit`), buyurtma statusini o‘zgartiring (`Orders` tab).
4. **Protokol darajasi (DevTools) va Kod/GitHub ko‘rigi (3 daqiqa):**
   * DevTools Network tabida `GET /api/books` yoki `POST /api/auth/login` so‘rovining `Status`, `Request/Response Headers` (`Content-Security-Policy`, `Strict-Transport-Security`, `RateLimit-Limit`) ni ko‘rsating.
   * GitHub repozitoriydagi **7+ commit tarixini** va `src/routes/orderRoutes.js` (tranzaksiya), `src/app.js` (xavfsizlik) fayllarini ko‘rsating.

---

## 3. Viva (og‘zaki savol-javob) uchun eng ko‘p beriladigan 10 ta savol va javoblar

1. **HTTP stateless protokol degani nima va siz uni ilovangizda qanday hal qildingiz? `[LO1]`**
   * *Javob:* HTTP har bir so‘rovni alohida ko‘radi va server avvalgi so‘rovni eslab qolmaydi. Biz buni **JWT (JSON Web Token)** orqali hal qildik: login paytida `authRoutes.js` foydalanuvchi `id`, `email` va `role` ma’lumotlarini `JWT_SECRET` bilan imzolab token beradi. Mijoz har bir himoyalangan so‘rovda `Authorization: Bearer <token>` sarlavhasini yuboradi va `authenticateToken` middleware uni tekshiradi.

2. **Saytingizga kirganda DNS, portlar va HTTPS/TLS qanday ishlaydi? `[LO1]`**
   * *Javob:* Brauzer `booknest-ecommerce.onrender.com` nomini DNS orqali Render’ning Cloudflare IP manziliga bog‘laydi va **443-port** (HTTPS) orqali ulanadi. TLS shifrlash ma’lumotlarni (parol, JWT, manzil) yo‘lda o‘g‘irlanishdan himoya qiladi. Render’ning reverse proxy’si tashqi TLS ni ochib, ichki tarmoqda Node.js ilovamiz tinglayotgan **10000-portga** uzatadi.

3. **CORS nima va `src/app.js` da qanday sozlagansiz? `[LO1, LO2]`**
   * *Javob:* CORS (Cross-Origin Resource Sharing) brauzerda bir domendan boshqa domendagi API’ga so‘rov yuborishni boshqaruvchi xavfsizlik mexanizmidir. Bizda frontend va API bitta originda joylashgan, ammo `src/app.js` da `cors` middleware `CORS_ORIGIN` muhit o‘zgaruvchisidagi ruxsat etilgan domenlarni tekshiradi va ruxsat etilmagan originlarga `403` qaytaradi.

4. **Serverni qanday himoyaladingiz (Server Hardening) va `trust proxy` nima uchun kerak? `[LO2]`**
   * *Javob:* `helmet` orqali HTTP xavfsizlik sarlavhalari (`CSP`, `HSTS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`), `express-rate-limit` orqali brute-force cheklovi (`/api/auth` ga 15 daqiqada 25 ta so‘rov), `express.json({ limit: '100kb' })` orqali katta payload himoyasi o‘rnatildi. `app.set('trust proxy', 1)` esa Render proxy ortidan kelayotgan haqiqiy foydalanuvchi IP manzilini (`X-Forwarded-For`) to‘g‘ri aniqlash uchun zarur.

5. **Render (PaaS) o‘rniga o‘zingiz boshqaradigan VPS (masalan, Nginx + EC2) ishlatsangiz nima farq bo‘lardi? `[LO2]`**
   * *Javob:* VPS da Node.js ni **PM2** bilan ishlatish, oldiga **Nginx** reverse proxy qo‘yish, **Let's Encrypt / Certbot** bilan SSL sertifikat olish va **UFW** firewall orqali faqat 22/80/443 portlarni ochishni qo‘lda sozlash kerak bo‘ladi. Render esa TLS, OS yangilanishlari va PostgreSQL zaxirasini avtomatlashtiradi.

6. **Ma’lumotlar bazangiz nega 3NF normallashtirilgan? `order_items` da nega `unit_price` saqlangan? `[LO4]`**
   * *Javob:* 6 ta jadvalda takroriy ustunlar yo‘q (1NF), har birida yagona `SERIAL PRIMARY KEY` bor (2NF) va tranzitiv bog‘lanishlar ajratilgan, masalan kategoriyalar `categories` jadvalida (3NF). `order_items.unit_price` esa buyurtma berilgan paytdagi narxni muhrlab qo‘yadi — keyinchalik admin kitob narxini o‘zgartirsa ham, eski buyurtma cheki o‘zgarmaydi.

7. **SQL Injection hujumidan qanday himoyalangansiz? `[LO4]`**
   * *Javob:* Barcha SQL so‘rovlarda `pg` kutubxonasining **parameterized queries** (`$1, $2...`) usuli ishlatilgan. Foydalanuvchi kiritgan matn SQL buyruq sifatida emas, oddiy qiymat sifatida uzatiladi. Buni `tests/api.test.js` dagi `' OR 1=1; DROP TABLE books; --` testi ham isbotlaydi.

8. **Bir vaqtning o‘zida 2 kishi oxirgi kitobni sotib olmoqchi bo‘lsa, ombor manfiyga kirib ketmasligi uchun nima qildingiz? `[LO4, LO5]`**
   * *Javob:* `orderRoutes.js` da PostgreSQL tranzaksiyasi (`BEGIN ... COMMIT`) va qator darajasidagi qulflash (`SELECT ... FROM books WHERE id = $1 FOR UPDATE`) ishlatilgan. Agar qoldiq yetarli bo‘lmasa, `ROLLBACK` bajarilib `400 Bad Request` qaytariladi.

9. **Parollar qanday saqlanadi va RBAC qanday ishlaydi? `[LO2]`**
   * *Javob:* Parollar hech qachon ochiq saqlanmaydi — `bcryptjs.hash(password, 12)` (12 salt rounds) bilan xeshlanadi. RBAC esa 2 ta middleware bilan ishlaydi: `authenticateToken` (`401` agar token yo‘q/xato bo‘lsa) va `requireAdmin` (`403` agar `req.user.role !== 'admin'` bo‘lsa).

10. **Loyihangizning zaif tomoni yoki kelajakda nimani yaxshilagan bo‘lardingiz? `[LO5]`**
    * *Javob:* Hozir JWT `localStorage` da saqlanadi; kelajakda XSS xavfini yanada kamaytirish uchun `HttpOnly; Secure; SameSite=Strict` cookie + refresh token tizimiga o‘tish, shuningdek simulyatsiya o‘rniga haqiqiy **Stripe Checkout** webhook integratsiyasini va katta kataloglar uchun server-side pagination qo‘shish mumkin.

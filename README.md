# 🕊️ برج الحمام الراقص — Pigeon Tower Desktop Pet

برج حمام بكسل آرت يعيش على سطح مكتب ويندوز بتاعك: الحمام واقف على البرج وبيطير حواليه عادي، لو قرّبت الماوس من حمامة واقفة هتطير وتهرب، ولما تشتغل أغاني هيرقصوا ويعملوا تشكيلات (دايرة ❤️ قلب ⭐ نجمة) تحت ديسكو بول وإضاءة ملونة.

A pixel-art pigeon tower that lives on your Windows desktop. Pigeons perch and fly around, flee your mouse, and dance in formations under a disco ball when music plays.

![icon](build/icon.png)

## ⬇️ التحميل والتشغيل (الأسهل)

1. روح لصفحة **Releases** في الريبو ده على GitHub.
2. حمّل ملف `PigeonTower-1.0.0.exe` (النسخة الجاهزة Ready exe).
3. شغّله على طول — مش محتاج تثبيت. لو ويندوز قالك "Windows protected your PC"، دوس **More info** وبعدين **Run anyway** (ده طبيعي لأن البرنامج مش موقّع بشهادة مدفوعة).
4. هتلاقي أيقونة الحمامة في الـ System Tray تحت على اليمين (جنب الساعة). دوس عليها عشان تفتح القايمة.
5. للإغلاق: من القايمة اختار **Quit**، أو دوس `Ctrl + Alt + Q`.

## 🎛️ اختيارات القايمة (Tray Menu)

| الاختيار | بيعمل إيه |
|---|---|
| **Music: Listening (dancing)** | حالة سماع الموسيقى دلوقتي |
| **Dance to my music** | الحمام يرقص لما يسمع موسيقى (عن طريق المايك) |
| **Demo dance** | رقص تجريبي بموسيقى ديسكو مولّدة بالكود، من غير ما تشغّل أغاني |
| **Mode** | Tower = حوالين البرج · Free fly = طيران حر · Disco = رقص على طول |
| **Play Feeding Frenzy** | وليمة حبوب كبيرة، الحمام كله ينزل ياكل |
| **Drop seeds for pigeons** | ارمي حبوب للحمام |
| **How many pigeons** | عدد الحمام: 5 / 10 / 15 / 25 |
| **Puffer pigeon** | الحمامة التخينة أبو طاقية حفلات 🐦 |
| **Theme** | Day / Sunset / Night disco |
| **Battery saver** | يقلل الفريمات والإضاءة عشان البطارية |
| **Start at login** | يشتغل لوحده مع فتح ويندوز |
| **Wallpaper mode** | Overlay = فوق النوافذ · Wallpaper = ورا النوافذ (تقريب) |
| **Quit** | إغلاق |

## 🎵 الموسيقى بتشتغل إزاي؟

البرنامج بيسمع من **المايكروفون**، فلو مشغّل أغاني على السماعات هيلقط الإيقاع والحمام هيرقص ويبدّل التشكيلات كل 16 نبضة. أول مرة هيطلب إذن المايك، وافق عليه.

> ملحوظة صريحة: ويندوز مش بيسمح للبرامج تسمع صوت النظام نفسه بصمت، فالمايك هو الطريق العملي، و**Demo dance** هو البديل المضمون لو لابس سماعات أو المايك مقفول.

## 🖱️ التحكم

- قرّب الماوس من حمامة واقفة → هتطير وتهرب، وبعد شوية ترجع تقف على البرج.
- النقر بيعدّي من خلال البرنامج، يعني تقدر تشتغل على الديسكتوب عادي والحمام عايش فوقه.
- `Ctrl + Alt + Q` للإغلاق السريع.

## 💻 التشغيل من الكود (للمطورين)

```bash
git clone <repo-url>
cd pigeon-tower-desktop-pet
npm install
npm start
```

وتقدر كمان تفتح `index.html` في المتصفح على طول للتجربة: `Space` رقص · `F` حبوب · `G` وليمة · `1/2/3` الأوضاع · `M` سماع الموسيقى.

## 🏗️ بناء ملف exe

```bash
npm run dist
```

هيطلع `dist/PigeonTower-1.0.0.exe` (Portable، بيشتغل من غير تثبيت).

وفي GitHub Actions جاهز: أي Tag بصيغة `v*` (زي `v1.0.0`) هيبني الـ exe على ويندوز ويرفعه في **Releases** لوحده، أو شغّل Workflow **Build Windows EXE** يدويًا من تبويب Actions.

## ⚠️ حدود معروفة

- **Wallpaper mode** تقريب: ويندوز معندوش API رسمي لخلفية حقيقية ورا الأيقونات من Electron، فالوضع ده بينزّل البرنامج ورا النوافذ العادية بس.
- سماع الموسيقى من المايك، مش من صوت النظام مباشرة (شرح فوق).
- البرنامج معمول للشاشة الأساسية.

## English summary

Download `PigeonTower-1.0.0.exe` from Releases and run it — no install needed. Pigeons perch on the tower, flee your mouse, gather for seeds, and dance in circle/heart/line/star formations under a disco ball when music is heard through the microphone, or in Demo dance mode with a synthesized disco loop. Control everything from the tray icon; quit with `Ctrl+Alt+Q`. Run from source with `npm install && npm start`, build with `npm run dist`, or push a `v*` tag to let GitHub Actions build and publish the exe to Releases.

Made with 💛 by Mohamed Mondy — كل الرسومات والكود من الصفر، من غير أي أصول خارجية.

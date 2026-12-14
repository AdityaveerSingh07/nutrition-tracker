# NutriLog

Type what you ate, such as `20g soyabean, 50g paneer`, and see the protein, carbs, fat, fibre and calories. Daily targets come from your gender, age, weight and height (ft/in), plus your activity and goal. Every day is saved.

**Packaged foods:** about 8,500 products sold in India (Milky Mist, Heritage, Amul, Ananda, Mother Dairy and many more) are built in, from [Open Food Facts](https://world.openfoodfacts.org). See `data/README.md` for the licence and how they were cleaned.

**Your own calories:** tap the calorie target on Home or Profile to set it yourself. The app then works out protein first (from your weight and activity), then carbs, then fat with what is left, then fibre.

**Steps** can be typed, counted while the app is open on a phone, or sent automatically (Steps → Set up automatic steps). A website cannot read a phone's step counter by itself, so a helper sends the number to a private link that can only add step counts:

- **Android 10 or newer:** the small NutriLog Steps app in `android/`, downloaded from the site. It reads Health Connect (Android 14+) or the phone's step sensor and sends about every 15 minutes. Xiaomi, Redmi and POCO phones also need Autostart on and Battery saver set to No restrictions.
- **iPhone:** Apple's Shortcuts app.

The count and the target are both saved with each day, like the food targets.

It is a plain static web app with no build step and no server of its own. It installs on iPhone, Android and PC, and works offline.

**Scan a nutrition label** reads a photo of the table on a pack, asks how much you will have and works out the rest. It copes with blurred, dark, tilted and upside-down photos, and anything it is not sure about is highlighted for checking. The photo is read on the device by [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) models (`vendor/ocr/`) and is never uploaded.

## Use it on a phone

- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**.
- **Android or PC:** open it in Chrome or Edge and choose **Install app**.

## Good to know

- With accounts turned on (below), the log is stored in the person's account and on each device. Without them it stays in the browser on that device.
- Built-in food values are approximate averages per 100 g. Carbs include fibre. Foods such as soyabean, oats and soya chunks default to dry weight; rice, roti and dal default to cooked.
- Targets use the Mifflin–St Jeor equation and are a general estimate, not medical advice.
- The "Packaged foods" button searches all of [Open Food Facts](https://world.openfoodfacts.org) (data under the ODbL licence).

## Accounts and sync

Google login and sync use a Firebase project on the free Spark plan. They are off while `CLOUD` in `js/cloud-config.js` is `null`.

1. Create a Firebase project and add a Web app. Note its `projectId` and `apiKey`.
2. **Authentication → Sign-in method:** enable Google. Note the Web client ID shown there.
3. **Google Cloud console → Google Auth Platform → Clients → Web client:** add the site address, including the final `/`, as an authorised redirect URI.
4. **Firestore Database:** create it in production mode, then publish `firestore.rules`.
5. In Firestore, create a collection called `allowed` with one document per person, using their Gmail address in lower case as the document ID. Only these people can use the app.
6. Put the three values in `js/cloud-config.js`. They are public identifiers; the rules protect the data.

Each change carries a timestamp. When two devices differ, the newest version of each food entry wins and entries added on either device are kept.

## Develop

```
npm start   # http://localhost:8080
npm test
npm run stamp   # before each release: updates the file fingerprints in sw.js
```

Foods live in `js/foods.js`, one per line.

### The Android helper

`android/build.sh` builds and signs `android/nutrilog-steps.apk` with the Android SDK tools alone. Raise `versionCode` in `AndroidManifest.xml` for each release and always sign with the same keystore. The keystore is private and must never be added to this repository.

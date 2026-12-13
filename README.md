# NutriLog

Type what you ate, such as `20g soyabean, 50g paneer`, and see the protein, carbs, fat, fibre and calories. Daily targets come from your gender, age, weight and height (ft/in), plus your activity and goal. Every day is saved.

It is a plain static web app with no build step and no server of its own. It installs on iPhone, Android and PC, and works offline.

**Scan a nutrition label** reads a photo of the table on a pack, asks how much you will have and works out the rest. The photo is read on the device by [Tesseract.js](https://github.com/naptha/tesseract.js) and is never uploaded.

## Use it on a phone

- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**.
- **Android or PC:** open it in Chrome or Edge and choose **Install app**.

## Good to know

- With accounts turned on (below), the log is stored in the person's account and on each device. Without them it stays in the browser on that device.
- Built-in food values are approximate averages per 100 g. Carbs include fibre. Foods such as soyabean, oats and soya chunks default to dry weight; rice, roti and dal default to cooked.
- Targets use the Mifflin–St Jeor equation and are a general estimate, not medical advice.
- "Packaged foods" search uses [Open Food Facts](https://world.openfoodfacts.org) (data under the ODbL licence).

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
```

Foods live in `js/foods.js`, one per line.

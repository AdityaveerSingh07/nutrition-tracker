# NutriLog

Type what you ate, such as `20g soyabean, 50g paneer`, and see the protein, carbs, fat, fibre and calories. Daily targets come from your gender, age, weight and height (ft/in), plus your activity and goal. Every day is saved.

It is a plain static web app with no build step, accounts or server. It installs on iPhone, Android and PC, and works offline.

## Use it on a phone

- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**.
- **Android or PC:** open it in Chrome or Edge and choose **Install app**.

## Good to know

- Data is stored in the browser on that device only. Use **Profile → Save a backup / Restore a backup** to move it.
- Built-in food values are approximate averages per 100 g. Carbs include fibre. Foods such as soyabean, oats and soya chunks default to dry weight; rice, roti and dal default to cooked.
- Targets use the Mifflin–St Jeor equation and are a general estimate, not medical advice.
- "Packaged foods" search uses [Open Food Facts](https://world.openfoodfacts.org) (data under the ODbL licence).

## Develop

```
npm start   # http://localhost:8080
npm test
```

Foods live in `js/foods.js`, one per line.

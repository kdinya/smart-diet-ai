# Smart Diet AI

**A simple food diary with an AI assistant.** Describe what you ate in your own words, and the app estimates the weight, calories, protein, fat and carbs. See how much of your daily goal is left, follow your weight over time, and keep all your meals in one place.

🌐 [Українська версія](README.uk.md) · 🔗 [Open the app](https://smart-diet-ai-psi.vercel.app/)

<p align="center">
  <img src="docs/screenshots/overview.png" width="200" alt="Overview screen with today's balance">
  <img src="docs/screenshots/meals.png" width="200" alt="Meals for today">
  <img src="docs/screenshots/dietitian.png" width="200" alt="AI Dietitian chat">
  <img src="docs/screenshots/settings.png" width="200" alt="AI provider settings">
</p>

## What you can do

**Track your day**
- Add food by name, pick it from your saved products, or enter the amount yourself.
- See calories, protein, fat and carbs for the day, and how much is left or how much you went over.
- Meals are split into breakfast, lunch, dinner and snacks. Tap a meal to open or close it.

**Get help from AI**
- **AI Dietitian:** type what you want to eat. The app estimates the grams and nutrition and suggests how much fits your calories for that meal. Add the result to your diary with one tap.
- **Choose a character:** in **Settings → AI personality**, pick *Polite and cultured* or *Playful and cheeky*. The choice applies to the AI Dietitian, meal analysis and short messages in the app.
- **Choose an AI model:** in **Settings → AI providers**, pick *Auto*, a model from the list, or type your own model ID. The *Test* button checks that the model answers. *Auto* uses only Gemini and Groq models, so it needs a Gemini or Groq key. Models from OpenAI, Anthropic and xAI run only when you pick them, and paid models can cost money. Free tiers have limits, and Google may use data sent on Gemini's free tier to improve its products.
- **Notifications:** short messages appear at the top right for 10 seconds and can be closed with ✕. Messages that disappear on their own are kept in the bell list with a counter, marked as unread. Closed ones are marked as read. You can mark all as read or delete single messages. The list is stored only on this device.
- **Storage cleanup:** when browser storage is full, the app offers to delete diary entries older than 12 months that are already saved in the cloud. Profile, weight, goals and products stay.
- **Analyze buttons:** next to each meal and next to today's meals on the Overview and Diary screens, get a short review of that meal or of the whole day, with 2–3 tips.
- **Ask the Dietitian:** ask any general nutrition question. These questions do not include your diary or your profile.
- **Weight-loss questions:** tap the question button next to the assistant to open categorized weight-loss and app questions, each with a detailed answer. Opening one answer closes the previous one.

**Save products you eat often**
- Keep foods in "My products" with a standard portion, and add them to your diary in seconds.
- The product form can read copied nutrition text from the clipboard, show the source beside parsed calories, protein, fat and carbohydrates, and let you correct the values before they fill the product form. Previous values remain visible in parentheses beside field titles until you save. Parsing runs locally; nothing is saved until you confirm. "Find calories" still opens a Google search in a new tab.
- Mark a product as verified in its settings; a check icon then shows next to it in My products.
- Sort My products alphabetically by default, or by calories, protein, fat, and carbohydrates.
- Tap the search icon above the list to search My products or the catalog; the field slides open, and a cross clears it. The *Legend* button explains every icon and mark next to a product.
- Open the shared **Catalog** from My products to browse ready-made products with their full data and add-ons. Signed-in users can copy a product into their own list as an independent copy; guests can browse and are asked to sign in. Only the administrator can publish, edit and delete catalog entries.

**Follow your weight**
- Log your weight by date and see the chart and the trend. Open the trend chart directly from the latest weight card on the Overview screen, and browse all weigh-ins in a scrollable history dialog.
- A BMI gauge shows where you are and what a healthy weight range looks like for your height.
- Enter your details and get a daily calorie and protein target. You can choose a gentle pace of 0.25, 0.5 or 0.75 kg per week.
- Daily recommendations use your latest active weigh-in, falling back to profile weight. When a new weigh-in reaches your loss target, you can review an optional maintenance plan; future maintenance changes are only applied after confirmation. The weight card on the home screen also lets you switch to maintaining your current weight at any time and, while maintaining, continue losing weight with a new target, pace and activity level.

**Calendar and backup**
- Pick any date in the calendar. The food diary highlights days with meals, and the weight-entry calendar highlights days with recorded weigh-ins.
- Meal drafts are stored only in this browser and tied to the account signed in on this device. They are not synced to the cloud and do not move to another device or account.
- Settings and goals are backed up on this device even before any food, weight or product is logged. The three most recent archives of other accounts are kept; to keep a new archive, the oldest one is removed only after you confirm.
- **Activity log:** the app keeps a log of recent actions on this device: diary entries, weight, goals, profile, product changes, shared products and backups. Open it from the Activity log block in Settings, just above Data & privacy.
- **Automatic saving in Settings:** if you move from a settings block with unsaved changes to another block, the app saves the previous block.
- **Goal pace:** choosing a calorie deficit in Settings fills calories and macros in the daily recommendation. Enter a target weight first. When accepting a recommended target after weighing in, that plan is added to the pace options with your weight so you can easily switch back to it at any time. Editing calories or any macro parameter in Settings automatically recalculates the remaining values to keep your targets balanced.
- **Goal changes:** new calorie and macro targets apply from the day you save them. Earlier days keep the targets that applied then.
- Export your data to a file and import it on another device.
- Share the app with friends from **Settings**.
- Invite a friend with a one-time link from the Friends section; they confirm the request in the assistant's bubble.
- Turn on "Only important messages" in the assistant settings to hide welcome bubbles and food reminders; dialogs that need your answer and one greeting per meal time (breakfast, lunch, dinner) still appear.
- See your current weight under the date; tap it to open your weight-loss achievements.
- Save usual add-ons for a product (for example, milk for coffee); they are added with it in the same meal, each with its own grams. In My products and in the meal product list, expand a product to tick which add-ons are included. The amount of each add-on is counted exactly as you enter it and does not change with the number of portions of the main product, both when adding a meal and when editing it. Add-ons have a portions selector linked to grams, and expanded lists show the main product's own values before the add-ons and the total after them.
- Create and edit every product in one window: choose the product type right under the name (simple product, main product with add-ons, recipe dish, or plate) and only the fields for that type are shown. A new product starts as simple; switching to simple hides ingredients or add-ons without deleting them until you save. For a product with add-ons, first pick the main product from My products or enter it by hand, then add the add-ons. Adding a product to a meal opens the same window from My products and from a meal, with the meal and day already chosen; when editing a meal entry with add-ons or ingredients, its type can be changed and the entry is recounted. When adding to a meal, the saved type is selected by default and can be changed, and unchecking every ingredient or add-on adds the product as one simple product. In dishes, add unlimited ingredients with full nutrition controls (calorie search, clipboard, macros), edit or remove ingredients, and see live auto-calculated totals with a recipe badge in My products. When adding to a meal, changing calories, any macro, grams or portions recalculates the other fields proportionally: a simple product and a product with add-ons use portions and grams of the product itself, a recipe dish uses the grams you ate, and a plate is counted from the grams of its ingredients.

**Other**
- **User guide:** the book button left of the bell opens a detailed guide on every page, with screenshots and search by any button, field or text in the app.
- English and Ukrainian interface.
- Install it on your phone or computer like an app (see below).

## Getting started

Smart Diet AI works in two ways:

- **In your browser:** open the [app link](https://smart-diet-ai-psi.vercel.app/) on any phone or computer.
- **As a shortcut:** add it to your home screen or desktop. It then opens in its own window, like a regular app.

**How to add a shortcut**
- **Android (Chrome):** open the menu (⋮) and tap *Install app* or *Add to Home screen*.
- **iPhone (Safari):** tap *Share*, then *Add to Home Screen*.
- **Computer (Chrome or Edge):** click the install icon at the right end of the address bar, or open the menu and choose *Install Smart Diet AI*.

Then:
1. Enter your details in **Settings** to get a daily calorie target.
2. Start adding meals on **Overview** or **Diary**.

**AI features need your own key.** Add a key from at least one provider in **Settings → AI providers**: Google Gemini, OpenAI, Anthropic Claude, Groq or xAI Grok. Each provider has its own page where you can create a key. Your text goes only to the provider you chose.

## Good to know

- **Internet:** you need internet to open the app for the first time and to use the AI features (AI Dietitian, meal analysis, Ask the Dietitian). After your first visit, the app screens open without internet and your diary stays available.
- **iPhone:** the home-screen app keeps its own data, separate from Safari. Export a backup if you switch between them.
- **Your data is saved in the browser on your device.** If you clear the site data in your browser, your entries are deleted. Export a backup from **Settings** from time to time.
- **The numbers are estimates, not medical advice.** The app is for adults (18+). Talk to a doctor or a dietitian first if you are pregnant, under 18, living with a medical condition, or recovering from an eating disorder.

## License

MIT. See [LICENSE](LICENSE).

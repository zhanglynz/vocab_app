# My Vocabulary Garden
A free, static personal vocabulary app. Upload UTF-8 text files (one word per line), fetch definitions and available examples from Free Dictionary API, edit entries, review flashcards, and export/import JSON backups.

## Sample vocabulary list
Upload `sample-words.txt` from the **Import** tab. It contains five words: meticulous, resilient, ambiguous, contemplate, intricate. Dictionary details are fetched live when you import; some examples may be unavailable.

## Publish on GitHub Pages
1. Create a public GitHub repository, e.g. `vocabulary-garden`.
2. Upload `index.html`, `style.css`, and `app.js` to the repository root.
3. Go to Settings > Pages > Build and deployment, choose **Deploy from a branch**, branch **main**, folder **/(root)**, and save.
4. Open `https://YOUR-USERNAME.github.io/vocabulary-garden/` after deployment.

## Notes
- Dictionary lookups require internet access; the API may not return examples for every word. Edit missing examples yourself.
- All data is stored in browser IndexedDB. Export JSON backups regularly. Data does not sync across devices.
- Importing a JSON backup merges records, overwriting matching words.
- The flashcard schedule is a simple learning aid, not a validated spaced-repetition algorithm.

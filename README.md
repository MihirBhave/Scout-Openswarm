# PITCH.ANALYZER

A minimal, cyberpunk-terminal-styled web app that reads a startup pitch and
generates a structured investor-style report using the Gemini API.

## Files

```
pitch-analyzer/
├── server.js          # tiny static file server (port 3001)
├── package.json
└── public/
    ├── index.html      # UI markup
    ├── style.css        # cyberpunk/retro CRT terminal styling
    └── script.js         # calls the Gemini API directly from the browser
```

## Run it

```bash
cd pitch-analyzer
npm install
npm start
```

Then open **http://localhost:3001**

## Using it

1. Paste your Gemini API key into the AUTH KEY field (get one free at
   https://aistudio.google.com/apikey). It stays in your browser tab only —
   it's sent straight from your browser to Google's API, never touches any
   server of ours.
2. Either paste your pitch text into the PITCH INPUT box, or click
   "UPLOAD DECK (.PDF / .PPTX)" to pull text straight out of a deck.
   Both can be combined — uploaded text is appended below anything typed.
3. Click RUN ANALYSIS.
4. Read the generated report: a risk score (0-100, shown as a gauge),
   summary, strengths, risks, market/team assessment, verdict, and
   follow-up questions.

## Notes

- Model used: `gemini-2.5-flash`. Change the `MODEL` constant in
  `public/script.js` if you want a different Gemini model.
- PDF text extraction uses PDF.js; PPTX extraction unzips the file client-side
  with JSZip and reads slide XML. Both run entirely in the browser — no file
  ever leaves your machine except as extracted text sent to Gemini.
- Legacy binary `.ppt` files aren't supported, only modern `.pptx`.
- No backend API calls, no database, no build step — just static files
  served by Express and a client-side fetch to Google's API.

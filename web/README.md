# Resonax website

React + Vite + Tailwind + shadcn/ui + Lucide icons. Inter (headings) and Poppins (body).

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # production files in web/dist
```

The page reads `public/data/replay.json` and `public/data/results.json`.
Regenerate them from the repo root after changing the model or experiments:

```bash
python experiments/export_web_data.py
```

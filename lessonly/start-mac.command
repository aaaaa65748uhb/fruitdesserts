#!/bin/bash
# Double-click to start Lessonly on a Mac (also works on Linux).
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)'; then
  echo
  echo "צריך להתקין פעם אחת את Node.js (גרסה 22.18 ומעלה, הכפתור LTS)."
  echo "הדף ייפתח עכשיו. אחרי ההתקנה יש ללחוץ שוב פעמיים על הקובץ הזה."
  open "https://nodejs.org" 2>/dev/null || xdg-open "https://nodejs.org" 2>/dev/null
  read -r -p "Enter לסגירה "
  exit 1
fi

echo "מכין את Lessonly. בפעם הראשונה זה לוקח דקה או שתיים..."
npm install --no-audit --no-fund --loglevel=error && npm run build --silent -- --logLevel error || {
  echo; echo "ההכנה לא הצליחה. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב."
  read -r -p "Enter לסגירה "
  exit 1
}
node server/index.ts --open

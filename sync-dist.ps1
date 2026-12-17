New-Item -ItemType Directory -Force -Path .\dist | Out-Null
Copy-Item .\index.html, .\styles.css, .\app.js, .\sw.js, .\icon-192.png, .\icon-512.png .\dist\ -Force
npx cap sync android

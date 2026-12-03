# Shortly – URL Shortener

Node.js + Express + SQLite. Rate limiting, security headers, custom aliases, click tracking.

## Local chalane ke liye
```bash
npm install
npm start          # http://localhost:3000
```

## Environment variables
| Name | Matlab |
|------|--------|
| `PORT` | Server port (hosting automatically set karti hai) |
| `BASE_URL` | Aapka domain, jaise `https://short.example.com` |
| `DB_PATH` | SQLite file ka path (persistent disk par rakho) |

## Publish karna (Render.com – easiest)
1. Is folder ko GitHub repo me push karo.
2. Render.com par **New → Web Service** → repo select karo.
3. Build command: `npm install`  |  Start command: `npm start`
4. **Disk add karo** (Mount path `/data`) aur env var set karo: `DB_PATH=/data/data.db`
   (Free plan par disk nahi milti, to links restart par ud sakte hain. Paid plan lo ya VPS use karo.)
5. `BASE_URL` me apna URL/domain daalo.
6. Custom domain: Render → Settings → Custom Domains, aur domain provider me CNAME record daalo.

## Publish karna (VPS: Ubuntu)
```bash
sudo apt install -y nodejs npm nginx
npm install --omit=dev
sudo npm i -g pm2
BASE_URL=https://short.example.com PORT=3000 pm2 start server.js --name shortly
pm2 save && pm2 startup
```
Nginx reverse proxy `proxy_pass http://127.0.0.1:3000;` lagao, phir `sudo certbot --nginx` se free HTTPS.

## API
- `POST /api/shorten` body `{ "url": "...", "alias": "optional" }`
- `GET /api/stats/:code`
- `GET /:code` → redirect

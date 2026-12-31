# पहल — जलेऊ गाँव

Village help board. The owner posts who needs help (photo, what they need, their UPI QR).
Everyone else opens the app, sees the list, reacts and replies. Money goes straight to the
person's own UPI account — the app never touches payments.

Files:
- `index.html` — the app (installable PWA)
- `config.js` — backend URL (`apiUrl`)
- `Code.gs` — Google Apps Script backend (Sheet = database, Drive = photos)
- `setup.html` — one-time setup guide in Hindi
- `?demo=1` — sample data, for a look before the backend is set up

Data lives in the owner's own Google account: a spreadsheet named "Pahal Jaleu — Data"
and a Drive folder "Pahal Jaleu". Only the owner can post (owner code); everyone can
read, react and reply.

# Zephyr Parks: Theme Park and Water Park Ticket Booking and Rides Fast-Pass System

A responsive web app where visitors buy entry for **Zephyr Land** (theme park), **Lagoon Cove** (water park) or a combo ticket, then reserve **Fast-Pass** time windows for individual rides.

Built with plain HTML, CSS and JavaScript. No framework, no build step, no backend.

## Features

- Three-step booking flow: Tickets, Fast-Pass, Checkout, with a live order summary
- Park choice (theme, water, combo), 30-day date picker with crowd forecast
- Weekend peak pricing (+15%), age-based ticket prices, add-ons, promo code
- Water park closed on Tuesdays (those dates are disabled for water and combo tickets)
- Fast-Pass: per-ride time windows, limited capacity, no overlapping start times, children blocked from thrill rides, live standby wait times
- Trio saver: 15% off Fast-Passes when 3 or more rides are booked
- GST (18%) calculation and itemised total
- Checkout with validation: UPI ID, card (Luhn check, expiry, CVV) or net banking; terms checkbox. Card details are never stored
- My passes: saved in the browser (`localStorage`), cancel with refund rule (full refund 24 h or more before opening), add to calendar (.ics), print ticket
- Scannable QR code on every pass, park open/closed status, typical vs live queue times
- FAQ, terms and policies, accessible keyboard and screen-reader support, dark mode, print styles

## Project structure

```
index.html        the whole site: Home, Book, Parks & rides, Plan your visit, FAQ & policies
css/style.css     all styling (light and dark themes, print styles)
js/app.js         booking logic, pricing, validation, rendering, page router
js/qrcode.js      QR generator (Kazuhiko Arase, MIT licence)
assets/           favicon and the animated park illustration
README.md
```

The pages are sections inside `index.html`. A small router in `js/app.js` shows one at a time based on the URL hash (`#/parks`, `#/plan`, `#/faq`, `#/book`, `#/passes`), so the menu behaves like separate pages and works on GitHub Pages with no server setup.

## Run locally

Open `index.html` in a browser (or use VS Code Live Server), or serve the folder:

```bash
python -m http.server 8000
# then visit http://localhost:8000
```

## Test data

| Field | Value |
|---|---|
| Promo code | `ZEPHYR10` (10% off tickets) |
| UPI ID | `test@okbank` |
| Card number | `4111 1111 1111 1111`, any future expiry (e.g. `12/30`), any 3-digit CVV |
| Declined card | `4000 0000 0000 0002` (shows a bank-decline error) |
| Mobile | any 10-digit number starting with 6 to 9 |

## Deploy on GitHub Pages

1. Create a new repository on GitHub (for example `zephyr-parks`).
2. Push the code:

```bash
git init
git add .
git commit -m "Initial commit: Zephyr Parks ticket booking and Fast-Pass system"
git branch -M main
git remote add origin https://github.com/<your-username>/zephyr-parks.git
git push -u origin main
```

3. On GitHub open **Settings > Pages**, set **Source** to *Deploy from a branch*, choose **main** and **/ (root)**, then Save.
4. After about a minute the site is live at `https://<your-username>.github.io/zephyr-parks/`.

Netlify or Vercel also work: import the repository and deploy with no build command and the root folder as the output.

## Limitations

This is a front-end demo. There is no server, so no real payments, no emails or SMS, and no shared availability between users. Bookings live only in the visitor's browser. The QR code is a real, scannable code, but it only encodes the booking details and is not checked against any server.

## Team

- Salman
- Himanshu Kumar
- Avni Sharma

Lovely Professional University

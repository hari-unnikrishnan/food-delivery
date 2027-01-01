# ZestCraft — Food Delivery & Restaurant Management ERP Platform

Full-stack Food Delivery, Restaurant Management, Delivery Partner, and Admin ERP platform built with **React (Vite + Tailwind CSS + Framer Motion)** and **Django REST Framework + JWT + SQLite/MySQL/PostgreSQL**.

## Quick Start (Local Development)

### 1. Start Django Backend
```powershell
cd "E:\Food Delivery Application Master\food-delivery\backend"
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py seed_data
.\venv\Scripts\python.exe manage.py runserver
```
Backend runs at `http://127.0.0.1:8000` (API health: `/api/health/`).

### 2. Start React Frontend
Open a second terminal:
```powershell
cd "E:\Food Delivery Application Master\food-delivery\frontend"
npm run dev
```
Frontend runs at `http://localhost:5173`.

## Public frontend

The GitHub Pages frontend URL is [https://hari-unnikrishnan.github.io/food-delivery/](https://hari-unnikrishnan.github.io/food-delivery/).
Its sign-in and registration forms use browser-only demo accounts stored on the current
device. Its restaurant, category, and food pages use a sample catalog bundled with the
frontend. The browser demo also saves cart, wishlist, delivery addresses, orders, and
simulated tracking locally. Checkout offers only a simulated no-charge payment or
demo Cash on Delivery; it does not collect card/UPI details or process a real payment.
Accounts and demo data are not shared across browsers or devices and can be lost when
browser storage is cleared. Reviews, password reset, restaurant/delivery/admin
features, and real payment processing still require the Django API. Do not use
browser-only demo authentication or ordering for production.

The cart quantity control supports up to **1,000,000,000 units per product**, while
demo checkout enforces the sample catalog's available stock.

## Install on a phone

The frontend is an installable web app. Deploy it to an HTTPS address (the Render
static site in the hosting section uses HTTPS), then open that address on your phone:

- **Android:** open the site in Chrome and tap **Install app** when prompted. You can
  also use Chrome's menu → **Install app** or **Add to Home screen**.
- **iPhone:** open the site in Safari, tap **Share** → **Add to Home Screen** → **Add**.

`localhost` on a phone means the phone itself, not your computer. A computer's local
network address over plain HTTP is not a secure installable site; use the deployed
HTTPS site to install and test on a phone. Browser-demo orders work locally on that
device; live orders and tracking require the API.

## Seeded Test Accounts (Local Development Only)

These demo passwords work only in local development. When `DEBUG=False`, seeding
disables password login for the sample customer, restaurant, and delivery accounts.
Set the administrator password through `INITIAL_ADMIN_PASSWORD` in Render.

| Role | Username | Password | Portal |
| :--- | :--- | :--- | :--- |
| Customer | `alex_customer` | `Customer@123` | Storefront (`/`) |
| Restaurant | `chef_marco` | `Chef@123` | Kitchen Portal (`/restaurant-dashboard`) |
| Delivery | `rider_sam` | `Rider@123` | Rider App (`/delivery-dashboard`) |
| Admin ERP | `admin` | `Admin@123` | Admin ERP (`/admin-dashboard`) |

## Backend Razorpay UPI checkout

The **Secure UPI QR (Razorpay)** option creates an INR Razorpay order and opens
Razorpay Checkout, which shows the available UPI app or scan-to-pay option. The API
verifies the payment signature and gateway payment status before confirming the order.
Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env` using Razorpay test
keys for local testing. Never put the secret in frontend environment variables or
commit it. Configure live keys only in the backend deployment's secret environment
variables after the merchant account is activated. Other payment methods remain
sandbox/demo flows. Local backend development exposes **UPI Demo (no charge)** when
`PAYMENT_DEMO_MODE=True`; selecting it simulates successful payment and opens order
tracking without contacting Razorpay. Simulation is always blocked when Django
`DEBUG` is disabled. The separately configured **Direct UPI QR** sends payment
directly to the configured UPI account; its amount is entered by the customer and
the app cannot verify the transfer. Orders stay pending until an administrator
checks the account and confirms receipt in Admin ERP → Payments. Direct UPI refunds
must be handled manually outside the app. Its generated QR includes the exact INR
amount and order reference and opens a UPI app through the standard `upi://pay` link.
Configure `DIRECT_UPI_QR_ENABLED`, `DIRECT_UPI_ID`, and `DIRECT_UPI_PAYEE_NAME` in
the backend environment.

## Switching to MySQL
Edit `backend/.env`:
```env
DB_ENGINE=mysql
DB_NAME=zestcraft_db
DB_USER=root
DB_PASSWORD=your_password
DB_HOST=127.0.0.1
DB_PORT=3306
```
Then run `.\venv\Scripts\python.exe manage.py migrate` and `seed_data`.

## Free demo hosting (Render + Neon)

The root `render.yaml` defines a Render static frontend and Django API. Neon supplies
the PostgreSQL database; the deployed app must use PostgreSQL because Render's free
service does not keep a local SQLite database between restarts.

1. Push this project to a GitHub repository. The root `.gitignore` excludes local
   virtual environments, SQLite data, and build output. Never commit `.env` files.
2. Create a Neon project and copy its PostgreSQL connection string with SSL enabled.
3. In Render, choose **New → Blueprint**, connect the repository, and apply
   `render.yaml`. Set `DATABASE_URL` on the `zestcraft-api` service to the Neon
   connection string before deployment.
4. To deliver password-reset codes, set `EMAIL_HOST`, `EMAIL_HOST_USER`,
   `EMAIL_HOST_PASSWORD`, and `DEFAULT_FROM_EMAIL` in the API service's environment.
   For Gmail, use an App Password, not your normal account password. Without SMTP,
   production disables reset-code generation rather than writing codes to server logs.
   For UPI payments, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the API
   service using Razorpay keys; do not expose the secret in the frontend.
5. After deployment, create an administrator from the API service's Render Shell:
   `python manage.py createsuperuser`. Add restaurants and menu items through the
   admin interface.

The blueprint runs migrations when the API starts. Render's free web service sleeps
when idle, and Neon free databases suspend after inactivity, so the first request
after a pause may be slow. This setup is for demos, not production order processing.

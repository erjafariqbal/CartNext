-- Demo login for LOCAL testing (demo@cartnest.test / Demo@1234). Not applied to the online database by default.
INSERT OR IGNORE INTO users (name, email, phone, password_hash) VALUES ('Demo Shopper', 'demo@cartnest.test', '9876543210', 'pbkdf2$sha256$100000$Y2FydG5lc3QtZGVtby1zYWx0$w4yQRqXaQpHGDuKLLlM+2dREQMGwh/lVEdN8JQxxNAw=');

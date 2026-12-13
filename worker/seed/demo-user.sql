-- Demo login for LOCAL testing (demo@cartnest.test / Demo@1234). Not applied to the online database by default.
INSERT OR IGNORE INTO users (name, email, phone, password_hash) VALUES ('Demo Shopper', 'demo@cartnest.test', '9876543210', 'pbkdf2$sha256$100000$d4bEpDfk3TT8dviL5wpJwQ==$1YhvELWE1kgH5jYNPaT+/ER7Rr/HXqVzATpztqBeV4o=');

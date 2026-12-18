Firebase Auth helper (self-hosted copy of https://meiko-33002.firebaseapp.com/__/auth/*),
so CUMIE's Google sign-in runs on the same domain as the app (needed for iPhone Home Screen app / Safari ITP).
GitHub Pages serves /__/auth/handler from handler.html. Refresh these files from the firebaseapp.com URLs now and then.
Google Cloud OAuth client must list https://aryameiko.github.io/__/auth/handler as an authorized redirect URI.

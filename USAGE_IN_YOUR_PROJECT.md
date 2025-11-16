# How to Use in Your N-Back Landing Page

## Option 1: Local Package (Development)

1. In your main project, install the local package:

```bash
npm install ./firebase-email-collector
```

2. Update your `src/index.html` script section:

```html
<script type="module">
  import { EmailCollector } from "@nback/firebase-email-collector";

  // Your existing Firebase config
  const firebaseConfig = {
    apiKey: "AIzaSyCL7NkBjSi4usI9cDztJzN7pC9HLVty9RE",
    authDomain: "landing-page-ed295.firebaseapp.com",
    databaseURL: "https://landing-page-ed295-default-rtdb.firebaseio.com",
    projectId: "landing-page-ed295",
    storageBucket: "landing-page-ed295.firebasestorage.app",
    messagingSenderId: "458752537136",
    appId: "1:458752537136:web:c36c1a456cf06d7f3df3f5",
    measurementId: "G-5WP6T8TFC",
  };

  // Create collector with your settings
  const collector = new EmailCollector(firebaseConfig, {
    collectionPath: "dual-n-back-pro-landing-page",
    onSuccess: (result) => {
      console.log("Email saved:", result.id);
      // Track with Google Analytics
      if (typeof gtag !== "undefined") {
        gtag("event", "email_submitted", {
          event_category: "engagement",
          event_label: "waitlist",
        });
      }
    },
    onError: (error) => {
      console.error("Submission failed:", error);
    },
  });

  // Your existing UI code
  lucide.createIcons();
  const modal = document.getElementById("email-modal");
  const ctaButtons = document.querySelectorAll(".cta-button");
  const closeModalBtn = document.getElementById("close-modal");
  const emailForm = document.getElementById("email-form");
  const emailFormContainer = document.getElementById("email-form-container");
  const successMessage = document.getElementById("success-message");
  const emailInput = document.getElementById("email-input");

  const openModal = () => {
    modal.classList.remove("hidden");
    emailFormContainer.classList.remove("hidden");
    successMessage.classList.add("hidden");
    emailInput.value = "";
  };

  const closeModal = () => {
    modal.classList.add("hidden");
  };

  ctaButtons.forEach((button) => {
    button.addEventListener("click", (e) => {
      e.preventDefault();
      openModal();
    });
  });

  closeModalBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  // Simplified form submission using the package
  emailForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = emailInput.value;
    const submitButton = emailForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;

    try {
      await collector.submitEmail(email);

      // Show success message
      emailFormContainer.classList.add("hidden");
      successMessage.classList.remove("hidden");

      // Close modal after 3 seconds
      setTimeout(() => {
        closeModal();
        submitButton.disabled = false;
      }, 3000);
    } catch (error) {
      alert("Sorry, something went wrong. Please try again.");
      submitButton.disabled = false;
    }
  });
</script>
```

## Option 2: Publish to npm (Production)

1. Update package name in `firebase-email-collector/package.json` if needed
2. Create npm account: https://www.npmjs.com/signup
3. Login and publish:

```bash
cd firebase-email-collector
npm login
npm publish --access public
```

4. Then in any project:

```bash
npm install @nback/firebase-email-collector firebase
```

## Option 3: Use from CDN (No Build Step)

If you want to keep using CDN imports, you can use the built files directly:

```html
<script type="module">
  // Import the package from your server
  import { EmailCollector } from "./firebase-email-collector/dist/index.esm.js";

  // Or after publishing to npm, use unpkg:
  // import { EmailCollector } from 'https://unpkg.com/@nback/firebase-email-collector';

  // Rest of your code...
</script>
```

## Benefits of Using the Package

✓ **Reusable**: Drop into any project with 2 lines of code
✓ **Maintainable**: Update once, use everywhere
✓ **Cleaner**: Separates Firebase logic from UI code
✓ **Testable**: Can write unit tests for the package
✓ **Extensible**: Easy to add features like duplicate detection, rate limiting, etc.

## Next Steps

1. Test locally first with Option 1
2. Once working, publish to npm with Option 2
3. Use in all your future landing pages!

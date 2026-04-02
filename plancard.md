# Plan: Car Card Standardization & Image Lightbox

## 1. Standardize Car Card & Image Sizes
**Goal:** Prevent layout shifts when switching images or expanding details, and ensure all cards look uniform.

### CSS Changes (`src/app/globals.css`)
- **Image Container:** Set a fixed aspect ratio for `.car-image-container` (e.g., `aspect-ratio: 16 / 9`) and remove fixed `height: 220px`.
- **Card Height:** Ensure `.car-card` has a consistent structure. Use `display: flex; flex-direction: column;` to push the footer to the bottom.
- **Image Fit:** Use `object-fit: cover` to ensure images fill the standardized container without distortion.
- **Featured Card:** Adjust the `.featured-car` grid to maintain height consistency if possible, or ensure it doesn't disrupt the flow of regular cards.

---

## 2. Image Lightbox with Swiping & Navigation
**Goal:** Allow users to click any car image to see it enlarged and browse through that car's gallery.

### Logic Changes (`src/components/CarsSection.tsx`)
- **State Management:**
  - `activeLightbox`: Store the ID of the car being viewed in the lightbox (or `null`).
  - `lightboxIndex`: Store the current image index within that car's gallery.
- **Navigation:**
  - Add `nextLightboxImage` and `prevLightboxImage` functions.
  - Bind arrow keys (Left/Right) for desktop users.
- **Swiping Logic:**
  - Use `onTouchStart` and `onTouchEnd` to calculate horizontal swipe distance.
  - Trigger navigation if swipe distance exceeds a threshold (e.g., 50px).
- **Trigger:** Wrap the car image in a clickable element (or add `onClick` to the image) to open the lightbox.

---

## 3. Files to Modify
- `src/app/globals.css`: Layout and lightbox styling.
- `src/components/CarsSection.tsx`: Modal implementation and interaction logic.

---

## 4. Testing Plan
- **Layout:** Verify all car cards are the same height and images have identical proportions.
- **Lightbox:**
  - Click an image -> Modal opens with the enlarged image.
  - Click arrows -> Navigate through the car's images.
  - Swipe (mobile emulation) -> Navigate through images.
  - Close Modal -> Click "X" or backdrop.

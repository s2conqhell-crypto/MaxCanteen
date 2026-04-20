# Requirements Document

## Introduction

This feature converts the existing CanteenFlow web application into a mobile-first web app optimized for devices with screen widths between 320px and 1024px. The app serves three user roles — Employee, Vendor, and Admin — each with distinct workflows. The conversion covers responsive layout restructuring, touch-friendly interaction patterns, card-based content presentation, Progressive Web App (PWA) capabilities, lazy loading, and performance-oriented UX improvements such as loading indicators, smooth scrolling, and sticky navigation elements.

The existing codebase uses React + TypeScript, Tailwind CSS v4, Vite, Express.js, and motion/react. A bottom navigation bar already exists in `Layout.tsx` for mobile viewports. This feature builds on that foundation without breaking existing desktop (≥1024px) behavior.

---

## Glossary

- **App**: The CanteenFlow canteen management web application.
- **Viewport**: The visible area of the browser window on the user's device.
- **Mobile viewport**: A viewport width between 320px and 767px (inclusive).
- **Tablet viewport**: A viewport width between 768px and 1024px (inclusive).
- **Desktop viewport**: A viewport width above 1024px.
- **Bottom Nav**: The fixed bottom navigation bar rendered on mobile and tablet viewports.
- **Card**: A self-contained, rounded UI block used to display a single entity (menu item, order, user) instead of a table row.
- **Touch target**: An interactive element (button, link, input) that a user taps with a finger.
- **PWA**: Progressive Web App — a web application that can be installed on a device and supports offline functionality via a service worker.
- **Service Worker**: A browser script that intercepts network requests and enables offline caching.
- **Web App Manifest**: A JSON file (`manifest.json`) that describes the PWA to the browser (name, icons, display mode, theme color).
- **Lazy loading**: Deferring the loading of a component or resource until it is needed.
- **Skeleton screen**: A placeholder UI that mimics the shape of content while it is loading.
- **Sticky header**: A page header that remains fixed at the top of the viewport during vertical scroll.
- **Sticky action bar**: A bottom bar that remains fixed at the bottom of the viewport, typically containing primary actions.
- **Smooth scrolling**: CSS or JS-driven scrolling that animates position changes rather than jumping instantly.
- **Employee**: A user with the `employee` role who browses the menu, adds items to a cart, places orders, and views order history.
- **Vendor**: A user with the `vendor` role who views active (paid) orders, marks them as complete, and views order history.
- **Admin**: A user with the `admin` role who manages menu items, inventory, users, reports, and system settings.
- **Layout**: The `Layout.tsx` component that wraps all authenticated views and renders the sidebar (desktop) and Bottom Nav (mobile/tablet).
- **EmployeeDashboard**: The `EmployeeDashboard.tsx` component serving the Employee role.
- **VendorDashboard**: The `VendorDashboard.tsx` component serving the Vendor role.
- **AdminDashboard**: The `AdminDashboard.tsx` component serving the Admin role.
- **UserManagement**: The `UserManagement.tsx` component for admin user administration.
- **Settings**: The `Settings.tsx` component for system configuration.

---

## Requirements

### Requirement 1: Responsive Viewport Foundation

**User Story:** As a user on any device, I want the app to render correctly at any screen width between 320px and 1024px, so that I can use the app comfortably on my phone or tablet without horizontal scrolling or clipped content.

#### Acceptance Criteria

1. THE App SHALL render without horizontal overflow at viewport widths of 320px, 375px, 390px, 414px, 768px, and 1024px.
2. WHEN the viewport width is below 768px, THE Layout SHALL hide the sidebar and display the Bottom Nav.
3. WHEN the viewport width is between 768px and 1024px, THE Layout SHALL hide the sidebar and display the Bottom Nav.
4. WHEN the viewport width is above 1024px, THE Layout SHALL display the sidebar and hide the Bottom Nav.
5. THE App SHALL use fluid widths (percentages or `w-full`) rather than fixed pixel widths for all primary content containers on mobile and tablet viewports.
6. THE App SHALL set the HTML `<meta name="viewport">` tag to `width=device-width, initial-scale=1` to prevent browser zoom scaling on load.

---

### Requirement 2: Bottom Navigation Bar

**User Story:** As a mobile or tablet user, I want a persistent bottom navigation bar with clearly labeled, large touch targets, so that I can switch between sections of the app with one thumb tap.

#### Acceptance Criteria

1. WHEN the viewport width is at most 1024px, THE Bottom Nav SHALL be visible and fixed to the bottom of the viewport.
2. THE Bottom Nav SHALL display only the navigation items relevant to the authenticated user's role.
3. WHEN a navigation item is active, THE Bottom Nav SHALL display a visible active indicator (highlight, color change, or underline) on that item.
4. THE Bottom Nav SHALL render each navigation item with a touch target height of at least 48px and width of at least 48px.
5. WHEN the user taps a Bottom Nav item, THE App SHALL navigate to the corresponding route without a full page reload.
6. THE Bottom Nav SHALL remain visible above all page content, including modals and bottom sheets, by maintaining a z-index higher than page content but lower than modal overlays.
7. WHEN the Bottom Nav contains more than 5 items for the Admin role, THE Bottom Nav SHALL display at most 5 items and group overflow items under a "More" entry or use horizontal scrolling within the bar.

---

### Requirement 3: Touch-Friendly Inputs and Buttons

**User Story:** As a mobile user, I want all interactive elements to be large enough to tap accurately with my finger, so that I can use the app without accidentally triggering the wrong action.

#### Acceptance Criteria

1. THE App SHALL render all primary action buttons with a minimum height of 48px and minimum width of 48px on mobile and tablet viewports.
2. THE App SHALL render all form input fields (`<input>`, `<select>`, `<textarea>`) with a minimum height of 48px on mobile and tablet viewports.
3. WHEN a form input field receives focus on a mobile device, THE App SHALL not programmatically zoom the viewport (achieved by setting `font-size` of inputs to at least 16px).
4. THE App SHALL render icon-only buttons (such as edit, delete, and close icons) with a minimum touch target of 44px × 44px, using padding to extend the tappable area if the icon itself is smaller.
5. THE App SHALL space adjacent touch targets at least 8px apart to reduce accidental mis-taps.
6. WHEN a button is in a disabled state, THE App SHALL render it with reduced opacity (≤50%) and prevent tap interaction.

---

### Requirement 4: Card-Based Layout (Replacing Tables)

**User Story:** As a mobile user, I want data that was previously shown in tables to be displayed as scrollable cards, so that I can read and interact with each record without horizontal scrolling.

#### Acceptance Criteria

1. WHEN the viewport width is below 768px, THE AdminDashboard inventory tab SHALL display each menu item as a card instead of a table row.
2. WHEN the viewport width is below 768px, THE AdminDashboard reports tab order list SHALL display each order as a card instead of a table row.
3. WHEN the viewport width is below 768px, THE VendorDashboard order history tab SHALL display each completed order as a card.
4. WHEN the viewport width is below 768px, THE UserManagement component SHALL display each user as a card.
5. WHEN the viewport width is at or above 768px, THE App MAY display tables or a mixed layout for the inventory and reports sections.
6. EACH card SHALL display all fields that were previously visible in the corresponding table row, without truncating required information.
7. WHEN a card represents a tappable entity (e.g., an order with a receipt), THE card SHALL have a visible tap affordance (e.g., a chevron icon or highlighted border) and a touch target covering the full card area.

---

### Requirement 5: Vertical Scrolling Layout

**User Story:** As a mobile user, I want the app to use vertical scrolling as the primary navigation pattern, so that I can browse content naturally with a swipe gesture.

#### Acceptance Criteria

1. THE App SHALL lay out all primary content sections in a single vertical column on mobile viewports (320px–767px).
2. WHEN content sections are displayed side-by-side on desktop, THE App SHALL stack them vertically on mobile viewports.
3. THE App SHALL enable smooth scrolling on the main content area using `scroll-behavior: smooth` or equivalent.
4. WHEN a user scrolls the main content area, THE sticky header and Bottom Nav SHALL remain fixed and not scroll with the content.
5. WHERE horizontal scrolling is used (e.g., category filter chips in EmployeeDashboard), THE App SHALL hide the scrollbar visually while keeping the scroll interaction functional.

---

### Requirement 6: Sticky Headers and Action Bars

**User Story:** As a mobile user, I want important context (page title, search bar) and primary actions (checkout, complete order) to remain visible as I scroll, so that I don't have to scroll back to the top to take action.

#### Acceptance Criteria

1. WHEN the user scrolls down on the EmployeeDashboard menu tab, THE search input bar SHALL remain sticky at the top of the viewport below the mobile header.
2. WHEN the Employee's cart contains at least one item, THE App SHALL display a sticky bottom action bar (or floating button) showing the cart item count and total, fixed above the Bottom Nav.
3. WHEN the Vendor views an active order card, THE "Complete" button SHALL be accessible without scrolling (either within the card or in a sticky action bar).
4. THE mobile top header in Layout SHALL be sticky at the top of the viewport on mobile viewports.
5. WHEN the Admin is on the menu tab, THE "Add New Item" action button SHALL be accessible without scrolling past the content area (placed in a sticky top bar or as a floating action button).

---

### Requirement 7: Loading Indicators and Skeleton Screens

**User Story:** As a mobile user on a slower connection, I want to see visual feedback while content is loading, so that I know the app is working and I don't think it has frozen.

#### Acceptance Criteria

1. WHEN the EmployeeDashboard is fetching menu items, THE App SHALL display skeleton screen placeholders in the shape of menu item cards until the data is available.
2. WHEN the VendorDashboard is fetching orders, THE App SHALL display a loading indicator (spinner or skeleton cards) until the data is available.
3. WHEN the AdminDashboard is fetching menu items or orders, THE App SHALL display skeleton screen placeholders until the data is available.
4. WHEN a button action is in progress (e.g., "Place Order", "Complete Order", "Save Settings"), THE App SHALL display a loading spinner inside the button and disable the button to prevent duplicate submissions.
5. WHEN a page-level data fetch fails, THE App SHALL display an inline error message within the affected section rather than a blank screen.
6. THE skeleton screen placeholders SHALL visually match the approximate size and shape of the content they represent.

---

### Requirement 8: Progressive Web App (PWA) Support

**User Story:** As a mobile user, I want to install the app on my home screen and use it in an app-like full-screen mode, so that I have quick access without opening a browser and the experience feels native.

#### Acceptance Criteria

1. THE App SHALL include a Web App Manifest file (`/manifest.json`) with at minimum: `name`, `short_name`, `start_url`, `display: "standalone"`, `background_color`, `theme_color`, and icon entries for 192×192px and 512×512px sizes.
2. THE App SHALL register a Service Worker on first load in production builds.
3. WHEN the Service Worker is active, THE App SHALL cache the application shell (HTML, CSS, JS bundles) so that the app loads from cache when the device is offline.
4. WHEN the device is offline and the user opens the app, THE App SHALL display the cached shell and show an offline indicator rather than a browser error page.
5. WHEN the device is offline and the user attempts an API call (e.g., fetch menu, fetch orders), THE App SHALL display a user-readable offline message within the affected section.
6. WHEN a browser supports the PWA install prompt, THE App SHALL not suppress the browser's native install prompt, allowing users to add the app to their home screen.
7. THE App's `index.html` SHALL include a `<link rel="manifest">` tag pointing to `/manifest.json` and a `<meta name="theme-color">` tag matching the manifest's `theme_color`.

---

### Requirement 9: Lazy Loading of Route Components

**User Story:** As a mobile user, I want the app to load quickly on first visit, so that I can start using it without waiting for all code to download.

#### Acceptance Criteria

1. THE App SHALL use React's `lazy()` and `Suspense` to code-split each major dashboard component (`AdminDashboard`, `EmployeeDashboard`, `VendorDashboard`, `UserManagement`, `Settings`) into separate JS chunks.
2. WHEN a lazy-loaded component is being fetched, THE App SHALL display a fallback loading indicator (spinner or skeleton) via the `Suspense` `fallback` prop.
3. THE Vite build SHALL produce separate JS chunks for each lazy-loaded component, verifiable in the build output.
4. THE App SHALL preload the chunk for the authenticated user's primary dashboard component after the initial page load to reduce perceived navigation latency.

---

### Requirement 10: App-Like UI and Animations

**User Story:** As a mobile user, I want the app to feel smooth and native, with transitions and micro-interactions that match the quality of a mobile app, so that the experience is pleasant and intuitive.

#### Acceptance Criteria

1. WHEN the user navigates between tabs within a dashboard (e.g., "Daily Menu" ↔ "My Orders" in EmployeeDashboard), THE App SHALL animate the content transition using a slide or fade animation via motion/react.
2. WHEN a bottom sheet or modal opens, THE App SHALL animate it sliding up from the bottom (for bottom sheets) or scaling in from center (for modals) using motion/react.
3. WHEN a bottom sheet or modal closes, THE App SHALL animate it sliding down or scaling out using motion/react.
4. THE App SHALL use `overscroll-behavior: contain` on scrollable inner containers to prevent scroll chaining to the parent page.
5. WHEN the user pulls down on the main content area on mobile, THE App SHALL not trigger the browser's native pull-to-refresh gesture on pages where it would cause unintended data reloads (achieved via `overscroll-behavior-y: contain`).
6. THE App SHALL apply `touch-action: manipulation` to all interactive elements to eliminate the 300ms tap delay on mobile browsers that do not support `touch-events`.

---

### Requirement 11: Employee Role — Mobile Menu and Cart Experience

**User Story:** As an Employee on a mobile device, I want to browse the daily menu, manage my cart, and place an order entirely within a thumb-friendly interface, so that I can order food quickly during a short break.

#### Acceptance Criteria

1. WHEN the Employee views the menu on a mobile viewport, THE EmployeeDashboard SHALL display menu items as full-width cards in a single-column layout.
2. WHEN the Employee taps "Add to Cart" on a menu item card, THE App SHALL update the cart count in the sticky cart action bar immediately without a page reload.
3. WHEN the Employee opens the cart bottom sheet, THE App SHALL display all cart items with quantity controls (increment, decrement) and a "Place Order" button within the bottom sheet.
4. WHEN the Employee taps "Place Order" and the order is successfully submitted, THE App SHALL close the cart bottom sheet, clear the cart, and navigate to the "My Orders" tab.
5. WHEN the Employee views "My Orders" on a mobile viewport, THE EmployeeDashboard SHALL display each order as a card with status badge, order ID, date, and total amount.
6. WHEN the Employee taps a receipt button on an order card, THE App SHALL open the receipt modal with full order details.

---

### Requirement 12: Vendor Role — Mobile Order Management Experience

**User Story:** As a Vendor on a mobile device, I want to see incoming orders clearly and mark them as complete with a single tap, so that I can manage the queue efficiently from a tablet or phone at the counter.

#### Acceptance Criteria

1. WHEN the Vendor views active orders on a mobile viewport, THE VendorDashboard SHALL display each pending order as a full-width card showing order ID, customer name, items, and a "Complete" button.
2. THE "Complete" button on each active order card SHALL meet the minimum touch target size of 48px height.
3. WHEN the Vendor taps "Complete" on an order card, THE App SHALL optimistically update the UI to move the order to the "Recently Done" section and confirm with the server.
4. WHEN the Vendor views order history on a mobile viewport, THE VendorDashboard SHALL display completed orders as scrollable cards.
5. WHEN the Vendor taps an order card in history, THE App SHALL open the receipt modal.
6. THE VendorDashboard SHALL display the auto-refresh countdown or last-updated timestamp in a non-intrusive location that does not interfere with order card readability.

---

### Requirement 13: Admin Role — Mobile Management Experience

**User Story:** As an Admin on a mobile device, I want to manage menu items, view inventory, and access reports from my phone or tablet, so that I can perform administrative tasks without needing a desktop.

#### Acceptance Criteria

1. WHEN the Admin views the menu tab on a mobile viewport, THE AdminDashboard SHALL display menu items as cards in a single-column layout with edit and delete actions accessible via tap.
2. WHEN the Admin taps "Add New Item" on a mobile viewport, THE App SHALL open the item creation form as a bottom sheet or full-screen modal that is fully scrollable and usable on a 320px-wide screen.
3. WHEN the Admin views the inventory tab on a mobile viewport, THE AdminDashboard SHALL display each inventory item as a card showing item name, category, stock level (with progress bar), and status badge.
4. WHEN the Admin views the reports tab on a mobile viewport, THE AdminDashboard SHALL display charts in a single-column layout, each chart occupying the full viewport width.
5. WHEN the Admin views the dashboard overview on a mobile viewport, THE AdminDashboard SHALL display stat cards in a 2-column grid (2×2) rather than a 4-column row.
6. WHEN the Admin views the Settings page on a mobile viewport, THE Settings component SHALL stack the settings navigation and content panels vertically in a single column.

---

### Requirement 14: Offline Indicator and Network Awareness

**User Story:** As a mobile user on an unreliable network, I want the app to clearly communicate when I am offline, so that I understand why data is not loading and I don't submit duplicate orders.

#### Acceptance Criteria

1. WHEN the device loses network connectivity, THE App SHALL display a persistent, non-blocking offline banner or toast notification informing the user they are offline.
2. WHEN the device regains network connectivity, THE App SHALL dismiss the offline indicator and optionally display a brief "Back online" confirmation.
3. WHEN the device is offline and the Employee attempts to place an order, THE App SHALL prevent the submission and display an inline error message explaining that an internet connection is required.
4. WHEN the device is offline and the Vendor attempts to complete an order, THE App SHALL prevent the action and display an inline error message.
5. THE offline indicator SHALL be visually distinct (e.g., a colored banner or icon) and not obstruct primary content or the Bottom Nav.

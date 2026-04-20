# Implementation Plan: Mobile-First Optimization

## Overview

Convert CanteenFlow into a mobile-first PWA by adding service worker support, lazy loading, an offline indicator, skeleton screens, touch-friendly sizing, and smooth scrolling. Changes are applied incrementally — infrastructure first, then shared components, then per-dashboard polish.

## Tasks

- [x] 1. Install vite-plugin-pwa and add PWA assets
  - [x] 1.1 Install vite-plugin-pwa as a dev dependency
    - Run `npm install --save-dev vite-plugin-pwa`
    - Verify the package appears in `devDependencies` in `package.json`
    - _Requirements: 8.1, 8.2_

  - [x] 1.2 Create `public/manifest.json`
    - Add fields: `name`, `short_name`, `start_url: "/"`, `display: "standalone"`, `background_color: "#f8f9fa"`, `theme_color: "#2563eb"`, and icon entries for 192×192 and 512×512
    - _Requirements: 8.1_

  - [x] 1.3 Add placeholder PWA icons
    - Create `public/icons/icon-192.png` and `public/icons/icon-512.png` (simple placeholder PNGs are sufficient; real icons can be swapped later)
    - _Requirements: 8.1_

- [x] 2. Update `index.html` with PWA meta tags
  - Replace the existing `<title>` and `<meta viewport>` with the full PWA head block:
    - `<meta name="viewport" content="width=device-width, initial-scale=1" />`
    - `<meta name="theme-color" content="#2563eb" />`
    - `<meta name="mobile-web-app-capable" content="yes" />`
    - `<meta name="apple-mobile-web-app-capable" content="yes" />`
    - `<meta name="apple-mobile-web-app-status-bar-style" content="default" />`
    - `<meta name="apple-mobile-web-app-title" content="CanteenFlow" />`
    - `<link rel="manifest" href="/manifest.json" />`
    - `<link rel="apple-touch-icon" href="/icons/icon-192.png" />`
    - `<title>CanteenFlow</title>`
  - _Requirements: 1.6, 8.7_

- [x] 3. Update `vite.config.ts` with VitePWA plugin
  - Import `VitePWA` from `vite-plugin-pwa`
  - Add `VitePWA({ registerType: 'autoUpdate', manifest: false, includeAssets: ['icons/*.png'], workbox: { globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'], navigateFallback: '/index.html', runtimeCaching: [{ urlPattern: /^\/api\//, handler: 'NetworkOnly' }, { urlPattern: /\/uploads\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'uploads-cache' } }] } })` to the plugins array
  - _Requirements: 8.2, 8.3_

- [x] 4. Update `src/main.tsx` to register the service worker
  - Import `registerSW` from `virtual:pwa-register`
  - After `createRoot(...).render(...)`, add: `if ('serviceWorker' in navigator) { registerSW({ immediate: false }) }`
  - _Requirements: 8.2_

- [x] 5. Create `src/hooks/useNetworkStatus.ts`
  - Implement `useNetworkStatus()` hook that:
    - Initialises `isOnline` from `navigator.onLine`
    - Subscribes to `window` `online` and `offline` events to update state
    - Cleans up event listeners on unmount
    - Returns `{ isOnline: boolean }`
  - _Requirements: 14.1, 14.2_

- [x] 6. Create `src/components/OfflineBanner.tsx`
  - Implement `OfflineBanner` component that:
    - Reads `isOnline` from `useNetworkStatus`
    - Shows a dark banner with `WifiOff` icon when offline
    - On transition from offline → online, briefly shows a green "Back online" banner for 2 seconds then unmounts
    - Uses `motion/react` `AnimatePresence` for slide-up/slide-down animation
    - Positions above the Bottom Nav: `fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-4 right-4 lg:bottom-4 lg:left-auto lg:right-4 lg:w-80 z-40`
  - _Requirements: 14.1, 14.2, 14.5_

- [x] 7. Create `src/components/PageSkeleton.tsx`
  - Implement `PageSkeleton` component that renders three `animate-pulse` card-shaped blocks as a Suspense fallback:
    ```tsx
    <div className="p-4 md:p-8 space-y-4 animate-pulse">
      <div className="h-8 w-48 bg-slate-100 rounded-xl" />
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="bg-white rounded-[2rem] h-32 border border-slate-100" />
      ))}
    </div>
    ```
  - _Requirements: 9.2_

- [x] 8. Update `src/App.tsx` with `React.lazy()` and `Suspense`
  - Replace static imports of `AdminDashboard`, `EmployeeDashboard`, `VendorDashboard`, `UserManagement`, and `Settings` with `React.lazy()` equivalents
  - Import `lazy`, `Suspense` from `react` and `PageSkeleton` from `./components/PageSkeleton`
  - Wrap the `<Routes>` tree in `<Suspense fallback={<PageSkeleton />}>`
  - Add a `useEffect` that prefetches the user's primary dashboard chunk after login:
    - `if (user.role === 'admin') import('./components/AdminDashboard')`
    - `if (user.role === 'vendor') import('./components/VendorDashboard')`
    - `if (user.role === 'employee') import('./components/EmployeeDashboard')`
  - _Requirements: 9.1, 9.2, 9.4_

- [x] 9. Update `src/components/Layout.tsx`
  - Change all `md:` breakpoint classes to `lg:` for sidebar/bottom-nav switching:
    - `hidden md:flex` → `hidden lg:flex` (sidebar `<aside>`)
    - `md:hidden` → `lg:hidden` (mobile top header `<header>`)
    - `hidden md:flex` → `hidden lg:flex` (tablet+ top bar `<div>`)
    - `pb-20 md:pb-8` → `pb-20 lg:pb-8` (main content padding)
    - `md:hidden` → `lg:hidden` (mobile welcome block)
    - `md:hidden` → `lg:hidden` (bottom nav `<nav>`)
  - Add `sticky top-0 z-30` to the mobile top `<header>` element
  - Add `scroll-smooth overscroll-y-contain` to the `<main>` element
  - Import and render `<OfflineBanner />` inside the main area, before `<main>`
  - _Requirements: 1.2, 1.3, 1.4, 2.1, 5.3, 5.4, 6.4, 10.4, 10.5_

- [x] 10. Update `src/index.css` with global touch and scroll utilities
  - Inside `@layer base`, add:
    - `html { scroll-behavior: smooth; }`
    - `button, a, input, select, textarea, [role="button"] { touch-action: manipulation; }`
    - `input, select, textarea { font-size: max(16px, 1rem); }`
  - Inside `@layer utilities`, add:
    - `.overscroll-contain { overscroll-behavior: contain; }`
  - _Requirements: 3.3, 5.3, 10.6_

- [x] 11. Update `src/components/EmployeeDashboard.tsx`
  - Cart FAB: change `bottom-24` to `bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]`
  - Cart bottom sheet inner scroll div: add `overscroll-contain` class
  - "Add to Cart" button: add `min-h-[48px]` to existing classes
  - Qty increment/decrement buttons: change `w-8 h-8` to `w-10 h-10 min-w-[44px] min-h-[44px]`
  - Offline guard in `handleCheckout`: add `if (!navigator.onLine) { alert('You are offline. Please reconnect to place an order.'); return; }` before the fetch call
  - _Requirements: 3.1, 3.4, 6.2, 10.4, 11.3, 14.3_

- [x] 12. Update `src/components/VendorDashboard.tsx`
  - Add `loading` state initialised to `true`; set to `false` after first `fetchOrders` resolves
  - When `loading === true` and `orders.length === 0`, render 3 skeleton cards in the pending orders area (matching the shape of active order cards with `animate-pulse`)
  - Receipt modal body `<div className="p-8 space-y-6">`: add `overflow-y-auto max-h-[90vh] overscroll-contain`
  - Offline guard in `handleComplete`: add `if (!navigator.onLine) { alert('You are offline. Please reconnect to complete this order.'); return; }` before the fetch call
  - _Requirements: 7.2, 10.4, 12.1, 14.4_

- [x] 13. Update `src/components/AdminDashboard.tsx`
  - Stat cards grid: change `grid-cols-1 md:grid-cols-2 lg:grid-cols-4` to `grid-cols-2 lg:grid-cols-4`
  - Menu cards grid: change `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` to `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`
  - Edit/delete icon buttons on menu cards: change `p-2.5` to `p-3`
  - Inventory tab: wrap the existing `<table>` in a conditional — on `< md` viewports render cards instead of the table. Use a `hidden md:block` wrapper for the table and a `md:hidden` wrapper for a card list that maps `menu` items to cards showing name, category, stock (with progress bar), and status badge
  - Modal form `<input>` and `<select>` elements: change `py-2` to `py-3 min-h-[48px]`
  - "Add New Item" and "Import CSV" buttons: add `min-h-[48px]` to existing classes
  - _Requirements: 3.1, 3.2, 3.4, 4.1, 13.1, 13.3, 13.5_

- [x] 14. Update `src/components/UserManagement.tsx`
  - Replace the `if (loading) return <div ...>Loading users...</div>` guard with inline skeleton cards rendered inside the main grid when `loading === true`:
    ```tsx
    {loading ? (
      Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white rounded-[2rem] p-6 border border-slate-100 animate-pulse">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl" />
            <div className="space-y-2">
              <div className="h-4 w-32 bg-slate-100 rounded-lg" />
              <div className="h-3 w-20 bg-slate-50 rounded-lg" />
            </div>
          </div>
          <div className="h-8 bg-slate-50 rounded-xl mb-3" />
          <div className="h-6 w-24 bg-slate-50 rounded-full" />
        </div>
      ))
    ) : ( /* existing users.map(...) */ )}
    ```
  - Icon buttons (Key, Trash): change `p-2` to `p-3`
  - Modal `<input>` and `<select>` elements: change `py-2` to `py-3 min-h-[48px]`
  - Modal action buttons: add `min-h-[48px]` to existing `py-3` classes
  - Export buttons (Excel, PDF): add `min-h-[48px]` to existing `py-3` classes
  - _Requirements: 3.1, 3.2, 3.4, 4.4, 7.2_

- [x] 15. Update `src/components/Settings.tsx`
  - All `<input>` and `<select>` elements: change `py-2.5` to `py-3 min-h-[48px]`
  - All "Save Changes" buttons: add `min-h-[48px]` to existing `py-3` classes
  - _Requirements: 3.1, 3.2_

- [x] 16. Final checkpoint — verify build and integration
  - Run `npm run build` and confirm:
    - Separate JS chunks exist for `AdminDashboard`, `EmployeeDashboard`, `VendorDashboard`, `UserManagement`, and `Settings` in `dist/assets/`
    - `dist/manifest.json` is present
    - A Workbox-generated service worker file is present in `dist/`
  - Fix any TypeScript or build errors before marking complete
  - Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 8.1, 8.2, 8.3, 9.1, 9.3_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP (none in this plan — no property-based tests apply per the design document)
- The design document explicitly states property-based testing is not applicable for this feature (UI/infrastructure changes with no complex algorithmic logic)
- Each task references specific requirements for traceability
- Tasks 1–4 are the PWA infrastructure layer; complete them before moving to UI tasks
- Tasks 5–7 are shared utilities; complete them before Layout and dashboard tasks
- Task 9 (Layout breakpoint changes) must be done before testing any dashboard on tablet viewports

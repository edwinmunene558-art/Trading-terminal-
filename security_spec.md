# CRAFIS Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation (`/users/{userId}`)**: A buyer's email, phone number, and delivery address may only be read or written by that authenticated user (`request.auth.uid == userId`) or a verified Admin.
2. **Cart Ownership (`/users/{userId}/cart/{cartItemId}`)**: Cart items inherit parent ownership and require `userId == request.auth.uid` and bounded quantity (`1..50`).
3. **Catalog Integrity (`/products/{productId}`)**: Only Admins may create, delete, or alter product prices, descriptions, or restock inventory. Verified buyers may only perform a strictly bounded stock decrement (`1..20` units, never negative) during checkout.
4. **50% Deposit Enforcement (`/orders/{orderId}`)**: An order cannot be created unless `depositPaidKes * 2 >= totalKes - 1` (minimum 50% deposit), `buyerId == request.auth.uid`, initial `status == 'deposit_paid'`, and `createdAt == request.time`. Buyers can never modify `status`, `totalKes`, or `depositPaidKes` after creation.
5. **Notification Integrity (`/notifications/{notificationId}`)**: Automated Email/SMS receipts must reference an existing `orderId` via `exists()`, and can only be read by the order's `buyerId` or an Admin.
6. **Event & AI Alert Protection (`/activity_events` & `/owner_alerts`)**: Only Admins can list or read operational activity streams and AI owner alerts; signed-in verified users can only append `activity_events` attributed to their own `actorId`.
7. **Admin Bootstrapping (`/admins/{uid}`)**: Verified admin email `edwinmunene558@gmail.com` (`email_verified == true`) is bootstrapped as owner; only existing Admins can register additional admin UIDs.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User PII Read**: Unauthenticated or Buyer B calls `get(/users/buyerA)` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User Profile**: Buyer A sends `{ ...validProfile, isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects).
3. **Underpaid Deposit Order**: Buyer A creates order with `totalKes: 10000, depositPaidKes: 2000` -> `PERMISSION_DENIED` (fails 50% deposit invariant).
4. **Buyer Order Status Tampering**: Buyer A updates their order from `deposit_paid` to `delivered` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Order**: Buyer A creates order with `buyerId: "buyerB"` -> `PERMISSION_DENIED`.
6. **Negative Stock Attack**: Buyer A decrements product stock below `0` -> `PERMISSION_DENIED`.
7. **Price Manipulation on Product**: Buyer A updates `priceKes` on `/products/prod_1` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Attacker creates document with 500-char invalid ID containing slashes/spaces -> `PERMISSION_DENIED` (`isValidId`).
9. **Client Timestamp Forgery**: Buyer creates order with `createdAt` in the past instead of `request.time` -> `PERMISSION_DENIED`.
10. **Blanket Order List Scraping**: Buyer A lists `/orders` without filtering `buyerId == buyerA` -> `PERMISSION_DENIED`.
11. **Unverified Email Spoofing**: Attacker with `email == 'edwinmunene558@gmail.com'` and `email_verified: false` tries admin write -> `PERMISSION_DENIED`.
12. **Orphaned Notification Creation**: Buyer creates `/notifications/n1` pointing to non-existent `orderId: "fake_order"` -> `PERMISSION_DENIED` (`exists()` fails).

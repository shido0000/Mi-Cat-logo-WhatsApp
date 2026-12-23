# Security Specification — Mi Catálogo WhatsApp

## Data Invariants
1. Every `/stores/{storeId}` document must have an immutable `ownerUid` matching `request.auth.uid` on creation, valid ID format (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and server timestamps (`request.time`) on `createdAt`/`updatedAt`.
2. Public reads (`get` and `list`) on `/stores/{storeId}` and `/stores/{storeId}/products/{productId}` are only permitted when `isPublished == true` or the requester is the authenticated store owner or bootstrap admin.
3. Writes (`create`, `update`, `delete`) on `/stores/{storeId}` and `/stores/{storeId}/products/{productId}` require an authenticated, email-verified user who is the parent store's `ownerUid` (or bootstrap admin).
4. `/stores/{storeId}/private/settings` holds merchant-only secrets (`adminPin`, `cubaCardNumber`, `paypalUrl`, `activationCode`) and is completely isolated from public reads (`allow list: if false;` and owner-only `get`/write).
5. All string fields enforce explicit `.size()` bounds and `affectedKeys().hasOnly(...)` blocks any shadow/ghost fields.

## Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Store Create**: `{ ownerUid: "victim_uid", ... }` by `attacker_uid` -> Rejected (`incoming().ownerUid == request.auth.uid`).
2. **Shadow / Ghost Field Injection**: `{ ..., isAdmin: true }` on store or product write -> Rejected (`keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`).
3. **Owner Hijack on Store Update**: `{ ownerUid: "attacker_uid" }` -> Rejected (`incoming().ownerUid == existing().ownerUid` and `affectedKeys().hasOnly(...)`).
4. **Path ID Poisoning**: Creating `/stores/../../../etc/passwd` or 500-char ID -> Rejected (`isValidId(storeId)`).
5. **Orphan Product Write**: Creating product under `/stores/nonexistent-store/products/p1` -> Rejected (`exists(...)` and parent `ownerUid == request.auth.uid`).
6. **Cross-Tenant Product Modification**: User B updating User A's product -> Rejected (`getStore(storeId).ownerUid == request.auth.uid`).
7. **Timestamp Forgery**: Sending `createdAt` or `updatedAt` != `request.time` -> Rejected (`incoming().createdAt == request.time`).
8. **PII / PIN Snooping**: Anonymous or non-owner calling `get` or `list` on `/stores/{storeId}/private/settings` -> Rejected.
9. **Unpublished Store Scraping**: Anonymous user reading `/stores/{unpublishedId}` or listing unpublished stores -> Rejected (`existing().isPublished == true`).
10. **Oversized Image Blob / Denial of Wallet**: Sending a 900KB `imageDataUrl` or 10KB `businessName` -> Rejected (`size() <= 180000`, `size() <= 80`).
11. **Invalid PIN Format**: Setting `adminPin: "abcd"` or `"12345"` -> Rejected (`matches('^[0-9]{4}$')`).
12. **Unverified Email Spoof**: Signing in with `email == 'jonyperez1099@gmail.com'` and `email_verified == false` -> Rejected (`request.auth.token.email_verified == true`).

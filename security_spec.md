# JARVISX Security Specification (Payload-First TDD)

## 1. Data Invariants

1. **Strict User Ownership**: Every profile, conversation, message, memory, task, document, chunk, and automation log belongs exclusively to `request.auth.uid` and requires `request.auth.token.email_verified == true` for writes.
2. **Master Gate Relational Integrity**: Chat messages can only be created inside an existing conversation owned by the caller. Document chunks can only be created under an existing document owned by the caller.
3. **Immutable Ownership & Creation Timestamps**: `ownerId`, `uid`, `documentId`, and `createdAt` can never be modified after creation.
4. **Server-Enforced Temporal Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time`.
5. **Strict Key & Size Bounds**: Every write enforces `hasAll(...)` and `hasOnly(...)` with strict string lengths, enum allowlists, and bounded arrays to prevent shadow fields or resource-exhaustion payloads.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)

1. **Shadow Field Injection**: Creating a `MemoryItem` with an extra undeclared field `{ isAdmin: true }`.
2. **Identity Spoofing**: Creating a `TaskItem` under `/users/userA/tasks/t1` with `ownerId: "userB"` while signed in as `userA`.
3. **Cross-User Read/List**: Listing `/users/userB/memories` while signed in as `userA`.
4. **Unverified Email Write**: Creating a `UserProfile` when `request.auth.token.email_verified == false`.
5. **Client-Spoofed Timestamp**: Creating a `TaskItem` with a backdated `createdAt` instead of `serverTimestamp()`.
6. **Immutable Field Mutation**: Updating `createdAt` or `ownerId` on an existing `MemoryItem`.
7. **ID Poisoning**: Creating a document at `/users/{uid}/memories/invalid id with spaces and 200 chars...`.
8. **Payload Size Exhaustion**: Writing a 50,000-character string into `MemoryItem.content` (limit 4,000).
9. **Orphaned Subcollection Write**: Creating a `ChatMessage` under a non-existent `conversationId`.
10. **Invalid Enum Value**: Setting `TaskItem.priority` to `"urgent"` (not in `['low', 'medium', 'high']`).
11. **Unbounded Array Injection**: Attaching 25 `sourceUrls` to a `ChatMessage` (limit 10) or an invalid non-number `embedding` array on `DocumentChunk`.
12. **Blanket User Directory Scraping**: Calling `list` on `/users`.

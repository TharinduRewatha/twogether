# Database schema (MongoDB / Mongoose)

All models live in `src/models`. Collection names are the pluralised model names.

## users
| field | notes |
|---|---|
| username, email (unique, lowercase) | |
| passwordHash | bcrypt, `select:false`; absent for OAuth-only users |
| avatar, role (`user`/`admin`), provider (`credentials`/`google`/`apple`) | |
| emailVerified, disabled, lastLogin, createdAt | |
| coupleId → couples | |
| xp, gamesPlayed, levelsCompleted | aggregate counters |
| streak `{current, longest, lastDay}` | personal daily streak |
| preferences `{sound, reducedMotion, showOnLeaderboard, emailNotifications}` | |
Indexes: `email` unique, `role`, `disabled`, `coupleId`, `xp:-1`.

## couples
`partnerOne`, `partnerTwo` (null until joined), `inviteCode` (unique), `coupleName`, `status`
(`pending`/`active`/`dissolved`), `anniversary`, `sharedXP`, `currentStreak`, `longestStreak`, `lastStreakDay`,
`partnerOneLastDay`, `partnerTwoLastDay`, `gamesTogether`, `weeklyClaims[]`, `pairedAt`, `createdAt`.
Indexes: `inviteCode` unique, partners, `status`, `sharedXP:-1`.

## games  (admin-editable metadata)
`gameSlug` (unique, matches the code module), `name`, `tagline`, `description`, `thumbnail`, `category[]`,
`difficulty`, `supportedModes[]` (from code), `enabledModes[]` (admin), `minPlayers`, `totalLevels`
(published count), `status` (`draft`/`published`/`archived`), `isActive`, `order`, `accent`, `howToPlay[]`,
`previewable`, `seo{title,description,body[]}`, `playCount`.

## gamecategories
`slug` (unique), `name`, `description`, `order`.

## levels
`gameId`, `gameSlug`, `levelNumber`, `title`, `difficulty`, `configuration` (Mixed; **validated by the
engine's `configSchema`** on every write), `initialGameState` (optional fixed start), `rewards{xp, perfectBonus}`, `isPublished`.
Indexes: `(gameId, levelNumber)` unique, `(gameSlug, isPublished, levelNumber)`.

## gamesessions
| field | notes |
|---|---|
| gameId, gameSlug, levelId, levelNumber | |
| coupleId, createdBy, players[] | seat order = engine player index |
| gameMode | `solo`/`coop`/`competitive`/`async` |
| sessionStatus | `active`/`completed`/`failed`/`abandoned` |
| currentGameState | full engine state (Mixed) — **the save game** |
| currentPlayerTurn, progress | denormalised from `engine.getStatus` for lists |
| seed, options | deterministic start; resolved options |
| version | optimistic concurrency counter |
| activeMs, firstActionAt, lastActionAt | server-side timing |
| processedActionIds[] | last 50 action ids — idempotency |
| activeKey | unique **sparse** — one active session per player/couple + level + mode; unset when finished |
| challengeId | duels / daily / custom words |
| result `{score, stars, perfect, stats, xpAwarded, rewards}` | computed server-side |
| startedAt, lastPlayedAt, completedAt | |
Indexes: `activeKey` unique sparse, `(players, sessionStatus, lastPlayedAt)`, `(coupleId, sessionStatus, completedAt)`, `challengeId`.

## gameevents
`sessionId`, `playerId`, `eventType`, `eventData` (the action), `version`, `timestamp`. A TTL index removes events after 180 days.

## playerprogress
`userId`, `coupleId`, `gameId`, `gameSlug`, `currentLevel`, `completedLevels[]`, `unlockedLevels[]`, `totalXP`,
`bestScores{ "<level>": {score, stars, timeMs, perfect, achievedAt} }`, `timesPlayed`, `lastPlayedAt`.
Index: `(userId, gameId)` **unique** (no duplicate progress), `(gameSlug, totalXP:-1)`.
Individual progress lives here; shared couple progress lives in `couples.sharedXP`, `gamesTogether` and the streak fields.

## achievements / userachievements
Achievements: `key` (unique), `name`, `description`, `icon`, `criteria{type, value, game}`, `rewardXP`, `tier`, `order`.
UserAchievements: `(userId, achievementId)` unique, `unlockedAt`.
Criteria types: `levelsCompleted`, `gamesTogether`, `gameLevels`, `perfectLevels`, `coupleStreak`, `totalXP`,
`challengesWon`, `photosUploaded`, `quizPerfect`, `speedRun`.

## challenges
`coupleId`, `ownerKey` (daily), `gameId`, `gameSlug`, `levelNumber`, `type` (`duel`/`daily`/`custom-word`),
`createdBy`, `assignedTo[]`, `status`, `challengeData{seed, message, custom}` (custom words are never sent to the guesser),
`results[{userId, sessionId, score, stars, timeMs, completedAt}]`, `winnerId`, `dailyKey`, `bonusAwarded`, `expiresAt`, `createdAt`.
Indexes: `(ownerKey, dailyKey)` unique for daily challenges, `(assignedTo, status, createdAt)`.

## notifications / activities
Notifications: `userId`, `type`, `title`, `body`, `link`, `read`, `createdAt` (TTL 120 days).
Activities: `coupleId`, `actorId`, `type`, `message`, `data`, `createdAt`.

## xpledgers
`userId`, `coupleId`, `amount`, `reason`, `gameSlug`, `refKey` (**unique**: idempotent rewards), `createdAt`.
Powers the weekly leaderboard.

## media
`ownerId`, `coupleId`, `kind` (`photo`/`thumbnail`), `visibility` (`private`/`public`), `storage` (`mongo`/`cloudinary`),
`data` (Buffer, `select:false`), `cloudinaryPublicId`, `contentType`, `size`, `width`, `height`, `caption`, `hidden`, `createdAt`.

## messages
`coupleId`, `senderId`, `text` (≤1000), `clientId` (unique per couple: dedupes resends), `kind`, `hidden`, `createdAt`, `readAt`.

## customquestions
`coupleId`, `authorId`, `gameSlug`, `category`, `ask`, `guess`, `type`, `options[]`, `hidden`.

## tokens
`userId`, `type` (`verify`/`reset`), `tokenHash` (SHA-256; the raw token only ever lives in the email), `expiresAt` (TTL).

## reports
`reporterId`, `targetType`, `targetId`, `targetUserId`, `reason`, `snapshot`, `status`, `resolution`, `createdAt`, `resolvedAt`.

## Seeding & migrations
`npm run seed` is idempotent. It upserts categories, installs every registered game module with its levels,
and upserts achievements. `npm run seed:reset` re-applies code defaults. Schema changes are additive with
Mongoose defaults, and indexes are created automatically (`autoIndex`). Run `npm run validate-levels` after manual edits.

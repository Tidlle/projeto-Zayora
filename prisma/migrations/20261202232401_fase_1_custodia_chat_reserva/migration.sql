-- AlterTable
ALTER TABLE "Order" ADD COLUMN "reservedUntil" DATETIME;

-- CreateTable
CREATE TABLE "OrderMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderMessage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OrderMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Listing" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "priceCents" INTEGER NOT NULL,
    "ticketType" TEXT NOT NULL DEFAULT 'INTEIRA',
    "sector" TEXT,
    "acceptsOffers" BOOLEAN NOT NULL DEFAULT false,
    "sellTogether" BOOLEAN NOT NULL DEFAULT false,
    "deliveryMethod" TEXT NOT NULL DEFAULT 'TRANSFERENCIA',
    "proofUrl" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "moderationNote" TEXT,
    "aiRiskScore" INTEGER,
    "aiRiskReason" TEXT,
    "aiFairPriceCents" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Listing_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Listing_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Listing" ("acceptsOffers", "aiFairPriceCents", "aiRiskReason", "aiRiskScore", "createdAt", "deliveryMethod", "eventId", "id", "moderationNote", "notes", "priceCents", "proofUrl", "quantity", "sector", "sellerId", "status", "ticketType", "updatedAt") SELECT "acceptsOffers", "aiFairPriceCents", "aiRiskReason", "aiRiskScore", "createdAt", "deliveryMethod", "eventId", "id", "moderationNote", "notes", "priceCents", "proofUrl", "quantity", "sector", "sellerId", "status", "ticketType", "updatedAt" FROM "Listing";
DROP TABLE "Listing";
ALTER TABLE "new_Listing" RENAME TO "Listing";
CREATE INDEX "Listing_eventId_status_idx" ON "Listing"("eventId", "status");
CREATE INDEX "Listing_sellerId_idx" ON "Listing"("sellerId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "OrderMessage_orderId_createdAt_idx" ON "OrderMessage"("orderId", "createdAt");

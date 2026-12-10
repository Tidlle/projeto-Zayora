-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Listing" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "priceCents" INTEGER NOT NULL,
    "previousPriceCents" INTEGER,
    "originalPriceCents" INTEGER,
    "ticketType" TEXT NOT NULL DEFAULT 'INTEIRA',
    "sector" TEXT,
    "eventDates" TEXT,
    "acceptsOffers" BOOLEAN NOT NULL DEFAULT false,
    "autoAcceptMinCents" INTEGER,
    "sellTogether" BOOLEAN NOT NULL DEFAULT false,
    "absorbsBuyerFee" BOOLEAN NOT NULL DEFAULT false,
    "competitorRule" TEXT NOT NULL DEFAULT 'OFF',
    "minPriceCents" INTEGER,
    "deliveryMethod" TEXT NOT NULL DEFAULT 'TRANSFERENCIA',
    "vaultEnabled" BOOLEAN NOT NULL DEFAULT false,
    "vaultLinksEncrypted" TEXT,
    "vaultFileUrl" TEXT,
    "physicalState" TEXT,
    "physicalCity" TEXT,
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
INSERT INTO "new_Listing" ("absorbsBuyerFee", "acceptsOffers", "aiFairPriceCents", "aiRiskReason", "aiRiskScore", "autoAcceptMinCents", "competitorRule", "createdAt", "deliveryMethod", "eventDates", "eventId", "id", "minPriceCents", "moderationNote", "notes", "originalPriceCents", "physicalCity", "physicalState", "previousPriceCents", "priceCents", "proofUrl", "quantity", "sector", "sellTogether", "sellerId", "status", "ticketType", "updatedAt") SELECT "absorbsBuyerFee", "acceptsOffers", "aiFairPriceCents", "aiRiskReason", "aiRiskScore", "autoAcceptMinCents", "competitorRule", "createdAt", "deliveryMethod", "eventDates", "eventId", "id", "minPriceCents", "moderationNote", "notes", "originalPriceCents", "physicalCity", "physicalState", "previousPriceCents", "priceCents", "proofUrl", "quantity", "sector", "sellTogether", "sellerId", "status", "ticketType", "updatedAt" FROM "Listing";
DROP TABLE "Listing";
ALTER TABLE "new_Listing" RENAME TO "Listing";
CREATE INDEX "Listing_eventId_status_idx" ON "Listing"("eventId", "status");
CREATE INDEX "Listing_status_priceCents_idx" ON "Listing"("status", "priceCents");
CREATE INDEX "Listing_sellerId_idx" ON "Listing"("sellerId");
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,
    "subtotalCents" INTEGER NOT NULL,
    "feeCents" INTEGER NOT NULL,
    "paymentFeeCents" INTEGER NOT NULL DEFAULT 0,
    "totalCents" INTEGER NOT NULL,
    "sellerPayoutCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AGUARDANDO_PAGAMENTO',
    "paymentMethod" TEXT,
    "paymentProvider" TEXT,
    "externalPaymentId" TEXT,
    "pixQrCode" TEXT,
    "pixCopyPaste" TEXT,
    "paymentUrl" TEXT,
    "autoDelivered" BOOLEAN NOT NULL DEFAULT false,
    "deliveryLinksEncrypted" TEXT,
    "deliveryNote" TEXT,
    "deliveryFileUrl" TEXT,
    "paidAt" DATETIME,
    "deliveredAt" DATETIME,
    "confirmedAt" DATETIME,
    "releasedAt" DATETIME,
    "cancelledAt" DATETIME,
    "reservedUntil" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Order_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Order" ("buyerId", "cancelledAt", "code", "confirmedAt", "createdAt", "deliveredAt", "deliveryFileUrl", "deliveryNote", "eventId", "externalPaymentId", "feeCents", "id", "listingId", "paidAt", "paymentFeeCents", "paymentMethod", "paymentProvider", "paymentUrl", "pixCopyPaste", "pixQrCode", "quantity", "releasedAt", "reservedUntil", "sellerId", "sellerPayoutCents", "status", "subtotalCents", "totalCents", "unitPriceCents") SELECT "buyerId", "cancelledAt", "code", "confirmedAt", "createdAt", "deliveredAt", "deliveryFileUrl", "deliveryNote", "eventId", "externalPaymentId", "feeCents", "id", "listingId", "paidAt", "paymentFeeCents", "paymentMethod", "paymentProvider", "paymentUrl", "pixCopyPaste", "pixQrCode", "quantity", "releasedAt", "reservedUntil", "sellerId", "sellerPayoutCents", "status", "subtotalCents", "totalCents", "unitPriceCents" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE UNIQUE INDEX "Order_code_key" ON "Order"("code");
CREATE UNIQUE INDEX "Order_externalPaymentId_key" ON "Order"("externalPaymentId");
CREATE INDEX "Order_buyerId_idx" ON "Order"("buyerId");
CREATE INDEX "Order_sellerId_idx" ON "Order"("sellerId");
CREATE INDEX "Order_eventId_status_idx" ON "Order"("eventId", "status");
CREATE INDEX "Order_status_idx" ON "Order"("status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

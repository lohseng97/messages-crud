-- CreateIndex
CREATE INDEX "Message_conversationId_unsentAt_idx" ON "Message"("conversationId", "unsentAt");

-- AlterTable
-- Aditivo y sin pérdida de datos: los usuarios existentes conservan su fila y
-- quedan con supabaseUserId NULL hasta su primer login validado por Supabase.
ALTER TABLE "User" ADD COLUMN "supabaseUserId" TEXT;

-- CreateIndex
-- UNIQUE permite varios NULL en PostgreSQL, así que no bloquea a los usuarios previos.
CREATE UNIQUE INDEX "User_supabaseUserId_key" ON "User"("supabaseUserId");

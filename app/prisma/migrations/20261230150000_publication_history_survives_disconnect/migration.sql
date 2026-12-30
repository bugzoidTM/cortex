-- Desconectar uma rede não apaga mais o histórico de publicações.
ALTER TABLE "Publication" DROP CONSTRAINT "Publication_connectionId_fkey";
ALTER TABLE "Publication" ALTER COLUMN "connectionId" DROP NOT NULL;
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "SocialConnection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

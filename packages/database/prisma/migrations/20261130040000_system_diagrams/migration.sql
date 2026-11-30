-- Diagrams of the system being built (architecture, main flows, data model), drawn by the agent in Mermaid.
CREATE TABLE "SystemDiagram" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "about" TEXT,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemDiagram_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SystemDiagram_projectId_slug_key" ON "SystemDiagram"("projectId", "slug");

ALTER TABLE "SystemDiagram" ADD CONSTRAINT "SystemDiagram_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

import type { Metadata } from "next";
import { KanbanBoard } from "@/components/kanban/kanban-board";

export const metadata: Metadata = {
  title: "Kanban Board",
  description: "Move your applications through each stage one paw at a time.",
};

export default function KanbanPage() {
  return <KanbanBoard />;
}

"use client";

import type { KitItem, PreparednessTask } from "./types";
import { CATEGORY_LABELS, KIT_CATEGORY_LABELS } from "./data";

/**
 * Generates a downloadable preparedness summary PDF (client-side, jsPDF).
 * Works in demo mode and connected mode alike.
 */
export async function generateReportPdf(input: {
  name: string;
  email: string;
  tasks: PreparednessTask[];
  kit: KitItem[];
  savedGuides: string[];
}) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  let y = margin;

  const line = (text: string, size = 11, bold = false, gap = 16) => {
    if (y > 780) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(16, 27, 45);
    const wrapped = doc.splitTextToSize(text, 500);
    doc.text(wrapped, margin, y);
    y += wrapped.length * (size + 3) + gap;
  };

  doc.setFillColor(16, 27, 45);
  doc.rect(0, 0, 595, 64, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("DisasterReady — Preparedness Report", margin, 40);
  y = 96;

  line(`Prepared for: ${input.name} (${input.email})`, 12, true, 8);
  line(`Generated: ${new Date().toLocaleString()}`, 10, false, 20);

  const done = input.tasks.filter((t) => t.completed).length;
  const ready = input.kit.filter((i) => i.ready).length;
  line(
    `Summary: ${done}/${input.tasks.length} planner tasks complete · ${ready}/${input.kit.length} kit supplies ready · ${input.savedGuides.length} saved guides.`,
    11,
    false,
    22
  );

  line("Preparedness tasks", 14, true, 10);
  for (const t of input.tasks) {
    line(
      `${t.completed ? "[x]" : "[ ]"} ${t.title} — ${CATEGORY_LABELS[t.category]} (${t.priority} priority)`,
      10,
      false,
      6
    );
  }
  y += 10;

  line("Emergency kit", 14, true, 10);
  for (const i of input.kit) {
    line(
      `${i.ready ? "[x]" : "[ ]"} ${i.name} — ${KIT_CATEGORY_LABELS[i.category]} (qty ${i.quantity})`,
      10,
      false,
      6
    );
  }
  y += 10;

  line("Saved safety guides", 14, true, 10);
  for (const g of input.savedGuides) line(`• ${g}`, 10, false, 6);
  if (input.savedGuides.length === 0) line("None saved yet.", 10, false, 6);

  y += 14;
  line(
    "This report is an educational preparedness summary. In an emergency, always follow official instructions from local authorities and call your local emergency number.",
    9,
    false,
    6
  );

  doc.save("disasterready-preparedness-report.pdf");
}

export function stageTone(stage: string) {
  if (stage === "New Inquiry" || stage === "Nurturing") return "text-red-700";
  if (["Appointment Booked", "Consultation Complete", "Contract Sent"].includes(stage)) return "text-amber-600";
  if (stage === "Contract Signed" || stage === "Deposit Paid") return "text-green-700";
  return "text-muted-foreground";
}

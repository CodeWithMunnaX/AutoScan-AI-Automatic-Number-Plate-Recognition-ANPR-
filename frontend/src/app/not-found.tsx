import Link from "next/link";
import Plate from "@/components/Plate";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <Plate text="40 4N OT FOUND" size="lg" muted />
      <p className="mt-6 text-ink-soft">That page does not exist.</p>
      <Link href="/" className="btn-dark mt-4">Back to scanner</Link>
    </div>
  );
}

export default function IndiaCode() {
  return (
    <section className="flex min-h-[calc(100vh-8rem)] flex-col gap-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#71717A] dark:text-[#94A3B8]">
          Legal Reference
        </p>
        <h1 className="mt-1 font-serif-heading text-3xl font-bold text-[#0F172A] dark:text-[#E2E8F0]">
          India Code
        </h1>
      </div>
      <div className="flex-1 overflow-hidden rounded-lg border border-[#E4E4E7] bg-white shadow-sm dark:border-[#1F2937] dark:bg-[#111827]">
        <iframe
          src="https://www.indiacode.nic.in/"
          title="India Code legal reference"
          className="h-full min-h-[720px] w-full border-0"
        />
      </div>
    </section>
  );
}

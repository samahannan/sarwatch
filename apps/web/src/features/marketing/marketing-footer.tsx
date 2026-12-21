import { copy } from "./copy";

export function MarketingFooter() {
  return (
    <footer className="type-caption mx-auto flex w-full max-w-280 flex-col gap-1 px-5 py-6 text-mute desk:flex-row desk:justify-between desk:px-8">
      <p>{copy.footer.copyright}</p>
      <p>{copy.footer.disclaimer}</p>
    </footer>
  );
}

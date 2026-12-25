import Link from "next/link";
import { publicMetadata } from "../lib/publicMetadata";
import { guides } from "./data";

export const metadata = publicMetadata({
  title: "Resume writing guides and examples",
  description: "Compare before and after resume bullets for retail, engineering and internships. Check your exported resume with a practical ATS checklist.",
  alternates: { canonical: "/guides" },
});

export default function Guides() {
  return <>
    <p className="eyebrow">Resume guides</p>
    <h1>Make each bullet count.</h1>
    <p className="guide-lead">Choose an example close to your work. Compare the wording, then try it with your own experience.</p>
    <div className="guide-grid">
      {guides.map(({ slug, label, title, description }) => <Link key={slug} href={"/guides/" + slug} prefetch={false}>
        <span className="eyebrow">{label}</span>
        <h2>{title}</h2><p>{description}</p><strong>Read guide <span aria-hidden="true">→</span></strong>
      </Link>)}
    </div>
    <Link className="btn btn-brand" href="/?view=site#studio" prefetch={false}>Try a sample project</Link>
  </>;
}
